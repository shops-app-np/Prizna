/**
 * Prizna Fancy – shared data server (free, runs in your own Google account)
 * प्रिज्ना फेन्सी – साझा डाटा (तपाईंकै Google account मा, निःशुल्क)
 *
 * Paste this whole file into Extensions → Apps Script of a new Google Sheet,
 * then Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Copy the Web app URL into the app: More → Settings → Shared data.
 */
const SHEET = "data";
const FOLDER = "Prizna Fancy photos";

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.appendRow(["collection", "id", "updated", "deleted", "json"]);
    s.getRange("A:B").setNumberFormat("@");
    s.setFrozenRows(1);
  }
  return s;
}

function folder_() {
  const it = DriveApp.getFoldersByName(FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER);
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return out_({ ok: true, app: "Prizna Fancy shared data", time: Date.now() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const b = JSON.parse(e.postData.contents);
    const props = PropertiesService.getScriptProperties();
    let key = props.getProperty("KEY");
    // The first phone that connects sets the secret key. Every other phone must send the same key.
    if (!key && b.action === "claim" && b.key && String(b.key).length >= 16) {
      props.setProperty("KEY", String(b.key));
      key = String(b.key);
    }
    if (!key || b.key !== key) return out_({ ok: false, error: "wrong key" });
    if (b.action === "claim" || b.action === "ping") return out_({ ok: true, time: Date.now() });

    if (b.action === "sync") {
      const s = sheet_();
      const now = Date.now();
      const last = s.getLastRow();
      const vals = last > 1 ? s.getRange(2, 1, last - 1, 5).getValues() : [];
      const index = {};
      vals.forEach(function (r, i) { index[r[0] + "|" + r[1]] = i; });
      const changes = b.changes || [];
      changes.forEach(function (ch) {
        const k = ch.c + "|" + ch.id;
        const row = [String(ch.c), String(ch.id), now, ch.del ? 1 : 0, ch.del ? "" : String(ch.j || "")];
        if (k in index) vals[index[k]] = row; else { index[k] = vals.length; vals.push(row); }
      });
      if (changes.length && vals.length) s.getRange(2, 1, vals.length, 5).setValues(vals);
      const since = Number(b.since) || 0;
      const rows = [];
      vals.forEach(function (r) {
        if (Number(r[2]) > since) rows.push({ c: String(r[0]), id: String(r[1]), del: Number(r[3]) ? 1 : 0, j: String(r[4] || "") });
      });
      return out_({ ok: true, time: now, rows: rows });
    }

    if (b.action === "img_put") {
      const f = folder_();
      const old = f.getFilesByName(String(b.id));
      if (!old.hasNext()) f.createFile(String(b.id), String(b.data || ""), MimeType.PLAIN_TEXT);
      return out_({ ok: true });
    }

    if (b.action === "img_get") {
      const it = folder_().getFilesByName(String(b.id));
      if (!it.hasNext()) return out_({ ok: false, error: "no image" });
      return out_({ ok: true, data: it.next().getBlob().getDataAsString() });
    }

    return out_({ ok: false, error: "unknown action" });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
