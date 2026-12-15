// Optional Google Sheets backend. See README.md for deployment instructions.
const QUEUE_SHEET = 'SchoQueue';
const DEFAULT_QUEUE = {status:'closed', now:'', next:'', waiting:[], updatedAt:''};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('page').setTitle('OAA Virtual Office · SchoQueue');
}

// Run once manually from the Apps Script editor of a spreadsheet.
function setupSchoQueue() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book) throw new Error('Open Apps Script from your queue spreadsheet, then run setupSchoQueue.');
  const props = PropertiesService.getScriptProperties();
  props.setProperty('QUEUE_SPREADSHEET_ID', book.getId());
  let sheet = book.getSheetByName(QUEUE_SHEET);
  if (!sheet) sheet = book.insertSheet(QUEUE_SHEET);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1,1,6,2).setValues([
      ['Field','Value'], ['Office status','closed'], ['Now serving',''],
      ['Up next',''], ['Waiting queue (one number per line)',''], ['Last updated','']
    ]);
    sheet.getRange('B2:B6').setNumberFormat('@');
    sheet.getRange('B2').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['open','break','closed'],true).setAllowInvalid(false).build());
    sheet.getRange('B5').setWrap(true);
    sheet.setColumnWidth(1,260);
    sheet.setColumnWidth(2,320);
    sheet.getRange('A1:B1').setBackground('#0c4057').setFontColor('#ffffff').setFontWeight('bold');
  }
  if (!props.getProperty('STAFF_PASSCODE')) {
    throw new Error('Sheet created. Add a strong STAFF_PASSCODE in Project Settings → Script properties before deployment.');
  }
}

function queueSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('QUEUE_SPREADSHEET_ID');
  if (!id) throw new Error('Queue is not set up.');
  const s = SpreadsheetApp.openById(id).getSheetByName(QUEUE_SHEET);
  if (!s) throw new Error('Queue sheet is missing.');
  return s;
}

function getQueue() {
  const v = queueSheet_().getRange('B2:B6').getDisplayValues().map(row => row[0]);
  return {
    status: ['open','break','closed'].includes(v[0]) ? v[0] : DEFAULT_QUEUE.status,
    now: v[1], next: v[2],
    waiting: v[3].split(/\r?\n/).map(s => s.trim()).filter(Boolean).slice(0,100),
    updatedAt: v[4]
  };
}

// Staff passcode never leaves server-side script properties.
// All writes are validated and serialized across editors.
function saveQueue(data, passcode) {
  const expected = PropertiesService.getScriptProperties().getProperty('STAFF_PASSCODE');
  if (!expected || typeof passcode !== 'string' || passcode !== expected) {
    throw new Error('Incorrect staff passcode.');
  }
  if (!data || !['open','break','closed'].includes(data.status) ||
      typeof data.now !== 'string' || data.now.length > 80 ||
      typeof data.next !== 'string' || data.next.length > 80 ||
      !Array.isArray(data.waiting) || data.waiting.length > 100 ||
      data.waiting.some(v => typeof v !== 'string' || v.length > 80)) {
    throw new Error('Invalid queue information.');
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const clean = s => String(s).trim();
    // Prefix text beginning with formula operators to prevent formula evaluation.
    const literal = s => /^[=+\-@]/.test(s) ? "'" + s : s;
    const sheet = queueSheet_();
    sheet.getRange('B2:B6').setNumberFormat('@').setValues([
      [data.status],[literal(clean(data.now))],[literal(clean(data.next))],
      [literal(data.waiting.map(clean).filter(Boolean).join('\n'))],[new Date().toISOString()]
    ]);
    SpreadsheetApp.flush();
    return getQueue();
  } finally {
    lock.releaseLock();
  }
}
