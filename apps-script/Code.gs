// Deploy as a Web App, execute as owner, access: Anyone. Set the two
// PASSWORD_* script properties before deployment. Never put them in the SPA.
const SPREADSHEET_ID = '1M3pYhe5A0YppsVXLDNj-SJDatSnniTXz5VUlEOjtStk';
const USERS = Object.freeze({
  boywithdragons: { tab: 'Sheet1', property: 'PASSWORD_BOYWITHDRAGONS', requirePassword: true },
  missdragon: { tab: 'Sheet2', property: 'PASSWORD_MISSDRAGON', requirePassword: true },
  NuLl: { tab: 'Sheet3', requirePassword: false }
});
const HEADERS = ['Company Name','Job Profile','Job Link','Type','Salary Offered','Date Applied','Got Reply?','Column 1','Response Date','Status','Followed Up?','Interview Invited?','2nd Round Interview','3rd Round Interview','Final Interview'];
function grid_(sheet) { return sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), Math.max(15, sheet.getLastColumn())).getDisplayValues(); }
function revision_(grid) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(grid));
  return bytes.map(byte => ('0' + (byte & 255).toString(16)).slice(-2)).join('');
}
function validHeaders_(grid) { return !grid[0].some(Boolean) || HEADERS.every((header, index) => grid[0][index] === header); }
function ensureTabs_() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    Object.keys(USERS).forEach(username => {
      const tabName = USERS[username].tab;
      let tab = spreadsheet.getSheetByName(tabName);
      if (!tab) {
        tab = spreadsheet.insertSheet(tabName);
        tab.getRange(1, 1, 1, 15).setValues([HEADERS]);
      }
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}

function respond_(data) { return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  try {
    const request = JSON.parse(e.postData.contents);
    const user = Object.prototype.hasOwnProperty.call(USERS, request.username) ? USERS[request.username] : null;
    if (!user || (request.tab && request.tab !== user.tab)) throw new Error('Unauthorized');
    const cache = CacheService.getScriptCache();
    if (request.action === 'login') {
      const failureKey = 'login-fail:' + request.username;
      if (Number(cache.get(failureKey) || 0) >= 10) throw new Error('Too many login attempts. Try again later.');
      const expected = user.requirePassword ? PropertiesService.getScriptProperties().getProperty(user.property) : '';
      if (expected === null || typeof request.password !== 'string' || request.password !== expected) {
        cache.put(failureKey, String(Number(cache.get(failureKey) || 0) + 1), 900);
        throw new Error('Invalid username or password');
      }
      cache.remove(failureKey);
      ensureTabs_();
      const token = Utilities.getUuid() + Utilities.getUuid();
      cache.put('session:' + token, request.username, 21600);
      return respond_({ ok: true, token: token, tab: user.tab });
    }
    if (!request.token || cache.get('session:' + request.token) !== request.username) throw new Error('Unauthorized');
    if (request.action === 'logout') { cache.remove('session:' + request.token); return respond_({ ok: true }); }
    const sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(user.tab);
    if (!sheet) throw new Error('Mapped tab does not exist');
    if (request.action === 'read') {
      const grid = grid_(sheet);
      if (!validHeaders_(grid)) throw new Error('Tracker headers do not match');
      return respond_({ ok: true, revision: revision_(grid), headers: grid[0], rows: grid.slice(1).filter(row => row.some(Boolean)) });
    }
    if (request.action === 'write') {
      if (!Array.isArray(request.rows) || request.rows.length > 5000 || typeof request.revision !== 'string' || JSON.stringify(request.headers) !== JSON.stringify(HEADERS)) throw new Error('Invalid tracker payload');
      const rows = request.rows.map(row => {
        if (!Array.isArray(row) || row.length < 15 || row.length > 100) throw new Error('Invalid tracker row');
        return row.map(cell => { const value = String(cell == null ? '' : cell); if (value.length > 50000) throw new Error('Cell too long'); return /^[=+\-@]/.test(value) ? "'" + value : value; });
      });
      const lock = LockService.getScriptLock(); lock.waitLock(30000);
      try {
        const current = grid_(sheet);
        if (!validHeaders_(current)) throw new Error('Tracker headers do not match');
        if (revision_(current) !== request.revision) throw new Error('Sheet changed since the last sync. Refresh before saving.');
        const previousCount = sheet.getLastRow();
        const width = Math.max(current[0].length, 15, ...rows.map(row => row.length));
        const header = current[0].slice();
        HEADERS.forEach((value, index) => { header[index] = value; });
        while (header.length < width) header.push('');
        const paddedRows = rows.map(row => { while (row.length < width) row.push(''); return row; });
        sheet.getRange(1, 1, paddedRows.length + 1, width).setValues([header].concat(paddedRows));
        if (previousCount > paddedRows.length + 1) sheet.getRange(paddedRows.length + 2, 1, previousCount - paddedRows.length - 1, width).clearContent();
        SpreadsheetApp.flush();
        return respond_({ ok: true, count: rows.length, revision: revision_(grid_(sheet)) });
      } finally { lock.releaseLock(); }
    }
    throw new Error('Unknown action');
  } catch (error) { return respond_({ ok: false, error: String(error.message || error) }); }
}
