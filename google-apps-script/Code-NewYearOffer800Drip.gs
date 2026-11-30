/**
 * ============================================================================
 * PixodaWhatsApp Automation - New Year ₹1,000 Offer (800 Leads Daily Drip)
 * ============================================================================
 * Add this as a SECOND script file in Apps Script (e.g., "NewYearDrip.gs")
 * so it runs safely alongside your existing "Code.gs" (Real Estate AI tab).
 *
 * Target Tab GID: 774275530
 * Drip Settings:
 *   - Sends up to 3 leads per hour during business hours (10 AM - 7 PM IST)
 *   - Hard-capped at 20 leads per day (resets automatically at midnight IST)
 *   - Rotates between Message 1 (Tamil), Message 2 (English), Message 3 (Tanglish)
 * ============================================================================
 */

const DRIP_CONFIG = {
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

/**
 * Custom Menu inside Google Sheets.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 Pixoda Drip (20/Day)')
    .addItem('▶️ Send Next Batch Now (Up to 3)', 'drip_processDailyManual')
    .addSeparator()
    .addItem('⏰ Start 24/7 Hourly Drip (20/Day)', 'drip_setupHourlyTrigger')
    .addItem('📊 Check Today\'s Sent Count', 'drip_checkProgress')
    .addToUi();
}

/**
 * Finds the exact 800-lead tab by GID (774275530).
 */
function drip_getTargetSheet(ss) {
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId() === DRIP_CONFIG.TARGET_SHEET_GID) {
      return sheets[i];
    }
  }
  return null;
}

/**
 * Installs an hourly background trigger in Google Cloud.
 * Sends 3 leads/hour during 10 AM - 7 PM IST until 20 leads/day are reached.
 */
function drip_setupHourlyTrigger() {
  const existingTriggers = ScriptApp.getProjectTriggers();
  for (let i = 0; i < existingTriggers.length; i++) {
    if (existingTriggers[i].getHandlerFunction() === 'drip_processDaily') {
      ScriptApp.deleteTrigger(existingTriggers[i]);
    }
  }

  ScriptApp.newTrigger('drip_processDaily')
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
function drip_checkProgress() {
  const props = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyyy-MM-dd');
  const savedDate = props.getProperty('DRIP_DATE') || '';
  const count = savedDate === today ? parseInt(props.getProperty('DRIP_COUNT') || '0', 10) : 0;

  const msg = `Today (${today}): ${count} / ${DRIP_CONFIG.DAILY_LIMIT} leads sent.`;
  Logger.log('📊 ' + msg);
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast(msg, 'Daily Drip Status', 5);
  } catch (e) {}
}

/**
 * Manual run option (bypasses business hour check so you can test anytime).
 */
function drip_processDailyManual() {
  drip_processDaily(true);
}

/**
 * Main scheduled drip function: Enforces business hours and the 20/day cap.
 */
function drip_processDaily(ignoreHoursCheck) {
  const props = PropertiesService.getScriptProperties();

  const now = new Date();
  const today = Utilities.formatDate(now, 'Asia/Kolkata', 'yyyy-MM-dd');
  const currentHour = parseInt(Utilities.formatDate(now, 'Asia/Kolkata', 'H'), 10);

  if (!ignoreHoursCheck && (currentHour < DRIP_CONFIG.BUSINESS_HOUR_START || currentHour >= DRIP_CONFIG.BUSINESS_HOUR_END)) {
    Logger.log(`⏸️ Outside business hours (${currentHour}:00 IST). Active window: ${DRIP_CONFIG.BUSINESS_HOUR_START}:00 - ${DRIP_CONFIG.BUSINESS_HOUR_END}:00 IST.`);
    return;
  }

  const savedDate = props.getProperty('DRIP_DATE') || '';
  let sentToday = savedDate === today ? parseInt(props.getProperty('DRIP_COUNT') || '0', 10) : 0;

  if (sentToday >= DRIP_CONFIG.DAILY_LIMIT) {
    Logger.log(`✅ Daily limit reached (${sentToday}/${DRIP_CONFIG.DAILY_LIMIT} sent on ${today}). Resuming tomorrow!`);
    drip_flushQueue();
    return;
  }

  const remainingToday = DRIP_CONFIG.DAILY_LIMIT - sentToday;
  const batchLimit = Math.min(DRIP_CONFIG.HOURLY_BATCH_SIZE, remainingToday);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = drip_getTargetSheet(ss);
  if (!sheet) {
    Logger.log(`❌ Could not find tab with GID ${DRIP_CONFIG.TARGET_SHEET_GID}.`);
    return;
  }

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

  let processedCol = headers.findIndex(h => h.toLowerCase() === DRIP_CONFIG.PROCESSED_COLUMN_NAME.toLowerCase());
  if (processedCol === -1) {
    processedCol = headers.length;
    sheet.getRange(1, processedCol + 1).setValue(DRIP_CONFIG.PROCESSED_COLUMN_NAME);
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
      externalId: `sheet_${DRIP_CONFIG.SPREADSHEET_ID}_row_${rowNumber}`,
      name: name || 'Business Owner',
      phone,
      email: email || undefined,
      sourceSheet: DRIP_CONFIG.CAMPAIGN_NAME,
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
    Logger.log('🎉 All leads in this tab have been processed!');
    drip_flushQueue();
    return;
  }

  Logger.log(`🚀 Sending ${leadsToSend.length} leads from "${sheetName}" (Today's progress: ${sentToday}/${DRIP_CONFIG.DAILY_LIMIT})...`);

  const payload = {
    sourceSheet: DRIP_CONFIG.CAMPAIGN_NAME,
    leads: leadsToSend,
  };

  const options = {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-webhook-secret': DRIP_CONFIG.WEBHOOK_SECRET,
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  };

  try {
    const response = UrlFetchApp.fetch(DRIP_CONFIG.BACKEND_URL, options);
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

      Logger.log(`✅ Sent ${leadsToSend.length} leads! Today's total: ${newTotal}/${DRIP_CONFIG.DAILY_LIMIT}.`);
      drip_flushQueue();

      try {
        SpreadsheetApp.getActiveSpreadsheet().toast(`Sent ${leadsToSend.length} leads (${newTotal}/${DRIP_CONFIG.DAILY_LIMIT} today)`, 'Drip Success', 4);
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
function drip_flushQueue() {
  try {
    const queueUrl = DRIP_CONFIG.BACKEND_URL.replace(/\/leads\/webhook\/?$/, '/queue/process');
    UrlFetchApp.fetch(queueUrl, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'X-Webhook-Secret': DRIP_CONFIG.WEBHOOK_SECRET,
      },
      payload: JSON.stringify({ batchSize: 10 }),
      muteHttpExceptions: true,
    });
  } catch (err) {
    Logger.log('Queue flush warning: ' + err.message);
  }
}
