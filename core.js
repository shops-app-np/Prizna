/* Prizna Fancy app: core (storage, dates, language understanding, alerts, helpers) */
(function(){
const D = window.PF_DATA;
const PF = window.PF = {};

/* ---------- small helpers ---------- */
PF.$ = s => document.querySelector(s);
PF.$$ = s => [...document.querySelectorAll(s)];
PF.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
PF.uid = p => (p||"x") + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const NEP = "०१२३४५६७८९";
PF.toNe = s => String(s).replace(/[0-9]/g, d => NEP[d]);
PF.rs = n => "Rs " + Math.round(+n||0).toLocaleString("en-IN");
PF.L = (en, ne) => en + (ne ? " · " + ne : "");

/* ---------- Nepali (BS) dates ---------- */
const AD0 = new Date(D.BS_START.ad + "T00:00:00");
PF.toBS = (date) => {
  const d = new Date(date); const day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  let diff = Math.round((day0 - AD0) / 86400000); let y = D.BS_START.bs, m = 0;
  if (diff < 0) return {y:0,m:0,d:0,wd:d.getDay()};
  while (D.BS[y] && diff >= D.BS[y][m]) { diff -= D.BS[y][m]; m++; if (m > 11) { m = 0; y++; } }
  return {y, m, d: diff + 1, wd: d.getDay()};
};
PF.bsLabel = (ts, withTime=true) => {
  const b = PF.toBS(ts), dt = new Date(ts);
  if (!b.y) return dt.toLocaleDateString();
  const mo = D.BS_MONTHS[b.m], wd = D.DAYS[b.wd];
  let s = `${PF.toNe(b.y)} ${mo[1]} ${PF.toNe(b.d)}, ${wd[1]}`;
  if (withTime) s += ` · ${dt.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})}`;
  return s;
};
PF.bsLabelEn = (ts) => { const b = PF.toBS(ts), dt = new Date(ts); return `${b.y} ${D.BS_MONTHS[b.m][0]} ${b.d}, ${D.DAYS[b.wd][0]} (${dt.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})})`; };
PF.todayKey = () => { const b = PF.toBS(Date.now()); return `${b.y}-${b.m}-${b.d}`; };
PF.dayKey = ts => { const b = PF.toBS(ts); return `${b.y}-${b.m}-${b.d}`; };

/* ---------- storage: IndexedDB with localStorage fallback ---------- */
let db = null;
function openDB(){ return new Promise(res => {
  try { const r = indexedDB.open("prizna-fancy", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("kv"); r.result.createObjectStore("img"); };
    r.onsuccess = () => { db = r.result; res(db); }; r.onerror = () => res(null);
  } catch(e) { res(null); } }); }
function idb(store, mode, fn){ return new Promise(res => { if (!db) return res(null);
  try { const tx = db.transaction(store, mode); const st = tx.objectStore(store); const rq = fn(st);
    tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => res(null); } catch(e) { res(null); } }); }
PF.loadState = async () => { await openDB();
  let s = await idb("kv","readonly", st => st.get("state"));
  if (!s) { try { s = JSON.parse(localStorage.getItem("prizna-state")||"null"); } catch(e) {} }
  return s; };
let saveTimer = null;
PF.save = (noSync) => { if (!noSync && PF.queueSync && PF.role) PF.queueSync(); clearTimeout(saveTimer); saveTimer = setTimeout(async () => {
  const snap = JSON.parse(JSON.stringify(PF.S));
  const ok = await idb("kv","readwrite", st => st.put(snap, "state"));
  if (ok === null && !db) { try { localStorage.setItem("prizna-state", JSON.stringify(snap)); } catch(e) {} }
}, 150); };
const imgCache = new Map();
PF.putImg = async (data) => { const id = PF.uid("img"); imgCache.set(id, data);
  const ok = await idb("img","readwrite", st => st.put(data, id));
  if (ok === null && !db) { try { localStorage.setItem("pf-img-"+id, data); } catch(e) {} }
  return id; };
PF.getImg = async (id) => { if (!id) return ""; if (imgCache.has(id)) return imgCache.get(id);
  let d = await idb("img","readonly", st => st.get(id)); if (!d) { try { d = localStorage.getItem("pf-img-"+id); } catch(e) {} }
  if (!d && PF.syncCfg && PF.syncCfg().url) { try { const r = await PF.syncCall({action:"img_get", id}); if (r && r.ok && r.data) { d = r.data; idb("img","readwrite", st => st.put(d, id)); } } catch(e) {} }
  if (d) imgCache.set(id, d); return d || ""; };
PF.delImg = (id) => { imgCache.delete(id); idb("img","readwrite", st => st.delete(id)); };
PF.fillImgs = (root=document) => { root.querySelectorAll("img[data-img]").forEach(async el => { const d = await PF.getImg(el.dataset.img); if (d) el.src = d; }); };
PF.shrink = (file, max=640) => new Promise(res => { const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => { const c = document.createElement("canvas"), k = Math.min(1, max/Math.max(img.width,img.height));
    c.width = Math.round(img.width*k); c.height = Math.round(img.height*k); c.getContext("2d").drawImage(img,0,0,c.width,c.height); res(c.toDataURL("image/jpeg",.78)); };
    img.onerror = () => res(""); img.src = r.result; }; r.onerror = () => res(""); r.readAsDataURL(file); });

/* ---------- default state ---------- */
PF.defaultState = () => ({
  ver: D.VERSION, created: Date.now(),
  shop: {...D.SHOP},
  login: {owner:{u:"priznafancy", p:"admin"}, staff:{u:"staff", p:"staff123"}},
  ownerName: "Rita Thapa · रिता थापा", phones: [...D.PHONES], email: "", devices: [], staffNames: [], staff: [], leaves: [], staffTx: [], salaryPays: [], taxes: [],
  cats: D.CATS.map(c => ({k:c[0], en:c[1], ne:c[2], words:c[3]})),
  cols: D.COLS.map(c => ({k:c[0], en:c[1], ne:c[2], hex:c[3], words:c[4]})),
  socials: D.SOCIAL.map(s => ({name:s[0], url:s[1]})),
  delivery: D.DELIVERY.map(d => ({area:d[0], fee:+d[1], days:d[2]})),
  exchange: D.EXCHANGE, sizeChart: "S: 34–36 in · M: 36–38 in · L: 38–40 in · XL: 40–42 in · XXL: 42–44 in (chest · छाती)",
  qrs: [], docs: [], legal: D.LEGAL.map(l => ({t:l[0], b:l[1]})),
  help: {contact: "", video: ""},
  opts: {big:false, lowDefault:3, commission:0, loyaltyEvery:10, loyaltyPct:10, hide:{}},
  nextCode: 1,
  items: [], purchases: [], sales: [], returns: [], orders: [], customers: [], credit: [],
  suppliers: [], supplierTx: [], expenses: [], closings: [], alerts: [], audit: [], offers: [], adjust: []
});

/* ---------- audit + alerts ---------- */
PF.log = (action, detail) => { PF.S.audit.unshift({id:PF.uid("au"), t:Date.now(), who:PF.whoName(), role:PF.role, action, detail}); if (PF.S.audit.length > 3000) PF.S.audit.length = 3000; };
/* bell sound: "ting-ring" with the phone's sound mode (sound / vibrate / silent) */
PF.soundMode = () => { try { const v = localStorage.getItem("pf-sound"); if (v) return v; } catch(e) {} return (PF.S && PF.S.opts && PF.S.opts.sound) || "sound"; };
PF.ring = (strong) => { const m = PF.soundMode(); if (m === "silent") return;
  try { navigator.vibrate && navigator.vibrate(strong ? [250,100,250,100,250] : [180,90,180]); } catch(e) {}
  if (m !== "sound") return;
  try { const A = new (window.AudioContext||window.webkitAudioContext)(), now = A.currentTime;
    const tone = (f, at, len, vol) => { const o = A.createOscillator(), g = A.createGain(); o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(A.destination);
      g.gain.setValueAtTime(0.0001, now + at); g.gain.exponentialRampToValueAtTime(vol, now + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + at + len); o.start(now + at); o.stop(now + at + len + 0.05); };
    const notes = strong ? [[1046,0],[784,.18],[1046,.36],[784,.54]] : [[1318,0],[988,.2]];
    notes.forEach(([f,at]) => { tone(f, at, .55, .35); tone(f*2.01, at, .3, .08); });
    setTimeout(() => A.close(), 1600); } catch(e) {} };
PF.beep = PF.ring;
PF.alert = (kind, msg, data) => { PF.S.alerts.unshift({id:PF.uid("al"), t:Date.now(), kind, msg, who:PF.whoName(), role:PF.role, seen:false, data:data||null}); PF.save();
  if (kind !== "price") PF.ring(false); if (PF.onAlert) PF.onAlert(kind); };

/* ---------- who is using ---------- */
PF.role = ""; PF.staffName = "";
PF.ownerName = () => (PF.S && PF.S.ownerName) || "Rita Thapa · रिता थापा";
PF.whoName = () => PF.role === "owner" ? PF.ownerName() : (PF.staffName || "Staff · स्टाफ");
PF.isOwner = () => PF.role === "owner";

/* ---------- lookups ---------- */
PF.cat = k => PF.S.cats.find(c => c.k === k) || {k, en:k, ne:k};
PF.col = k => PF.S.cols.find(c => c.k === k) || {k, en:k, ne:k, hex:"#ccc"};
PF.forL = k => { const f = D.FOR.find(x => x[0] === k) || D.FOR[3]; return {en:f[1], ne:f[2]}; };
PF.payL = k => { const p = D.PAY.find(x => x[0] === k); return p ? {en:p[1], ne:p[2]} : {en:k, ne:""}; };
PF.colName = cs => (cs||[]).length ? cs.map(c => PF.col(c).ne).join("-") + (cs.length > 1 ? " छिर्केमिर्के" : "") : "";
PF.colEn = cs => (cs||[]).length ? cs.map(c => PF.col(c).en).join("/") + (cs.length > 1 ? " mixed" : "") : "";
PF.colBg = cs => !cs || !cs.length ? "#e5d6db" : cs.length > 1 ? `linear-gradient(135deg,${cs.map((c,i)=>`${PF.col(c).hex} ${i*100/cs.length}% ${(i+1)*100/cs.length}%`).join(",")})` : PF.col(cs[0]).hex;
PF.item = id => PF.S.items.find(i => i.id === id);
PF.itemName = it => it ? `${it.en} · ${it.ne}` : "(deleted · मेटिएको)";
PF.missing = it => { const m = []; if (!it.cols || !it.cols.length) m.push("cols"); if (!it.size) m.push("size"); if (!(it.cost > 0)) m.push("cost"); if (!(it.price > 0)) m.push("price"); return m; };
PF.offerFor = it => { const now = Date.now(); return PF.S.offers.find(o => o.on && (!o.cat || o.cat === it.cat) && (!o.from || now >= new Date(o.from).getTime()) && (!o.to || now <= new Date(o.to).getTime() + 86399000)); };
PF.expectedPrice = it => { const o = PF.offerFor(it); return o ? Math.round(it.price * (1 - o.pct/100)) : it.price; };

/* ---------- understanding a spoken or typed sentence ---------- */
const has = (t, words) => words.split(/\s+/).filter(Boolean).some(w => t.includes(w.toLowerCase()));
function norm(s){ let t = " " + String(s).toLowerCase().replace(/[०-९]/g, d => NEP.indexOf(d)).replace(/[।]/g, ",") + " ";
  t = t.replace(/(\d+)\s*(?:हजार|hajar|thousand)\s*(?:(\d+)\s*(?:सय|saya|sau|hundred))?/g, (m,a,b) => " " + (+a*1000 + (b ? +b*100 : 0)) + " ");
  t = t.replace(/(\d+)\s*(?:सय|saya|sau|hundred)/g, (m,a) => " " + (+a*100) + " ");
  t = t.replace(/(?:टी|टि|t)[\s-]*(?:सर्ट|शर्ट|shirt)/g, "टिसर्ट").replace(/बेच्नु\s*पर्ने|बेच्नुपर्ने|बेच्नु/g, "बेच्ने").replace(/किन्नु\s*भएको|किनिएको|किनें|किनेँ/g, "किनेको");
  return t; }
const SIZE_RE = /(?:^|[\s,])(xxxl|xxl|xl|xs|s|m|l|free size|free|फ्रि|मिडियम|medium|लार्ज|large|स्मल|small|सानो|ठूलो|ठुलो|एक्स ?एल|डबल एक्स ?एल|\d{1,2}-\d{1,2}(?:\s*(?:yrs|years|year|वर्ष|बर्ष|barsa))?|(?:size|साइज)\s*\d{2}|\d{2}\s*(?:साइज|size))(?=[\s,]|साइज|size|को|$)/gi;
function sizeOf(tok){ tok = tok.trim().toLowerCase();
  if (/मिडियम|medium/.test(tok)) return "M"; if (/लार्ज|large|ठूलो|ठुलो/.test(tok)) return "L"; if (/स्मल|small|सानो/.test(tok)) return "S";
  if (/डबल एक्स ?एल/.test(tok)) return "XXL"; if (/एक्स ?एल/.test(tok)) return "XL"; if (/free|फ्रि/.test(tok)) return "Free";
  const yr = tok.match(/(\d{1,2}-\d{1,2})/); if (yr) return yr[1] + " yrs"; const sz = tok.match(/(?:size|साइज)\s*(\d{2})/) || tok.match(/(\d{2})\s*(?:साइज|size)/); if (sz) return sz[1];
  return tok.toUpperCase(); }
function partOf(t){ const o = {};
  o.cat = (PF.S.cats.find(c => has(t, c.words + " " + c.en.toLowerCase() + " " + c.ne)) || {}).k || "";
  let cm0 = PF.S.cols.filter(c => (c.ne.includes(" ") ? t.includes(c.ne.toLowerCase()) : false) || has(t, (c.words||"").split(" ").filter(w => !c.ne.includes(" ") || !c.ne.split(" ").includes(w)).join(" ") + (c.ne.includes(" ") ? "" : " " + c.ne)));
  cm0 = cm0.filter(c => !cm0.some(o2 => o2 !== c && o2.ne.includes(" ") && o2.ne.includes(c.ne) && t.includes(o2.ne.toLowerCase()) && !t.replace(o2.ne.toLowerCase(), " ").includes(c.ne.toLowerCase())));
  o.cols = cm0.map(c => c.k);
  o.mixed = has(t, D.MIXW);
  o.for = has(t, D.FOR[2][3]) ? "kids" : has(t, D.FOR[1][3]) ? "men" : has(t, D.FOR[0][3]) ? "women" : "";
  const sz = [...t.matchAll(SIZE_RE)].map(m => sizeOf(m[1])); o.size = sz[0] || "";
  const qm = t.match(/(\d+)\s*(?:वटा|ओटा|ota|wata|थान|than|pcs|pc|piece|pieces|पिस|पीस|ta|जोर|jor)(?=[\s,]|$)/) || t.match(/sold\s+(\d+)\s/); o.qty = qm ? +qm[1] : 0;
  const cm = t.match(/(\d+)\s*(?:रुपैयाँ|rupees|rs)?\s*(?:मा|ma|in|को|ko)?\s*(?:ल्याएको|ल्याएँ|ल्याए|ल्यायो|किनेको|किनें|किनेँ|lyayeko|lyaye|kineko|kine|bought|cost)/); o.cost = cm ? +cm[1] : 0;
  const pm = t.match(/(\d+)\s*(?:रुपैयाँ|rupees|rs)?\s*(?:मा|ma|को|ko)?\s*(?:बेच्ने|bechne|selling|sell|price|बिक्री)/); o.price = pm ? +pm[1] : 0;
  const nums = (t.match(/\d+/g)||[]).map(Number).filter(n => n >= 50 && n !== o.qty && n !== o.cost && n !== o.price && !(o.size && o.size.startsWith(String(n))));
  o.loose = nums; o.txt = t; return o; }
PF.parse = (raw) => {
  const t = norm(raw);
  const kind = /बेचें|बेचे |बेचेँ|बेच्यो|बेचियो|bechye|beche |bechyo|becheko|sold|बिक्री गरें/.test(t) ? "sale"
    : /ल्याएँ|ल्याए|ल्याएको|ल्यायो|किनेको|lyaye|lyayeko|kine|kineko|bought|आयो|नयाँ|naya|new stock|stock/.test(t) ? "stock" : "";
  const whole = partOf(t);
  // supplier: up to two words before "बाट"
  const STOP = /^(?:चाहिँ|चाहि|मैले|हामीले|सबै|अनि|र|को|मा|पनि|यो|त्यो|ले)$/;
  let sup = ""; const sm = t.match(/((?:\S+\s+){0,2}\S+?)\s*(?:बाट|bata)(?=[\s,]|$)/) || t.match(/from\s+(\w+(?:\s\w+)?)/);
  if (sm) sup = sm[1].split(/\s+/).filter(w => w && !STOP.test(w) && !/\d/.test(w)).join(" ").replace(/^(?:चाहिँ|चाहि)\s*/, "");
  const credit = /उधारो|udharo|credit|बाँकी राखेर|पछि तिर्ने/.test(t) && !/नगद|cash/.test(t.replace(/उधारो.*$/, ""));
  // cut the sentence into parts: at every size word if there are 2+, else at commas / "र" / "and"
  const sizes = [...t.matchAll(SIZE_RE)];
  let parts;
  if (sizes.length > 1) { const cuts = sizes.map(m => m.index); cuts[0] = 0; parts = cuts.map((c0,i) => partOf(" " + t.slice(c0, cuts[i+1] ?? t.length) + " ")); }
  else { parts = t.split(/,|;|\s+र\s+|\s+and\s+/).map(x => " " + x.trim() + " ").filter(x => x.trim()).map(partOf);
    if (parts.length > 1 && parts.filter(p => p.size || p.qty || p.cost).length <= 1) parts = [whole]; }
  let sharedPrice = 0;
  if (parts.length > 1) parts = parts.filter(p => { if (p.price && !p.size && !p.qty && !p.cost) { sharedPrice = p.price; return false; } return true; });
  let keep = parts.filter(p => p.size || p.qty || p.cost || p.price || p.loose.length);
  if (!keep.length) keep = [whole];
  let rows = [], prevCols = null;
  keep.forEach(p => {
    const same = /सेम|same|उही|उस्तै|त्यही|त्यस्तै/.test(p.txt);
    let cols = p.cols.length ? p.cols : (same && prevCols) ? prevCols : (prevCols || whole.cols);
    const mixed = p.mixed || (keep.length === 1 && whole.mixed);
    const base = {cat: p.cat || whole.cat, mixed, for: p.for || whole.for, size: p.size, qty: p.qty, cost: p.cost, price: p.price};
    if (kind === "stock") { if (!base.cost && p.loose.length) base.cost = p.loose[0]; if (!base.price && p.loose.length > 1) base.price = p.loose[1]; }
    if (kind === "sale" && !base.price && p.loose.length) base.price = Math.max(...p.loose);
    prevCols = cols;
    if (kind === "stock" && cols.length > 1 && !mixed) {
      const n = cols.length, each = base.qty && base.qty % n === 0 ? base.qty / n : 0;
      cols.forEach(cl => rows.push({...base, cols:[cl], qty: base.qty ? each : 0, hint: base.qty && !each ? `${base.qty} pcs total for ${n} colours · ${n} रङमा जम्मा ${base.qty} थान` : ""}));
    } else rows.push({...base, cols});
  });
  if (kind === "stock" && (sharedPrice || whole.price)) rows.forEach(r => { if (!r.price) r.price = sharedPrice || whole.price; });
  let unknown = "";
  if (!whole.cat) { let w = t;
    [...PF.S.cols.map(c => c.words + " " + c.ne), D.MIXW, ...D.FOR.map(f => f[3])].forEach(ws => ws.split(/\s+/).filter(x => x.length > 1).forEach(x => { w = w.split(x.toLowerCase()).join(" "); }));
    w = w.replace(SIZE_RE, " ").replace(/\d+/g, " ").replace(/(?:नयाँ|naya|new|stock|ल्याएँ|ल्याए|ल्याएको|किनेको|बेचें|बेचे|बेच्ने|sold|मा|ma|को|ko|वटा|थान|पिस|pcs|ota|wata|ta|रुपैयाँ|rs|साइज|size|बाट|bata|र|and|मैले|हामीले|आज|ले|of|each|at|for|the|a|in|चाहिँ|अनि|लागि|छ|हो|छु)(?=[\s,]|$)/gi, " ").replace(/[,.]/g, " ").replace(/\s+/g, " ").trim();
    unknown = w.split(" ").slice(0, 3).join(" "); }
  return {kind, rows, sup, credit, unknown, cat: whole.cat};
};


/* ---------- shared data: every phone talks to one Google Sheet (free Apps Script) ---------- */
PF.V = "5.2";
const SYNC_COLS = ["items","purchases","sales","returns","orders","customers","credit","suppliers","supplierTx","expenses","closings","alerts","audit","offers","adjust","qrs","docs","staff","leaves","staffTx","salaryPays","taxes","devices"];
const SET_KEYS = ["shop","login","ownerName","phones","email","cats","cols","socials","delivery","exchange","sizeChart","legal","help","opts"];
PF.syncCfg = () => { try { return JSON.parse(localStorage.getItem("pf-sync") || "{}"); } catch(e) { return {}; } };
PF.setSyncCfg = (o) => { try { localStorage.setItem("pf-sync", JSON.stringify(o)); } catch(e) {} };
PF.syncCall = async (body) => { const c = PF.syncCfg(); if (!c.url) throw new Error("not connected");
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 45000);
  try { const r = await fetch(c.url, {method:"POST", body: JSON.stringify({...body, key: c.key}), headers: {"Content-Type":"text/plain;charset=utf-8"}, redirect:"follow", signal: ctl.signal});
    return await r.json(); } finally { clearTimeout(tm); } };
let syncMap = null, syncing = false, syncAgain = false;
async function loadMap(){ if (!syncMap) syncMap = (await idb("kv","readonly", st => st.get("syncmap"))) || {}; return syncMap; }
function saveMap(){ const m = JSON.parse(JSON.stringify(syncMap || {})); idb("kv","readwrite", st => st.put(m, "syncmap")); }
PF.resetSyncMap = async () => { syncMap = {}; saveMap(); };
function ensureIds(){ const S = PF.S; SYNC_COLS.forEach(k => { if (!Array.isArray(S[k])) S[k] = []; S[k].forEach(r => { if (r && !r.id) r.id = PF.uid(k.slice(0,2)); }); }); }
PF.recomputeStock = () => { const S = PF.S, mv = {}; const add = (id, q) => { if (id) mv[id] = (mv[id] || 0) + (+q || 0); };
  S.purchases.forEach(p => add(p.item, p.qty)); S.sales.forEach(s => add(s.item, -(+s.qty || 0))); S.returns.forEach(r => add(r.item, r.qty)); S.adjust.forEach(a => add(a.item, a.diff));
  S.items.forEach(it => { if (it.base == null) it.base = (+it.stock || 0) - (mv[it.id] || 0); it.stock = it.base + (mv[it.id] || 0);
    it.bought = S.purchases.filter(p => p.item === it.id).reduce((a, p) => a + (+p.qty || 0), 0); }); };
const settingsRec = () => { const o = {}; SET_KEYS.forEach(k => o[k] = PF.S[k]); return o; };
PF.uploadImgs = async (limit = 6) => { let up = []; try { up = JSON.parse(localStorage.getItem("pf-imgup") || "[]"); } catch(e) {}
  const S = PF.S, ids = new Set(); S.items.forEach(i => (i.photos||[]).forEach(x => ids.add(x))); S.qrs.forEach(q => q.img && ids.add(q.img)); S.docs.forEach(d => (d.pages||[]).forEach(x => ids.add(x)));
  S.staff.forEach(s => s.photo && ids.add(s.photo)); S.taxes.forEach(t => (t.photos||[]).forEach(x => ids.add(x)));
  let n = 0; for (const id of ids) { if (up.includes(id) || n >= limit) continue;
    const d = await idb("img","readonly", st => st.get(id)); if (!d) continue;
    try { const r = await PF.syncCall({action:"img_put", id, data: d}); if (r && r.ok) { up.push(id); n++; } } catch(e) { break; } }
  try { localStorage.setItem("pf-imgup", JSON.stringify(up)); } catch(e) {} return n; };
PF.syncNow = async () => { const cfg = PF.syncCfg(); if (!cfg.url) return {ok:false, off:true};
  if (syncing) { syncAgain = true; return {ok:false, busy:true}; } syncing = true;
  try { const S = PF.S; ensureIds(); PF.recomputeStock(); await loadMap();
    const changes = [];
    SYNC_COLS.forEach(k => { const m = syncMap[k] || (syncMap[k] = {}), seen = new Set();
      S[k].forEach(r => { const j = JSON.stringify(r); seen.add(r.id); if (m[r.id] !== j) changes.push({c:k, id:r.id, j}); });
      Object.keys(m).forEach(id => { if (!seen.has(id)) changes.push({c:k, id, del:1}); }); });
    const sm = syncMap._set || (syncMap._set = {}); const sj = JSON.stringify(settingsRec());
    if (PF.isOwner() && sm.main !== sj) changes.push({c:"_set", id:"main", j:sj});
    const res = await PF.syncCall({action:"sync", since: cfg.since || 0, changes});
    if (!res || !res.ok) throw new Error((res && res.error) || "sync failed");
    changes.forEach(ch => { const m = ch.c === "_set" ? sm : syncMap[ch.c]; if (ch.del) delete m[ch.id]; else m[ch.id] = ch.j; });
    let newAlerts = 0;
    (res.rows || []).forEach(r => { if (r.c === "_set") { if (!r.del && r.j) { try { Object.assign(S, JSON.parse(r.j)); sm.main = r.j; } catch(e) {} } return; }
      if (!SYNC_COLS.includes(r.c)) return; const arr = S[r.c], m = syncMap[r.c] || (syncMap[r.c] = {}), i = arr.findIndex(x => x.id === r.id);
      if (r.del) { if (i >= 0) arr.splice(i, 1); delete m[r.id]; return; }
      let o; try { o = JSON.parse(r.j); } catch(e) { return; }
      if (i >= 0) arr[i] = o; else { arr.push(o); if (r.c === "alerts" && !o.seen && o.role !== PF.role) newAlerts++; }
      m[r.id] = r.j; });
    ["alerts","audit"].forEach(k => S[k].sort((a, b) => b.t - a.t)); if (S.audit.length > 3000) S.audit.length = 3000;
    PF.recomputeStock();
    const c2 = PF.syncCfg(); c2.since = res.time; c2.last = Date.now(); c2.err = ""; PF.setSyncCfg(c2);
    saveMap(); PF.save(true);
    if (newAlerts && PF.isOwner()) { PF.ring(false); PF.onAlert && PF.onAlert("sync"); }
    PF.afterSync && PF.afterSync(res.rows || []);
    PF.uploadImgs().catch(() => {});
    return {ok:true, got:(res.rows || []).length, sent:changes.length};
  } catch(e) { const c2 = PF.syncCfg(); c2.err = String(e && e.message || e); PF.setSyncCfg(c2); return {ok:false, error:c2.err}; }
  finally { syncing = false; if (syncAgain) { syncAgain = false; setTimeout(() => PF.syncNow(), 800); } } };
let syncSoon = null;
PF.queueSync = (ms = 2500) => { if (!PF.syncCfg().url) return; clearTimeout(syncSoon); syncSoon = setTimeout(() => PF.syncNow(), ms); };
setInterval(() => { if (document.visibilityState === "visible" && PF.syncCfg().url && PF.role) PF.syncNow(); }, 25000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && PF.syncCfg().url) PF.syncNow(); });

/* ---------- money totals ---------- */
PF.saleNet = s => s.qty * s.price;
PF.retFor = saleId => PF.S.returns.filter(r => r.sale === saleId).reduce((a,r) => a + r.qty, 0);
PF.sum = (arr, f) => arr.reduce((a,x) => a + (+f(x)||0), 0);

/* ---------- drawn pictures for items without a photo ---------- */
(function(){
let seq = 0;
const SKIN = "#e9c3a2", HAIR = "#3a2620", NEU = "#d8d2cd", NEU2 = "#bfb7b0", LINE = "rgba(0,0,0,.28)";
const shade = (hex, k) => { const h = hex.replace("#",""); if (h.length !== 6) return hex; const n = [0,2,4].map(i => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i,i+2),16) * k)))); return "#" + n.map(x => x.toString(16).padStart(2,"0")).join(""); };
const WOMEN_CATS = "kurta saree blouse lehenga gown top leggings palazzo skirt dupatta teacher";
function fillDef(cols, mixed, id){
  const hex = (cols && cols.length ? cols : []).map(c => PF.col(c).hex);
  if (!hex.length) return {defs:"", f:"#c9b7bd", d:"#a8959b"};
  if (hex.length === 1 && !mixed) return {defs:"", f:hex[0], d:shade(hex[0], .78)};
  const cs = hex.length ? hex : ["#c8102e"], w = 6;
  const stripes = cs.map((c,i) => `<rect x="${i*w}" y="0" width="${w}" height="${cs.length*w}" fill="${c}"/>`).join("");
  const dots = mixed ? `<circle cx="${w*cs.length/2}" cy="${w*cs.length/2}" r="1.6" fill="#fff" opacity=".85"/><circle cx="2" cy="2" r="1.1" fill="#fff" opacity=".7"/>` : "";
  return {defs:`<pattern id="p${id}" width="${w*cs.length}" height="${w*cs.length}" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">${stripes}${dots}</pattern>`, f:`url(#p${id})`, d:shade(cs[0], .7)};
}
// body parts (adult, viewBox 0 0 100 130)
const head = (w) => w ? `<ellipse cx="50" cy="15" rx="10" ry="11" fill="${HAIR}"/><circle cx="50" cy="8" r="5" fill="${HAIR}"/><circle cx="50" cy="17" r="8.5" fill="${SKIN}"/><path d="M41.5,14 Q50,5 58.5,14 L58,10 Q50,2 42,10Z" fill="${HAIR}"/>`
  : `<circle cx="50" cy="16" r="8.5" fill="${SKIN}"/><path d="M41.3,15 Q41,5 50,5 Q59,5 58.7,15 Q56,9 50,9.5 Q44,9 41.3,15Z" fill="${HAIR}"/>`;
const neck = `<rect x="46.5" y="23" width="7" height="8" fill="${SKIN}"/>`;
const arms = `<path d="M37,32 L29,70" stroke="${SKIN}" stroke-width="6" stroke-linecap="round"/><path d="M63,32 L71,70" stroke="${SKIN}" stroke-width="6" stroke-linecap="round"/>`;
const legs = `<rect x="40" y="86" width="8.5" height="37" rx="3" fill="${SKIN}"/><rect x="51.5" y="86" width="8.5" height="37" rx="3" fill="${SKIN}"/><ellipse cx="44" cy="124" rx="6" ry="2.6" fill="#5a4a44"/><ellipse cx="56" cy="124" rx="6" ry="2.6" fill="#5a4a44"/>`;
const torso = `<path d="M37,30 L63,30 L62,72 L38,72Z" fill="${SKIN}"/>`;
// neutral fillers
const nTop = (long) => `<path d="M36,30 L64,30 L65,74 L35,74Z" fill="${NEU}"/>` + (long ? `<path d="M36,31 L28,68 L33,70 L39,42Z M64,31 L72,68 L67,70 L61,42Z" fill="${NEU}"/>` : `<path d="M36,31 L29,46 L34,49 L39,40Z M64,31 L71,46 L66,49 L61,40Z" fill="${NEU}"/>`);
const nPant = `<path d="M38,72 L62,72 L61,122 L51.5,122 L50,86 L48.5,122 L39,122Z" fill="${NEU2}"/>`;
const G = {
 kurta:(f,d)=>`<path d="M38,86 L62,86 L60,122 L52,122 L50,96 L48,122 L40,122Z" fill="${NEU}"/><path d="M36,30 L64,30 L69,60 L67,106 L33,106 L31,60Z" fill="${f}"/><path d="M36,31 L27,64 L33,66 L39,42Z M64,31 L73,64 L67,66 L61,42Z" fill="${f}"/><path d="M46,30 L50,40 L54,30" fill="none" stroke="${d}" stroke-width="1.6"/><path d="M33,104 L67,104" stroke="${d}" stroke-width="2.4"/>`,
 saree:(f,d)=>`<path d="M37,30 L63,30 L63,47 L37,47Z" fill="${d}"/><path d="M37,31 L31,44 L35,46 L39,38Z M63,31 L69,44 L65,46 L61,38Z" fill="${d}"/><path d="M37,58 L63,58 L71,124 L29,124Z" fill="${f}"/><path d="M29,121 L71,121" stroke="${d}" stroke-width="3"/><path d="M61,29 L68,32 L45,74 L39,69Z" fill="${f}"/><path d="M63,30 L75,40 L73,86 L66,84Z" fill="${f}" stroke="${d}" stroke-width="1.2"/><path d="M50,60 L46,124 M55,60 L54,124" stroke="${d}" stroke-width=".8" opacity=".6"/>`,
 blouse:(f,d)=>`<path d="M37,58 L63,58 L67,124 L33,124Z" fill="${NEU}"/><path d="M37,30 L63,30 L63,50 L37,50Z" fill="${f}"/><path d="M37,31 L30,46 L35,48 L39,38Z M63,31 L70,46 L65,48 L61,38Z" fill="${f}"/><path d="M44,30 Q50,38 56,30" fill="none" stroke="${d}" stroke-width="1.6"/>`,
 lehenga:(f,d)=>`<path d="M37,30 L63,30 L63,48 L37,48Z" fill="${f}"/><path d="M37,31 L31,44 L35,46 L39,38Z M63,31 L69,44 L65,46 L61,38Z" fill="${f}"/><path d="M38,56 L62,56 L82,124 L18,124Z" fill="${f}"/><path d="M18,121 L82,121" stroke="${d}" stroke-width="3.5"/><path d="M38,70 L30,121 M50,60 L50,121 M62,70 L70,121" stroke="${d}" stroke-width=".9" opacity=".6"/><path d="M60,29 L66,31 L40,82 L35,78Z" fill="${d}" opacity=".55"/>`,
 gown:(f,d)=>`<path d="M37,30 L63,30 L61,56 L80,124 L20,124 L39,56Z" fill="${f}"/><path d="M37,31 L28,64 L33,66 L39,42Z M63,31 L72,64 L67,66 L61,42Z" fill="${f}"/><path d="M39,56 L61,56" stroke="${d}" stroke-width="2.4"/><path d="M45,60 L37,122 M55,60 L63,122" stroke="${d}" stroke-width=".9" opacity=".6"/>`,
 top:(f,d)=>nPant+`<path d="M36,30 L64,30 L66,76 L34,76Z" fill="${f}"/><path d="M36,31 L30,48 L35,50 L39,40Z M64,31 L70,48 L65,50 L61,40Z" fill="${f}"/><path d="M44,30 Q50,37 56,30" fill="none" stroke="${d}" stroke-width="1.6"/>`,
 tshirt:(f,d)=>nPant+`<path d="M36,30 L64,30 L65,76 L35,76Z" fill="${f}"/><path d="M36,30 L25,44 L31,50 L39,40Z M64,30 L75,44 L69,50 L61,40Z" fill="${f}"/><path d="M45,30 Q50,35 55,30" fill="none" stroke="${d}" stroke-width="2"/>`,
 shirt:(f,d)=>nPant+`<path d="M36,30 L64,30 L65,78 L35,78Z" fill="${f}"/><path d="M36,31 L28,68 L33,70 L39,42Z M64,31 L72,68 L67,70 L61,42Z" fill="${f}"/><path d="M44,29 L50,36 L46,38Z M56,29 L50,36 L54,38Z" fill="${d}"/><path d="M50,36 L50,78" stroke="${d}" stroke-width="1"/>${[44,52,60,68].map(y=>`<circle cx="52" cy="${y}" r="1" fill="${d}"/>`).join("")}`,
 jeans:(f,d)=>nTop(false)+`<path d="M38,70 L62,70 L61,122 L51.5,122 L50,84 L48.5,122 L39,122Z" fill="${f}"/><path d="M38,74 L62,74" stroke="${d}" stroke-width="1.6"/><path d="M41,76 Q44,82 47,76 M53,76 Q56,82 59,76" fill="none" stroke="${d}" stroke-width="1"/><path d="M50,74 L50,84" stroke="${d}" stroke-width="1"/>`,
 pant:(f,d)=>nTop(true)+`<path d="M38,72 L62,72 L61,122 L51.5,122 L50,86 L48.5,122 L39,122Z" fill="${f}"/><path d="M38,75 L62,75" stroke="${d}" stroke-width="1.8"/><path d="M44,80 L44,121 M56,80 L56,121" stroke="${d}" stroke-width=".8" opacity=".7"/>`,
 leggings:(f,d)=>`<path d="M36,30 L64,30 L67,84 L33,84Z" fill="${NEU}"/><path d="M36,31 L30,48 L35,50 L39,40Z M64,31 L70,48 L65,50 L61,40Z" fill="${NEU}"/><path d="M39,78 L61,78 L60,122 L52,122 L50,92 L48,122 L40,122Z" fill="${f}"/>`,
 palazzo:(f,d)=>`<path d="M36,30 L64,30 L65,72 L35,72Z" fill="${NEU}"/><path d="M36,31 L30,48 L35,50 L39,40Z M64,31 L70,48 L65,50 L61,40Z" fill="${NEU}"/><path d="M38,70 L62,70 L70,123 L51,123 L50,86 L49,123 L30,123Z" fill="${f}"/><path d="M38,73 L62,73" stroke="${d}" stroke-width="1.8"/><path d="M42,80 L36,122 M58,80 L64,122" stroke="${d}" stroke-width=".8" opacity=".6"/>`,
 skirt:(f,d)=>`<path d="M36,30 L64,30 L64,64 L36,64Z" fill="${NEU}"/><path d="M36,31 L30,48 L35,50 L39,40Z M64,31 L70,48 L65,50 L61,40Z" fill="${NEU}"/><path d="M38,62 L62,62 L72,106 L28,106Z" fill="${f}"/><path d="M38,65 L62,65" stroke="${d}" stroke-width="1.8"/><path d="M44,68 L38,105 M56,68 L62,105" stroke="${d}" stroke-width=".8" opacity=".6"/>`,
 vest:(f,d)=>nPant+nTop(true)+`<path d="M36,30 L47,30 L49,76 L34,76 L33,44Z M64,30 L53,30 L51,76 L66,76 L67,44Z" fill="${f}"/><path d="M47,30 L49,76 M53,30 L51,76" stroke="${d}" stroke-width="1.4"/><path d="M38,32 L46,46 M62,32 L54,46" stroke="${d}" stroke-width="1"/>`,
 jacket:(f,d)=>nPant+`<path d="M35,30 L65,30 L67,80 L33,80Z" fill="${f}"/><path d="M35,31 L27,70 L33,72 L39,42Z M65,31 L73,70 L67,72 L61,42Z" fill="${f}"/><path d="M50,30 L50,80" stroke="${d}" stroke-width="1.6"/><path d="M42,28 L50,34 L58,28" fill="none" stroke="${d}" stroke-width="3"/><path d="M33,77 L67,77 M28,67 L33,68 M72,67 L67,68" stroke="${d}" stroke-width="2"/><rect x="38" y="58" width="7" height="1.4" fill="${d}"/><rect x="55" y="58" width="7" height="1.4" fill="${d}"/>`,
 coat:(f,d)=>`<path d="M40,90 L60,90 L60,122 L52,122 L50,96 L48,122 L40,122Z" fill="${NEU2}"/><path d="M35,30 L65,30 L68,108 L32,108Z" fill="${f}"/><path d="M35,31 L27,70 L33,72 L39,42Z M65,31 L73,70 L67,72 L61,42Z" fill="${f}"/><path d="M44,30 L50,52 L56,30" fill="${NEU}"/><path d="M44,30 L41,42 L50,52 M56,30 L59,42 L50,52" fill="none" stroke="${d}" stroke-width="1.6"/><path d="M50,52 L50,108" stroke="${d}" stroke-width="1.2"/>${[60,72,84].map(y=>`<circle cx="53" cy="${y}" r="1.4" fill="${d}"/>`).join("")}`,
 sweater:(f,d)=>nPant+`<path d="M35,30 L65,30 L66,78 L34,78Z" fill="${f}"/><path d="M35,31 L27,68 L33,70 L39,42Z M65,31 L73,68 L67,70 L61,42Z" fill="${f}"/><path d="M44,30 Q50,36 56,30" fill="none" stroke="${d}" stroke-width="2.6"/><path d="M34,74 L66,74 M28,65 L33,66 M72,65 L67,66" stroke="${d}" stroke-width="2.4"/>${[40,46,52,58,64].map(x=>`<path d="M${x},40 L${x},72" stroke="${d}" stroke-width=".6" opacity=".55"/>`).join("")}`,
 shawl:(f,d)=>`<path d="M37,58 L63,58 L67,124 L33,124Z" fill="${NEU2}"/><path d="M36,30 L64,30 L65,74 L35,74Z" fill="${NEU}"/><path d="M28,32 Q50,20 72,32 L78,84 L50,70 L22,84Z" fill="${f}"/><path d="M22,84 L50,70 L78,84" fill="none" stroke="${d}" stroke-width="2"/>${[26,30,34,66,70,74].map(x=>`<path d="M${x},${x<50?82-(x-22)*.5:70+(x-50)*.5} l0,5" stroke="${d}" stroke-width="1"/>`).join("")}`,
 dupatta:(f,d)=>`<path d="M37,58 L63,58 L67,124 L33,124Z" fill="${NEU2}"/><path d="M36,30 L64,30 L66,76 L34,76Z" fill="${NEU}"/><path d="M36,29 Q50,44 64,29 L68,31 L66,100 L59,100 L59,40 Q50,48 41,40 L41,100 L34,100 L32,31Z" fill="${f}"/><path d="M34,97 L41,97 M59,97 L66,97" stroke="${d}" stroke-width="2"/>`,
 inner:(f,d)=>nPant+`<path d="M40,30 L44,30 Q50,40 56,30 L60,30 L63,74 L37,74Z" fill="${f}"/><path d="M37,71 L63,71" stroke="${d}" stroke-width="1.6"/>`,
 nightwear:(f,d)=>`<path d="M36,30 L64,30 L70,122 L30,122Z" fill="${f}"/><path d="M36,31 L28,68 L33,70 L39,42Z M64,31 L72,68 L67,70 L61,42Z" fill="${f}"/><path d="M44,30 Q50,38 56,30" fill="none" stroke="${d}" stroke-width="1.6"/>${[[44,48],[56,62],[46,84],[58,100],[42,110]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.8" fill="#fff" opacity=".7"/>`).join("")}`,
 teacher:(f,d)=>G.kurta(f,d)+`<path d="M36,29 Q50,44 64,29 L68,31 L66,96 L60,96 L60,40 Q50,48 40,40 L40,96 L34,96 L32,31Z" fill="${d}" opacity=".75"/><rect x="40.5" y="50" width="6" height="8" rx="1" fill="#fff"/><path d="M42,53 h3 M42,55 h3" stroke="#555" stroke-width=".6"/>`,
 school:(f,d)=>`<path d="M36,30 L64,30 L65,66 L35,66Z" fill="#f6f6f6"/><path d="M36,31 L30,48 L35,50 L39,40Z M64,31 L70,48 L65,50 L61,40Z" fill="#f6f6f6"/><path d="M44,29 L50,35 L46,37Z M56,29 L50,35 L54,37Z" fill="#ddd"/><path d="M50,35 L47.5,40 L50,56 L52.5,40Z" fill="${f}"/><path d="M38,64 L62,64 L70,100 L30,100Z" fill="${f}"/><path d="M44,66 L38,99 M56,66 L62,99" stroke="${d}" stroke-width=".9" opacity=".7"/>`,
 frock:(f,d)=>`<path d="M38,30 L62,30 L60,50 L80,100 L20,100 L40,50Z" fill="${f}"/><path d="M38,30 Q31,32 31,40 L38,42Z M62,30 Q69,32 69,40 L62,42Z" fill="${f}"/><path d="M40,50 L60,50" stroke="${d}" stroke-width="2.6"/><path d="M20,98 L80,98" stroke="${d}" stroke-width="2.2"/><path d="M44,54 L34,97 M56,54 L66,97" stroke="${d}" stroke-width=".9" opacity=".6"/>`,
 kidset:(f,d)=>`<path d="M36,30 L64,30 L65,68 L35,68Z" fill="${f}"/><path d="M36,30 L26,44 L32,49 L39,40Z M64,30 L74,44 L68,49 L61,40Z" fill="${f}"/><path d="M45,30 Q50,35 55,30" fill="none" stroke="${d}" stroke-width="2"/><path d="M38,66 L62,66 L63,90 L51.5,90 L50,80 L48.5,90 L37,90Z" fill="${d}"/><circle cx="50" cy="48" r="5" fill="#fff" opacity=".8"/>`
};
const OBJ = {
 shoes:(f,d)=>`<path d="M12,86 L14,64 Q24,62 30,70 Q44,82 66,84 Q76,86 76,94 L76,98 L12,98Z" fill="${f}"/><path d="M12,96 L76,96" stroke="${d}" stroke-width="4"/><path d="M28,72 L34,66 M33,76 L39,70 M38,79 L44,73" stroke="${d}" stroke-width="1.6"/><path d="M40,112 L42,96 Q50,94 54,100 Q64,108 80,110 Q88,112 88,118 L88,121 L40,121Z" fill="${f}" opacity=".85"/><path d="M40,119 L88,119" stroke="${d}" stroke-width="3.4"/>`,
 socks:(f,d)=>`<path d="M30,24 L48,24 L48,74 Q48,86 60,90 L66,94 Q72,102 64,108 Q56,112 44,104 L30,94Z" fill="${f}"/><path d="M30,24 L48,24 L48,32 L30,32Z" fill="${d}"/><path d="M58,34 Q70,14 82,34 L84,44 L56,44Z" fill="${f}"/><path d="M54,44 L86,44" stroke="${d}" stroke-width="4"/><circle cx="70" cy="18" r="4" fill="${d}"/>`,
 bag:(f,d)=>`<path d="M34,50 Q34,26 50,26 Q66,26 66,50" fill="none" stroke="${d}" stroke-width="4"/><path d="M22,50 L78,50 L84,106 L16,106Z" fill="${f}"/><path d="M22,50 L78,50 L76,66 L24,66Z" fill="${d}" opacity=".5"/><rect x="45" y="60" width="10" height="8" rx="2" fill="#e8c35a"/>`,
 jewellery:(f,d)=>`<path d="M24,30 Q50,96 76,30" fill="none" stroke="#d6a93c" stroke-width="3.5"/>${[0,1,2,3,4,5,6].map(i=>{const t=i/6,x=24+52*t,y=30+66*4*t*(1-t)*.62;return `<circle cx="${x}" cy="${y}" r="3" fill="#e8c35a"/>`}).join("")}<path d="M50,72 L58,84 L50,100 L42,84Z" fill="${f}" stroke="#d6a93c" stroke-width="2"/><circle cx="34" cy="108" r="6" fill="none" stroke="#d6a93c" stroke-width="3"/><circle cx="66" cy="108" r="6" fill="none" stroke="#d6a93c" stroke-width="3"/>`,
 cosmetic:(f,d)=>`<rect x="26" y="62" width="16" height="46" rx="3" fill="#2b2b2b"/><rect x="28" y="46" width="12" height="18" fill="#d6a93c"/><path d="M28,46 L28,32 L40,24 L40,46Z" fill="${f}"/><rect x="54" y="52" width="26" height="56" rx="6" fill="${f}" opacity=".85"/><rect x="60" y="38" width="14" height="14" rx="2" fill="#2b2b2b"/><rect x="58" y="70" width="18" height="16" rx="2" fill="#fff" opacity=".7"/>`
};
PF.art = (it) => {
  const id = ++seq, cat = it.cat || "", fd = fillDef(it.cols, (it.cols||[]).length > 1, id);
  let inner;
  if (OBJ[cat]) inner = `<rect width="100" height="130" fill="#fbf4f6"/>` + OBJ[cat](fd.f, fd.d);
  else {
    const kid = it.for === "kids" || cat === "frock" || cat === "kidset" || cat === "school";
    const woman = it.for === "women" || (it.for !== "men" && (WOMEN_CATS.includes(cat) || cat === "frock")) ;
    const g = G[cat] || G.tshirt;
    const fig = arms + legs + torso + neck + head(woman) + g(fd.f, fd.d);
    inner = `<rect width="100" height="130" fill="#fbf4f6"/>` + (kid ? `<g transform="translate(10,22) scale(.8)">${fig}</g>` : fig);
  }
  return `<svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;display:block" role="img" aria-label="${(PF.cat(cat).en||"")}"><defs>${fd.defs}</defs>${inner}</svg>`;
};
})();

})();
