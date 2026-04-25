// Uso opcional antes de ejecutar en consola:
window.__copytradingImportOptions = {
  copyAccountRef: "Yeins",
  resetScan: false,
  finalize: true,
  forceFinalize: false,
  pageSize: 100,
  scanKey: "tabla-secundaria"
};
(async () => {
  const API_URL = "http://localhost:8000/api/copytrading/followers/import";
  const TABLE_SELECTOR = "table.el-table__body";
  const PAGINATION_TOTAL_SELECTOR = ".el-pagination__total";
  const OPEN_DASHBOARD_AFTER_IMPORT = false;
  const DRY_RUN = false;
  const options = window.__copytradingImportOptions || {};
  const copyAccountRef = resolveCopyAccountRef(options.copyAccountRef);
  const resetScan = Boolean(options.resetScan);
  const finalize = Boolean(options.finalize);
  const forceFinalize = Boolean(options.forceFinalize);
  const defaultPageSize = resolvePositiveInteger(options.pageSize) || 100;
  const scanKey = resolveScanScopeKey(options.scanKey);
  const storageKey = buildScanStorageKey(copyAccountRef, scanKey);
  const DASHBOARD_URL = buildDashboardUrl(copyAccountRef);

  if (resetScan) {
    clearStoredScan(storageKey);
  }

  const table = document.querySelector(TABLE_SELECTOR);
  if (!table) {
    throw new Error(`No se encontro la tabla con selector: ${TABLE_SELECTOR}`);
  }

  const rows = Array.from(table.querySelectorAll("tbody > tr.el-table__row"));
  if (!rows.length) {
    throw new Error("La tabla no contiene filas importables.");
  }

  const paginationState = readPaginationState({
    totalSelector: PAGINATION_TOTAL_SELECTOR,
    defaultPageSize,
  });

  let skippedRows = 0;
  const parsedRows = rows
    .map((row, index) => {
      const rawCells = Array.from(row.querySelectorAll("td")).map((cell) =>
        cleanText(cell.innerText)
      );
      const parsed = parseFollowerRow(row);
      if (!parsed) {
        skippedRows += 1;
        return null;
      }
      return {
        rowNumber: index + 1,
        follower: parsed,
        rawCells,
        errors: validateFollowerForImport(parsed),
      };
    })
    .filter(Boolean);

  const invalidRows = parsedRows.filter((item) => item.errors.length > 0);
  const followers = parsedRows
    .filter((item) => item.errors.length === 0)
    .map((item) => item.follower);

  const uniqueFollowers = Array.from(
    new Map(followers.map((follower) => [follower.follower_account_ref, follower])).values()
  );

  window.__copytradingImportDebug = {
    scannedAt: new Date().toISOString(),
    copyAccountRef,
    sourcePageUrl: window.location.href,
    rows: rows.length,
    skippedRows,
    invalidRows,
    parsedRows,
    uniqueFollowers,
    paginationState,
    storageKey,
    clearStoredScan: () => clearStoredScan(storageKey),
  };

  if (invalidRows.length) {
    console.group("Copytrading import - filas invalidas");
    console.table(
      invalidRows.slice(0, 25).map(({ rowNumber, follower, rawCells, errors }) => ({
        fila: rowNumber,
        cuenta: follower.follower_account_ref,
        equity: follower.net_equity,
        umbral: follower.threshold_amount_usd,
        dias: follower.follow_duration_days,
        cuentaRaw: rawCells[0],
        equityRaw: rawCells[1],
        umbralRaw: rawCells[5],
        diasRaw: rawCells[11],
        errores: errors.join(" | "),
      }))
    );
    console.groupEnd();
    console.info(
      "Debug disponible en window.__copytradingImportDebug.invalidRows para inspeccionar todas las filas invalidas."
    );
    throw new Error(
      `Se detectaron ${invalidRows.length} filas invalidas para el esquema del backend. Revisa la tabla de la consola antes de reintentar.`
    );
  }

  if (!uniqueFollowers.length) {
    throw new Error("No se pudo construir ningun follower para importar.");
  }

  const scan = loadOrCreateScan(storageKey, {
    copyAccountRef,
    scanKey,
    paginationState,
  });

  if (
    paginationState.currentPage === 1 &&
    scan.pagesVisited.length > 1 &&
    !resetScan
  ) {
    console.warn(
      "Ya existe una sesion de barrido previa para esta cuenta. Si vas a recomenzar desde pagina 1, ejecuta primero con resetScan: true."
    );
  }

  const mergedScan = mergeFollowersIntoScan(scan, {
    followers: uniqueFollowers,
    sourcePageUrl: window.location.href,
    paginationState,
  });
  saveScan(storageKey, mergedScan);

  const missingPages = getMissingPages(mergedScan);
  const payloadFollowers = finalize
    ? Object.values(mergedScan.followersByRef)
    : uniqueFollowers;

  console.group("Copytrading import");
  console.info("Cuenta copy:", copyAccountRef);
  console.info("Pagina actual:", paginationState.currentPage ?? "No detectada");
  console.info(
    "Total registros reportados por la UI:",
    paginationState.totalRecords ?? "No detectado"
  );
  console.info(
    "Paginas estimadas:",
    mergedScan.totalPages ?? "No detectadas"
  );
  console.info(
    "Paginas recorridas:",
    mergedScan.pagesVisited.length ? mergedScan.pagesVisited.join(", ") : "ninguna"
  );
  console.info(
    "Paginas pendientes para cierre:",
    missingPages.length ? missingPages.join(", ") : "ninguna"
  );
  console.info("Filas detectadas en esta pagina:", rows.length);
  console.info("Filas validas en esta pagina:", followers.length);
  console.info(
    "Duplicados internos omitidos:",
    followers.length - uniqueFollowers.length
  );
  console.info("Filas ignoradas por formato:", skippedRows);
  console.info("Filas invalidas por validacion:", invalidRows.length);
  console.info(
    "Followers acumulados en la sesion:",
    Object.keys(mergedScan.followersByRef).length
  );
  console.info(
    "Modo de envio:",
    finalize ? "snapshot completo" : "pagina parcial"
  );
  console.table(
    payloadFollowers.slice(0, 10).map((follower) => ({
      cuenta: follower.follower_account_ref,
      equity: follower.net_equity,
      estrategia: follower.strategy_option,
      pnl: follower.realized_pnl,
      plan: follower.plan,
      alta: follower.follower_created_at,
      dias: follower.follow_duration_days,
    }))
  );
  console.groupEnd();

  window.__copytradingImportDebug = {
    ...window.__copytradingImportDebug,
    scan: mergedScan,
    missingPages,
    payloadFollowers,
    finalize,
    forceFinalize,
    clearStoredScan: () => clearStoredScan(storageKey),
  };

  if (finalize && !mergedScan.totalPages && !forceFinalize) {
    throw new Error(
      "No se pudo detectar el total de paginas. Usa forceFinalize: true solo si estas completamente seguro de haber recorrido toda la tabla."
    );
  }

  if (finalize && missingPages.length && !forceFinalize) {
    throw new Error(
      `Aun faltan paginas por importar (${missingPages.join(", ")}). Recorrelas y reintenta con finalize: true al cerrar el barrido.`
    );
  }

  if (DRY_RUN) {
    console.info("DRY_RUN activo. No se envio nada al backend.");
    return {
      rows: rows.length,
      copyAccountRef,
      finalize,
      payloadFollowers,
      missingPages,
      pagesVisited: mergedScan.pagesVisited,
    };
  }

  const payload = {
    copy_account_ref: copyAccountRef,
    followers: payloadFollowers,
    source_page_url: window.location.href,
    replace_missing: finalize,
    scan_is_complete: finalize,
    scan_session_id: mergedScan.sessionId,
    page_number: paginationState.currentPage,
    total_pages: mergedScan.totalPages,
    visited_pages: mergedScan.pagesVisited,
  };

  const response = await fetch(API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "text/plain",
    },
    body: JSON.stringify(payload),
  });

  console.info(
    finalize
      ? "Solicitud de snapshot completo enviada al backend local. La respuesta es opaca por CORS; verifica el dashboard antes de limpiar la sesion almacenada."
      : "Solicitud parcial enviada al backend local. La pagina ya quedo acumulada en la sesion del navegador.",
    { tipo: response.type, importados: payloadFollowers.length }
  );

  if (!finalize) {
    console.info(
      "Continua recorriendo paginas. En la ultima pagina ejecuta el script con finalize: true para cancelar registros ausentes correctamente."
    );
  } else {
    console.info(
      "La sesion de barrido se conserva en localStorage hasta que verifiques el dashboard. Luego puedes limpiar con window.__copytradingImportDebug.clearStoredScan()."
    );
  }

  if (!OPEN_DASHBOARD_AFTER_IMPORT) {
    console.info("Abre el dashboard local para verificar el resultado:", DASHBOARD_URL);
  }

  if (OPEN_DASHBOARD_AFTER_IMPORT) {
    window.open(DASHBOARD_URL, "_blank", "noopener");
  }

  return {
    rows: rows.length,
    copyAccountRef,
    imported: payloadFollowers.length,
    skippedRows,
    finalize,
    pagesVisited: mergedScan.pagesVisited,
    missingPages,
  };

  function resolveCopyAccountRef(value) {
    const cleaned = cleanText(value);
    return cleaned || "principal";
  }

  function resolveScanScopeKey(value) {
    const cleaned = cleanText(value);
    if (cleaned) {
      return cleaned.replace(/[^a-zA-Z0-9._-]+/g, "_");
    }

    const url = new URL(window.location.href);
    ["page", "currentPage", "pagina", "p"].forEach((param) => {
      url.searchParams.delete(param);
    });
    const fingerprint = `${url.pathname}${url.search ? `?${url.searchParams.toString()}` : ""}`;
    return fingerprint.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120) || "default";
  }

  function buildScanStorageKey(accountRef, scopeKey) {
    return `copytrading-import::${accountRef}::${scopeKey}`;
  }

  function buildDashboardUrl(accountRef) {
    const url = new URL("http://localhost:3000/");
    url.searchParams.set("workspace", "copytrading");
    url.searchParams.set("copyAccount", accountRef);
    return url.toString();
  }

  function readPaginationState({ totalSelector, defaultPageSize }) {
    const currentPage =
      parsePositiveInteger(document.querySelector("li.number.active")?.textContent) ||
      parsePositiveInteger(document.querySelector(".number.active")?.textContent);
    const numericPages = Array.from(document.querySelectorAll("li.number"))
      .map((element) => parsePositiveInteger(element.textContent))
      .filter((value) => value != null);
    const totalRecords = parseTotalRecords(
      document.querySelector(totalSelector)?.textContent || null
    );
    const estimatedPagesByTotal = totalRecords
      ? Math.ceil(totalRecords / defaultPageSize)
      : null;
    const pageCandidates = [currentPage, estimatedPagesByTotal, ...numericPages].filter(
      (value) => value != null
    );

    return {
      currentPage,
      totalPages: pageCandidates.length ? Math.max(...pageCandidates) : null,
      totalRecords,
      pageSize: defaultPageSize,
    };
  }

  function parseTotalRecords(value) {
    const cleaned = cleanText(value);
    if (!cleaned) {
      return null;
    }

    const match = cleaned.match(/(\d+)/g);
    if (!match?.length) {
      return null;
    }

    const parsed = Number.parseInt(match[match.length - 1], 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function loadOrCreateScan(storageKey, context) {
    const now = new Date().toISOString();
    const emptyScan = {
      sessionId: generateSessionId(),
      copyAccountRef: context.copyAccountRef,
      scanKey: context.scanKey,
      totalPages: context.paginationState.totalPages,
      totalRecords: context.paginationState.totalRecords,
      pageSize: context.paginationState.pageSize,
      pagesVisited: [],
      followersByRef: {},
      sourcePageUrls: [],
      startedAt: now,
      updatedAt: now,
    };

    try {
      const raw = JSON.parse(window.localStorage.getItem(storageKey) || "null");
      if (!raw || raw.copyAccountRef !== context.copyAccountRef || raw.scanKey !== context.scanKey) {
        return emptyScan;
      }

      return {
        sessionId: cleanText(raw.sessionId) || emptyScan.sessionId,
        copyAccountRef: context.copyAccountRef,
        scanKey: context.scanKey,
        totalPages: maxPositiveInteger(raw.totalPages, context.paginationState.totalPages),
        totalRecords: maxPositiveInteger(raw.totalRecords, context.paginationState.totalRecords),
        pageSize: maxPositiveInteger(raw.pageSize, context.paginationState.pageSize),
        pagesVisited: normalizePageList(raw.pagesVisited),
        followersByRef:
          raw.followersByRef && typeof raw.followersByRef === "object"
            ? raw.followersByRef
            : {},
        sourcePageUrls: Array.isArray(raw.sourcePageUrls)
          ? raw.sourcePageUrls.map((item) => cleanText(item)).filter(Boolean)
          : [],
        startedAt: cleanText(raw.startedAt) || now,
        updatedAt: cleanText(raw.updatedAt) || now,
      };
    } catch {
      return emptyScan;
    }
  }

  function mergeFollowersIntoScan(scan, { followers, sourcePageUrl, paginationState }) {
    const followersByRef = { ...scan.followersByRef };
    followers.forEach((follower) => {
      followersByRef[follower.follower_account_ref] = follower;
    });

    const nextPagesVisited = normalizePageList([
      ...scan.pagesVisited,
      paginationState.currentPage,
    ]);
    const nextSourceUrls = Array.from(
      new Set([...scan.sourcePageUrls, sourcePageUrl].filter(Boolean))
    ).slice(-25);

    return {
      ...scan,
      totalPages: maxPositiveInteger(scan.totalPages, paginationState.totalPages),
      totalRecords: maxPositiveInteger(scan.totalRecords, paginationState.totalRecords),
      pageSize: maxPositiveInteger(scan.pageSize, paginationState.pageSize),
      pagesVisited: nextPagesVisited,
      followersByRef,
      sourcePageUrls: nextSourceUrls,
      updatedAt: new Date().toISOString(),
    };
  }

  function saveScan(storageKey, scan) {
    window.localStorage.setItem(storageKey, JSON.stringify(scan));
  }

  function clearStoredScan(storageKey) {
    window.localStorage.removeItem(storageKey);
  }

  function getMissingPages(scan) {
    if (!scan.totalPages) {
      return [];
    }

    const visitedSet = new Set(scan.pagesVisited);
    const missingPages = [];
    for (let page = 1; page <= scan.totalPages; page += 1) {
      if (!visitedSet.has(page)) {
        missingPages.push(page);
      }
    }
    return missingPages;
  }

  function generateSessionId() {
    if (window.crypto?.randomUUID) {
      return window.crypto.randomUUID();
    }
    return `scan-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function normalizePageList(values) {
    return Array.from(
      new Set(
        (Array.isArray(values) ? values : [])
          .map((value) => resolvePositiveInteger(value))
          .filter((value) => value != null)
      )
    ).sort((left, right) => left - right);
  }

  function maxPositiveInteger(...values) {
    const candidates = values
      .map((value) => resolvePositiveInteger(value))
      .filter((value) => value != null);
    return candidates.length ? Math.max(...candidates) : null;
  }

  function resolvePositiveInteger(value) {
    const parsed = Number.parseInt(String(value ?? ""), 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  function parsePositiveInteger(value) {
    const cleaned = cleanText(value);
    if (!cleaned) {
      return null;
    }

    const parsed = Number.parseInt(cleaned, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  function parseFollowerRow(row) {
    const cells = Array.from(row.querySelectorAll("td"));
    if (cells.length < 12) {
      return null;
    }

    const accountBlockLines = normalizeMultilineText(cells[0].innerText);
    const accountNumber =
      cleanText(cells[0].querySelector(".flex-normal-container span")?.textContent) ||
      accountBlockLines[0] ||
      null;
    const platformServer =
      cleanText(cells[0].querySelector(".font-grey-6a6 span")?.textContent) ||
      cleanText(accountBlockLines.slice(1).join(" / "));
    const followerAccountRef = buildFollowerAccountRef(accountNumber, platformServer);

    if (!followerAccountRef) {
      return null;
    }

    return {
      follower_account_ref: followerAccountRef,
      net_equity: clampNonNegativeNumber(parseLocaleNumber(cells[1].innerText)),
      strategy_option: normalizeDash(cells[2].innerText),
      fund_type: normalizeDash(cells[3].innerText),
      volume_multiplier: normalizeDash(cells[4].innerText),
      threshold_amount_usd: clampNonNegativeNumber(parseLocaleNumber(cells[5].innerText)),
      realized_pnl: parseLocaleNumber(cells[6].innerText),
      plan: normalizeDash(cells[7].innerText),
      performance_fee_income: parseLocaleNumber(cells[8].innerText),
      management_fee_income: parseLocaleNumber(cells[9].innerText),
      follower_created_at: normalizeDateTime(cells[10].innerText),
      follow_duration_days: clampNonNegativeIntegerOrNull(
        parseIntegerOrNull(cells[11].innerText)
      ),
      network_contact_name: null,
      notes: null,
    };
  }

  function validateFollowerForImport(follower) {
    const errors = [];

    if (!cleanText(follower.follower_account_ref) || follower.follower_account_ref.length < 3) {
      errors.push("follower_account_ref invalido");
    }

    if (!Number.isFinite(follower.net_equity)) {
      errors.push("net_equity no numerico");
    }

    if (!Number.isFinite(follower.threshold_amount_usd)) {
      errors.push("threshold_amount_usd no numerico");
    } else if (follower.threshold_amount_usd < 0) {
      errors.push("threshold_amount_usd negativo");
    }

    if (follower.follow_duration_days != null) {
      if (!Number.isInteger(follower.follow_duration_days)) {
        errors.push("follow_duration_days no entero");
      } else if (follower.follow_duration_days < 0) {
        errors.push("follow_duration_days negativo");
      }
    }

    return errors;
  }

  function buildFollowerAccountRef(accountNumber, platformServer) {
    const cleanAccountNumber = cleanText(accountNumber);
    const platformParts = cleanText(platformServer)
      ?.split("/")
      .map((part) => cleanText(part))
      .filter(Boolean);

    if (!cleanAccountNumber || !platformParts?.length) {
      return null;
    }

    return [cleanAccountNumber, ...platformParts].join(" / ");
  }

  function normalizeDash(value) {
    const cleaned = cleanText(value);
    return !cleaned || cleaned === "-" ? null : cleaned;
  }

  function normalizeDateTime(value) {
    const cleaned = cleanText(value);
    if (!cleaned || cleaned === "-") {
      return null;
    }

    const match = cleaned.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}(?::\d{2})?)$/);
    if (match) {
      return `${match[1]}T${match[2]}`;
    }

    return cleaned.replace(/\s+/, "T");
  }

  function parseIntegerOrNull(value) {
    const cleaned = cleanText(value);
    if (!cleaned || cleaned === "-") {
      return null;
    }

    const parsed = Number.parseInt(cleaned, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function parseLocaleNumber(value) {
    const cleaned = cleanText(value)?.replace(/[^\d,.-]/g, "") || "";
    if (!cleaned) {
      return 0;
    }

    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");
    let normalized = cleaned;

    if (lastComma > -1 && lastDot > -1) {
      normalized =
        lastComma > lastDot
          ? cleaned.replace(/\./g, "").replace(",", ".")
          : cleaned.replace(/,/g, "");
    } else if (lastComma > -1) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function clampNonNegativeNumber(value) {
    if (!Number.isFinite(value)) {
      return 0;
    }

    return value < 0 ? 0 : value;
  }

  function clampNonNegativeIntegerOrNull(value) {
    if (value == null) {
      return null;
    }

    return value < 0 ? 0 : value;
  }

  function normalizeMultilineText(value) {
    return String(value || "")
      .split(/\n+/)
      .map((part) => cleanText(part))
      .filter(Boolean);
  }

  function cleanText(value) {
    const cleaned = String(value || "")
      .replace(/\u00a0/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return cleaned || null;
  }
})().catch((error) => {
  console.error("Fallo en el import de copytrading:", error);
});