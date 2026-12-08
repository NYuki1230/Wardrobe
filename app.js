import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

// Wardrobe。ひな形(app-template)をもとに、Cinema の作りにそろえたもの。決めごとは CLAUDE.md にある。
const cfg = window.APP_CONFIG || {};
const TABLE = "wardrobe_items";
const RECS = "wardrobe_recs";
const APP_NAME = "Wardrobe";
const CATS = ["Tops", "Bottoms", "Outer", "Shoes", "Bag"];
// 採寸の列と画面の欄名(日本語は例外として CLAUDE.md に記載)
const MS_TOP = [["length", "着丈"], ["shoulder", "肩幅"], ["body_width", "身幅"], ["sleeve", "袖丈"], ["yuki", "裄丈"]];
const MS_BOT = [["waist", "ウエスト"], ["hip", "ヒップ"], ["rise", "股上"], ["inseam", "股下"], ["thigh", "渡り幅"], ["hem", "裾幅"], ["total_length", "総丈"]];
const MS_ALL = [...MS_TOP, ...MS_BOT];
const msFor = (cat) => (cat === "Tops" || cat === "Outer" ? MS_TOP : cat === "Bottoms" ? MS_BOT : []);
const FIELDS = ["name", "category", "brand", "color", "size", "rating", "purchased_on", "memo", "retired", ...MS_ALL.map(([k]) => k)];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); // 日本時間の YYYY-MM-DD
const key = (t) => String(t || "").trim().toLowerCase();
const num = (n) => (n == null ? "" : String(+n));

// Filter の中の絞り込み
const F = [
  { k: "brand", l: "Brand", get: (v) => [v.brand] },
  { k: "color", l: "Color", get: (v) => [v.color] },
  { k: "rating", l: "Rating", get: (v) => [v.rating ? String(v.rating) : "Not Rated"] },
];

let sb = null;
let items = [];
let recs = null;
let editId = null;
let openId = null;
let confirmDelete = null;
let loggedIn = false;
let query = "";
let cat = "";
let sortBy = "name";
let showRetired = false;
let expanded = false;
const sel = Object.fromEntries(F.map((f) => [f.k, ""]));

/* ---------- お知らせ ---------- */
const msg = (kind, title, body = "") =>
  `<div class="msg ${kind}"><i></i><div><b>${esc(title)}</b>${body ? `<span>${esc(body)}</span>` : ""}</div></div>`;
let bannerTimer;
const banner = (html) => {
  clearTimeout(bannerTimer);
  $("banner").innerHTML = html;
  // 成功のお知らせだけ、数秒で消す。エラーとオフラインは出したままにする
  if (html.includes('class="msg ok"')) bannerTimer = setTimeout(() => { $("banner").innerHTML = ""; }, 4000);
};
const offlineMsg = () => msg("warn", "You're offline.", `Check your connection. ${APP_NAME} reloads when it's back.`);

const owned = () => items.filter((v) => !v.retired);

function view(name) {
  $("auth").hidden = name !== "auth";
  $("app").hidden = name !== "app";
  $("bAdd").hidden = name !== "app";
  $("barNote").textContent = name === "app" ? `${owned().length} Items` : "";
}

/* ---------- 起動 ---------- */
init();

function init() {
  registerSW();
  wireEvents();
  if (!cfg.url || !cfg.key) {
    view("auth");
    $("loginForm").querySelectorAll("input,button").forEach((e) => (e.disabled = true));
    banner(msg("warn", "Not connected.", "Add the Supabase Project URL and publishable key to config.js."));
    return;
  }
  sb = createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  sb.auth.onAuthStateChange((_event, session) => {
    // コールバックの中で Supabase を直接 await しない(待ちが固まることがあるため)
    setTimeout(() => (session ? enter() : leave()), 0);
  });
  sb.auth.getSession().then(({ data }) => { if (!data.session) leave(); });
}

function enter() {
  if (loggedIn) return;
  loggedIn = true;
  view("app");
  load();
}
function leave() {
  loggedIn = false;
  items = [];
  $("iPass").value = "";
  view("auth");
}

/* ---------- 読み込み ---------- */
function normalize(r) {
  const v = {
    id: String(r.id), name: String(r.name || ""), category: CATS.includes(r.category) ? r.category : "Tops",
    brand: String(r.brand || ""), color: String(r.color || ""), size: String(r.size || ""),
    rating: r.rating ? +r.rating : 0, purchased_on: r.purchased_on || "", memo: String(r.memo || ""), retired: !!r.retired,
  };
  for (const [k] of MS_ALL) v[k] = r[k] == null || r[k] === "" ? null : +r[k];
  return v;
}

async function load() {
  if (!navigator.onLine) { banner(offlineMsg()); render(); return; }
  const { data, error } = await sb.from(TABLE).select("*").limit(5000);
  if (error) {
    banner(msg("err", "Couldn't load your items.", "Reload the page. If it keeps happening, sign in again."));
    return;
  }
  banner("");
  items = data.map(normalize);
  render();
  loadRecs();
}

/* ---------- For You(買い足し候補) ---------- */
// wardrobe_recs 表にある(1人1行、JSON)。表や行がなければ、この欄は出さない。
async function loadRecs() {
  const { data, error } = await sb.from(RECS).select("content, updated_on").maybeSingle();
  recs = !error && data && data.content ? { ...data.content, updated_on: data.updated_on } : null;
  $("forYou").hidden = !recs;
  if (!recs) return;
  const list = (arr) => (arr || []).map((t) => `<li>${esc(t)}</li>`).join("");
  const picks = (arr) => (arr || []).map((i) =>
    `<div class="rec"><b>${esc(i.name)}</b><span class="m">${i.category ? `<span class="tag">${esc(i.category)}</span>` : ""}</span>${i.reason ? `<p>${esc(i.reason)}</p>` : ""}</div>`).join("");
  $("forYouBody").innerHTML =
    ((recs.items || []).length ? `<h3>Picks</h3>${picks(recs.items)}` : "") +
    ((recs.facts || []).length ? `<h3>What I noticed</h3><ul>${list(recs.facts)}</ul>` : "");
  $("forYouDate").textContent = `Updated ${recs.updated_on}`;
}

// 貼り付けた JSON を保存する。形が違うときは、保存せずに理由を出す(Books・Cinema と同じ)。
function parseRecs(text) {
  let c;
  try { c = JSON.parse(text); } catch { return { error: "This is not valid JSON.", hint: "Paste the whole text Claude gave you, from { to }." }; }
  if (!c || typeof c !== "object" || Array.isArray(c)) return { error: "The JSON must be an object.", hint: 'It should start with { "items": [ ... ].' };
  if (!Array.isArray(c.items) || !c.items.length) return { error: "No items found.", hint: '"items" must be a list with at least one item.' };
  const bad = c.items.findIndex((i) => !i || !i.name || !i.reason);
  if (bad >= 0) return { error: `Item ${bad + 1} is incomplete.`, hint: "Each item needs name and reason." };
  if (c.facts != null && !Array.isArray(c.facts)) return { error: '"facts" must be a list.', hint: 'Use [ "...", "..." ].' };
  return { content: { items: c.items, facts: c.facts || [] } };
}
async function saveRecs() {
  const r = parseRecs($("iRecs").value);
  if (r.error) { $("recsMsg").innerHTML = msg("err", r.error, r.hint); return; }
  if (!navigator.onLine) { $("recsMsg").innerHTML = offlineMsg(); return; }
  const { data: u } = await sb.auth.getUser();
  if (!u || !u.user) { $("recsMsg").innerHTML = msg("err", "You're signed out.", "Sign in again."); return; }
  const { error } = await sb.from(RECS).upsert({ user_id: u.user.id, content: r.content, updated_on: today() }, { onConflict: "user_id" });
  if (error) { $("recsMsg").innerHTML = msg("err", "Couldn't save.", "Try again. If it keeps happening, run sql/wardrobe_recs.sql in Supabase."); return; }
  $("dlgRecs").close();
  await loadRecs();
  $("forYou").querySelector("details").open = true;
  banner(msg("ok", "Updated.", "For You"));
}

/* ---------- 描画 ---------- */
const byName = (a, b) => a.name.localeCompare(b.name, "ja", { sensitivity: "base" }) || a.brand.localeCompare(b.brand, "ja") || a.color.localeCompare(b.color, "ja") || a.id.localeCompare(b.id);
const SORTS = {
  name: byName,
  brand: (a, b) => a.brand.localeCompare(b.brand, "ja", { sensitivity: "base" }) || byName(a, b),
  rating: (a, b) => b.rating - a.rating || byName(a, b),
  // 購入日の新しい順。日付のない物は最後
  purchased: (a, b) => (a.purchased_on ? 0 : 1) - (b.purchased_on ? 0 : 1) || b.purchased_on.localeCompare(a.purchased_on) || byName(a, b),
};

function render() {
  const own = owned();
  $("barNote").textContent = `${own.length} Items`;
  $("figs").innerHTML = [[own.length, "Items"], ...CATS.map((c) => [own.filter((v) => v.category === c).length, c])]
    .map(([n, l]) => `<div><p class="cap">${l}</p><div class="num">${n}</div></div>`).join("");

  renderChips();
  renderFilters();
  renderList();
  renderInsights(own);

  const uniq = (f) => [...new Set(items.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja")).map((a) => `<option value="${esc(a)}">`).join("");
  $("dlBrand").innerHTML = uniq((v) => v.brand);
  $("dlColor").innerHTML = uniq((v) => v.color);
}

// 一覧の元になる物(手放した物は、Show Retired のときだけ含める)
const pool = () => (showRetired ? items : owned());

function renderChips() {
  const p = pool();
  $("chips").innerHTML = [["", "All", p.length], ...CATS.map((c) => [c, c, p.filter((v) => v.category === c).length])]
    .map(([v, l, n]) => `<button class="chip" type="button" data-cat="${v}" aria-pressed="${cat === v}">${l} ${n}</button>`).join("");
}

function renderFilters() {
  const p = pool().filter((v) => !cat || v.category === cat);
  $("filters").innerHTML = F.map((f) => {
    const opts = [...new Set(p.flatMap(f.get))].filter((o) => o !== "" && o != null);
    opts.sort((a, b) =>
      f.k === "rating" ? (a === "Not Rated" ? 1 : b === "Not Rated" ? -1 : b - a)
      : String(a).localeCompare(String(b), "ja"));
    if (sel[f.k] && !opts.includes(sel[f.k])) sel[f.k] = "";
    return `<select data-k="${f.k}" aria-label="${f.l}" class="${sel[f.k] ? "on" : ""}"><option value="">${f.l}</option>${opts.map((o) =>
      `<option value="${esc(o)}"${sel[f.k] === o ? " selected" : ""}>${esc(o)} (${p.filter((v) => f.get(v).includes(o)).length})</option>`).join("")}</select>`;
  }).join("");
  const n = Object.values(sel).filter(Boolean).length + (showRetired ? 1 : 0);
  $("bFilter").textContent = n ? `Filter (${n})` : "Filter";
  $("bFilter").classList.toggle("on", n > 0);
}

const SHOW = 5;
const kv = (pairs, cls = "") => `<div class="kv ${cls}">${pairs.map(([k, v]) => `<div><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join("")}</div>`;
function detail(v) {
  const ms = msFor(v.category);
  const msHtml = ms.length ? `<h4>採寸(cm)</h4>${kv(ms.map(([k, l]) => [l, v[k] == null ? "-" : num(v[k])]), "ms")}` : "";
  const del = confirmDelete === v.id ? "Tap again to delete" : "Delete";
  return `<div class="detail">${msHtml}<h4>Details</h4>${kv([
    ["Rating", v.rating ? String(v.rating) : "Not Rated"],
    ["Purchased", v.purchased_on || "-"],
    ["Status", v.retired ? "Retired" : "Owned"],
  ])}${v.memo ? `<h4>Memo</h4><p class="memo" style="margin:4px 0 0">${esc(v.memo)}</p>` : ""}
  <div class="acts"><button class="btn pri" type="button" data-edit="${esc(v.id)}">Edit</button><button class="btn danger" type="button" data-del="${esc(v.id)}">${del}</button></div><div class="dmsg" aria-live="polite"></div></div>`;
}

function renderList() {
  const q = key(query);
  const p = pool();
  const all = p.filter((v) => (!cat || v.category === cat) && F.every((f) => !sel[f.k] || f.get(v).includes(sel[f.k]))
    && (!q || [v.name, v.brand, v.memo].some((t) => key(t).includes(q)))).sort(SORTS[sortBy]);
  // 検索語か Filter が入っているときは、当てはまる物をすべて出す。それ以外は5件
  const narrowed = !!q || Object.values(sel).some(Boolean);
  const rs = expanded || narrowed ? all : all.slice(0, SHOW);
  $("list").innerHTML = rs.length
    ? rs.map((v) => {
        const meta = [v.brand, v.color, v.size].filter(Boolean).join(" · ");
        const isOpen = openId === v.id;
        return `<button class="row" type="button" data-id="${esc(v.id)}" aria-expanded="${isOpen}"><span><span class="t">${esc(v.name)}${v.retired ? ' <span class="tag">Retired</span>' : ""}</span>${meta ? `<span class="m">${esc(meta)}</span>` : ""}</span><span class="r"></span></button>${isOpen ? detail(v) : ""}`;
      }).join("")
    : `<p class="empty">${items.length ? "No items match." : "Nothing yet. Tap + Add Item."}</p>`;
  $("cnt").textContent = items.length ? `${all.length} of ${p.length} Items` : "";
  $("more").hidden = narrowed || all.length <= SHOW;
  $("more").textContent = expanded ? "Show Less" : `Show All (${all.length})`;
}

/* ---------- Insights ---------- */
// 横棒。いちばん多い行(同数なら上の行)だけグラデーション
const bars = (rows, empty) => {
  if (!rows.length) return `<p class="empty">${empty}</p>`;
  const mx = Math.max(1, ...rows.map(([, n]) => n));
  const top = rows.findIndex(([, n]) => n === mx);
  return rows.map(([k, n], i) => `<div${i === top ? ' class="peak"' : ""}><span title="${esc(k)}">${esc(k)}</span><div class="tr"><div class="fl" style="width:${(n / mx) * 100}%"></div></div><span class="v">${n}</span></div>`).join("");
};
const countBy = (rows, f) => {
  const m = {};
  for (const v of rows) for (const k of f(v)) if (k) m[k] = (m[k] || 0) + 1;
  return Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ja"));
};
// Category by Color の表。縦=カテゴリ、横=色(多い順)。濃淡は暗いグレー→青
const cellColor = (n) => {
  const f = 0.15 + 0.85 * (Math.min(n, 6) - 1) / 5, a = [0x2a, 0x2a, 0x2b], b = [0x12, 0x27, 0xfd];
  return "#" + a.map((x, i) => Math.round(x + (b[i] - x) * f).toString(16).padStart(2, "0")).join("");
};
function colorTable(rows, colors) {
  const cell = (n) => (n ? `<span class="hv" style="background:${cellColor(n)}">${n}</span>` : `<span class="z">-</span>`);
  const head = colors.map(([c]) => `<span class="h" title="${esc(c)}">${c === "Multicolor" ? "Multi" : esc(c)}</span>`).join("");
  const body = CATS.map((cat) => {
    const r = rows.filter((v) => v.category === cat);
    return `<span class="l">${cat}</span>` + colors.map(([c]) => cell(r.filter((v) => v.color === c).length)).join("") + `<span class="t">${r.length}</span>`;
  }).join("");
  const foot = `<span class="l">Total</span>` + colors.map(([, n]) => `<span class="t">${n}</span>`).join("") + `<span class="t">${rows.length}</span>`;
  return `<div class="xg" style="--n:${colors.length}"><span></span>${head}<span class="h">Total</span>${body}${foot}</div>`;
}
function renderInsights(rows) {
  $("insights").hidden = rows.length === 0;
  const cats = countBy(rows, (v) => [v.category]);
  const colors = countBy(rows, (v) => [v.color]);
  const n = Math.max(cats.length, 1); // By Category と同じ行数にそろえる
  $("byCategory").innerHTML = bars(cats, "No items yet.");
  $("byBrand").innerHTML = bars(countBy(rows, (v) => [v.brand]).filter(([, c]) => c >= 2).slice(0, n), "No brand with 2 or more items yet.");
  $("byColor").innerHTML = bars(colors.slice(0, n), "No colors yet.");
  $("colorTable").innerHTML = colors.length ? colorTable(rows, colors) : '<p class="empty">No colors yet.</p>';
}

/* ---------- フォーム ---------- */
// iPhone の日付欄は、空のとき何も出ない。空かどうかを印にして、薄い案内を出す
function syncDates() { $("iPurchased").classList.toggle("empty", !$("iPurchased").value); }
// カテゴリに合う採寸の欄だけを出す
function syncMs() {
  const c = $("iCategory").value;
  $("msTop").hidden = !(c === "Tops" || c === "Outer");
  $("msBot").hidden = c !== "Bottoms";
}

function openForm(id) {
  const it = id ? items.find((x) => x.id === id) : null;
  editId = it ? it.id : null;
  const v = it || { category: cat || "" };
  $("iName").value = v.name || "";
  $("iCategory").value = v.category || "";
  $("iBrand").value = v.brand || "";
  $("iColor").value = v.color || "";
  $("iSize").value = v.size || "";
  $("iRating").value = v.rating ? String(v.rating) : "";
  $("iPurchased").value = v.purchased_on || "";
  syncDates();
  for (const [k] of MS_ALL) $("m_" + k).value = v[k] == null ? "" : num(v[k]);
  syncMs();
  $("iMemo").value = v.memo || "";
  $("iRetiredItem").checked = !!v.retired;
  $("fTitle").textContent = it ? "Edit Item" : "Add Item";
  $("bSave").textContent = it ? "Save" : "Add Item";
  $("formMsg").innerHTML = "";
  $("dlg").showModal();
  $("iName").focus();
}

// 全角の括弧は、半角に直す
const clean = (s) => s.trim().replace(/（/g, "(").replace(/）/g, ")");

async function save(e) {
  e.preventDefault();
  if (!sb) return;
  const category = $("iCategory").value;
  const v = {
    name: clean($("iName").value), category, brand: clean($("iBrand").value), color: clean($("iColor").value), size: clean($("iSize").value),
    rating: $("iRating").value ? +$("iRating").value : null, purchased_on: $("iPurchased").value || null,
    memo: clean($("iMemo").value), retired: $("iRetiredItem").checked,
  };
  if (!v.name) { $("formMsg").innerHTML = msg("err", "Enter a Name.", "It is required."); return; }
  if (!CATS.includes(category)) { $("formMsg").innerHTML = msg("err", "Choose a Category.", "It is required."); return; }
  // そのカテゴリの採寸だけを保存し、ほかの採寸は空にする
  const use = msFor(category).map(([k]) => k);
  for (const [k, l] of MS_ALL) {
    const raw = $("m_" + k).value;
    if (!use.includes(k) || raw === "") { v[k] = null; continue; }
    const n = +raw;
    if (!(n > 0 && n < 1000)) { $("formMsg").innerHTML = msg("err", `Check ${l}.`, "Enter a number in cm, above 0."); return; }
    v[k] = Math.round(n * 100) / 100;
  }
  if (!navigator.onLine) { $("formMsg").innerHTML = offlineMsg(); return; }
  $("bSave").disabled = true;
  v.updated_at = new Date().toISOString();
  const { error } = await (editId ? sb.from(TABLE).update(v).eq("id", editId) : sb.from(TABLE).insert(v));
  $("bSave").disabled = false;
  if (error) { $("formMsg").innerHTML = msg("err", "Couldn't save.", "Try again. If it keeps happening, reload the page."); return; }
  $("dlg").close();
  const wasEdit = !!editId;
  await load(); // 先に読み直してから、お知らせを出す(読み直しがお知らせを消すため)
  banner(msg("ok", wasEdit ? "Updated." : "Added.", v.name));
}

async function remove(id, box) {
  if (!sb) return;
  if (confirmDelete !== id) { confirmDelete = id; renderList(); return; }
  if (!navigator.onLine) { box.innerHTML = offlineMsg(); return; }
  const it = items.find((x) => x.id === id);
  const { error } = await sb.from(TABLE).delete().eq("id", id);
  if (error) { box.innerHTML = msg("err", "Couldn't delete.", "Try again."); return; }
  confirmDelete = null;
  openId = null;
  await load();
  banner(msg("ok", "Deleted.", it ? it.name : ""));
}

/* ---------- JSON の書き出しと取り込み ---------- */
function exportJson() {
  const d = today();
  const body = { exported_at: d, source: APP_NAME, items: items.map((v) => ({ id: v.id, ...Object.fromEntries(FIELDS.map((k) => [k, k === "rating" ? v[k] || null : k === "purchased_on" ? v[k] || null : v[k]])) })) };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(body, null, 1)], { type: "application/json" }));
  a.download = `Wardrobe Export_${d.slice(2).replace(/-/g, "")}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// 取り込み。同じ id がすでにある物は入れない(二重にしない)。空文字は null、Rating と採寸は数値にする
function toRow(r) {
  const s = (x) => clean(String(x ?? ""));
  const row = {
    id: s(r.id), name: s(r.name), category: s(r.category), brand: s(r.brand), color: s(r.color), size: s(r.size),
    rating: r.rating ? +r.rating : null, purchased_on: r.purchased_on || null, memo: s(r.memo), retired: !!r.retired,
  };
  for (const [k] of MS_ALL) row[k] = r[k] == null || r[k] === "" ? null : +r[k];
  return row;
}
async function importJson(file) {
  if (!file || !sb) return;
  let body;
  try { body = JSON.parse(await file.text()); } catch { banner(msg("err", "Couldn't read the file.", "Choose a JSON file exported from Wardrobe.")); return; }
  const src = Array.isArray(body) ? body : body && Array.isArray(body.items) ? body.items : null;
  if (!src || !src.length) { banner(msg("err", "No items found.", 'The file needs an "items" list.')); return; }
  const rows = src.map(toRow);
  const bad = rows.findIndex((r) => !r.id || !r.name || !CATS.includes(r.category));
  if (bad >= 0) { banner(msg("err", `Item ${bad + 1} is incomplete.`, "Each item needs id, name and a valid category.")); return; }
  if (!navigator.onLine) { banner(offlineMsg()); return; }
  const have = new Set(items.map((v) => v.id));
  const add = rows.filter((r) => !have.has(r.id));
  if (!add.length) { banner(msg("ok", "Nothing to import.", `All ${rows.length} items are already here.`)); return; }
  const { error } = await sb.from(TABLE).insert(add);
  if (error) { banner(msg("err", "Couldn't import.", "Nothing was added. Try again.")); return; }
  await load();
  banner(msg("ok", "Imported.", `${add.length} added, ${rows.length - add.length} skipped (already here).`));
}

/* ---------- イベント ---------- */
function wireEvents() {
  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!sb) return;
    const email = $("iEmail").value.trim();
    const password = $("iPass").value;
    if (!email || !password) { banner(msg("err", "Enter your email and password.")); return; }
    if (!navigator.onLine) { banner(offlineMsg()); return; }
    $("bLogin").disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email, password });
    $("bLogin").disabled = false;
    if (error) { banner(msg("err", "Couldn't sign in.", "Email or password is wrong. Try again.")); return; }
    $("iPass").value = "";
    banner("");
  });

  $("bAdd").addEventListener("click", () => openForm(null));
  $("itemForm").addEventListener("submit", save);
  $("iPurchased").addEventListener("input", syncDates);
  $("iCategory").addEventListener("change", syncMs);
  $("bCancel").addEventListener("click", () => $("dlg").close());
  $("bRecs").addEventListener("click", () => { $("iRecs").value = ""; $("recsMsg").innerHTML = ""; $("dlgRecs").showModal(); $("iRecs").focus(); });
  $("bRecsCancel").addEventListener("click", () => $("dlgRecs").close());
  $("recsForm").addEventListener("submit", (e) => { e.preventDefault(); saveRecs(); });

  $("q").addEventListener("input", () => { query = $("q").value; renderList(); });
  $("chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    cat = b.dataset.cat;
    expanded = false;
    renderChips();
    renderFilters();
    renderList();
  });
  $("bFilter").addEventListener("click", () => {
    const open = $("panel").hidden;
    $("panel").hidden = !open;
    $("bFilter").setAttribute("aria-expanded", String(open));
  });
  $("sort").addEventListener("change", () => { sortBy = $("sort").value; renderList(); });
  $("more").addEventListener("click", () => { expanded = !expanded; renderList(); if (!expanded) $("list").scrollIntoView({ block: "start" }); });
  $("filters").addEventListener("change", (e) => {
    const s = e.target.closest("select");
    if (!s) return;
    sel[s.dataset.k] = s.value;
    renderFilters();
    renderList();
  });
  $("iRetired").addEventListener("change", () => { showRetired = $("iRetired").checked; renderChips(); renderFilters(); renderList(); });
  $("bClear").addEventListener("click", () => {
    for (const k in sel) sel[k] = "";
    showRetired = false;
    $("iRetired").checked = false;
    renderChips();
    renderFilters();
    renderList();
  });
  $("list").addEventListener("click", (e) => {
    const ed = e.target.closest("[data-edit]");
    if (ed) { openForm(ed.dataset.edit); return; }
    const del = e.target.closest("[data-del]");
    if (del) { remove(del.dataset.del, del.closest(".detail").querySelector(".dmsg")); return; }
    const row = e.target.closest(".row[data-id]");
    if (!row) return;
    openId = openId === row.dataset.id ? null : row.dataset.id;
    confirmDelete = null;
    renderList();
  });

  $("bExport").addEventListener("click", exportJson);
  $("bImport").addEventListener("click", () => $("iImport").click());
  $("iImport").addEventListener("change", async () => { await importJson($("iImport").files[0]); $("iImport").value = ""; });
  $("bOut").addEventListener("click", async () => { if (sb) await sb.auth.signOut(); });

  addEventListener("offline", () => { if (loggedIn) banner(offlineMsg()); });
  addEventListener("online", () => { if (loggedIn) load(); else banner(""); });
}

function registerSW() {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
