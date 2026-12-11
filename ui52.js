/* Prizna Fancy app: screens */
(function(){
const SV = "5.2"; window.PF_SV = SV;
const D = window.PF_DATA, P = window.PF;
const {$, $$, esc, rs, L} = P;
let S = null;
const view = () => $("#view");
const own = () => P.isOwner();
const DEV_KEY = "pf-device", SES_KEY = "pf-session";
const ls = {get:k=>{try{return localStorage.getItem(k)}catch(e){return null}}, set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}, del:k=>{try{localStorage.removeItem(k)}catch(e){}}};

/* ================= common UI ================= */
function toast(msg){ const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); }
function sheet(html, mount){ const old = $("#sheetIn"); old.replaceWith(old.cloneNode(false)); $("#sheetIn").innerHTML = `<button class="x" data-close aria-label="Close · बन्द">✕</button>` + html; $("#sheet").hidden = false; $("#sheetIn").scrollTop = 0; P.fillImgs($("#sheetIn")); mount && mount($("#sheetIn")); }
function closeSheet(){ $("#sheet").hidden = true; $("#sheetIn").innerHTML = ""; }
$("#sheet").addEventListener("click", e => { if (e.target.id === "sheet" || e.target.closest("[data-close]")) closeSheet(); });
function ask(title, body, yes="Yes · हो", no="No · होइन", strong=false){ return new Promise(res => {
  sheet(`<h2>${title}</h2><div class="warnbox ${strong?"strong":""}">${body}</div><div class="grid2" style="margin-top:12px"><button class="btn green" id="aY">${yes}</button><button class="btn ghost" id="aN">${no}</button></div>`,
    r => { r.querySelector("#aY").onclick = () => { closeSheet(); res(true); }; r.querySelector("#aN").onclick = () => { closeSheet(); res(false); }; r.querySelector("[data-close]").onclick = () => { closeSheet(); res(false); }; }); }); }
const sw = cs => `<span class="sw" style="background:${P.colBg(cs)}"></span>`;
const thumb = (it, size=72) => it.photos && it.photos[0] ? `<img data-img="${it.photos[0]}" alt="" style="width:${size}px;height:${Math.round(size*1.2)}px;object-fit:cover;border-radius:10px;flex:none;background:var(--tint)">`
  : `<div style="width:${size}px;height:${Math.round(size*1.3)}px;border-radius:10px;flex:none;overflow:hidden;border:1px solid var(--line)">${P.art(it)}</div>`;
const stockTag = it => it.stock <= 0 ? `<span class="tag out">Sold out · सकियो</span>` : it.stock <= (it.low ?? S.opts.lowDefault) ? `<span class="tag low">${it.stock} left · बाँकी</span>` : `<span class="tag ok">${it.stock} in stock · स्टकमा</span>`;
function waLink(phone, text){ const n = String(phone||"").replace(/\D/g,""); return `https://wa.me/${n ? (n.length === 10 ? "977"+n : n) : ""}?text=${encodeURIComponent(text)}`; }
function download(name, text, type="application/json"){ const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function bump(){ P.save(); renderBell(); }
function clearSay(){ const b = document.querySelector("#say"); if (b) b.value = ""; const m = document.querySelector("#micmsg"); if (m) m.textContent = "✓ Saved. Speak the next one · सेभ भयो, अर्को बोल्नुहोस्"; }

/* ================= login, approval, staff name, forgot password ================= */
const devId = () => { let d = ls.get(DEV_KEY); if (!d) { d = "D-" + Math.random().toString(36).slice(2,8).toUpperCase(); ls.set(DEV_KEY, d); } return d; };
function hash(str){ let h1=0xdeadbeef,h2=0x41c6ce57; for (let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)} h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909); return (h1>>>0)%1000000; }
const pinFor = code => String(hash(code.trim().toUpperCase() + "PRIZNA-FANCY-TILOTTAMA-PIN")).padStart(6,"0");
const gateBox = html => { $("#gbox").innerHTML = html; $("#gate").hidden = false; $("#app").hidden = true; };
let loginTab = "owner";
function joinFromCode(code){ try { const o = JSON.parse(decodeURIComponent(escape(atob(String(code).trim().replace(/^.*join=/, ""))))); if (o.u && o.k) return o; } catch(e) {} return null; }
async function doJoin(o){ const ok = await ask("Join shop data? · पसलको डाटामा जोड्ने?", `This phone will use the shared data of the shop. Anything saved only on this phone will be replaced. · यो मोबाइलमा पसलको साझा डाटा आउँछ। यो मोबाइलमा मात्र भएको डाटा हट्छ।`);
  if (!ok) return showLogin();
  const keepDev = S.devices; S = window.PF.S = Object.assign(P.defaultState(), {}); S.devices = [];
  P.setSyncCfg({url:o.u, key:o.k, since:0}); await P.resetSyncMap(); try { localStorage.removeItem("pf-imgup"); } catch(e) {}
  gateBox(`<h1 style="font-size:26px">Getting shop data… · डाटा ल्याउँदै…</h1><p>Please wait · कृपया पर्खनुहोस्</p>`);
  const r = await P.syncNow(); P.save(true);
  showLogin(r.ok ? "✓ Joined. Now log in. · जोडियो, अब लगइन गर्नुहोस्।" : "Could not reach the shop data. Check internet. · डाटा आएन, इन्टरनेट जाँच्नुहोस्। " + (r.error || "")); }
function showLogin(msg=""){
  const staffList = (S.staff || []).filter(x => x.active !== false), conn = !!P.syncCfg().url;
  gateBox(`<div class="logo"><img src="logo.jpg" alt="Prizna Fancy"></div>
  <p>${esc(S.shop.ne)} · ${esc(S.shop.en)}<br>Stock, sales and profit · स्टक, बिक्री र नाफा</p>
  <div class="grid2" style="margin-bottom:12px"><button class="btn ${loginTab==="owner"?"":"ghost"}" id="tabO">👑 Owner · मालिक</button><button class="btn ${loginTab==="staff"?"":"ghost"}" id="tabS">🧑‍💼 Staff · स्टाफ</button></div>
  <div class="err" id="lerr">${esc(msg)}</div>
  ${loginTab === "owner" ? `<form id="lf"><label>Username or phone · नाम वा फोन नम्बर<input id="lu" autocomplete="username" autocapitalize="none" required></label>
  <label>Password · पासवर्ड<input id="lp" type="password" autocomplete="current-password" required></label>
  <button class="btn">Log in · लगइन</button></form>
  <button class="btn ghost" id="forgot">Forgot password or username? · पासवर्ड वा नाम बिर्सनुभयो?</button>`
  : `${staffList.length ? `<p style="margin:4px 0">Tap your name · आफ्नो नाम थिच्नुहोस्</p><div class="boxes">${staffList.map(x => `<button class="box" data-sid="${x.id}" style="color:#fff;background:rgba(255,255,255,.12)">${x.photo ? `<img data-img="${x.photo}" alt="" style="width:54px;height:54px;border-radius:50%;object-fit:cover">` : `<span style="font-size:30px">🧑</span>`}${esc(x.name)}</button>`).join("")}</div>` : ""}
  <form id="sf2"><label>Username · युजरनेम<input id="su" autocapitalize="none" required></label><label>PIN · पिन<input id="sp" type="password" inputmode="numeric" maxlength="6" required style="letter-spacing:.3em;font-size:20px"></label><button class="btn">Log in · लगइन</button></form>
  ${conn ? "" : `<div class="panel" style="margin-top:10px"><b>New staff phone? · स्टाफको नयाँ मोबाइल?</b><div class="note">Open the shop link the owner sent, or paste the shop code here. · मालिकले पठाएको लिङ्क खोल्नुहोस्, वा पसल कोड यहाँ टाँस्नुहोस्।</div><input id="jcode" placeholder="Shop code · पसल कोड"><button class="btn" id="jgo" style="width:100%;margin-top:6px">Join · जोड्नुहोस्</button></div>`}`}
  <button class="btn ghost" id="inst" hidden>⬇ Install app · एप इन्स्टल गर्नुहोस्</button>`);
  P.fillImgs($("#gbox"));
  if (deferredInstall) $("#inst").hidden = false;
  $("#inst").onclick = doInstall;
  $("#tabO").onclick = () => { loginTab = "owner"; showLogin(); }; $("#tabS").onclick = () => { loginTab = "staff"; showLogin(); };
  if (loginTab === "owner") {
    $("#forgot").onclick = showForgot;
    $("#lf").onsubmit = e => { e.preventDefault(); const u = $("#lu").value.trim().toLowerCase().replace(/\s/g,""), p = $("#lp").value;
      const ph = u.replace(/\D/g,""); const isPhone = ph.length >= 9 && S.phones.some(x => x.replace(/\D/g,"") === ph);
      if (!((u === S.login.owner.u.toLowerCase() || isPhone) && p === S.login.owner.p)) { $("#lerr").textContent = "Wrong username or password · नाम वा पासवर्ड मिलेन"; return; }
      deviceGate("owner", null); };
  } else {
    $$("#gbox [data-sid]").forEach(b => b.onclick = () => { const st = S.staff.find(x => x.id === b.dataset.sid); $("#su").value = st.username || st.name; $("#sp").focus(); });
    $("#sf2").onsubmit = e => { e.preventDefault(); const u = $("#su").value.trim().toLowerCase(), p = $("#sp").value.trim();
      const st = (S.staff || []).find(x => (String(x.username||"").toLowerCase() === u || String(x.name||"").toLowerCase() === u));
      if (!st) { $("#lerr").textContent = "No staff with this username · यो नामको स्टाफ छैन"; return; }
      if (st.active === false) { $("#lerr").textContent = "Your access has been stopped by the owner · मालिकले तपाईंको अनुमति बन्द गर्नुभएको छ"; return; }
      if (!st.pin) { $("#lerr").textContent = "Owner has not set your PIN yet · मालिकले PIN राख्नुभएको छैन"; return; }
      if (String(st.pin) !== p) { $("#lerr").textContent = "Wrong PIN · PIN मिलेन"; return; }
      deviceGate("staff", st); };
    const jg = $("#jgo"); if (jg) jg.onclick = () => { const o = joinFromCode($("#jcode").value); if (!o) { $("#lerr").textContent = "Shop code not valid · कोड मिलेन"; return; } doJoin(o); };
  }
}
/* a phone must be allowed once: with shared data the owner taps Approve; without it the code/PIN way */
function deviceGate(role, st){ const d = devId(), dev = S.devices.find(x => x.id === d);
  if (dev && dev.status === "blocked") { showLogin("This phone has been blocked by the owner · यो मोबाइल मालिकले बन्द गर्नुभएको छ"); return; }
  if (dev && dev.status !== "pending") { if (st && dev.staff !== st.id) { dev.staff = st.id; dev.name = st.name; P.save(true); } return afterLogin(role, st); }
  if (!dev && role === "owner" && !S.devices.length) { S.devices.push({id:d, role, t:Date.now(), status:"approved", name:P.ownerName(), note:"Main phone · मुख्य मोबाइल"}); P.save(true); return afterLogin(role, st); }
  if (P.syncCfg().url) return showWaiting(role, st);
  showApprove(role, st); }
function showWaiting(role, st){ const d = devId(); let dev = S.devices.find(x => x.id === d);
  if (!dev) { dev = {id:d, role, staff: st ? st.id : "", name: st ? st.name : P.ownerName(), t:Date.now(), status:"pending"}; S.devices.push(dev);
    const prevRole = P.role; P.role = role; P.staffName = st ? st.name : ""; P.alert("device", `${dev.name}: new phone wants to open the app · नयाँ मोबाइलले अनुमति माग्यो (${d})`, {dev:d}); P.role = prevRole; P.save(true); }
  gateBox(`<div class="logo" style="width:150px;margin:0 auto"><img src="logo.jpg" alt=""></div><h1 style="font-size:25px;margin-top:10px">Waiting for owner · मालिकको अनुमति पर्खँदै</h1>
  <p>The owner gets a 🔔 message. When she taps <b>Approve</b>, this phone opens by itself. · मालिकलाई 🔔 सूचना गयो। उहाँले <b>Approve</b> थिचेपछि यो मोबाइल आफैँ खुल्छ।</p>
  <div class="panel"><div class="note">Phone code · मोबाइल कोड</div><div class="code">${d}</div><div class="note" id="wstat">Checking… · जाँच्दै…</div></div>
  <button class="btn ghost" id="wpin">Use PIN instead · PIN बाट खोल्ने</button><button class="btn ghost" id="wback">Back · फर्कनुहोस्</button>`);
  let stop = false; const tick = async () => { if (stop) return; await P.syncNow(); const x = S.devices.find(y => y.id === d);
    if (x && x.status === "approved") { stop = true; return afterLogin(role, st); }
    if (x && x.status === "blocked") { stop = true; return showLogin("This phone was not allowed · यो मोबाइललाई अनुमति दिइएन"); }
    const w = $("#wstat"); if (w) w.textContent = "Still waiting… · अझै पर्खँदै… " + new Date().toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}); setTimeout(tick, 8000); };
  tick();
  $("#wpin").onclick = () => { stop = true; showApprove(role, st); }; $("#wback").onclick = () => { stop = true; showLogin(); }; }
function showApprove(role, st){ const d = devId();
  const msg = `${S.shop.en}: please allow this phone. Device code ${d}. · कृपया यो मोबाइललाई अनुमति दिनुहोस्। कोड ${d}`;
  const rows = S.phones.filter(Boolean).map(n => { const num = n.replace(/\D/g,""); return `<div class="contact"><b>${esc(n)}</b><a href="${waLink(num,msg)}" target="_blank" rel="noopener">WhatsApp</a><a href="viber://forward?text=${encodeURIComponent(msg)}">Viber</a><a href="sms:+977${num}?body=${encodeURIComponent(msg)}">SMS</a></div>`; }).join("")
    + (S.email ? `<div class="contact"><b>${esc(S.email)}</b><a href="mailto:${encodeURIComponent(S.email)}?subject=${encodeURIComponent("Allow new phone")}&body=${encodeURIComponent(msg)}">Email</a></div>` : "");
  gateBox(`<div class="logo" style="width:170px;margin:0 auto"><img src="logo.jpg" alt=""></div>
  <h1 style="font-size:27px;margin-top:12px">New phone · नयाँ मोबाइल</h1>
  <p>This phone needs the owner's permission once. Send the code to the owner, then type the PIN she gives you.<br>यो मोबाइललाई एकपटक मालिकको अनुमति चाहिन्छ। कोड पठाएर मालिकले दिएको PIN हाल्नुहोस्।</p>
  <div class="panel"><div class="note">Device code · मोबाइल कोड</div><div class="code">${d}</div>
  <div class="note" style="margin:6px 0">Ask by · अनुमति माग्ने:</div>${rows}
  <div class="note" style="padding-top:6px">Nothing is sent unless you tap a button. Or call and read the code. · बटन नथिचे केही जाँदैन। फोन गरेर कोड भने पनि हुन्छ।</div>
  <label style="font-weight:600;display:block;margin-top:10px">Approval PIN · अनुमति PIN<input id="pin" inputmode="numeric" maxlength="6" style="font-size:20px;letter-spacing:.2em;text-align:center"></label>
  <div class="err" id="perr" style="color:#b00020"></div>
  <div class="grid2"><button class="btn" id="pinok">Open · खोल्नुहोस्</button><button class="btn" style="background:#888" id="pinback">Back · फर्कनुहोस्</button></div></div>`);
  $("#pinok").onclick = () => { if ($("#pin").value.trim() === pinFor(d)) { const ex = S.devices.find(x => x.id === d); if (ex) ex.status = "approved"; else S.devices.push({id:d, role, staff: st ? st.id : "", name: st ? st.name : P.ownerName(), t:Date.now(), status:"approved", note:""}); P.log("Device approved · मोबाइल अनुमति", d); P.save(true); afterLogin(role, st); } else $("#perr").textContent = "PIN did not match · PIN मिलेन"; };
  $("#pinback").onclick = () => showLogin();
}
function showForgot(){
  gateBox(`<h1 style="font-size:27px">Forgot password · पासवर्ड बिर्सनुभयो</h1>
  <p>Type one of the saved phone numbers or the saved Gmail. A code will be made, and you send it to that number or email with one tap. That code becomes the new password.<br>दर्ता भएको फोन नम्बर वा Gmail हाल्नुहोस्। कोड बन्छ, र एक थिचाइमा त्यही नम्बर वा इमेलमा पठाइन्छ। त्यही कोड नयाँ पासवर्ड हुन्छ।</p>
  <div class="panel"><label style="font-weight:600">Phone or Gmail · फोन वा Gmail<input id="fid"></label><div class="err" id="ferr" style="color:#b00020"></div>
  <button class="btn" id="fgo" style="width:100%">Make code · कोड बनाउनुहोस्</button><div id="fout"></div></div>
  <button class="btn ghost" id="fback">Back · फर्कनुहोस्</button>`);
  $("#fback").onclick = () => showLogin();
  $("#fgo").onclick = () => { const v = $("#fid").value.trim().toLowerCase(), ph = v.replace(/\D/g,"");
    const phoneOk = ph.length >= 9 && S.phones.some(x => x.replace(/\D/g,"") === ph), mailOk = S.email && v === S.email.toLowerCase();
    if (!phoneOk && !mailOk) { $("#ferr").textContent = "Not a saved phone or Gmail · दर्ता भएको फोन वा Gmail होइन"; return; }
    const code = String(Math.floor(100000 + Math.random()*900000)); S.pendingReset = {code, t:Date.now()}; P.save();
    const msg = `${S.shop.en} app: your new password is ${code} (username: ${S.login.owner.u}). Change it in Settings after login. · नयाँ पासवर्ड ${code}`;
    $("#fout").innerHTML = `<p class="note">Send the code to ${esc(v)}, then log in with it. · कोड पठाएर त्यसैले लगइन गर्नुहोस्।</p><div class="contact">${phoneOk ? `<a href="${waLink(ph,msg)}" target="_blank" rel="noopener">WhatsApp</a><a href="sms:+977${ph}?body=${encodeURIComponent(msg)}">SMS</a>` : `<a href="mailto:${encodeURIComponent(v)}?subject=Password&body=${encodeURIComponent(msg)}">Email</a>`}</div>
    <button class="btn" id="fset" style="width:100%;margin-top:8px">I sent it, use this code · पठाएँ, यही कोड राख्नुहोस्</button>`;
    $("#fset").onclick = () => { S.login.owner.p = code; delete S.pendingReset; P.log("Password reset · पासवर्ड फेरियो", "via " + (phoneOk ? "phone" : "email")); P.save(); showLogin("Password changed. Log in with the code. · पासवर्ड फेरियो, कोडले लगइन गर्नुहोस्।"); }; };
}
function afterLogin(role, st){ P.role = role; startApp(st ? st.name : "", st ? st.id : ""); }
/* phone Back button: close the open box, else go back one page, else ask before leaving */
let lastBack = 0, guardOn = false;
const guard = () => { try { history.pushState({pf: Date.now()}, ""); guardOn = true; } catch(e) {} };
window.addEventListener("popstate", () => {
  if (!guardOn || $("#app").hidden) return;
  const qf = document.querySelector(".qrfull"); if (qf) { qf.remove(); guard(); return; }
  if (!$("#sheet").hidden) { closeSheet(); guard(); return; }
  if (hist.length) { back(); guard(); return; }
  if (cur[0] !== "home") { hist = []; cur = ["home"]; render(); guard(); return; }
  if (Date.now() - lastBack < 2500) { guardOn = false; history.back(); return; }
  lastBack = Date.now(); toast("Press back again to exit · बाहिर जान फेरि थिच्नुहोस्"); guard(); });
function startApp(staffName, sid){ P.staffName = staffName; P.staffId = sid || ""; ls.set(SES_KEY, JSON.stringify({role:P.role, name:staffName, sid:P.staffId, d:devId()}));
  P.log("Logged in · लगइन", P.whoName()); P.save();
  $("#gate").hidden = true; $("#app").hidden = false; document.body.classList.toggle("big", !!S.opts.big);
  $("#who").innerHTML = (own() ? "Owner · मालिक" : "Staff · स्टाफ") + "<br>" + esc(P.whoName());
  buildNav(); go("home"); if (!guardOn) guard(); if (own()) setTimeout(checkTaxes, 1500); P.queueSync(800); }
function forceOut(msg){ ls.del(SES_KEY); P.role = ""; P.staffName = ""; P.staffId = ""; closeSheet(); showLogin(msg); }
P.afterSync = () => { if (!P.role) return;
  const dev = S.devices.find(x => x.id === devId());
  if (dev && dev.status === "blocked") return forceOut("This phone has been blocked by the owner · यो मोबाइल मालिकले बन्द गर्नुभएको छ");
  if (P.role === "staff") { const st = S.staff.find(x => x.id === P.staffId); if (!st || st.active === false) return forceOut("Your access has been stopped by the owner · मालिकले तपाईंको अनुमति बन्द गर्नुभएको छ"); }
  renderBell(); if (own()) checkTaxes();
  if (!$("#app").hidden && $("#sheet").hidden && !document.activeElement.matches("input,textarea,select")) render(); };

/* ================= navigation ================= */
const ICON = {home:'<path d="M3 11l9-7 9 7v9H3z"/><path d="M9 20v-6h6v6"/>', stock:'<path d="M8 3l4 3 4-3 4 4-3 3v11H7V10L4 7z"/>', sales:'<path d="M5 7h14l-1 13H6z"/><path d="M9 7a3 3 0 0 1 6 0"/>', acc:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>', more:'<path d="M4 6h16M4 12h16M4 18h16"/>'};
function buildNav(){ const tabs = [["home","Home","गृह"],["stock","Stock","सामान"],["sales","Sales","बिक्री"]]; if (own()) tabs.push(["accounts","Accounts","हिसाब"]); tabs.push(["more","More","थप"]);
  $("#nav").innerHTML = tabs.map(([k,en,ne]) => `<button data-tab="${k}"><svg viewBox="0 0 24 24">${ICON[k==="accounts"?"acc":k]}</svg>${en}<br>${ne}</button>`).join("");
  $$("#nav [data-tab]").forEach(b => b.onclick = () => { hist = []; go(b.dataset.tab); }); }
let hist = [], cur = ["home"];
function go(r, ...args){ if (cur && cur[0] !== r) hist.push(cur); cur = [r, ...args]; render(); }
function back(){ cur = hist.pop() || ["home"]; render(); }
function render(){ const [r, ...a] = cur; const tab = ["stock","item","add","purchases","count","incomplete","scan"].includes(r) ? "stock" : ["sales","orders","returns","qr","order"].includes(r) ? "sales" : ["accounts","credit","cust","suppliers","expenses","closing","analysis","alerts","audit","payments","salaries"].includes(r) ? "accounts" : r === "home" ? "home" : "more";
  $$("#nav [data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === tab));
  const fn = SCREENS[r] || SCREENS.home; view().innerHTML = ""; fn(...a); P.fillImgs(view()); window.scrollTo(0,0); renderBell(); }
const backBtn = () => hist.length ? `<button class="back" data-back>← Back · पछाडि</button>` : "";
document.addEventListener("click", e => { if (e.target.closest("[data-back]")) back(); const g = e.target.closest("[data-go]"); if (g) { const [r,...a] = g.dataset.go.split("|"); go(r, ...a); } });
(function(){ const st = document.createElement("style"); st.textContent = `@keyframes pfring{0%,100%{transform:rotate(0)}15%{transform:rotate(18deg)}30%{transform:rotate(-16deg)}45%{transform:rotate(12deg)}60%{transform:rotate(-8deg)}75%{transform:rotate(4deg)}}
.bell.ring{animation:pfring .9s ease 2;transform-origin:50% 10%}
.qrfull{position:fixed;inset:0;z-index:9999;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px}
.qrfull img{width:min(94vw,80vh);height:auto;max-height:78vh;object-fit:contain}
.qrfull b{font-size:24px;color:#222}.qrfull .x2{position:absolute;top:14px;right:14px;width:48px;height:48px;border-radius:50%;border:0;background:#f3e3e7;font-size:22px}
main#view{padding-bottom:calc(180px + env(safe-area-inset-bottom,0px))!important}
.sheet #sheetIn{padding-bottom:calc(40px + env(safe-area-inset-bottom,0px))}
.addbox{border:2px dashed var(--red)!important;color:var(--red)!important;background:transparent!important}`; document.head.appendChild(st); })();
const BELL = {sound:"🔔", vibrate:"📳", silent:"🔕"};
function renderBell(){ const n = S && own() ? S.alerts.filter(a => !a.seen).length : 0; const b = $("#bellN"), bl = $("#bell"); if (!b) return; b.hidden = !n; b.textContent = n; bl.hidden = !own();
  if (bl.firstChild && bl.firstChild.nodeType === 3) bl.firstChild.nodeValue = BELL[P.soundMode()]; bl.title = {sound:"Sound · आवाज", vibrate:"Vibrate · भाइब्रेसन", silent:"Silent · साइलेन्ट"}[P.soundMode()]; }
P.onAlert = () => { renderBell(); const bl = $("#bell"); if (!bl) return; bl.classList.remove("ring"); void bl.offsetWidth; bl.classList.add("ring"); };
function soundPicker(){ const m = P.soundMode();
  return `<div class="card"><b>Alert sound · सूचनाको आवाज</b><div class="note">When something is wrong (price, low stock, new order, cash difference) the bell rings. · केही गलत भए घण्टी बज्छ।</div>
  <div class="boxes" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:8px">${[["sound","🔔","Sound","आवाज"],["vibrate","📳","Vibrate","भाइब्रेसन"],["silent","🔕","Silent","साइलेन्ट"]].map(x => `<button class="box" data-snd="${x[0]}" aria-pressed="${m===x[0]}" style="min-height:70px"><span style="font-size:26px">${x[1]}</span>${x[2]}<small>${x[3]}</small></button>`).join("")}</div>
  <button class="btn soft sm" id="sndtest" style="margin-top:8px">▶ Test · बजाएर हेर्नुहोस्</button></div>`; }
function soundWire(){ $$("[data-snd]").forEach(x => x.onclick = () => { S.opts.sound = x.dataset.snd; P.save(); renderBell(); render(); P.ring(false); toast({sound:"🔔 Sound on · आवाज खुला", vibrate:"📳 Vibrate only · भाइब्रेसन मात्र", silent:"🔕 Silent · साइलेन्ट"}[S.opts.sound]); });
  const t = $("#sndtest"); if (t) t.onclick = () => { P.ring(true); P.onAlert(); }; }
function showQR(q){ const d = document.createElement("div"); d.className = "qrfull"; d.innerHTML = `<button class="x2" aria-label="Close · बन्द">✕</button><b>${esc(q.name)}</b><img data-img="${q.img}" alt="QR"><div class="note">${esc(S.shop.en)} · ${esc(S.shop.ne)}</div><div class="note">Tap anywhere to close · जहाँ थिचे पनि बन्द हुन्छ</div>`;
  d.onclick = () => d.remove(); document.body.appendChild(d); P.fillImgs(d); }
$("#bell").onclick = () => go("alerts");

/* ================= HOME ================= */
const SCREENS = {};
SCREENS.home = () => {
  const today = P.todayKey(), ts = S.sales.filter(s => P.dayKey(s.t) === today);
  const amt = P.sum(ts, s => s.qty*s.price), prof = P.sum(ts, s => s.qty*(s.price - s.cost)), pcs = P.sum(ts, s => s.qty);
  const low = S.items.filter(i => i.stock > 0 && i.stock <= (i.low ?? S.opts.lowDefault)).length, inc = S.items.filter(i => P.missing(i).length).length;
  const due = S.customers.filter(c => c.balance > 0), newOrders = S.orders.filter(o => o.status === "new").length;
  const hr = new Date().getHours();
  view().innerHTML = `
  <div class="grid2" style="margin-bottom:10px">
   <div class="card" style="margin:0"><div class="note">Sold today · आज बिक्री</div><b style="font-size:22px" class="n">${own() ? rs(amt) : pcs + " pcs"}</b></div>
   <div class="card" style="margin:0"><div class="note">${own() ? "Profit today · आजको नाफा" : "Items in stock · स्टकमा सामान"}</div><b style="font-size:22px" class="n ${own()?"prof":""}">${own() ? rs(prof) : P.sum(S.items, i => Math.max(0,i.stock))}</b></div>
  </div>
  ${hr >= 19 && own() && ts.length ? `<div class="card" style="border-color:var(--red)"><b>🌙 Today's summary · आजको सारांश</b><div>${PF.bsLabel(Date.now(), false)}: ${ts.length} sales · बिक्री, ${rs(amt)}, profit · नाफा ${rs(prof)}</div><a class="btn sm soft" style="display:inline-flex;margin-top:6px;text-decoration:none;align-items:center" target="_blank" rel="noopener" href="${waLink("", `${S.shop.en} ${PF.bsLabel(Date.now(),false)}: sales ${rs(amt)}, profit ${rs(prof)}, ${pcs} pcs`)}">Share on WhatsApp · पठाउनुहोस्</a></div>` : ""}
  ${(S.offers||[]).filter(offerOn).map(o => `<button class="card" data-go="offers" style="width:100%;text-align:left;background:#fff4d6;border-color:#e0a800">🎉 <b>${esc(o.name)}: ${o.pct}% off</b> ${o.cat ? esc(P.cat(o.cat).ne) : "सबै सामान"} · ${o.pct}% छुट चलिरहेको छ</button>`).join("")}
  <div class="card" style="text-align:center">
   <h2 style="margin:0">Speak to record · बोलेर दर्ता</h2>
   <div class="note">${own() ? "Sale or new stock, in one sentence. · बिक्री होस् वा नयाँ सामान, एक वाक्यमा।" : "Say what you sold. · के बेच्नुभयो भन्नुहोस्।"}</div>
   <button id="mic" aria-label="Speak · बोल्नुहोस्" style="width:124px;height:124px;border-radius:50%;border:0;background:var(--red);margin:14px auto 6px;display:grid;place-items:center;box-shadow:0 0 0 10px color-mix(in srgb,var(--red) 18%,transparent),0 0 0 22px color-mix(in srgb,var(--red) 8%,transparent)"><svg viewBox="0 0 24 24" style="width:54px;height:54px;fill:none;stroke:#fff;stroke-width:2"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>
   <div class="note" id="micmsg">Tap the mic and speak, or type below · माइक थिचेर बोल्नुहोस्, वा तल लेख्नुहोस्</div>
   <textarea id="say" style="margin-top:8px" placeholder="रातो भेस्ट लार्ज १० वटा २००० मा, मिडियम ५ वटा १५०० मा ल्याएँ, २८०० मा बेच्ने"></textarea>
   <button class="btn full" id="go" style="margin-top:8px">Next → · अगाडि बढ्नुहोस् →</button>
   <details style="text-align:left;margin-top:8px"><summary class="note">Examples · उदाहरण</summary>${["रातो भेस्ट L २२०० मा बेचें","sold 2 black t-shirt L 800 each","नयाँ रातो भेस्ट लार्ज १० वटा २००० मा, मिडियम ५ वटा १५०० मा, स्मल ५ वटा १००० मा ल्याएँ","नयाँ २० थान टिचरको ड्रेस निलो M १२०० मा ल्याएँ १८०० मा बेच्ने"].map(x => `<button class="btn soft sm" data-ex style="margin:3px 0;text-align:left;width:100%">${x}</button>`).join("")}</details>
  </div>
  <div class="grid2" style="grid-template-columns:repeat(3,minmax(0,1fr))">
   <button class="box" data-go="stock">🛍️<span>Sell · बेच्नुहोस्</span></button>
   ${own() ? `<button class="box" data-go="add">➕<span>Add stock · सामान थप्नुहोस्</span></button>` : `<button class="box" data-go="sales">🧾<span>My sales · मेरो बिक्री</span></button>`}
   <button class="box" data-go="qr">▦<span>Show QR · QR देखाउनुहोस्</span></button>
  </div>
  <div id="rem" style="margin-top:10px">
   ${newOrders ? `<button class="card" data-go="orders" style="width:100%;text-align:left">📦 <b>${newOrders}</b> new online orders · नयाँ अनलाइन अर्डर</button>` : ""}
   ${own() ? (() => { const tx = (S.taxes||[]).filter(t => t.status !== "paid" && t.due && daysTo(t.due) <= 15).length; const pd = S.devices.filter(d => d.status === "pending").length;
     return (pd ? `<button class="card" data-go="alerts" style="width:100%;text-align:left">📱 <b>${pd}</b> phone waiting for approval · मोबाइलले अनुमति मागेको</button>` : "") + (tx ? `<button class="card" data-go="taxes" style="width:100%;text-align:left">🧾 <b>${tx}</b> tax / renewal due soon · कर तिर्ने मिति नजिक</button>` : ""); })() : ""}
   ${low ? `<button class="card" data-go="stock|low" style="width:100%;text-align:left">⚠️ <b>${low}</b> items running low · स्टक सकिन लागेको</button>` : ""}
   ${inc && own() ? `<button class="card" data-go="incomplete" style="width:100%;text-align:left">✏️ <b>${inc}</b> items have empty fields · भर्न बाँकी</button>` : ""}
   ${due.length && own() ? `<button class="card" data-go="credit" style="width:100%;text-align:left">💰 <b>${due.length}</b> customers owe ${rs(P.sum(due, c => c.balance))} · उधारो बाँकी</button>` : ""}
   ${!S.items.length ? `<div class="card"><b>Start here · यहाँबाट सुरु गर्नुहोस्</b><div class="note">Add your first item with ➕ Add stock, or open More → Help to practise with sample data. · पहिलो सामान थप्नुहोस्, वा अभ्यासका लागि नमुना डाटा राख्नुहोस्।</div></div>` : ""}
  </div>`;
  $("#mic").onclick = () => listen(t => { $("#say").value = t; understand(); }, $("#mic"), $("#micmsg"));
  $("#go").onclick = understand;
  $$("[data-ex]").forEach(b => b.onclick = () => { $("#say").value = b.textContent; understand(); });
};

/* ---------- microphone (phone's own Nepali speech; falls back to keyboard mic) ---------- */
function listen(onText, btn, msg){ const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const fail = () => { if (msg) msg.textContent = "Mic not available here. Tap the box and use the 🎤 on your keyboard. · किबोर्डको माइक प्रयोग गर्नुहोस्।"; if (btn) btn.style.animation = ""; };
  if (!SR) return fail();
  try { const r = new SR(); r.lang = "ne-NP"; r.interimResults = false; if (btn) btn.style.animation = "blink 1s infinite"; if (msg) msg.textContent = "Listening… · सुन्दैछु…";
    r.onresult = e => { if (btn) btn.style.animation = ""; if (msg) msg.textContent = "Got it · बुझें"; onText(e.results[0][0].transcript); };
    r.onerror = fail; r.onend = () => { if (btn) btn.style.animation = ""; }; r.start(); } catch(e) { fail(); } }

/* ---------- understanding what was said ---------- */
async function understand(){ const raw = ($("#say")||{}).value || ""; if (!raw.trim()) return; const p = P.parse(raw);
  if (!p.cat && p.unknown && p.kind === "stock" && own()) {
    const ok = await ask("New category? · नयाँ किसिम?", `"<b>${esc(p.unknown)}</b>" is not in the list. Make it a new category? · यो सूचीमा छैन। नयाँ किसिम बनाउने?`);
    if (!ok) return toast("Choose the category in the form · फारममा किसिम छान्नुहोस्");
    const k = "c" + Date.now().toString(36); S.cats.push({k, en:p.unknown, ne:p.unknown, words:p.unknown}); P.log("Category added · किसिम थपियो", p.unknown); P.save();
    p.rows.forEach(r => r.cat = k); p.cat = k; }
  if (p.kind === "stock") { if (!own()) return sheet(`<h2>Only the owner adds stock · नयाँ सामान मालिकले मात्र थप्नुहुन्छ</h2>`); return stockForms(p.rows.map(r => ({...r, sup:p.sup})), raw, null, p.credit); }
  if (!p.cat) return sheet(`<h2>Which item? · कुन सामान?</h2><p>Say the item name, like भेस्ट, कुर्ता, साडी. · सामानको नाम भन्नुहोस्।</p>`);
  const r0 = p.rows[0];
  let c = S.items.filter(i => i.cat === p.cat && i.stock > 0 && (!r0.for || i.for === r0.for) && (!r0.size || String(i.size).toUpperCase() === r0.size.toUpperCase()));
  if (r0.cols.length) c = c.filter(i => r0.cols.every(x => (i.cols||[]).includes(x)) && (r0.mixed || r0.cols.length > 1 ? (i.cols||[]).length > 1 : true));
  else if (r0.mixed) c = c.filter(i => (i.cols||[]).length > 1);
  if (!r0.for && c.some(i => i.for !== "kids")) c = c.filter(i => i.for !== "kids");
  const got = `${P.cat(p.cat).ne} · ${r0.cols.length ? P.colName(r0.cols) : "any colour · जुनसुकै रङ"} · ${r0.size || "any size · जुनसुकै साइज"} · ${r0.qty||1} pcs${r0.price ? " · " + rs(r0.price) : ""}`;
  if (!c.length) return sheet(`<h2>Not in stock · स्टकमा छैन</h2><p class="note">Understood · बुझेको: ${esc(got)}</p>`);
  if (c.length === 1) return openSell(c[0].id, r0.qty||1, r0.price||null);
  sheet(`<h2>Which one? · कुन चाहिँ?</h2><p class="note">Understood · बुझेको: ${esc(got)}</p><div class="list">${c.slice(0,10).map(i => `<button class="li" data-pick="${i.id}" style="width:100%;border:0;background:none;text-align:left">${thumb(i,48)}<span class="grow"><b>${esc(P.itemName(i))}</b><br><span class="note">${esc(P.colName(i.cols))} · ${esc(i.size)} · ${i.stock} left</span></span></button>`).join("")}</div>`,
    r => r.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { closeSheet(); openSell(b.dataset.pick, r0.qty||1, r0.price||null); })); }

/* ---------- stock forms (one or many rows, fields may be left empty) ---------- */
function colPicker(sel){ return `<div class="boxes" style="grid-template-columns:repeat(auto-fill,minmax(92px,1fr))">${S.cols.map(c => `<button type="button" class="box" data-c="${c.k}" aria-pressed="${(sel||[]).includes(c.k)}" style="min-height:62px;padding:6px"><span class="sw" style="background:${c.hex};width:26px;height:26px"></span>${esc(c.en)}<small>${esc(c.ne)}</small></button>`).join("")}</div>`; }
function rowForm(r, i){ const m = (f, v) => (v === "" || v == null || v === 0) ? "blink" : "";
  return `<div class="card" data-row="${i}">
  <div class="row" style="justify-content:space-between"><b>Item ${i+1} · सामान ${P.toNe(i+1)}</b>${r.hint ? `<span class="tag low">${esc(r.hint)}</span>` : ""}${i ? `<button type="button" class="btn soft sm" data-rm>Remove · हटाउनुहोस्</button>` : ""}</div>
  <div class="grid2" style="margin-top:6px">
   <label>Category · किसिम<select data-f="cat" class="${m("cat",r.cat)}"><option value="">Choose · छान्नुहोस्</option>${S.cats.map(c => `<option value="${c.k}" ${c.k===r.cat?"selected":""}>${esc(c.en)} · ${esc(c.ne)}</option>`).join("")}</select></label>
   <label>For · कसको लागि<select data-f="for">${D.FOR.map(f => `<option value="${f[0]}" ${f[0]===(r.for||"women")?"selected":""}>${f[1]} · ${f[2]}</option>`).join("")}</select></label>
   <label>Size · साइज<input data-f="size" value="${esc(r.size||"")}" class="${m("size",r.size)}" placeholder="M, L, 28, 4-5 yrs"></label>
   <label>Quantity · थान<input data-f="qty" type="number" min="1" inputmode="numeric" value="${r.qty||""}" class="${m("qty",r.qty)}"></label>
   <label>Cost each · किनेको मूल्य<input data-f="cost" type="number" min="0" inputmode="numeric" value="${r.cost||""}" class="${m("cost",r.cost)}"></label>
   <label>Selling price · बेच्ने मूल्य<input data-f="price" type="number" min="0" inputmode="numeric" value="${r.price||""}" class="${m("price",r.price)}"></label>
   <label>Name (English)<input data-f="en" value="${esc(r.en||"")}" placeholder="auto · आफैँ"></label>
   <label>नाम (Nepali)<input data-f="ne" value="${esc(r.ne||"")}" placeholder="auto · आफैँ"></label>
   <label style="grid-column:1/-1">Supplier · कहाँबाट<input data-f="sup" value="${esc(r.sup||"")}"></label>
  </div>
  <div style="margin-top:8px"><b class="note">Colour(s) · रङ — tap more than one for mixed · छिर्केमिर्केका लागि धेरै छान्नुहोस्</b><div class="${(r.cols||[]).length?"":"blink"}" data-cpw style="border-radius:12px;padding:2px">${colPicker(r.cols)}</div></div>
  <div class="row" style="margin-top:8px"><label class="btn soft sm" style="display:inline-flex;align-items:center">📷 Photo · फोटो<input type="file" accept="image/*" data-photo hidden></label><span data-pv class="note">${r.photo ? "1 photo · फोटो" : "optional · ऐच्छिक"}</span></div>
  </div>`; }
function stockForms(rows, raw, photo, credit0){ let R = rows.map((r,i) => ({...r, photo: i === 0 ? photo : null}));
  const draw = () => {
    sheet(`<h2>New stock · नयाँ सामान</h2>${raw ? `<p class="note">You said · तपाईंले भन्नुभयो: "${esc(raw)}"</p>` : ""}<div class="card" style="background:var(--tint)"><b>${R.length} items found · ${P.toNe(R.length)} वटा सामान भेटियो</b>${R[0] && R[0].sup ? `<br>Supplier · कहाँबाट: <b>${esc(R[0].sup)}</b>` : ""}<br>Paid · भुक्तानी: <b>${credit0 ? "Credit · उधारो" : "Cash · नगद"}</b></div><p class="note">Yellow blinking boxes are empty. You can save now and fill them later. · पहेँलो झिमझिम ठाउँ खाली छ। अहिले सेभ गरेर पछि भर्न मिल्छ।</p>
    <form id="sf">${R.map(rowForm).join("")}</form>
    <div class="row"><button class="btn soft" id="addRow">+ Another size or colour · अर्को साइज वा रङ</button></div>
    <label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" id="onCredit" ${credit0 ? "checked" : ""} style="width:22px;height:22px"> Bought on credit from supplier · सप्लायरसँग उधारोमा ल्याएको</label>
    <div class="card" id="sfcalc"></div>
    <button class="btn full" id="saveAll">Save all · सबै सेभ गर्नुहोस्</button>`, root => {
      const read = () => R = $$("#sf [data-row]").map((el, i) => { const g = f => el.querySelector(`[data-f="${f}"]`).value.trim();
        return {cat:g("cat"), for:g("for"), size:g("size"), qty:+g("qty")||0, cost:+g("cost")||0, price:+g("price")||0, en:g("en"), ne:g("ne"), sup:g("sup"), cols:[...el.querySelectorAll("[data-c][aria-pressed=true]")].map(b => b.dataset.c), photo:R[i] && R[i].photo}; });
      const calc = () => { read(); const inv = P.sum(R, r => r.qty*r.cost), pr = P.sum(R, r => r.qty*(r.price - r.cost)); $("#sfcalc").innerHTML = `Pieces · थान <b>${P.sum(R, r => r.qty)}</b> · Investment · लगानी <b>${rs(inv)}</b> · If all sold · सबै बिके नाफा <b class="prof">${rs(pr)}</b>`; };
      root.addEventListener("input", e => { if (e.target.matches("input,select")) e.target.classList.toggle("blink", !e.target.value.trim()); calc(); });
      root.addEventListener("click", async e => { const c = e.target.closest("[data-c]"); if (c) { c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") !== "true"); const w = c.closest("[data-cpw]"); w.classList.toggle("blink", !w.querySelector("[aria-pressed=true]")); calc(); }
        const rm = e.target.closest("[data-rm]"); if (rm) { read(); R.splice(+rm.closest("[data-row]").dataset.row, 1); draw(); } });
      root.querySelectorAll("[data-photo]").forEach(inp => inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const d = await P.shrink(f); const i = +inp.closest("[data-row]").dataset.row; read(); R[i].photo = await P.putImg(d); inp.closest("[data-row]").querySelector("[data-pv]").textContent = "1 photo · फोटो ✓"; });
      $("#addRow").onclick = () => { read(); const last = R[R.length-1] || {}; R.push({cat:last.cat, for:last.for, cols:[...(last.cols||[])], size:"", qty:0, cost:last.cost, price:last.price, sup:last.sup}); draw(); };
      $("#saveAll").onclick = () => { read(); const credit = $("#onCredit").checked; const saved = R.map(r => saveStockRow(r, credit)); closeSheet(); P.save(); clearSay();
        sheet(`<h2>✓ Saved · सेभ भयो</h2><div class="list">${saved.map(it => `<div class="li">${thumb(it,44)}<span class="grow"><b>${esc(P.itemName(it))}</b><br><span class="note">${esc(P.colName(it.cols))} · ${esc(it.size||"—")} · stock ${it.stock} · ${it.code}</span></span>${P.missing(it).length ? `<span class="tag low">fill later · पछि भर्ने</span>` : ""}</div>`).join("")}</div>
        <button class="btn soft full" id="again">+ Same item, another colour or size · उही सामान, अर्को रङ वा साइज</button>`, r2 => r2.querySelector("#again").onclick = () => { const it = saved[saved.length-1]; stockForms([{cat:it.cat, for:it.for, cols:[], size:"", qty:0, cost:it.cost, price:it.price, en:it.en, ne:it.ne, sup:it.sup}], ""); });
        if (cur[0] !== "home") render(); };
      calc(); }); };
  draw(); }
function saveStockRow(r, credit){ const c = P.cat(r.cat || ""), mixed = (r.cols||[]).length > 1;
  const en = r.en || ((r.for === "kids" ? "Kids " : "") + (mixed ? "Printed " : "") + (r.cat ? c.en : "New item"));
  const ne = r.ne || ((r.for === "kids" ? "बच्चाको " : "") + (mixed ? "छिर्केमिर्के " : "") + (r.cat ? c.ne : "नयाँ सामान"));
  let it = !r.photo && S.items.find(i => i.cat === r.cat && i.for === r.for && String(i.size) === String(r.size) && i.cost === r.cost && i.price === r.price && (i.cols||[]).join() === (r.cols||[]).join() && i.en === en);
  const qty = r.qty || 0;
  if (it) { it.stock += qty; it.bought += qty; }
  else { it = {id:P.uid("it"), code:P.nextCode(), cat:r.cat||"", for:r.for||"women", cols:r.cols||[], size:r.size||"", cost:r.cost||0, price:r.price||0, en, ne, sup:r.sup||"", photos:r.photo ? [r.photo] : [], stock:qty, bought:qty, low:null, online:true, added:Date.now()}; S.items.push(it); }
  if (qty) S.purchases.push({id:P.uid("pu"), t:Date.now(), item:it.id, qty, cost:r.cost||0, sup:r.sup||"", by:P.whoName(), credit});
  if (credit && r.sup && qty && r.cost) { let sp = S.suppliers.find(x => x.name.toLowerCase() === r.sup.toLowerCase()); if (!sp) { sp = {id:P.uid("sp"), name:r.sup, phone:"", due:0}; S.suppliers.push(sp); } sp.due += qty*r.cost; S.supplierTx.push({id:P.uid("st"), t:Date.now(), sup:sp.id, amt:qty*r.cost, kind:"buy", note:it.code}); }
  P.log("Stock added · सामान थपियो", `${it.code} ${it.en} +${qty}`); return it; }

/* ================= SELL ================= */
function openSell(id, qty=1, price=null){ const it = P.item(id); if (!it) return; if (it.stock <= 0) return toast("Sold out · सकियो");
  const exp = P.expectedPrice(it), offer = P.offerFor(it); let pay = "cash";
  sheet(`<h2>Sell · बेच्नुहोस्</h2><div class="row">${thumb(it,56)}<div><b>${esc(P.itemName(it))}</b><div class="note">${esc(P.colName(it.cols))} · ${esc(it.size)} · ${it.code} · ${it.stock} in stock</div></div></div>
  ${offer ? `<div class="tag ok" style="margin-top:8px">Offer · अफर: ${esc(offer.name)} −${offer.pct}% → ${rs(exp)}</div>` : ""}
  <div class="grid2" style="margin-top:10px"><label>How many · कति थान<input id="sq" type="number" min="1" max="${it.stock}" inputmode="numeric" value="${Math.min(qty, it.stock)}"></label>
  <label>Price each · मूल्य (set · तोकिएको ${rs(exp)})<input id="sp" type="number" min="0" inputmode="numeric" value="${price || exp}"></label></div>
  <h3>Payment · भुक्तानी</h3><div class="boxes" style="grid-template-columns:repeat(3,minmax(0,1fr))">${D.PAY.map(p => `<button type="button" class="box" data-pay="${p[0]}" aria-pressed="${p[0]==="cash"}" style="min-height:58px">${p[1]}<small>${p[2]}</small></button>`).join("")}</div>
  <div id="custw" class="grid2" style="margin-top:8px"><label>Customer name · ग्राहकको नाम<input id="cn" list="custlist"></label><label>Phone · फोन<input id="cp" inputmode="tel"></label></div>
  <datalist id="custlist">${S.customers.map(c => `<option value="${esc(c.name)}">`).join("")}</datalist>
  <div class="note" style="margin-top:4px">Sold by · बेच्ने: <b>${esc(P.whoName())}</b></div>
  <div class="card" id="scalc" style="margin-top:8px"></div>
  <button class="btn full" id="sok">Confirm sale · बिक्री पक्का गर्नुहोस्</button>`, root => {
    const calc = () => { const q = +$("#sq").value||0, p = +$("#sp").value||0; $("#scalc").innerHTML = `Total · जम्मा <b>${rs(q*p)}</b>` + (own() ? ` · Profit · नाफा <b class="${p<it.cost?"neg":"prof"}">${rs(q*(p-it.cost))}</b>` : "") + ` · Stock after · बाँकी <b>${it.stock - q}</b>`; };
    root.addEventListener("input", calc); calc();
    root.querySelectorAll("[data-pay]").forEach(b => b.onclick = () => { pay = b.dataset.pay; root.querySelectorAll("[data-pay]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
    $("#cn").onchange = () => { const c = S.customers.find(x => x.name === $("#cn").value.trim()); if (c && c.phone) $("#cp").value = c.phone; };
    $("#sok").onclick = async () => { const q = +$("#sq").value||0, p = +$("#sp").value||0, cn = $("#cn").value.trim(), cp = $("#cp").value.trim();
      if (q < 1 || q > it.stock) return toast(`Only ${it.stock} in stock · ${it.stock} मात्र छ`);
      if (pay === "credit" && !cn) return toast("Credit needs customer name · उधारोमा ग्राहकको नाम चाहिन्छ");
      let flagged = false;
      if (!exp && p > 0 && own()) { it.price = p; P.log("Price set · मूल्य तोकियो", `${it.code} ${p}`); }
      else if (!exp && p > 0) { P.alert("price", `${P.whoName()} sold ${it.code} with no set price at ${rs(p)} · मूल्य नतोकिएको सामान ${rs(p)} मा बेचियो`); }
      else if (p !== exp) { const diff = p - exp, pct = exp ? Math.abs(diff)/exp : 1, strong = pct > .5 || p < it.cost;
        P.beep(strong);
        const ok = await ask("⚠️ Price is different · मूल्य फरक छ", `Set price · तोकिएको: <b>${rs(exp)}</b><br>You entered · तपाईंले हाल्नुभयो: <b>${rs(p)}</b> (${diff > 0 ? "+" : "−"}${rs(Math.abs(diff))} ${diff > 0 ? "more · बढी" : "less · कम"})${p < it.cost && own() ? `<br><b>Below cost · किनेको भन्दा कम!</b>` : ""}${strong ? `<br><b>Big difference. Check for a typing mistake. · ठूलो फरक, टाइप गल्ती त होइन?</b>` : ""}<br><br>Is this intended? · जानीजानी हो?`, "Yes, intended · हो, जानीजानी", "No, correct it · होइन, सच्याउँछु", strong);
        if (!ok) return openSell(id, q, exp); flagged = true; }
      let cust = null; if (cn) { cust = S.customers.find(x => x.name.toLowerCase() === cn.toLowerCase() && (!cp || !x.phone || x.phone === cp)); if (!cust) { cust = {id:P.uid("cu"), name:cn, phone:cp, balance:0, visits:0, added:Date.now()}; S.customers.push(cust); } if (cp) cust.phone = cp; cust.visits = (cust.visits||0) + 1; }
      const sale = {id:P.uid("sa"), t:Date.now(), item:it.id, qty:q, price:p, cost:it.cost, setPrice:exp, pay, cust:cust ? cust.id : null, by:P.whoName(), staffId:P.staffId || "", role:P.role, flagged};
      S.sales.push(sale); it.stock -= q;
      if (pay === "credit") { cust.balance += q*p; S.credit.push({id:P.uid("cr"), t:Date.now(), cust:cust.id, amt:q*p, kind:"sale", sale:sale.id}); }
      if (flagged) P.alert("price", `${P.whoName()} sold ${it.code} ${it.en} at ${rs(p)} (set ${rs(exp)}) · ${P.whoName()} ले ${it.ne} ${rs(p)} मा बेचे (तोकिएको ${rs(exp)})`, {sale:sale.id});
      if (it.stock <= (it.low ?? S.opts.lowDefault)) P.alert("low", `${it.code} ${it.en}: ${it.stock} left · ${it.ne} ${it.stock} मात्र बाँकी`);
      P.log("Sale · बिक्री", `${it.code} ×${q} @${p} ${pay}`); bump(); closeSheet(); clearSay(); afterSale(sale, cust); }; }); }
function afterSale(sale, cust){ const it = P.item(sale.id ? sale.item : sale.item); const qrOn = ["esewa","fonepay","khalti","bank"].includes(sale.pay);
  const bill = billText(sale);
  sheet(`<h2>✓ Sale saved · बिक्री दर्ता भयो</h2><p>${esc(P.itemName(it))} ×${sale.qty} = <b>${rs(sale.qty*sale.price)}</b> · ${P.payL(sale.pay).en} · ${P.payL(sale.pay).ne}</p>
  ${qrOn ? `<button class="btn full" id="showqr">▦ Show QR to customer · ग्राहकलाई QR देखाउनुहोस्</button>` : ""}
  ${cust && cust.phone ? `<a class="btn soft full" style="display:flex;justify-content:center;align-items:center;margin-top:8px;text-decoration:none" target="_blank" rel="noopener" href="${waLink(cust.phone, bill)}">🧾 Send bill to ${esc(cust.name)} · ग्राहकलाई बिल</a>` : ""}
  <a class="btn soft full" style="display:flex;justify-content:center;align-items:center;margin-top:8px;text-decoration:none" target="_blank" rel="noopener" href="${waLink("", bill)}">📤 Send bill – choose contact · बिल पठाउनुहोस् (मान्छे छान्ने)</a>
  <button class="btn ghost full" id="cpbill" style="margin-top:8px">Copy bill · बिल कपी</button>
  ${cust && S.opts.loyaltyEvery && cust.visits % S.opts.loyaltyEvery === 0 ? `<div class="warnbox" style="margin-top:8px">🎁 ${esc(cust.name)} bought ${cust.visits} times. Give ${S.opts.loyaltyPct}% off next time. · नियमित ग्राहक, अर्को पटक छुट दिनुहोस्।</div>` : ""}`,
    r => { const q = r.querySelector("#showqr"); if (q) q.onclick = () => { closeSheet(); go("qr", sale.pay); }; r.querySelector("#cpbill").onclick = () => navigator.clipboard.writeText(bill).then(() => toast("Copied · कपी भयो")).catch(() => toast("Could not copy · कपी भएन")); });
  if (cur[0] !== "home") render(); }
function billText(s){ const it = P.item(s.item); return `${S.shop.en} · ${S.shop.ne}\n${S.shop.address}${S.shop.pan ? "\nPAN: " + S.shop.pan : ""}\nBill · बिल: ${s.id.slice(-6).toUpperCase()}\n${PF.bsLabel(s.t)}\n----------------\n${it ? it.en + " (" + P.colEn(it.cols) + ", " + it.size + ")" : "Item"}\n${s.qty} × ${rs(s.price)} = ${rs(s.qty*s.price)}\nPayment: ${P.payL(s.pay).en}\n----------------\n${S.exchange.split("\n")[0]}\nThank you · धन्यवाद 🙏`; }

/* ================= STOCK ================= */
const F = {cat:"", col:"", for:"", size:"", q:"", low:false};
function filterSheet(kind){ const base = S.items.filter(i => !F.cat || i.cat === F.cat);
  let boxes = "";
  if (kind === "cat") boxes = `<button class="box" data-v="" aria-pressed="${!F.cat}">All<small>सबै</small></button>` + S.cats.filter(c => S.items.some(i => i.cat === c.k)).map(c => `<button class="box" data-v="${c.k}" aria-pressed="${F.cat===c.k}">${esc(c.en)}<small>${esc(c.ne)} · ${S.items.filter(i => i.cat===c.k).length}</small></button>`).join("");
  if (kind === "col") boxes = `<button class="box" data-v="" aria-pressed="${!F.col}">All colours<small>सबै रङ</small></button>` + (base.some(i => (i.cols||[]).length > 1) ? `<button class="box" data-v="mixed" aria-pressed="${F.col==="mixed"}"><span class="sw" style="background:conic-gradient(#e86aa6,#f2c230,#1e63c4,#2e8b3d,#e86aa6)"></span>Mixed<small>छिर्केमिर्के</small></button>` : "") + S.cols.filter(c => base.some(i => (i.cols||[]).includes(c.k))).map(c => `<button class="box" data-v="${c.k}" aria-pressed="${F.col===c.k}"><span class="sw" style="background:${c.hex}"></span>${esc(c.en)}<small>${esc(c.ne)}</small></button>`).join("");
  if (kind === "for") boxes = `<button class="box" data-v="" aria-pressed="${!F.for}">Everyone<small>सबै</small></button>` + D.FOR.slice(0,3).map(f => `<button class="box" data-v="${f[0]}" aria-pressed="${F.for===f[0]}">${f[1]}<small>${f[2]}</small></button>`).join("");
  if (kind === "size") boxes = `<button class="box" data-v="" aria-pressed="${!F.size}">All sizes<small>सबै साइज</small></button>` + [...new Set(base.map(i => i.size).filter(Boolean))].map(s => `<button class="box" data-v="${esc(s)}" aria-pressed="${F.size===s}">${esc(s)}</button>`).join("");
  sheet(`<h2>${{cat:"Category · किसिम", col:"Colour · रङ", for:"For whom · कसको लागि", size:"Size · साइज"}[kind]}</h2><div class="boxes">${boxes}</div>`, r => r.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { F[kind] = b.dataset.v; if (kind === "cat") { F.col = ""; F.size = ""; } closeSheet(); render(); })); }
function matchItem(i){ if (F.cat && i.cat !== F.cat) return false; if (F.col === "mixed" && (i.cols||[]).length < 2) return false; if (F.col && F.col !== "mixed" && !(i.cols||[]).includes(F.col)) return false;
  if (F.for && i.for !== F.for) return false; if (F.size && i.size !== F.size) return false; if (F.low && !(i.stock <= (i.low ?? S.opts.lowDefault))) return false;
  if (F.q) { const h = [i.code, i.en, i.ne, P.cat(i.cat).en, P.cat(i.cat).ne, P.colName(i.cols), P.colEn(i.cols), P.forL(i.for).en, P.forL(i.for).ne, i.size].join(" ").toLowerCase(); return F.q.toLowerCase().split(/\s+/).every(w => h.includes(w)); } return true; }
SCREENS.stock = (mode) => { if (mode === "low") { F.low = true; } const items = S.items.filter(matchItem).sort((a,b) => b.added - a.added);
  const lbl = (k, en, ne, v) => `<button class="btn soft sm" data-f="${k}" style="justify-content:flex-start">${en} · ${ne}: <b>${v || "All · सबै"}</b></button>`;
  view().innerHTML = `<h2>Stock · सामान</h2>
  <div class="row" style="margin-bottom:8px">${own() ? `<button class="btn" data-go="add">➕ Add stock · थप्नुहोस्</button>` : ""}<button class="btn soft" id="scan">📷 Scan · स्क्यान</button>${own() ? `<button class="btn soft" data-go="purchases">Purchases · खरिद</button><button class="btn soft" data-go="count">Stock count · गन्ती</button>` : ""}</div>
  <input id="q" placeholder="Search name or code · नाम वा कोड खोज्नुहोस्" value="${esc(F.q)}">
  <div class="grid2" style="margin:8px 0">${lbl("cat","Category","किसिम",F.cat && P.cat(F.cat).en)}${lbl("col","Colour","रङ",F.col && (F.col==="mixed" ? "Mixed" : P.col(F.col).en))}${lbl("for","For","कसको",F.for && P.forL(F.for).en)}${lbl("size","Size","साइज",F.size)}</div>
  ${F.cat||F.col||F.for||F.size||F.low ? `<button class="btn ghost sm" id="clr" style="margin-bottom:8px">✕ Clear filters · फिल्टर हटाउनुहोस्</button>` : ""}
  <div class="note" style="margin-bottom:6px">${items.length} items · किसिम · ${P.sum(items, i => Math.max(0,i.stock))} pcs · थान${own() ? ` · stock value · स्टक मूल्य ${rs(P.sum(items, i => Math.max(0,i.stock)*i.cost))}` : ""}</div>
  <div id="list">${items.length ? items.slice(0,300).map(itemCard).join("") : `<div class="empty">No items · सामान छैन</div>`}</div>`;
  $("#q").oninput = e => { F.q = e.target.value; const it2 = S.items.filter(matchItem); $("#list").innerHTML = it2.slice(0,300).map(itemCard).join("") || `<div class="empty">No items · सामान छैन</div>`; P.fillImgs($("#list")); };
  $$("[data-f]").forEach(b => b.onclick = () => filterSheet(b.dataset.f));
  const c = $("#clr"); if (c) c.onclick = () => { Object.assign(F, {cat:"", col:"", for:"", size:"", low:false}); render(); };
  $("#scan").onclick = scan; };
function itemCard(it){ const miss = P.missing(it).length && own();
  return `<div class="card" style="display:flex;gap:10px">${thumb(it)}<div class="grow" style="flex:1"><b data-go="item|${it.id}" style="cursor:pointer">${esc(it.en)}</b><div class="note">${esc(it.ne)} · ${it.code}</div>
  <div style="font-size:14px">${sw(it.cols).replace('class="sw"','class="sw" style="display:inline-block;width:14px;height:14px;border-radius:50%;vertical-align:-2px;margin-right:4px;background:'+P.colBg(it.cols)+'"')}${esc(P.colName(it.cols)||"—")} · ${esc(it.size||"—")} · ${P.forL(it.for).ne}</div>
  <div class="row" style="margin-top:4px">${stockTag(it)}${miss ? `<span class="tag low blink">fill · भर्नुहोस्</span>` : ""}</div></div>
  <div style="text-align:right;flex:none">${P.offerFor(it) ? `<s class="note n">${rs(it.price)}</s><br>🎉 ` : ""}<b style="font-family:'Baloo 2';font-size:20px;color:var(--red)" class="n">${rs(P.expectedPrice(it))}</b>${own() ? `<div class="note n">cost ${rs(it.cost)}<br><span class="prof">+${rs(it.price-it.cost)}</span></div>` : ""}
  <button class="btn sm" data-sell="${it.id}" ${it.stock<=0?"disabled":""} style="margin-top:6px">Sell · बेच्नुहोस्</button><br><button class="btn soft sm" data-go="item|${it.id}" style="margin-top:4px">Open · खोल्नुहोस्</button></div></div>`; }
document.addEventListener("click", e => { const s = e.target.closest("[data-sell]"); if (s && !s.disabled) openSell(s.dataset.sell); });
async function scan(){ if (!("BarcodeDetector" in window)) { const code = prompt ? null : null; return sheet(`<h2>Find by code · कोडले खोज्नुहोस्</h2><p class="note">Camera scanning is not available on this phone. Type the code from the label. · यो मोबाइलमा स्क्यान चल्दैन, लेबलको कोड लेख्नुहोस्।</p><input id="cd" placeholder="PF-0001"><button class="btn full" id="cdgo" style="margin-top:8px">Find · खोज्नुहोस्</button>`, r => r.querySelector("#cdgo").onclick = () => findCode(r.querySelector("#cd").value)); }
  sheet(`<h2>Scan label · लेबल स्क्यान</h2><video id="vid" playsinline style="width:100%;border-radius:12px;background:#000"></video><p class="note">Point the camera at the barcode or QR on the label. · लेबलको कोडतिर क्यामेरा फर्काउनुहोस्।</p><p class="note">What is this? Every item has a code like PF-0001. When the code is on the tag, scanning it opens that item to sell, without searching. · हरेक सामानको PF-0001 जस्तो कोड हुन्छ। ट्यागमा कोड भए स्क्यान गर्दा सिधै त्यही सामान बेच्न खुल्छ।</p><input id="cd" placeholder="or type code · वा कोड लेख्नुहोस्"><button class="btn full" id="cdgo" style="margin-top:8px">Find · खोज्नुहोस्</button>`, async r => {
    r.querySelector("#cdgo").onclick = () => findCode(r.querySelector("#cd").value);
    try { const st = await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}}); const v = r.querySelector("#vid"); v.srcObject = st; await v.play(); const det = new BarcodeDetector();
      const loop = async () => { if ($("#sheet").hidden) { st.getTracks().forEach(t => t.stop()); return; } try { const codes = await det.detect(v); if (codes[0]) { st.getTracks().forEach(t => t.stop()); return findCode(codes[0].rawValue); } } catch(e) {} requestAnimationFrame(loop); }; loop();
    } catch(e) { r.querySelector(".note").textContent = "Camera not allowed. Type the code. · क्यामेरा चलेन, कोड लेख्नुहोस्।"; } }); }
function findCode(code){ code = String(code||"").trim().toUpperCase(); const it = S.items.find(i => i.code.toUpperCase() === code); closeSheet(); if (!it) return toast("Code not found · कोड भेटिएन"); openSell(it.id); }

/* ---------- item detail ---------- */
SCREENS.item = (id) => { const it = P.item(id); if (!it) return back(); const miss = P.missing(it);
  const sales = S.sales.filter(s => s.item === id), pur = S.purchases.filter(p => p.item === id);
  view().innerHTML = `${backBtn()}<h2>${esc(it.en)}</h2><div class="note">${esc(it.ne)} · ${it.code}</div>
  <div class="row" style="margin:10px 0">${(it.photos||[]).map(ph => `<img data-img="${ph}" alt="" style="width:96px;height:118px;object-fit:cover;border-radius:12px">`).join("") || thumb(it,96)}
  ${own() ? `<label class="btn soft sm" style="display:inline-flex;align-items:center">📷 Add photo · फोटो थप्नुहोस्<input type="file" accept="image/*" id="ph" hidden multiple></label>` : ""}</div>
  <div class="card" style="text-align:center;margin:8px 0"><div class="note">Item code · सामानको कोड (write it on the tag · ट्यागमा लेख्नुहोस्)</div><b style="font-size:30px;letter-spacing:.08em">${it.code}</b></div>
  <div class="row">${stockTag(it)}<span class="tag">${P.forL(it.for).en} · ${P.forL(it.for).ne}</span>${it.online ? `<span class="tag ok">Online · अनलाइन</span>` : ""}</div>
  <div class="card" style="margin-top:10px"><div class="grid2">
   <div><div class="note">Price · बेच्ने मूल्य</div><b class="n" style="font-size:20px">${rs(it.price)}</b></div>
   ${own() ? `<div><div class="note">Cost · किनेको</div><b class="n">${rs(it.cost)}</b> <span class="prof">+${rs(it.price-it.cost)}</span></div>
   <div><div class="note">Bought total · जम्मा ल्याएको</div><b>${it.bought}</b></div><div><div class="note">Sold · बिकेको</div><b>${P.sum(sales, s => s.qty)}</b></div>` : ""}
  </div></div>
  <div class="row"><button class="btn" data-sell="${it.id}" ${it.stock<=0?"disabled":""}>Sell · बेच्नुहोस्</button>
  ${own() ? `<button class="btn soft" id="more">+ More stock · थप स्टक</button><button class="btn soft" id="dup">Same item, other colour/size · अर्को रङ/साइज</button><button class="btn soft" id="adj">Lost/damaged · हराएको/बिग्रिएको</button>` : ""}</div>
  ${own() ? `<h3>Edit · सच्याउनुहोस्</h3><form id="ef" class="card"><div class="grid2">
   <label>Name (English)<input data-f="en" value="${esc(it.en)}"></label><label>नाम (Nepali)<input data-f="ne" value="${esc(it.ne)}"></label>
   <label>Category · किसिम<select data-f="cat" class="${it.cat?"":"blink"}"><option value="">Choose · छान्नुहोस्</option>${S.cats.map(c => `<option value="${c.k}" ${c.k===it.cat?"selected":""}>${esc(c.en)} · ${esc(c.ne)}</option>`).join("")}</select></label>
   <label>For · कसको लागि<select data-f="for">${D.FOR.map(f => `<option value="${f[0]}" ${f[0]===it.for?"selected":""}>${f[1]} · ${f[2]}</option>`).join("")}</select></label>
   <label>Size · साइज<input data-f="size" value="${esc(it.size)}" class="${miss.includes("size")?"blink":""}"></label>
   <label>Stock now · अहिलेको स्टक<input data-f="stock" type="number" value="${it.stock}"></label>
   <label>Cost · किनेको मूल्य<input data-f="cost" type="number" value="${it.cost||""}" class="${miss.includes("cost")?"blink":""}"></label>
   <label>Selling price · बेच्ने मूल्य<input data-f="price" type="number" value="${it.price||""}" class="${miss.includes("price")?"blink":""}"></label>
   <label>Low stock alert at · कति बाँकी हुँदा सूचना<input data-f="low" type="number" value="${it.low ?? ""}" placeholder="${S.opts.lowDefault}"></label>
   <label>Supplier · सप्लायर<input data-f="sup" value="${esc(it.sup||"")}"></label>
   <label style="grid-column:1/-1;display:flex;gap:8px;align-items:center"><input type="checkbox" data-f="online" ${it.online?"checked":""} style="width:22px;height:22px"> Show in online shop · अनलाइन पसलमा देखाउने</label>
  </div><div style="margin-top:8px"><b class="note">Colour(s) · रङ</b><div class="${(it.cols||[]).length?"":"blink"}">${colPicker(it.cols)}</div></div>
  <div class="row" style="margin-top:10px"><button class="btn" type="submit">Save changes · सेभ गर्नुहोस्</button><button class="btn ghost" type="button" id="del">Delete item · मेटाउनुहोस्</button></div></form>` : ""}
  <h3>History · इतिहास</h3><div class="card list">${[...pur.map(p => ({t:p.t, h:`➕ Bought · ल्याएको ${p.qty}${own()?" @ "+rs(p.cost):""} · ${esc(p.by)}`})), ...sales.map(s => ({t:s.t, h:`🛍️ Sold · बेचेको ${s.qty} @ ${rs(s.price)} · ${esc(s.by)} · ${P.payL(s.pay).en}${s.flagged?" ⚠️":""}`}))].sort((a,b) => b.t-a.t).map(x => `<div class="li"><span class="grow">${x.h}<br><span class="note">${PF.bsLabel(x.t)}</span></span></div>`).join("") || `<div class="empty">No history · इतिहास छैन</div>`}</div>`;
  if (!own()) return;
  $("#ph").onchange = async e => { for (const f of [...e.target.files].slice(0,4)) { const d = await P.shrink(f); it.photos = (it.photos||[]).concat(await P.putImg(d)).slice(-4); } P.save(); render(); };
  $("#ef").addEventListener("click", e => { const c = e.target.closest("[data-c]"); if (c) c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") !== "true"); });
  $("#ef").onsubmit = e => { e.preventDefault(); const g = f => $(`#ef [data-f="${f}"]`); const old = {price:it.price, cost:it.cost, stock:it.stock};
    Object.assign(it, {en:g("en").value.trim()||it.en, ne:g("ne").value.trim()||it.ne, cat:g("cat").value, for:g("for").value, size:g("size").value.trim(), cost:+g("cost").value||0, price:+g("price").value||0, stock:+g("stock").value||0, low:g("low").value === "" ? null : +g("low").value, sup:g("sup").value.trim(), online:g("online").checked, cols:$$("#ef [data-c][aria-pressed=true]").map(b => b.dataset.c)});
    if (old.stock !== it.stock) S.adjust.push({id:P.uid("ad"), t:Date.now(), item:it.id, diff:it.stock - old.stock, reason:"edit", by:P.whoName()});
    P.log("Item edited · सामान सच्याइयो", `${it.code} price ${old.price}→${it.price}, cost ${old.cost}→${it.cost}, stock ${old.stock}→${it.stock}`); P.save(); toast("Saved · सेभ भयो"); render(); };
  $("#del").onclick = async () => { if (await ask("Delete item? · सामान मेटाउने?", `${esc(P.itemName(it))}. Sales history stays. · बिक्रीको इतिहास रहन्छ।`)) { S.items = S.items.filter(x => x !== it); P.log("Item deleted · सामान मेटियो", it.code + " " + it.en); P.save(); back(); } };
  $("#more").onclick = () => stockForms([{cat:it.cat, for:it.for, cols:it.cols, size:it.size, qty:0, cost:it.cost, price:it.price, en:it.en, ne:it.ne, sup:it.sup}], "");
  $("#dup").onclick = () => stockForms([{cat:it.cat, for:it.for, cols:[], size:"", qty:0, cost:it.cost, price:it.price, en:it.en, ne:it.ne, sup:it.sup}], "");
  $("#adj").onclick = () => sheet(`<h2>Lost or damaged · हराएको वा बिग्रिएको</h2><div class="grid2"><label>How many · कति<input id="aq" type="number" min="1" value="1"></label><label>Reason · कारण<select id="ar"><option>Damaged · बिग्रिएको</option><option>Lost · हराएको</option><option>Given free · सित्तैमा दिएको</option><option>Other · अन्य</option></select></label></div><button class="btn full" id="aok" style="margin-top:10px">Save · सेभ</button>`, r => r.querySelector("#aok").onclick = () => { const q = +r.querySelector("#aq").value||0; if (q < 1) return; it.stock -= q; S.adjust.push({id:P.uid("ad"), t:Date.now(), item:it.id, diff:-q, reason:r.querySelector("#ar").value, by:P.whoName()}); P.alert("stock", `${it.code} ${it.en}: −${q} ${r.querySelector("#ar").value}`); P.log("Stock adjusted · स्टक मिलान", `${it.code} −${q}`); P.save(); closeSheet(); render(); }); };

/* ---------- add stock by photos ---------- */
SCREENS.add = () => { let Q = [];
  view().innerHTML = `${backBtn()}<h2>Add stock · नयाँ सामान थप्नुहोस्</h2>
  <div class="card"><b>1. By speaking · बोलेर</b><p class="note">On Home, tap the mic and say: "नयाँ रातो भेस्ट लार्ज १० वटा २००० मा, मिडियम ५ वटा १५०० मा ल्याएँ, २८०० मा बेच्ने". Every size becomes its own line. · हरेक साइज छुट्टै लाइन बन्छ।</p><button class="btn soft" data-go="home">Go to mic · माइकमा जानुहोस्</button></div>
  <div class="card"><b>2. By photos · फोटोबाट</b><p class="note">Choose many photos at once, then speak or type for each photo. · धेरै फोटो एकैचोटि छानेर हरेकमा बोल्नुहोस्।</p>
   <label class="btn" style="display:inline-flex;align-items:center">📷 Choose photos · फोटो छान्नुहोस्<input type="file" accept="image/*" multiple id="photos" hidden></label>
   <div class="row" id="queue" style="margin-top:10px"></div><div id="draft"></div></div>
  <div class="card"><b>3. By typing · लेखेर</b><p class="note">Fill a form by hand. · हातले फारम भर्नुहोस्।</p><button class="btn soft" id="manual">Open form · फारम खोल्नुहोस्</button></div>
  <div class="card"><b>Categories · किसिम</b><p class="note">Missing a category? Add it here, by typing or speaking. · किसिम छैन? यहीँ थप्नुहोस्।</p><button class="btn soft" id="newcat">+ New category · नयाँ किसिम</button></div>`;
  $("#manual").onclick = () => stockForms([{qty:0}], "");
  $("#newcat").onclick = () => catEditor();
  const drawQ = () => { $("#queue").innerHTML = Q.map((x,i) => `<button data-q="${i}" style="border:2px solid ${x.done?"#1d7a3a":"var(--line)"};border-radius:10px;padding:0;background:none;position:relative"><img data-img="${x.img}" style="width:62px;height:76px;object-fit:cover;border-radius:8px;display:block">${x.done?'<span style="position:absolute;top:2px;right:2px;background:#1d7a3a;color:#fff;border-radius:50%;width:20px;height:20px;font-size:12px">✓</span>':""}</button>`).join(""); P.fillImgs($("#queue"));
    $$("#queue [data-q]").forEach(b => b.onclick = () => draft(+b.dataset.q)); const n = Q.findIndex(x => !x.done); draft(n); };
  const draft = (i) => { if (i < 0) { $("#draft").innerHTML = Q.length ? `<p class="prof">✓ All photos saved · सबै फोटो सेभ भयो</p>` : ""; return; }
    $("#draft").innerHTML = `<div class="card" style="margin-top:10px"><b>Photo ${i+1} of ${Q.length}</b><div class="row" style="margin:6px 0"><button class="btn sm" id="pmic">🎤 Speak · बोल्नुहोस्</button><span class="note" id="pmsg"></span></div><input id="ptext" placeholder="रातो भेस्ट L ५ वटा १४०० मा ल्याएको २२०० मा बेच्ने"><button class="btn full" id="pgo" style="margin-top:8px">Next · अगाडि</button></div>`;
    const run = () => { const t = $("#ptext").value; const p = P.parse("नयाँ " + t); stockForms(p.rows.map(r => ({...r, sup:p.sup})), t, Q[i].img, p.credit); Q[i].done = true; const keep = Q; setTimeout(() => { if (cur[0] === "add") drawQ(); }, 0); };
    $("#pgo").onclick = run; $("#pmic").onclick = () => listen(t => { $("#ptext").value = t; run(); }, null, $("#pmsg")); };
  $("#photos").onchange = async e => { for (const f of [...e.target.files]) { const d = await P.shrink(f); if (d) Q.push({img: await P.putImg(d), done:false}); } drawQ(); };
};
function catEditor(cat){ const c = cat || {k:"", en:"", ne:"", words:""};
  sheet(`<h2>${cat ? "Edit category · किसिम सच्याउनुहोस्" : "New category · नयाँ किसिम"}</h2><div class="row" style="margin-bottom:6px"><button class="btn soft sm" id="cmic">🎤 Speak name · नाम बोल्नुहोस्</button><span class="note" id="cmsg"></span></div>
  <label>Name in English<input id="cen" value="${esc(c.en)}" placeholder="Teacher's dress"></label><label>नाम नेपालीमा<input id="cne" value="${esc(c.ne)}" placeholder="टिचरको ड्रेस"></label>
  <label>Other words people say · अरू शब्द (optional)<input id="cw" value="${esc(c.words)}" placeholder="teacher टिचर शिक्षक"></label>
  <div class="row" style="margin-top:10px"><button class="btn" id="csave">Save · सेभ</button>${cat ? `<button class="btn ghost" id="cdel">Delete · मेटाउनुहोस्</button>` : ""}</div>`, r => {
    r.querySelector("#cmic").onclick = () => listen(t => { r.querySelector("#cne").value = t; if (!r.querySelector("#cen").value) r.querySelector("#cen").value = t; }, null, r.querySelector("#cmsg"));
    r.querySelector("#csave").onclick = () => { const en = r.querySelector("#cen").value.trim(), ne = r.querySelector("#cne").value.trim() || en; if (!en && !ne) return;
      if (cat) Object.assign(cat, {en:en||ne, ne, words:r.querySelector("#cw").value.trim()}); else S.cats.push({k:"c"+Date.now().toString(36), en:en||ne, ne, words:(r.querySelector("#cw").value + " " + ne + " " + en).trim()});
      P.log(cat ? "Category edited · किसिम सच्याइयो" : "Category added · किसिम थपियो", en || ne); P.save(); closeSheet(); toast("Saved · सेभ भयो"); if (cur[0] === "setcats") render(); };
    const d = r.querySelector("#cdel"); if (d) d.onclick = async () => { const used = S.items.some(i => i.cat === cat.k); if (used) return toast("Items use this category; move them first · यो किसिममा सामान छ"); S.cats = S.cats.filter(x => x !== cat); P.save(); closeSheet(); render(); }; }); }

/* ---------- year → month → list browser (sales and purchases) ---------- */
function browser(title, rows, y, m, rowHtml, totalHtml, goName){
  const years = [...new Set(rows.map(r => P.toBS(r.t).y))].sort((a,b) => b-a); const nowY = P.toBS(Date.now()).y;
  if (!y) y = years.length > 1 ? "" : (years[0] || nowY);
  if (!y) return `<h2>${title}</h2><div class="boxes">${years.map(yy => { const rr = rows.filter(r => P.toBS(r.t).y === yy); return `<button class="box" data-go="${goName}|${yy}"><b style="font-size:22px">${P.toNe(yy)}</b><small>${yy} · ${rr.length} entries</small>${totalHtml(rr)}</button>`; }).join("")}</div>`;
  y = +y; const inY = rows.filter(r => P.toBS(r.t).y === y);
  if (m === undefined || m === "") return `<h2>${title} · ${P.toNe(y)}</h2>${years.length > 1 ? `<button class="back" data-go="${goName}">← All years · सबै वर्ष</button>` : ""}<div class="boxes">${D.BS_MONTHS.map((mo,i) => { const rr = inY.filter(r => P.toBS(r.t).m === i); return `<button class="box" data-go="${goName}|${y}|${i}" ${rr.length?"":'style="opacity:.55"'}>${mo[1]}<small>${mo[0]} · ${rr.length}</small>${rr.length ? totalHtml(rr) : ""}</button>`; }).join("")}</div>`;
  m = +m; const inM = inY.filter(r => P.toBS(r.t).m === m).sort((a,b) => b.t-a.t); const days = [...new Set(inM.map(r => P.toBS(r.t).d))];
  return `<h2>${title} · ${D.BS_MONTHS[m][1]} ${P.toNe(y)}</h2><button class="back" data-go="${goName}|${y}">← ${P.toNe(y)} months · महिनाहरू</button>
  <div class="card"><b>Month total · महिनाको जम्मा</b> ${totalHtml(inM)}</div>
  ${days.map(d => { const dr = inM.filter(r => P.toBS(r.t).d === d); return `<h3>${PF.bsLabel(dr[0].t,false)}</h3><div class="card list">${dr.map(rowHtml).join("")}</div>`; }).join("") || `<div class="empty">Nothing this month · यो महिना केही छैन</div>`}`; }
SCREENS.purchases = (y, m) => { view().innerHTML = backBtn() + browser("Purchases · खरिद", S.purchases, y, m,
  p => { const it = P.item(p.item); return `<div class="li">${it ? thumb(it,40) : ""}<span class="grow"><b>${esc(P.itemName(it))}</b><br><span class="note">${new Date(p.t).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})} · ${p.qty} pcs @ ${rs(p.cost)} · ${esc(p.sup||"—")} · ${esc(p.by)}${p.credit?" · credit · उधारो":""}</span></span><b class="n">${rs(p.qty*p.cost)}</b></div>`; },
  rr => `<small>${P.sum(rr, p => p.qty)} pcs · ${rs(P.sum(rr, p => p.qty*p.cost))}</small>`, "purchases"); };

/* ---------- stock count ---------- */
SCREENS.count = () => { view().innerHTML = `${backBtn()}<h2>Stock count · स्टक गन्ती</h2><p class="note">Count what is on the shelf and type it. Differences are saved as lost or found. · र्‍याकमा गनेर लेख्नुहोस्। फरक "हराएको/भेटिएको" भनेर बस्छ।</p>
  <div class="card list">${S.items.map(i => `<div class="li">${thumb(i,40)}<span class="grow"><b>${esc(i.en)}</b><br><span class="note">${i.code} · ${esc(P.colName(i.cols))} · ${esc(i.size)} · app ${i.stock}</span></span><input type="number" data-cnt="${i.id}" style="width:84px" placeholder="${i.stock}"></div>`).join("") || `<div class="empty">No items · सामान छैन</div>`}</div>
  <button class="btn full" id="csave">Save count · गन्ती सेभ</button>`;
  $("#csave").onclick = () => { let n = 0; $$("[data-cnt]").forEach(inp => { if (inp.value === "") return; const it = P.item(inp.dataset.cnt), v = +inp.value; if (v !== it.stock) { S.adjust.push({id:P.uid("ad"), t:Date.now(), item:it.id, diff:v - it.stock, reason:"count · गन्ती", by:P.whoName()}); if (v < it.stock) P.alert("stock", `Count: ${it.code} ${it.en} short by ${it.stock - v} · गन्तीमा ${it.stock - v} कम`); it.stock = v; n++; } }); P.log("Stock count · स्टक गन्ती", n + " changed"); P.save(); toast(`${n} items updated · मिलाइयो`); back(); }; };
SCREENS.incomplete = () => { const items = S.items.filter(i => P.missing(i).length); view().innerHTML = `${backBtn()}<h2>Fill empty fields · भर्न बाँकी</h2><p class="note">Tap an item to fill the blinking boxes. · झिमझिम गर्ने ठाउँ भर्नुहोस्।</p>${items.map(itemCard).join("") || `<div class="empty">All complete ✓ · सबै भरिएको</div>`}`; };

/* ================= SALES ================= */
SCREENS.sales = (y, m) => { let rows = S.sales; if (!own()) { const me = P.whoName(); rows = rows.filter(s => s.by === me || s.role === "staff"); }
  const tiles = `<div class="boxes" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr));margin-bottom:12px"><button class="box" data-go="stock">🛍️ Sell<small>बेच्नुहोस्</small></button><button class="box" data-go="orders">📦 Online orders<small>अनलाइन अर्डर · ${S.orders.filter(o => !["paid","cancelled"].includes(o.status)).length}</small></button><button class="box" data-go="returns">↩️ Returns<small>फिर्ता / साटफेर</small></button><button class="box" data-go="qr">▦ QR codes<small>QR देखाउनुहोस्</small></button></div>`;
  view().innerHTML = (y === undefined ? tiles : backBtn()) + browser("Sales · बिक्री", rows, y, m, saleRow,
    rr => `<small>${P.sum(rr, s => s.qty)} pcs · ${rs(P.sum(rr, s => s.qty*s.price))}${own() ? ` · <span class="prof">+${rs(P.sum(rr, s => s.qty*(s.price-s.cost)))}</span>` : ""}</small>`, "sales");
  $$("[data-ret]").forEach(b => b.onclick = () => returnSale(b.dataset.ret)); };
function saleRow(s){ const it = P.item(s.item), c = s.cust && S.customers.find(x => x.id === s.cust), ret = P.retFor(s.id);
  return `<div class="li">${it ? thumb(it,40) : ""}<span class="grow"><b>${esc(P.itemName(it))}</b>${s.flagged ? ` <span class="tag low">⚠️ price · मूल्य</span>` : ""}${ret ? ` <span class="tag">↩️ ${ret} returned</span>` : ""}<br><span class="note">${new Date(s.t).toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"})} · ${s.qty} × ${rs(s.price)} · ${P.payL(s.pay).en} · ${esc(s.by)}${c ? " · " + esc(c.name) : ""}</span></span>
  <span style="text-align:right"><b class="n">${rs(s.qty*s.price)}</b>${own() ? `<br><span class="prof n">+${rs(s.qty*(s.price-s.cost))}</span>` : ""}<br><button class="btn soft sm" data-ret="${s.id}" style="min-height:32px;padding:2px 8px">↩️</button></span></div>`; }
SCREENS.returns = () => { const rr = [...S.returns].sort((a,b) => b.t-a.t);
  view().innerHTML = `${backBtn()}<h2>Returns & exchange · फिर्ता र साटफेर</h2><p class="note">To return an item, open Sales, find the sale and tap ↩️. · फिर्ता गर्न बिक्रीमा गएर ↩️ थिच्नुहोस्।</p><div class="card" style="white-space:pre-line"><b>Rule · नियम</b>\n${esc(S.exchange)}</div>
  <div class="card list">${rr.map(r => { const it = P.item(r.item); return `<div class="li"><span class="grow"><b>${esc(P.itemName(it))}</b> ×${r.qty}<br><span class="note">${PF.bsLabel(r.t)} · ${r.mode === "exchange" ? "Exchange · साटफेर" : "Refund · पैसा फिर्ता " + rs(r.refund)} · ${esc(r.reason||"")} · ${esc(r.by)}</span></span></div>`; }).join("") || `<div class="empty">No returns · फिर्ता छैन</div>`}</div>`; };
function returnSale(id){ const s = S.sales.find(x => x.id === id); if (!s) return; const it = P.item(s.item), left = s.qty - P.retFor(id);
  if (left <= 0) return toast("Already returned · पहिल्यै फिर्ता भइसक्यो");
  sheet(`<h2>Return · फिर्ता</h2><p>${esc(P.itemName(it))} · sold ${s.qty} @ ${rs(s.price)} · ${PF.bsLabel(s.t)}</p><div class="grid2"><label>How many back · कति फिर्ता<input id="rq" type="number" min="1" max="${left}" value="${left}"></label><label>Reason · कारण<input id="rr" placeholder="size · साइज मिलेन"></label></div>
  <div class="boxes" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:8px"><button class="box" data-m="exchange" aria-pressed="true">Exchange<small>साटफेर (stock back · स्टक फर्कन्छ)</small></button><button class="box" data-m="refund" aria-pressed="false">Refund money<small>पैसा फिर्ता</small></button></div>
  <button class="btn full" id="rok" style="margin-top:10px">Save return · फिर्ता सेभ</button>`, r => { let mode = "exchange";
    r.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { mode = b.dataset.m; r.querySelectorAll("[data-m]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
    r.querySelector("#rok").onclick = () => { const q = Math.min(left, +r.querySelector("#rq").value||0); if (q < 1) return;
      const ret = {id:P.uid("re"), t:Date.now(), sale:id, item:s.item, qty:q, mode, refund: mode === "refund" ? q*s.price : 0, reason:r.querySelector("#rr").value.trim(), by:P.whoName()};
      S.returns.push(ret); if (it) it.stock += q;
      if (s.pay === "credit" && s.cust) { const c = S.customers.find(x => x.id === s.cust); if (c) { c.balance = Math.max(0, c.balance - q*s.price); S.credit.push({id:P.uid("cr"), t:Date.now(), cust:c.id, amt:-q*s.price, kind:"return"}); } }
      P.alert("return", `${P.whoName()}: return ${q} × ${it ? it.code + " " + it.en : ""} (${mode})`); P.log("Return · फिर्ता", `${it ? it.code : ""} ×${q} ${mode}`); bump(); closeSheet(); toast("Saved · सेभ भयो"); if (mode === "exchange") toast("Now sell the new item · अब नयाँ सामान बेच्नुहोस्"); render(); }; }); }

/* ---------- QR codes ---------- */
SCREENS.qr = (pref) => { const list = S.qrs;
  view().innerHTML = `${backBtn()}<h2>Pay by QR · QR बाट तिर्नुहोस्</h2>${list.length ? `<p class="note">Tap the one the customer wants. · ग्राहकले रोजेको थिच्नुहोस्।</p><div class="boxes">${list.map((q,i) => `<button class="box" data-qr="${i}" ${pref && q.name.toLowerCase().includes(pref) ? 'aria-pressed="true"' : ""}><img data-img="${q.img}" alt="" style="width:100%;aspect-ratio:1;object-fit:contain;background:#fff;border-radius:8px"><span>${esc(q.name)}</span></button>`).join("")}</div>`
    : `<div class="empty">No QR codes yet · QR छैन<br>${own() ? `<button class="btn" data-go="setqr" style="margin-top:8px">Add QR photos · QR फोटो हाल्नुहोस्</button>` : "Ask the owner to add them · मालिकलाई हाल्न भन्नुहोस्"}</div>`}`;
  $$("[data-qr]").forEach(b => b.onclick = () => showQR(list[+b.dataset.qr])); };

/* ---------- online orders ---------- */
const OST = [["new","New","नयाँ"],["confirmed","Phone confirmed","फोनमा पक्का"],["packed","Packed","प्याक भयो"],["sent","Sent","पठाइयो"],["paid","Paid","पैसा आयो"],["cancelled","Cancelled","रद्द"]];
SCREENS.orders = (st="open") => { const list = S.orders.filter(o => st === "open" ? !["paid","cancelled"].includes(o.status) : o.status === st).sort((a,b) => b.t-a.t);
  view().innerHTML = `${backBtn()}<h2>Online orders · अनलाइन अर्डर</h2>
  <p class="note">Orders from Instagram, TikTok, Facebook, WhatsApp or phone. Call COD customers to confirm before sending. · COD ग्राहकलाई पठाउनुअघि फोन गरेर पक्का गर्नुहोस्।</p>
  <button class="btn" id="newo">+ New order · नयाँ अर्डर</button>
  <div class="row" style="margin:10px 0">${[["open","Open","चालु"],...OST.slice(4)].map(s => `<button class="btn ${st===s[0]?"":"soft"} sm" data-go="orders|${s[0]}">${s[1]} · ${s[2]}</button>`).join("")}</div>
  ${list.map(o => { const items = o.lines.map(l => `${esc(P.itemName(P.item(l.item)))} ×${l.qty}`).join(", "), total = P.sum(o.lines, l => l.qty*l.price) + (o.fee||0), stI = OST.findIndex(s => s[0] === o.status);
    return `<div class="card"><div class="row" style="justify-content:space-between"><b>${esc(o.name)}</b><span class="tag">${OST[stI][1]} · ${OST[stI][2]}</span></div><div class="note">${esc(o.phone)} · ${esc(o.addr)} · ${PF.bsLabel(o.t)}</div><div>${items}</div><div>Total · जम्मा <b>${rs(total)}</b> (delivery ${rs(o.fee||0)}) · ${o.pay === "cod" ? "COD · घरमै नगद" : "QR / online"}</div>
    <div class="row" style="margin-top:6px"><a class="btn soft sm" href="tel:${esc(o.phone)}">📞 Call</a><a class="btn soft sm" target="_blank" rel="noopener" href="${waLink(o.phone, `${S.shop.en}: your order (${items}) total ${rs(total)}. Status: ${OST[stI][1]}. धन्यवाद 🙏`)}">WhatsApp</a>
    ${stI < 4 ? `<button class="btn sm" data-adv="${o.id}">→ ${OST[stI+1][1]} · ${OST[stI+1][2]}</button>` : ""}${stI < 4 ? `<button class="btn ghost sm" data-can="${o.id}">Cancel · रद्द</button>` : ""}</div></div>`; }).join("") || `<div class="empty">No orders here · अर्डर छैन</div>`}`;
  $("#newo").onclick = newOrder;
  $$("[data-adv]").forEach(b => b.onclick = () => { const o = S.orders.find(x => x.id === b.dataset.adv), i = OST.findIndex(s => s[0] === o.status); o.status = OST[i+1][0];
    if (o.status === "sent") { for (const l of o.lines) { const it = P.item(l.item); if (!it) continue; const q = Math.min(l.qty, Math.max(0,it.stock)); it.stock -= l.qty; S.sales.push({id:P.uid("sa"), t:Date.now(), item:it.id, qty:l.qty, price:l.price, cost:it.cost, setPrice:it.price, pay:o.pay === "cod" ? "cash" : "esewa", cust:null, by:P.whoName(), role:P.role, flagged:false, order:o.id}); } }
    P.log("Order · अर्डर", `${o.name} → ${o.status}`); P.save(); render(); });
  $$("[data-can]").forEach(b => b.onclick = async () => { if (await ask("Cancel order? · अर्डर रद्द?", "")) { const o = S.orders.find(x => x.id === b.dataset.can); o.status = "cancelled"; P.save(); render(); } }); };
function newOrder(){ let lines = [];
  const draw = () => sheet(`<h2>New order · नयाँ अर्डर</h2><div class="grid2"><label>Customer · ग्राहक<input id="on"></label><label>Phone · फोन<input id="op" inputmode="tel"></label><label style="grid-column:1/-1">Address · ठेगाना<input id="oa"></label>
  <label>Delivery area · डेलिभरी<select id="od">${S.delivery.map((d,i) => `<option value="${i}">${esc(d.area)} · ${rs(d.fee)}</option>`).join("")}</select></label><label>Payment · भुक्तानी<select id="opay"><option value="cod">COD · घरमै नगद</option><option value="qr">QR / online</option></select></label></div>
  <h3>Items · सामान</h3><input id="os" placeholder="Search item or code · सामान खोज्नुहोस्"><div id="ores" class="list"></div><div id="olines" class="card"></div>
  <button class="btn full" id="osave">Save order · अर्डर सेभ</button>`, r => {
    const drawLines = () => { r.querySelector("#olines").innerHTML = lines.map((l,i) => { const it = P.item(l.item); return `<div class="li"><span class="grow">${esc(P.itemName(it))} · ${esc(it.size)}</span><input type="number" min="1" value="${l.qty}" data-lq="${i}" style="width:70px"><b class="n">${rs(l.price)}</b></div>`; }).join("") || `<span class="note">No items yet · सामान छैन</span>`;
      r.querySelectorAll("[data-lq]").forEach(inp => inp.oninput = () => lines[+inp.dataset.lq].qty = +inp.value||1); };
    r.querySelector("#os").oninput = e => { const q = e.target.value.toLowerCase(); const res = q ? S.items.filter(i => i.stock > 0 && (i.code+" "+i.en+" "+i.ne).toLowerCase().includes(q)).slice(0,6) : [];
      r.querySelector("#ores").innerHTML = res.map(i => `<button class="li" data-add="${i.id}" style="width:100%;border:0;background:none;text-align:left">${thumb(i,36)}<span class="grow">${esc(P.itemName(i))} · ${esc(i.size)} · ${i.stock} left</span><b>${rs(i.price)}</b></button>`).join("");
      r.querySelectorAll("[data-add]").forEach(b => b.onclick = () => { const it = P.item(b.dataset.add); lines.push({item:it.id, qty:1, price:P.expectedPrice(it)}); r.querySelector("#os").value = ""; r.querySelector("#ores").innerHTML = ""; drawLines(); }); };
    drawLines();
    r.querySelector("#osave").onclick = () => { const name = r.querySelector("#on").value.trim(); if (!name || !lines.length) return toast("Add name and items · नाम र सामान हाल्नुहोस्");
      const d = S.delivery[+r.querySelector("#od").value] || {fee:0, area:""};
      S.orders.push({id:P.uid("or"), t:Date.now(), name, phone:r.querySelector("#op").value.trim(), addr:r.querySelector("#oa").value.trim(), area:d.area, fee:+d.fee||0, pay:r.querySelector("#opay").value, lines, status:"new", by:P.whoName()});
      P.alert("order", `New order · नयाँ अर्डर: ${name}`); P.log("Order added · अर्डर", name); P.save(); closeSheet(); render(); }; });
  draw(); }

/* ================= ACCOUNTS (owner) ================= */
SCREENS.accounts = () => { const owed = P.sum(S.customers, c => c.balance), supDue = P.sum(S.suppliers, s => s.due);
  view().innerHTML = `<h2>Accounts · हिसाब</h2><div class="boxes">
  <button class="box" data-go="analysis">📊 Analysis<small>विश्लेषण र नाफा</small></button>
  <button class="box" data-go="credit">💰 Credit (Udharo)<small>उधारो · ${rs(owed)}</small></button>
  <button class="box" data-go="suppliers">🚚 Suppliers<small>सप्लायरको बाँकी · ${rs(supDue)}</small></button>
  <button class="box" data-go="expenses">🧾 Expenses<small>खर्च</small></button>
  <button class="box" data-go="closing">💵 Cash closing<small>दैनिक नगद मिलान</small></button>
  <button class="box" data-go="payments">💳 Payment methods<small>भुक्तानीको तरिका</small></button>
  <button class="box" data-go="salaries">💵 Salaries<small>स्टाफको तलब</small></button>
  <button class="box" data-go="taxes">🧾 Tax & renewals<small>कर र नवीकरण</small></button>
  <button class="box" data-go="alerts">🔔 Alerts<small>सूचना · ${S.alerts.filter(a => !a.seen).length}</small></button>
  <button class="box" data-go="audit">🕘 History<small>काम गरेको इतिहास</small></button></div>`; };
SCREENS.credit = () => { const list = [...S.customers].filter(c => c.balance > 0 || S.credit.some(x => x.cust === c.id)).sort((a,b) => b.balance - a.balance);
  view().innerHTML = `${backBtn()}<h2>Credit (Udharo) · उधारो</h2><div class="card">Total owed · जम्मा बाँकी <b class="n">${rs(P.sum(list, c => c.balance))}</b></div>
  <div class="card list">${list.map(c => `<button class="li" data-go="cust|${c.id}" style="width:100%;border:0;background:none;text-align:left"><span class="grow"><b>${esc(c.name)}</b><br><span class="note">${esc(c.phone||"")}</span></span><b class="n ${c.balance>0?"neg":""}">${rs(c.balance)}</b></button>`).join("") || `<div class="empty">No credit · उधारो छैन</div>`}</div>`; };
SCREENS.cust = (id) => { const c = S.customers.find(x => x.id === id); if (!c) return back(); const tx = S.credit.filter(x => x.cust === id).sort((a,b) => b.t-a.t), sales = S.sales.filter(s => s.cust === id);
  view().innerHTML = `${backBtn()}<h2>${esc(c.name)}</h2><div class="note">${esc(c.phone||"")} · ${sales.length} purchases · पटक किनेको</div>
  <div class="card">Balance · बाँकी <b class="n ${c.balance>0?"neg":""}" style="font-size:22px">${rs(c.balance)}</b></div>
  <div class="row"><button class="btn soft" id="cedit">✏️ Edit name / phone · नाम / नम्बर सच्याउनुहोस्</button>${c.balance > 0 ? `<button class="btn green" id="pay">Received money · पैसा आयो</button><a class="btn soft" style="text-decoration:none;display:inline-flex;align-items:center" target="_blank" rel="noopener" href="${waLink(c.phone, `Namaste ${c.name}, ${S.shop.en}: your remaining amount is ${rs(c.balance)}. धन्यवाद 🙏 · तपाईंको बाँकी ${rs(c.balance)} छ।`)}">Remind on WhatsApp · सम्झाउनुहोस्</a>` : ""}${c.phone ? `<a class="btn soft" href="tel:${esc(c.phone)}">📞 Call</a>` : ""}</div>
  <h3>History · इतिहास</h3><div class="card list">${tx.map(x => `<div class="li"><span class="grow">${x.kind === "sale" ? "Bought on credit · उधारो किनेको" : x.kind === "pay" ? "Paid · तिरेको" : "Return · फिर्ता"}<br><span class="note">${PF.bsLabel(x.t)}</span></span><b class="n ${x.amt>0?"neg":"prof"}">${x.amt>0?"+":"−"}${rs(Math.abs(x.amt))}</b></div>`).join("") || `<div class="empty">—</div>`}</div>`;
  $("#cedit").onclick = () => sheet(`<h2>Edit customer · ग्राहक सच्याउनुहोस्</h2><label>Name · नाम<input id="cen" value="${esc(c.name)}"></label><label>Phone · फोन<input id="cep" inputmode="tel" value="${esc(c.phone||"")}"></label><div class="err" id="cee" style="color:#b00020"></div>
    <button class="btn full" id="ces" style="margin-top:10px">Save · सेभ गर्नुहोस्</button><button class="btn ghost full" id="ced" style="margin-top:8px">Delete customer · ग्राहक मेटाउनुहोस्</button>`, r => {
    r.querySelector("#ces").onclick = () => { const n = r.querySelector("#cen").value.trim(), ph = r.querySelector("#cep").value.trim(); if (!n) return r.querySelector("#cee").textContent = "Name needed · नाम चाहिन्छ";
      if (ph && ph.replace(/\D/g,"").length !== 10) return r.querySelector("#cee").textContent = "Nepali mobile has 10 digits · मोबाइल नम्बर १० अङ्कको हुन्छ";
      P.log("Customer edited · ग्राहक सच्याइयो", `${c.name} ${c.phone||""} → ${n} ${ph}`); c.name = n; c.phone = ph; P.save(); closeSheet(); toast("✓ Saved · सेभ भयो"); render(); };
    r.querySelector("#ced").onclick = async () => { if (c.balance > 0) return toast("This customer still owes money · उधारो बाँकी छ"); if (!await ask("Delete customer? · ग्राहक मेटाउने?", esc(c.name))) return; S.customers = S.customers.filter(x => x !== c); P.save(); back(); }; });
  const p = $("#pay"); if (p) p.onclick = () => sheet(`<h2>Received · पैसा आयो</h2><label>Amount · रकम<input id="pa" type="number" value="${c.balance}"></label><label>How · कसरी<select id="pm">${D.PAY.slice(0,5).map(x => `<option value="${x[0]}">${x[1]} · ${x[2]}</option>`).join("")}</select></label><button class="btn full" id="pok" style="margin-top:10px">Save · सेभ</button>`, r => r.querySelector("#pok").onclick = () => { const a = +r.querySelector("#pa").value||0; if (a <= 0) return; c.balance = Math.max(0, c.balance - a); S.credit.push({id:P.uid("cr"), t:Date.now(), cust:c.id, amt:-a, kind:"pay", how:r.querySelector("#pm").value}); P.log("Credit paid · उधारो तिर्यो", `${c.name} ${a}`); P.save(); closeSheet(); render(); }); };
SCREENS.suppliers = () => { view().innerHTML = `${backBtn()}<h2>Suppliers · सप्लायर</h2><button class="btn" id="ns">+ Supplier · सप्लायर थप्नुहोस्</button>
  <div class="card list" style="margin-top:10px">${S.suppliers.map(s => `<div class="li"><span class="grow"><b>${esc(s.name)}</b><br><span class="note">${esc(s.phone||"")}</span></span><b class="n ${s.due>0?"neg":""}">${rs(s.due)}</b>${s.due > 0 ? `<button class="btn green sm" data-sp="${s.id}">Paid · तिरें</button>` : ""}</div>`).join("") || `<div class="empty">No suppliers · सप्लायर छैन</div>`}</div>
  <p class="note">When you add stock "on credit", the amount is added here. · उधारोमा ल्याएको सामान यहाँ आफैँ जोडिन्छ।</p>`;
  $("#ns").onclick = () => sheet(`<h2>Supplier · सप्लायर</h2><label>Name · नाम<input id="sn"></label><label>Phone · फोन<input id="sph"></label><label>Amount owed now · अहिले तिर्न बाँकी<input id="sd" type="number" value="0"></label><button class="btn full" id="sok" style="margin-top:10px">Save · सेभ</button>`, r => r.querySelector("#sok").onclick = () => { const n = r.querySelector("#sn").value.trim(); if (!n) return; S.suppliers.push({id:P.uid("sp"), name:n, phone:r.querySelector("#sph").value.trim(), due:+r.querySelector("#sd").value||0}); P.save(); closeSheet(); render(); });
  $$("[data-sp]").forEach(b => b.onclick = () => { const s = S.suppliers.find(x => x.id === b.dataset.sp); sheet(`<h2>Paid ${esc(s.name)} · तिरें</h2><label>Amount · रकम<input id="pa" type="number" value="${s.due}"></label><button class="btn full" id="pok" style="margin-top:10px">Save · सेभ</button>`, r => r.querySelector("#pok").onclick = () => { const a = +r.querySelector("#pa").value||0; s.due = Math.max(0, s.due - a); S.supplierTx.push({id:P.uid("st"), t:Date.now(), sup:s.id, amt:-a, kind:"pay"}); P.log("Supplier paid · सप्लायरलाई तिर्यो", `${s.name} ${a}`); P.save(); closeSheet(); render(); }); }); };
SCREENS.expenses = () => { const list = [...S.expenses].sort((a,b) => b.t-a.t), b = P.toBS(Date.now()), thisM = list.filter(e => { const x = P.toBS(e.t); return x.y === b.y && x.m === b.m; });
  view().innerHTML = `${backBtn()}<h2>Expenses · खर्च</h2><div class="card">This month · यो महिना <b class="n">${rs(P.sum(thisM, e => e.amt))}</b></div><button class="btn" id="ne">+ Add expense · खर्च थप्नुहोस्</button>
  <div class="card list" style="margin-top:10px">${list.slice(0,200).map(e => { const c = D.EXPCATS.find(x => x[0] === e.cat) || D.EXPCATS[6]; return `<div class="li"><span class="grow"><b>${c[1]} · ${c[2]}</b> ${esc(e.note||"")}<br><span class="note">${PF.bsLabel(e.t)} · ${P.payL(e.pay||"cash").en}</span></span><b class="n">${rs(e.amt)}</b></div>`; }).join("") || `<div class="empty">No expenses · खर्च छैन</div>`}</div>`;
  $("#ne").onclick = () => sheet(`<h2>Expense · खर्च</h2><div class="boxes" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">${D.EXPCATS.map((c,i) => `<button class="box" data-ec="${c[0]}" aria-pressed="${i===0}">${c[1]}<small>${c[2]}</small></button>`).join("")}</div><div class="grid2" style="margin-top:8px"><label>Amount · रकम<input id="ea" type="number" inputmode="numeric"></label><label>Paid by · कसरी<select id="ep">${D.PAY.slice(0,5).map(x => `<option value="${x[0]}">${x[1]} · ${x[2]}</option>`).join("")}</select></label><label style="grid-column:1/-1">Note · विवरण<input id="en"></label></div><button class="btn full" id="eok" style="margin-top:10px">Save · सेभ</button>`, r => { let cat = "rent";
    r.querySelectorAll("[data-ec]").forEach(x => x.onclick = () => { cat = x.dataset.ec; r.querySelectorAll("[data-ec]").forEach(y => y.setAttribute("aria-pressed", y === x)); });
    r.querySelector("#eok").onclick = () => { const a = +r.querySelector("#ea").value||0; if (a <= 0) return; S.expenses.push({id:P.uid("ex"), t:Date.now(), cat, amt:a, pay:r.querySelector("#ep").value, note:r.querySelector("#en").value.trim(), by:P.whoName()}); P.log("Expense · खर्च", `${cat} ${a}`); P.save(); closeSheet(); render(); }; }); };
SCREENS.closing = () => { const tk = P.todayKey(), ts = S.sales.filter(s => P.dayKey(s.t) === tk && s.pay === "cash"), te = S.expenses.filter(e => P.dayKey(e.t) === tk && (e.pay||"cash") === "cash"), tr = S.returns.filter(r => P.dayKey(r.t) === tk && r.refund);
  const cp = S.credit.filter(c => P.dayKey(c.t) === tk && c.kind === "pay" && (c.how||"cash") === "cash"), last = [...S.closings].sort((a,b) => b.t-a.t)[0];
  const opening = last && P.dayKey(last.t) !== tk ? last.counted : (last && P.dayKey(last.t) === tk ? last.opening : 0);
  const exp = opening + P.sum(ts, s => s.qty*s.price) + P.sum(cp, c => -c.amt) - P.sum(te, e => e.amt) - P.sum(tr, r => r.refund);
  view().innerHTML = `${backBtn()}<h2>Cash closing · दैनिक नगद मिलान</h2><div class="card list">
  <div class="li"><span class="grow">Opening cash · सुरुको नगद</span><input id="op" type="number" value="${opening}" style="width:110px"></div>
  <div class="li"><span class="grow">+ Cash sales today · आजको नगद बिक्री</span><b class="n">${rs(P.sum(ts, s => s.qty*s.price))}</b></div>
  <div class="li"><span class="grow">+ Credit paid in cash · उधारो असुली</span><b class="n">${rs(P.sum(cp, c => -c.amt))}</b></div>
  <div class="li"><span class="grow">− Cash expenses · नगद खर्च</span><b class="n">${rs(P.sum(te, e => e.amt))}</b></div>
  <div class="li"><span class="grow">− Refunds · फिर्ता</span><b class="n">${rs(P.sum(tr, r => r.refund))}</b></div>
  <div class="li"><span class="grow"><b>Should be in drawer · गल्लामा हुनुपर्ने</b></span><b class="n" id="ex">${rs(exp)}</b></div>
  <div class="li"><span class="grow"><b>Counted · गनेको</b></span><input id="ct" type="number" style="width:110px"></div></div><div id="df" class="card"></div>
  <button class="btn full" id="cok">Save closing · मिलान सेभ</button>
  <h3>Past closings · पहिलेका</h3><div class="card list">${[...S.closings].sort((a,b) => b.t-a.t).slice(0,30).map(c => `<div class="li"><span class="grow">${PF.bsLabel(c.t,false)}<br><span class="note">expected ${rs(c.expected)} · counted ${rs(c.counted)} · ${esc(c.by)}</span></span><b class="n ${c.counted-c.expected<0?"neg":"prof"}">${c.counted-c.expected>=0?"+":""}${rs(c.counted-c.expected)}</b></div>`).join("") || `<div class="empty">—</div>`}</div>`;
  const calc = () => { const e = (+$("#op").value||0) - opening + exp; $("#ex").textContent = rs(e); const c = $("#ct").value; $("#df").innerHTML = c === "" ? "Count the cash and type it. · नगद गनेर लेख्नुहोस्।" : (+c - e === 0 ? `<span class="prof">✓ Matches · मिल्यो</span>` : `<span class="neg">Difference · फरक ${rs(+c - e)}</span>`); return e; };
  $("#op").oninput = calc; $("#ct").oninput = calc; calc();
  $("#cok").onclick = () => { const e = calc(), c = $("#ct").value; if (c === "") return toast("Type counted cash · गनेको रकम लेख्नुहोस्"); S.closings.push({id:P.uid("cl"), t:Date.now(), opening:+$("#op").value||0, expected:e, counted:+c, by:P.whoName()}); if (+c !== e) P.alert("cash", `Cash closing difference ${rs(+c - e)} · नगद फरक`); P.log("Cash closing · नगद मिलान", `${e} vs ${c}`); P.save(); toast("Saved · सेभ भयो"); render(); }; };
SCREENS.payments = () => { const b = P.toBS(Date.now()), rows = S.sales.filter(s => { const x = P.toBS(s.t); return x.y === b.y && x.m === b.m; });
  view().innerHTML = `${backBtn()}<h2>Payment methods · भुक्तानीको तरिका</h2><p class="note">${D.BS_MONTHS[b.m][1]} ${P.toNe(b.y)}</p><div class="card list">${D.PAY.map(p => { const rr = rows.filter(s => s.pay === p[0]); return `<div class="li"><span class="grow"><b>${p[1]} · ${p[2]}</b><br><span class="note">${rr.length} sales</span></span><b class="n">${rs(P.sum(rr, s => s.qty*s.price))}</b></div>`; }).join("")}</div>`; };
SCREENS.alerts = () => { const list = S.alerts.slice(0,300);
  view().innerHTML = `${backBtn()}<h2>Alerts · सूचना</h2><button class="btn soft sm" id="seen">Mark all seen · सबै हेरें</button><div class="card list" style="margin-top:8px">${list.map(a => `<div class="li" style="${a.seen?"":"background:var(--tint);border-radius:10px;padding:10px"}"><span style="font-size:20px">${{price:"⚠️",low:"📉",order:"📦",return:"↩️",cash:"💵",stock:"📦",device:"📱",tax:"🧾"}[a.kind]||"🔔"}</span><span class="grow">${esc(a.msg)}<br><span class="note">${PF.bsLabel(a.t)} · ${esc(a.who)}</span>${a.kind === "device" && a.data && S.devices.some(d => d.id === a.data.dev && d.status === "pending") ? `<span class="row" style="margin-top:6px"><button class="btn green sm" data-aok="${a.data.dev}">✓ Approve · अनुमति</button><button class="btn ghost sm" data-ano="${a.data.dev}">✕ Block · नदिने</button></span>` : ""}${a.kind === "tax" ? `<button class="btn soft sm" data-go="taxes" style="margin-top:6px">Open · खोल्नुहोस्</button>` : ""}</span></div>`).join("") || `<div class="empty">No alerts · सूचना छैन</div>`}</div>${soundPicker()}`;
  soundWire(); $("#seen").onclick = () => { S.alerts.forEach(a => a.seen = true); bump(); render(); };
  $$("[data-aok]").forEach(x => x.onclick = () => { const d = S.devices.find(y => y.id === x.dataset.aok); if (d) { d.status = "approved"; P.log("Phone approved · मोबाइल अनुमति", `${d.name||""} ${d.id}`); } S.alerts.forEach(a => { if (a.data && a.data.dev === x.dataset.aok) a.seen = true; }); bump(); render(); toast("✓ Approved · अनुमति दिइयो"); });
  $$("[data-ano]").forEach(x => x.onclick = () => { const d = S.devices.find(y => y.id === x.dataset.ano); if (d) { d.status = "blocked"; P.log("Phone blocked · मोबाइल बन्द", d.id); } S.alerts.forEach(a => { if (a.data && a.data.dev === x.dataset.ano) a.seen = true; }); bump(); render(); }); };
SCREENS.audit = () => { view().innerHTML = `${backBtn()}<h2>History of changes · काम गरेको इतिहास</h2><p class="note">Every change is saved here and cannot be deleted. · हरेक परिवर्तन यहाँ बस्छ, मेटाउन मिल्दैन।</p><div class="card list">${S.audit.slice(0,400).map(a => `<div class="li"><span class="grow"><b>${esc(a.action)}</b> ${esc(a.detail||"")}<br><span class="note">${PF.bsLabel(a.t)} · ${esc(a.who)}</span></span></div>`).join("") || `<div class="empty">—</div>`}</div>`; };

/* ---------- analysis ---------- */
let per = "y";
SCREENS.analysis = () => { const b = P.toBS(Date.now());
  const inPer = t => { const x = P.toBS(t); if (per === "all") return true; if (per === "y") return x.y === b.y; if (per === "m") return x.y === b.y && x.m === b.m; if (per === "d") return P.dayKey(t) === P.todayKey(); return (Date.now() - t) < 92*86400000; };
  const ss = S.sales.filter(s => inPer(s.t)), ex = S.expenses.filter(e => inPer(e.t)), rets = S.returns.filter(r => inPer(r.t));
  const sales = P.sum(ss, s => s.qty*s.price), gross = P.sum(ss, s => s.qty*(s.price-s.cost)), refunds = P.sum(rets, r => r.refund), exps = P.sum(ex, e => e.amt), net = gross - refunds - exps;
  const grp = (keyFn) => { const m = new Map(); ss.forEach(s => { const it = P.item(s.item) || {cat:"", for:"", cols:[], size:""}; [].concat(keyFn(it, s)).forEach(k => { const g = m.get(k) || {k, qty:0, amt:0, prof:0}; g.qty += s.qty; g.amt += s.qty*s.price; g.prof += s.qty*(s.price-s.cost); m.set(k,g); }); }); return [...m.values()]; };
  const bars = (rows, lab, val, fmt, green) => { const mx = Math.max(1, ...rows.map(val)); return rows.length ? rows.map((r,i) => `<div style="display:grid;grid-template-columns:1.4em minmax(0,8.5em) minmax(0,1fr) auto;gap:8px;align-items:center;padding:4px 0"><b style="color:var(--red)">${i+1}</b><span style="font-size:14px;line-height:1.2">${lab(r)}</span><span style="height:14px;background:var(--tint);border-radius:7px;overflow:hidden"><span style="display:block;height:100%;width:${Math.max(2,val(r)/mx*100)}%;background:${green?"var(--green)":"var(--red)"}"></span></span><span class="n" style="font-size:13.5px">${fmt(r)}</span></div>`).join("") : `<div class="empty">No sales · बिक्री छैन</div>`; };
  const itemLab = id => { const it = P.item(id); return it ? `${esc(it.ne)}<div class="note">${esc(P.colName(it.cols))} · ${esc(it.size)}</div>` : "—"; };
  const byItem = grp((it,s) => s.item), byCat = grp(it => it.cat), byFor = grp(it => it.for), byCol = grp(it => (it.cols||[]).length > 1 ? "mixed" : (it.cols||[])[0] || "none"), bySize = grp(it => it.size || "—"), byStaff = grp((it,s) => s.by), byPay = grp((it,s) => s.pay);
  const months = D.BS_MONTHS.map((mo,i) => P.sum(S.sales.filter(s => { const x = P.toBS(s.t); return x.y === b.y && x.m === i; }), s => s.qty*s.price)), mx = Math.max(1, ...months);
  const winter = S.sales.filter(s => [7,8,9,10].includes(P.toBS(s.t).m)), summer = S.sales.filter(s => [0,1,2,3,4].includes(P.toBS(s.t).m));
  const top3 = arr => { const m = new Map(); arr.forEach(s => { const it = P.item(s.item); if (!it) return; m.set(it.cat, (m.get(it.cat)||0) + s.qty); }); return [...m.entries()].sort((a,b) => b[1]-a[1]).slice(0,3); };
  const speed = it => P.sum(S.sales.filter(s => s.item === it.id && Date.now() - s.t < 60*86400000), s => s.qty) / 2;
  const re = S.items.map(it => ({it, v:speed(it)})).filter(x => x.v >= 2 && x.it.stock <= x.v).sort((a,b) => b.v-a.v).slice(0,6);
  const slow = S.items.filter(it => it.stock >= 5 && !S.sales.some(s => s.item === it.id && Date.now() - s.t < 45*86400000)).sort((a,b) => b.stock-a.stock).slice(0,6);
  const yr12 = P.sum(S.sales.filter(s => Date.now() - s.t < 365*86400000), s => s.qty*s.price);
  const ins = []; const c0 = [...byCat].sort((a,b) => b.qty-a.qty)[0], p0 = [...byCat].sort((a,b) => b.prof-a.prof)[0], f0 = [...byFor].sort((a,b) => b.amt-a.amt);
  if (c0) ins.push(`Most pieces sold: <b>${esc(P.cat(c0.k).en)} · ${esc(P.cat(c0.k).ne)}</b> (${c0.qty}). · सबैभन्दा धेरै बिकेको।`);
  if (p0) ins.push(`Most profit: <b>${esc(P.cat(p0.k).en)} · ${esc(P.cat(p0.k).ne)}</b> (${rs(p0.prof)}). · सबैभन्दा धेरै नाफा।`);
  if (f0.length > 1 && sales) ins.push(`${P.forL(f0[0].k).en} · ${P.forL(f0[0].k).ne}: ${Math.round(f0[0].amt/sales*100)}% of sales · बिक्री।`);
  const wt = top3(winter)[0], st = top3(summer)[0]; if (wt && st) ins.push(`Winter leader · जाडोमा: <b>${esc(P.cat(wt[0]).ne)}</b>; summer · गर्मीमा: <b>${esc(P.cat(st[0]).ne)}</b>. Buy winter stock by Kartik · जाडोको सामान कात्तिकभित्र ल्याउनुहोस्।`);
  if (exps) ins.push(`Expenses · खर्च ${rs(exps)} → net profit · खुद नाफा <b>${rs(net)}</b>.`);
  if (re[0]) ins.push(`Restock soon · छिट्टै थप्नुहोस्: ${esc(re[0].it.ne)} (${re[0].it.stock} left).`);
  if (slow[0]) ins.push(`Not moving · कम बिकेको: ${esc(slow[0].ne)} (${slow[0].stock} left). Try an offer or a reel · अफर वा रिल बनाउनुहोस्।`);
  if (yr12 > 4000000) ins.push(`⚠️ Sales in last 12 months ${rs(yr12)}: close to the Rs 50 lakh VAT limit. Check VAT registration. · VAT सीमा नजिक।`);
  view().innerHTML = `${backBtn()}<h2>Analysis · विश्लेषण</h2><div class="row" style="margin-bottom:10px">${[["d","Today","आज"],["m","This month","यो महिना"],["3m","3 months","३ महिना"],["y","This year","यो वर्ष"],["all","All","सबै"]].map(p => `<button class="btn ${per===p[0]?"":"soft"} sm" data-per="${p[0]}">${p[1]} · ${p[2]}</button>`).join("")}</div>
  <div class="grid2"><div class="card"><div class="note">Sales · बिक्री</div><b class="n" style="font-size:21px">${rs(sales)}</b></div><div class="card"><div class="note">Gross profit · कुल नाफा</div><b class="n prof" style="font-size:21px">${rs(gross)}</b></div><div class="card"><div class="note">Expenses + refunds · खर्च + फिर्ता</div><b class="n" style="font-size:21px">${rs(exps + refunds)}</b></div><div class="card"><div class="note">Net profit · खुद नाफा</div><b class="n ${net<0?"neg":"prof"}" style="font-size:21px">${rs(net)}</b></div></div>
  <h3>What the data says · डाटाले के भन्छ</h3><div class="card"><ol style="margin:0;padding-left:22px">${ins.map(x => `<li>${x}</li>`).join("") || "<li>Record some sales first · पहिले बिक्री दर्ता गर्नुहोस्</li>"}</ol></div>
  <h3>Best sellers · धेरै बिकेको</h3><div class="card">${bars([...byItem].sort((a,b) => b.qty-a.qty).slice(0,5), r => itemLab(r.k), r => r.qty, r => r.qty + " pcs")}</div>
  <h3>Most profit · धेरै नाफा</h3><div class="card">${bars([...byItem].sort((a,b) => b.prof-a.prof).slice(0,5), r => itemLab(r.k), r => r.prof, r => rs(r.prof), true)}</div>
  <h3>By category · किसिमअनुसार</h3><div class="card">${bars([...byCat].sort((a,b) => b.amt-a.amt), r => `${esc(P.cat(r.k).en)}<div class="note">${esc(P.cat(r.k).ne)}</div>`, r => r.amt, r => rs(r.amt))}</div>
  <h3>Women, men, kids · महिला, पुरुष, बच्चा</h3><div class="card">${bars([...byFor].sort((a,b) => b.amt-a.amt), r => `${P.forL(r.k).en} · ${P.forL(r.k).ne}`, r => r.amt, r => `${rs(r.amt)} · ${sales?Math.round(r.amt/sales*100):0}%`)}</div>
  <h3>Sales by month (${P.toNe(b.y)}) · महिनाअनुसार</h3><div class="card"><div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px;align-items:end;height:160px">${months.map((v,i) => `<div style="display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%" title="${rs(v)}"><i style="display:block;width:100%;border-radius:4px 4px 0 0;background:${[7,8,9,10].includes(i)?"#4a76c9":"var(--red)"};height:${v/mx*100}%;min-height:2px"></i><span style="font-size:10px;color:var(--soft)">${D.BS_MONTHS[i][1].slice(0,3)}</span></div>`).join("")}</div><div class="note">Blue = winter (Mangsir–Falgun) · निलो = जाडो</div></div>
  <h3>Winter vs summer · जाडो र गर्मी</h3><div class="grid2"><div class="card"><b>❄ Winter · जाडो</b>${top3(winter).map((x,i) => `<div>${i+1}. ${esc(P.cat(x[0]).ne)} <span class="note">${x[1]} pcs</span></div>`).join("") || '<div class="note">—</div>'}</div><div class="card"><b>☀ Summer · गर्मी</b>${top3(summer).map((x,i) => `<div>${i+1}. ${esc(P.cat(x[0]).ne)} <span class="note">${x[1]} pcs</span></div>`).join("") || '<div class="note">—</div>'}</div></div>
  <h3>Colours · रङ</h3><div class="card">${bars([...byCol].sort((a,b) => b.qty-a.qty).slice(0,6), r => r.k === "mixed" ? "Mixed · छिर्केमिर्के" : `${esc(P.col(r.k).en)} · ${esc(P.col(r.k).ne)}`, r => r.qty, r => r.qty + " pcs")}</div>
  <h3>Sizes · साइज</h3><div class="card">${bars([...bySize].sort((a,b) => b.qty-a.qty).slice(0,6), r => esc(r.k), r => r.qty, r => r.qty + " pcs")}</div>
  <h3>Staff · स्टाफ</h3><div class="card">${bars([...byStaff].sort((a,b) => b.amt-a.amt), r => esc(r.k), r => r.amt, r => `${rs(r.amt)}${S.opts.commission ? ` · comm ${rs(r.amt*S.opts.commission/100)}` : ""}`)}</div>
  <h3>Payment methods · भुक्तानी</h3><div class="card">${bars([...byPay].sort((a,b) => b.amt-a.amt), r => `${P.payL(r.k).en} · ${P.payL(r.k).ne}`, r => r.amt, r => rs(r.amt))}</div>
  <h3>Restock soon · छिट्टै थप्नुपर्ने</h3><div class="card list">${re.map(x => `<div class="li">${thumb(x.it,36)}<span class="grow">${esc(P.itemName(x.it))}</span><span class="note">${x.it.stock} left · ${Math.round(x.v)}/month</span></div>`).join("") || `<div class="empty">—</div>`}</div>
  <h3>Slow movers · कम बिकेको</h3><div class="card list">${slow.map(it => `<div class="li">${thumb(it,36)}<span class="grow">${esc(P.itemName(it))}</span><span class="note">${it.stock} left</span></div>`).join("") || `<div class="empty">—</div>`}</div>`;
  $$("[data-per]").forEach(x => x.onclick = () => { per = x.dataset.per; render(); }); };

/* ================= MORE ================= */
SCREENS.more = () => { view().innerHTML = `<h2>More · थप</h2><div class="boxes">
  ${own() ? `<button class="box" data-go="customers">👥 Customers<small>ग्राहक</small></button><button class="box" data-go="staff">🧑‍💼 Staff<small>स्टाफ</small></button><button class="box" data-go="offers">🏷️ Offers<small>अफर र छुट</small></button><button class="box" data-go="online">🌐 Online shop<small>अनलाइन पसल</small></button>` : ""}
  ${own() ? `<button class="box" data-go="taxes">🧾 Tax & renewals<small>कर र नवीकरण</small></button>` : ""}<button class="box" data-go="legal">⚖️ Legal<small>कानुन</small></button>${!own() ? `<button class="box" data-go="setsync">☁️ Shared data<small>साझा डाटा</small></button>` : ""}${own() ? `<button class="box" data-go="docs">📁 Documents<small>कागजात</small></button>` : ""}
  <button class="box" data-go="help">❓ Help<small>मद्दत</small></button>${own() ? `<button class="box" data-go="settings">⚙️ Settings<small>सेटिङ</small></button>` : ""}
  <button class="box" id="lo">🚪 Log out<small>लगआउट</small></button></div>`;
  $("#lo").onclick = () => { P.log("Logged out · लगआउट", P.whoName()); P.save(); ls.del(SES_KEY); P.role = ""; showLogin(); }; };
SCREENS.customers = () => { const list = [...S.customers].sort((a,b) => (b.visits||0) - (a.visits||0));
  view().innerHTML = `${backBtn()}<h2>Customers · ग्राहक</h2><p class="note">Phone numbers are private; only the owner sees this list. · ग्राहकको नम्बर गोप्य, मालिकले मात्र देख्नुहुन्छ।</p>
  <div class="card"><b>Message to customers · ग्राहकलाई सन्देश</b><textarea id="bm">नमस्ते! ${S.shop.ne} मा नयाँ सामान आएको छ 🌸 New arrivals at ${S.shop.en}!</textarea><p class="note">Tap WhatsApp beside a customer, or send to anyone you choose. · ग्राहकको छेउमा थिच्नुहोस्, वा आफैँ छानेर जोसुकैलाई पठाउनुहोस्।</p><button class="btn" id="bany">📤 Send to anyone (choose in WhatsApp) · जोसुकैलाई पठाउनुहोस्</button></div>
  <div class="card list">${list.map(c => `<div class="li"><span class="grow"><b>${esc(c.name)}</b>${(c.visits||0) >= S.opts.loyaltyEvery ? ` <span class="tag ok">⭐ regular · नियमित</span>` : ""}<br><span class="note">${esc(c.phone||"no phone")} · ${c.visits||0} visits · पटक${c.balance ? " · owes " + rs(c.balance) : ""}</span></span>${c.phone ? `<button class="btn soft sm" data-wa="${c.id}">WhatsApp</button>` : ""}<button class="btn soft sm" data-go="cust|${c.id}">Open</button></div>`).join("") || `<div class="empty">Customers appear when you add a name to a sale. · बिक्रीमा नाम हालेपछि ग्राहक देखिन्छन्।</div>`}</div>`;
  $$("[data-wa]").forEach(b => b.onclick = () => { const c = S.customers.find(x => x.id === b.dataset.wa); window.open(waLink(c.phone, $("#bm").value), "_blank"); });
  $("#bany").onclick = () => window.open(waLink("", $("#bm").value), "_blank"); };
const AD = t => { const d = new Date(t); return d.toISOString().slice(0,10); };
const dayList = (from, to) => { const out = []; if (!from) return out; let d = new Date(from + "T12:00:00"), e = new Date((to || from) + "T12:00:00"); let n = 0; while (d <= e && n < 400) { out.push(d.getTime()); d = new Date(d.getTime() + 86400000); n++; } return out; };
function monthOpts(sel){ const b = P.toBS(Date.now()); const arr = []; let y = b.y, m = b.m; for (let i = 0; i < 12; i++) { arr.push([y, m]); m--; if (m < 0) { m = 11; y--; } }
  return arr.map(([y,m]) => `<option value="${y}-${m}" ${sel === y+"-"+m ? "selected" : ""}>${D.BS_MONTHS[m][1]} ${P.toNe(y)} · ${D.BS_MONTHS[m][0]} ${y}</option>`).join(""); }
function salaryFor(st, y, m){ const days = (D.BS[y] || [])[m] || 30, per = (+st.salary || 0) / days;
  let ded = 0, keep = 0; S.leaves.filter(l => l.staff === st.id).forEach(l => dayList(l.from, l.to).forEach(t => { const b = P.toBS(t); if (b.y === y && b.m === m) { if (l.deduct !== false) ded++; else keep++; } }));
  const inM = t => { const b = P.toBS(t); return b.y === y && b.m === m; };
  const adv = P.sum(S.staffTx.filter(x => x.staff === st.id && inM(x.t)), x => x.amt);
  const sales = P.sum(S.sales.filter(x => (x.staffId === st.id || x.by === st.name) && inM(x.t)), x => x.qty * x.price);
  const comm = Math.round(sales * (+S.opts.commission || 0) / 100);
  const cut = Math.round(per * ded), net = Math.round((+st.salary || 0) - cut - adv + comm);
  const paid = S.salaryPays.find(p => p.staff === st.id && p.y === y && p.m === m);
  return {days, per, ded, keep, cut, adv, sales, comm, net, paid}; }
const lastLogin = st => { const a = S.audit.find(x => x.who === st.name && /Logged in/.test(x.action)); return a ? PF.bsLabel(a.t) : "—"; };
SCREENS.staff = () => { const b = P.toBS(Date.now());
  view().innerHTML = `${backBtn()}<h2>Staff · स्टाफ</h2><p class="note">Tap a staff to see details, leave and salary. · विवरण, बिदा र तलब हेर्न स्टाफ थिच्नुहोस्।</p>
  <div class="boxes" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${S.staff.map(st => { const sa = salaryFor(st, b.y, b.m);
    return `<button class="box" data-go="staffp|${st.id}" style="gap:4px;${st.active === false ? "opacity:.55" : ""}">${st.photo ? `<img data-img="${st.photo}" alt="" style="width:64px;height:64px;border-radius:50%;object-fit:cover">` : `<span style="font-size:40px">🧑</span>`}<b>${esc(st.name)}</b><small>${st.active === false ? "Left job · काम छोडेको" : "Working · काम गर्दै"}</small><small>${esc(st.phone||"")}</small><small>This month · यो महिना ${rs(sa.sales)}</small>${!st.pin ? `<span class="tag low">Set PIN · PIN राख्नुहोस्</span>` : ""}</button>`; }).join("")}
   <button class="box addbox" id="sfadd" style="min-height:170px"><span style="font-size:44px;line-height:1">＋</span>Add staff<small>स्टाफ थप्नुहोस्</small></button></div>
  <div class="card" style="margin-top:10px"><label>Commission % on sales (0 = none) · बिक्रीमा कमिसन %<input id="cm" type="number" value="${S.opts.commission}"></label></div>
  <button class="btn soft" data-go="salaries">💵 Salaries this month · यो महिनाको तलब</button>`;
  $("#sfadd").onclick = () => staffEditor(null);
  $("#cm").onchange = e => { S.opts.commission = +e.target.value || 0; P.save(); }; };
function staffEditor(st){ const x = st || {name:"", username:"", pin:"", phone:"", address:"", start:AD(Date.now()), salary:"", note:"", active:true, photo:""}; let photo = x.photo;
  sheet(`<h2>${st ? "Edit staff · स्टाफ सच्याउनुहोस्" : "New staff · नयाँ स्टाफ"}</h2>
  <div class="row" style="align-items:center;gap:12px;margin-bottom:8px"><div id="sfph" style="width:76px;height:76px;border-radius:50%;overflow:hidden;background:var(--tint);display:grid;place-items:center;font-size:40px">${photo ? `<img data-img="${photo}" style="width:100%;height:100%;object-fit:cover">` : "🧑"}</div>
  <label class="btn soft sm" style="display:inline-flex;align-items:center">📷 Photo · फोटो<input type="file" accept="image/*" id="sfpf" hidden></label></div>
  <div class="grid2"><label>Full name · पूरा नाम<input id="f_name" value="${esc(x.name)}"></label><label>Phone · फोन<input id="f_phone" inputmode="tel" value="${esc(x.phone||"")}"></label>
  <label style="grid-column:1/-1">Address · ठेगाना<input id="f_addr" value="${esc(x.address||"")}"></label>
  <label>Start date · काम सुरु मिति<input id="f_start" type="date" value="${esc(x.start||"")}"></label><label>Salary per month · मासिक तलब<input id="f_sal" type="number" inputmode="numeric" value="${x.salary||""}"></label>
  <label>Username (for login) · लगइन नाम<input id="f_user" autocapitalize="none" value="${esc(x.username||"")}"></label><label>PIN (4 digits) · पिन (४ अङ्क)<input id="f_pin" inputmode="numeric" maxlength="6" value="${esc(x.pin||"")}"></label>
  <label style="grid-column:1/-1">Note · टिप्पणी<input id="f_note" value="${esc(x.note||"")}"></label></div>
  <div class="boxes" style="grid-template-columns:1fr 1fr;margin-top:8px"><button type="button" class="box" data-act="1" aria-pressed="${x.active !== false}">✅ Working<small>काम गर्दै</small></button><button type="button" class="box" data-act="0" aria-pressed="${x.active === false}">⛔ Left job / stop<small>काम छोडेको / बन्द</small></button></div>
  <p class="note">"Left job" stops this staff from opening the app on every phone at the next sync. · "काम छोडेको" गरेपछि उसको मोबाइलमा एप आफैँ बन्द हुन्छ।</p>
  <div class="err" id="f_err" style="color:#b00020"></div><button class="btn full" id="f_save">Save · सेभ गर्नुहोस्</button>
  ${st ? `<button class="btn ghost full" id="f_del" style="margin-top:8px">Delete staff · स्टाफ मेटाउनुहोस्</button>` : ""}`, r => { let act = x.active !== false;
    r.querySelectorAll("[data-act]").forEach(b => b.onclick = () => { act = b.dataset.act === "1"; r.querySelectorAll("[data-act]").forEach(y => y.setAttribute("aria-pressed", y === b)); });
    r.querySelector("#sfpf").onchange = async e => { const f = e.target.files[0]; if (!f) return; const d = await P.shrink(f, 400); photo = await P.putImg(d); r.querySelector("#sfph").innerHTML = `<img src="${d}" style="width:100%;height:100%;object-fit:cover">`; };
    r.querySelector("#f_save").onclick = () => { const g = id => r.querySelector("#" + id).value.trim(); const name = g("f_name"); if (!name) return r.querySelector("#f_err").textContent = "Name needed · नाम चाहिन्छ";
      const user = (g("f_user") || name).toLowerCase().replace(/\s+/g, ""), pin = g("f_pin");
      if (pin && !/^\d{4,6}$/.test(pin)) return r.querySelector("#f_err").textContent = "PIN must be 4–6 digits · PIN ४–६ अङ्कको हुनुपर्छ";
      if (S.staff.some(y => y !== st && String(y.username).toLowerCase() === user)) return r.querySelector("#f_err").textContent = "Username already used · यो नाम पहिल्यै छ";
      const o = st || {id:P.uid("sf")}; const wasActive = o.active !== false;
      Object.assign(o, {name, username:user, pin, phone:g("f_phone"), address:g("f_addr"), start:g("f_start"), salary:+g("f_sal") || 0, note:g("f_note"), active:act, photo});
      if (!st) S.staff.push(o);
      if (wasActive && !act) { S.devices.filter(d => d.staff === o.id).forEach(d => d.status = "blocked"); P.log("Staff stopped · स्टाफ बन्द", name); } else P.log(st ? "Staff edited · स्टाफ सच्याइयो" : "Staff added · स्टाफ थपियो", name);
      if (!wasActive && act) S.devices.filter(d => d.staff === o.id && d.status === "blocked").forEach(d => d.status = "approved");
      P.save(); closeSheet(); toast("✓ Saved · सेभ भयो"); render(); };
    const del = r.querySelector("#f_del"); if (del) del.onclick = async () => { if (!await ask("Delete staff? · स्टाफ मेटाउने?", `${esc(st.name)}. Old sales keep the name. Better: use "Left job". · पुराना बिक्रीमा नाम रहन्छ। "काम छोडेको" राख्नु राम्रो।`)) return;
      S.devices.filter(d => d.staff === st.id).forEach(d => d.status = "blocked"); S.staff = S.staff.filter(y => y !== st); P.log("Staff deleted · स्टाफ मेटियो", st.name); P.save(); back(); }; }); }
let salSel = "";
SCREENS.staffp = (id) => { const st = S.staff.find(x => x.id === id); if (!st) return back(); const b = P.toBS(Date.now()); if (!salSel) salSel = b.y + "-" + b.m; const [y, m] = salSel.split("-").map(Number);
  const sa = salaryFor(st, y, m), leaves = S.leaves.filter(l => l.staff === id).sort((a,b2) => (b2.from||"").localeCompare(a.from||"")), adv = S.staffTx.filter(x => x.staff === id).sort((a,b2) => b2.t - a.t), devs = S.devices.filter(d => d.staff === id);
  view().innerHTML = `${backBtn()}<div class="row" style="align-items:center;gap:12px">${st.photo ? `<img data-img="${st.photo}" alt="" style="width:84px;height:84px;border-radius:50%;object-fit:cover">` : `<span style="font-size:56px">🧑</span>`}<div><h2 style="margin:0">${esc(st.name)}</h2><div class="note">${st.active === false ? "⛔ Left job · काम छोडेको" : "✅ Working · काम गर्दै"} · @${esc(st.username||"")}</div></div></div>
  <div class="card"><div>📞 ${st.phone ? `<a href="tel:${esc(st.phone)}">${esc(st.phone)}</a>` : "—"} · 🏠 ${esc(st.address||"—")}</div><div>📅 Started · सुरु: ${st.start ? PF.bsLabel(new Date(st.start + "T12:00:00").getTime(), false) : "—"}</div><div>💵 Salary · तलब: <b>${rs(st.salary)}</b> / month · महिना</div><div>🔑 PIN: ${st.pin ? "••••" : `<span class="tag low">not set · राखिएको छैन</span>`} · Last login · अन्तिम लगइन: ${lastLogin(st)}</div>${st.note ? `<div class="note">${esc(st.note)}</div>` : ""}
  <div class="row" style="margin-top:8px"><button class="btn soft sm" id="sedit">✏️ Edit · सच्याउनुहोस्</button>${st.phone ? `<a class="btn soft sm" target="_blank" rel="noopener" href="${waLink(st.phone, "")}">WhatsApp</a>` : ""}</div></div>
  <h3>Salary · तलब</h3><div class="card"><select id="msel">${monthOpts(salSel)}</select>
  <div class="list" style="margin-top:8px"><div class="li"><span class="grow">Monthly salary · मासिक तलब</span><b class="n">${rs(st.salary)}</b></div>
  <div class="li"><span class="grow">Leave days (cut) · कटाउने बिदा: <b>${sa.ded}</b> × ${rs(sa.per)}${sa.keep ? `<br><span class="note">Leave not cut · नकटाउने बिदा: ${sa.keep}</span>` : ""}</span><b class="n neg">−${rs(sa.cut)}</b></div>
  <div class="li"><span class="grow">Advance taken · पेस्की</span><b class="n neg">−${rs(sa.adv)}</b></div>
  ${S.opts.commission ? `<div class="li"><span class="grow">Commission · कमिसन (${S.opts.commission}% of ${rs(sa.sales)})</span><b class="n prof">+${rs(sa.comm)}</b></div>` : ""}
  <div class="li"><span class="grow"><b>To pay · दिनुपर्ने</b></span><b class="n" style="font-size:20px">${rs(sa.net)}</b></div></div>
  ${sa.paid ? `<div class="tag ok" style="margin-top:6px">✓ Paid ${rs(sa.paid.amount)} · ${PF.bsLabel(sa.paid.t, false)}</div>` : `<button class="btn full" id="spay" style="margin-top:8px">💵 Pay salary · तलब दिएँ</button>`}
  <p class="note">The owner decides: for each leave choose "cut" or "don't cut" below. · हरेक बिदामा "कटाउने" वा "नकटाउने" मालिकले छान्नुहुन्छ।</p></div>
  <h3>Leave · बिदा</h3><div class="card"><div class="grid2"><label>From · देखि<input id="lf1" type="date"></label><label>To · सम्म<input id="lf2" type="date"></label><label style="grid-column:1/-1">Reason · कारण<input id="lfr" placeholder="sick, home · बिरामी, घर"></label></div>
  <button class="btn soft" id="ladd" style="margin-top:6px">+ Add leave · बिदा थप्नुहोस्</button>
  <div class="list" style="margin-top:8px">${leaves.map(l => { const n = dayList(l.from, l.to).length; return `<div class="li"><span class="grow"><b>${n} day${n>1?"s":""} · ${P.toNe(n)} दिन</b> ${esc(l.reason||"")}<br><span class="note">${PF.bsLabel(new Date(l.from+"T12:00:00").getTime(), false)}${l.to && l.to !== l.from ? " → " + PF.bsLabel(new Date(l.to+"T12:00:00").getTime(), false) : ""}</span></span>
    <button class="btn ${l.deduct !== false ? "" : "soft"} sm" data-ld="${l.id}" style="min-height:32px">${l.deduct !== false ? "Cut · कटाउने" : "Don't cut · नकटाउने"}</button><button class="btn ghost sm" data-lx="${l.id}" style="min-height:32px">✕</button></div>`; }).join("") || `<div class="empty">No leave · बिदा छैन</div>`}</div></div>
  <h3>Advance · पेस्की</h3><div class="card"><div class="grid2"><label>Amount · रकम<input id="ava" type="number" inputmode="numeric"></label><label>Note · विवरण<input id="avn"></label></div><button class="btn soft" id="avadd" style="margin-top:6px">+ Add advance · पेस्की थप्नुहोस्</button>
  <div class="list" style="margin-top:8px">${adv.map(a => `<div class="li"><span class="grow">${esc(a.note||"Advance · पेस्की")}<br><span class="note">${PF.bsLabel(a.t)}</span></span><b class="n">${rs(a.amt)}</b><button class="btn ghost sm" data-ax="${a.id}" style="min-height:32px">✕</button></div>`).join("") || `<div class="empty">—</div>`}</div></div>
  <h3>Phones · मोबाइल</h3><div class="card list">${devs.map(d => `<div class="li"><span class="grow">${esc(d.id)}<br><span class="note">${d.status === "blocked" ? "⛔ blocked · बन्द" : d.status === "pending" ? "⏳ waiting · पर्खँदै" : "✅ allowed · अनुमति"}</span></span>${d.status !== "approved" ? `<button class="btn green sm" data-dok="${d.id}">Approve</button>` : `<button class="btn ghost sm" data-dbl="${d.id}">Block</button>`}</div>`).join("") || `<div class="empty">No phone yet · मोबाइल छैन</div>`}</div>`;
  $("#sedit").onclick = () => staffEditor(st);
  $("#msel").onchange = e => { salSel = e.target.value; render(); };
  const sp = $("#spay"); if (sp) sp.onclick = () => sheet(`<h2>Pay salary · तलब दिने</h2><p>${esc(st.name)} · ${D.BS_MONTHS[m][1]} ${P.toNe(y)}</p><label>Amount · रकम<input id="pa" type="number" value="${sa.net}"></label><label>How · कसरी<select id="pm">${D.PAY.slice(0,5).map(x => `<option value="${x[0]}">${x[1]} · ${x[2]}</option>`).join("")}</select></label><button class="btn full" id="pok" style="margin-top:10px">Save · सेभ</button>`,
    r => r.querySelector("#pok").onclick = () => { const a = +r.querySelector("#pa").value || 0; const t = Date.now();
      S.salaryPays.push({id:P.uid("sp"), staff:st.id, y, m, amount:a, t, detail:sa});
      S.expenses.push({id:P.uid("ex"), t, cat:"salary", amt:a, pay:r.querySelector("#pm").value, note:`${st.name} · ${D.BS_MONTHS[m][0]} ${y}`, by:P.whoName()});
      P.log("Salary paid · तलब दिइयो", `${st.name} ${a}`); P.save(); closeSheet(); render(); });
  $("#ladd").onclick = () => { const f = $("#lf1").value, t = $("#lf2").value || f; if (!f) return toast("Choose the date · मिति छान्नुहोस्"); if (t < f) return toast("'To' is before 'From' · मिति मिलेन");
    S.leaves.push({id:P.uid("lv"), staff:st.id, from:f, to:t, reason:$("#lfr").value.trim(), deduct:true, by:P.whoName()}); P.log("Leave added · बिदा थपियो", `${st.name} ${f}→${t}`); P.save(); render(); };
  $$("[data-ld]").forEach(x => x.onclick = () => { const l = S.leaves.find(y2 => y2.id === x.dataset.ld); l.deduct = l.deduct === false; P.save(); render(); });
  $$("[data-lx]").forEach(x => x.onclick = () => { S.leaves = S.leaves.filter(y2 => y2.id !== x.dataset.lx); P.save(); render(); });
  $("#avadd").onclick = () => { const a = +$("#ava").value || 0; if (a <= 0) return; S.staffTx.push({id:P.uid("st"), staff:st.id, t:Date.now(), amt:a, note:$("#avn").value.trim(), kind:"advance"}); P.log("Advance · पेस्की", `${st.name} ${a}`); P.save(); render(); };
  $$("[data-ax]").forEach(x => x.onclick = () => { S.staffTx = S.staffTx.filter(y2 => y2.id !== x.dataset.ax); P.save(); render(); });
  $$("[data-dok]").forEach(x => x.onclick = () => { const d = S.devices.find(y2 => y2.id === x.dataset.dok); d.status = "approved"; P.log("Phone approved · मोबाइल अनुमति", d.id); P.save(); render(); });
  $$("[data-dbl]").forEach(x => x.onclick = () => { const d = S.devices.find(y2 => y2.id === x.dataset.dbl); d.status = "blocked"; P.log("Phone blocked · मोबाइल बन्द", d.id); P.save(); render(); }); };
SCREENS.salaries = () => { const b = P.toBS(Date.now()); if (!salSel) salSel = b.y + "-" + b.m; const [y, m] = salSel.split("-").map(Number); const act = S.staff.filter(x => x.active !== false);
  const rows = act.map(st => ({st, sa: salaryFor(st, y, m)}));
  view().innerHTML = `${backBtn()}<h2>Salaries · तलब</h2><select id="msel">${monthOpts(salSel)}</select>
  <div class="card list" style="margin-top:8px">${rows.map(({st, sa}) => `<button class="li" data-go="staffp|${st.id}" style="width:100%;border:0;background:none;text-align:left"><span class="grow"><b>${esc(st.name)}</b><br><span class="note">Salary ${rs(st.salary)} · leave cut ${sa.ded} days −${rs(sa.cut)} · advance −${rs(sa.adv)}</span></span><span style="text-align:right"><b class="n">${rs(sa.net)}</b><br>${sa.paid ? `<span class="tag ok">Paid ✓</span>` : `<span class="tag low">Not paid</span>`}</span></button>`).join("") || `<div class="empty">No staff · स्टाफ छैन</div>`}</div>
  <div class="card">Total to pay · जम्मा दिनुपर्ने <b class="n">${rs(P.sum(rows.filter(r => !r.sa.paid), r => r.sa.net))}</b> · Paid · दिइसकेको <b class="n">${rs(P.sum(rows.filter(r => r.sa.paid), r => r.sa.paid.amount))}</b></div>`;
  $("#msel").onchange = e => { salSel = e.target.value; render(); }; };
function offerText(o){ const items = S.items.filter(i => i.stock > 0 && i.online !== false && (!o.cat || i.cat === o.cat)).slice(0, 12);
  return `🎉 ${o.name} – ${o.pct}% OFF · ${o.pct}% छुट!\n${o.cat ? P.cat(o.cat).en + " · " + P.cat(o.cat).ne : "All items · सबै सामान"}${o.to ? `\nTill · सम्म: ${bsOf(o.to)}` : ""}\n\n` +
    items.map(i => `• ${i.code} ${i.en} (${P.colEn(i.cols)}, ${i.size}) ~Rs ${i.price}~ → Rs ${Math.round(i.price * (1 - o.pct/100))}`).join("\n") +
    `\n\n📍 ${S.shop.en} · ${S.shop.ne}, ${S.shop.address}${S.shop.phone ? "\n📞 " + S.shop.phone : ""}`; }
const offerOn = o => o.on && (!o.from || AD(Date.now()) >= o.from) && (!o.to || AD(Date.now()) <= o.to);
SCREENS.offers = () => { view().innerHTML = `${backBtn()}<h2>Offers · अफर र छुट</h2>
  <div class="card" style="background:var(--tint)"><b>What is an offer? · अफर भनेको के हो?</b><ol style="margin:6px 0 0;padding-left:20px">
  <li>You choose a discount, for example 10% on kurta from Dashain to Tihar. · छुट तोक्नुहोस्, जस्तै दशैँदेखि तिहारसम्म कुर्तामा १०%।</li>
  <li>In the shop: during those days the app itself sells at the lower price; staff cannot make mistakes and the bill shows it. · पसलमा: ती दिन एपले आफैँ घटेको मूल्यमा बेच्छ, स्टाफले गल्ती गर्दैन।</li>
  <li>For customers: tap <b>📤 Share offer</b> and send it on WhatsApp, or copy it for Instagram, Facebook and TikTok posts. It lists items with the old and new price. · ग्राहकलाई: "Share offer" थिचेर WhatsApp मा पठाउनुहोस्, वा Instagram/Facebook/TikTok मा टाँस्नुहोस्।</li>
  <li>Home shows a 🎉 banner so everyone in the shop knows. · गृह पेजमा 🎉 देखिन्छ।</li></ol></div>
  ${S.offers.map((o,i) => `<div class="card"><div class="row" style="justify-content:space-between"><b style="font-size:18px">🎉 ${esc(o.name)} · −${o.pct}%</b>${offerOn(o) ? `<span class="tag ok">Running now · चलिरहेको</span>` : `<span class="tag">${o.on ? "Not in dates · मिति बाहिर" : "Off · बन्द"}</span>`}</div>
   <div class="note">${o.cat ? esc(P.cat(o.cat).en) + " · " + esc(P.cat(o.cat).ne) : "All items · सबै सामान"} · ${o.from ? bsOf(o.from) : "…"} → ${o.to ? bsOf(o.to) : "…"}</div>
   <div class="row" style="margin-top:8px"><a class="btn sm" target="_blank" rel="noopener" href="${waLink("", offerText(o))}">📤 Share on WhatsApp</a><button class="btn soft sm" data-ocp="${i}">Copy for Instagram / Facebook · कपी</button>
   <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-on="${i}" ${o.on?"checked":""} style="width:22px;height:22px">On · खुला</label><button class="btn ghost sm" data-od="${i}">✕</button></div></div>`).join("") || `<div class="empty">No offers yet · अफर छैन</div>`}
  <div class="card"><b>New offer · नयाँ अफर</b><div class="grid2"><label>Name · नाम<input id="on" placeholder="Dashain sale · दशैँ सेल"></label><label>Discount % · छुट %<input id="op" type="number" value="10"></label><label>Category · किसिम<select id="oc"><option value="">All items · सबै</option>${S.cats.map(c => `<option value="${c.k}">${esc(c.en)} · ${esc(c.ne)}</option>`).join("")}</select></label><label>From · देखि<input id="of" type="date"></label><label>To · सम्म<input id="ot" type="date"></label></div><button class="btn" id="oadd" style="margin-top:8px">Save offer · सेभ</button></div>`;
  $("#oadd").onclick = () => { const n = $("#on").value.trim(); if (!n) return toast("Give a name · नाम लेख्नुहोस्"); S.offers.push({id:P.uid("of"), name:n, pct:+$("#op").value||0, cat:$("#oc").value, from:$("#of").value, to:$("#ot").value, on:true}); P.log("Offer · अफर", n); P.save(); render(); };
  $$("[data-on]").forEach(x => x.onchange = () => { S.offers[+x.dataset.on].on = x.checked; P.save(); render(); });
  $$("[data-ocp]").forEach(x => x.onclick = () => navigator.clipboard.writeText(offerText(S.offers[+x.dataset.ocp])).then(() => toast("Copied. Paste in your post · कपी भयो, पोस्टमा टाँस्नुहोस्")).catch(() => {}));
  $$("[data-od]").forEach(x => x.onclick = async () => { if (!await ask("Delete offer? · अफर मेटाउने?", "")) return; S.offers.splice(+x.dataset.od, 1); P.save(); render(); }); };
SCREENS.online = () => { const on = S.items.filter(i => i.online && i.stock > 0);
  const cat = on.map(i => `• ${i.code} ${i.en} (${P.colEn(i.cols)}, ${i.size}) — ${rs(P.expectedPrice(i))}${i.stock <= 3 ? " — few left · केही मात्र" : ""}`).join("\n");
  view().innerHTML = `${backBtn()}<h2>Online shop · अनलाइन पसल</h2>
  <div class="card"><b>How it works now · अहिले कसरी</b><p>Customers see your posts and message you. Record their order in <b>Sales → Online orders</b>; stock goes down when you mark it Sent. · ग्राहकले सन्देश पठाउँछन्, अर्डर "Online orders" मा राख्नुहोस्, "Sent" गर्दा स्टक घट्छ।</p>
  <p class="note">Coming in the shared version (free, with didi's Gmail): a public shop link for your Instagram, TikTok and Facebook bio, where customers choose colour and size and order. Orders will arrive here by themselves and stock will match both ways. · साझा संस्करणमा सार्वजनिक पसल लिङ्क आउँछ।</p></div>
  <div class="card"><b>${on.length} items shown online · अनलाइनमा देखिने</b><p class="note">Turn items on or off from each item's page. Only photo, name, price, colours, sizes and "few left" are ever shown, never cost or stock numbers. · किनेको मूल्य र स्टक संख्या कहिल्यै देखिँदैन।</p>
  <h3>Price list to share · पठाउने मूल्यसूची</h3><textarea id="pl" style="min-height:160px">${esc(S.shop.en)} · ${esc(S.shop.ne)}\n${esc(cat)}\n\nDelivery · डेलिभरी:\n${S.delivery.map(d => `${d.area}: ${rs(d.fee)} (${d.days})`).join("\n")}\n\n${esc(S.exchange)}</textarea>
  <div class="row" style="margin-top:6px"><a class="btn" target="_blank" rel="noopener" id="plwa">Share on WhatsApp · पठाउनुहोस्</a><button class="btn soft" id="plcp">Copy · कपी</button></div></div>
  <div class="card"><b>Good practice · राम्रो अभ्यास</b><ul><li>Put the item code (PF-0001) in every post and reel · हरेक पोस्टमा कोड राख्ने</li><li>3–4 clear photos, one worn · ३–४ फोटो, एउटा लगाएर</li><li>Call COD customers before sending · COD लाई फोनमा पक्का गर्ने</li><li>Share the size chart and delivery rules · साइज चार्ट र डेलिभरी नियम</li><li>"Few left" only when true · "केही मात्र" साँचो भए मात्र</li></ul><div class="note" style="white-space:pre-line">${esc(S.sizeChart)}</div></div>`;
  $("#plwa").href = waLink("", $("#pl").value); $("#pl").oninput = () => $("#plwa").href = waLink("", $("#pl").value);
  $("#plcp").onclick = () => navigator.clipboard.writeText($("#pl").value).then(() => toast("Copied · कपी भयो")).catch(() => {}); };
/* ---------- tax & renewals ---------- */
const daysTo = ds => Math.round((new Date(ds + "T12:00:00").getTime() - new Date(AD(Date.now()) + "T12:00:00").getTime()) / 86400000);
const bsOf = ds => ds ? PF.bsLabel(new Date(ds + "T12:00:00").getTime(), false) : "—";
function taxState(t){ if (t.status === "paid") return ["ok", "✓ Paid · तिरिसकेको"]; const n = daysTo(t.due); if (n < 0) return ["out", `Overdue ${-n} days · ${P.toNe(-n)} दिन नाघ्यो`]; if (n <= 15) return ["low", `Due in ${n} days · ${P.toNe(n)} दिन बाँकी`]; return ["", `Due in ${n} days · ${P.toNe(n)} दिन बाँकी`]; }
function checkTaxes(){ if (!own() || !S.taxes) return; const tk = P.todayKey(); let n = 0;
  S.taxes.forEach(t => { if (t.status === "paid" || !t.due) return; const d = daysTo(t.due); if (d > 15 || t.lastAlert === tk) return; t.lastAlert = tk; n++;
    P.alert("tax", d < 0 ? `⚠️ ${t.name}: overdue by ${-d} days · ${P.toNe(-d)} दिन नाघ्यो` : `${t.name}: due in ${d} days (${bsOf(t.due)}) · ${P.toNe(d)} दिनभित्र तिर्नुपर्ने`); });
  if (n) { P.save(); renderBell(); } }
SCREENS.taxes = () => { const list = [...S.taxes].sort((a,b) => (a.status === "paid") - (b.status === "paid") || (a.due||"").localeCompare(b.due||""));
  view().innerHTML = `${backBtn()}<h2>Tax & renewals · कर र नवीकरण</h2><p class="note">Add every tax or renewal with its last date. The bell rings 15 days before and when it is late. Keep receipt photos here. · हरेक कर/नवीकरणको अन्तिम मिति राख्नुहोस्। १५ दिनअघि र नाघेपछि घण्टी बज्छ।</p>
  <div class="boxes">${list.map(t => { const [cls, lab] = taxState(t); return `<button class="box" data-tx="${t.id}" style="align-items:flex-start;text-align:left;gap:4px"><b>${esc(t.name)}</b><small>Last date · अन्तिम मिति: ${bsOf(t.due)}</small>${t.amount ? `<small>${rs(t.amount)}</small>` : ""}<span class="tag ${cls}">${lab}</span>${(t.photos||[]).length ? `<small>📎 ${t.photos.length} photo</small>` : ""}</button>`; }).join("")}
  <button class="box addbox" id="txadd" style="min-height:140px"><span style="font-size:40px;line-height:1">＋</span>Add tax / renewal<small>कर / नवीकरण थप्नुहोस्</small></button></div>`;
  $("#txadd").onclick = () => sheet(`<h2>Choose · छान्नुहोस्</h2><div class="list">${D.TAXT.map((x,i) => `<button class="li" data-tt="${i}" style="width:100%;border:0;background:none;text-align:left"><span class="grow"><b>${esc(x[0])}</b><br><span class="note">${esc(x[2])}</span></span></button>`).join("")}<button class="li" data-tt="-1" style="width:100%;border:0;background:none;text-align:left"><b>✏️ Other · अन्य</b></button></div>`,
    r => r.querySelectorAll("[data-tt]").forEach(b => b.onclick = () => { const x = D.TAXT[+b.dataset.tt]; taxEditor(null, x ? {name:x[0], repeat:x[1], note:x[2]} : {}); }));
  $$("[data-tx]").forEach(b => b.onclick = () => taxEditor(S.taxes.find(t => t.id === b.dataset.tx))); };
function taxEditor(t, preset){ const x = t || Object.assign({name:"", due:"", amount:"", repeat:"yearly", note:"", photos:[], status:"due"}, preset || {}); let photos = [...(x.photos||[])];
  const drawPh = r => { r.querySelector("#txph").innerHTML = photos.map((p,i) => `<div style="position:relative"><img data-img="${p}" data-tv="${i}" style="width:84px;height:100px;object-fit:cover;border-radius:8px"><button type="button" data-tdel="${i}" style="position:absolute;top:2px;right:2px;border:0;border-radius:50%;width:24px;height:24px;background:#fff">✕</button></div>`).join(""); P.fillImgs(r);
    r.querySelectorAll("[data-tdel]").forEach(b => b.onclick = () => { photos.splice(+b.dataset.tdel, 1); drawPh(r); }); r.querySelectorAll("[data-tv]").forEach(b => b.onclick = () => showQR({name:x.name, img:photos[+b.dataset.tv]})); };
  sheet(`<h2>${t ? "Tax / renewal · कर / नवीकरण" : "New · नयाँ"}</h2>
  <label>Name · नाम<input id="tn" value="${esc(x.name)}"></label>
  <div class="grid2"><label>Last date · अन्तिम मिति<input id="td" type="date" value="${esc(x.due||"")}"></label><label>Amount · रकम<input id="ta" type="number" value="${x.amount||""}"></label></div>
  <div class="note" id="tdbs">${x.due ? "नेपाली मिति: " + bsOf(x.due) : ""}</div>
  <label>Repeats · दोहोरिने<select id="tr"><option value="none" ${x.repeat==="none"?"selected":""}>Once · एकपटक</option><option value="monthly" ${x.repeat==="monthly"?"selected":""}>Every month · हरेक महिना</option><option value="yearly" ${x.repeat==="yearly"?"selected":""}>Every year · हरेक वर्ष</option></select></label>
  <label>Note · टिप्पणी<input id="tno" value="${esc(x.note||"")}"></label>
  <b class="note">Receipt / document photos · रसिद / कागजातको फोटो</b><div class="row" id="txph" style="gap:6px;margin:6px 0"></div>
  <label class="btn soft sm" style="display:inline-flex;align-items:center">📷 Add photo · फोटो थप्नुहोस्<input type="file" accept="image/*" multiple id="tpf" hidden></label>
  ${x.status === "paid" ? `<div class="tag ok" style="margin-top:8px">✓ Paid on · तिरेको मिति: ${x.paidOn ? PF.bsLabel(x.paidOn, false) : ""}</div>` : ""}
  <div class="err" id="te" style="color:#b00020"></div>
  <button class="btn full" id="tsave" style="margin-top:10px">Save · सेभ</button>
  ${t && x.status !== "paid" ? `<button class="btn green full" id="tpaid" style="margin-top:8px">✓ Mark as paid · तिरेँ</button>` : ""}
  ${t ? `<button class="btn ghost full" id="tdel" style="margin-top:8px">Delete · मेटाउनुहोस्</button>` : ""}`, r => { drawPh(r);
    r.querySelector("#td").onchange = e => r.querySelector("#tdbs").textContent = e.target.value ? "नेपाली मिति: " + bsOf(e.target.value) : "";
    r.querySelector("#tpf").onchange = async e => { for (const f of [...e.target.files]) { const d = await P.shrink(f, 1200); if (d) photos.push(await P.putImg(d)); } drawPh(r); };
    const collect = () => { const name = r.querySelector("#tn").value.trim(), due = r.querySelector("#td").value; if (!name || !due) { r.querySelector("#te").textContent = "Name and last date needed · नाम र अन्तिम मिति चाहिन्छ"; return null; }
      const o = t || {id:P.uid("tx"), status:"due"}; Object.assign(o, {name, due, amount:+r.querySelector("#ta").value || 0, repeat:r.querySelector("#tr").value, note:r.querySelector("#tno").value.trim(), photos}); if (!t) S.taxes.push(o); return o; };
    r.querySelector("#tsave").onclick = () => { const o = collect(); if (!o) return; P.log("Tax saved · कर सेभ", o.name); P.save(); closeSheet(); toast("✓ Saved · सेभ भयो"); render(); checkTaxes(); };
    const pd = r.querySelector("#tpaid"); if (pd) pd.onclick = () => { const o = collect(); if (!o) return; o.status = "paid"; o.paidOn = Date.now();
      if (o.amount) S.expenses.push({id:P.uid("ex"), t:Date.now(), cat:"tax", amt:o.amount, pay:"cash", note:o.name, by:P.whoName()});
      if (o.repeat !== "none") { const d = new Date(o.due + "T12:00:00"); if (o.repeat === "monthly") d.setMonth(d.getMonth() + 1); else d.setFullYear(d.getFullYear() + 1);
        S.taxes.push({id:P.uid("tx"), name:o.name, due:AD(d.getTime()), amount:o.amount, repeat:o.repeat, note:o.note, photos:[], status:"due"}); }
      P.log("Tax paid · कर तिरियो", o.name); P.save(); closeSheet(); toast(o.repeat !== "none" ? "✓ Paid. Next one added · अर्को पनि थपियो" : "✓ Paid · तिरियो"); render(); };
    const dl = r.querySelector("#tdel"); if (dl) dl.onclick = async () => { if (!await ask("Delete? · मेटाउने?", esc(t.name))) return; S.taxes = S.taxes.filter(y => y !== t); P.save(); closeSheet(); render(); }; }); }
SCREENS.legal = () => { view().innerHTML = `${backBtn()}<h2>Legal · कानुन</h2><div class="warnbox">${esc(D.LEGAL_NOTE)}</div>
  ${S.legal.map((l,i) => `<details class="card" ${i<2?"open":""}><summary><b>${esc(l.t)}</b></summary><p style="white-space:pre-line">${esc(l.b)}</p>${own() ? `<button class="btn soft sm" data-le="${i}">Edit · सच्याउनुहोस्</button>` : ""}</details>`).join("")}
  ${own() ? `<button class="btn" id="ladd">+ Add a point · बुँदा थप्नुहोस्</button>` : ""}`;
  const edit = (i) => { const l = i == null ? {t:"", b:""} : S.legal[i]; sheet(`<h2>Legal point · कानुनी बुँदा</h2><label>Title · शीर्षक<input id="lt" value="${esc(l.t)}"></label><label>Details · विवरण<textarea id="lb" style="min-height:160px">${esc(l.b)}</textarea></label><div class="row" style="margin-top:8px"><button class="btn" id="ls">Save · सेभ</button>${i != null ? `<button class="btn ghost" id="ld">Delete · मेटाउनुहोस्</button>` : ""}</div>`, r => { r.querySelector("#ls").onclick = () => { const v = {t:r.querySelector("#lt").value.trim(), b:r.querySelector("#lb").value.trim()}; if (!v.t) return; if (i == null) S.legal.push(v); else S.legal[i] = v; P.save(); closeSheet(); render(); }; const d = r.querySelector("#ld"); if (d) d.onclick = () => { S.legal.splice(i,1); P.save(); closeSheet(); render(); }; }); };
  $$("[data-le]").forEach(b => b.onclick = () => edit(+b.dataset.le)); const a = $("#ladd"); if (a) a.onclick = () => edit(null); };
const DOCNAMES = ["PAN · प्यान","Firm registration · फर्म दर्ता","Municipality · नगरपालिका","Tax receipt · कर रसिद","Rent agreement · भाडा सम्झौता","Citizenship · नागरिकता","Bank · बैंक","Other · अन्य"];
SCREENS.docs = () => { view().innerHTML = `${backBtn()}<h2>Documents · कागजात</h2><p class="note">Keep every paper here: PAN, registration, municipality, tax receipts, rent agreement… One document can have many pages (front and back). Tap to see it big. Everything saves by itself. · सबै कागजात यहाँ राख्नुहोस्। एउटै कागजातमा धेरै पेज राख्न मिल्छ। थिचे ठूलो देखिन्छ। आफैँ सेभ हुन्छ।</p>
  <div class="boxes">${S.docs.map(d => `<button class="box" data-doc="${d.id}" style="gap:4px">${d.pages && d.pages[0] ? `<img data-img="${d.pages[0]}" alt="" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px">` : `<span style="font-size:40px">📄</span>`}<b>${esc(d.name)}</b><small>${(d.pages||[]).length} page · पेज · ${PF.bsLabel(d.t,false)}</small></button>`).join("")}
   <button class="box addbox" id="dadd" style="min-height:200px"><span style="font-size:44px;line-height:1">＋</span>Add document<small>कागजात थप्नुहोस्</small></button></div>
  <div class="note" style="margin-top:8px">✓ ${S.docs.length} documents saved automatically · ${P.toNe(S.docs.length)} वटा कागजात आफैँ सेभ भएका</div>`;
  $("#dadd").onclick = () => docAdd(null);
  $$("[data-doc]").forEach(b => b.onclick = () => docView(b.dataset.doc)); };
function docAdd(doc){ let name = doc ? doc.name : "";
  sheet(`<h2>${doc ? "Add page · पेज थप्नुहोस्" : "New document · नयाँ कागजात"}</h2>
  ${doc ? `<p><b>${esc(doc.name)}</b></p>` : `<label>Name · नाम<input id="dn" placeholder="PAN · प्यान"></label><div class="row" style="gap:6px;margin:8px 0">${DOCNAMES.map(n => `<button type="button" class="btn soft sm" data-dn="${esc(n)}" style="min-height:32px">${esc(n)}</button>`).join("")}</div>`}
  <div class="grid2"><label class="box" style="min-height:110px"><span style="font-size:34px">📷</span>Take photo<small>फोटो खिच्नुहोस्</small><input type="file" accept="image/*" capture="environment" id="dcam" hidden></label>
  <label class="box" style="min-height:110px"><span style="font-size:34px">🖼️</span>From gallery<small>ग्यालरीबाट (धेरै पेज)</small><input type="file" accept="image/*" multiple id="dgal" hidden></label></div>`, r => {
    r.querySelectorAll("[data-dn]").forEach(b => b.onclick = () => { r.querySelector("#dn").value = b.dataset.dn; });
    const add = async files => { const pages = []; for (const f of files) { const d = await P.shrink(f, 1400); if (d) pages.push(await P.putImg(d)); } if (!pages.length) return;
      if (doc) { doc.pages = (doc.pages||[]).concat(pages); P.log("Document page added · पेज थपियो", doc.name); P.save(); closeSheet(); docView(doc.id); }
      else { const n = (r.querySelector("#dn").value.trim()) || "Document · कागजात"; const nd = {id:P.uid("dc"), name:n, pages, t:Date.now()}; S.docs.unshift(nd); P.log("Document added · कागजात थपियो", n); P.save(); closeSheet(); render(); toast(`✓ ${n} saved · सेभ भयो`); } };
    r.querySelector("#dcam").onchange = e => add([...e.target.files]); r.querySelector("#dgal").onchange = e => add([...e.target.files]); }); }
function docView(id){ const d = S.docs.find(x => x.id === id); if (!d) return;
  sheet(`<label>Name · नाम<input id="dvn" value="${esc(d.name)}"></label>
  <div class="boxes" style="margin-top:10px">${(d.pages||[]).map((p,i) => `<div class="box" style="gap:6px"><img data-img="${p}" data-pv="${i}" alt="" style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:8px;cursor:zoom-in"><small>Page · पेज ${i+1}</small><button class="btn ghost sm" data-px="${i}">✕ Remove · हटाउनुहोस्</button></div>`).join("")}
   <button class="box addbox" id="dpadd" style="min-height:160px"><span style="font-size:40px;line-height:1">＋</span>Add page<small>पेज थप्नुहोस्</small></button></div>
  <button class="btn ghost full" id="ddel" style="margin-top:10px">Delete document · कागजात मेटाउनुहोस्</button>`, r => {
    r.querySelector("#dvn").onchange = e => { d.name = e.target.value.trim() || d.name; P.save(); toast("✓ Saved · सेभ भयो"); if (cur[0] === "docs") render(); };
    r.querySelectorAll("[data-pv]").forEach(x => x.onclick = () => showQR({name:d.name + " · " + (+x.dataset.pv + 1), img:d.pages[+x.dataset.pv]}));
    r.querySelectorAll("[data-px]").forEach(x => x.onclick = async () => { if (!await ask("Remove page? · पेज हटाउने?", "")) return docView(id); d.pages.splice(+x.dataset.px, 1); P.save(); docView(id); if (cur[0] === "docs") render(); });
    r.querySelector("#dpadd").onclick = () => docAdd(d);
    r.querySelector("#ddel").onclick = async () => { if (!await ask("Delete document? · कागजात मेटाउने?", esc(d.name))) return docView(id); S.docs = S.docs.filter(x => x !== d); P.save(); render(); }; }); }
/* ---------- help ---------- */
SCREENS.help = () => { const H = [
 ["Quick start · छिटो सुरुवात", "1. Settings → Shop details: check name, address, PAN. · पसलको विवरण जाँच्नुहोस्।\n2. Settings → QR codes: photograph your eSewa, Fonepay, Khalti and bank QR. · QR को फोटो हाल्नुहोस्।\n3. Staff: add staff names. · स्टाफको नाम थप्नुहोस्।\n4. Add stock by speaking or photos. · बोलेर वा फोटोबाट सामान थप्नुहोस्।\n5. Sell by speaking or tap Sell. · बोलेर वा Sell थिचेर बेच्नुहोस्।"],
 ["Selling · बेच्ने", "Say: \"रातो भेस्ट L २२०० मा बेचें\", or open Stock and tap Sell. Choose payment: Cash, eSewa, Fonepay, Khalti, Bank or Credit. For QR, tap Show QR and let the customer scan. Send the bill on WhatsApp if the customer wants. · बोलेर वा Sell थिचेर बेच्नुहोस्। भुक्तानीको तरिका छान्नुहोस्।"],
 ["Price warning · मूल्य चेतावनी", "If the price is not the set price, the phone rings and asks: intended or mistake? 'Yes, intended' saves and tells the owner; 'No, correct it' lets you fix it. · तोकिएको भन्दा फरक मूल्यमा घण्टी बज्छ र सोध्छ।"],
 ["Adding stock · सामान थप्ने", "Say several sizes in one sentence: \"नयाँ रातो भेस्ट लार्ज १० वटा २००० मा, मिडियम ५ वटा १५०० मा ल्याएँ, २८०० मा बेच्ने\". Each size becomes its own item. Empty boxes blink yellow; fill them now or later from Home → items with empty fields. · एकै वाक्यमा धेरै साइज भन्न मिल्छ। खाली ठाउँ झिमझिम गर्छ।"],
 ["New category · नयाँ किसिम", "If you say an item the app doesn't know, it asks to create it. Or Add stock → + New category. Rename or delete in Settings → Categories. · नचिनेको सामान भन्दा नयाँ किसिम बनाउने कि भनेर सोध्छ।"],
 ["Finding items · सामान खोज्ने", "Stock → tap Category, Colour, For or Size; all choices show as boxes. Search by name or code, or Scan a label. · बटन थिच्दा सबै विकल्प बाकसमा देखिन्छन्।"],
 ["Sales and purchases by date · मितिअनुसार", "Sales and Purchases open as Year → Month → Day, with Nepali date, weekday, time and who did it. · वर्ष → महिना → दिन।"],
 ["Returns · फिर्ता", "Sales → find the sale → ↩️. Choose Exchange (stock comes back) or Refund. · ↩️ थिचेर साटफेर वा पैसा फिर्ता।"],
 ["Credit (Udharo) · उधारो", "Choose 'Credit' when selling and type the customer's name. Accounts → Credit shows who owes money; send a WhatsApp reminder or record a payment. · उधारोमा ग्राहकको नाम लेख्नुहोस्।"],
 ["Cash closing · नगद मिलान", "Every evening: Accounts → Cash closing. Count the cash in the drawer and type it. The app shows if anything is missing. · साँझ गल्लाको नगद गनेर लेख्नुहोस्।"],
 ["Staff · स्टाफ", "More → Staff → ＋ Add staff: name, photo, phone, address, start date, salary, username and a 4-digit PIN. Staff open the app, tap the Staff tab, and log in with their own username and PIN. 'Left job' stops them on every phone. · स्टाफ थप्ने, आफ्नै PIN दिने, 'काम छोडेको' गर्दा एप बन्द हुन्छ।"],
 ["Leave & salary · बिदा र तलब", "Open a staff → add leave (from–to). For each leave choose Cut or Don't cut. The salary box shows leave cut, advance and what to pay. Tap Pay salary; it is also saved as an expense. · बिदा, पेस्की र दिनुपर्ने तलब आफैँ हिसाब हुन्छ।"],
 ["Shared data (all phones) · साझा डाटा", "Settings → Shared data → paste the Google Sheet Web app link → Connect. Then send the shop link to staff. Every sale on any phone lowers the same stock. · सबै मोबाइलमा एउटै स्टक।"],
 ["New phone for staff · स्टाफको नयाँ मोबाइल", "With shared data: staff log in and you tap Approve on the 🔔 message. Without it: they send a code like D-AB12CD; Settings → Phones → type the code → give the PIN. · Approve थिच्ने, वा कोड लिएर PIN दिने।"],
 ["Tax & renewals · कर र नवीकरण", "More → Tax & renewals → ＋ Add. Put the last date and receipt photos. The bell rings 15 days before and when late. Tap 'Mark as paid' and the next one is made by itself. · अन्तिम मिति राख्ने, घण्टी आफैँ बज्छ।"],
 ["Forgot password · पासवर्ड बिर्सिँदा", "On the login screen tap 'Forgot password', type a saved phone or Gmail, send yourself the code, then log in with it. Change it in Settings. · दर्ता भएको फोन वा Gmail बाट।"],
 ["Backup · ब्याकअप", "Data lives on this phone. Settings → Backup → 'Download backup' once a week and keep the file in Google Drive. To move to a new phone, use 'Restore backup'. · हप्तामा एकपटक ब्याकअप लिनुहोस्।"],
 ["Problems · समस्या", "Mic not working: allow microphone, or use the 🎤 on the keyboard. App looks translated: Chrome ⋮ → Translate → Show original. Update banner: tap Update. Nothing saves: check the phone has free space. · माइक नचले किबोर्डको माइक।"],
 ["Privacy · गोपनीयता", "Staff never see cost, profit, accounts, customers' list or settings. Every change is kept in History. Customer numbers are only used to send them messages you choose. · स्टाफले नाफा र हिसाब देख्दैन।"]];
  view().innerHTML = `${backBtn()}<h2>Help · मद्दत</h2>${S.help.video ? `<a class="btn full" style="display:flex;justify-content:center;text-decoration:none;margin-bottom:10px" href="${esc(S.help.video)}" target="_blank" rel="noopener">▶ Tutorial video · ट्युटोरियल भिडियो</a>` : ""}
  ${H.map((h,i) => `<details class="card" ${i===0?"open":""}><summary><b>${h[0]}</b></summary><p style="white-space:pre-line">${h[1]}</p></details>`).join("")}
  <div class="card"><b>Contact · सम्पर्क</b><div>${esc(S.help.contact || "Add a help phone in Settings · सेटिङमा सम्पर्क नम्बर हाल्नुहोस्")}</div></div>
  ${own() ? `<div class="card"><b>Practise · अभ्यास</b><p class="note">Load sample items and sales to try the app; remove them before real use. · नमुना डाटा राखेर अभ्यास गर्नुहोस्, पछि हटाउनुहोस्।</p><div class="row"><button class="btn soft" id="sample">Load sample data · नमुना राख्नुहोस्</button><button class="btn ghost" id="unsample">Remove sample data · नमुना हटाउनुहोस्</button></div></div>` : ""}
  <div class="note">Version · संस्करण ${D.VERSION}</div>`;
  const s1 = $("#sample"); if (s1) { s1.onclick = loadSample; $("#unsample").onclick = () => { const ids = new Set(S.items.filter(i => i.sample).map(i => i.id)); S.items = S.items.filter(i => !i.sample); S.sales = S.sales.filter(s => !ids.has(s.item)); S.purchases = S.purchases.filter(p => !ids.has(p.item)); S.customers = S.customers.filter(c => !c.sample); S.credit = S.credit.filter(c => S.customers.some(x => x.id === c.cust)); P.save(); toast("Sample removed · नमुना हटाइयो"); render(); }; } };
function loadSample(){ const rnd = (() => { let s = 7; return () => (s = s*16807 % 2147483647) / 2147483647; })();
  const SM = [["vest","women",["red"],"L",1400,2200],["vest","women",["rani"],"M",1400,2200],["jacket","women",["wine"],"L",2800,4200],["sweater","women",["red","black"],"Free",1600,2600],["kurta","women",["yellow"],"M",1000,1600],["kurta","women",["white","yellow"],"L",1000,1600],["saree","women",["pink","orange"],"Free",1300,2200],["tshirt","men",["black"],"L",450,850],["jacket","men",["black"],"XL",2500,3800],["frock","kids",["pink"],"4-5 yrs",750,1350],["sweater","kids",["red"],"4-5 yrs",600,1100],["inner","kids",["white"],"4-5 yrs",150,300]];
  const now = Date.now();
  SM.forEach(r => { const c = P.cat(r[0]), it = {id:P.uid("it"), code:P.nextCode(), cat:r[0], for:r[1], cols:r[2], size:r[3], cost:r[4], price:r[5], en:(r[1]==="kids"?"Kids ":"") + c.en, ne:(r[1]==="kids"?"बच्चाको ":"") + c.ne, sup:"New Road", photos:[], stock:25, bought:25, low:null, online:true, added:now - 300*86400000, sample:true};
    S.items.push(it); S.purchases.push({id:P.uid("pu"), t:it.added, item:it.id, qty:25, cost:it.cost, sup:"New Road", by:P.ownerName(), credit:false});
    for (let d = 300; d > 0; d -= 3) { const t = now - d*86400000, m = P.toBS(t).m, winter = [7,8,9,10].includes(m); const w = ["vest","jacket","sweater"].includes(r[0]) ? (winter ? .8 : .05) : r[0] === "inner" ? .5 : .3;
      if (rnd() < w && it.stock > 2) { const p = rnd() < .15 ? it.price - 200 : it.price; S.sales.push({id:P.uid("sa"), t, item:it.id, qty:1, price:p, cost:it.cost, setPrice:it.price, pay:["cash","esewa","fonepay","cash"][Math.floor(rnd()*4)], cust:null, by:[P.ownerName(),"Sita","Ram"][Math.floor(rnd()*3)], role:"owner", flagged:p !== it.price}); it.stock--; } } });
  const cu = {id:P.uid("cu"), name:"Sample customer · नमुना ग्राहक", phone:"", balance:2200, visits:3, sample:true}; S.customers.push(cu); S.credit.push({id:P.uid("cr"), t:now, cust:cu.id, amt:2200, kind:"sale"});
  P.save(); toast("Sample loaded · नमुना राखियो"); render(); }

/* ================= SETTINGS ================= */
SCREENS.settings = () => { view().innerHTML = `${backBtn()}<h2>Settings · सेटिङ</h2><div class="boxes">
  ${[["setsync","☁️ Shared data","साझा डाटा (सबै मोबाइल)"],["setshop","🏪 Shop details","पसलको विवरण"],["setlogin","🔑 Logins & Gmail","लगइन र Gmail"],["setphones","📱 Phones & approvals","फोन र अनुमति"],["setqr","▦ QR codes","QR कोड"],["setcats","🗂️ Categories","किसिम"],["setcols","🎨 Colours","रङ"],["setsocial","🌐 Social media","सामाजिक सञ्जाल"],["setdel","🚚 Delivery & rules","डेलिभरी र नियम"],["setopts","🔧 Options","विकल्पहरू"],["setbackup","💾 Backup & export","ब्याकअप"],["setver","⬆️ Version & update","संस्करण र अपडेट"]].map(x => `<button class="box" data-go="${x[0]}">${x[1]}<small>${x[2]}</small></button>`).join("")}</div>`; };
const field = (id, en, ne, val, type="text") => `<label>${en} · ${ne}<input id="${id}" type="${type}" value="${esc(val ?? "")}"></label>`;
SCREENS.setshop = () => { const s = S.shop; view().innerHTML = `${backBtn()}<h2>Shop details · पसलको विवरण</h2><div class="card">${field("a","Name (English)","अङ्ग्रेजी नाम",s.en)}${field("b","Name (Nepali)","नेपाली नाम",s.ne)}${field("c","Tagline","विवरण",s.tagline)}${field("d","Address","ठेगाना",s.address)}${field("e","PAN number","प्यान नम्बर",s.pan)}${field("f","Shop phone","पसलको फोन",s.phone)}${field("g","Help contact","सहयोग सम्पर्क",S.help.contact)}${field("h","Tutorial video link","ट्युटोरियल भिडियो लिङ्क",S.help.video)}
  <label>Size chart · साइज चार्ट<textarea id="i">${esc(S.sizeChart)}</textarea></label><button class="btn" id="sv" style="margin-top:10px">Save · सेभ</button></div>`;
  $("#sv").onclick = () => { Object.assign(S.shop, {en:$("#a").value.trim(), ne:$("#b").value.trim(), tagline:$("#c").value.trim(), address:$("#d").value.trim(), pan:$("#e").value.trim(), phone:$("#f").value.trim()}); S.help.contact = $("#g").value.trim(); S.help.video = $("#h").value.trim(); S.sizeChart = $("#i").value; P.log("Shop details · पसल विवरण", ""); P.save(); toast("Saved · सेभ भयो"); }; };
SCREENS.setlogin = () => { view().innerHTML = `${backBtn()}<h2>Logins & Gmail · लगइन र Gmail</h2><div class="card"><b>Owner · मालिक</b>${field("on","Owner name (shown on records)","मालिकको नाम (रेकर्डमा देखिने)",P.ownerName())}${field("ou","Username","नाम",S.login.owner.u)}${field("op","Password","पासवर्ड",S.login.owner.p)}<p class="note">The owner can also log in with any saved phone number. · दर्ता भएको फोन नम्बरले पनि लगइन हुन्छ।</p></div>
  <div class="card"><b>Staff · स्टाफ</b><p class="note">Each staff has their own username and PIN. Set them in More → Staff. · हरेक स्टाफको आफ्नै नाम र PIN हुन्छ, थप → स्टाफमा राख्नुहोस्।</p><button class="btn soft sm" data-go="staff">🧑‍💼 Open Staff · स्टाफ खोल्नुहोस्</button></div>
  <div class="card"><b>Fill your Gmail · आफ्नो Gmail हाल्नुहोस्</b>${field("em","Gmail","Gmail",S.email,"email")}<p class="note">Used for "forgot password" and, in the shared version, for orders and alerts. · पासवर्ड बिर्सिँदा र साझा संस्करणमा प्रयोग हुन्छ।</p></div>
  <button class="btn" id="sv">Save · सेभ</button> <span class="note" id="msg"></span>`;
  $("#sv").onclick = () => { const ou = $("#ou").value.trim(); if (!ou || $("#op").value.length < 4) { $("#msg").textContent = "Username and a password of 4+ letters · नाम र ४+ अक्षरको पासवर्ड"; return; }
    S.ownerName = $("#on").value.trim() || P.ownerName(); S.login.owner = {u:ou, p:$("#op").value}; S.email = $("#em").value.trim(); P.log("Logins changed · लगइन फेरियो", ""); P.save(); $("#msg").textContent = "Saved · सेभ भयो ✓"; $("#who").innerHTML = "Owner · मालिक<br>" + esc(P.ownerName()); }; };
SCREENS.setphones = () => { view().innerHTML = `${backBtn()}<h2>Phones & approvals · फोन र अनुमति</h2><div class="card"><b>Phones that approve new phones · अनुमति दिने फोन</b>${S.phones.map((p,i) => `<div class="row" style="margin-top:6px"><input data-ph="${i}" value="${esc(p)}" inputmode="tel" style="flex:1"><button class="btn soft sm" data-pd="${i}">✕</button></div>${p.replace(/\D/g,"").length !== 10 ? `<div class="note neg">Check: Nepali mobiles have 10 digits · १० अङ्क हुनुपर्छ</div>` : ""}`).join("")}<button class="btn soft sm" id="pa" style="margin-top:8px">+ Add number · नम्बर थप्नुहोस्</button></div>
  <div class="card"><b>Approve a phone · मोबाइललाई अनुमति</b><input id="dc" placeholder="D-XXXXXX" autocapitalize="characters" style="margin-top:6px"><button class="btn" id="mk" style="margin-top:8px">Make PIN · PIN बनाउनुहोस्</button><div id="pin"></div></div>
  <div class="card list"><b>Allowed phones · अनुमति पाएका</b>${S.devices.map((d,i) => `<div class="li"><span class="grow">${esc(d.name || (d.role === "owner" ? "Owner · मालिक" : "Staff · स्टाफ"))} · ${esc(d.id)}<br><span class="note">${d.status === "blocked" ? "⛔ blocked · बन्द" : d.status === "pending" ? "⏳ waiting · पर्खँदै" : "✅ allowed · अनुमति"} · ${PF.bsLabel(d.t,false)} ${esc(d.note||"")}${d.id === devId() ? " · this phone · यो मोबाइल" : ""}</span></span>${d.id !== devId() ? (d.status !== "approved" ? `<button class="btn green sm" data-dok2="${i}">Approve</button>` : `<button class="btn ghost sm" data-dbl2="${i}">Block</button>`) + `<button class="btn soft sm" data-dr="${i}">✕</button>` : ""}</div>`).join("")}</div>`;
  $$("[data-ph]").forEach(x => x.onchange = () => { S.phones[+x.dataset.ph] = x.value.trim(); P.save(); render(); });
  $$("[data-pd]").forEach(x => x.onclick = () => { S.phones.splice(+x.dataset.pd, 1); P.save(); render(); });
  $("#pa").onclick = () => { S.phones.push(""); P.save(); render(); };
  $("#mk").onclick = () => { const c = $("#dc").value.trim().toUpperCase(); if (!/^D-[A-Z0-9]{6}$/.test(c)) return $("#pin").innerHTML = `<div class="note neg">Code looks like D-AB12CD · कोड यस्तो हुन्छ</div>`; P.log("PIN made · PIN बनाइयो", c); P.save(); $("#pin").innerHTML = `<div class="warnbox" style="margin-top:8px">Give this PIN · यो PIN दिनुहोस्: <b style="font-size:28px;letter-spacing:.12em">${pinFor(c)}</b></div>`; };
  $$("[data-dr]").forEach(x => x.onclick = () => { const d = S.devices.splice(+x.dataset.dr, 1)[0]; P.log("Phone removed · मोबाइल हटाइयो", d.id); P.save(); render(); });
  $$("[data-dok2]").forEach(x => x.onclick = () => { S.devices[+x.dataset.dok2].status = "approved"; P.save(); render(); });
  $$("[data-dbl2]").forEach(x => x.onclick = () => { S.devices[+x.dataset.dbl2].status = "blocked"; P.save(); render(); }); };
SCREENS.setqr = () => { const NAMES = ["eSewa","Fonepay","Khalti","Bank · बैंक","Other · अन्य"];
  view().innerHTML = `${backBtn()}<h2>QR codes · QR कोड</h2><p class="note">Tap <b>＋ Add QR</b> to add eSewa, Fonepay, Khalti or any bank QR. Tap a QR to see it big. Everything saves by itself. · <b>＋ Add QR</b> थिचेर QR थप्नुहोस्। QR थिचे ठूलो देखिन्छ। सबै आफैँ सेभ हुन्छ।</p>
  <div class="boxes">${S.qrs.map((q,i) => `<div class="box" style="gap:6px"><img data-img="${q.img}" data-qv="${i}" alt="" style="width:100%;aspect-ratio:1;object-fit:contain;background:#fff;border-radius:8px;cursor:zoom-in">
   <input data-qn="${i}" value="${esc(q.name)}" style="text-align:center;font-weight:700">
   <div class="row" style="justify-content:center;gap:4px">${NAMES.slice(0,4).map(n => `<button class="btn soft sm" data-qs="${i}" data-v="${esc(n)}" style="min-height:30px;padding:2px 6px;font-size:12px">${esc(n.split(" ·")[0])}</button>`).join("")}</div>
   <button class="btn ghost sm" data-qd="${i}">Remove · हटाउनुहोस्</button></div>`).join("")}
   <button class="box addbox" id="qadd" style="min-height:180px"><span style="font-size:44px;line-height:1">＋</span>Add QR<small>QR थप्नुहोस्</small></button></div>
  <div class="note" style="margin-top:8px">✓ ${S.qrs.length} QR saved automatically · ${P.toNe(S.qrs.length)} वटा QR आफैँ सेभ भएका छन्</div>`;
  const add = async files => { let n = 0; for (const f of files) { const d = await P.shrink(f, 1000); if (!d) continue; const used = S.qrs.map(q => q.name);
      S.qrs.push({name: NAMES.find(x => !used.includes(x)) || ("QR " + (S.qrs.length + 1)), img: await P.putImg(d)}); n++; }
    if (n) { P.log("QR added · QR थपियो", String(n)); P.save(); closeSheet(); render(); toast(`✓ ${n} QR saved · सेभ भयो`); } };
  $("#qadd").onclick = () => sheet(`<h2>Add QR · QR थप्नुहोस्</h2><div class="grid2"><label class="box" style="min-height:110px"><span style="font-size:34px">📷</span>Take photo<small>फोटो खिच्नुहोस्</small><input type="file" accept="image/*" capture="environment" id="qcam" hidden></label>
    <label class="box" style="min-height:110px"><span style="font-size:34px">🖼️</span>From gallery<small>ग्यालरीबाट (धेरै एकैचोटि)</small><input type="file" accept="image/*" multiple id="qgal" hidden></label></div>`,
    r => { r.querySelector("#qcam").onchange = e => add([...e.target.files]); r.querySelector("#qgal").onchange = e => add([...e.target.files]); });
  $$("[data-qv]").forEach(x => x.onclick = () => showQR(S.qrs[+x.dataset.qv]));
  $$("[data-qn]").forEach(x => x.onchange = () => { S.qrs[+x.dataset.qn].name = x.value.trim() || "QR"; P.save(); toast("✓ Saved · सेभ भयो"); });
  $$("[data-qs]").forEach(x => x.onclick = () => { S.qrs[+x.dataset.qs].name = x.dataset.v; P.save(); render(); toast("✓ Saved · सेभ भयो"); });
  $$("[data-qd]").forEach(x => x.onclick = async () => { if (!await ask("Remove QR? · QR हटाउने?", esc(S.qrs[+x.dataset.qd].name))) return; const q = S.qrs.splice(+x.dataset.qd, 1)[0]; P.delImg(q.img); P.save(); render(); }); };
SCREENS.setcats = () => { view().innerHTML = `${backBtn()}<h2>Categories · किसिम</h2><button class="btn" id="nc">+ New category · नयाँ किसिम</button><div class="boxes" style="margin-top:10px">${S.cats.map((c,i) => `<button class="box" data-ce="${i}">${esc(c.en)}<small>${esc(c.ne)} · ${S.items.filter(x => x.cat === c.k).length}</small></button>`).join("")}</div>`;
  $("#nc").onclick = () => catEditor(); $$("[data-ce]").forEach(b => b.onclick = () => catEditor(S.cats[+b.dataset.ce])); };
SCREENS.setcols = () => { view().innerHTML = `${backBtn()}<h2>Colours · रङ</h2><div class="card"><div class="grid2"><label>Name (English)<input id="ce"></label><label>नाम (Nepali)<input id="cn"></label><label>Colour · रङ<input id="ch" type="color" value="#c8102e" style="height:46px"></label></div><button class="btn" id="ca" style="margin-top:8px">+ Add colour · रङ थप्नुहोस्</button></div>
  <div class="boxes">${S.cols.map((c,i) => `<div class="box"><span class="sw" style="background:${c.hex}"></span>${esc(c.en)}<small>${esc(c.ne)}</small>${S.items.some(x => (x.cols||[]).includes(c.k)) ? "" : `<button class="btn soft sm" data-cd="${i}">✕</button>`}</div>`).join("")}</div>`;
  $("#ca").onclick = () => { const en = $("#ce").value.trim(), ne = $("#cn").value.trim(); if (!en && !ne) return; S.cols.push({k:"k"+Date.now().toString(36), en:en||ne, ne:ne||en, hex:$("#ch").value, words:(en + " " + ne).toLowerCase()}); P.save(); render(); };
  $$("[data-cd]").forEach(x => x.onclick = () => { S.cols.splice(+x.dataset.cd, 1); P.save(); render(); }); };
SCREENS.setsocial = () => { view().innerHTML = `${backBtn()}<h2>Social media · सामाजिक सञ्जाल</h2><p class="note">Add any platform, now or in future. · जुनसुकै प्लेटफर्म थप्न मिल्छ।</p><div class="card">${S.socials.map((s,i) => `<div class="grid2" style="margin-bottom:6px"><input data-sn="${i}" value="${esc(s.name)}" placeholder="Name · नाम"><div class="row"><input data-su="${i}" value="${esc(s.url)}" placeholder="Link or number · लिङ्क वा नम्बर" style="flex:1"><button class="btn soft sm" data-sd="${i}">✕</button></div></div>`).join("")}<button class="btn soft" id="sa">+ Add platform · थप्नुहोस्</button></div>
  <div class="card list">${S.socials.filter(s => s.url).map(s => `<div class="li"><span class="grow"><b>${esc(s.name)}</b></span><a class="btn soft sm" target="_blank" rel="noopener" href="${/^https?:/.test(s.url) ? esc(s.url) : /^\d/.test(s.url) ? waLink(s.url,"") : "#"}">Open · खोल्नुहोस्</a></div>`).join("")}</div>`;
  $$("[data-sn]").forEach(x => x.onchange = () => { S.socials[+x.dataset.sn].name = x.value.trim(); P.save(); });
  $$("[data-su]").forEach(x => x.onchange = () => { S.socials[+x.dataset.su].url = x.value.trim(); P.save(); render(); });
  $$("[data-sd]").forEach(x => x.onclick = () => { S.socials.splice(+x.dataset.sd, 1); P.save(); render(); });
  $("#sa").onclick = () => { S.socials.push({name:"", url:""}); P.save(); render(); }; };
SCREENS.setdel = () => { view().innerHTML = `${backBtn()}<h2>Delivery & rules · डेलिभरी र नियम</h2><div class="card"><b>Delivery · डेलिभरी</b>${S.delivery.map((d,i) => `<div class="card" style="margin-top:6px"><input data-da="${i}" value="${esc(d.area)}" placeholder="Area · ठाउँ"><div class="grid2" style="margin-top:6px"><input data-df="${i}" type="number" value="${d.fee}" placeholder="Fee · शुल्क"><input data-dd="${i}" value="${esc(d.days)}" placeholder="Days · दिन"></div><button class="btn soft sm" data-dx="${i}" style="margin-top:6px">Remove · हटाउनुहोस्</button></div>`).join("")}<button class="btn soft" id="da">+ Add area · ठाउँ थप्नुहोस्</button></div>
  <div class="card"><b>Exchange & return rule · साटफेर नियम</b><textarea id="ex" style="min-height:110px">${esc(S.exchange)}</textarea><button class="btn" id="exs" style="margin-top:8px">Save · सेभ</button></div>`;
  const upd = (attr, key, num) => $$(`[${attr}]`).forEach(x => x.onchange = () => { S.delivery[+x.getAttribute(attr)][key] = num ? +x.value||0 : x.value.trim(); P.save(); });
  upd("data-da","area"); upd("data-df","fee",true); upd("data-dd","days");
  $$("[data-dx]").forEach(x => x.onclick = () => { S.delivery.splice(+x.dataset.dx, 1); P.save(); render(); });
  $("#da").onclick = () => { S.delivery.push({area:"", fee:0, days:""}); P.save(); render(); };
  $("#exs").onclick = () => { S.exchange = $("#ex").value; P.log("Exchange rule · साटफेर नियम", ""); P.save(); toast("Saved · सेभ भयो"); }; };
SCREENS.setopts = () => { const o = S.opts; view().innerHTML = `${backBtn()}<h2>Options · विकल्पहरू</h2><div class="card">
  <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="big" ${o.big?"checked":""} style="width:22px;height:22px"> Large text · ठूलो अक्षर</label>
  ${field("low","Low stock alert at","कति बाँकी हुँदा सूचना",o.lowDefault,"number")}${field("le","Loyalty: discount after every N purchases","नियमित ग्राहक: कति पटकपछि छुट",o.loyaltyEvery,"number")}${field("lp","Loyalty discount %","नियमित ग्राहक छुट %",o.loyaltyPct,"number")}
  <button class="btn" id="sv" style="margin-top:10px">Save · सेभ</button></div>${soundPicker()}`;
  soundWire();
  $("#sv").onclick = () => { Object.assign(o, {big:$("#big").checked, lowDefault:+$("#low").value||0, loyaltyEvery:+$("#le").value||0, loyaltyPct:+$("#lp").value||0}); document.body.classList.toggle("big", o.big); P.save(); toast("Saved · सेभ भयो"); }; };
/* ---------- shared data settings ---------- */
const joinCode = () => { const c = P.syncCfg(); return btoa(unescape(encodeURIComponent(JSON.stringify({u:c.url, k:c.key})))); };
const joinLink = () => location.origin + location.pathname.replace(/index\.html$/, "") + "#join=" + joinCode();
SCREENS.setsync = () => { const c = P.syncCfg(), on = !!c.url;
  view().innerHTML = `${backBtn()}<h2>Shared data · साझा डाटा</h2>
  <div class="card" style="border-color:${on ? "#1d7a3a" : "var(--line)"}"><b>${on ? "✅ Connected · जोडिएको छ" : "⚪ Not connected · जोडिएको छैन"}</b>
  ${on ? `<div class="note">Last sync · पछिल्लो पटक: ${c.last ? PF.bsLabel(c.last) : "—"}</div>${c.err ? `<div class="note neg">Problem · समस्या: ${esc(c.err)}</div>` : ""}` : `<div class="note">All phones (owner + staff) will use one Google Sheet in your Gmail. Stock, sales and staff work match on every phone. Free. · सबै मोबाइलमा एउटै डाटा। निःशुल्क।</div>`}</div>
  ${on ? `<button class="btn full" id="snow">🔄 Sync now · अहिले मिलाउनुहोस्</button>
   ${own() ? `<div class="card"><b>Add a staff phone · स्टाफको मोबाइल जोड्ने</b><div class="note">1. Add the staff in More → Staff with a PIN. 2. Send this link. 3. Staff opens it, installs the app, logs in. 4. You tap Approve on the 🔔 message. · स्टाफ थप्ने → लिङ्क पठाउने → स्टाफले खोलेर लगइन → तपाईंले Approve थिच्ने।</div>
   <a class="btn" style="display:flex;justify-content:center;text-decoration:none;margin-top:8px" target="_blank" rel="noopener" id="jwa">📤 Send shop link on WhatsApp · लिङ्क पठाउनुहोस्</a>
   <button class="btn soft full" id="jcp" style="margin-top:8px">Copy shop code (for iPhone) · पसल कोड कपी</button>
   <div class="warnbox" style="margin-top:8px">Send this link only to your own staff. Anyone with it can read the shop data. · यो लिङ्क आफ्नै स्टाफलाई मात्र पठाउनुहोस्।</div></div>` : ""}
   <button class="btn ghost full" id="soff" style="margin-top:8px">Disconnect this phone · यो मोबाइल छुटाउनुहोस्</button>`
  : own() ? `<div class="card"><b>Connect · जोड्नुहोस्</b><div class="note">Make the free Google Sheet once (see the guide, part 15), then paste its Web app link here. · गाइडको भाग १५ हेरेर Google Sheet बनाउनुहोस्, अनि त्यसको Web app लिङ्क यहाँ टाँस्नुहोस्।</div>
   <textarea id="surl" placeholder="https://script.google.com/macros/s/…/exec" style="margin-top:8px"></textarea><div class="err" id="serr" style="color:#b00020"></div>
   <button class="btn full" id="scon" style="margin-top:8px">Connect · जोड्नुहोस्</button></div>` : `<div class="note">Ask the owner for the shop link. · मालिकसँग पसलको लिङ्क माग्नुहोस्।</div>`}`;
  if (on) { $("#snow").onclick = async () => { $("#snow").textContent = "…"; const r = await P.syncNow(); toast(r.ok ? `✓ Synced · मिल्यो (${r.got} in, ${r.sent} out)` : "✗ " + (r.error || "")); render(); };
    const jw = $("#jwa"); if (jw) { jw.href = waLink("", `${S.shop.en} app – staff link · स्टाफको लिङ्क:\n${joinLink()}\n\niPhone: install the app, then paste this shop code on the Staff login · पसल कोड:\n${joinCode()}`); $("#jcp").onclick = () => navigator.clipboard.writeText(joinCode()).then(() => toast("Copied · कपी भयो")).catch(() => {}); }
    $("#soff").onclick = async () => { if (!await ask("Disconnect? · छुटाउने?", "This phone keeps its data but stops sharing. · डाटा रहन्छ तर साझा हुँदैन।")) return; P.setSyncCfg({}); render(); }; }
  else if (own()) $("#scon").onclick = async () => { const url = $("#surl").value.trim(); if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) return $("#serr").textContent = "Paste the Web app link that starts with https://script.google.com/ · सही लिङ्क टाँस्नुहोस्";
    const key = Array.from(crypto.getRandomValues(new Uint8Array(18))).map(b => b.toString(16).padStart(2,"0")).join("");
    P.setSyncCfg({url, key, since:0}); $("#scon").textContent = "Connecting… · जोड्दै…";
    try { const r = await P.syncCall({action:"claim"}); if (!r.ok) throw new Error(r.error === "wrong key" ? "This sheet is already used by another phone. Use the shop link from that phone. · यो Sheet पहिल्यै अर्को मोबाइलले प्रयोग गरेको छ।" : r.error); }
    catch(e) { P.setSyncCfg({}); $("#serr").textContent = "Could not connect · जोडिएन: " + (e.message || e); $("#scon").textContent = "Connect · जोड्नुहोस्"; return; }
    await P.resetSyncMap(); try { localStorage.removeItem("pf-imgup"); } catch(e) {}
    const r2 = await P.syncNow(); toast(r2.ok ? "✓ Connected. Data uploaded · जोडियो" : "Connected, but sync failed · " + (r2.error||"")); P.log("Shared data connected · साझा डाटा जोडियो", ""); render(); }; };
SCREENS.setbackup = () => { view().innerHTML = `${backBtn()}<h2>Backup & export · ब्याकअप</h2>
  <div class="card"><b>Backup (everything, with photos) · पूरा ब्याकअप</b><p class="note">Do this every week and save the file in Google Drive or send it to yourself. · हप्तामा एकपटक गरेर Google Drive मा राख्नुहोस्।</p><button class="btn" id="bk">⬇ Download backup · ब्याकअप डाउनलोड</button></div>
  <div class="card"><b>Restore · फर्काउनुहोस्</b><p class="note">This replaces everything on this phone with the backup. · यसले यो मोबाइलको डाटा ब्याकअपले बदल्छ।</p><label class="btn soft" style="display:inline-flex;align-items:center">Choose backup file · फाइल छान्नुहोस्<input type="file" id="rs" accept=".json,application/json" hidden></label></div>
  <div class="card"><b>Excel (CSV) · एक्सेल</b><div class="row"><button class="btn soft" id="cs1">Sales · बिक्री</button><button class="btn soft" id="cs2">Stock · स्टक</button><button class="btn soft" id="cs3">Purchases · खरिद</button><button class="btn soft" id="cs4">Expenses · खर्च</button></div></div>`;
  $("#bk").onclick = async () => { const ids = new Set(); S.items.forEach(i => (i.photos||[]).forEach(p => ids.add(p))); S.qrs.forEach(q => ids.add(q.img)); S.docs.forEach(d => (d.pages||[]).forEach(p => ids.add(p))); const imgs = {}; for (const id of ids) imgs[id] = await P.getImg(id);
    const b = P.toBS(Date.now()); download(`Prizna-Fancy-backup-${b.y}-${b.m+1}-${b.d}.json`, JSON.stringify({state:S, imgs})); S.lastBackup = Date.now(); P.save(); };
  $("#rs").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (!j.state || !j.state.items) throw 0; if (!await ask("Restore backup? · ब्याकअप फर्काउने?", "Everything on this phone will be replaced. · यो मोबाइलको सबै डाटा बदलिन्छ।")) return;
    for (const [id, d] of Object.entries(j.imgs||{})) if (d) { await new Promise(r => setTimeout(r, 0)); const nid = id; await (async () => { try { const req = indexedDB.open("prizna-fancy"); req.onsuccess = () => { const tx = req.result.transaction("img","readwrite"); tx.objectStore("img").put(d, nid); }; } catch(e) {} })(); }
    const devs = S.devices; window.PF.S = S = Object.assign(P.defaultState(), j.state); S.devices = devs.concat((S.devices||[]).filter(d => !devs.some(x => x.id === d.id))); P.save(); toast("Restored · फर्काइयो"); setTimeout(() => location.reload(), 800); } catch(err) { toast("Not a valid backup file · ठीक फाइल होइन"); } };
  const csv = (name, head, rows) => download(name, "﻿" + [head, ...rows].map(r => r.map(v => `"${String(v ?? "").replace(/"/g,'""')}"`).join(",")).join("\n"), "text/csv");
  $("#cs1").onclick = () => csv("sales.csv", ["Nepali date","English date","Code","Item","Qty","Price","Total","Cost","Profit","Payment","By"], S.sales.map(s => { const it = P.item(s.item)||{}; return [PF.bsLabel(s.t), new Date(s.t).toLocaleString(), it.code, it.en, s.qty, s.price, s.qty*s.price, s.cost, s.qty*(s.price-s.cost), s.pay, s.by]; }));
  $("#cs2").onclick = () => csv("stock.csv", ["Code","Item","Nepali","Category","For","Colours","Size","Stock","Cost","Price"], S.items.map(i => [i.code, i.en, i.ne, P.cat(i.cat).en, i.for, P.colEn(i.cols), i.size, i.stock, i.cost, i.price]));
  $("#cs3").onclick = () => csv("purchases.csv", ["Nepali date","Code","Item","Qty","Cost","Supplier","By"], S.purchases.map(p => { const it = P.item(p.item)||{}; return [PF.bsLabel(p.t), it.code, it.en, p.qty, p.cost, p.sup, p.by]; }));
  $("#cs4").onclick = () => csv("expenses.csv", ["Nepali date","Type","Amount","Paid by","Note"], S.expenses.map(e => [PF.bsLabel(e.t), e.cat, e.amt, e.pay, e.note])); };
SCREENS.setver = () => { view().innerHTML = `${backBtn()}<h2>Version & update · संस्करण र अपडेट</h2><div class="card">Version · संस्करण <b>${D.VERSION}</b><p class="note">When a new version is put online, a yellow "Update" bar appears at the top. Your data is never deleted by an update. · नयाँ संस्करण आएपछि माथि पहेँलो पट्टी देखिन्छ। अपडेटले डाटा मेटाउँदैन।</p><button class="btn" id="chk">Check now · अहिले जाँच्नुहोस्</button></div>
  <div class="card"><b>What's new in ${D.VERSION} · नयाँ के छ</b><ul><li>Several sizes in one sentence · एकै वाक्यमा धेरै साइज</li><li>Blinking empty fields · झिमझिम गर्ने खाली ठाउँ</li><li>New categories by voice · बोलेर नयाँ किसिम</li><li>Purchases and Nepali dates · खरिद र नेपाली मिति</li><li>Price warnings and alerts · मूल्य चेतावनी</li><li>Credit, expenses, cash closing, returns, orders, QR, documents, legal · उधारो, खर्च, नगद मिलान, फिर्ता, अर्डर, QR, कागजात, कानुन</li></ul></div>`;
  $("#chk").onclick = async () => { try { const r = await navigator.serviceWorker.getRegistration(); if (r) { await r.update(); toast(r.waiting ? "Update ready · अपडेट तयार" : "You have the latest · नयाँ नै छ"); if (r.waiting) $("#upd").hidden = false; } else toast("Open the installed app to check · इन्स्टल गरेको एपबाट जाँच्नुहोस्"); } catch(e) { toast("Could not check · जाँच्न सकिएन"); } }; };

/* ================= install, update, start ================= */
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; const b = $("#inst"); if (b) b.hidden = false; const g = $("#ginst"); if (g) { g.hidden = false; const h = $("#ghelp"); if (h) h.hidden = true; } });
window.addEventListener("appinstalled", () => { const g = $("#ginst"); if (g) { g.hidden = true; const d = $("#gdone"); if (d) d.hidden = false; } });
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
/* first screen on a phone where the app is not installed yet: big Install button */
function showInstallGate(next){ const ua = navigator.userAgent || "", ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), android = /android/i.test(ua), inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/i.test(ua);
  gateBox(`<div class="logo"><img src="logo.jpg" alt="Prizna Fancy"></div>
  <h1 style="font-size:30px;margin:14px 0 2px">${esc(S.shop.ne)}</h1><p>${esc(S.shop.en)} · Stock, sales and profit app<br>स्टक, बिक्री र नाफाको एप · निःशुल्क</p>
  <button class="btn" id="ginst" hidden style="background:#fff;color:var(--red);font-size:21px;min-height:64px">⬇ Install app · एप इन्स्टल गर्नुहोस्</button>
  <div id="gdone" hidden style="font-size:19px;font-weight:700;margin:10px 0">✅ Installed · इन्स्टल भयो!<br><span style="font-weight:500;font-size:15px">Open "Prizna Fancy" from your home screen · होम स्क्रिनबाट खोल्नुहोस्</span></div>
  ${ios ? `<div class="panel" style="text-align:left"><b>iPhone मा इन्स्टल गर्ने:</b><ol style="margin:6px 0 0;padding-left:20px"><li>This page must be open in <b>Safari</b> · यो पेज Safari मा खोल्नुहोस्</li><li>Tap <b>Share ⬆️</b> at the bottom · तलको Share थिच्नुहोस्</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b> · "Add to Home Screen" अनि "Add" थिच्नुहोस्</li></ol></div>`
    : android && inApp ? `<a class="btn" style="background:#fff;color:var(--red);display:flex;justify-content:center;text-decoration:none" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end">🌐 Open in Chrome to install · Chrome मा खोल्नुहोस्</a>`
    : `<div class="panel" id="ghelp" style="text-align:left"><b>Install button not showing? · बटन आएन?</b><ol style="margin:6px 0 0;padding-left:20px"><li>Tap <b>⋮</b> at the top right of Chrome · Chrome को माथि दायाँ ⋮ थिच्नुहोस्</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b> · "Install app" थिच्नुहोस्</li></ol></div>`}
  <button class="btn ghost" id="gskip">Use without installing · इन्स्टल नगरी चलाउने →</button>`);
  if (deferredInstall) { $("#ginst").hidden = false; const h = $("#ghelp"); if (h) h.hidden = true; }
  $("#ginst").onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); const r = await deferredInstall.userChoice; deferredInstall = null; if (r.outcome === "accepted") { $("#ginst").hidden = true; $("#gdone").hidden = false; } };
  $("#gskip").onclick = () => { try { sessionStorage.setItem("pf-skipinst", "1"); } catch(e) {} next(); }; }
async function doInstall(){ if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; const b = $("#inst"); if (b) b.hidden = true; }
function setupSW(){ try { if (!("serviceWorker" in navigator) || location.protocol !== "https:" || /claude/.test(location.hostname)) return;
  navigator.serviceWorker.register("sw.js").then(reg => {
    const show = () => { $("#upd").hidden = false; $("#updbtn").onclick = () => { (reg.waiting || {}).postMessage && reg.waiting.postMessage("skip"); setTimeout(() => location.reload(), 300); }; };
    if (reg.waiting) show(); reg.addEventListener("updatefound", () => { const w = reg.installing; w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) show(); }); });
    setInterval(() => reg.update(), 30*60000); }).catch(() => {}); } catch(e) {} }
function migrate(){ ["staff","leaves","staffTx","salaryPays","taxes"].forEach(k => { if (!Array.isArray(S[k])) S[k] = []; });
  if (S.staffNames && S.staffNames.length) { S.staffNames.forEach(n => { if (!S.staff.some(x => x.name === n)) S.staff.push({id:P.uid("sf"), name:n, username:n.toLowerCase().replace(/\s+/g,""), pin:"", active:true, start:"", salary:0}); }); S.staffNames = []; }
  ["qrs","docs","offers","audit"].forEach(k => S[k].forEach(r => { if (!r.id) r.id = P.uid(k.slice(0,2)); }));
  S.devices.forEach(d => { if (!d.status) d.status = "approved"; });
  S.docs.forEach(d => { if (!d.pages) d.pages = d.img ? [d.img] : []; delete d.img; });
  S.offers.forEach(o => { if (!o.id) o.id = P.uid("of"); });
  if (!S.fix511) { S.customers.forEach(c => { if (String(c.phone||"").replace(/\D/g,"") === "9867300233") { c.phone = "9867100233"; P.log("Customer phone fixed · ग्राहकको नम्बर सच्याइयो", c.name + " 9867300233 → 9867100233"); } }); S.fix511 = true; }
  P.recomputeStock(); P.save(true); }
P.nextCode = () => { const n = S.items.reduce((m, i) => Math.max(m, +(String(i.code||"").replace(/\D/g,"")) || 0), 0) + 1; return "PF-" + String(n).padStart(4, "0"); };
function versionCheck(){ const old = []; if (D.VERSION !== SV) old.push("data.js"); if (P.V !== SV) old.push("core.js");
  if (!old.length) return; const b = document.createElement("div"); b.id = "vbad"; b.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:99999;background:#b00020;color:#fff;padding:10px 12px;font:600 15px/1.4 sans-serif;text-align:center";
  b.innerHTML = `⚠️ Update not complete · अपडेट पूरा भएन<br>Old file on GitHub · GitHub मा पुरानो फाइल: <b>${old.join(", ")}</b> (app ${SV})<br><small>Upload the new file, wait 10 min, close and reopen the app · नयाँ फाइल हाल्नुहोस्, १० मिनेट पर्खनुहोस्</small>`; document.body.appendChild(b); }
(async function start(){ versionCheck(); let s = await P.loadState();
  S = window.PF.S = Object.assign(P.defaultState(), s || {});
  if (!s) P.log("App started · एप सुरु", "");
  S.ver = D.VERSION; P.save(); setupSW();
  migrate();
  const jm = location.hash.match(/join=([^&]+)/); if (jm) { history.replaceState(null, "", location.pathname); const o = joinFromCode(jm[1]); if (o) return doJoin(o); }
  if (P.syncCfg().url) { const t0 = Date.now(); await Promise.race([P.syncNow(), new Promise(r => setTimeout(r, 6000))]); }
  let skip = false; try { skip = sessionStorage.getItem("pf-skipinst") === "1"; } catch(e) {}
  if (!isStandalone() && !skip && location.protocol === "https:") return showInstallGate(enterApp);
  enterApp(); })();
function enterApp(){
  let ses = null; try { ses = JSON.parse(ls.get(SES_KEY)||"null"); } catch(e) {}
  const dv = ses && S.devices.find(d => d.id === ses.d);
  const stOk = ses && (ses.role !== "staff" || S.staff.some(x => x.id === ses.sid && x.active !== false));
  if (ses && ses.d === devId() && dv && dv.status !== "blocked" && dv.status !== "pending" && stOk) { P.role = ses.role; startApp(ses.name || "", ses.sid || ""); }
  else { if (ses && !stOk) { ls.del(SES_KEY); return showLogin("Your access has been stopped by the owner · मालिकले तपाईंको अनुमति बन्द गर्नुभएको छ"); } showLogin(); }
}
})();
