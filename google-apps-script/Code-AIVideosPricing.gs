/**
 * ============================================================================
 * PixodaWhatsApp Automation - AI Videos & Pricing Leads Google Apps Script
 * ============================================================================
 * Target Sheet URL:
 *   https://docs.google.com/spreadsheets/d/1d_mioqkiuJ22VNWqLUM3c-8nrnZp28ZsTJ1sKkrLeGo/edit?gid=1376890737#gid=1376890737
 * Target Tab GID: 1376890737
 * Columns:
 *   id, created_time, ad_id, ad_name, adset_id, adset_name, campaign_id,
 *   campaign_name, form_id, form_name, is_organic, platform,
 *   monthly_or_one-time_requirement?, package, full_name, phone_number,
 *   email_address, city, inbox_url, lead_status
 * ============================================================================
 */

const DEFAULT_CONFIG = {
  BACKEND_URL: 'https://pixodaautomation.vercel.app/api/leads/webhook',
  WEBHOOK_SECRET: 'my_secure_webhook_secret_2026',
  CAMPAIGN_NAME: 'Pixoda - AI Videos Pricing Leads',
  SPREADSHEET_ID: '1d_mioqkiuJ22VNWqLUM3c-8nrnZp28ZsTJ1sKkrLeGo',
  TARGET_SHEET_GID: 1376890737,
  PROCESSED_COLUMN_NAME: 'Automated_Status',
  BATCH_SIZE: 25,
};

function getConfig() {
  const props = PropertiesService.getScriptProperties();
  return {
    BACKEND_URL: props.getProperty('BACKEND_URL') || DEFAULT_CONFIG.BACKEND_URL,
    WEBHOOK_SECRET: props.getProperty('WEBHOOK_SECRET') || DEFAULT_CONFIG.WEBHOOK_SECRET,
    CAMPAIGN_NAME: props.getProperty('CAMPAIGN_NAME') || DEFAULT_CONFIG.CAMPAIGN_NAME,
    SPREADSHEET_ID: props.getProperty('SPREADSHEET_ID') || DEFAULT_CONFIG.SPREADSHEET_ID,
    TARGET_SHEET_GID: parseInt(props.getProperty('TARGET_SHEET_GID') || String(DEFAULT_CONFIG.TARGET_SHEET_GID), 10),
    PROCESSED_COLUMN_NAME: props.getProperty('PROCESSED_COLUMN_NAME') || DEFAULT_CONFIG.PROCESSED_COLUMN_NAME,
    BATCH_SIZE: parseInt(props.getProperty('BATCH_SIZE') || String(DEFAULT_CONFIG.BATCH_SIZE), 10),
  };
}

/**
 * Custom Menu inside Google Sheets for 1-click execution and trigger setup.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 Pixoda Automation')
    .addItem('▶️ Sync New Leads Now', 'processNewLeads')
    .addSeparator()
    .addItem('⏰ Start 24/7 Auto Sync (Every 1 Min)', 'setupMinuteTrigger')
    .addItem('⏭️ Mark Existing Rows as SKIPPED', 'markExistingRowsAsSkipped')
    .addToUi();
}

/**
 * Finds the exact tab by GID (1376890737) even when running in background headless mode.
 */
function getTargetSheet(ss, config) {
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === config.TARGET_SHEET_GID) {
      return sheets[i];
    }
  }
  // Fallback: scan for tab containing full_name & phone_number
  for (let i = 0; i < sheets.length; i++) {
    const lastCol = Math.min(sheets[i].getLastColumn() || 1, 30);
    const firstRow = sheets[i].getRange(1, 1, 1, lastCol).getValues()[0];
    const hasPhone = firstRow.some(h => String(h || '').trim().toLowerCase() === 'phone_number');
    if (hasPhone) return sheets[i];
  }
  return ss.getActiveSheet();
}

/**
 * Installs a 1-minute background trigger in Google Cloud.
 * Runs automatically 24/7 without needing the spreadsheet open.
 */
function setupMinuteTrigger() {
  const existingTriggers = ScriptApp.getProjectTriggers();
  for (let i = 0; i < existingTriggers.length; i++) {
    if (existingTriggers[i].getHandlerFunction() === 'processNewLeads') {
      ScriptApp.deleteTrigger(existingTriggers[i]);
    }
  }

  ScriptApp.newTrigger('processNewLeads')
    .timeBased()
    .everyMinutes(1)
    .create();

  Logger.log('✅ Automated 1-minute trigger successfully installed.');
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast('24/7 Auto-Sync active! Leads will sync every 60 seconds.', 'Pixoda Automation', 5);
  } catch (e) {}
}

/**
 * Optional helper: Marks all currently existing rows (row 2 to lastRow) as SKIPPED
 * if you only want to message brand-new leads added from now on.
 */
function markExistingRowsAsSkipped() {
  const config = getConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getTargetSheet(ss, config);
  const lastRow = sheet.getLastRow();

  if (lastRow < 2) return;

  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  let processedCol = headers.findIndex(h => String(h || '').trim().toLowerCase() === config.PROCESSED_COLUMN_NAME.toLowerCase());

  if (processedCol === -1) {
    processedCol = headers.length;
    sheet.getRange(1, processedCol + 1).setValue(config.PROCESSED_COLUMN_NAME);
  }

  const numRows = lastRow - 1;
  const skippedValues = Array(numRows).fill(['SKIPPED']);
  sheet.getRange(2, processedCol + 1, numRows, 1).setValues(skippedValues);
  Logger.log(`✅ Marked rows 2 to ${lastRow} as SKIPPED in tab "${sheet.getName()}".`);
}

/**
 * Main function: Scans the sheet for unprocessed Meta Lead Ads rows and sends them to the backend.
 */
function processNewLeads() {
  const config = getConfig();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getTargetSheet(ss, config);
  const sheetName = sheet.getName();
  const data = sheet.getDataRange().getValues();

  Logger.log(`📋 Scanning tab: "${sheetName}" (Total rows: ${data.length})...`);

  if (data.length < 2) {
    Logger.log(`ℹ️ Tab "${sheetName}" has no data rows yet.`);
    flushBackendQueue(config);
    return;
  }

  const headers = data[0].map(h => String(h || '').trim());

  // 1. Detect Name Column (matches full_name, name, etc.)
  let nameCol = headers.findIndex(h => /^(full[\s_-]*name|name|lead[\s_-]*name|customer[\s_-]*name)$/i.test(h));
  if (nameCol === -1) {
    nameCol = headers.findIndex(h => /name/i.test(h) && !/(ad|adset|campaign|form|page|file|sheet)[\s_-]*name/i.test(h));
  }

  // 2. Detect Phone Column (matches phone_number, phone, mobile, whatsapp)
  let phoneCol = headers.findIndex(h => /^(phone[\s_-]*number|phone|mobile|mobile[\s_-]*number|whatsapp|tel)$/i.test(h));
  if (phoneCol === -1) {
    phoneCol = headers.findIndex(h => /(phone|mobile|whatsapp)/i.test(h));
  }

  // 3. Detect Email Column (matches email_address, email)
  let emailCol = headers.findIndex(h => /^(email[\s_-]*address|email|mail)$/i.test(h));

  // 4. Detect Meta Lead ID
  let idCol = headers.findIndex(h => /^(id|lead[\s_-]*id)$/i.test(h));

  // 5. Detect or Create Automated_Status Column
  let processedCol = headers.findIndex(h => h.toLowerCase() === config.PROCESSED_COLUMN_NAME.toLowerCase());
  if (processedCol === -1) {
    processedCol = headers.length;
    sheet.getRange(1, processedCol + 1).setValue(config.PROCESSED_COLUMN_NAME);
  }

  if (nameCol === -1 || phoneCol === -1) {
    Logger.log(`❌ ERROR: Could not find full_name (col: ${nameCol}) or phone_number (col: ${phoneCol}) in tab "${sheetName}".`);
    return;
  }

  const leadsToSend = [];
  const rowsToUpdate = [];

  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const statusVal = row[processedCol] ? String(row[processedCol]).trim() : '';

    if (statusVal.startsWith('PROCESSED') || statusVal.startsWith('SKIPPED')) {
      continue;
    }

    const name = String(row[nameCol] || '').trim();
    let phone = String(row[phoneCol] || '').trim();

    if (!name && !phone) continue;

    // Clean Facebook/Meta "p:" prefix and formatting
    phone = phone.replace(/^p:/i, '').replace(/['`\s\-\(\)]/g, '').trim();
    if (!phone) continue;

    const email = emailCol !== -1 && row[emailCol] ? String(row[emailCol]).trim() : '';
    const rowNumber = r + 1;

    // Collect all Meta Lead Ads metadata
    const customData = { SheetRow: rowNumber, SheetName: sheetName };
    for (let c = 0; c < headers.length; c++) {
      if (c !== nameCol && c !== phoneCol && c !== emailCol && c !== processedCol && headers[c]) {
        customData[headers[c]] = row[c];
      }
    }

    const externalId = idCol !== -1 && row[idCol]
      ? String(row[idCol]).trim()
      : `sheet_${config.SPREADSHEET_ID}_row_${rowNumber}`;

    leadsToSend.push({
      externalId,
      name: name || 'Valued Customer',
      phone,
      email: email || undefined,
      sourceSheet: config.CAMPAIGN_NAME,
      consentStatus: 'granted',
      customData,
    });

    rowsToUpdate.push(rowNumber);

    if (leadsToSend.length >= config.BATCH_SIZE) {
      break;
    }
  }

  if (leadsToSend.length === 0) {
    Logger.log('ℹ️ No new unprocessed leads found.');
    flushBackendQueue(config);
    return;
  }

  Logger.log(`🚀 Sending ${leadsToSend.length} new leads to backend...`);

  const payload = {
    sourceSheet: config.CAMPAIGN_NAME,
    leads: leadsToSend,
  };

  const options = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-webhook-secret': config.WEBHOOK_SECRET,
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  };

  try {
    const response = UrlFetchApp.fetch(config.BACKEND_URL, options);
    const statusCode = response.getResponseCode();
    const responseBody = response.getContentText();

    if (statusCode >= 200 && statusCode < 300) {
      const timestamp = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss');
      const statusText = `PROCESSED: ${timestamp}`;

      for (let i = 0; i < rowsToUpdate.length; i++) {
        sheet.getRange(rowsToUpdate[i], processedCol + 1).setValue(statusText);
      }

      Logger.log(`✅ Successfully synced ${leadsToSend.length} leads! Marked rows as PROCESSED.`);
      flushBackendQueue(config);

      try {
        SpreadsheetApp.getActiveSpreadsheet().toast(`Sent ${leadsToSend.length} leads to WhatsApp sequence!`, 'Success', 4);
      } catch (e) {}
    } else {
      Logger.log(`❌ Backend returned error ${statusCode}: ${responseBody}`);
    }
  } catch (err) {
    Logger.log(`❌ UrlFetchApp error: ${err.message}`);
  }
}

/**
 * Triggers queue processing on the backend so follow-up videos & pricing deliver immediately.
 */
function flushBackendQueue(config) {
  const cfg = config || getConfig();
  try {
    const queueUrl = cfg.BACKEND_URL.replace(/\/leads\/webhook\/?$/, '/queue/process');
    UrlFetchApp.fetch(queueUrl, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
    });
    Logger.log('⚡ Queue flush trigger sent to backend.');
  } catch (err) {
    Logger.log('Queue flush warning: ' + err.message);
  }
}
