/*
 * site-shell.js — site-shell@1: zentrale, fehlertolerante Aktualisierung der Kopfzeile.
 *
 * Das vollständig bedienbare HTML bleibt in page.html.tmpl. Dieses Skript ersetzt keine
 * Header-, Such- oder Bedienknoten, damit ai-access.js, fold.js, review.js und
 * review_request.js ihre bestehenden Light-DOM-Selektoren und Listener behalten.
 */
var __SS_GAP_TEXTS = {
  de: { gap_loader: "Daten fehlen: Kartenlader (static/karten-lader.js)", gap_crumbs: "Daten fehlen: Brotkrumen", gap_nav: "Daten fehlen: Navigation", gap_footer: "Daten fehlen: Fußzeile", gap_ui_key: "Daten fehlen: UI-Schlüssel {key}", gap_ui_phrase: "Daten fehlen: UI-Phrase {pid}", gap_ui_catalog: "Daten fehlen: UI-Katalog ({key})", gap_foreign_body: "Daten fehlen: Seitenkörper {target}", gap_foreign_slots: "Daten fehlen: Slots {target}" },
  en: { gap_loader: "Data missing: card loader (static/karten-lader.js)", gap_crumbs: "Data missing: breadcrumbs", gap_nav: "Data missing: navigation", gap_footer: "Data missing: footer", gap_ui_key: "Data missing: UI key {key}", gap_ui_phrase: "Data missing: UI phrase {pid}", gap_ui_catalog: "Data missing: UI catalog ({key})", gap_foreign_body: "Data missing: page body {target}", gap_foreign_slots: "Data missing: slots {target}" },
  es: { gap_loader: "Faltan datos: cargador de tarjetas (static/karten-lader.js)", gap_crumbs: "Faltan datos: ruta de navegación", gap_nav: "Faltan datos: navegación", gap_footer: "Faltan datos: pie de página", gap_ui_key: "Faltan datos: clave UI {key}", gap_ui_phrase: "Faltan datos: frase UI {pid}", gap_ui_catalog: "Faltan datos: catálogo UI ({key})", gap_foreign_body: "Faltan datos: cuerpo de página {target}", gap_foreign_slots: "Faltan datos: espacios {target}" },
  pt: { gap_loader: "Dados ausentes: carregador de cartões (static/karten-lader.js)", gap_crumbs: "Dados ausentes: trilha de navegação", gap_nav: "Dados ausentes: navegação", gap_footer: "Dados ausentes: rodapé", gap_ui_key: "Dados ausentes: chave UI {key}", gap_ui_phrase: "Dados ausentes: frase UI {pid}", gap_ui_catalog: "Dados ausentes: catálogo UI ({key})", gap_foreign_body: "Dados ausentes: corpo da página {target}", gap_foreign_slots: "Dados ausentes: slots {target}" },
  fr: { gap_loader: "Données manquantes : chargeur de cartes (static/karten-lader.js)", gap_crumbs: "Données manquantes : fil d’Ariane", gap_nav: "Données manquantes : navigation", gap_footer: "Données manquantes : pied de page", gap_ui_key: "Données manquantes : clé UI {key}", gap_ui_phrase: "Données manquantes : phrase UI {pid}", gap_ui_catalog: "Données manquantes : catalogue UI ({key})", gap_foreign_body: "Données manquantes : corps de page {target}", gap_foreign_slots: "Données manquantes : emplacements {target}" },
  ru: { gap_loader: "Данные отсутствуют: загрузчик карточек (static/karten-lader.js)", gap_crumbs: "Данные отсутствуют: навигационная цепочка", gap_nav: "Данные отсутствуют: навигация", gap_footer: "Данные отсутствуют: нижний колонтитул", gap_ui_key: "Данные отсутствуют: ключ UI {key}", gap_ui_phrase: "Данные отсутствуют: фраза UI {pid}", gap_ui_catalog: "Данные отсутствуют: каталог UI ({key})", gap_foreign_body: "Данные отсутствуют: тело страницы {target}", gap_foreign_slots: "Данные отсутствуют: слоты {target}" },
  ar: { gap_loader: "بيانات مفقودة: محمّل البطاقات (static/karten-lader.js)", gap_crumbs: "بيانات مفقودة: مسار التنقل", gap_nav: "بيانات مفقودة: التنقل", gap_footer: "بيانات مفقودة: التذييل", gap_ui_key: "بيانات مفقودة: مفتاح الواجهة {key}", gap_ui_phrase: "بيانات مفقودة: عبارة الواجهة {pid}", gap_ui_catalog: "بيانات مفقودة: فهرس الواجهة ({key})", gap_foreign_body: "بيانات مفقودة: متن الصفحة {target}", gap_foreign_slots: "بيانات مفقودة: المواضع {target}" },
  hi: { gap_loader: "डेटा अनुपलब्ध: कार्ड लोडर (static/karten-lader.js)", gap_crumbs: "डेटा अनुपलब्ध: ब्रेडक्रंब", gap_nav: "डेटा अनुपलब्ध: नेविगेशन", gap_footer: "डेटा अनुपलब्ध: पादलेख", gap_ui_key: "डेटा अनुपलब्ध: UI कुंजी {key}", gap_ui_phrase: "डेटा अनुपलब्ध: UI वाक्यांश {pid}", gap_ui_catalog: "डेटा अनुपलब्ध: UI कैटलॉग ({key})", gap_foreign_body: "डेटा अनुपलब्ध: पृष्ठ मुख्य भाग {target}", gap_foreign_slots: "डेटा अनुपलब्ध: स्लॉट {target}" },
  ko: { gap_loader: "데이터 누락: 카드 로더 (static/karten-lader.js)", gap_crumbs: "데이터 누락: 이동 경로", gap_nav: "데이터 누락: 내비게이션", gap_footer: "데이터 누락: 바닥글", gap_ui_key: "데이터 누락: UI 키 {key}", gap_ui_phrase: "데이터 누락: UI 문구 {pid}", gap_ui_catalog: "데이터 누락: UI 카탈로그 ({key})", gap_foreign_body: "데이터 누락: 페이지 본문 {target}", gap_foreign_slots: "데이터 누락: 슬롯 {target}" },
  zh: { gap_loader: "缺少数据：卡片加载器 (static/karten-lader.js)", gap_crumbs: "缺少数据：面包屑导航", gap_nav: "缺少数据：导航", gap_footer: "缺少数据：页脚", gap_ui_key: "缺少数据：UI 键 {key}", gap_ui_phrase: "缺少数据：UI 短语 {pid}", gap_ui_catalog: "缺少数据：UI 目录 ({key})", gap_foreign_body: "缺少数据：页面正文 {target}", gap_foreign_slots: "缺少数据：插槽 {target}" },
  nl: { gap_loader: "Gegevens ontbreken: kaartlader (static/karten-lader.js)", gap_crumbs: "Gegevens ontbreken: broodkruimelpad", gap_nav: "Gegevens ontbreken: navigatie", gap_footer: "Gegevens ontbreken: voettekst", gap_ui_key: "Gegevens ontbreken: UI-sleutel {key}", gap_ui_phrase: "Gegevens ontbreken: UI-frase {pid}", gap_ui_catalog: "Gegevens ontbreken: UI-catalogus ({key})", gap_foreign_body: "Gegevens ontbreken: paginatekst {target}", gap_foreign_slots: "Gegevens ontbreken: slots {target}" },
  id: { gap_loader: "Data tidak ada: pemuat kartu (static/karten-lader.js)", gap_crumbs: "Data tidak ada: remah roti", gap_nav: "Data tidak ada: navigasi", gap_footer: "Data tidak ada: footer", gap_ui_key: "Data tidak ada: kunci UI {key}", gap_ui_phrase: "Data tidak ada: frasa UI {pid}", gap_ui_catalog: "Data tidak ada: katalog UI ({key})", gap_foreign_body: "Data tidak ada: isi halaman {target}", gap_foreign_slots: "Data tidak ada: slot {target}" },
  bn: { gap_loader: "তথ্য অনুপস্থিত: কার্ড লোডার (static/karten-lader.js)", gap_crumbs: "তথ্য অনুপস্থিত: ব্রেডক্রাম্ব", gap_nav: "তথ্য অনুপস্থিত: নেভিগেশন", gap_footer: "তথ্য অনুপস্থিত: ফুটার", gap_ui_key: "তথ্য অনুপস্থিত: UI কী {key}", gap_ui_phrase: "তথ্য অনুপস্থিত: UI বাক্যাংশ {pid}", gap_ui_catalog: "তথ্য অনুপস্থিত: UI ক্যাটালগ ({key})", gap_foreign_body: "তথ্য অনুপস্থিত: পৃষ্ঠার মূল অংশ {target}", gap_foreign_slots: "তথ্য অনুপস্থিত: স্লট {target}" },
  ja: { gap_loader: "データ不足: カードローダー (static/karten-lader.js)", gap_crumbs: "データ不足: パンくずリスト", gap_nav: "データ不足: ナビゲーション", gap_footer: "データ不足: フッター", gap_ui_key: "データ不足: UI キー {key}", gap_ui_phrase: "データ不足: UI フレーズ {pid}", gap_ui_catalog: "データ不足: UI カタログ ({key})", gap_foreign_body: "データ不足: ページ本体 {target}", gap_foreign_slots: "データ不足: スロット {target}" },
  he: { gap_loader: "נתונים חסרים: טוען כרטיסים (static/karten-lader.js)", gap_crumbs: "נתונים חסרים: פירורי לחם", gap_nav: "נתונים חסרים: ניווט", gap_footer: "נתונים חסרים: כותרת תחתונה", gap_ui_key: "נתונים חסרים: מפתח ממשק {key}", gap_ui_phrase: "נתונים חסרים: ביטוי ממשק {pid}", gap_ui_catalog: "נתונים חסרים: קטלוג ממשק ({key})", gap_foreign_body: "נתונים חסרים: גוף הדף {target}", gap_foreign_slots: "נתונים חסרים: חריצים {target}" }
};
var __SS_SCHEMA = "site-shell@1";
var __SS_REQUIRED_DOMAINS = ["explore", "pipeline", "context", "versions"];
var __SS_ID = /^[a-z][a-z0-9-]{0,31}$/;
var __SS_LANGS = ["de", "en", "es", "pt", "fr", "ru", "ar", "hi", "ko", "zh", "nl", "id", "bn", "ja", "he"];
var __SS_ALLOWED_EXTERNAL = { "https://autodocs-nexos.autodocs-2b-rs.workers.dev/dashboard": true };
var __SS_SAFE_PATH = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))(?!.*[\\:])[A-Za-z0-9._~\-/]+(?:#[A-Za-z0-9._~%=&\-]+)?$/;
function __ssSupportedLang(value) {
  value = String(value || "").toLowerCase().split("-")[0];
  return __SS_LANGS.indexOf(value) >= 0 ? value : "en";
}
function __ssSafePrefix(value) {
  value = String(value || "");
  return /^(?:\.\.\/)*$/.test(value) ? value : null;
}
function __ssSafeLangPrefix(value) {
  value = String(value || "");
  return /^(?:\.\.\/)*(?:(?:de|en|es|pt|fr|ru|ar|hi|ko|zh|nl|id|bn|ja|he)\/)?$/.test(value) ? value : null;
}
function __ssParseArgAttrs(raw, rx) {
  if (!raw) return {};
  var out = {}, m;
  rx.lastIndex = 0;
  while ((m = rx.exec(raw)) !== null) out[m[1]] = __ssUnescapeHtml(m[2]);
  return out;
}
function __ssOwn(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
function __ssText(value) { return typeof value === "string" && value.trim() ? value : null; }
function __ssEscHtml(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function __ssEscAttr(s) { return __ssEscHtml(s).replace(/"/g, "&quot;"); }
var __SS_HTML_ENTS = { "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">", "&amp;": "&" };
function __ssUnescapeHtml(s) {
  if (!s || s.indexOf("&") < 0) return s || "";
  return String(s).replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|quot|apos|lt|gt|amp);/g, function (m, dec, hex) {
    if (dec) return String.fromCodePoint(parseInt(dec, 10));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return __ssOwn(__SS_HTML_ENTS, m) ? __SS_HTML_ENTS[m] : m;
  });
}
function __ssSubstUi(tmpl, args) {
  if (!args || tmpl.indexOf("{") < 0) return tmpl;
  return tmpl.replace(/\{([A-Za-z0-9_]+)\}/g, function (m, k) {
    return __ssOwn(args, k) ? String(args[k]) : m;
  });
}
function __ssJoinUiPhrases(cat, pids) {
  var out = "";
  for (var i = 0; i < pids.length; i++) {
    var pid = pids[i];
    var val = __ssOwn(cat.langP, pid) ? cat.langP[pid] : (__ssOwn(cat.baseP, pid) ? cat.baseP[pid] : null);
    if (val === null) return __ssGapText(null, "gap_ui_phrase", { pid: pid }, cat);
    out += val;
  }
  return out;
}
function __ssHasUiKey(cat, key) {
  if (!cat) return false;
  return __ssOwn(cat.langS, key) || __ssOwn(cat.baseS, key);
}
function __ssResolveUiRaw(cat, entry) {
  if (typeof entry === "string") return entry;
  if (Array.isArray(entry) && entry.length === 2 && entry[0] === "!m") {
    var inner = __ssResolveUi(cat, String(entry[1]));
    var tip = __ssResolveUi(cat, "ui.missing_tip");
    return '<span class="i18n-missing" lang="de" dir="ltr" title="' + __ssEscAttr(tip) + '" data-gap-kind="translations_missing">' + inner + "</span>";
  }
  if (Array.isArray(entry)) return __ssJoinUiPhrases(cat, entry);
  return String(entry);
}
function __ssResolveUi(cat, key, args) {
  if (!cat) return __ssGapText(null, "gap_ui_catalog", { key: key });
  var entry;
  if (__ssOwn(cat.langS, key)) entry = cat.langS[key];
  else if (__ssOwn(cat.baseS, key)) entry = cat.baseS[key];
  else return __ssGapText(null, "gap_ui_key", { key: key }, cat);
  if (Array.isArray(entry) && entry.length === 2 && entry[0] === "!m") {
    return __ssResolveUi(cat, String(entry[1]), args);
  }
  return __ssSubstUi(__ssResolveUiRaw(cat, entry), args);
}
function __ssResolveUiHtml(cat, key, args) {
  if (!__ssHasUiKey(cat, key)) {
    return '<span class="chrome-gap" data-gap-kind="ui_i18n_missing">' + __ssEscHtml(__ssGapText(null, "gap_ui_key", { key: key }, cat)) + "</span>";
  }
  var entry = __ssOwn(cat.langS, key) ? cat.langS[key] : cat.baseS[key];
  if (Array.isArray(entry) && entry.length === 2 && entry[0] === "!m") {
    var inner = __ssEscHtml(__ssResolveUi(cat, String(entry[1]), args));
    var tip = __ssResolveUi(cat, "ui.missing_tip");
    return '<span class="i18n-missing" lang="de" dir="ltr" title="' + __ssEscAttr(tip) + '" data-gap-kind="translations_missing">' + inner + "</span>";
  }
  if (Array.isArray(entry) && entry.length === 2 && entry[0] === "!h") {
    return __ssSubstUi(__ssResolveUi(cat, String(entry[1]), args), args);
  }
  return __ssEscHtml(__ssSubstUi(__ssResolveUiRaw(cat, entry), args));
}
function __ssGapFormat(template, vars) {
  if (!vars) return template;
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, function (match, name) {
    return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
  });
}
function __ssGapFallback(doc, key, vars, fallback) {
  var html = doc ? doc.documentElement : null;
  var lang = html ? String(html.lang).toLowerCase().slice(0, 2) : "de";
  var table = __SS_GAP_TEXTS[lang] || __SS_GAP_TEXTS.en;
  var tmpl = table[key] || __SS_GAP_TEXTS.en[key];
  if (!tmpl) tmpl = fallback || key;
  return __ssGapFormat(tmpl, vars);
}
function __ssGapText(doc, key, vars, cat, fallback) {
  var catalogKey = "ch." + key;
  if (__ssHasUiKey(cat, catalogKey)) return __ssResolveUi(cat, catalogKey, vars);
  var uic = doc ? doc._autodocsUiCat : null;
  if (uic && uic.hasKey) {
    if (uic.hasKey(uic.cat, catalogKey)) return uic.resolveKey(uic.cat, catalogKey, vars);
  }
  return __ssGapFallback(doc, key, vars, fallback);
}
function __ssVisText(visPair, entry, overlay) {
  var ov = overlay ? overlay.vis : null;
  var tr = Array.isArray(ov) ? ov[entry.vis] : "";
  if (typeof tr === "string" && tr) return tr;
  return String(visPair[1]);
}
function __ssAfterBodyReady(v, hasGap) {
  if (!hasGap || typeof location === "undefined") return;
  if (!location.hash || !v) return;
  var fold = v.AutodocsFold;
  if (!fold) return;
  if (typeof fold.afterBodyReady === "function") fold.afterBodyReady();
  else if (typeof fold.zumAnker === "function") fold.zumAnker();
}
function __ssApplyVisBadge(doc, nav, tree, entry, overlay) {
  if (typeof entry.vis !== "number") return;
  if (!Array.isArray(tree.vis)) return;
  var visPair = tree.vis[entry.vis];
  if (!Array.isArray(visPair) || visPair.length !== 2) return;
  if (!visPair[1]) return;
  var badge = doc.createElement("span");
  badge.setAttribute("class", String(visPair[0] || "vis-tag"));
  badge.textContent = __ssVisText(visPair, entry, overlay);
  nav.appendChild(badge);
}

function __ssMarkLoaderMissing(doc, prop) {
  if (prop) doc[prop] = true;
  var html = doc.documentElement, view = doc.defaultView;
  if (html.getAttribute("data-body-state") !== "ready") return;
  if (html.getAttribute("data-cards-state") !== "pending" || view.KartenLader) return;
  if (!doc._autodocsLoaderFailed && !doc._autodocsDclDone) return;
  var arts = doc.querySelectorAll('article[data-kl="0"]');
  for (var i = 0; i < arts.length; i++) {
    arts[i].setAttribute("data-kl", "gap");
    var ph = arts[i].querySelector(":scope > .rec-lazy");
    if (!ph) continue;
    ph.style.minHeight = "";
    var note = doc.createElement("p");
    note.className = "dim card-gap-note";
    note.setAttribute("data-gap-kind", "card_loader_missing");
    note.textContent = __ssGapText(doc, "gap_loader");
    ph.appendChild(note);
  }
  var rows = doc.querySelectorAll('.nsx-ds[data-kl="0"]');
  for (var j = 0; j < rows.length; j++) rows[j].setAttribute("data-kl", "gap");
  html.setAttribute("data-cards-state", "gap");
  delete doc._autodocsBodyRaw;
  doc.dispatchEvent(new view.CustomEvent("autodocs:cards-ready", { detail: { state: "gap" } }));
}
async function __ssStartCardFetch(doc, gap, optFn) {
  if (!doc._autodocsDclTracked) {
    doc._autodocsDclTracked = true;
    doc._autodocsDclDone = doc.readyState === "complete";
    if (!doc._autodocsDclDone) doc.addEventListener("DOMContentLoaded", __ssMarkLoaderMissing.bind(null, doc, "_autodocsDclDone"), { once: true });
  }
  var raw = gap.getAttribute("data-cards-src");
  if (!raw) return;
  var url = new URL(raw, doc.baseURI);
  if (doc.location && url.origin !== doc.location.origin) return;
  doc.documentElement.setAttribute("data-cards-state", "pending");
  var sc = doc.querySelector('script[src*="karten-lader.js"]');
  if (sc && !doc._autodocsLoaderWatched) {
    doc._autodocsLoaderWatched = true;
    sc.addEventListener("error", __ssMarkLoaderMissing.bind(null, doc, "_autodocsLoaderFailed"), { once: true });
  }
  var req = fetch(url.href, optFn(url.href, { cache: "default", credentials: "same-origin", redirect: "error", priority: "low" }))
    .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); });
  req.catch(Boolean);
  doc._autodocsCardsFetch = { url: url.href, promise: req };
}
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else {
    root.AutodocsSiteShell = api;
    if (typeof document !== "undefined") {
      api.fillChromeLabels(document);
      api.applyChrome(document);
      api.boot(document);
      api.loadNav(document);
      if (api.hasPendingBody(document)) {
        api.setBodyState(document, "pending");
        api.loadBody(document).catch(function (err) {
          api.failBody(document, err);
        });
      } else {
        api.loadUiCatalog(document).then(function (cat) {
          var hadFooterGap = !!document.querySelector('p.chrome-gap[data-chrome-gap="footer"]');
          var hadUiScript = !!document.getElementById("autodocs-ui-i18n");
          api.applyUiCatalog(document, cat);
          var v = document.defaultView || (typeof window !== "undefined" ? window : null);
          if (!hadUiScript && cat && cat.lang !== "de") {
            if (v && typeof v.initRecordPage === "function") v.initRecordPage();
          }
          __ssAfterBodyReady(v, hadFooterGap);
        }).catch(function (err) {
          api.failUiCatalog(document, err);
        });
      }
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var SCHEMA = __SS_SCHEMA;
  var LANGS = __SS_LANGS;
  var REQUIRED_DOMAINS = __SS_REQUIRED_DOMAINS;
  var ALLOWED_EXTERNAL = __SS_ALLOWED_EXTERNAL;
  var ID = __SS_ID;
  var SAFE_PATH = __SS_SAFE_PATH;

  var own = __ssOwn;
  var text = __ssText;
  var supportedLang = __ssSupportedLang;
  var safePrefix = __ssSafePrefix;
  var safeLangPrefix = __ssSafeLangPrefix;
  function validTarget(target) {
    if (!target || typeof target !== "object" || Array.isArray(target)) return null;
    if (target.kind === "lang" || target.kind === "root") {
      var path = text(target.path);
      return path && SAFE_PATH.test(path) ? { kind: target.kind, path: path } : null;
    }
    if (target.kind === "external") {
      var href = text(target.href);
      return href && own(ALLOWED_EXTERNAL, href) ? { kind: "external", href: href } : null;
    }
    return null;
  }
  function validateConfig(raw) {
    if (!raw || raw.schema !== SCHEMA || !text(raw.revision) || !text(raw.project_title)) return null;
    if (!Array.isArray(raw.domains) || raw.domains.length !== REQUIRED_DOMAINS.length ||
        !raw.labels || typeof raw.labels !== "object") return null;
    var domains = [], seen = {};
    for (var i = 0; i < raw.domains.length; i++) {
      var d = raw.domains[i], target;
      if (!d || !ID.test(d.id || "") || seen[d.id] || d.group !== "primary") return null;
      target = validTarget(d.target);
      if (!target) return null;
      seen[d.id] = true;
      domains.push({ id: d.id, group: d.group, target: target });
    }
    if (REQUIRED_DOMAINS.some(function (id) { return !seen[id]; })) return null;
    var labels = {};
    for (var l = 0; l < LANGS.length; l++) {
      var lang = LANGS[l], src = raw.labels[lang], names = {};
      if (!src || !text(src.nav) || !text(src.search) ||
          !text(src.search_placeholder) || !text(src.review) || !text(src.review_aria) ||
          !src.domains || typeof src.domains !== "object") return null;
      for (var j = 0; j < domains.length; j++) {
        var id = domains[j].id, label = text(src.domains[id]);
        if (!label) return null;
        names[id] = label;
      }
      labels[lang] = {
        nav: src.nav, search: src.search,
        search_placeholder: src.search_placeholder, review: src.review,
        review_aria: src.review_aria, domains: names
      };
    }
    return { schema: SCHEMA, revision: raw.revision, project_title: raw.project_title, domains: domains, labels: labels };
  }
  function liveLangPrefix(host) {
    var home = host && host.querySelector ? host.querySelector("a.home") : null;
    var href = home && home.getAttribute("href");
    if (href && href.slice(-10) === "index.html") return safeLangPrefix(href.slice(0, -10));
    return safeLangPrefix(host && host.getAttribute("data-shell-lang-prefix"));
  }
  function resolveHref(target, prefixes) {
    var valid = validTarget(target);
    if (!valid) return null;
    if (valid.kind === "external") return valid.href;
    var prefix = valid.kind === "lang" ? safeLangPrefix(prefixes && prefixes.lang) : safePrefix(prefixes && prefixes.root);
    return prefix === null ? null : prefix + valid.path;
  }
  function applyConfig(doc, raw) {
    var config = validateConfig(raw);
    var host = doc && doc.querySelector && doc.querySelector("header.shell[data-site-shell]");
    if (!config || !host) return false;
    var linkedLang = doc.documentElement && doc.documentElement.getAttribute &&
      doc.documentElement.getAttribute("data-link-lang");
    var lang = supportedLang(linkedLang || host.getAttribute("data-shell-lang") ||
      (doc.documentElement && doc.documentElement.lang));
    var labels = config.labels[lang] || config.labels.en;
    var langPrefix = liveLangPrefix(host), rootPrefix = safePrefix(host.getAttribute("data-shell-root-prefix"));
    if (langPrefix === null || rootPrefix === null) return false;
    var hrefs = {}, byId = {};
    for (var i = 0; i < config.domains.length; i++) {
      var domain = config.domains[i];
      var href = resolveHref(domain.target, { lang: langPrefix, root: rootPrefix });
      if (!href) return false;
      hrefs[domain.id] = href;
      byId[domain.id] = domain;
    }

    var title = host.querySelector("a.home");
    if (title) {
      title.textContent = config.project_title;
      title.hidden = false;
    }
    var nav = host.querySelector("nav.shell-domains");
    if (nav) nav.setAttribute("aria-label", labels.nav);
    var links = host.querySelectorAll("a[data-domain]");
    for (var k = 0; k < links.length; k++) {
      var id = links[k].getAttribute("data-domain");
      if (!own(byId, id)) continue;
      links[k].textContent = labels.domains[id];
      links[k].hidden = false;
      links[k].setAttribute("href", hrefs[id]);
    }
    var active = host.getAttribute("data-shell-active-domain") || "explore";
    if (!own(byId, active)) active = "explore";
    for (var m = 0; m < links.length; m++) {
      if (links[m].getAttribute("data-domain") === active) links[m].setAttribute("aria-current", "page");
      else links[m].removeAttribute("aria-current");
    }
    var current = host.querySelector(".domain-current");
    if (current) current.textContent = labels.domains[active];
    var domainDropdown = host.querySelector("details.domain-dropdown");
    if (domainDropdown) domainDropdown.hidden = false;

    var form = host.querySelector("form.shell-search"), input = host.querySelector("[data-search-input]");
    if (form) form.setAttribute("action", hrefs.explore);
    if (input) {
      input.setAttribute("placeholder", labels.search_placeholder);
      input.setAttribute("aria-label", labels.search);
      var searchLabel = form && form.querySelector('label[for="' + input.id + '"]');
      if (searchLabel) searchLabel.textContent = labels.search;
    }
    var reviewbar = host.querySelector(".reviewbar"), reviewButton = host.querySelector("[data-review-open]");
    if (reviewbar) reviewbar.setAttribute("aria-label", labels.review_aria);
    if (reviewButton) {
      reviewButton.setAttribute("aria-label", labels.review);
      var children = reviewButton.children;
      for (var n = 0; n < children.length; n++) {
        if (children[n].tagName === "SPAN" && !children[n].classList.contains("review-count")) {
          children[n].textContent = labels.review;
          break;
        }
      }
    }
    host.setAttribute("data-site-shell-state", "enhanced");
    host.setAttribute("data-site-shell-revision", config.revision);
    var navGap = doc.querySelector('p.chrome-gap[data-chrome-gap="nav"]');
    if (navGap) navGap.remove();
    return true;
  }
  function hasPendingBody(doc) {
    return !!(doc && doc.querySelector && doc.querySelector("p.page-body-gap[data-body-src]"));
  }
  function setBodyState(doc, state) {
    if (!doc) return;
    if (doc.documentElement && doc.documentElement.setAttribute) {
      doc.documentElement.setAttribute("data-body-state", state);
    }
    var main = doc.getElementById && doc.getElementById("main");
    if (main && main.setAttribute) {
      main.setAttribute("data-body-state", state);
    }
  }
  function isBodyPending(doc) {
    if (!doc) return false;
    var main = doc.getElementById && doc.getElementById("main");
    var st = (main && main.getAttribute && main.getAttribute("data-body-state")) ||
      (doc.documentElement && doc.documentElement.getAttribute && doc.documentElement.getAttribute("data-body-state"));
    if (st === "ready" || st === "gap") return false;
    if (st === "pending") return true;
    return hasPendingBody(doc);
  }
  function shellRootPrefix(doc) {
    var host = doc.querySelector && doc.querySelector("header.shell[data-site-shell]");
    var prefix = host && host.getAttribute("data-shell-root-prefix");
    return prefix == null ? null : safePrefix(prefix);
  }
  function docAttr(d, name) { return (d && d.documentElement && d.documentElement.getAttribute(name)) || ""; }
  function ensureKShard(doc, base, srcDoc) {
    var view = doc.defaultView;
    if (view && view.KShard) return Promise.resolve(view.KShard);
    return new Promise(function (resolve) {
      var script = doc.createElement("script");
      var ksUrl = new URL(docAttr(doc, "data-kshard-src") || docAttr(srcDoc, "data-kshard-src") || "static/kshard.js", base).href;
      script.src = ksUrl;
      var ksInt = stampedFetchOptions(ksUrl, {}).integrity;
      if (ksInt) script.integrity = ksInt;
      script.onload = function () { resolve(doc.defaultView.KShard || null); };
      script.onerror = function () { resolve(null); };
      (doc.head || doc.documentElement).appendChild(script);
    });
  }
  function slotBytesToText(value) {
    if (typeof value === "string") return value;
    if (value && typeof TextDecoder === "function") return new TextDecoder("utf-8").decode(value);
    return "";
  }
  function directSlotTemplate(node) {
    if (!node) return null;
    if (node.children) {
      for (var i = 0; i < node.children.length; i++) {
        var ch = node.children[i];
        if (ch.tagName === "TEMPLATE" && ch.hasAttribute && ch.hasAttribute("data-slot")) return ch;
      }
      return null;
    }
    return node.querySelector ? node.querySelector(":scope > template[data-slot]") : null;
  }
  function readInlineSlot(node, kind) {
    var tpl = directSlotTemplate(node);
    if (!tpl) return "";
    return kind === "attr" ? (tpl.content ? tpl.content.textContent : tpl.textContent) : tpl.innerHTML;
  }
  function applySlotWrappers(node, text) {
    var markers = node.querySelectorAll ? node.querySelectorAll("template[data-slot-wrapper]") : [];
    var tagMarkers = node.querySelectorAll ? node.querySelectorAll("template[data-slot-tag-wrap]") : [];
    if (!markers.length && !tagMarkers.length) return text;
    var chars = Array.from(text);
    for (var index = markers.length - 1; index >= 0; index--) {
      var marker = markers[index];
      var start = Number(marker.getAttribute("data-slot-start"));
      var end = Number(marker.getAttribute("data-slot-end"));
      if (!Number.isInteger(start) || !Number.isInteger(end) ||
          start < 0 || end < start || end > chars.length) {
        throw new Error("Ungültige Position eines Slot-Lückenmarkers");
      }
      chars.splice(end, 0, "</span>");
      chars.splice(start, 0, marker.innerHTML.slice(0, -7));
    }
    if (tagMarkers.length) {
      var step1 = chars.join("");
      var tchars = Array.from(step1);
      for (var ti = tagMarkers.length - 1; ti >= 0; ti--) {
        var tm = tagMarkers[ti];
        var classAt = Number(tm.getAttribute("data-slot-class-at"));
        var tagAt = Number(tm.getAttribute("data-slot-tag-at"));
        var srcLang = tm.getAttribute("data-slot-lang") || "";
        var titleVal = tm.getAttribute("data-slot-title") || "";
        if (!Number.isInteger(tagAt) || tagAt < 0 || tagAt > tchars.length ||
            (classAt >= 0 && (!Number.isInteger(classAt) || classAt < 0 || classAt > tagAt))) {
          throw new Error("Ungültige Position eines Slot-Tag-Lückenmarkers");
        }
        if (classAt < 0) {
          tchars.splice(tagAt, 0, ' class="i18n-missing" lang="' + escAttr(srcLang) + '" dir="ltr" title="' + escAttr(titleVal) + '" data-gap-kind="translations_missing"');
        } else {
          tchars.splice(tagAt, 0, ' lang="' + escAttr(srcLang) + '" dir="ltr" title="' + escAttr(titleVal) + '" data-gap-kind="translations_missing"');
          tchars.splice(classAt, 0, " i18n-missing");
        }
      }
      return tchars.join("");
    }
    return chars.join("");
  }
  var escHtml = __ssEscHtml;
  var escAttr = __ssEscAttr;
  var unescapeHtml = __ssUnescapeHtml;
  var substUi = __ssSubstUi;
  var joinUiPhrases = __ssJoinUiPhrases;
  var hasUiKey = __ssHasUiKey;
  var resolveUiRaw = __ssResolveUiRaw;
  var resolveUi = __ssResolveUi;
  var resolveUiHtml = __ssResolveUiHtml;
  function recHistAlert(cat) {
    var droppedAlertBody = resolveUi(cat, "rh.dropped_alert_body");
    return cat && cat.lang !== "de" && !__ssOwn(cat.langS || {}, "rh.dropped_alert_body")
      ? '<span class="i18n-missing" lang="de" dir="ltr" title="' + escAttr(resolveUi(cat, "ui.missing_tip")) + '" data-gap-kind="translations_missing">' + droppedAlertBody + "</span>"
      : droppedAlertBody;
  }

  function renderRecHist(cat, data, overrideAv) {
    data = Object.assign({ sk: "rh.summary" }, data);
    var cid = String(data.cid || ""), rid = String(data.rid || ""), ar = String(data.ar || ""), av = String(data.av || "");
    if (overrideAv) av = overrideAv.indexOf("@") >= 0 ? overrideAv : (cid + "@" + overrideAv);
    var shortVid = av.indexOf("@") >= 0 ? av.split("@").pop() : av;
    var droppedSet = Object.create(null), dList = data.d || [];
    for (var di = 0; di < dList.length; di++) droppedSet[dList[di]] = true;
    var isDropped = !!data.id, isDroppedInCur = !!data.idc, rawV = data.v, versions;
    if (rawV && rawV.length) {
      versions = rawV.slice();
      if (overrideAv && versions.length === 1) versions = [[versions[0][0], av, versions[0][2]]];
    } else versions = [[ar, av, "-"]];
    var knownRels = [], seenRels = Object.create(null);
    for (var vi = 0; vi < versions.length; vi++) {
      var r = versions[vi][0];
      if (r && !seenRels[r]) { seenRels[r] = true; knownRels.push(r); }
    }
    var relOpts = [];
    for (var ri = 0; ri < knownRels.length; ri++) {
      var kr = knownRels[ri], sel = kr === ar ? " selected" : "";
      var lbl = droppedSet[kr] ? resolveUi(cat, "rh.opt_dropped", { rel: kr }) : (kr === ar ? resolveUi(cat, "rh.opt_current", { rel: kr }) : kr);
      relOpts.push('<option value="' + escAttr(kr) + '"' + sel + ">" + escHtml(lbl) + "</option>");
    }
    var timelineHtml = "";
    if (versions.length > 1 || isDropped) {
      var rows = [], activePill = resolveUi(cat, "rh.active_pill"), inspectBtn = resolveUi(cat, "rh.inspect_btn");
      for (var ti = 0; ti < versions.length; ti++) {
        var row = versions[ti], vRelRaw = row[0] || "-", vIdRaw = row[1] || "-", vDateRaw = row[2] || "-";
        var vShort = escHtml(vIdRaw.indexOf("@") >= 0 ? vIdRaw.split("@").pop() : vIdRaw);
        var isActive = (vIdRaw === av && !isDroppedInCur);
        var activeMark = isActive ? ' <span class="rec-active-pill">' + escHtml(activePill) + "</span>" : "";
        rows.push('<li class="rec-version-entry' + (isActive ? " is-active" : "") + '" data-version-id="' + escAttr(row[1] || "") + '">' +
          '<span class="rec-ver-rel">' + escHtml(vRelRaw) + '</span><code class="rec-ver-id" title="' + escHtml(vIdRaw) + '">' + vShort + '</code>' +
          '<span class="rec-ver-date">' + escHtml(vDateRaw) + "</span>" + activeMark +
          '<button type="button" class="rec-ver-inspect-btn" data-inspect-version="' + escAttr(row[1] || "") + '" data-canonical-id="' + escAttr(cid) + '">' + escHtml(inspectBtn) + "</button></li>");
      }
      if (isDropped) {
        var firstDrop = data.fd || "", latDrop = data.ld || "";
        rows.push('<li class="rec-version-entry rec-version-dropped" data-version-id="dropped"><span class="rec-ver-rel">' + escHtml(latDrop || firstDrop) +
          '</span><span class="rec-ver-dropped-icon" title="' + escAttr(resolveUi(cat, "rh.dropped_icon_title")) + '">🚫</span>' +
          '<span class="rec-ver-dropped-label">' + escHtml(resolveUi(cat, "rh.dropped_ab", { rel: firstDrop })) + "</span></li>");
      }
      timelineHtml = '<div class="rec-version-timeline">\n<h5>' + escHtml(resolveUi(cat, "rh.recorded_revs", { n: versions.length })) + '</h5>\n<ul class="rec-version-list">\n' + rows.join("") + "\n</ul>\n</div>";
    }
    var droppedAlertHtml = recHistAlert(cat);
    var backBtnTxt = resolveUi(cat, "rh.back_btn");
    var backBtnHtml = backBtnTxt.indexOf("× ") === 0 ? "&times; " + escHtml(backBtnTxt.slice(2)) : escHtml(backBtnTxt);
    var versionNavHtml = [
      '<div class="rec-version-nav" data-canonical-id="' + escAttr(cid) + '" data-record-id="' + escAttr(rid) + '" data-current-release="' + escAttr(ar) + '">',
      '<div class="rec-version-nav-bar">', '<span class="rec-version-nav-title">' + escHtml(resolveUi(cat, "rh.pit_title")) + "</span>",
      '<div class="rec-version-controls">', '<label class="rec-asof-label">' + escHtml(resolveUi(cat, "rh.release_label")),
      '<select class="rec-asof-select" data-asof-select="' + escAttr(cid) + '">', relOpts.join(""), "</select>", "</label>",
      '<button type="button" class="rec-asof-btn" data-asof-btn="' + escAttr(cid) + '">' + escHtml(resolveUi(cat, "rh.view_btn")) + "</button>",
      "</div>", "</div>", timelineHtml,
      '<div class="rec-asof-display" data-asof-display="' + escAttr(cid) + '" hidden>',
      '<div class="rec-asof-banner">', '<span class="rec-asof-indicator">' + escHtml(resolveUi(cat, "rh.hist_snap")) + " <strong data-asof-label></strong></span>",
      '<button type="button" class="rec-asof-close" data-asof-close="' + escAttr(cid) + '">' + backBtnHtml + "</button>", "</div>",
      '<div class="rec-asof-dropped-alert" data-asof-dropped-alert hidden>', '<span class="rec-ver-dropped-icon">🚫</span>', droppedAlertHtml, "</div>",
      '<div class="rec-asof-content">', '<div class="rec-asof-section">', '<h6 class="rec-asof-heading">' + escHtml(resolveUi(cat, "rh.h_req_text")) + "</h6>",
      '<pre class="rec-asof-text" data-asof-text></pre>', "</div>",
      '<div class="rec-asof-section rec-asof-decisions-wrap" data-asof-decisions-wrap hidden>', '<h6 class="rec-asof-heading">' + escHtml(resolveUi(cat, "rh.h_decisions")) + "</h6>",
      '<ul class="rec-asof-decisions" data-asof-decisions></ul>', "</div>",
      '<div class="rec-asof-section rec-asof-graph-wrap" data-asof-graph-wrap hidden>', '<h6 class="rec-asof-heading">' + escHtml(resolveUi(cat, "rh.h_graph")) + "</h6>",
      '<ul class="rec-asof-graph" data-asof-graph></ul>', "</div>", "</div>", "</div>", "</div>"
    ].join("\n");
    return [
      '<details class="rec-history-panel">', "<summary>",
      '<span class="rec-version-badge" title="' + escAttr(resolveUi(cat, "rh.ver_title")) + '">' + escHtml(resolveUi(cat, "rh.ver_prefix")) + "<code>" + escHtml(shortVid) + "</code></span>",
      '<span class="rec-history-summary-text">' + escHtml(resolveUi(cat, data.sk, { n: versions.length })) + "</span>", "</summary>",
      '<div class="rec-history-body">', "<dl><dt>" + escHtml(resolveUi(cat, "rh.active_ver")) + "</dt><dd><code>" + escHtml(av) + "</code></dd></dl>",
      versionNavHtml, "</div>", "</details>"
    ].join("\n");
  }
  function resolveSlotKey(cat, key, args, missing, attrName) {
    if (key === "ui.ai_lang_notice") {
      var body = resolveUi(cat, "ui.ai_lang_notice");
      if (!body) return "";
      return '<div class="ai-lang-notice" style="' + escAttr(resolveUi(cat, "ui.ai_lang_notice_style")) + '">' + body + "</div>";
    }
    if (key === "ui.ai_gap_el") {
      var a = Object.assign({ g: "ui.ai_gap_no_text", kind: "guide_not_generated", rel: "", have: "", sa: "" }, args);
      var ka = a.kind ? ' data-gap-kind="' + escAttr(a.kind) + '"' : "";
      var ra = a.rel ? ' data-gap-release="' + escAttr(a.rel) + '"' : "";
      return '<p class="dim ai-gap-note"' + ka + ra + a.sa + ">" + escHtml(resolveUi(cat, a.g, { rel: a.rel, have: a.have })) + "</p>";
    }
    if (key === "ui.fold_ai_gap") {
      var fa = Object.assign({ da: "", ha: ' class="sect"', lead: "", tail: "", end: "", h: "", ht: "", hb: "", hdl: "", hdi: "🔍" }, args);
      var heading = fa.h ? resolveUi(cat, fa.h) : fa.ht;
      var inner = resolveSlotKey(cat, "ui.ai_gap_el", fa, false, "");
      var hb = fa.hb;
      if (!hb && fa.hdt) {
        var hdl = escAttr(fa.hdl);
        hb = '<button type="button" class="ai-badge-dossier-btn dossier-open-link" data-dossier-target="' +
          escAttr(fa.hdt) + '" data-dossier-src="' + escAttr(fa.hdt) + '.html" title="' + hdl +
          '" aria-label="' + hdl + '">' + fa.hdi + "</button>" + (fa.hsp ? "</span>" : "");
      }
      return "<details" + fa.da + "><summary><h2" + fa.ha + ">" + escHtml(heading) + hb + "</h2></summary>" + fa.lead + inner + fa.tail + "</details>" + fa.end;
    }
    if (!hasUiKey(cat, key)) {
      var missMsg = __ssGapText(null, "gap_ui_key", { key: key }, cat);
      if (attrName) return " " + attrName + '="' + escAttr(missMsg) + '"';
      return '<span class="chrome-gap" data-gap-kind="ui_i18n_missing">' + escHtml(missMsg) + "</span>";
    }
    var val = resolveUi(cat, key, args);
    if (key.indexOf("c.") === 0 && args) {
      if (args.wslead) val = args.wslead + val;
      if (args.wstail) val = val + args.wstail;
    }
    if (missing) {
      var tip = resolveUi(cat, "ui.missing_tip");
      val = '<span class="i18n-missing" lang="de" dir="ltr" title="' + escAttr(tip) + '" data-gap-kind="translations_missing">' + val + "</span>";
    }
    if (attrName) return " " + attrName + '="' + escAttr(val) + '"';
    return val;
  }
  var ARG_ATTR_RE = / data-i18n-arg-([a-z0-9_-]+)="([^"]*)"/g;
  var ATTR_ARG_RE = / data-i18n-attr-arg-([a-z0-9_-]+)="([^"]*)"/g;
  var BODY_I18N_RE = /<span data-i18n-text="([^"]+)"((?: data-i18n-arg-[a-z0-9_-]+="[^"]*")*)(?: data-i18n-tail="([^"]*)")?><\/span>| data-i18n-key="([^"]+)"((?: data-i18n-arg-[a-z0-9_-]+="[^"]*")*)>| data-i18n-attr="([^"]+)"((?: data-i18n-attr-arg-[a-z0-9_-]+="[^"]*")*)|<div data-rec-hist="([^"]+)" data-rec-hist-id="([^"]+)"><\/div>/g;

  var parseArgAttrs = __ssParseArgAttrs;
  function expandBodyI18n(html, cat, recHistOverrides) {
    if (html.indexOf("data-i18n-text=") < 0 && html.indexOf("data-i18n-key=") < 0 &&
        html.indexOf("data-i18n-attr=") < 0 && html.indexOf("data-rec-hist=") < 0) {
      return html;
    }
    var ovs = recHistOverrides || {};
    BODY_I18N_RE.lastIndex = 0;
    return html.replace(BODY_I18N_RE, function (_all, tKey, tArgs, tTail, kKey, kArgs, aSpec, aArgs, rhRaw, rhId) {
      if (tKey != null) {
        var tail = tTail ? unescapeHtml(tTail) : "";
        return escHtml(resolveUi(cat, tKey, parseArgAttrs(tArgs, ARG_ATTR_RE))) + tail;
      }
      if (kKey != null) {
        return ">" + resolveUiHtml(cat, kKey, parseArgAttrs(kArgs, ARG_ATTR_RE));
      }
      if (aSpec != null) {
        var aParsed = parseArgAttrs(aArgs, ATTR_ARG_RE);
        var specs = aSpec.split(";"), res = "";
        for (var i = 0; i < specs.length; i++) {
          var colon = specs[i].indexOf(":");
          if (colon < 0) continue;
          res += " " + specs[i].slice(0, colon) + '="' + escAttr(resolveUi(cat, specs[i].slice(colon + 1), aParsed)) + '"';
        }
        return res;
      }
      var data = JSON.parse(unescapeHtml(rhRaw));
      return renderRecHist(cat, data, own(ovs, rhId) ? ovs[rhId] : null);
    });
  }
  function elementArgAttrs(el, prefix) {
    var args = {};
    if (!el || !el.attributes) return args;
    for (var i = 0; i < el.attributes.length; i++) {
      var a = el.attributes[i];
      if (a.name.indexOf(prefix) === 0) args[a.name.slice(prefix.length)] = a.value;
    }
    return args;
  }
  function loadUiCatalog(doc) {
    if (!doc || typeof fetch !== "function") return Promise.reject(new Error("Daten fehlen: UI-Katalog"));
    if (doc._autodocsUiCatalogPromise) return doc._autodocsUiCatalogPromise;
    var prefix = shellRootPrefix(doc);
    if (prefix === null) return Promise.reject(new Error("Daten fehlen: Website-Wurzel"));
    var root;
    try {
      root = new URL(prefix || "./", doc.baseURI || (doc.location && doc.location.href) || undefined);
    } catch (e) {
      return Promise.reject(new Error("Ungültige Website-Wurzel"));
    }
    if (doc.location && root.origin !== doc.location.origin) {
      return Promise.reject(new Error("Ungültige Website-Wurzel"));
    }
    var lang = supportedLang(doc.documentElement && doc.documentElement.lang);
    var baseRef = (doc.documentElement && doc.documentElement.getAttribute("data-ui-base-src")) || "static/i18n/ui-base.json";
    var baseUrl = new URL(baseRef, root).href;
    var reqs = [fetchSameOriginJson(doc, baseUrl)];
    if (lang !== "de") {
      var langRef = (doc.documentElement && doc.documentElement.getAttribute("data-ui-lang-src")) || ("static/i18n/ui-" + lang + ".json");
      reqs.push(fetchSameOriginJson(doc, new URL(langRef, root).href));
    }
    doc._autodocsUiCatalogPromise = Promise.all(reqs).then(function (results) {
      var baseDoc = results[0];
      var langDoc = results.length > 1 ? results[1] : null;
      if (!baseDoc || baseDoc.schema !== "ui-i18n-base@1") {
        throw new Error("Ungültiger UI-Basiskatalog");
      }
      if (langDoc && (langDoc.schema !== "ui-i18n@1" || langDoc.lang !== lang)) {
        throw new Error("Ungültiger UI-Sprachkatalog (" + lang + ")");
      }
      return {
        lang: lang,
        baseP: baseDoc.p || {},
        langP: (langDoc && langDoc.p) || {},
        baseS: baseDoc.s || {},
        langS: (langDoc && langDoc.s) || {},
        baseF: baseDoc.f || {},
        langF: (langDoc && langDoc.f) || {},
        baseU: baseDoc.u || {},
        langU: (langDoc && langDoc.u) || {},
        notices: baseDoc.n || {}
      };
    });
    return doc._autodocsUiCatalogPromise;
  }
  function applyUiCatalog(doc, cat) {
    if (!doc || !cat) return false;
    var view = doc.defaultView || (typeof window !== "undefined" ? window : null);
    var data = view ? view.__autodocsChromeData : null;
    if (data && typeof data === "object") {
      if (!data.footers) data.footers = Object.create(null);
      if (!data.notices) data.notices = Object.create(null);
      var footers = Object.create(null);
      var fKeys = Object.keys(cat.baseF);
      for (var fi = 0; fi < fKeys.length; fi++) {
        var fk = fKeys[fi];
        var pids = own(cat.langF, fk) ? cat.langF[fk] : cat.baseF[fk];
        if (Array.isArray(pids)) footers[fk] = joinUiPhrases(cat, pids);
      }
      var lfKeys = Object.keys(cat.langF);
      for (var lfi = 0; lfi < lfKeys.length; lfi++) {
        var lfk = lfKeys[lfi];
        if (!own(footers, lfk) && Array.isArray(cat.langF[lfk])) footers[lfk] = joinUiPhrases(cat, cat.langF[lfk]);
      }
      data.footers[cat.lang] = footers;
      var nKeys = Object.keys(cat.notices);
      for (var ni = 0; ni < nKeys.length; ni++) {
        var nk = nKeys[ni], ck = cat.notices[nk];
        var nPids = own(cat.langU, ck) ? cat.langU[ck] : cat.baseU[ck];
        if (Array.isArray(nPids)) data.notices[nk] = joinUiPhrases(cat, nPids);
      }
    }
    if (cat.lang !== "de" && doc.head && !doc.getElementById("autodocs-ui-i18n")) {
      var uiTable = {};
      var uKeys = Object.keys(cat.langU);
      for (var ui = 0; ui < uKeys.length; ui++) {
        var uk = uKeys[ui];
        if (!own(cat.baseU, uk)) continue;
        var src = joinUiPhrases(cat, cat.baseU[uk]);
        var tr = joinUiPhrases(cat, cat.langU[uk]);
        if (src && tr) uiTable[src] = tr;
      }
      var scriptEl = doc.createElement("script");
      scriptEl.type = "application/json";
      scriptEl.id = "autodocs-ui-i18n";
      scriptEl.setAttribute("data-lang", cat.lang);
      scriptEl.text = JSON.stringify(uiTable).replace(/<\//g, "<\\/");
      doc.head.appendChild(scriptEl);
    }
    if (doc.documentElement && doc.documentElement.setAttribute) {
      doc.documentElement.setAttribute("data-ui-state", "ready");
    }
    applyChrome(doc);
    fillChromeLabels(doc, cat);
    doc._autodocsUiCat = { cat: cat, hasKey: hasUiKey, resolveKey: resolveUi, joinPhrases: joinUiPhrases, resolveRaw: resolveUiRaw };
    if (view && view.__autodocsLocalizeNav) view.__autodocsLocalizeNav(doc);
    return true;
  }
  function failUiCatalog(doc, err) {
    if (!doc) return;
    if (doc.documentElement && doc.documentElement.setAttribute) {
      doc.documentElement.setAttribute("data-ui-state", "gap");
    }
    var msg = err && err.message ? err.message : "UI-Katalog fehlt";
    var fGap = doc.querySelector && doc.querySelector('p.chrome-gap[data-chrome-gap="footer"]');
    if (fGap && !fGap.textContent) fGap.textContent = __ssGapText(doc, "gap_footer") + " (" + msg + ")";
    var nGap = doc.querySelector && doc.querySelector('p.chrome-gap[data-chrome-gap="nav"]');
    if (nGap && !nGap.textContent) nGap.textContent = __ssGapText(doc, "gap_nav") + " (" + msg + ")";
  }
  function slotIdsFor(el, id) {
    var also = el && el.getAttribute ? el.getAttribute("data-slot-also") : "";
    if (!also) return [id];
    var extra = also.split(/[,\s]+/).filter(Boolean);
    return extra.length ? [id].concat(extra) : [id];
  }
  function assignSlotIds(bucket, ids, value) {
    for (var i = 0; i < ids.length; i++) bucket[ids[i]] = value;
  }
  function directSlotPartTemplates(node) {
    var out = [];
    if (!node || !node.children) return out;
    for (var i = 0; i < node.children.length; i++) {
      var ch = node.children[i];
      if (ch.tagName === "TEMPLATE" && ch.hasAttribute && ch.hasAttribute("data-slot-part")) {
        out.push(ch);
      }
    }
    return out;
  }
  function resolveSlotPayloadsFrom(doc, main, catOrPromise, srcDoc) {
    var map = { guide: {}, i18n: {}, attr: {}, recHistAv: {} };
    if (!main || !main.querySelectorAll) return Promise.resolve(map);
    var nodes = main.querySelectorAll(":scope > [data-shell-slot]");
    var groups = new Map();
    var i18nSlots = [];
    var compositeSlots = [];
    function queueKey(key) {
      var lang = key.split("/")[0];
      if (LANGS.indexOf(lang) < 0 || !/^[a-z]+\/[0-9a-f]{64}$/.test(key)) {
        return new Error("Ungültiger Slottext: " + key);
      }
      if (!groups.has(lang)) groups.set(lang, new Set());
      groups.get(lang).add(key);
      return null;
    }
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var kind = el.getAttribute("data-shell-slot");
      var id = el.getAttribute("data-slot-id");
      if (!kind || !id || !own(map, kind)) continue;
      var ids = slotIdsFor(el, id);
      var rhAv = el.getAttribute("data-rec-hist-av");
      if (rhAv) {
        assignSlotIds(map.recHistAv, ids, rhAv);
        continue;
      }
      var i18nKey = el.getAttribute("data-i18n-key");
      if (i18nKey) {
        i18nSlots.push({
          el: el, kind: kind, ids: ids, key: i18nKey,
          missing: el.getAttribute("data-i18n-missing") === "1",
          attrName: el.getAttribute("data-i18n-attr-name") || ""
        });
        continue;
      }
      var multiKeys = el.getAttribute("data-slot-keys");
      if (multiKeys) {
        var kList = multiKeys.split(/[,\s]+/).filter(Boolean);
        var partsSpec = [];
        for (var mk = 0; mk < kList.length; mk++) {
          var kErr = queueKey(kList[mk]);
          if (kErr) return Promise.reject(kErr);
          partsSpec.push({ key: kList[mk] });
        }
        compositeSlots.push({ node: el, kind: kind, ids: ids, parts: partsSpec });
        continue;
      }
      if (el.getAttribute("data-slot-parts") === "1") {
        var tpls = directSlotPartTemplates(el);
        var pSpec = [];
        for (var tp = 0; tp < tpls.length; tp++) {
          var pk = tpls[tp].getAttribute("data-slot-key");
          if (pk) {
            var pErr = queueKey(pk);
            if (pErr) return Promise.reject(pErr);
            pSpec.push({ key: pk });
          } else {
            var pLit = kind === "attr"
              ? (tpls[tp].content ? tpls[tp].content.textContent : tpls[tp].textContent)
              : tpls[tp].innerHTML;
            pSpec.push({ literal: pLit });
          }
        }
        compositeSlots.push({ node: el, kind: kind, ids: ids, parts: pSpec });
        continue;
      }
      var key = el.getAttribute("data-slot-key");
      if (!key) {
        assignSlotIds(map[kind], ids, readInlineSlot(el, kind));
        continue;
      }
      var err = queueKey(key);
      if (err) return Promise.reject(err);
      compositeSlots.push({ node: el, kind: kind, ids: ids, parts: [{ key: key }] });
    }
    var tasks = [];
    if (i18nSlots.length) {
      var catP = catOrPromise ? Promise.resolve(catOrPromise) : loadUiCatalog(doc);
      tasks.push(catP.then(function (cat) {
        for (var j = 0; j < i18nSlots.length; j++) {
          var s = i18nSlots[j];
          var args = elementArgAttrs(s.el, "data-i18n-arg-");
          assignSlotIds(map[s.kind], s.ids, resolveSlotKey(cat, s.key, args, s.missing, s.attrName));
        }
      }));
    }
    if (groups.size || compositeSlots.length) {
      var fetched = Object.create(null);
      var fetchTask;
      if (groups.size) {
        var prefix = shellRootPrefix(doc);
        if (prefix === null) return Promise.reject(new Error("Daten fehlen: Website-Wurzel"));
        var root = new URL(prefix || "./", doc.baseURI);
        if (doc.location && root.origin !== doc.location.origin) return Promise.reject(new Error("Ungültige Website-Wurzel"));
        var stamps = [docAttr(doc, "data-slot-index-stamps"), srcDoc !== doc ? docAttr(srcDoc, "data-slot-index-stamps") : ""].filter(Boolean).join(",");
        var prefetched = Object.create(null);
        var needKs = !(doc.defaultView && doc.defaultView.KShard);
        groups.forEach(function (_keySet, lang) {
          var base = new URL("seiten-slots/" + lang + "/", root).href, m = new RegExp("(?:^|,)" + lang + ":([^,]+)").exec(stamps);
          var idxUrl = base + "index.json" + (m ? "?v=" + m[1] : "");
          var pending = needKs ? fetch(idxUrl, stampedFetchOptions(idxUrl, { credentials: "same-origin", redirect: "error", priority: "high" })) : null;
          if (pending) pending.catch(Boolean);
          prefetched[lang] = { base: base, fetchOpts: { fetch: function (url, init) {
            if (url !== base + "index.json") return fetch(url, init);
            var hit = (!init || init.cache !== "reload") ? pending : null; pending = null;
            return hit || fetch(idxUrl, stampedFetchOptions(idxUrl, Object.assign({ credentials: "same-origin", redirect: "error" }, init)));
          } } };
        });
        fetchTask = ensureKShard(doc, root, srcDoc).then(function (api) {
          if (!api) throw new Error("Daten fehlen: static/kshard.js");
          return Promise.all(Array.from(groups, function (group) {
            var lang = group[0], path = "seiten-slots/" + lang + "/", pf = prefetched[lang], keyArr = Array.from(group[1]);
            return api.open(pf.base, pf.fetchOpts).getMany(keyArr).then(function (table) {
              for (var ki = 0; ki < keyArr.length; ki++) {
                var name = keyArr[ki], text = slotBytesToText(table[name]);
                if (!text) throw new Error("Daten fehlen: Slottext " + name);
                fetched[name] = text;
              }
            }).catch(function (err) { throw new Error("Daten fehlen: " + path + " (" + err.message + ")"); });
          }));
        });
      } else {
        fetchTask = Promise.resolve();
      }
      tasks.push(fetchTask.then(function () {
        for (var ci = 0; ci < compositeSlots.length; ci++) {
          var cs = compositeSlots[ci];
          var joined = "";
          for (var pi = 0; pi < cs.parts.length; pi++) {
            var part = cs.parts[pi];
            joined += part.key ? fetched[part.key] : part.literal;
          }
          assignSlotIds(map[cs.kind], cs.ids, applySlotWrappers(cs.node, joined));
        }
      }));
    }
    if (!tasks.length) return Promise.resolve(map);
    return Promise.all(tasks).then(function () { return map; });
  }
  function resolveSlotPayloads(doc, catOrPromise) {
    return resolveSlotPayloadsFrom(doc, doc && doc.getElementById ? doc.getElementById("main") : null, catOrPromise);
  }
  function expandSlotPayloads(doc) { return resolveSlotPayloads(doc); }
  function revealFilledDropdowns(doc) {
    var list = doc.querySelectorAll("details.universe-dropdown[hidden], details.release-dropdown[hidden]");
    for (var i = 0; i < list.length; i++) {
      var sum = list[i].querySelector(":scope > summary");
      if (sum && sum.textContent && sum.textContent.trim()) list[i].hidden = false;
    }
  }
  function fillAttrText(doc, sel, fn, reveal) {
    var list = doc.querySelectorAll(sel), hit = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].textContent) continue;
      var val = fn(list[i]);
      if (!val) continue;
      list[i].textContent = val;
      if (reveal) list[i].hidden = false;
      hit = true;
    }
    return [list.length, hit];
  }
  function fillChromeLabels(doc, cat) {
    if (!doc || !doc.querySelectorAll) return false;
    var changed = fillAttrText(doc, "[data-chrome-rel]", function (n) { return n.getAttribute("data-chrome-rel"); }, true)[1];
    changed = fillAttrText(doc, "[data-chrome-label]", function (n) { return n.getAttribute("data-chrome-label"); }, true)[1] || changed;
    if (cat) {
      var keyNodes = doc.querySelectorAll("[data-i18n-key]");
      for (var ki = 0; ki < keyNodes.length; ki++) {
        var kn = keyNodes[ki];
        if (kn.hasAttribute && kn.hasAttribute("data-shell-slot")) continue;
        var key = kn.getAttribute("data-i18n-key");
        if (!key) continue;
        if (!hasUiKey(cat, key)) {
          kn.textContent = __ssGapText(doc, "gap_ui_key", { key: key }, cat);
          kn.setAttribute("data-gap-kind", "ui_i18n_missing");
          kn.hidden = false;
          changed = true;
        } else if (!kn.textContent) {
          kn.textContent = resolveUi(cat, key, elementArgAttrs(kn, "data-i18n-arg-"));
          kn.hidden = false;
          changed = true;
        }
      }
      var attrNodes = doc.querySelectorAll("[data-i18n-attr]");
      for (var ai = 0; ai < attrNodes.length; ai++) {
        var an = attrNodes[ai];
        if (an.hasAttribute && an.hasAttribute("data-shell-slot")) continue;
        var aArgs = elementArgAttrs(an, "data-i18n-attr-arg-"), specs = (an.getAttribute("data-i18n-attr") || "").split(";");
        for (var si = 0; si < specs.length; si++) {
          var colon = specs[si].indexOf(":");
          if (colon >= 0) { an.setAttribute(specs[si].slice(0, colon), resolveUi(cat, specs[si].slice(colon + 1), aArgs)); changed = true; }
        }
      }
    }
    var uniNames = { FO: "Foundation", AP: "Adaptive", CP: "Classic", CP_ERA: __ssGapText(null, "uni_era", undefined, cat, "damals Teil von Classic") };
    var extra = fillAttrText(doc, "a.document-pdf[data-release]:not([data-release-label])", function (n) { var r = n.getAttribute("data-release"); return r ? "PDF " + r : ""; }, true)[0] +
      fillAttrText(doc, ".document-platforms span[data-release][data-platform]", function (n) { var r = n.getAttribute("data-release"), p = n.getAttribute("data-platform"); return r && p ? p + " " + r : ""; }, false)[0] +
      fillAttrText(doc, "a[data-release][data-owner-platform]:not([data-release-label])", function (n) { return n.getAttribute("data-release"); }, true)[0] +
      fillAttrText(doc, "tr[data-release]:not([data-release-label]):not([data-release-to]) > th", function (n) { return n.parentNode ? n.parentNode.getAttribute("data-release") : ""; }, false)[0] +
      fillAttrText(doc, "tr[data-uni] > td.doc-uni", function (n) { var c = n.parentNode ? n.parentNode.getAttribute("data-uni") : ""; return own(uniNames, c) ? uniNames[c] : ""; }, false)[0];
    revealFilledDropdowns(doc);
    return changed || extra > 0;
  }
  var UNIVERSE_ROOTS = {
    "adaptive/index.html": true,
    "classic/index.html": true,
    "foundation/index.html": true
  };
  function relNavHref(fromPath, toPath) {
    var fromParts = String(fromPath || "").split("/").slice(0, -1);
    var toParts = String(toPath || "").split("/");
    var common = 0;
    while (common < fromParts.length && common < toParts.length - 1 && fromParts[common] === toParts[common]) {
      common += 1;
    }
    var ups = [];
    for (var i = common; i < fromParts.length; i++) ups.push("..");
    return ups.concat(toParts.slice(common)).join("/");
  }
  function resolveNavString(val, strings) {
    if (Array.isArray(val) && val.length === 2 && val[0] === "$" && typeof val[1] === "number") {
      return Array.isArray(strings) && typeof strings[val[1]] === "string" ? strings[val[1]] : "";
    }
    return typeof val === "string" ? val : "";
  }
  function mergeNavEntry(tree, overlay, path) {
    var base = tree && tree.pages && own(tree.pages, path) ? tree.pages[path] : null;
    var ov = overlay && overlay.pages && own(overlay.pages, path) ? overlay.pages[path] : null;
    if (!base && !ov) return null;
    var strings = tree && Array.isArray(tree.strings) ? tree.strings : [];
    var out = Object.assign({}, base, ov);
    out._ov = ov || {};
    ["titel", "label", "eltern_label"].forEach(function (k) {
      if (own(out, k)) out[k] = resolveNavString(out[k], strings);
    });
    return out;
  }
  function applyNavTree(doc, tree, overlay) {
    var nav = doc && doc.querySelector ? doc.querySelector("nav.crumbs[data-nav-path]") : null;
    if (!nav || !tree) return false;
    if (tree.schema !== "seiten-nav@1" || !tree.pages || typeof tree.pages !== "object") return false;
    var path = nav.getAttribute("data-nav-path") || "";
    var entry = mergeNavEntry(tree, overlay, path);
    if (!entry) return false;
    if (entry.titel) {
      doc.title = entry.titel;
      var sh1 = doc.querySelector ? doc.querySelector("h1[data-shell-title]") : null;
      if (sh1) sh1.textContent = entry.titel;
    }
    var setNavReady = function () {
      if (doc.documentElement) doc.documentElement.setAttribute("data-nav-state", "ready");
      return true;
    };
    var trail = nav.querySelector("[data-crumb-trail]");
    if (!trail) return setNavReady();
    var sep = typeof entry.sep === "string" && entry.sep ? entry.sep : " › ";
    var hookSel = { record: "#nav-record-id", curation: "[data-cq-crumb]" }[entry.hook];
    if (hookSel) {
      var hookEl = trail.querySelector(hookSel);
      if (hookEl && !hookEl.textContent && entry.label) hookEl.textContent = entry.label;
      if (!trail.getAttribute("data-nav-sep-added")) {
        trail.insertBefore(doc.createTextNode(sep), trail.firstChild);
        trail.setAttribute("data-nav-sep-added", "1");
      }
      return setNavReady();
    }
    while (trail.firstChild) trail.removeChild(trail.firstChild);
    var chain = [], seen = Object.create(null), cur = entry;
    seen[path] = true;
    while (cur && cur.eltern && cur.eltern !== "index.html" && !seen[cur.eltern]) {
      var parentPath = cur.eltern;
      var explicitLabel = cur.eltern_label || "";
      if (own(UNIVERSE_ROOTS, parentPath) && !explicitLabel) break;
      seen[parentPath] = true;
      var parentEntry = mergeNavEntry(tree, overlay, parentPath);
      var ancLabel = explicitLabel;
      if (!ancLabel && parentEntry) ancLabel = parentEntry.label || parentEntry.titel || "";
      var ancCls = cur.eltern_cls || "";
      if (!ancCls && parentEntry) ancCls = parentEntry.cls || "";
      var ancOv = explicitLabel ? cur._ov.eltern_label : (parentEntry ? (parentEntry._ov.label || parentEntry._ov.titel) : "");
      if (ancLabel) chain.push({ path: parentPath, label: ancLabel, cls: ancCls, neutral: !ancOv });
      if (own(UNIVERSE_ROOTS, parentPath)) break;
      cur = parentEntry;
    }
    chain.reverse();
    for (var i = 0; i < chain.length; i++) {
      trail.appendChild(doc.createTextNode(sep));
      var link = doc.createElement("a");
      if (chain[i].cls) link.setAttribute("class", chain[i].cls);
      link.setAttribute("href", relNavHref(path, chain[i].path));
      if (chain[i].neutral) link.setAttribute("data-nav-neutral", "1");
      link.textContent = chain[i].label;
      trail.appendChild(link);
    }
    if (entry.label) {
      trail.appendChild(doc.createTextNode(sep));
      var leaf = doc.createElement("span");
      if (!entry._ov.label) leaf.setAttribute("data-nav-neutral", "1");
      leaf.textContent = entry.label;
      trail.appendChild(leaf);
    }
    var oldBadge = nav.querySelector(":scope > .vis-tag");
    if (oldBadge) nav.removeChild(oldBadge);
    __ssApplyVisBadge(doc, nav, tree, entry, overlay);
    var dv = doc.defaultView;
    if (dv) { if (dv.__autodocsLocalizeNav) dv.__autodocsLocalizeNav(doc); }
    return setNavReady();
  }
  function stampedFetchOptions(url, options) {
    var init = Object.assign({}, options);
    var stamp = new URL(url).searchParams.get("v");
    if (stamp) {
      if (!/^[A-Za-z0-9_-]{43}$/.test(stamp)) throw new Error("Ungültiger Inhaltsstempel");
      init.integrity = "sha256-" + stamp.replace(/-/g, "+").replace(/_/g, "/") + "=";
    }
    if (!init.cache) init.cache = stamp ? "default" : "no-store";
    return init;
  }
  function fetchSameOriginJson(doc, urlHref) {
    if (doc.location && new URL(urlHref).origin !== doc.location.origin) {
      return Promise.reject(new Error("cross-origin request"));
    }
    return fetch(urlHref, stampedFetchOptions(urlHref,
      { credentials: "same-origin", redirect: "error" }))
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        if (response.url && doc.location && new URL(response.url).origin !== doc.location.origin) {
          throw new Error("cross-origin response");
        }
        return response.json();
      });
  }
  function loadNav(doc) {
    var nav = doc && doc.querySelector ? doc.querySelector("nav.crumbs[data-nav-path]") : null;
    if (!nav || typeof fetch !== "function") return Promise.resolve(false);
    var prefix = shellRootPrefix(doc);
    if (prefix === null) return Promise.resolve(false);
    var root;
    try {
      root = new URL(prefix || "./", doc.baseURI || (doc.location && doc.location.href) || undefined);
    } catch (e) {
      return Promise.resolve(false);
    }
    if (doc.location && root.origin !== doc.location.origin) return Promise.resolve(false);
    var lang = supportedLang(doc.documentElement && doc.documentElement.lang);
    var treeUrl = new URL(nav.getAttribute("data-nav-tree-src") || "seiten-nav/tree.json", root).href;
    var reqs = [fetchSameOriginJson(doc, treeUrl)];
    if (lang !== "de") {
      reqs.push(fetchSameOriginJson(doc, new URL(nav.getAttribute("data-nav-overlay-src") || "seiten-nav/" + lang + ".json", root).href));
    }
    return Promise.all(reqs).then(function (results) {
      var tree = results[0];
      var overlay = results.length > 1 ? results[1] : null;
      if (overlay && (overlay.schema !== "seiten-nav-lang@1" || overlay.lang !== lang)) {
        throw new Error("Ungültige Sprachnavigation");
      }
      if (!applyNavTree(doc, tree, overlay)) throw new Error("Seite fehlt in seiten-nav");
      return true;
    }).catch(function () {
      if (doc.documentElement) doc.documentElement.setAttribute("data-nav-state", "gap");
      if (!nav.querySelector('[data-chrome-gap="crumbs"]')) {
        var gap = doc.createElement("span");
        gap.setAttribute("class", "chrome-gap");
        gap.setAttribute("data-chrome-gap", "crumbs");
        gap.textContent = " (" + __ssGapText(doc, "gap_crumbs") + ")";
        nav.appendChild(gap);
      }
      return false;
    });
  }
  function applyChrome(doc) {
    var data = typeof window !== "undefined" ? window.__autodocsChromeData : null;
    var gap = doc && doc.querySelector ? doc.querySelector('p.chrome-gap[data-chrome-gap="footer"]') : null;
    if (!data || typeof data !== "object" || !gap) return false;
    var lang = supportedLang(doc.documentElement && doc.documentElement.lang);
    var key = gap.getAttribute("data-footer-key") || "";
    var table = data.footers && data.footers[lang];
    var html = table && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : "";
    if (typeof html !== "string" || !html) return false;
    var tpl = doc.createElement("template");
    tpl["innerHTML"] = html;
    gap.parentNode.insertBefore(tpl.content, gap);
    gap.remove();
    return true;
  }
  function configUrl(doc) {
    var script = doc && doc.currentScript;
    if (!script) {
      var scripts = doc && doc.querySelectorAll ? doc.querySelectorAll("script[data-site-shell-config]") : [];
      script = scripts.length ? scripts[scripts.length - 1] : null;
    }
    if (!script) return null;
    var ref = script.getAttribute("data-site-shell-config");
    if (!ref) return null;
    try {
      var url = new URL(ref, doc.baseURI || doc.location.href);
      if (url.origin !== doc.location.origin) return null;
      url.searchParams.set("m", String(Math.floor(Date.now() / 60000)));
      return url.href;
    } catch (e) { return null; }
  }
  var SLOT_RE = /<div data-guide-slot="([^"]+)"><\/div>|<div data-i18n-slot="([^"]+)"><\/div>|<span(?: data-i18n-label="[^"]+")? data-i18n-slot="([^"]+)"><\/span>| data-i18n-label="[^"]+" data-i18n-slot="([^"]+)">| data-i18n-attr-([a-zA-Z0-9_-]+)="([^"]+)"/g;
  var NOINDEX_PREFIX = '<meta name="robots" content="noindex">\n';

  function collectSlots(doc) {
    var main = doc.getElementById("main");
    var map = { guide: {}, i18n: {}, attr: {} };
    if (!main || !main.querySelectorAll) return map;
    var nodes = main.querySelectorAll(":scope > [data-shell-slot]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var kind = el.getAttribute("data-shell-slot");
      var id = el.getAttribute("data-slot-id");
      if (!kind || !id || !Object.prototype.hasOwnProperty.call(map, kind)) continue;
      assignSlotIds(map[kind], slotIdsFor(el, id), readInlineSlot(el, kind));
    }
    return map;
  }
  function slotVal(bucket, key) { return own(bucket, key) ? bucket[key] : ""; }
  function fillBody(html, map) {
    SLOT_RE.lastIndex = 0;
    return html.replace(SLOT_RE, function (_all, g1, g2, g3, g4, _g5, g6) {
      if (g1 != null) return slotVal(map.guide, g1);
      if (g2 != null) return slotVal(map.i18n, g2);
      if (g3 != null) return slotVal(map.i18n, g3);
      if (g4 != null) return ">" + slotVal(map.i18n, g4);
      return slotVal(map.attr, g6);
    });
  }
  function reviveScripts(root) {
    var scripts = root.querySelectorAll("script");
    Array.prototype.forEach.call(scripts, function (old) {
      var type = (old.getAttribute("type") || "").toLowerCase();
      if (type && type !== "text/javascript" && type !== "module" && type !== "application/javascript") return;
      var fresh = root.ownerDocument.createElement("script");
      if (old.attributes) {
        for (var i = 0; i < old.attributes.length; i++) {
          var attr = old.attributes[i];
          fresh.setAttribute(attr.name, attr.value);
        }
      }
      if (old.getAttribute("src")) fresh.async = false;
      else fresh.text = old.text;
      old.parentNode.replaceChild(fresh, old);
    });
  }
  function rebind(doc, postOnly) {
    var view = doc.defaultView;
    if (!view) return;
    if (!postOnly) doc.dispatchEvent(new view.CustomEvent("autodocs:body-ready"));
    var once = function (k, ok, fn) { if (ok && !doc[k]) { doc[k] = true; fn(); } };
    once("_cf", view.ClassicFilter, function () { view.ClassicFilter.init(); });
    once("_cs", view.ContributionsSubmit && view.AutodocsContributions, function () { view.ContributionsSubmit._bind(view.AutodocsContributions); });
    once("_af", view.AutodocsFold, function () { view.AutodocsFold.afterBodyReady(); });
    __ssMarkLoaderMissing(doc);
    if (!postOnly && !doc._autodocsDclDone) doc.addEventListener("DOMContentLoaded", rebind.bind(null, doc, true), { once: true });
  }
  function failBody(doc, err) {
    setBodyState(doc, "gap");
    var gap = doc && doc.querySelector && doc.querySelector("p.page-body-gap[data-body-src]");
    if (gap && err && err.message && !gap.getAttribute("data-gap-err")) {
      gap.setAttribute("data-gap-err", "1");
      gap.appendChild(doc.createTextNode(" (" + err.message + ")"));
    }
    var view = (doc && doc.defaultView) || (typeof window !== "undefined" ? window : null);
    if (doc && doc.dispatchEvent && view && typeof view.CustomEvent === "function") {
      doc.dispatchEvent(new view.CustomEvent("autodocs:body-gap"));
    }
  }
  function insertFilled(doc, html, cat) {
    var gap = doc.querySelector("p.page-body-gap[data-body-src]");
    var main = doc.getElementById("main");
    if (!gap || !main) return false;
    var shellTitles = main.querySelectorAll(":scope > [data-shell-title]");
    Array.prototype.forEach.call(shellTitles, function (el) { el.remove(); });
    var tpl = doc.createElement("template");
    tpl["innerHTML"] = html;
    main.insertBefore(tpl.content, gap);
    gap.remove();
    var slots = main.querySelectorAll(":scope > [data-shell-slot]");
    Array.prototype.forEach.call(slots, function (el) { el.remove(); });
    fillChromeLabels(main, cat);
    reviveScripts(main);
    return true;
  }
  function loadBody(doc) {
    var gap = doc && doc.querySelector && doc.querySelector("p.page-body-gap[data-body-src]");
    if (!gap || typeof fetch !== "function") return Promise.resolve(false);
    var src = gap.getAttribute("data-body-src");
    if (!src) return Promise.resolve(false);
    var url;
    try {
      url = new URL(src, doc.baseURI || (doc.location && doc.location.href) || undefined);
    } catch (e) {
      return Promise.resolve(false);
    }
    if (doc.location && url.origin !== doc.location.origin) return Promise.resolve(false);
    setBodyState(doc, "pending");
    var catReq = loadUiCatalog(doc);
    var slotsReq = resolveSlotPayloads(doc, catReq);
    var bodyReq = fetch(url.href, stampedFetchOptions(url.href,
      { cache: "default", credentials: "same-origin", redirect: "error", priority: "high" }))
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        if (response.url && doc.location && new URL(response.url).origin !== doc.location.origin) {
          throw new Error("cross-origin response");
        }
        return response.text();
      });
    __ssStartCardFetch(doc, gap, stampedFetchOptions);
    return Promise.all([catReq, slotsReq, bodyReq])
      .then(function (parts) {
        var cat = parts[0], slots = parts[1], text = parts[2];
        applyUiCatalog(doc, cat);
        if (text.indexOf(NOINDEX_PREFIX) === 0) text = text.slice(NOINDEX_PREFIX.length);
        doc._autodocsBodyRaw = text;
        if (!insertFilled(doc, fillBody(expandBodyI18n(text, cat, slots.recHistAv), slots), cat)) throw new Error("Einfügen fehlgeschlagen");
        doc._autodocsBodyCtx = { cat: cat, slots: slots };
        setBodyState(doc, "ready"); rebind(doc); return true;
      })
      .catch(function (err) { failUiCatalog(doc, err); failBody(doc, err); return false; });
  }
  function boot(doc) {
    if (!doc || typeof doc.querySelector !== "function") return Promise.resolve(false);
    var host = doc.querySelector("header.shell[data-site-shell]");
    var url = configUrl(doc);
    if (!host || !url) return Promise.resolve(false);
    if (typeof fetch !== "function") return Promise.resolve(false);
    host.setAttribute("data-site-shell-state", "fallback");
    return fetch(url, { cache: "no-store", credentials: "same-origin", redirect: "error" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        if (response.url) {
      if (new URL(response.url).origin !== doc.location.origin) throw new Error("cross-origin response");
    }
        return response.json();
      })
      .then(function (config) {
        var applied = applyConfig(doc, config);
        if (doc.readyState === "loading") {
          if (doc.addEventListener) doc.addEventListener("DOMContentLoaded", function () { applyConfig(doc, config); }, { once: true });
        }
        return applied;
      })
      .catch(function () { return false; });
  }
  function checkOriginUrl(raw, base, origin, label) {
    var u = new URL(raw, base);
    if (origin && u.origin !== origin) throw new Error("Daten fehlen: " + label + " " + u.pathname + " (cross-origin)");
    return u;
  }
  function fetchForeignText(url, origin, opts, errPrefix) {
    var init = Object.assign({ credentials: "same-origin", redirect: "error" }, opts);
    return Promise.resolve().then(function () { return fetch(url.href, stampedFetchOptions(url.href, init)); }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      if (res.url && origin) { if (new URL(res.url).origin !== origin) throw new Error("cross-origin response"); }
      return res.text();
    }).catch(function (err) {
      if (err) {
        if (err.name === "AbortError") throw err;
        if (err.message) throw new Error(errPrefix + " (" + err.message + ")");
      }
      throw new Error(errPrefix);
    });
  }
  function loadForeignPage(href, opts) {
    var o = Object.assign({ priority: "high" }, opts);
    var liveDoc = o.doc || (typeof document === "object" ? document : null);
    var view = (liveDoc ? liveDoc.defaultView : null) || globalThis;
    var loc = liveDoc ? liveDoc.location : null;
    var base = liveDoc ? liveDoc.baseURI : "";
    if (!base && loc) base = loc.href;
    var origin = loc ? loc.origin : "";
    if (!origin && base) origin = new URL(base).origin;
    var url;
    try { url = checkOriginUrl(href, base, origin, "Seitenkörper"); } catch (e) {
      return Promise.reject(e.message.indexOf("Daten fehlen:") === 0 ? e : new Error(__ssGapText(liveDoc, "gap_foreign_body", { target: String(href || "") })));
    }
    var cache = view.__autodocsForeign;
    if (!(cache instanceof Map)) { cache = new Map(); view.__autodocsForeign = cache; }
    var key = url.pathname, enc = new TextEncoder();
    if (cache.has(key)) return cache.get(key);
    var fOpts = { priority: o.priority };
    if (o.signal) fOpts.signal = o.signal;
    var p = fetchForeignText(url, origin, fOpts, __ssGapText(liveDoc, "gap_foreign_body", { target: key })).then(function (html) {
      var sBytes = enc.encode(html).byteLength, Parser = view.DOMParser || DOMParser;
      var fdoc = new Parser().parseFromString(html, "text/html"), gap = fdoc.querySelector("p.page-body-gap[data-body-src]");
      if (!gap) {
        var fullMain = fdoc.querySelector("main");
        if (!fullMain) throw new Error(__ssGapText(liveDoc, "gap_foreign_body", { target: key }));
        return { kind: "full", url: url, main: fullMain, bytes: sBytes };
      }
      var bodyUrl = checkOriginUrl(gap.getAttribute("data-body-src"), url, origin, "Seitenkörper");
      var cRaw = gap.getAttribute("data-cards-src"), cardsUrl = cRaw ? checkOriginUrl(cRaw, url, origin, "Kartenbündel").href : "";
      var klTag = fdoc.querySelector('script[src*="karten-lader.js"]'), cardsLoader = null;
      if (klTag) { try { cardsLoader = { src: checkOriginUrl(klTag.getAttribute("src"), url, origin, "Kartenlader").href, integrity: klTag.getAttribute("integrity") || "" }; } catch (e) {} }
      var catReq = loadUiCatalog(liveDoc), mainEl = fdoc.getElementById("main") || fdoc.querySelector("main");
      var slotsReq = resolveSlotPayloadsFrom(liveDoc, mainEl, catReq, fdoc).catch(function (err) { throw new Error(__ssGapText(liveDoc, "gap_foreign_slots", { target: key }) + " (" + err.message + ")"); });
      var bodyReq = fetchForeignText(bodyUrl, origin, Object.assign({ cache: "default" }, fOpts), __ssGapText(liveDoc, "gap_foreign_body", { target: bodyUrl.pathname }));
      return Promise.all([catReq, slotsReq, bodyReq]).then(function (parts) {
        var cat = parts[0], slots = parts[1], raw = parts[2], bBytes = enc.encode(raw).byteLength;
        if (raw.indexOf(NOINDEX_PREFIX) === 0) raw = raw.slice(NOINDEX_PREFIX.length);
        return {
          kind: "shell", url: url, bodyUrl: bodyUrl, cardsUrl: cardsUrl, cardsLoader: cardsLoader, raw: raw, ctx: { cat: cat, slots: slots }, bytes: sBytes + bBytes,
          fragment: function () {
            var tpl = liveDoc.createElement("template");
            tpl.innerHTML = fillBody(expandBodyI18n(raw, cat, slots.recHistAv), slots);
            fillChromeLabels(tpl.content, cat);
            return tpl.content;
          }
        };
      });
    });
    cache.set(key, p);
    p.catch(function () { if (cache.get(key) === p) cache.delete(key); });
    return p;
  }
  return {
    SCHEMA: SCHEMA, LANGS: LANGS.slice(), validateConfig: validateConfig,
    validTarget: validTarget, resolveHref: resolveHref, liveLangPrefix: liveLangPrefix,
    applyConfig: applyConfig, applyChrome: applyChrome, fillChromeLabels: fillChromeLabels,
    loadUiCatalog: loadUiCatalog, applyUiCatalog: applyUiCatalog, failUiCatalog: failUiCatalog,
    expandBodyI18n: expandBodyI18n, renderRecHist: renderRecHist, resolveUi: resolveUi,
    hasPendingBody: hasPendingBody, setBodyState: setBodyState, isBodyPending: isBodyPending,
    resolveSlotPayloads: resolveSlotPayloads, resolveSlotPayloadsFrom: resolveSlotPayloadsFrom,
    expandSlotPayloads: expandSlotPayloads, loadForeignPage: loadForeignPage,
    applyNavTree: applyNavTree, loadNav: loadNav, relNavHref: relNavHref,
    configUrl: configUrl, boot: boot, loadBody: loadBody, failBody: failBody,
    collectSlots: collectSlots, fillBody: fillBody
  };
});
