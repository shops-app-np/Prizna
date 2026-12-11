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
PF.save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(async () => {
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
  ownerName: "Rita Thapa · रिता थापा", phones: [...D.PHONES], email: "", devices: [], staffNames: [],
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
PF.log = (action, detail) => { PF.S.audit.unshift({t:Date.now(), who:PF.whoName(), role:PF.role, action, detail}); if (PF.S.audit.length > 3000) PF.S.audit.length = 3000; };
PF.beep = (strong) => { try { const A = new (window.AudioContext||window.webkitAudioContext)(); const o = A.createOscillator(), g = A.createGain();
  o.connect(g); g.connect(A.destination); o.frequency.value = strong ? 520 : 880; g.gain.value = .15; o.start();
  setTimeout(() => { o.frequency.value = strong ? 380 : 660; }, 180); setTimeout(() => { o.stop(); A.close(); }, 420); } catch(e) {}
  try { navigator.vibrate && navigator.vibrate(strong ? [200,80,200] : 120); } catch(e) {} };
PF.alert = (kind, msg, data) => { PF.S.alerts.unshift({id:PF.uid("al"), t:Date.now(), kind, msg, who:PF.whoName(), role:PF.role, seen:false, data:data||null}); PF.save(); };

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
  t = t.replace(/(\d+)\s*(?:सय|saya|sau|hundred)/g, (m,a) => " " + (+a*100) + " "); return t; }
const SIZE_RE = /(?:^|[\s,])(xxxl|xxl|xl|xs|s|m|l|free size|free|फ्रि|मिडियम|medium|लार्ज|large|स्मल|small|एक्स ?एल|डबल एक्स ?एल|\d{1,2}-\d{1,2}(?:\s*(?:yrs|years|year|वर्ष|बर्ष|barsa))?|(?:size|साइज)\s*\d{2}|\d{2}\s*(?:साइज|size))(?=[\s,]|साइज|size|को|$)/gi;
function sizeOf(tok){ tok = tok.trim().toLowerCase();
  if (/मिडियम|medium/.test(tok)) return "M"; if (/लार्ज|large/.test(tok)) return "L"; if (/स्मल|small/.test(tok)) return "S";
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
  const qm = t.match(/(\d+)\s*(?:वटा|ota|wata|थान|than|pcs|pc|piece|pieces|ta|जोर|jor)(?=[\s,]|$)/) || t.match(/sold\s+(\d+)\s/); o.qty = qm ? +qm[1] : 0;
  const cm = t.match(/(\d+)\s*(?:रुपैयाँ|rupees|rs)?\s*(?:मा|ma|in|को|ko)?\s*(?:ल्याएको|ल्याएँ|ल्याए|ल्यायो|किनेको|किनें|किनेँ|lyayeko|lyaye|kineko|kine|bought|cost)/); o.cost = cm ? +cm[1] : 0;
  const pm = t.match(/(\d+)\s*(?:रुपैयाँ|rupees|rs)?\s*(?:मा|ma|को|ko)?\s*(?:बेच्ने|bechne|selling|sell|price|बिक्री)/); o.price = pm ? +pm[1] : 0;
  const nums = (t.match(/\d+/g)||[]).map(Number).filter(n => n >= 50 && n !== o.qty && n !== o.cost && n !== o.price && !(o.size && o.size.startsWith(String(n))));
  o.loose = nums; return o; }
PF.parse = (raw) => {
  const t = norm(raw);
  const kind = /बेचें|बेचे|बेचेँ|बेच्यो|बेचियो|bechye|beche|bechyo|becheko|sold|बिक्री गरें/.test(t) ? "sale"
    : /ल्याएँ|ल्याए|ल्याएको|ल्यायो|किनें|किनेँ|किनेको|lyaye|lyayeko|kine|kineko|bought|आयो|नयाँ|naya|new stock|stock/.test(t) ? "stock" : "";
  const whole = partOf(t);
  const sm = t.match(/(\S+?)\s*(?:बाट|bata)(?=[\s,]|$)/) || t.match(/from\s+(\w+)/); const sup = sm && !/\d/.test(sm[1]) ? sm[1] : "";
  // split into parts by comma / "र" / "and"; a new part starts when a new size appears
  let pieces = t.split(/,|;|\s+र\s+|\s+and\s+/).map(x => " " + x.trim() + " ").filter(x => x.trim());
  let parts = pieces.map(partOf);
  // if one piece holds several sizes, split it at each size
  if (parts.length === 1) { const ms = [...t.matchAll(SIZE_RE)]; if (ms.length > 1) { const cuts = ms.map(m => m.index); parts = cuts.map((c,i) => partOf(" " + t.slice(c, cuts[i+1] ?? t.length) + " ")); } }
  // drop context-only pieces, then inherit missing values from the whole sentence
  let sharedPrice = 0;
  if (parts.length > 1) parts = parts.filter(p => { if (p.price && !p.size && !p.qty && !p.cost) { sharedPrice = p.price; return false; } return true; });
  let rows = parts.filter(p => p.size || p.qty || p.cost || p.price || p.loose.length || (p.cols.length && parts.length > 1 && (p.qty||p.size)));
  if (!rows.length) rows = [whole];
  rows = rows.map(p => {
    const r = {cat: p.cat || whole.cat, cols: (whole.mixed && whole.cols.length > p.cols.length) ? whole.cols : (p.cols.length ? p.cols : whole.cols), mixed: p.mixed || whole.mixed, for: p.for || whole.for, size: p.size, qty: p.qty, cost: p.cost, price: p.price};
    if (kind === "stock") { if (!r.cost && p.loose.length) r.cost = p.loose[0]; if (!r.price && p.loose.length > 1) r.price = p.loose[1]; }
    if (kind === "sale" && !r.price && p.loose.length) r.price = Math.max(...p.loose);
    return r; });
  // shared selling price written once for all sizes
  if (kind === "stock" && (sharedPrice || whole.price)) rows.forEach(r => { if (!r.price) r.price = sharedPrice || whole.price; });
  // a name the app does not know yet
  let unknown = "";
  if (!whole.cat) { let w = t;
    [...PF.S.cols.map(c => c.words + " " + c.ne), D.MIXW, ...D.FOR.map(f => f[3])].forEach(ws => ws.split(/\s+/).filter(x => x.length > 1).forEach(x => { w = w.split(x.toLowerCase()).join(" "); }));
    w = w.replace(SIZE_RE, " ").replace(/\d+/g, " ").replace(/(?:नयाँ|naya|new|stock|ल्याएँ|ल्याए|ल्याएको|किनें|किनेको|बेचें|बेचे|बेच्ने|sold|मा|ma|को|ko|वटा|थान|pcs|ota|wata|ta|रुपैयाँ|rs|साइज|size|बाट|bata|र|and|मैले|हामीले|आज|ले|of|each|at|for|the|a|in)(?=[\s,]|$)/gi, " ").replace(/[,.]/g, " ").replace(/\s+/g, " ").trim();
    unknown = w.split(" ").slice(0, 4).join(" "); }
  return {kind, rows, sup, unknown, cat: whole.cat};
};

/* ---------- money totals ---------- */
PF.saleNet = s => s.qty * s.price;
PF.retFor = saleId => PF.S.returns.filter(r => r.sale === saleId).reduce((a,r) => a + r.qty, 0);
PF.sum = (arr, f) => arr.reduce((a,x) => a + (+f(x)||0), 0);
})();
