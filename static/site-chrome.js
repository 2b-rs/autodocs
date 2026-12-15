/*
 * site-chrome.js — gemeinsames Chrome ohne Oberflächentexte (K-ABLG-13g).
 *
 * Eine schlanke Datei für alle Seiten: Theme/Dichte, Release-Kontext,
 * Release-Listen und Vorabruf. Alle sprachabhängigen Kataloge (UI-Zeichenketten,
 * Fußzeilen, Kurationskatalog) liegen als geprüfte JSON-Kataloge unter
 * static/i18n/ui-base.json und static/i18n/ui-<lang>.json; site-shell.js lädt sie.
 *
 * Läuft blockierend vor dem Stylesheet. Die Seitensprache und das Universum
 * kommen von der Hülle (html lang, data-page-universe), nicht aus dieser Datei.
 */
(function () {
  "use strict";
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.setAttribute("data-js", "1");
  }
  try {
    var theme = localStorage.getItem("autodocs-theme");
    var density = localStorage.getItem("autodocs-density");
    if (theme === "dark" || theme === "light") document.documentElement.setAttribute("data-theme", theme);
    if (density === "compact" || density === "comfortable") document.documentElement.setAttribute("data-density", density);
  } catch (e) {}
  var DATA = {"site":{},"release":{"adaptive":{"p":["adaptive/","modules/","namespaces/","classes/","services/"],"r":["R26-11","R25-11","R24-11","R23-11","R22-11","R21-11","R20-11","R19-11","R19-03","R18-10","R18-03","R17-10","R17-03"]},"classic":{"p":["classic/"],"r":["R26-11","R25-11","R24-11","R23-11","R22-11","R21-11","R20-11","R19-11","4.4","4.3","4.2","4.1","4.0","3.2","3.1","3.0","2.1"]},"foundation":{"p":["foundation/"],"r":["R26-11","R25-11","R24-11","R23-11","R22-11","R21-11","R20-11","R19-11","R19-03","R18-10","R18-03","4.3","R17-10","R17-03","4.2","4.1","4.0","3.2","3.1","3.0","2.1"]}},"releases":{"adaptive":["R19-11","R20-11","R21-11","R22-11","R23-11","R24-11","R25-11","R26-11"],"classic":["2.1","3.0","3.1","3.2","4.0","4.1","4.2","4.3","4.4","R19-11","R20-11","R21-11","R22-11","R23-11","R24-11","R25-11","R26-11"],"foundation":["R26-11","R25-11","R24-11","R23-11","R22-11","R21-11","R20-11","R19-11","R19-03","R18-10","R18-03","4.3","R17-10","R17-03","4.2","4.1","4.0","3.2","3.1","3.0","2.1"]}};
  if (!DATA || typeof DATA !== "object") return;
  var script = document.currentScript;
  var pageAttr = script && script.getAttribute("data-page-universe");
  var page = pageAttr ? pageAttr : null;
  var site = DATA.site;
  if (!site || typeof site !== "object" || Array.isArray(site)) site = {};
  window.__autodocsSite = site;
  var universes = DATA.release;
  if (!universes || typeof universes !== "object" || Array.isArray(universes)) universes = {};
  var c = { u: universes, page: page };
  window.__autodocsRelease = c;
  DATA.footers = Object.create(null);
  DATA.notices = Object.create(null);
  window.__autodocsChromeData = DATA;
  var releases = DATA.releases;
  if (releases && typeof releases === "object" && document.head) {
    var el = document.createElement("script");
    el.type = "application/json";
    el.id = "universe-releases";
    el.text = JSON.stringify(releases);
    document.head.appendChild(el);
  }
  var veBoot = script && script.getAttribute("data-ve-boot");
  if (veBoot !== null) {
    try {
      var q = new URLSearchParams(location.search);
      var t = q.get("tab");
      var k = t === "fig" || t === "snip" || t === "q" ? t : "el";
      var b = veBoot + "versions/explorer/" + { el: "elements", fig: "figures", snip: "snippets", q: "questions" }[k];
      var g = function (x) {
        var u = new URL(b + x, location.href).href;
        var p = fetch(u, { priority: "high" }).then(function (r) {
          if (!r.ok) throw new Error(r.status + " " + u);
          return r.text();
        });
        p.catch(function () {});
        return { url: u, p: p };
      };
      window.__veBoot = { head: g(".head.json") };
    } catch (e) {}
  }
  try {
    var L = location, u = c.page;
    if (!u || /[?&]release=/.test(L.search) || /(^|[#&])release=/.test(decodeURIComponent(L.hash))) return;
    var stored = (JSON.parse(localStorage.getItem("autodocs-release") || "{}") || {})[u];
    if (!stored || !c.u[u] || c.u[u].r.indexOf(stored) < 0) return;
    var h = L.hash.replace(/^#/, "");
    var q2 = "release=" + encodeURIComponent(stored);
    var view = (JSON.parse(localStorage.getItem("autodocs-view") || "{}") || {})[u];
    if (view && view.r === stored && typeof view.v === "number") q2 += "&view=" + view.v;
    history.replaceState(history.state, "", L.pathname + L.search + "#" + (h ? h + "&" : "") + q2);
  } catch (e) {}
})();
(function () {
  "use strict";
  var LANGS = ["de", "en", "es", "pt", "fr", "ru", "ar", "hi", "ko", "zh", "nl", "id", "bn", "ja", "he"];
  var LANG_META = {
    de: ["de", "Deutsch"], en: ["gb", "English"], es: ["es", "Español"],
    pt: ["pt", "Português"], fr: ["fr", "Français"], ru: ["ru", "Русский"],
    ar: ["sa", "العربية"], hi: ["in", "हिन्दी"], ko: ["kr", "한국어"],
    zh: ["cn", "中文"], nl: ["nl", "Nederlands"], id: ["id", "Bahasa Indonesia"],
    bn: ["bd", "বাংলা"], ja: ["jp", "日本語"], he: ["il", "עברית"]
  };
  function makeLangLink(doc, info) {
    var a = doc.createElement("a");
    a.setAttribute("href", info.prefix + info.lang + "/" + info.pageFile);
    a.setAttribute("title", info.meta[1]);
    a.setAttribute("hreflang", info.lang);
    if (info.isRoot) a.setAttribute("data-set-lang", info.lang);
    var img = doc.createElement("img");
    img.setAttribute("src", info.prefix + "flags/" + info.meta[0] + ".svg");
    img.setAttribute("alt", info.lang.toUpperCase());
    a.appendChild(img);
    return a;
  }
  function markCur(a, info) {
    if (info.isRoot || info.lang !== info.curLang) return;
    if (a.classList && !a.classList.contains("cur")) a.classList.add("cur");
  }
  function completeBar(doc, bar, curLang) {
    var deLink = bar.querySelector('a[hreflang="de"]');
    var match = deLink ? /^(.*\/)?de\/(.*)$/.exec(deLink.getAttribute("href") || "") : null;
    if (!match) return;
    var existing = Object.create(null);
    bar.querySelectorAll("a[hreflang]").forEach(function (el) {
      var code = el.getAttribute("hreflang");
      if (code) existing[code] = el;
    });
    var isRoot = deLink.hasAttribute("data-set-lang");
    LANGS.forEach(function (lang) {
      var info = { lang: lang, meta: LANG_META[lang], prefix: match[1] || "", pageFile: match[2] || "", isRoot: isRoot, curLang: curLang };
      var a = existing[lang];
      if (!a) { a = makeLangLink(doc, info); bar.appendChild(a); }
      markCur(a, info);
    });
  }
  function completeLanguageBar(doc) {
    if (!doc || !doc.querySelectorAll) return;
    var raw = String((doc.documentElement && doc.documentElement.lang) || "de").toLowerCase().split("-")[0];
    var curLang = LANGS.indexOf(raw) >= 0 ? raw : "en";
    doc.querySelectorAll(".langs").forEach(function (bar) { completeBar(doc, bar, curLang); });
  }
  if (typeof window !== "undefined") {
    window.__autodocsLangBar = { LANGS: LANGS, LANG_META: LANG_META, completeLanguageBar: completeLanguageBar };
  }
  if (typeof document === "undefined") return;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { completeLanguageBar(document); }, { once: true });
  } else {
    completeLanguageBar(document);
  }
})();
