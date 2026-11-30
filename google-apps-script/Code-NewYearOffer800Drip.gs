/**
 * ============================================================================
 * PixodaWhatsApp Automation - New Year ₹1,000 Offer (800 Leads Daily Drip)
 * ============================================================================
 * Target Sheet URL:
 *   https://docs.google.com/spreadsheets/d/1ofdmBTO09U3dYtjUvOUQesNM3QPK6xqhgZ0cnqvyTr4/edit?gid=774275530#gid=774275530
 * Target Tab GID: 774275530
 * Columns: full_name, phone_number, email_address, city
 *
 * Drip Settings:
 *   - Sends up to 3 leads per hour during business hours (10 AM - 7 PM IST)
 *   - Hard-capped at 20 leads per day (resets automatically at midnight IST)
 *   - Rotates between Message 1 (Tamil), Message 2 (English), Message 3 (Tanglish)
 * ============================================================================
 */

const DEFAULT_CONFIG = {
  BACKEND_URL: 'https://pixodaautomation.vercel.app/api/leads/webhook',
  WEBHOOK_SECRET: 'my_secure_webhook_secret_2026',
  CAMPAIGN_NAME: 'Pixoda - New Year 1000 Offer (800 Drip)',
  SPREADSHEET_ID: '1ofdmBTO09U3dYtjUvOUQesNM3QPK6xqhgZ0cnqvyTr4',
  TARGET_SHEET_GID: 774275530,
  PROCESSED_COLUMN_NAME: 'Automated_Status',
  DAILY_LIMIT: 20,
  HOURLY_BATCH_SIZE: 3,
  BUSINESS_HOUR_START: 10, // 10:00 AM IST
  BUSINESS_HOUR_END: 19,   // Stops at 7:00 PM IST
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
    DAILY_LIMIT: parseInt(props.getProperty('DAILY_LIMIT') || String(DEFAULT_CONFIG.DAILY_LIMIT), 10),
    HOURLY_BATCH_SIZE: parseInt(props.getProperty('HOURLY_BATCH_SIZE') || String(DEFAULT_CONFIG.HOURLY_BATCH_SIZE), 10),
    BUSINESS_HOUR_START: parseInt(props.getProperty('BUSINESS_HOUR_START') || String(DEFAULT_CONFIG.BUSINESS_HOUR_START), 10),
    BUSINESS_HOUR_END: parseInt(props.getProperty('BUSINESS_HOUR_END') || String(DEFAULT_CONFIG.BUSINESS_HOUR_END), 10),
  };
}

/**
 * Custom Menu inside Google Sheets.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 Pixoda Drip (20/Day)')
    .addItem('▶️ Send Next Batch Now (Up to 3)', 'processDailyDripManual')
    .addSeparator()
    .addItem('⏰ Start 24/7 Hourly Drip (20/Day)', 'setupHourlyDripTrigger')
    .addItem('📊 Check Today\'s Sent Count', 'checkDailyProgress')
    .addToUi();
}

/**
 * Finds the exact tab by GID (774275530).
 */
function getTargetSheet(ss, config) {
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === config.TARGET_SHEET_GID) {
      return sheets[i];
    }
  }
  return ss.getActiveSheet();
}

/**
 * Installs an hourly background trigger in Google Cloud.
 * Sends 3 leads/hour during 10 AM - 7 PM IST until 20 leads/day are reached.
 */
function setupHourlyDripTrigger() {
  const existingTriggers = ScriptApp.getProjectTriggers();
  for (let i = 0; i < existingTriggers.length; i++) {
    if (existingTriggers[i].getHandlerFunction() === 'processDailyDrip') {
      ScriptApp.deleteTrigger(existingTriggers[i]);
    }
  }

  ScriptApp.newTrigger('processDailyDrip')
    .timeBased()
    .everyHours(1)
    .create();

  Logger.log('✅ Hourly Drip trigger installed! Will send 3 leads/hour (max 20/day, 10 AM - 7 PM IST).');
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast('Hourly Drip active! Max 20 leads/day.', 'Pixoda Drip', 5);
  } catch (e) {}
}

/**
 * Shows today's sent count in logs / toast.
 */
function checkDailyProgress() {
  const config = getConfig();
  const props = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  const savedDate = props.getProperty('DRIP_DATE') || '';
  const count = savedDate === today ? parseInt(props.getProperty('DRIP_COUNT') || '0', 10) : 0;

  const msg = `Today (${today}): ${count} / ${config.DAILY_LIMIT} leads sent.`;
  Logger.log('📊 ' + msg);
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'Daily Drip Status', 5);
  } catch (e) {}
}

/**
 * Manual run option (bypasses business hour check so you can test anytime).
 */
function processDailyDripManual() {
  processDailyDrip(true);
}

/**
 * Main scheduled drip function: Enforces business hours and the 20/day cap.
 */
function processDailyDrip(ignoreHoursCheck) {
  const config = getConfig();
  const props = PropertiesService.getScriptProperties();

  const now = new Date();
  const today = Utilities.formatDate(now, 'Asia/Kolkata', 'yyyy-MM-dd');
  const currentHour = parseInt(Utilities.formatDate(now, 'Asia/Kolkata', 'H'), 10);

  if (!ignoreHoursCheck && (currentHour < config.BUSINESS_HOUR_START || currentHour >= config.BUSINESS_HOUR_END)) {
    Logger.log(`⏸️ Outside business hours (${currentHour}:00 IST). Active window: ${config.BUSINESS_HOUR_START}:00 - ${config.BUSINESS_HOUR_END}:00 IST.`);
    return;
  }

  // Check & reset daily counter if it's a new day
  const savedDate = props.getProperty('DRIP_DATE') || '';
  let sentToday = savedDate === today ? parseInt(props.getProperty('DRIP_COUNT') || '0', 10) : 0;

  if (sentToday >= config.DAILY_LIMIT) {
    Logger.log(`✅ Daily limit reached (${sentToday}/${config.DAILY_LIMIT} sent on ${today}). Resuming tomorrow!`);
    flushBackendQueue(config);
    return;
  }

  const remainingToday = config.DAILY_LIMIT - sentToday;
  const batchLimit = Math.min(config.HOURLY_BATCH_SIZE, remainingToday);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = getTargetSheet(ss, config);
  const sheetName = sheet.getName();
  const data = sheet.getDataRange().getValues();

  if (data.length < 2) {
    Logger.log(`ℹ️ Tab "${sheetName}" has no data rows.`);
    return;
  }

  const headers = data[0].map(h => String(h || '').trim());

  let nameCol = headers.findIndex(h => /^(full[\s_-]*name|name)$/i.test(h));
  if (nameCol === -1) nameCol = 0;

  let phoneCol = headers.findIndex(h => /^(phone[\s_-]*number|phone|mobile|whatsapp)$/i.test(h));
  if (phoneCol === -1) phoneCol = 1;

  let emailCol = headers.findIndex(h => /^(email[\s_-]*address|email)$/i.test(h));
  let cityCol = headers.findIndex(h => /^city$/i.test(h));

  let processedCol = headers.findIndex(h => h.toLowerCase() === config.PROCESSED_COLUMN_NAME.toLowerCase());
  if (processedCol === -1) {
    processedCol = headers.length;
    sheet.getRange(1, processedCol + 1).setValue(config.PROCESSED_COLUMN_NAME);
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

    if (!phone) continue;

    // Clean Facebook/Meta "p:" prefix and formatting
    phone = phone.replace(/^p:/i, '').replace(/['`\s\-\(\)]/g, '').trim();
    if (!phone) continue;

    const email = emailCol !== -1 && row[emailCol] ? String(row[emailCol]).trim() : '';
    const city = cityCol !== -1 && row[cityCol] ? String(row[cityCol]).trim() : '';
    const rowNumber = r + 1;

    leadsToSend.push({
      externalId: `sheet_${config.SPREADSHEET_ID}_row_${rowNumber}`,
      name: name || 'Business Owner',
      phone,
      email: email || undefined,
      sourceSheet: config.CAMPAIGN_NAME,
      consentStatus: 'granted',
      customData: {
        SheetRow: rowNumber,
        SheetName: sheetName,
        city,
      },
    });

    rowsToUpdate.push(rowNumber);

    if (leadsToSend.length >= batchLimit) {
      break;
    }
  }

  if (leadsToSend.length === 0) {
    Logger.log('🎉 All 800+ leads in this sheet have been processed!');
    flushBackendQueue(config);
    return;
  }

  Logger.log(`🚀 Sending ${leadsToSend.length} leads (Today's progress: ${sentToday}/${config.DAILY_LIMIT})...`);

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

      const newTotal = sentToday + leadsToSend.length;
      props.setProperty('DRIP_DATE', today);
      props.setProperty('DRIP_COUNT', String(newTotal));

      Logger.log(`✅ Sent ${leadsToSend.length} leads! Today's total: ${newTotal}/${config.DAILY_LIMIT}.`);
      flushBackendQueue(config);

      try {
        SpreadsheetApp.getActiveSpreadsheet().toast(`Sent ${leadsToSend.length} leads (${newTotal}/${config.DAILY_LIMIT} today)`, 'Drip Success', 4);
      } catch (e) {}
    } else {
      Logger.log(`❌ Backend returned error ${statusCode}: ${responseBody}`);
    }
  } catch (err) {
    Logger.log(`❌ UrlFetchApp error: ${err.message}`);
  }
}

/**
 * Flushes backend queue immediately.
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
  } catch (err) {
    Logger.log('Queue flush warning: ' + err.message);
  }
}
