// Read-only bridge for the existing Registration Assistants Log Sheet.
const QUEUE_TAB = 'Log Sheet';
const OUTCOMES = ['answered in the main room','left the gmeet vo','answered in a br with scho reg assts.','assisted via chat','answered in a br with scholarship officer'];
const OFFICER_LABELS = { 'ate tin':'tin', 'ate michelle':'michelle', 'kuya la':'la', 'ate raine':'raine' };
const OFFICER_SHORT_LABELS = ['tin', 'michelle', 'la', 'raine'];

function breakoutOfficer_(adjacentCell, nameCell) {
  const label = String(adjacentCell || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/^for /, '');
  if (Object.prototype.hasOwnProperty.call(OFFICER_LABELS, label)) return OFFICER_LABELS[label];
  if (OFFICER_SHORT_LABELS.includes(label)) return label;

  // Support notes appended to the name, e.g. "Sample Scholar (for Ate Tin)".
  const suffix = String(nameCell).trim().match(/[\s(\[:/–—-](ate\s+tin|ate\s+michelle|kuya\s+la|ate\s+raine)[\s)\]]*$/i);
  if (suffix) return OFFICER_LABELS[suffix[1].toLowerCase().replace(/\s+/g, ' ')];
  const shortSuffix = String(nameCell).match(/[(\[:/–—-]\s*(?:for\s+)?(tin|michelle|la|raine)[\s)\]]*$/i);
  return shortSuffix ? shortSuffix[1].toLowerCase() : null;
}
function setupSchoQueue() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book || !book.getSheetByName(QUEUE_TAB)) throw new Error('Open Apps Script from the existing registration spreadsheet; check the Log Sheet tab name.');
  const props = PropertiesService.getScriptProperties();
  if ((props.getProperty('SCHOQUEUE_API_KEY') || '').length < 32) throw new Error('Set a strong SCHOQUEUE_API_KEY in Script properties first (at least 32 characters).');
  props.setProperty('QUEUE_SPREADSHEET_ID', book.getId());
}
function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() { return json_({ok:false,error:'POST required'}); }
function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    const key = props.getProperty('SCHOQUEUE_API_KEY');
    if (!key || typeof req.key !== 'string' || req.key !== key) return json_({ok:false,error:'Unauthorized'});
    const sheet = SpreadsheetApp.openById(props.getProperty('QUEUE_SPREADSHEET_ID')).getSheetByName(QUEUE_TAB);
    if (!sheet) return json_({ok:false,error:'Log Sheet not found'});
    const rows = sheet.getDataRange().getDisplayValues();
    const now = new Date();
    const current = Utilities.formatDate(now,'Asia/Manila','MMMM d').toUpperCase()+' - '+(Number(Utilities.formatDate(now,'Asia/Manila','H'))<12?'AM':'PM');
    return json_({ok:true,...buildQueue_(rows,req.session,current),updatedAt:now.toISOString()});
  } catch (_) { return json_({ok:false,error:'Unable to read queue'}); }
}
// Sheet columns B=number, C=addressed, E=name, F=adjacent note, I=outcome.
// Session header matches examples such as DECEMBER 16 - AM.
function buildQueue_(rows, requested, current) {
  const sessions = [];
  let session = null;
  for (let i=0;i<rows.length;i++) {
    const row=rows[i];
    const heading = row.map(v=>String(v||'').trim()).find(v=>/^(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER)\s+\d{1,2}\s*[-–—]\s*(AM|PM)$/i.test(v));
    if (heading) {
      const label=heading.toUpperCase().replace(/\s*[-–—]\s*/,' - ').replace(/\s+/g,' ');
      session={id:String(i+1),label,serving:[],main:[],breakout:[],breakoutByOfficer:{tin:0,michelle:0,la:0,raine:0}};
      sessions.push(session); continue;
    }
    if (!session) continue;
    const number=String(row[1]||'').trim(), status=String(row[2]||'').trim().toLowerCase(), name=String(row[4]||'').trim(), outcome=String(row[8]||'').trim().toLowerCase();
    if (!/^\d+$/.test(number) || !name || OUTCOMES.includes(outcome)) continue;
    const person={number,name};
    if(status==='now serving') session.serving.push(person);
    else if(status==='waiting main room') session.main.push(person);
    else if(status==='br waiting') {
      session.breakout.push(person);
      const officer = breakoutOfficer_(row[5], name);
      if (officer) session.breakoutByOfficer[officer]++;
    }
  }
  const active = requested ? sessions.find(s=>s.id===String(requested)) : sessions.find(s=>s.label===current);
  return {sessions:sessions.map(({id,label})=>({id,label})),session:active?active.label:null,serving:active?active.serving:[],main:active?active.main:[],breakout:active?active.breakout:[],breakoutByOfficer:active?active.breakoutByOfficer:null};
}
