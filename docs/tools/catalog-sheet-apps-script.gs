// Lawfecta Tech catalog sheet: writes the tools members suggest on the tab "Suggested by members".
// DELA sends {"payload": "...", "signature": "..."} signed with CATALOG_SHEET_SECRET (the same secret is in Supabase).
// It only adds or updates rows on "Suggested by members", keyed by Suggestion id, columns A to H.
// It never touches the tabs "Tools" or "Lists", and never the Decision column (I), which is the Team's.
// Setup steps: docs/briefs/catalog-sheet.md. Run setup() once, then deploy as a web app.

var TAB = 'Suggested by members';

function doPost(e) {
  var secret = PropertiesService.getScriptProperties().getProperty('CATALOG_SHEET_SECRET');
  if (!secret) return answer({ ok: false, reason: 'no_secret_in_script' });
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (x) { return answer({ ok: false, reason: 'bad_request' }); }
  if (!body || typeof body.payload !== 'string' || typeof body.signature !== 'string') return answer({ ok: false, reason: 'bad_request' });
  var mac = Utilities.computeHmacSha256Signature(body.payload, secret, Utilities.Charset.UTF_8);
  var hex = mac.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  if (hex !== body.signature) return answer({ ok: false, reason: 'bad_signature' });
  var p = JSON.parse(body.payload);
  if (p.kind !== 'dela.catalog_suggestions' || Math.abs(Date.now() - Date.parse(p.sent_at)) > 10 * 60 * 1000) return answer({ ok: false, reason: 'too_old' });
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB);
    if (!sh) return answer({ ok: false, reason: 'no_suggested_tab' });
    var last = sh.getLastRow();
    var ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    var added = 0, updated = 0;
    (p.suggestions || []).forEach(function (s) {
      var looks = s.state === 'in_catalog' ? 'In the catalog now' : s.looks_like ? 'Looks like: ' + s.looks_like : '';
      var row = [s.id, s.name, s.website, s.help_link, s.firms, s.first_seen, s.last_seen, looks].map(asText);
      var i = ids.indexOf(String(s.id));
      if (i >= 0) { sh.getRange(i + 2, 1, 1, 8).setValues([row]); updated++; }
      else { sh.getRange(sh.getLastRow() + 1, 1, 1, 8).setValues([row]); ids.push(String(s.id)); added++; }
    });
    return answer({ ok: true, added: added, updated: updated });
  } finally {
    lock.releaseLock();
  }
}

// A value a member typed is written as text, never as a formula
function asText(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;
  return v;
}

function answer(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Run once (Run button, choose setup). It makes the secret and shows it in the Execution log, to copy into Supabase.
// Running it again shows the same secret; it never makes a new one by itself.
function setup() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('CATALOG_SHEET_SECRET');
  if (!s) {
    s = Utilities.getUuid().split('-').join('') + Utilities.getUuid().split('-').join('');
    props.setProperty('CATALOG_SHEET_SECRET', s);
  }
  Logger.log('CATALOG_SHEET_SECRET = ' + s);
}
