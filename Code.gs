// Configuración Global del Spreadsheet
var SPREADSHEET_ID = '1-Yi2nfl7wI_OORzTpdrMCMdjXvrYVPQ_aVaVdMTaGlM';

function doGet(e) {
  const action = e && e.parameter && e.parameter.action;

  if (action === 'getData') {
    const data = getActiveData();
    return ContentService.createTextOutput(JSON.stringify(data))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'saveFeedback') {
    const comentario = (e.parameter.comentario || '').trim();
    const result = saveFeedback(comentario);
    return ContentService.createTextOutput(JSON.stringify(result))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'getDirectos') {
    const data = getDirectosData();
    return ContentService.createTextOutput(JSON.stringify(data))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (action === 'getPageConfig') {
    return jsonOut(getPageConfig());
  }

  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('AESA - Portal de Gestión Documental')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Maneja todas las acciones administrativas del panel de configuración.
 * Requiere `id`/`pass` válidos (fila de la hoja CONFIG) en el body, excepto para 'adminLogin'.
 */
function doPost(e) {
  let body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return jsonOut({ status: 'error', message: 'Body inválido' });
  }

  const action = body.action;
  const auth = checkAdminAuth(body.id, body.pass);

  if (action === 'adminLogin') {
    return jsonOut(auth);
  }

  if (auth.status !== 'success') {
    return jsonOut(auth);
  }

  const payload = body.payload || {};

  switch (action) {
    case 'getAllDocumentos':
      return jsonOut(getAllDocumentosData());
    case 'saveConfig':
      return jsonOut(saveConfig(payload));
    case 'saveDocumento':
      return jsonOut(saveDocumento(payload));
    case 'deleteDocumento':
      return jsonOut(deleteDocumento(payload.ID));
    case 'getAllDirectos':
      return jsonOut(getDirectosData());
    case 'saveDirecto':
      return jsonOut(saveDirecto(payload));
    case 'deleteDirecto':
      return jsonOut(deleteDirecto(payload.ID));
    default:
      return jsonOut({ status: 'error', message: 'Acción no reconocida' });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Valida credenciales de administrador contra la hoja CONFIG (columnas A=Id, B=Pass).
 */
function checkAdminAuth(id, pass) {
  try {
    if (!id || !pass) return { status: 'error', message: 'Usuario o contraseña incorrectos' };
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('CONFIG');
    if (!sheet) return { status: 'error', message: 'Hoja CONFIG no encontrada' };
    const values = sheet.getDataRange().getValues();
    values.shift(); // encabezados
    const match = values.some(row => String(row[0]) === String(id) && String(row[1]) === String(pass));
    return match ? { status: 'success' } : { status: 'error', message: 'Usuario o contraseña incorrectos' };
  } catch (e) {
    Logger.log('[ERROR] checkAdminAuth: ' + e.toString());
    return { status: 'error', message: e.toString() };
  }
}

/**
 * Lee la configuración global del sitio desde la fila 2 de CONFIG.
 * Cualquier columna que no sea ID/Pass se expone tal cual (header en mayúsculas como key).
 */
function getPageConfig() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('CONFIG');
    if (!sheet) return {};
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) return {};
    const headers = values[0];
    const row = values[1] || [];
    const config = {};
    headers.forEach((h, i) => {
      const key = String(h || '').trim().toUpperCase();
      if (!key || key === 'ID' || key === 'PASS') return;
      config[key] = row[i] !== undefined ? row[i] : '';
    });
    return config;
  } catch (e) {
    Logger.log('[ERROR] getPageConfig: ' + e.toString());
    return {};
  }
}

/**
 * Guarda la configuración global del sitio en la fila 2 de CONFIG.
 */
function saveConfig(payload) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('CONFIG');
    if (!sheet) return { status: 'error', message: 'Hoja CONFIG no encontrada' };
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    headers.forEach((h, i) => {
      const key = String(h || '').trim().toUpperCase();
      if (!key || key === 'ID' || key === 'PASS') return;
      if (Object.prototype.hasOwnProperty.call(payload, key)) {
        sheet.getRange(2, i + 1).setValue(payload[key]);
      }
    });
    return { status: 'success' };
  } catch (e) {
    Logger.log('[ERROR] saveConfig: ' + e.toString());
    return { status: 'error', message: e.toString() };
  }
}

function invalidateDataCache() {
  try {
    CacheService.getScriptCache().remove('DB_DOCUMENTOS_CACHE');
  } catch (e) {
    Logger.log('[WARN] invalidateDataCache: ' + e.toString());
  }
}

/**
 * Todas las filas de DB_DOCUMENTOS (activas e inactivas), para el listado del panel admin.
 */
function getAllDocumentosData() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('DB_DOCUMENTOS');
    if (!sheet) return [];
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) return [];
    values.shift();
    return values
      .filter(row => row[0])
      .map(row => ({
        ID: row[0],
        TITULO: row[1],
        DESCRIPCION_CORTA: row[2],
        DESCRIPCION_LARGA: row[3],
        CATEGORIA: row[4],
        FECHA: (row[5] instanceof Date) ? row[5].toISOString() : String(row[5]),
        LINK_FOTO: row[6],
        LINK_INFORMACION: row[7],
        ORDEN: row[8],
        ESTADO: row[9]
      }));
  } catch (e) {
    Logger.log('[ERROR] getAllDocumentosData: ' + e.toString());
    return [];
  }
}

/**
 * Crea o actualiza (por ID) una fila de DB_DOCUMENTOS.
 */
function saveDocumento(doc) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('DB_DOCUMENTOS');
    if (!sheet) return { status: 'error', message: 'Hoja DB_DOCUMENTOS no encontrada' };

    const values = sheet.getDataRange().getValues();
    let rowIndex = -1;
    for (let i = 1; i < values.length; i++) {
      if (doc.ID && String(values[i][0]) === String(doc.ID)) { rowIndex = i + 1; break; }
    }

    const id = doc.ID || Utilities.getUuid();
    const rowData = [
      id,
      doc.TITULO || '',
      doc.DESCRIPCION_CORTA || '',
      doc.DESCRIPCION_LARGA || '',
      doc.CATEGORIA || '',
      doc.FECHA || new Date(),
      doc.LINK_FOTO || '',
      doc.LINK_INFORMACION || '',
      doc.ORDEN || 0,
      doc.ESTADO || 'activo'
    ];

    if (rowIndex > 0) {
      sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
    } else {
      sheet.appendRow(rowData);
    }

    invalidateDataCache();
    return { status: 'success', id: id };
  } catch (e) {
    Logger.log('[ERROR] saveDocumento: ' + e.toString());
    return { status: 'error', message: e.toString() };
  }
}

/**
 * Elimina una fila de DB_DOCUMENTOS por ID.
 */
function deleteDocumento(id) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('DB_DOCUMENTOS');
    if (!sheet) return { status: 'error', message: 'Hoja DB_DOCUMENTOS no encontrada' };

    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === String(id)) {
        sheet.deleteRow(i + 1);
        invalidateDataCache();
        return { status: 'success' };
      }
    }
    return { status: 'error', message: 'Documento no encontrado' };
  } catch (e) {
    Logger.log('[ERROR] deleteDocumento: ' + e.toString());
    return { status: 'error', message: e.toString() };
  }
}

/**
 * Crea o actualiza (por ID) una fila de DIRECTOS.
 */
function saveDirecto(item) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('DIRECTOS');
    if (!sheet) return { status: 'error', message: 'Hoja DIRECTOS no encontrada' };

    const values = sheet.getDataRange().getValues();
    let rowIndex = -1;
    for (let i = 1; i < values.length; i++) {
      if (item.ID && String(values[i][0]) === String(item.ID)) { rowIndex = i + 1; break; }
    }

    const id = item.ID || Utilities.getUuid();
    const rowData = [id, Number(item.ORDEN) || 0, item.LINK || '', item.TITULO || ''];

    if (rowIndex > 0) {
      sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
    } else {
      sheet.appendRow(rowData);
    }

    return { status: 'success', id: id };
  } catch (e) {
    Logger.log('[ERROR] saveDirecto: ' + e.toString());
    return { status: 'error', message: e.toString() };
  }
}

/**
 * Elimina una fila de DIRECTOS por ID.
 */
function deleteDirecto(id) {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('DIRECTOS');
    if (!sheet) return { status: 'error', message: 'Hoja DIRECTOS no encontrada' };

    const values = sheet.getDataRange().getValues();
    for (let i = 1; i < values.length; i++) {
      if (String(values[i][0]) === String(id)) {
        sheet.deleteRow(i + 1);
        return { status: 'success' };
      }
    }
    return { status: 'error', message: 'Acceso directo no encontrado' };
  } catch (e) {
    Logger.log('[ERROR] deleteDirecto: ' + e.toString());
    return { status: 'error', message: e.toString() };
  }
}

function getActiveData() {
  try {
    const CACHE_KEY = "DB_DOCUMENTOS_CACHE";
    try {
      const cache = CacheService.getScriptCache();
      const cachedData = cache.get(CACHE_KEY);
      if (cachedData) {
        Logger.log('[DEBUG] Datos retornados desde la caché.');
        return JSON.parse(cachedData);
      }
    } catch (e) {
      Logger.log(`[WARN] Error al leer de la caché: ${e.message}`);
    }
    
    Logger.log('[DEBUG] No hay caché. Consultando Google Sheets...');
    let ss;
    try {
      const sheetId = SPREADSHEET_ID;
      Logger.log(`[DEBUG] Intentando abrir Spreadsheet ID: ${sheetId}`);
      ss = SpreadsheetApp.openById(sheetId);
    } catch (errss) {
      Logger.log(`[ERROR] No se pudo abrir el Spreadsheet: ${errss.message}`);
      // RETORNAR DATOS DE PRUEBA SI FALLA EL SHEET PARA NO BLOQUEAR LA APP
      return [
        { ID: "DUMMY", TITULO: "ERROR DE ACCESO AL SHEET", DESCRIPCION_CORTA: "No se pudo abrir el origen de datos. Verifica el ID del Spreadsheet y los permisos.", CATEGORIA: "Comunicado", ESTADO: "activo", LINK_FOTO: "" }
      ];
    }
    
    const sheetName = 'DB_DOCUMENTOS';
    Logger.log(`[DEBUG] Intentando abrir Hoja: ${sheetName}`);
    const sheet = ss.getSheetByName(sheetName);
    
    if (!sheet) {
      Logger.log(`[ERROR] Hoja "${sheetName}" NO encontrada. Hojas disponibles: ${ss.getSheets().map(s => s.getName()).join(', ')}`);
      throw new Error(`Hoja "${sheetName}" no encontrada.`);
    }
    
    // Get all data
    const range = sheet.getDataRange();
    const values = range.getValues();
    
    Logger.log(`[DEBUG] Filas totales recuperadas: ${values.length}`);
    
    if (values.length < 2) {
      Logger.log('[WARN] La hoja tiene menos de 2 filas (Solo encabezados o vacía).');
      return [];
    }
    
    // Log Headers to verify column order
    const headers = values[0];
    Logger.log(`[DEBUG] Encabezados detectados: ${JSON.stringify(headers)}`);
    Logger.log(`[DEBUG] Verificando columnas críticas: Columna J (Index 9) debería ser ESTADO. Valor actual encabezado: "${headers[9]}"`);

    // Remove headers
    values.shift();

    // Filter and Map
    const filteredData = values.filter((row, index) => {
      // Index 9 is Column J (ESTADO)
      const rawState = row[9]; 
      const estado = String(rawState || "").trim().toLowerCase();
      
      const isActive = estado === 'activo';
      
      // Log first 3 rows to check what is being read
      if (index < 3) {
        Logger.log(`[DEBUG] Fila ${index + 2}: ID=${row[0]}, ESTADO_RAW="${rawState}", ESTADO_CLEAN="${estado}", ES_ACTIVO=${isActive}`);
      }
      
      return isActive;
    });

    Logger.log(`[DEBUG] Filas después de filtrar 'Activo': ${filteredData.length}`);

    const mappedData = filteredData.map(row => {
      return {
        ID: row[0],
        TITULO: row[1],
        DESCRIPCION_CORTA: row[2],
        DESCRIPCION_LARGA: row[3],
        CATEGORIA: row[4],
        FECHA: (row[5] instanceof Date) ? row[5].toISOString() : String(row[5]),
        LINK_FOTO: row[6],
        LINK_INFORMACION: row[7],
        ORDEN: row[8],
        ESTADO: row[9]
      };
    });

    if (mappedData.length > 0) {
      Logger.log(`[DEBUG] Primer elemento mapeado: ${JSON.stringify(mappedData[0])}`);
    } else {
      Logger.log('[WARN] No se encontraron datos activos para retornar.');
    }
    
    // Guardar en la caché por 5 minutos (300 segundos) - Con manejo de errores por cuota excedida
    try {
      const cache = CacheService.getScriptCache();
      const stringifiedData = JSON.stringify(mappedData);
      // El límite de CacheService es de 100KB por llave
      if (stringifiedData.length < 100000) {
        Logger.log('[DEBUG] Guardando datos procesados en la caché por 5 minutos.');
        cache.put(CACHE_KEY, stringifiedData, 300);
      } else {
        Logger.log('[WARN] Los datos exceden el límite de 100KB de la caché. No se guardarán.');
      }
    } catch (e) {
      Logger.log(`[WARN] No se pudo guardar en la caché (posible límite excedido): ${e.message}`);
    }

    return mappedData;
      
  } catch (e) {
    Logger.log(`[ERROR] Error CRÍTICO en getActiveData: ${e.toString()} \nStack: ${e.stack}`);
    throw e;
  }
}

function getDirectosData() {
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName('DIRECTOS');
    if (!sheet) return [];
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) return [];
    values.shift(); // quitar encabezados: A=ID, B=Orden, C=Link, D=Titulo
    return values
      .filter(row => row[0] && row[2]) // solo filas con ID y Link
      .map(row => ({
        ID: String(row[0]),
        ORDEN: Number(row[1]) || 0,
        LINK: String(row[2]),
        TITULO: String(row[3] || '')
      }))
      .sort((a, b) => a.ORDEN - b.ORDEN);
  } catch(e) {
    Logger.log('[ERROR] getDirectosData: ' + e.toString());
    return [];
  }
}

/**
 * Guarda el feedback proporcionado por el usuario en la hoja "FEEDBACK".
 * @param {string} comentario - El feedback escrito por el usuario.
 * @return {object} - Objeto con el status de la operación.
 */
function saveFeedback(comentario) {
  try {
    const sheetId = SPREADSHEET_ID;
    const sheetName = 'FEEDBACK';
    const ss = SpreadsheetApp.openById(sheetId);
    let sheet = ss.getSheetByName(sheetName);
    
    // Si la hoja no existe, la creamos con los encabezados
    if (!sheet) {
      Logger.log(`[INFO] La hoja "${sheetName}" no existe. Creándola...`);
      sheet = ss.insertSheet(sheetName);
      sheet.appendRow(["ID", "Comentario", "Fecha"]);
      // Opcional: Dar formato a encabezados
      sheet.getRange(1, 1, 1, 3).setFontWeight("bold").setBackground("#f3f4f6");
    }
    
    // Generar datos para la nueva fila
    const id = Utilities.getUuid();
    // Capturar fecha actual en formato ISO o local según el script timezone
    const now = new Date();
    const formattedDate = Utilities.formatDate(now, Session.getScriptTimeZone() || "GMT-5", "yyyy-MM-dd HH:mm:ss");
    
    // Insertar el comentario
    sheet.appendRow([id, comentario, formattedDate]);
    Logger.log(`[SUCCESS] Feedback guardado. ID: ${id}`);
    
    return { status: 'success', message: 'Comentario enviado exitosamente' };
  } catch(e) {
    Logger.log(`[ERROR] Fallo al guardar feedback: ${e.toString()}`);
    return { status: 'error', message: e.toString() };
  }
}