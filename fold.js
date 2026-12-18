// fold.js — Verhalten der klappbaren KI-Guide-Abschnitte (<details class="fold">).
// Direkte Quelldatei (wie style.css), wird nicht generiert. Siehe _src/WARTUNG.md.
//
//  1. Deep Links: Zeigt ein Anker (#…) auf ein Element in einem eingeklappten
//     Abschnitt, wird der Abschnitt automatisch geöffnet und hingescrollt —
//     Querverweise auf #guide-…/#diag-…-Anker funktionieren so weiterhin.
//  2. Drucken: Vor dem Druck werden alle Abschnitte geöffnet, danach wieder
//     in den vorherigen Zustand versetzt.
//  3. Breadcrumb-Dropdowns: details.universe-dropdown und details.release-dropdown
//     öffnen bei mouseenter, schließen 150ms nach mouseleave (Timeout wird bei
//     Wiedereintritt gelöscht). Ein Klick auf ein Universum reicht zur Navigation.
//  4. Release-Hash: #release=R19-11 / #release=R20-11 schaltet den Point-in-Time-
//     Kontext ohne Reload. Nur Elemente mit data-changed-in für dieses Release
//     werden hervorgehoben und klappen History/Diff auf.
(function () {
  "use strict";
  var isNode = typeof window === "undefined" && typeof document === "undefined";
  if (isNode) {
    if (typeof globalThis !== "undefined") {
      if (!globalThis.window) globalThis.window = globalThis;
      if (!globalThis.document) {
        globalThis.document = {
          readyState: "loading",
          addEventListener: function () {},
          removeEventListener: function () {},
          getElementById: function () { return null; },
          querySelector: function () { return null; },
          querySelectorAll: function () { return []; },
          documentElement: { getAttribute: function () { return null; }, setAttribute: function () {}, classList: { contains: function () { return false; }, add: function () {}, remove: function () {} } }
        };
      }
      if (!globalThis.window.addEventListener) globalThis.window.addEventListener = function () {};
      if (!globalThis.window.removeEventListener) globalThis.window.removeEventListener = function () {};
      if (!globalThis.window.location) globalThis.window.location = { hash: "", search: "", pathname: "/" };
    }
  }
  // Lokaler Dienst: relativ auf localhost, sonst über die geprüfte localhost-Adresse (ai-access.js).
  function localApi(path) { var a = typeof window !== "undefined" && window.AiAccess; return a && a.localUrl ? a.localUrl(path) : path; }
  // Liegt die Site auf localhost an der Origin-Wurzel (_src/serve.py), gehört /api/ zu ihr. Unter GitHub
  // Pages (/autodocs/) gehört /api/ der Origin jemand anderem: dann nur über einen von ai-access.js
  // gefundenen lokalen Dienst (absolute Adresse), sonst gar nicht abfragen.
  var FOLD_TAG = !isNode && document.currentScript ? document.currentScript : null;
  var FOLD_SRC = FOLD_TAG ? FOLD_TAG.src : "";

  // Einmalige Aufwaertskompatibilitaet fuer bereits veroeffentlichte Seiten:
  // Vor site-shell@1 lud jede Seite fold.js, aber noch nicht site-shell.js. So
  // koennen die zwei zentralen Shell-Assets sofort ausgerollt werden, ohne den
  // gesamten HTML-Bestand erneut zu materialisieren. Neu erzeugte Seiten tragen
  // data-site-shell bereits und nehmen deshalb immer den direkten Template-Weg.
  function legacyShellDomain(pathname, hash) {
    var name = String(pathname || "").split("/").pop() || "index.html";
    if (name === "context-distribution.html") return "context";
    if (name === "versions.html") return "versions";
    return "explore";
  }
  function upgradeLegacyShellMenu(host) {
    var menu = host && host.querySelector && host.querySelector(".shell-dropdown-menu");
    if (!menu) return false;
    var primary = ["pipeline", "context", "versions"];
    var retired = ["extract", "build", "curate", "review", "trace", "work"];
    var explore = menu.querySelector('a[data-domain="explore"]');
    var before = explore ? explore.nextSibling : menu.firstChild;
    for (var i = 0; i < primary.length; i++) {
      if (menu.querySelector('a[data-domain="' + primary[i] + '"]')) continue;
      var link = document.createElement("a");
      link.setAttribute("data-domain", primary[i]);
      link.setAttribute("href", "#");
      link.textContent = primary[i];
      menu.insertBefore(link, before);
    }
    for (var j = 0; j < retired.length; j++) {
      var old = menu.querySelector('a[data-domain="' + retired[j] + '"]');
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }
    var leftover = menu.querySelector(".shell-legacy");
    if (leftover && leftover.parentNode) leftover.parentNode.removeChild(leftover);
    return true;
  }
  function bootstrapLegacySiteShell() {
    if (isNode || !FOLD_TAG || !document.querySelector || !document.createElement) return false;
    var host = document.querySelector("header.shell");
    if (!host || host.hasAttribute("data-site-shell")) return false;
    var ref = FOLD_TAG.getAttribute("src") || "";
    if (!/^(?:\.\.\/)*fold\.js(?:[?#].*)?$/.test(ref)) return false;
    var rootPrefix = ref.replace(/fold\.js(?:[?#].*)?$/, "");
    if (!upgradeLegacyShellMenu(host)) return false;
    host.setAttribute("data-site-shell", "legacy-bootstrap");
    host.setAttribute("data-shell-root-prefix", rootPrefix);
    host.setAttribute("data-shell-lang", (document.documentElement && document.documentElement.lang) || "en");
    host.setAttribute("data-shell-active-domain", legacyShellDomain(
      window.location && window.location.pathname, window.location && window.location.hash));
    var script = document.createElement("script");
    script.src = rootPrefix + "static/site-shell.js";
    script.setAttribute("data-site-shell-config", rootPrefix + "static/site-shell.json");
    script.defer = true;
    (document.head || document.documentElement).appendChild(script);
    return true;
  }
  bootstrapLegacySiteShell();
  function localApiReachable() {
    var a = typeof window !== "undefined" && window.AiAccess;
    if (a && a.localUrl && /^https?:/.test(a.localUrl(""))) return true;
    try {
      var u = new URL(FOLD_SRC);
      return u.pathname === "/fold.js" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
    } catch (e) { return false; }
  }

  // ---- Feste Oberflächentexte der Kuration (lib_ui_i18n.py): Die Seite bettet den Katalog ihrer Sprache
  // ein (<script id="autodocs-ui-i18n">, Gruppe „curation“ aus _src/i18n/ui.json). Schlüssel ist der deutsche
  // Text, {name} sind Platzhalter. Deutsche Seiten haben keinen Katalog: T() liefert den Schlüssel.
  var UI_KATALOG = null, UI_EXAKT = null, UI_VORLAGEN = null, UI_KATALOG_LOADED = false;
  function uiKatalog() {
    var el = typeof document !== "undefined" && document.getElementById("autodocs-ui-i18n");
    if (UI_KATALOG && (UI_KATALOG_LOADED || !el)) return UI_KATALOG;
    var k = {};
    if (el) {
      try { k = JSON.parse(el.textContent || "{}") || {}; } catch (e) { k = {}; }
      UI_KATALOG_LOADED = true;
    } else if (typeof document !== "undefined" && document.readyState === "loading") return k;
    UI_KATALOG = k;
    UI_EXAKT = {};
    UI_VORLAGEN = [];
    Object.keys(k).forEach(function (key) {
      var norm = key.replace(/\s+/g, " ").trim();
      if (!/\{\w+\}/.test(norm)) { UI_EXAKT[norm] = k[key]; return; }
      var names = [], lits = norm.split(/\{\w+\}/);
      var rx = norm.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(\w+)\}/g, function (m, n) { names.push(n); return "(.+?)"; });
      // längstes festes Stück als Vorfilter: Vorlagen laufen nur über Texte, die es enthalten
      var lit = lits.reduce(function (a, b) { return b.trim().length > a.length ? b.trim() : a; }, "");
      UI_VORLAGEN.push({ rx: new RegExp("^" + rx + "$"), names: names, val: k[key], len: norm.length, lit: lit });
    });
    UI_VORLAGEN.sort(function (a, b) { return b.len - a.len; });
    return k;
  }
  function T(de, vars) {
    var k = uiKatalog();
    var s = Object.prototype.hasOwnProperty.call(k, de) ? k[de] : de;
    if (vars) s = String(s).replace(/\{(\w+)\}/g, function (m, n) { return Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n]) : m; });
    return s;
  }
  // Text eines Knotens oder Attributs (normalisierter Leerraum) über Katalog und Vorlagen übersetzen
  function uiText(plain) {
    uiKatalog();
    var norm = String(plain).replace(/\s+/g, " ").trim();
    if (!norm || !UI_EXAKT) return null;
    if (Object.prototype.hasOwnProperty.call(UI_EXAKT, norm)) return UI_EXAKT[norm];
    for (var i = 0; i < UI_VORLAGEN.length; i++) {
      var v = UI_VORLAGEN[i];
      if (v.lit && norm.indexOf(v.lit) < 0) continue;
      var m = v.rx.exec(norm);
      if (m) return String(v.val).replace(/\{(\w+)\}/g, function (mm, n) { var j = v.names.indexOf(n); return j >= 0 ? m[j + 1] : mm; });
    }
    return null;
  }
  var UI_SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, PRE: 1, CODE: 1 };
  var UI_ATTRS = ["title", "aria-label", "placeholder", "data-tip"];
  // Dynamisch erzeugte Texte im Dossier (Karten, Badges, Reiter, Vergleich) wie serverseitig übersetzen
  function localizeUi(root) {
    if (!root || !Object.keys(uiKatalog()).length) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null), n = root;
    while (n) {
      if (n.nodeType === 1) {
        if (UI_SKIP[n.tagName] || (n.classList && n.classList.contains("desc"))) { n = walker.nextSibling() || nextOutside(walker); continue; }
        for (var a = 0; a < UI_ATTRS.length; a++) {
          var v = n.getAttribute(UI_ATTRS[a]);
          if (v) { var t = uiText(v); if (t !== null && t !== v) n.setAttribute(UI_ATTRS[a], t); }
        }
      } else if (n.nodeType === 3 && /\S/.test(n.nodeValue)) {
        var raw = n.nodeValue, tt = uiText(raw);
        if (tt !== null) {
          var neu = raw.match(/^\s*/)[0] + tt + raw.match(/\s*$/)[0];
          if (neu !== raw) n.nodeValue = neu;
        }
      }
      n = walker.nextNode();
    }
  }
  function nextOutside(walker) {
    while (walker.parentNode()) { var s2 = walker.nextSibling(); if (s2) return s2; }
    return null;
  }
  function watchUi(root) {
    if (!root || root.getAttribute("data-ui-i18n") || !Object.keys(uiKatalog()).length || typeof MutationObserver === "undefined") return;
    root.setAttribute("data-ui-i18n", "1");
    localizeUi(root);
    var obs = new MutationObserver(function (records) {
      obs.disconnect();
      records.forEach(function (r) {
        if (r.type === "attributes") localizeUi(r.target.nodeType === 1 ? r.target : null);
        else if (r.type === "characterData") localizeUi(r.target.parentNode);
        else r.addedNodes.forEach(function (x) { localizeUi(x.nodeType === 1 ? x : x.parentNode); });
      });
      obs.takeRecords();
      obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: UI_ATTRS });
    });
    obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: UI_ATTRS });
  }
  function isShellBodyPending() {
    if (isNode || typeof document === "undefined") return false;
    var main = document.getElementById && document.getElementById("main");
    var st = (main && main.getAttribute("data-body-state")) ||
      (document.documentElement && document.documentElement.getAttribute("data-body-state"));
    if (st === "ready" || st === "gap") return false;
    if (st === "pending") return true;
    return !!(document.querySelector && document.querySelector("p.page-body-gap[data-body-src]"));
  }
  function watchAllUi() { document.querySelectorAll("dialog.dossier-modal").forEach(watchUi); }
  function addNavTextPair(map, src, tr) {
    if (!src || !tr) return;
    if (src === tr || Object.prototype.hasOwnProperty.call(map, src)) return;
    if (src.indexOf("{") >= 0 || src.indexOf("<") >= 0) return;
    map[src] = tr;
  }
  function collectNavSlotPairs(map, ctx) {
    var cat = ctx.cat, baseS = cat.baseS || {};
    var ownP = Object.prototype.hasOwnProperty;
    Object.keys(cat.langS || {}).forEach(function (k) {
      var l = cat.langS[k];
      if (k.indexOf("k.") === 0 || !ownP.call(baseS, k)) return;
      if (Array.isArray(l) && l[0] === "!m") return;
      addNavTextPair(map, ctx.resolveRaw(cat, baseS[k]), ctx.resolveRaw(cat, l));
    });
  }
  function ensureNavTextMap(ctx) {
    var cat = ctx.cat;
    if (cat._navTextMap) return cat._navTextMap;
    var map = Object.create(null), baseU = cat.baseU || {};
    var ownP = Object.prototype.hasOwnProperty;
    Object.keys(cat.langU || {}).forEach(function (k) {
      if (ownP.call(baseU, k)) addNavTextPair(map, ctx.joinPhrases(cat, baseU[k]), ctx.joinPhrases(cat, cat.langU[k]));
    });
    collectNavSlotPairs(map, ctx);
    cat._navTextMap = map;
    return map;
  }
  function navCatalogText(ctx, raw) {
    if (!raw || !ctx) return raw;
    if (!ctx.cat || ctx.cat.lang === "de") return raw;
    if (ctx.hasKey(ctx.cat, raw)) return ctx.resolveKey(ctx.cat, raw);
    var map = ensureNavTextMap(ctx);
    return Object.prototype.hasOwnProperty.call(map, raw) ? map[raw] : raw;
  }
  function localizeNavEl(el, ctx) {
    var orig = el.getAttribute("data-nav-orig") || el.textContent || "";
    var tr = navCatalogText(ctx, orig);
    if (!tr || tr === el.textContent) return;
    if (!el.getAttribute("data-nav-orig")) el.setAttribute("data-nav-orig", orig);
    el.textContent = tr;
  }
  function localizeNavCrumbs(doc) {
    var targetDoc = doc || document;
    var ctx = targetDoc._autodocsUiCat;
    if (!ctx || !ctx.cat) return;
    if (ctx.cat.lang === "de") return;
    var nav = targetDoc.querySelector ? targetDoc.querySelector("nav.crumbs") : null;
    if (!nav) return;
    nav.querySelectorAll(":scope > .vis-tag, [data-nav-neutral='1']").forEach(function (el) {
      localizeNavEl(el, ctx);
    });
  }
  if (typeof window !== "undefined") window.__autodocsLocalizeNav = localizeNavCrumbs;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { localizeNavCrumbs(document); });
    else localizeNavCrumbs(document);
  }
  if (typeof document !== "undefined" && !isShellBodyPending()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchAllUi); else watchAllUi();
  }
  if (typeof window !== "undefined") { window.autodocsT = T; window.autodocsLocalizeUi = localizeUi; }

  function oeffnePfad(el) {
    var geoeffnet = false;
    // Ziel in einer verborgenen Ausführlichkeitsstufe (z. B. #diag-… nur in Stufe 4): Stufe zeigen
    var lv = el && el.closest ? el.closest(".ai-level[data-ai-level]") : null;
    if (lv && window.autodocsGuideLevels) window.autodocsGuideLevels.showLevelOf(lv);
    for (var d = el; d; d = d.parentElement) {
      if (d.tagName === "DETAILS" && !d.open) {
        d.open = true;
        geoeffnet = true;
      }
    }
    return geoeffnet;
  }

  function parseReleaseFromHash(hash) {
    var h = hash || "";
    if (h.charAt(0) === "#") h = h.slice(1);
    if (!h) return "";
    try { h = decodeURIComponent(h); } catch (e) { /* unkodierter Hash */ }
    var match = /(?:^|&)release=([^&]*)/.exec(h);
    if (!match) return "";
    return String(match[1] || "").trim();
  }

  function getAnchorTargetFromHash(hash) {
    var h = hash || "";
    if (h.charAt(0) === "#") h = h.slice(1);
    if (!h) return "";
    try { h = decodeURIComponent(h); } catch (e) {}
    // Ziel ist der erste Teil ohne „=“; release=, at=, ai= u. ä. sind Zustand, kein Anker
    var parts = h.split("&").filter(function (part) {
      return part && part.indexOf("=") < 0;
    });
    return parts.length > 0 ? parts[0] : "";
  }

  function hashParam(hash, key) {
    var h = (hash || "").replace(/^#/, "");
    try { h = decodeURIComponent(h); } catch (e) { /* unkodiert */ }
    var hit = h.split("&").filter(function (part) { return part.indexOf(key + "=") === 0; })[0];
    return hit ? hit.slice(key.length + 1) : "";
  }

  // Leseposition aus dem Sprachumschalter (#at=<id>): nur ohne eigentliches Ziel, nach dem Aufbau der Seite
  var lastProgrammaticScrollAt = 0;
  var anchorUserMoved = false;
  function zurLeseposition() {
    if (getAnchorTargetFromHash(location.hash)) return;
    var at = hashParam(location.hash, "at");
    var el = at && document.getElementById(at);
    if (!el) return;
    oeffnePfad(el);
    lastProgrammaticScrollAt = Date.now();
    el.scrollIntoView({ block: "start" });
  }

  function alignReadingTarget(instant) {
    if (!location.hash) return;
    var anchorId = getAnchorTargetFromHash(location.hash);
    if (!anchorId) { zurLeseposition(); return; }
    var ziel = null;
    try {
      ziel = document.getElementById(decodeURIComponent(anchorId));
    } catch (e) { /* ungültiger Hash */ }
    if (ziel) {
      oeffnePfad(ziel);
      lastProgrammaticScrollAt = Date.now();
      ziel.scrollIntoView(instant ? { block: "start" } : { behavior: "smooth", block: "start" });
    }
  }

  var letztesAnkerZiel = null;
  function zumAnker(ev) {
    if (!location.hash) return;
    var anchorId = getAnchorTargetFromHash(location.hash);
    // Wechselt nur der Zustand (z. B. release=), bleibt die Leseposition stehen
    if (ev && ev.type === "hashchange" && anchorId === letztesAnkerZiel) return;
    letztesAnkerZiel = anchorId;
    if (!anchorId) { zurLeseposition(); return; }
    alignReadingTarget(false);
  }

  function isClassicEntryAnchor() {
    var raw = String(location.hash || "");
    if (raw.indexOf("&") >= 0) return false;
    var curId = getAnchorTargetFromHash(raw);
    if (!curId) return false;
    try { curId = decodeURIComponent(curId); } catch (e) { return false; }
    var ziel = document.getElementById(curId);
    var entry = ziel && ziel.closest(".classic-entry");
    if (!entry) return false;
    return [entry.id, entry.getAttribute("data-name"), entry.getAttribute("data-sws")].indexOf(curId) >= 0;
  }

  function afterBodyReady() {
    letztesAnkerZiel = null;
    anchorUserMoved = false;
    if (!location.hash) return;
    if (!isClassicEntryAnchor()) zumAnker();
    var hasAt = !!hashParam(location.hash, "at");
    var hasTarget = !!getAnchorTargetFromHash(location.hash);
    if (!hasAt && !hasTarget) return;
    var realign = function () {
      if (anchorUserMoved) return;
      if (!getAnchorTargetFromHash(location.hash)) {
        zurLeseposition();
        return;
      }
      if (isClassicEntryAnchor()) return;
      alignReadingTarget(true);
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(realign);
    if (document.fonts && document.fonts.ready && typeof document.fonts.ready.then === "function") {
      document.fonts.ready.then(realign);
    }
  }

  window.addEventListener("hashchange", zumAnker);
  if (!isShellBodyPending()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", zumAnker);
    } else {
      zumAnker();
    }
  }
  // Späte Layoutverschiebungen (Bilder, Übersichten, wiederhergestellte Abschnitte) nach dem Laden ausgleichen
  window.addEventListener("load", function () {
    if (!isShellBodyPending() && hashParam(location.hash, "at")) zurLeseposition();
  });

  // ---- Sprachumschalter (.langs): Alle Sprachbäume sind gleich aufgebaut. Der Wechsel behält die Abfrage
  // (?release=…, Filter des Explorers), den Anker samt Zustand (#Ziel&release=…&ai=1, die Auswahl der
  // Übersicht schreibt ns-index.js dorthin) und ohne Ziel die Leseposition (#at=<id>). Dichte, Farbschema
  // und geöffnete Abschnitte liegen im Browser-Speicher derselben Herkunft und gelten ohnehin weiter.
  var LESE_KANDIDATEN = "h1,h2,h3,h4,h5,h6,section,article,details,div,li,tr,p,dt,dd,figure,table";
  function stickyUnterkante() {
    var lim = 0;
    ["header.shell", ".crumbbar", "main > h1.nsx-pin"].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      var pos = getComputedStyle(el).position;
      if (pos === "sticky" || pos === "fixed") lim = Math.max(lim, el.getBoundingClientRect().bottom);
    });
    return lim;
  }
  function lesepositionsAnker() {
    var main = document.querySelector("main");
    if (!main || (window.scrollY || window.pageYOffset || 0) < 80) return "";
    var lim = stickyUnterkante() + 4, best = null;
    var els = main.querySelectorAll("[id]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.matches(LESE_KANDIDATEN) || el.closest("svg, dialog, template, [hidden]")) continue;
      var r = el.getBoundingClientRect();
      if (!r.height && !r.width) continue;               // unsichtbar (eingeklappt, display:none)
      if (r.top <= lim) best = el;
      else if (best) break;
    }
    return best ? best.id : "";
  }
  // Zum Sprachumschalter muss man nach oben scrollen (die Leiste steht nicht fest): Die zuletzt gelesene
  // Stelle bleibt deshalb eine Minute lang Ziel, solange der Anker kein eigenes Ziel nennt.
  var letzteLeseposition = { id: "", t: 0 }, leseTimer = null;
  window.addEventListener("scroll", function () {
    if (Date.now() - lastProgrammaticScrollAt > 300) anchorUserMoved = true;
    clearTimeout(leseTimer);
    leseTimer = setTimeout(function () {
      if ((window.scrollY || window.pageYOffset || 0) < 80) return;
      var id = lesepositionsAnker();
      if (id) letzteLeseposition = { id: id, t: Date.now() };
    }, 200);
  }, { passive: true });
  function sprachZiel(a) {
    var base = a.getAttribute("data-lang-base");
    if (base === null) { base = (a.getAttribute("href") || "").split("#")[0].split("?")[0]; a.setAttribute("data-lang-base", base); }
    var h = (location.hash || "").replace(/^#/, "");
    try { h = decodeURIComponent(h); } catch (e) { /* unkodiert */ }
    var parts = h.split("&").filter(function (p) { return p && p.indexOf("at=") !== 0; });
    var hasTarget = parts.some(function (p) { return p.indexOf("=") < 0; });
    if (!hasTarget) {
      var at = lesepositionsAnker();
      if (!at && letzteLeseposition.id && Date.now() - letzteLeseposition.t < 60000) at = letzteLeseposition.id;
      if (at) parts.push("at=" + at);
    }
    var hash = parts.length ? "#" + parts.map(function (p) { return encodeURI(p).replace(/#/g, "%23"); }).join("&") : "";
    return base + (location.search || "") + hash;
  }
  function aktualisiereSprachLink(e) {
    var a = e.target && e.target.closest && e.target.closest(".langs a[hreflang]");
    if (!a) return;
    a.setAttribute("href", sprachZiel(a));
    // Der Klick auf eine Flagge ist die ausdrückliche Sprachwahl: merken für die Einstiege ohne Sprachbaum
    // (index.html, 404.html, spec/record.html; generate.py ROOT_PICK_LANG_JS, static/root-lang-links.js)
    // Nur der gewöhnliche Klick (auch Eingabetaste) wechselt die Sprache dieses Tabs; Klicks mit Zusatztaste
    // öffnen die andere Sprache daneben und ändern die Wahl nicht.
    if (e.type === "click" && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      try { window.localStorage.setItem("autodocs_user_lang", a.getAttribute("hreflang")); } catch (err) { /* gesperrt */ }
    }
  }
  ["pointerdown", "mouseover", "focusin", "contextmenu", "click"].forEach(function (type) {
    document.addEventListener(type, aktualisiereSprachLink, true);
  });
  window.autodocsLanguageTarget = sprachZiel;

  var RELEASE_HOVER_MS = 150;
  var RELEASE_OPENED_ATTR = "data-release-opened";

  function releaseFromLink(a) {
    if (!a) return "";
    var rel = (a.getAttribute("data-release") || "").trim();
    if (rel) return rel;
    var href = a.getAttribute("href") || "";
    var fromHref = parseReleaseFromHash(href.indexOf("#") >= 0 ? href.slice(href.indexOf("#")) : href);
    if (fromHref) return fromHref;
    return String(a.textContent || "").replace(/\s+/g, " ").trim();
  }

  function setReleaseSummaryLabel(dropdown, label) {
    var summary = dropdown && dropdown.querySelector("summary");
    if (!summary || !label) return;
    var caret = summary.querySelector(".dropdown-caret");
    var nodes = Array.prototype.slice.call(summary.childNodes);
    nodes.forEach(function (node) {
      if (node !== caret) summary.removeChild(node);
    });
    summary.insertBefore(document.createTextNode(label + (caret ? " " : "")), caret || null);
  }

  function closeReleaseAutoOpened() {
    document.querySelectorAll("details[" + RELEASE_OPENED_ATTR + "]").forEach(function (d) {
      d.open = false;
      d.removeAttribute(RELEASE_OPENED_ATTR);
    });
    document.querySelectorAll(".is-release-changed").forEach(function (el) {
      el.classList.remove("is-release-changed");
    });
  }

  function tokensChangedIn(raw) {
    return String(raw || "").split(/[\s,;]+/).filter(Boolean);
  }

  function openReleasePanel(detailsEl) {
    if (!detailsEl || detailsEl.tagName !== "DETAILS") return;
    if (detailsEl.open) return;
    detailsEl.open = true;
    detailsEl.setAttribute(RELEASE_OPENED_ATTR, "");
  }

  function compareAutosarReleases(a, b) {
    if (!a || !b) return 0;
    var ka = ReleaseAxis.releaseKey(a);
    var kb = ReleaseAxis.releaseKey(b);
    if (ka !== kb) return ka - kb;
    a = String(a);
    b = String(b);
    return a < b ? -1 : (a > b ? 1 : 0);
  }

  // -- GUIDE_VARIANT_SELECT_BEGIN --
  function selectGuideVariant(variants, rel) {
    function standOf(v) {
      return v.getAttribute("data-asof-release") || v.getAttribute("data-asof-anchor") || "";
    }
    function applicableOf(v) {
      return (v.getAttribute("data-applicable-releases") || "").split(/[\s,;]+/).filter(Boolean);
    }
    function newestBound(v) {
      var apps = applicableOf(v).slice().sort(compareAutosarReleases);
      if (apps.length) return apps[apps.length - 1];
      return standOf(v);
    }
    function skipped(v) {
      var stale = (v.getAttribute("data-stale") || "").split(/\s+/);
      if (stale.indexOf("curator_invalid") >= 0) return true;
      if (v.hasAttribute("hidden") && !String(v.textContent || "").trim()) return true;
      return false;
    }
    var usable = [];
    var i;
    for (i = 0; i < variants.length; i++) {
      if (!skipped(variants[i])) usable.push(variants[i]);
    }
    var exact = [];
    for (i = 0; i < usable.length; i++) {
      var apps = applicableOf(usable[i]);
      var stand = standOf(usable[i]);
      if (apps.length ? apps.indexOf(rel) !== -1 : stand === rel) exact.push(usable[i]);
    }
    if (exact.length) {
      exact.sort(function (a, b) {
        return compareAutosarReleases(newestBound(b), newestBound(a));
      });
      return { active: exact[0], state: "exact" };
    }
    var older = [];
    for (i = 0; i < usable.length; i++) {
      var bound = newestBound(usable[i]);
      if (bound && compareAutosarReleases(bound, rel) <= 0) older.push(usable[i]);
    }
    older.sort(function (a, b) {
      return compareAutosarReleases(newestBound(b), newestBound(a));
    });
    if (older.length) return { active: older[0], state: "older" };
    return { active: null, state: "none" };
  }
  // -- GUIDE_VARIANT_SELECT_END --

  // ---- KI-Hinweis und gewähltes Release (lib_docmodel._anchor_status_html)
  // Jeder KI-Hinweis eines Elements nennt sein Anker-Release (data-anchor). Weicht das gewählte Release ab,
  // sagt .ai-anchor-status, ob der Wortlaut dort inhaltsgleich, abweichend oder nicht erfasst ist (Vergleich wie
  // Release-Dropdown und Versions-Explorer: spec_text_key über dem bereinigten Wortlaut), und bietet den Sprung
  // zum Anker-Release; von dort führt „Zurück zu …“ wieder zum vorher gewählten Release.
  var anchorReturn = "";
  // Texte über den Kurations-Katalog (T(), Gruppe „curation“ in _src/i18n/ui.json; Schlüssel ist der deutsche Text)
  function anchorText(kind, page, v) {
    if (page) {
      if (kind === "same") return T("KI-Leitfaden erzeugt für {anchor}; Spezifikation dieser Seite in {rel} inhaltsgleich.", v);
      if (kind === "differs") return T("KI-Leitfaden erzeugt für {anchor}; Spezifikation dieser Seite in {rel} geändert – der Leitfaden beschreibt den Stand {anchor}.", v);
      return T("KI-Leitfaden erzeugt für {anchor}; Wortlaut dieser Seite in {rel} nicht (vollständig) erfasst – Gleichheit nicht geprüft.", v);
    }
    if (kind === "same") return T("KI-Hinweis erzeugt für {anchor}; Wortlaut in {rel} inhaltsgleich.", v);
    if (kind === "differs") return T("KI-Hinweis erzeugt für {anchor}; Wortlaut in {rel} abweichend – der Hinweis beschreibt den Stand {anchor}.", v);
    return T("KI-Hinweis erzeugt für {anchor}; Wortlaut in {rel} nicht erfasst – Gleichheit nicht geprüft.", v);
  }
  function anchorEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  function anchorWords(el, attr) { return (el.getAttribute(attr) || "").split(/\s+/).filter(Boolean); }
  function isShown(el) {
    for (var d = el; d && d !== document.body; d = d.parentElement) {
      if (d.style && d.style.display === "none") return false;
    }
    return true;
  }
  function updateAnchorStatus(rel) {
    document.querySelectorAll(".ai-anchor-status").forEach(function (st) {
      var anchor = st.getAttribute("data-anchor") || "";
      var cur = rel || st.getAttribute("data-default") || "";
      st.classList.remove("is-same", "is-differs", "is-uncaptured", "is-anchor");
      st.removeAttribute("data-state");
      if (!anchor || !cur || (cur === anchor && (!anchorReturn || anchorReturn === anchor))) {
        st.hidden = true;
        st.innerHTML = "";
        return;
      }
      var kind, text, btn;
      if (cur === anchor) {
        kind = "anchor";
        text = T("KI-Hinweis erzeugt für {anchor}.", { anchor: anchor });
        btn = '<button type="button" class="ai-anchor-go" data-release="' + anchorEsc(anchorReturn) + '">' +
          anchorEsc(T("Zurück zu {rel}", { rel: anchorReturn })) + "</button>";
      } else {
        kind = anchorWords(st, "data-same").indexOf(cur) >= 0 ? "same"
          : anchorWords(st, "data-differs").indexOf(cur) >= 0 ? "differs" : "uncaptured";
        // data-scope="page": KI-Leitfaden einer Seite, verglichen über alle Records der Seite
        text = anchorText(kind, st.getAttribute("data-scope") === "page", { anchor: anchor, rel: cur });
        btn = '<button type="button" class="ai-anchor-go" data-release="' + anchorEsc(anchor) + '" data-from="' +
          anchorEsc(cur) + '">' + anchorEsc(T("Zu {anchor} wechseln", { anchor: anchor })) + "</button>";
      }
      st.classList.add("is-" + kind);
      st.setAttribute("data-state", kind);
      st.innerHTML = '<span class="ai-anchor-text">' + anchorEsc(text) + "</span> " + btn;
      st.hidden = false;
    });
    // Umschalter zwischen KI-Hinweisen verschiedener Anker-Releases: sichtbaren Hinweis markieren
    document.querySelectorAll(".ai-anchor-switch").forEach(function (sw) {
      var box = sw.parentElement, shown = "";
      if (box) {
        Array.prototype.forEach.call(box.children, function (v) {
          if (v.classList && v.classList.contains("ai-guide-release-variant") && isShown(v)) shown = shown || v.getAttribute("data-asof-release") || "";
        });
      }
      sw.querySelectorAll(".ai-anchor-pick").forEach(function (b) {
        var on = b.getAttribute("data-release") === shown;
        b.classList.toggle("cur", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    });
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest(".ai-anchor-go, .ai-anchor-pick, .ai-guide-lifetime-jump");
    if (!b) return;
    var target = b.getAttribute("data-release") || "";
    if (!target) return;
    ev.preventDefault();
    var from = b.getAttribute("data-from") || parseReleaseFromHash(location.hash) || "";
    anchorReturn = b.classList.contains("ai-anchor-go") && b.getAttribute("data-from") ? from : (from !== target ? from : "");
    if (parseReleaseFromHash(location.hash) === target) { applyReleaseContext(target); return; }
    location.hash = "release=" + encodeURIComponent(target);
  });

  function guideI18nLabels() {
    var el = document.querySelector("script.ai-guide-i18n");
    var raw = {};
    if (el) {
      try { raw = JSON.parse(el.textContent || "{}") || {}; } catch (err) { raw = {}; }
    }
    return {
      stale_banner: raw.stale_banner || "veraltet · Stand {rel} · {reason}",
      reason_outside: raw.reason_outside || "gewähltes Release liegt außerhalb der Klasse",
      outside_lifetime: raw.outside_lifetime || "Leitfaden für {rel} folgt; vorhanden: Stand {have}",
      jump_to: raw.jump_to || "Zu {rel} wechseln"
    };
  }
  function formatGuideLabel(tpl, vars) {
    return String(tpl == null ? "" : tpl).replace(/\{(\w+)\}/g, function (m, n) {
      return Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n]) : m;
    });
  }
  // -- GUIDE_BANNER_TEXT_BEGIN --
  function guideBannerText(state, labels, anchor, viewed, original) {
    function fmt(tpl, vars) {
      return String(tpl == null ? "" : tpl).replace(/\{(\w+)\}/g, function (m, n) {
        return Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n]) : m;
      });
    }
    var orig = original == null ? "" : String(original);
    if (state !== "stale" && state !== "older") return orig;
    var lab = labels || {};
    var vars = {
      rel: anchor == null ? "" : String(anchor),
      viewed: viewed == null ? "" : String(viewed),
      reason: ""
    };
    vars.reason = fmt(lab.reason_outside || "", vars);
    return fmt(lab.stale_banner || "veraltet · Stand {rel} · {reason}", vars);
  }
  // -- GUIDE_BANNER_TEXT_END --
  function guideVariantStand(v) {
    return v.getAttribute("data-asof-release") || v.getAttribute("data-asof-anchor") || "";
  }
  function restoreGuideClientMarks(v) {
    var orig = v.getAttribute("data-stale-orig");
    if (orig !== null) {
      if (orig) v.setAttribute("data-stale", orig);
      else v.removeAttribute("data-stale");
      v.removeAttribute("data-stale-orig");
    } else {
      var reasons = (v.getAttribute("data-stale") || "").split(/\s+/).filter(function (r) {
        return r && r !== "release_outside_class";
      });
      if (reasons.length) v.setAttribute("data-stale", reasons.join(" "));
      else v.removeAttribute("data-stale");
    }
    v.classList.remove("is-guide-stale-outside");
    var badge = v.querySelector(".ai-provenance-badge");
    var saved = v.getAttribute("data-banner-orig");
    if (badge && saved !== null) {
      badge.textContent = saved;
      v.removeAttribute("data-banner-orig");
    }
  }
  function markGuideReleaseOutside(v, viewedRel) {
    if (!v.hasAttribute("data-stale-orig")) {
      v.setAttribute("data-stale-orig", v.getAttribute("data-stale") || "");
    }
    var reasons = (v.getAttribute("data-stale") || "").split(/\s+/).filter(Boolean);
    if (reasons.indexOf("release_outside_class") < 0) reasons.push("release_outside_class");
    v.setAttribute("data-stale", reasons.join(" "));
    v.classList.add("is-guide-stale-outside");
    var badge = v.querySelector(".ai-provenance-badge");
    if (!badge) return;
    if (!v.hasAttribute("data-banner-orig")) {
      v.setAttribute("data-banner-orig", badge.textContent || "");
    }
    var labels = guideI18nLabels();
    var stand = guideVariantStand(v);
    badge.textContent = guideBannerText("stale", labels, stand, viewedRel, v.getAttribute("data-banner-orig"));
  }
  function oldestUsableGuideRelease(variants) {
    var best = "";
    for (var i = 0; i < variants.length; i++) {
      var v = variants[i];
      var stale = (v.getAttribute("data-stale") || "").split(/\s+/);
      if (stale.indexOf("curator_invalid") >= 0) continue;
      if (v.hasAttribute("hidden") && !String(v.textContent || "").trim()) continue;
      var stand = guideVariantStand(v);
      if (!stand) continue;
      if (!best || compareAutosarReleases(stand, best) < 0) best = stand;
    }
    return best;
  }
  function removeGuideLifetimeNote(container) {
    var kids = container.children;
    for (var i = kids.length - 1; i >= 0; i--) {
      if (kids[i].classList && kids[i].classList.contains("ai-guide-lifetime-note")) {
        kids[i].remove();
      }
    }
  }
  function showGuideLifetimeNote(container, variants, rel) {
    removeGuideLifetimeNote(container);
    var labels = guideI18nLabels();
    var have = oldestUsableGuideRelease(variants);
    var note = document.createElement("p");
    note.className = "ai-guide-lifetime-note";
    note.setAttribute("role", "note");
    var text = document.createElement("span");
    text.textContent = formatGuideLabel(labels.outside_lifetime, { rel: rel, have: have });
    note.appendChild(text);
    if (have) {
      note.appendChild(document.createTextNode(" "));
      var jump = document.createElement("button");
      jump.type = "button";
      jump.className = "ai-guide-lifetime-jump";
      jump.setAttribute("data-release", have);
      jump.textContent = formatGuideLabel(labels.jump_to, { rel: have });
      note.appendChild(jump);
    }
    var first = null;
    for (var c = container.firstElementChild; c; c = c.nextElementSibling) {
      if (c.classList && c.classList.contains("ai-guide-release-variant")) { first = c; break; }
    }
    if (first) container.insertBefore(note, first);
    else container.insertBefore(note, container.firstChild);
  }

  // -- GUIDE_HISTORY_UI_BEGIN --
  var guideHistoryChoice = {};
  function normalizeGuideHistoryIndex(doc) {
    if (!doc || typeof doc !== "object") return null;
    if (doc.schema !== "guide-history@1") return null;
    if (!doc.kind || !doc.slug) return null;
    var langs = doc.languages;
    if (!langs || typeof langs !== "object" || Array.isArray(langs)) return null;
    return doc;
  }
  // -- GUIDE_HISTORY_MERGE_BEGIN --
  function mergeGuideHistoryIndexes(localDoc, importedDoc) {
    function valid(doc) {
      return doc && typeof doc === "object" && doc.schema === "guide-history@1" &&
        typeof doc.kind === "string" && doc.kind && typeof doc.slug === "string" && doc.slug &&
        doc.languages && typeof doc.languages === "object" && !Array.isArray(doc.languages);
    }
    var local = valid(localDoc) ? localDoc : null;
    var imported = valid(importedDoc) ? importedDoc : null;
    if (local && imported && (local.kind !== imported.kind || local.slug !== imported.slug)) imported = null;
    var basis = local || imported;
    if (!basis) return null;
    var merged = { schema: "guide-history@1", kind: basis.kind, slug: basis.slug, languages: {} };
    function add(doc, isImported) {
      if (!doc) return;
      Object.keys(doc.languages).sort().forEach(function (lang) {
        var versions = doc.languages[lang];
        if (!Array.isArray(versions)) return;
        var dest = merged.languages[lang] || (merged.languages[lang] = []);
        var hashes = {};
        dest.forEach(function (version) { hashes[version.output_sha256] = true; });
        versions.forEach(function (version) {
          if (!version || typeof version !== "object") return;
          var hash = String(version.output_sha256 || "");
          if (!/^[0-9a-f]{64}$/.test(hash) || hashes[hash]) return;
          var copy = {};
          Object.keys(version).forEach(function (key) { copy[key] = version[key]; });
          if (isImported) copy._history_imported = true;
          dest.push(copy);
          hashes[hash] = true;
        });
        if (!dest.length) delete merged.languages[lang];
      });
    }
    add(local, false);
    add(imported, true);
    var ordered = {};
    Object.keys(merged.languages).sort().forEach(function (lang) {
      ordered[lang] = merged.languages[lang];
    });
    merged.languages = ordered;
    return merged;
  }
  // -- GUIDE_HISTORY_MERGE_END --
  function listGuideHistoryLanguages(languages, pageLang) {
    var keys = [];
    if (!languages || typeof languages !== "object" || Array.isArray(languages)) return keys;
    Object.keys(languages).forEach(function (lang) {
      var vers = languages[lang];
      if (!Array.isArray(vers) || vers.length === 0) return;
      keys.push(lang);
    });
    keys.sort(function (a, b) {
      if (a === pageLang) return -1;
      if (b === pageLang) return 1;
      return a < b ? -1 : (a > b ? 1 : 0);
    });
    return keys;
  }
  function sortGuideHistoryVersions(versions) {
    var list = (versions || []).slice();
    list.sort(function (a, b) {
      var da = (a && a.date) || "";
      var db = (b && b.date) || "";
      if (da !== db) return db < da ? -1 : 1;
      var ha = (a && a.output_sha256) || "";
      var hb = (b && b.output_sha256) || "";
      return hb < ha ? -1 : (hb > ha ? 1 : 0);
    });
    return list;
  }
  function guideHistoryTextHref(indexHref, ver, publicBase) {
    if (ver && ver._history_imported) {
      var rel = String(ver.text || "");
      var parts = rel.split("/");
      if (!publicBase || !rel || parts.some(function (part) { return !part || part === "." || part === ".."; })) return "";
      return String(publicBase).replace(/\/+$/, "") + "/" + parts.map(encodeURIComponent).join("/");
    }
    var hash = String((ver && ver.output_sha256) || "");
    if (!hash && ver && ver.address) {
      var parts = String(ver.address).split("/");
      hash = parts[parts.length - 1] || "";
    }
    hash = hash.slice(0, 12);
    var lang = (ver && ver.lang) || "";
    var base = String(indexHref || "").replace(/\.json(?:[?#].*)?$/i, "");
    return base + "/" + encodeURIComponent(hash) + "." + encodeURIComponent(lang) + ".html";
  }
  function guideHistoryLabels() {
    var el = document.querySelector("script.ai-guide-i18n");
    var raw = {};
    if (el) {
      try { raw = JSON.parse(el.textContent || "{}") || {}; } catch (err) { raw = {}; }
    }
    function pick(k, fb) { return raw[k] || fb; }
    return {
      history_switch: pick("history_switch", "Frühere Fassungen"),
      history_col_date: pick("history_col_date", "Datum"),
      history_col_stand: pick("history_col_stand", "Stand-Release"),
      history_col_model: pick("history_col_model", "Modell"),
      history_col_kind: pick("history_col_kind", "Art"),
      history_col_origin: pick("history_col_origin", "Herkunft"),
      history_kind_generated: pick("history_kind_generated", "erzeugt"),
      history_kind_translated: pick("history_kind_translated", "übersetzt"),
      history_kind_direct: pick("history_kind_direct", "direkt erzeugt"),
      history_banner: pick("history_banner", "frühere Fassung"),
      history_back: pick("history_back", "Zur aktuellen Fassung"),
      history_diff: pick("history_diff", "Unterschied zur aktuellen Fassung"),
      history_empty: pick("history_empty", "Keine früheren Fassungen in dieser Sprache."),
      history_no_prompt: pick("history_no_prompt", "ohne Auftragstext"),
      history_no_prompt_tip: pick("history_no_prompt_tip", "Der Text ist vorhanden, aber der erzeugende Auftragstext ist nicht verfügbar."),
      history_public_base: typeof raw.history_public_base === "string" ? raw.history_public_base : ""
    };
  }
  function guideHistoryKindLabel(labels, mode) {
    if (mode === "translated") return labels.history_kind_translated;
    if (mode === "direct") return labels.history_kind_direct;
    return labels.history_kind_generated;
  }
  function guideHistoryPageLang() {
    return (document.documentElement && document.documentElement.getAttribute("lang")) || "de";
  }
  function guideHistoryAdoptHtml(html) {
    var parsed = new DOMParser().parseFromString(String(html == null ? "" : html), "text/html");
    var frag = document.createDocumentFragment();
    var src = parsed.body;
    while (src && src.firstChild) frag.appendChild(src.firstChild);
    return frag;
  }
  function guideHistoryClear(el) {
    while (el && el.firstChild) el.removeChild(el.firstChild);
  }
  function loadTextDiffLib() {
    if (window.TextDiff) return Promise.resolve(window.TextDiff);
    if (!loadTextDiffLib._p) {
      loadTextDiffLib._p = new Promise(function (ok) {
        var sc = document.createElement("script");
        sc.src = getRootBasePrefix() + "static/text-diff.js";
        sc.onload = function () { ok(window.TextDiff || null); };
        sc.onerror = function () { ok(null); };
        (document.head || document.documentElement).appendChild(sc);
      });
    }
    return loadTextDiffLib._p;
  }
  var GUIDE_HISTORY_CACHE = {};
  function fetchGuideHistoryIndex(href, credentials, signal) {
    if (!href) return Promise.resolve(null);
    var key = credentials + "|" + href;
    if (GUIDE_HISTORY_CACHE[key]) return GUIDE_HISTORY_CACHE[key];
    var init = { credentials: credentials };
    if (signal) { init.signal = signal; init.priority = "low"; }
    var req = fetch(href, init).then(function (res) {
      if (!res.ok) return null;
      return res.json().then(function (doc) {
        return normalizeGuideHistoryIndex(doc);
      }, function () { return null; });
    }, function () { delete GUIDE_HISTORY_CACHE[key]; return null; });
    GUIDE_HISTORY_CACHE[key] = req;
    return req;
  }
  function guideHistoryPublicIndexHref(container, publicBase) {
    var id = container.getAttribute("data-guide-id") || "";
    var parts = id.split("/");
    if (!publicBase || parts.length < 2 || (parts[0] !== "user" && parts[0] !== "impl")) return "";
    if (parts.some(function (part) { return !part || part === "." || part === ".."; })) return "";
    var kind = parts.shift();
    var slug = parts.map(encodeURIComponent).join("/");
    return String(publicBase).replace(/\/+$/, "") + "/index/" + encodeURIComponent(kind) + "/" + slug + ".json";
  }
  function loadGuideHistoryIndex(container) {
    var href = container.getAttribute("data-guide-history") || "";
    var publicHref = guideHistoryPublicIndexHref(container, guideHistoryLabels().history_public_base);
    return Promise.all([
      fetchGuideHistoryIndex(href, "same-origin"),
      fetchGuideHistoryIndex(publicHref, "omit")
    ]).then(function (docs) {
      var id = (container.getAttribute("data-guide-id") || "").split("/");
      var expectedKind = id.shift() || "";
      var expectedSlug = id.join("/");
      var imported = docs[1];
      if (imported && (imported.kind !== expectedKind || imported.slug !== expectedSlug)) imported = null;
      return mergeGuideHistoryIndexes(docs[0], imported);
    });
  }
  function removeGuideHistorySwitch(container) {
    var nodes = container.querySelectorAll(".ai-guide-history, .ai-guide-history-view");
    for (var i = 0; i < nodes.length; i++) nodes[i].remove();
    container.classList.remove("is-showing-history");
  }
  function renderGuideHistoryList(panel, doc, pageLang, labels, chosen) {
    guideHistoryClear(panel);
    var langs = listGuideHistoryLanguages(doc.languages, pageLang);
    if (!langs.length) {
      var empty = document.createElement("p");
      empty.className = "ai-guide-history-empty";
      empty.textContent = labels.history_empty;
      panel.appendChild(empty);
      return;
    }
    var tablist = document.createElement("div");
    tablist.className = "ai-guide-history-langs";
    tablist.setAttribute("role", "tablist");
    var i, lang, btn;
    for (i = 0; i < langs.length; i++) {
      lang = langs[i];
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ai-guide-history-lang";
      btn.setAttribute("data-history-lang", lang);
      btn.textContent = lang;
      btn.setAttribute("aria-pressed", lang === (chosen && chosen.lang || pageLang) ? "true" : "false");
      tablist.appendChild(btn);
    }
    panel.appendChild(tablist);
    var activeLang = (chosen && langs.indexOf(chosen.lang) >= 0) ? chosen.lang : langs[0];
    var table = document.createElement("table");
    table.className = "ai-guide-history-table";
    var thead = document.createElement("thead");
    var hr = document.createElement("tr");
    var heads = [
      labels.history_col_date, labels.history_col_stand, labels.history_col_model,
      labels.history_col_kind, labels.history_col_origin
    ];
    for (i = 0; i < heads.length; i++) {
      var th = document.createElement("th");
      th.textContent = heads[i];
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = document.createElement("tbody");
    var vers = sortGuideHistoryVersions(doc.languages[activeLang] || []);
    for (i = 0; i < vers.length; i++) {
      var ver = vers[i];
      var tr = document.createElement("tr");
      var pick = document.createElement("button");
      pick.type = "button";
      pick.className = "ai-guide-history-pick";
      pick.setAttribute("data-history-address", ver.address || "");
      pick.setAttribute("data-history-lang", activeLang);
      if (chosen && chosen.address === ver.address) pick.setAttribute("aria-current", "true");
      var cells = [
        ver.date || "", ver.release || "", ver.model || "",
        guideHistoryKindLabel(labels, ver.mode), ver.origin || ""
      ];
      var c;
      for (c = 0; c < cells.length; c++) {
        var td = document.createElement("td");
        if (c === 0) {
          pick.textContent = cells[c] || "—";
          td.appendChild(pick);
        } else if (c === 4 && ver._history_imported) {
          var source = document.createElement("span");
          source.textContent = cells[c] ? cells[c] + " · " : "";
          var noPrompt = document.createElement("span");
          noPrompt.className = "ai-guide-history-no-prompt";
          noPrompt.textContent = labels.history_no_prompt;
          noPrompt.title = labels.history_no_prompt_tip;
          td.appendChild(source);
          td.appendChild(noPrompt);
        } else {
          td.textContent = cells[c];
        }
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    panel.appendChild(table);
    tablist.querySelectorAll(".ai-guide-history-lang").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-history-lang") === activeLang ? "true" : "false");
    });
  }
  function currentGuidePlain(container) {
    var shown = null;
    var vars = container.querySelectorAll(".ai-guide-release-variant");
    for (var i = 0; i < vars.length; i++) {
      if (vars[i].style.display === "none") continue;
      if (vars[i].hasAttribute("hidden") && !String(vars[i].textContent || "").trim()) continue;
      shown = vars[i];
      break;
    }
    var ai = (shown || container).querySelector(".ai") || shown || container;
    return ai ? (ai.textContent || "") : "";
  }
  function applyGuideHistoryLevels(container, view) {
    if (!window.autodocsGuideLevels) return;
    var srcAi = null;
    var vars = container.querySelectorAll(".ai-guide-release-variant");
    for (var i = 0; i < vars.length; i++) {
      if (vars[i].style.display === "none") continue;
      srcAi = vars[i].querySelector(".ai");
      if (srcAi) break;
    }
    var dst = view.querySelector(".ai");
    if (dst && srcAi) {
      var cur = parseInt(srcAi.getAttribute("data-ai-level-cur"), 10);
      if (cur) window.autodocsGuideLevels.set(dst, cur, false);
    }
    window.autodocsGuideLevels.syncOneLiners();
  }
  function showGuideHistoryVersion(container, doc, ver, labels) {
    var view = container.querySelector(".ai-guide-history-view");
    if (!view) return;
    var href = guideHistoryTextHref(container.getAttribute("data-guide-history") || "", ver,
      labels.history_public_base);
    if (!href) return;
    fetch(href, { credentials: "same-origin" }).then(function (res) {
      if (!res.ok) return "";
      return res.text();
    }, function () { return ""; }).then(function (html) {
      var banner = view.querySelector(".ai-guide-history-banner");
      var body = view.querySelector(".ai-guide-history-body");
      var meta = [labels.history_banner, ver.date, ver.release, ver.model].filter(Boolean).join(" · ");
      if (banner) banner.textContent = meta;
      if (body) {
        guideHistoryClear(body);
        body.appendChild(guideHistoryAdoptHtml(html));
      }
      view.hidden = false;
      container.classList.add("is-showing-history");
      applyGuideHistoryLevels(container, view);
      view._historyPlain = body ? (body.textContent || "") : "";
      view._historyCurrentPlain = currentGuidePlain(container);
    });
  }
  function restoreCurrentGuide(container) {
    var view = container.querySelector(".ai-guide-history-view");
    if (view) {
      view.hidden = true;
      var diff = view.querySelector(".ai-guide-history-diff");
      if (diff) {
        guideHistoryClear(diff);
        diff.hidden = true;
      }
      var toggle = view.querySelector(".ai-guide-history-diff-toggle");
      if (toggle) toggle.setAttribute("aria-pressed", "false");
    }
    container.classList.remove("is-showing-history");
    var id = container.getAttribute("data-guide-id") || "";
    if (id && guideHistoryChoice[id]) {
      guideHistoryChoice[id].address = "";
    }
  }
  function toggleGuideHistoryDiff(container, labels) {
    var view = container.querySelector(".ai-guide-history-view");
    if (!view) return;
    var box = view.querySelector(".ai-guide-history-diff");
    var toggle = view.querySelector(".ai-guide-history-diff-toggle");
    if (!box) return;
    if (!box.hidden) {
      box.hidden = true;
      guideHistoryClear(box);
      if (toggle) toggle.setAttribute("aria-pressed", "false");
      return;
    }
    var cur = view._historyCurrentPlain || currentGuidePlain(container);
    var earlier = view._historyPlain || "";
    loadTextDiffLib().then(function (td) {
      guideHistoryClear(box);
      if (td && td.wordDiff) {
        var parts = td.wordDiff(cur, earlier);
        var cols = document.createElement("div");
        cols.className = "ai-guide-history-diff-cols";
        var left = document.createElement("div");
        left.className = "ai-guide-history-diff-cur";
        left.appendChild(guideHistoryAdoptHtml(parts[0] || ""));
        var right = document.createElement("div");
        right.className = "ai-guide-history-diff-old";
        right.appendChild(guideHistoryAdoptHtml(parts[1] || ""));
        cols.appendChild(left);
        cols.appendChild(right);
        box.appendChild(cols);
      } else {
        var fallback = document.createElement("div");
        fallback.className = "ai-guide-history-diff-cols";
        var a = document.createElement("pre");
        a.textContent = cur;
        var b = document.createElement("pre");
        b.textContent = earlier;
        fallback.appendChild(a);
        fallback.appendChild(b);
        box.appendChild(fallback);
      }
      box.hidden = false;
      if (toggle) toggle.setAttribute("aria-pressed", "true");
    });
  }
  function ensureGuideHistoryView(container, labels) {
    var view = container.querySelector(".ai-guide-history-view");
    if (view) return view;
    view = document.createElement("div");
    view.className = "ai-guide-history-view";
    view.hidden = true;
    var banner = document.createElement("p");
    banner.className = "ai-guide-history-banner";
    banner.setAttribute("role", "note");
    var body = document.createElement("div");
    body.className = "ai-guide-history-body";
    var actions = document.createElement("div");
    actions.className = "ai-guide-history-actions";
    var back = document.createElement("button");
    back.type = "button";
    back.className = "ai-guide-history-back";
    back.textContent = labels.history_back;
    var diffBtn = document.createElement("button");
    diffBtn.type = "button";
    diffBtn.className = "ai-guide-history-diff-toggle";
    diffBtn.setAttribute("aria-pressed", "false");
    diffBtn.textContent = labels.history_diff;
    actions.appendChild(back);
    actions.appendChild(diffBtn);
    var diff = document.createElement("div");
    diff.className = "ai-guide-history-diff";
    diff.hidden = true;
    view.appendChild(banner);
    view.appendChild(body);
    view.appendChild(actions);
    view.appendChild(diff);
    container.appendChild(view);
    return view;
  }
  function activateGuideHistory(container) {
    var wrap = container.querySelector(".ai-guide-history");
    if (!wrap) return;
    if (wrap.getAttribute("data-history-loaded") === "1") {
      var panel = wrap.querySelector(".ai-guide-history-panel");
      if (panel) panel.hidden = !panel.hidden;
      return;
    }
    wrap.setAttribute("data-history-loaded", "pending");
    loadGuideHistoryIndex(container).then(function (doc) {
      if (!doc) {
        removeGuideHistorySwitch(container);
        return;
      }
      wrap.setAttribute("data-history-loaded", "1");
      var labels = guideHistoryLabels();
      ensureGuideHistoryView(container, labels);
      var panel = wrap.querySelector(".ai-guide-history-panel");
      if (!panel) {
        panel = document.createElement("div");
        panel.className = "ai-guide-history-panel";
        wrap.appendChild(panel);
      }
      panel.hidden = false;
      var id = container.getAttribute("data-guide-id") || "";
      var chosen = guideHistoryChoice[id] || { lang: guideHistoryPageLang(), address: "" };
      renderGuideHistoryList(panel, doc, guideHistoryPageLang(), labels, chosen);
      wrap._historyDoc = doc;
    });
  }
  function attachGuideHistory(container) {
    if (container.querySelector(".ai-guide-history")) return;
    var href = container.getAttribute("data-guide-history") || "";
    if (!href) return;
    var labels = guideHistoryLabels();
    var wrap = document.createElement("div");
    wrap.className = "ai-guide-history";
    var sw = document.createElement("button");
    sw.type = "button";
    sw.className = "ai-guide-history-switch";
    sw.textContent = labels.history_switch;
    wrap.appendChild(sw);
    var first = container.firstChild;
    container.insertBefore(wrap, first);
    container.addEventListener("click", function (ev) {
      var t = ev.target && ev.target.closest ? ev.target : null;
      if (!t || !container.contains(t)) return;
      var langBtn = t.closest(".ai-guide-history-lang");
      if (langBtn) {
        ev.preventDefault();
        var doc = wrap._historyDoc;
        if (!doc) return;
        var id = container.getAttribute("data-guide-id") || "";
        var next = { lang: langBtn.getAttribute("data-history-lang") || "", address: "" };
        guideHistoryChoice[id] = next;
        renderGuideHistoryList(wrap.querySelector(".ai-guide-history-panel"), doc,
          guideHistoryPageLang(), guideHistoryLabels(), next);
        return;
      }
      var pick = t.closest(".ai-guide-history-pick");
      if (pick) {
        ev.preventDefault();
        var pdoc = wrap._historyDoc;
        if (!pdoc) return;
        var plang = pick.getAttribute("data-history-lang") || "";
        var addr = pick.getAttribute("data-history-address") || "";
        var vers = sortGuideHistoryVersions((pdoc.languages || {})[plang] || []);
        var ver = null;
        for (var i = 0; i < vers.length; i++) {
          if ((vers[i].address || "") === addr) { ver = vers[i]; break; }
        }
        if (!ver) return;
        var gid = container.getAttribute("data-guide-id") || "";
        guideHistoryChoice[gid] = { lang: plang, address: addr };
        showGuideHistoryVersion(container, pdoc, ver, guideHistoryLabels());
        renderGuideHistoryList(wrap.querySelector(".ai-guide-history-panel"), pdoc,
          guideHistoryPageLang(), guideHistoryLabels(), guideHistoryChoice[gid]);
        return;
      }
      var back = t.closest(".ai-guide-history-back");
      if (back) {
        ev.preventDefault();
        restoreCurrentGuide(container);
        return;
      }
      var diffBtn = t.closest(".ai-guide-history-diff-toggle");
      if (diffBtn) {
        ev.preventDefault();
        toggleGuideHistoryDiff(container, guideHistoryLabels());
        return;
      }
      if (t.closest(".ai-guide-history-switch")) {
        ev.preventDefault();
        activateGuideHistory(container);
      }
    });
  }
  function bindGuideHistoryUi() {
    var nodes = document.querySelectorAll(".ai-guide-container[data-guide-history]");
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute("data-guide-history-bound")) continue;
      nodes[i].setAttribute("data-guide-history-bound", "1");
      attachGuideHistory(nodes[i]);
    }
  }
  // -- GUIDE_HISTORY_UI_END --

  function normalizeReleaseAxisKey(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    var axis = typeof ReleaseAxis !== "undefined" ? ReleaseAxis : (typeof window !== "undefined" ? window.ReleaseAxis : null);
    if (axis && typeof axis.resolve === "function") {
      var row = axis.resolve(s);
      if (row && row.key) return String(row.key);
    }
    return s;
  }

  function defaultBreadcrumbRelease() {
    var links = document.querySelectorAll("details.release-dropdown .releases a");
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.classList.contains("release-absent") || a.closest(".release-run-absent")) continue;
      var r = releaseFromLink(a);
      if (r) return r;
    }
    if (links.length) return releaseFromLink(links[0]) || "";
    return "";
  }

  function formatReleaseAvailabilityLabel(first, last) {
    if (!first) return "";
    if (!last || first === last) return T("Verfügbar: {rel}", { rel: first });
    return T("Verfügbar: {first} – {last}", { first: first, last: last });
  }

  var RELEASE_AVAIL_SEL = ".card[data-releases], ul.mlist > li[data-releases], table.document-records tbody tr[data-releases]";

  function clearReleaseAvailabilityNode(el) {
    el.classList.remove("is-release-unavailable");
    el.removeAttribute("data-release-unavailable");
    var existing = el.querySelector(":scope > .release-avail-note, :scope > td:first-child > .release-avail-note");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
  }

  function applyReleaseAvailability(rel) {
    var nodes = document.querySelectorAll(RELEASE_AVAIL_SEL);
    if (!nodes.length) return;
    var target = normalizeReleaseAxisKey(rel);
    if (!target) {
      nodes.forEach(clearReleaseAvailabilityNode);
      return;
    }
    nodes.forEach(function (el) {
      var raw = (el.getAttribute("data-releases") || "").trim();
      if (!raw) {
        clearReleaseAvailabilityNode(el);
        return;
      }
      var tokens = raw.split(/\s+/).filter(Boolean);
      var norm = [];
      for (var i = 0; i < tokens.length; i++) {
        var k = normalizeReleaseAxisKey(tokens[i]);
        if (k && norm.indexOf(k) === -1) norm.push(k);
      }
      if (!norm.length || norm.indexOf(target) !== -1) {
        clearReleaseAvailabilityNode(el);
        return;
      }
      var sorted = norm.slice().sort(compareAutosarReleases);
      var first = sorted[0];
      var last = sorted[sorted.length - 1];
      var label = formatReleaseAvailabilityLabel(first, last);
      el.classList.add("is-release-unavailable");
      el.setAttribute("data-release-unavailable", "1");
      var isTr = el.tagName === "TR";
      var isLi = el.tagName === "LI";
      var host = isTr ? (el.cells && el.cells[0] ? el.cells[0] : el) : el;
      var note = host.querySelector(":scope > .release-avail-note");
      if (!note) {
        note = document.createElement(isTr || isLi ? "span" : "p");
        note.className = "release-avail-note";
        host.appendChild(note);
      }
      note.textContent = label;
    });
  }

  function applyReleaseContext(rel) {
    closeReleaseAutoOpened();
    if (!rel) return;

    document.querySelectorAll("details.release-dropdown").forEach(function (dropdown) {
      var links = dropdown.querySelectorAll(".releases a");
      var chosen = null;
      links.forEach(function (a) {
        if (!chosen && releaseFromLink(a) === rel) chosen = a;
      });
      if (!chosen) return;
      links.forEach(function (a) {
        if (a === chosen) a.classList.add("cur");
        else a.classList.remove("cur");
      });
      var label = String(chosen.textContent || rel).replace(/\s+/g, " ").trim();
      setReleaseSummaryLabel(dropdown, label || rel);
    });

    document.querySelectorAll("select.rec-asof-select").forEach(function (sel) {
      var has = false;
      for (var i = 0; i < sel.options.length; i++) {
        if (sel.options[i].value === rel) {
          has = true;
          break;
        }
      }
      if (has) sel.value = rel;
    });

    document.querySelectorAll("[data-changed-in]").forEach(function (el) {
      var tokens = tokensChangedIn(el.getAttribute("data-changed-in"));
      if (tokens.indexOf(rel) === -1) return;
      el.classList.add("is-release-changed");
      if (el.tagName === "DETAILS") openReleasePanel(el);
      el.querySelectorAll("details.rec-history-panel, details.rec-diff, details.diff").forEach(openReleasePanel);
    });

    // Multi-Release Tombstoning & Delta Patches (CONCEPT-0045)
    var isTombstoned = false;
    document.querySelectorAll(".ai-tombstone-box").forEach(function (box) {
      var forReleases = (box.getAttribute("data-tombstone-releases") || "").split(/[\s,;]+/).filter(Boolean);
      if (forReleases.indexOf(rel) !== -1) {
        box.style.display = "block";
        isTombstoned = true;
      } else {
        box.style.display = "none";
      }
    });

    document.querySelectorAll(".canonical-module-content, main > .module-meta, main > .rec, main > details.fold, main > ul.mlist, main > h2.sect").forEach(function (el) {
      if (isTombstoned) {
        el.classList.add("is-tombstoned");
      } else {
        el.classList.remove("is-tombstoned");
      }
    });

    document.querySelectorAll(".ai-release-delta-box").forEach(function (delta) {
      var deltaReleases = (delta.getAttribute("data-delta-releases") || delta.getAttribute("data-delta-release") || "").split(/[\s,;]+/).filter(Boolean);
      if (deltaReleases.indexOf(rel) !== -1) {
        delta.style.display = "block";
      } else {
        delta.style.display = "none";
      }
    });

    // Multi-Release AI Guide Variants & Fallbacks (INV-PROMPT-RELEASE-01)
    var variantContainers = [];
    document.querySelectorAll(".ai-guide-release-variant, [data-asof-release]").forEach(function (el) {
      var parent = el.closest(".ai-guide-container, details.fold, .canonical-module-content, main") || el.parentElement;
      if (parent && variantContainers.indexOf(parent) === -1) {
        variantContainers.push(parent);
      }
    });

    variantContainers.forEach(function (container) {
      var variants = Array.prototype.slice.call(container.querySelectorAll(".ai-guide-release-variant, [data-asof-release]"));
      variants = variants.filter(function (v) {
        var p = v.closest(".ai-guide-container, details.fold, .canonical-module-content, main") || v.parentElement;
        return p === container;
      });
      if (variants.length === 0) return;

      var picked = selectGuideVariant(variants, rel);
      var activeVariant = picked.active;
      variants.forEach(function (v) {
        restoreGuideClientMarks(v);
        if (v === activeVariant) {
          v.style.display = "";
        } else {
          v.style.display = "none";
        }
      });
      if (picked.state === "older" && activeVariant) {
        markGuideReleaseOutside(activeVariant, rel);
      }
      if (picked.state === "none") {
        showGuideLifetimeNote(container, variants, rel);
      } else {
        removeGuideLifetimeNote(container);
      }

      // Remove any legacy fallback box (INV-ZERO-FALLBACK-COVERAGE-02)
      var fallback = container.querySelector(".ai-release-fallback-box");
      if (fallback) fallback.remove();
    });
    updateAnchorStatus(rel);
    if (window.autodocsGuideLevels) window.autodocsGuideLevels.syncOneLiners();

    applyStandardsLinkRewrites(document, rel);
    checkAndApplySupersessions(rel);
    applyReleaseAvailability(rel);

    // Dynamic Footer Release Synchronization (CONCEPT-0045 / Movie 2026-10-05 23-48-42)
    var footer = document.querySelector("footer");
    if (footer) {
      if (!footer.getAttribute("data-orig-html")) {
        footer.setAttribute("data-orig-html", footer.innerHTML);
      }
      var origHtml = footer.getAttribute("data-orig-html");
      if (rel) {
        var updatedHtml = origHtml.replace(/(AUTOSAR[^\w<>]*(?:R?\d{2}-\d{2}|\d+\.\d+))/gi, function (match) {
          return match.replace(/(?:R?\d{2}-\d{2}|\d+\.\d+)/, rel);
        });
        footer.innerHTML = updatedHtml;
      } else {
        footer.innerHTML = origHtml;
      }
    }

    // Dynamic Consulted Source Base Heading Synchronization (Movie 2026-10-05 23-53-26)
    document.querySelectorAll("h2.sect").forEach(function (h2) {
      var txt = h2.textContent || "";
      if (txt.indexOf("Quellenbasis") !== -1 || txt.indexOf("source base") !== -1 || txt.indexOf("base de") !== -1) {
        if (!h2.getAttribute("data-orig-text")) {
          h2.setAttribute("data-orig-text", txt);
        }
        var orig = h2.getAttribute("data-orig-text");
        if (rel) {
          h2.textContent = orig.replace(/(R?\d{2}-\d{2}|\d+\.\d+)/, rel);
        } else {
          h2.textContent = orig;
        }
      }
    });
  }

  var AUTOSAR_STANDARDS_FOLDER = {
    "4.0": "R4.0.3",
    "4.1": "R4.1.3",
    "4.2": "R4.2.2",
    "4.3": "R4.3.1",
    "4.4": "R18-10_R4.4.0_R1.5.0",
  };

  var AUTOSAR_FOUNDATION_STANDARDS_FOLDER = {
    "4.3": "R1.3.0",
    "R17-03": "R17-03_R1.1.0",
    "R17-10": "R17-10_R1.2.0",
    "R18-03": "R18-03_R1.4.0",
    "R18-10": "R18-10_R4.4.0_R1.5.0",
  };

  function getAutosarStandardsReleaseFolder(rel, platformFolder) {
    if (!rel) return "";
    if (platformFolder === "FO" && AUTOSAR_FOUNDATION_STANDARDS_FOLDER[rel]) {
      return AUTOSAR_FOUNDATION_STANDARDS_FOLDER[rel];
    }
    if (AUTOSAR_STANDARDS_FOLDER[rel]) return AUTOSAR_STANDARDS_FOLDER[rel];
    return rel;
  }

  // Abnahmetests (dokumente-1207): TC-Versionen der Achse liegen auf autosar.org unter fileadmin/standards/R1.x.0/TC/.
  // Ein Classic-, Adaptive- oder Foundation-PDF gibt es in keiner TC-Version, ein TC-PDF in keinem anderen Release:
  // solche Paare bleiben beim Original statt auf einen Ordner zu zeigen, den es nicht gibt (früher 404).
  function tcStandardsFolder(rel) {
    var axis = typeof ReleaseAxis !== "undefined" ? ReleaseAxis : null;
    var row = axis && typeof axis.resolve === "function" ? axis.resolve(rel) : null;
    if (!row || !row.labels || !row.labels.TC || row.labels.CP) return "";
    return (row.cache_folders && row.cache_folders[0]) || "";
  }

  // PDF-Link im Release rel: TC-Paare nach tcStandardsFolder, alles andere wie rewriteAutosarStandardsUrl.
  function standardsUrlFor(url, rel) {
    var tcFolder = rel ? tcStandardsFolder(rel) : "";
    var tcUrl = typeof url === "string" && /\/standards\/[^\/]+\/TC\//i.test(url);
    if (!tcFolder && !tcUrl) return rewriteAutosarStandardsUrl(url, rel);
    return tcFolder && tcUrl ? url.replace(/\/standards\/[^\/]+\//, "/standards/" + encodeURIComponent(tcFolder) + "/") : url;
  }

  var AUTOSAR_R26_PDF_RENAMES = {
    CP: ["ASWS_TransformerGeneral", "SWS_TransformerGeneral"],
    AP: ["TR_DemandsConstraintsBaseSW", "SWS_DemandsConstraintsBaseSW"],
    FO: ["TPS_LogAndTraceExtract", "TPS_LogAndTrace"],
  };

  function renameStandardsPdf(platFolder, pdfName, rel) {
    var rename = AUTOSAR_R26_PDF_RENAMES[platFolder];
    var pdfParts = rename && pdfName.match(/^(AUTOSAR_(?:(?:AP|CP|FO)_)?)(.+)(\.pdf)$/i);
    if (!pdfParts || rename.indexOf(pdfParts[2]) === -1) return pdfName;
    return pdfParts[1] + rename[compareAutosarReleases(rel, "R26-11") >= 0 ? 1 : 0] + pdfParts[3];
  }

  function rewriteAutosarStandardsUrl(url, rel) {
    if (!url || typeof url !== "string") return url;
    if (url.indexOf("autosar.org/fileadmin/standards/") === -1) return url;
    if (!rel) return url;

    var platformMatch = url.match(/\/(AP|CP|FO)\//i);
    var folder = getAutosarStandardsReleaseFolder(rel, platformMatch ? platformMatch[1].toUpperCase() : "");
    var m = url.match(/^(https?:\/\/[^\/]*autosar\.org\/fileadmin\/standards\/)[^\/]+\/([A-Z]+)\/([^\/?#]+)(#.*)?$/i);
    if (!m) {
      return url.replace(/\/standards\/[^\/]+\//, "/standards/" + encodeURIComponent(folder) + "/");
    }

    var basePrefix = m[1], platFolder = m[2].toUpperCase();
    var pdfName = m[3];
    var anchor = m[4] || "";

    if (platFolder === "FO") {
      pdfName = pdfName.replace(/^AUTOSAR_FO_/i, "AUTOSAR_");
    }
    var isPreR23 = compareAutosarReleases(rel, "R23-11") < 0;

    if (isPreR23) {
      pdfName = pdfName.replace(/^AUTOSAR_(?:AP|CP|FO)_/i, "AUTOSAR_");
      if (rel === "R19-11" && pdfName === "AUTOSAR_EXP_SWArchitecture.pdf") {
        pdfName = "AUTOSAR_EXP_PlatformDesign.pdf";
      }
      if (pdfName.indexOf("StateManagement") !== -1 || (anchor && anchor.indexOf("SWS_SM_") !== -1)) {
        if (rel === "R19-11" || rel === "R20-11" || rel === "R21-11") {
          platFolder = "FO";
        } else {
          platFolder = "AP";
        }
      }
    } else {
      if (platFolder === "AP" && !pdfName.startsWith("AUTOSAR_AP_") && pdfName.startsWith("AUTOSAR_")) {
        pdfName = pdfName.replace(/^AUTOSAR_/, "AUTOSAR_AP_");
      } else if (platFolder === "CP" && !pdfName.startsWith("AUTOSAR_CP_") && pdfName.startsWith("AUTOSAR_")) {
        pdfName = pdfName.replace(/^AUTOSAR_/, "AUTOSAR_CP_");
      }
      if (pdfName.indexOf("StateManagement") !== -1 || (anchor && anchor.indexOf("SWS_SM_") !== -1)) {
        platFolder = "AP";
      }
    }

    pdfName = renameStandardsPdf(platFolder, pdfName, rel);

    return basePrefix + encodeURIComponent(folder) + "/" + platFolder + "/" + pdfName + anchor;
  }

  function getPathUniverse(path) {
    if (!path) return "";
    if (path.indexOf("/classic/") !== -1) return "classic";
    if (path.indexOf("/foundation/") !== -1) return "foundation";
    if (path.indexOf("/adaptive/") !== -1) return "adaptive";
    var adaptivePfxs = ["/modules/", "/namespaces/", "/classes/", "/services/"];
    for (var i = 0; i < adaptivePfxs.length; i++) {
      if (path.indexOf(adaptivePfxs[i]) !== -1) return "adaptive";
    }
    return "";
  }

  function isSameUniverse(curUniverse, destPath) {
    if (!curUniverse || !destPath) return false;
    if (destPath.indexOf("/" + curUniverse + "/") !== -1) return true;
    if (curUniverse === "adaptive") {
      var pfxs = ["/adaptive/", "/modules/", "/namespaces/", "/classes/", "/services/"];
      for (var i = 0; i < pfxs.length; i++) {
        if (destPath.indexOf(pfxs[i]) !== -1) return true;
      }
    }
    return false;
  }

  // Tooltip der Spezifikationslinks: jedes Release-Token (Ryy-mm) folgt dem
  // gewählten Release. Ableitung immer aus data-orig-title, nie aus dem
  // aktuellen title, damit ein Wechsel nicht kumuliert und der Reset das
  // Original zurückbringt.
  function rewriteStandardsLinkTitle(a, rel) {
    if (!a.getAttribute("data-orig-title")) {
      var cur = a.getAttribute("title");
      if (!cur || !/\bR\d{2}-\d{2}\b/.test(cur)) return;
      a.setAttribute("data-orig-title", cur);
    }
    var orig = a.getAttribute("data-orig-title");
    a.setAttribute("title", rel ? orig.replace(/\bR\d{2}-\d{2}\b/g, rel) : orig);
  }

  // Wortgrenzen-Kürzung mit „…“ für clientseitige Textauszüge und Tooltips (nie mitten im Wort kappen).
  function truncateAtWord(text, limit) {
    var s = String(text || "").replace(/\s+/g, " ").trim();
    if (!s || !limit || s.length <= limit) return s;
    var cut = s.slice(0, Math.max(1, limit - 1));
    var sp = cut.lastIndexOf(" ");
    if (sp > Math.floor(limit / 2)) cut = cut.slice(0, sp);
    return cut.replace(/[\s,;:\-\u2013]+$/, "") + "\u2026";
  }

  function rewriteStandardsAnchorText(a, rel) {
    var text = a.textContent || "";
    if (text.indexOf("autosar.org/fileadmin/standards/") !== -1) {
      if (!a.getAttribute("data-orig-text")) a.setAttribute("data-orig-text", text);
      var origText = a.getAttribute("data-orig-text");
      a.textContent = rel ? standardsUrlFor(origText, rel) : origText;
      return;
    }
    if (a.getAttribute("data-orig-label") === null && !/\((?:R\d\d-\d\d|\d+\.\d+)\)/.test(text)) return;
    if (a.getAttribute("data-orig-label") === null) a.setAttribute("data-orig-label", text);
    var origLabel = a.getAttribute("data-orig-label");
    a.textContent = rel ? origLabel.replace(/\((?:R\d\d-\d\d|\d+\.\d+)\)/, "(" + rel + ")") : origLabel;
  }

  function rewriteStandardsAnchor(a, rel) {
    if (a.getAttribute("data-release") !== null) return;
    if (!a.getAttribute("data-orig-href")) a.setAttribute("data-orig-href", a.getAttribute("href"));
    var origHref = a.getAttribute("data-orig-href");
    a.setAttribute("href", rel ? standardsUrlFor(origHref, rel) : origHref);
    rewriteStandardsLinkTitle(a, rel);
    rewriteStandardsAnchorText(a, rel);
  }

  // -- APPLY_STANDARDS_LINK_REWRITES_BEGIN --
  function applyStandardsLinkRewrites(rootNode, rel) {
    var scope = rootNode || document;

    // 1. Update all standards documentation links across the page to point to the active release
    scope.querySelectorAll('a[href*="autosar.org/fileadmin/standards/"]').forEach(function (a) {
      rewriteStandardsAnchor(a, rel);
    });

    // 2. Update spec-source-link and review-request-panel bound links (Leakage-from-Future constraint)
    scope.querySelectorAll('a.spec-source-link, [data-review-request-root] dd a').forEach(function (a) {
      if (a.getAttribute("data-release") !== null) return;
      var text = a.textContent || "";
      if (text.indexOf("autosar.org/fileadmin/standards/") !== -1 || a.getAttribute("data-orig-text")) {
        if (!a.getAttribute("data-orig-text")) {
          a.setAttribute("data-orig-text", text);
        }
        var origText = a.getAttribute("data-orig-text");
        a.textContent = rel ? standardsUrlFor(origText, rel) : origText;
      }
      var href = a.getAttribute("href") || "";
      if (href.indexOf("autosar.org/fileadmin/standards/") !== -1) {
        if (!a.getAttribute("data-orig-href")) {
          a.setAttribute("data-orig-href", href);
        }
        var origHref = a.getAttribute("data-orig-href");
        a.setAttribute("href", rel ? standardsUrlFor(origHref, rel) : origHref);
      }
    });

    // 3. Update review-request JSON data payload if present in scope
    scope.querySelectorAll('[data-review-request-root] script.review-request-data').forEach(function (script) {
      try {
        if (!script.getAttribute("data-orig-json")) {
          script.setAttribute("data-orig-json", script.textContent);
        }
        var origJson = script.getAttribute("data-orig-json");
        var pData = JSON.parse(origJson);
        if (pData && pData.source_url) {
          pData.source_url = rel ? standardsUrlFor(pData.source_url, rel) : pData.source_url;
          script.textContent = JSON.stringify(pData);
        }
      } catch (e) {}
    });

    // Update all spec-record trampoline links to encode the active release (Zero-PDF-URL & Dynamic Routing):
    // Links mit data-rec-release nennen ihr Release selbst (Verweise der Dokumentseiten, Kopf der Wortlaut-Vorschau).
    scope.querySelectorAll('a.spec-record-ref:not([data-rec-release]), a[href*="spec/record.html"]:not([data-rec-release])').forEach(function (a) {
      var href = a.getAttribute("href");
      if (!href) return;
      var hashIdx = href.indexOf("#");
      var hashPart = hashIdx >= 0 ? href.slice(hashIdx) : "";
      var basePart = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
      
      if (rel) {
        if (basePart.indexOf("release=") !== -1) {
          basePart = basePart.replace(/([?&])release=[^&]*/, "$1release=" + encodeURIComponent(rel));
        } else {
          basePart += (basePart.indexOf("?") !== -1 ? "&" : "?") + "release=" + encodeURIComponent(rel);
        }
      } else {
        basePart = basePart.replace(/([?&])release=[^&#]*/, "").replace(/\?&/, "?").replace(/[?&]$/, "");
      }
      a.setAttribute("href", basePart + hashPart);
    });

    // Update all internal documentation links within the current universe to preserve active release:
    var curUniverse = getPathUniverse(location.pathname);
    var path = location.pathname || "";

    if (curUniverse) {
      scope.querySelectorAll("a").forEach(function (a) {
        if (a.closest("details.universe-dropdown, details.release-dropdown, .langs, .classic-filter-bar, .classic-heading-anchor")) return;
        var origHref = a.getAttribute("data-orig-href") || a.getAttribute("href");
        if (!origHref || /^(?:[a-z]+:|\/\/|mailto:|javascript:)/i.test(origHref)) return;
        if (a.classList.contains("spec-record-ref") || origHref.indexOf("spec/record.html") !== -1) return;

        var destUrl;
        try {
          destUrl = new URL(origHref, location.href);
        } catch (e) {
          return;
        }
        if (destUrl.origin !== location.origin) return;
        if (destUrl.pathname.indexOf("/" + curUniverse + "/") === -1 && !isSameUniverse(curUniverse, destUrl.pathname)) return;

        if (!a.getAttribute("data-orig-href")) {
          a.setAttribute("data-orig-href", origHref);
        }

        if (!rel) {
          a.setAttribute("href", origHref);
          return;
        }

        var hashIdx = origHref.indexOf("#");
        var basePart = hashIdx >= 0 ? origHref.slice(0, hashIdx) : origHref;
        var oldHash = hashIdx >= 0 ? origHref.slice(hashIdx + 1) : "";
        var cleanHash = oldHash.split("&").filter(function (part) {
          return part.indexOf("release=") !== 0;
        }).join("&");

        var targetHash = "release=" + encodeURIComponent(rel) + (cleanHash ? "&" + cleanHash : "");
        a.setAttribute("href", basePart + "#" + targetHash);
      });
    }

  var FOLD_I18N = {
    de: {
      valid_for: "Gültig für {rel}",
      unchanged_title: "🛡️ Unverändert seit {rel}",
      unchanged_desc: "Normativer Spezifikationstext und Inbound-Architekturklauseln sind ab {rel} unverändert gültig.",
      ref_proj_title: "ℹ️ Referenzstand {rel}",
      ref_proj_desc: "Dieser Leitfaden beruht auf dem Referenzstand AUTOSAR {rel} (Projektion auf {target}).",
      anchor_badge: "Kausaler Anker: {rel}",
      anchor_title: "Gültig ab {rel}",
      anchor_desc: "Neu synthetisiert für diesen Spezifikationsstand.",
      tag_unchanged: "Unverändert seit {rel}",
      tag_stand: "Stand {rel}"
    },
    en: {
      valid_for: "Valid for {rel}",
      unchanged_title: "🛡️ Unchanged since {rel}",
      unchanged_desc: "Normative specification text and inbound architecture clauses remain unchanged from {rel}.",
      ref_proj_title: "ℹ️ Reference release {rel}",
      ref_proj_desc: "This technical guide is based on reference release AUTOSAR {rel} (projected to {target}).",
      anchor_badge: "Causal Anchor: {rel}",
      anchor_title: "Valid from {rel}",
      anchor_desc: "Synthesized for this specification release.",
      tag_unchanged: "Unchanged since {rel}",
      tag_stand: "Release {rel}"
    },
    es: {
      valid_for: "Válido para {rel}",
      unchanged_title: "🛡️ Sin cambios desde {rel}",
      unchanged_desc: "El texto normativo de la especificación y las cláusulas arquitectónicas permanecen sin cambios desde {rel}.",
      ref_proj_title: "ℹ️ Versión de referencia {rel}",
      ref_proj_desc: "Esta guía técnica se basa en la versión de referencia AUTOSAR {rel} (proyección a {target}).",
      anchor_badge: "Ancla causal: {rel}",
      anchor_title: "Válido desde {rel}",
      anchor_desc: "Sintetizado para esta versión de especificación.",
      tag_unchanged: "Sin cambios desde {rel}",
      tag_stand: "Versión {rel}"
    },
    pt: {
      valid_for: "Válido para {rel}",
      unchanged_title: "🛡️ Inalterado desde {rel}",
      unchanged_desc: "O texto normativo da especificação e as cláusulas arquiteturais permanecem inalterados desde {rel}.",
      ref_proj_title: "ℹ️ Versão de referência {rel}",
      ref_proj_desc: "Este guia técnico baseia-se na versão de referência AUTOSAR {rel} (projeção para {target}).",
      anchor_badge: "Âncora causal: {rel}",
      anchor_title: "Válido a partir de {rel}",
      anchor_desc: "Sintetizado para esta versão de especificação.",
      tag_unchanged: "Inalterado desde {rel}",
      tag_stand: "Versão {rel}"
    }
  };

  // Katalog der Seite (T) vor den eingebauten Tabellen: so erhalten auch fr, ru, ar, hi, ko, zh, nl ihre Texte
  function foldTexts(lang) {
    var base = FOLD_I18N[lang] || FOLD_I18N.en, out = {};
    Object.keys(FOLD_I18N.de).forEach(function (key) {
      var de = FOLD_I18N.de[key], t = T(de);
      out[key] = lang !== "de" && t !== de ? t : base[key];
    });
    return out;
  }

  function getFoldLang() {
    var lang = (document.documentElement && document.documentElement.lang) || "";
    if (FOLD_I18N[lang]) return lang;
    var m = (window.location.pathname || "").match(/\/(de|en|es|pt|fr|ru|ar|hi|ko|zh|nl)\//);
    if (m && FOLD_I18N[m[1]]) return m[1];
    return "en";
  }

  // Guide-Varianten: Server-Banner und p.ai-note bleiben; Veraltet-Text setzt markGuideReleaseOutside.
  scope.querySelectorAll(".ai-provenance-banner").forEach(function (banner) {
    if (banner.closest(".ai-guide-release-variant")) return;
    var anchorRel = banner.getAttribute("data-anchor-release");
    if (!anchorRel) return;
    banner.setAttribute("data-viewed-release", rel);
    
    var cmp = compareAutosarReleases(anchorRel, rel);
    // „Unverändert seit …“ nur, wenn der Spezifikationsinhalt der Seite im gewählten Release nachweislich
    // gleich ist (annotate_guide_banners, page_release_equivalence.json); sonst Referenzstand mit Projektion.
    if (cmp < 0 && anchorWords(banner, "data-page-same").indexOf(rel) < 0) cmp = 1;
    var statusEl = banner.querySelector(".ai-provenance-status");
    var fLang = getFoldLang();
    var ft = foldTexts(fLang);
    if (statusEl) {
      if (cmp < 0) {
        // anchor is older than viewed release: valid since anchorRel
        banner.classList.add("intentional-reuse");
        statusEl.innerHTML = 
          '<span class="ai-provenance-badge">' + ft.valid_for.replace("{rel}", rel) + '</span> ' +
          '<span class="ai-provenance-title">' + ft.unchanged_title.replace("{rel}", anchorRel) + '</span> ' +
          '<span class="ai-provenance-desc">' + ft.unchanged_desc.replace("{rel}", anchorRel) + '</span>';
      } else if (cmp > 0) {
        // anchor is newer than viewed release: reference release anchorRel
        banner.classList.add("intentional-reuse");
        statusEl.innerHTML = 
          '<span class="ai-provenance-badge">' + ft.valid_for.replace("{rel}", rel) + '</span> ' +
          '<span class="ai-provenance-title">' + ft.ref_proj_title.replace("{rel}", anchorRel) + '</span> ' +
          '<span class="ai-provenance-desc">' + ft.ref_proj_desc.replace("{rel}", anchorRel).replace("{target}", rel) + '</span>';
      } else {
        banner.classList.remove("intentional-reuse");
        statusEl.innerHTML = 
          '<span class="ai-provenance-badge">' + ft.anchor_badge.replace("{rel}", anchorRel) + '</span> ' +
          '<span class="ai-provenance-title">' + ft.anchor_title.replace("{rel}", anchorRel) + '</span> ' +
          '<span class="ai-provenance-desc">' + ft.anchor_desc + '</span>';
      }
    }
  });

  // Inline-Tags: nur Stand des Ankers, keine Gültigkeit für ein anderes Release (E9).
  var fLangTag = getFoldLang();
  var ftTag = foldTexts(fLangTag);
  scope.querySelectorAll(".ai-provenance-tag").forEach(function (tag) {
    var anchorRel = tag.getAttribute("data-anchor-release");
    if (!anchorRel) return;
    tag.textContent = ftTag.tag_stand.replace("{rel}", anchorRel);
    tag.style.display = "";
  });
}
  // -- APPLY_STANDARDS_LINK_REWRITES_END --

  var _supersessionsCache = null;
  var _supersessionsLoading = false;
  var _fragmentCache = {};

  function getRootBasePrefix() {
    var script = document.querySelector('script[src*="fold.js"]');
    if (script && script.src) {
      var s = script.src.replace(/fold\.js(?:\?.*)?$/, "");
      if (s) return s;
    }
    var path = (typeof window !== "undefined" && window.location && window.location.pathname) || "";
    var autoMatch = path.match(/^(\/[^\/]+\/autodocs\/|\/autodocs\/)/);
    if (autoMatch) return autoMatch[1];
    return "/";
  }

  function getActiveDropdownRelease() {
    var cur = document.querySelector("details.release-dropdown .releases a.cur");
    return cur ? releaseFromLink(cur) : parseReleaseFromHash(location.hash);
  }

  function checkAndApplySupersessions(rel) {
    if (!rel) return;
    var aiNodes = document.querySelectorAll(".ai[data-trace-dossier]");
    if (aiNodes.length === 0) return;

    function applyLoadedFixtures(data) {
      if (!data || !data.supersessions) return;
      var map = data.supersessions;

      aiNodes.forEach(function (el) {
        var currentDossier = el.getAttribute("data-trace-dossier");
        if (!currentDossier) return;

        if (typeof el._originalHTML === "undefined") {
          el._originalHTML = el.innerHTML;
          el._originalDossier = currentDossier;
        }

        var lookupKey = el._originalDossier || currentDossier;
        var fixtures = map[lookupKey];
        var matched = null;

        if (fixtures && Array.isArray(fixtures)) {
          for (var i = 0; i < fixtures.length; i++) {
            var f = fixtures[i];
            if (f.applicable_releases && f.applicable_releases.indexOf(rel) !== -1) {
              matched = f;
              break;
            }
          }
        }

        if (matched) {
          if (matched.replacement_html) {
            applyHotfix(el, matched, matched.replacement_html, rel);
          } else if (matched.replacement_fragment) {
            var fragKey = matched.replacement_fragment;
            if (_fragmentCache[fragKey]) {
              applyHotfix(el, matched, _fragmentCache[fragKey], rel);
            } else {
              var pfx = getRootBasePrefix();
              // Öffentlicher Pfad zuerst (die Website enthält kein _src/), lokal Rückfall auf _src/.
              var fragUrl = pfx + fragKey;
              fetch(fragUrl)
                .then(function (r) {
                  if (!r.ok) return fetch(pfx + "_src/" + fragKey);
                  return r;
                })
                .then(function (r) {
                  if (!r.ok) throw new Error("HTTP " + r.status);
                  return r.text();
                })
                .then(function (html) {
                  _fragmentCache[fragKey] = html;
                  var activeRel = getActiveDropdownRelease();
                  if (activeRel === rel || !activeRel) {
                    applyHotfix(el, matched, html, rel);
                  }
                })
                .catch(function (e) {
                  console.warn("Konnte Supersession-Fragment nicht laden:", fragUrl, e);
                });
            }
          }
        } else {
          if (el._isSuperseded) {
            el.innerHTML = el._originalHTML;
            el._isSuperseded = false;
            el.classList.remove("is-superseded");
            var b = el.querySelector(".ai-superseded-banner");
            if (b) b.remove();
            applyStandardsLinkRewrites(el, rel);
          }
        }
      });
    }

    function applyHotfix(el, fixture, htmlContent, currentRel) {
      el._isSuperseded = true;
      el.classList.add("is-superseded");

      var banner = '<div class="ai-superseded-banner">' +
        '<span>ℹ️ <strong>' + esc(T("Kurations-Korrektur aktiv:")) + '</strong> ' + esc(fixture.rationale || T("Supersession angewendet.")) + '</span>' +
        (fixture.curator ? '<span class="ai-superseded-meta">' + esc(T("Kuratiert von @{curator}", { curator: fixture.curator })) + '</span>' : '') +
        '</div>';

      el.innerHTML = banner + htmlContent;
      applyStandardsLinkRewrites(el, currentRel);
    }

    if (_supersessionsCache) {
      applyLoadedFixtures(_supersessionsCache);
    } else if (!_supersessionsLoading) {
      _supersessionsLoading = true;
      var pfx = getRootBasePrefix();
      var url = pfx + "fixtures/supersessions.json";
      fetch(url)
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function (json) {
          _supersessionsCache = json;
          _supersessionsLoading = false;
          applyLoadedFixtures(json);
        })
        .catch(function (err) {
          _supersessionsLoading = false;
        });
    }
  }

  function applyReleaseHashFromLocation() {
    var rel = parseReleaseFromHash(location.hash);
    if (!rel && location.search) {
      var m = /[?&]release=([^&#]+)/.exec(location.search);
      if (m) rel = decodeURIComponent(m[1]);
    }
    if (!rel) {
      resetReleaseContext();
      return;
    }
    applyReleaseContext(rel);
  }

  // Nachgereichte Leitfäden (static/late-content.js) sind neue Release-Varianten: das gewählte Release neu anwenden
  // und eine ausstehende Leseposition (#at= / Anker) nachziehen, falls der Inhalt darüber wächst.
  window.addEventListener("autodocs:late-filled", function () {
    var lateRel = parseReleaseFromHash(location.hash);
    if (!lateRel && location.search) {
      var m = /[?&]release=([^&#]+)/.exec(location.search);
      if (m) lateRel = decodeURIComponent(m[1]);
    }
    if (lateRel) applyReleaseContext(lateRel);
    if (!anchorUserMoved && location.hash) {
      if (!getAnchorTargetFromHash(location.hash)) zurLeseposition();
      else alignReadingTarget(true);
    }
  });

  function resetReleaseContext() {
    closeReleaseAutoOpened();
    document.querySelectorAll("details.release-dropdown").forEach(function (dropdown) {
      dropdown.querySelectorAll(".releases a").forEach(function (a) {
        a.classList.remove("cur");
      });
      setReleaseSummaryLabel(dropdown, "Release");
    });
    document.querySelectorAll(".is-release-changed").forEach(function (el) {
      el.classList.remove("is-release-changed");
    });
    document.querySelectorAll(".ai-release-delta-box").forEach(function (delta) {
      delta.style.display = "none";
    });
    applyStandardsLinkRewrites(document, "");
    updateAnchorStatus("");
    applyReleaseAvailability(defaultBreadcrumbRelease());
  }

  // Geöffnetes Release-Menü im Fenster halten: Ragt es rechts hinaus (schmale Bildschirme),
  // wird es nach links verschoben, höchstens bis an den linken Rand.
  function fitReleaseMenu(details) {
    var box = details && details.querySelector(".releases");
    if (!box) return;
    box.style.left = "";
    var rect = box.getBoundingClientRect();
    if (!rect.width) return;
    var vw = document.documentElement.clientWidth || window.innerWidth || 0;
    var over = rect.right - (vw - 8);
    if (over > 0) box.style.left = -Math.min(over, Math.max(0, rect.left - 8)) + "px";
  }

  function bindCrumbsHover() {
    document.querySelectorAll("details.universe-dropdown, details.release-dropdown").forEach(function (details) {
      if (details.getAttribute("data-hover-bound")) return;
      details.setAttribute("data-hover-bound", "1");
      var leaveTimer = null;
      var hoverOpened = false;
      var isRelease = details.classList.contains("release-dropdown");
      if (isRelease) {
        details.addEventListener("toggle", function () { if (details.open) fitReleaseMenu(details); });
      }
      var summary = details.querySelector(":scope > summary");
      if (summary) {
        summary.addEventListener("click", function (e) {
          if (hoverOpened && details.open) e.preventDefault();
          hoverOpened = false;
        });
      }
      details.addEventListener("mouseenter", function () {
        if (leaveTimer) {
          clearTimeout(leaveTimer);
          leaveTimer = null;
        }
        if (!details.open) hoverOpened = true;
        details.open = true;
        details.classList.add("is-hover-open");
        if (isRelease) fitReleaseMenu(details);
      });
      details.addEventListener("mouseleave", function () {
        if (leaveTimer) clearTimeout(leaveTimer);
        leaveTimer = setTimeout(function () {
          details.open = false;
          details.classList.remove("is-hover-open");
          hoverOpened = false;
          leaveTimer = null;
        }, RELEASE_HOVER_MS);
      });
    });
  }

  function bindReleaseNavigation() {
    bindReleaseLinks();
    bindReleaseRewrite();
  }
  function bindReleaseLinks() {
    document.querySelectorAll("details.release-dropdown .releases a").forEach(function (a) {
      if (a.getAttribute("data-release-bound")) return;
      a.setAttribute("data-release-bound", "1");
      a.addEventListener("click", function (e) {
        var rel = releaseFromLink(a);
        if (!rel) return;
        e.preventDefault();
        // Ziel und übriger Zustand im Anker bleiben (Auswahl der Übersicht, KI-Panel); nur release= wechselt
        var h = (location.hash || "").replace(/^#/, "");
        try { h = decodeURIComponent(h); } catch (err) { /* unkodiert */ }
        var keep = h.split("&").filter(function (part) { return part && part.indexOf("release=") !== 0 && part.indexOf("at=") !== 0; });
        var target = keep.filter(function (part) { return part.indexOf("=") < 0; }).slice(0, 1);
        var rest = keep.filter(function (part) { return part.indexOf("=") >= 0; });
        var next = target.concat(["release=" + rel], rest).join("&");
        if ((location.hash || "") === "#" + next) {
          applyReleaseContext(rel);
          return;
        }
        location.hash = next;
      });
    });
  }
  function bindReleaseRewrite() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest("a");
      if (!a) return;
      if (a.closest("details.universe-dropdown, details.release-dropdown, .langs")) return;
      if (a.getAttribute("target") === "_blank") return;
      var origHref = a.getAttribute("data-orig-href") || a.getAttribute("href");
      if (!origHref || /^(?:[a-z]+:|\/\/|mailto:|javascript:)/i.test(origHref)) return;
      if (a.classList.contains("spec-record-ref") || origHref.indexOf("spec/record.html") !== -1) return;

      var curUniverse = getPathUniverse(location.pathname);
      var path = location.pathname || "";
      if (!curUniverse) return;

      var activeRel = getActiveDropdownRelease();
      if (!activeRel) return;

      var destUrl;
      try {
        destUrl = new URL(a.href, location.href);
      } catch (err) {
        return;
      }
      if (destUrl.origin !== location.origin) return;
      if (destUrl.pathname.indexOf("/" + curUniverse + "/") === -1 && !isSameUniverse(curUniverse, destUrl.pathname)) return;

      if (parseReleaseFromHash(destUrl.hash) || /[?&]release=/.test(destUrl.search)) {
        return;
      }

      var cleanHash = (destUrl.hash || "").replace(/^#/, "").split("&").filter(function (part) {
        return part.indexOf("release=") !== 0;
      }).join("&");
      var targetHash = "release=" + encodeURIComponent(activeRel) + (cleanHash ? "&" + cleanHash : "");
      a.href = destUrl.pathname + destUrl.search + "#" + targetHash;
    });

    applyReleaseHashFromLocation();
  }

  window.addEventListener("hashchange", applyReleaseHashFromLocation);

  window.addEventListener("beforeprint", function () {
    document.querySelectorAll("details.fold:not([open])").forEach(function (d) {
      d.setAttribute("data-druck-zu", "");
      d.open = true;
    });
  });
  window.addEventListener("afterprint", function () {
    document.querySelectorAll("details.fold[data-druck-zu]").forEach(function (d) {
      d.removeAttribute("data-druck-zu");
      d.open = false;
    });
  });

  var TOGGLE_NAMES = {
    de: ["Dunkles Design"], en: ["Dark mode"], es: ["Modo oscuro"], pt: ["Modo escuro"], fr: ["Mode sombre"],
    ru: ["Тёмная тема"], ar: ["الوضع الداكن"], hi: ["डार्क मोड"], ko: ["다크 모드"], zh: ["深色模式"], nl: ["Donkere modus"],
    id: ["Mode gelap"], bn: ["ডার্ক মোড"], ja: ["ダークモード"], he: ["מצב כהה"]
  };
  // Dichteschalter: kurzer Tooltip (aktuelle Ansicht zuerst, dann Ziel des Klicks) und aria-label in ganzen
  // Worten. Die Vorlage setzt beide Zustände in der Seitensprache (data-density-tip-*, data-density-label-*,
  // UI-Katalog ui.json); ohne sie der Katalog über T().
  function densityTip(btn, dens) {
    var compact = dens === "compact";
    return btn.getAttribute(compact ? "data-density-tip-compact" : "data-density-tip-comfortable")
      || (compact ? T("Kompakt – Klick: Komfort") : T("Komfort – Klick: Kompakt"));
  }
  function densityLabel(btn, dens) {
    var compact = dens === "compact";
    return btn.getAttribute(compact ? "data-density-label-compact" : "data-density-label-comfortable")
      || (compact ? T("Ansicht: kompakt – klicken für komfortabel") : T("Ansicht: komfortabel – klicken für kompakt"));
  }
  function syncShellControls() {
    var root = document.documentElement;
    var themeBtn = document.querySelector("[data-theme-toggle]");
    var densBtn = document.querySelector("[data-density-toggle]");
    var prefsLabel = document.querySelector("[data-prefs-label]");
    var theme = root.getAttribute("data-theme") || "light";
    var dens = root.getAttribute("data-density") || "comfortable";
    // Symbolknöpfe in der Breadcrumb-Zeile behalten ihr Symbol; Name in Tooltip und aria-label.
    var lang = (root.getAttribute("lang") || "en").split("-")[0];
    var names = TOGGLE_NAMES[lang] || TOGGLE_NAMES.en;
    if (themeBtn) {
      themeBtn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      if (themeBtn.hasAttribute("data-icon-toggle")) { themeBtn.title = names[0]; themeBtn.setAttribute("aria-label", names[0]); }
      else themeBtn.textContent = theme === "dark" ? "Dark" : "Light";
    }
    if (densBtn) {
      densBtn.setAttribute("aria-pressed", dens === "compact" ? "true" : "false");
      if (densBtn.hasAttribute("data-icon-toggle")) {
        // Symbol wechselt per CSS mit html[data-density]; Name, Zustand und Wirkung in Tooltip und aria-label
        densBtn.title = densityTip(densBtn, dens);
        densBtn.setAttribute("aria-label", densityLabel(densBtn, dens));
      }
      else densBtn.textContent = dens === "compact" ? "Compact" : "Comfortable";
    }
    if (prefsLabel) {
      prefsLabel.textContent = (theme === "dark" ? "Dark" : "Light") + " · " + (dens === "compact" ? "Compact" : "Comfort");
    }
  }

  var shellDelegatesBound = false;
  var DROPDOWN_OPEN_SEL = "details.universe-dropdown[open], details.release-dropdown[open], details.shell-dropdown[open], details.shell-prefs[open]";
  function closeOpenDropdowns(keepTarget) {
    document.querySelectorAll(DROPDOWN_OPEN_SEL).forEach(function (d) {
      if (keepTarget && d.contains(keepTarget)) return;
      d.removeAttribute("open");
      d.classList.remove("is-hover-open");
    });
  }
  function toggleShellPref(attr, storageKey, activeVal, inactiveVal) {
    var root = document.documentElement;
    var next = root.getAttribute(attr) === activeVal ? inactiveVal : activeVal;
    root.setAttribute(attr, next);
    try { localStorage.setItem(storageKey, next); } catch (err) {}
    syncShellControls();
  }
  function onShellControlClick(e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    if (t.closest("[data-theme-toggle]")) return toggleShellPref("data-theme", "autodocs-theme", "dark", "light");
    if (t.closest("[data-density-toggle]")) return toggleShellPref("data-density", "autodocs-density", "compact", "comfortable");
    if (t.closest("[data-search-open]")) {
      var si = document.querySelector("[data-search-input]");
      if (si) si.focus();
    }
  }
  function bindShellDelegates() {
    if (shellDelegatesBound) return;
    shellDelegatesBound = true;
    // Design, Dichte und Suchknopf über Delegation am Dokument: Der Seamless Router ersetzt
    // den Inhalt der Breadcrumb-Zeile (innerHTML), direkt gebundene Knöpfe wären danach tot.
    document.addEventListener("click", onShellControlClick);
    document.addEventListener("click", function (e) { closeOpenDropdowns(e.target); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeOpenDropdowns(null); });
  }

  function bindShellControls() {
    bindCrumbsHover();
    bindReleaseNavigation();
    bindShellDelegates();
    var searchInput = document.querySelector("[data-search-input]");
    bindSiteSearch(searchInput);

    try {
      var savedFolds = JSON.parse(sessionStorage.getItem("autodocs-open-folds") || "[]");
      if (Array.isArray(savedFolds) && savedFolds.length > 0) {
        savedFolds.forEach(function (id) {
          var el = document.getElementById(id);
          if (el && el.tagName === "DETAILS") {
            el.open = true;
          }
        });
      }
      document.querySelectorAll("details.fold[id]").forEach(function (d) {
        if (d.getAttribute("data-fold-bound")) return;
        d.setAttribute("data-fold-bound", "1");
        d.addEventListener("toggle", function () {
          try {
            var currentOpen = Array.from(document.querySelectorAll("details.fold[id][open]")).map(function (el) { return el.id; });
            sessionStorage.setItem("autodocs-open-folds", JSON.stringify(currentOpen));
          } catch (err) {}
        });
      });
    } catch (e) {}

    syncShellControls();
    bindDossierControls();
    bindSnippetCurationControls();
    bindGuideTabs();
    bindGuideLevels();
    bindGuideVariants();
    bindGuideHistoryUi();
  }

  // Volltextsuche der Kopfzeile: static/site-search.js (Index search/, _src/tools/export_search.py) wird
  // erst beim ersten Fokus, bei einer Eingabe oder bei ?q=… in der Adresse geladen.
  function bindSiteSearch(input) {
    if (!input || input._siteSearchBound) return;
    input._siteSearchBound = true;
    function start() {
      if (bindSiteSearch.started) return;
      bindSiteSearch.started = true;
      var s = document.createElement("script");
      s.src = getRootBasePrefix() + "static/site-search.js";
      document.head.appendChild(s);
    }
    ["focus", "input", "pointerdown"].forEach(function (type) { input.addEventListener(type, start); });
    var form = input.closest("form");
    if (form) form.addEventListener("submit", function (e) { e.preventDefault(); start(); });
    if (/[?&]q=/.test(location.search)) start();
  }

  // ---- Ausführlichkeitsstufen der User Guides (guide-levels, Fragmentschema ai-levels@1)
  // Ein Guide mit data-ai-levels trägt Einzeiler (1), Kurzfassung (2), Überblick (3) und ausführliche
  // Fassung (4). Sichtbar ist die Stufe in data-ai-level-cur (CSS). Die Stufen-Badges sind ein Knopf
  // (.ai-level-nav[data-ai-level-cycle]): Klick, Enter oder Leertaste schalten eine Stufe weiter, nach der
  // höchsten gezeigten wieder zur niedrigsten; ein Klick auf ein anderes Badge springt direkt dorthin.
  // „mehr ›“ am Ende einer Stufe zeigt die nächste. Bei nur einer gezeigten Stufe gibt es keinen Knopf.
  // Die Wahl gilt je Guide-Art (data-ai-level-kind: element, module, cluster …)
  // und liegt im Browser-Speicher; neue Seiten öffnen die Guides dieser Art in der gemerkten Stufe.
  // Der Einzeiler des sichtbaren Guides steht im Kopf des Folds (.ai-oneliner), auch eingeklappt.
  // Kompaktansicht: „mehr ›“ am Ende einer Stufe als schlichter Textlink im letzten Absatz (bzw. letzten
  // Listenpunkt) des Texts statt in einer eigenen Zeile; die Komfortansicht behält den Knopf darunter.
  // Ein Dichtewechsel lädt die Seite neu (ns-index.js), die Verschiebung gilt also nur für diese Dichte.
  function inlineMoreLinks(scope) {
    if (document.documentElement.getAttribute("data-density") !== "compact") return;
    (scope || document).querySelectorAll(".ai-level-more-inline").forEach(function (p) {
      var btn = p.querySelector(".ai-level-more");
      var prev = p.previousElementSibling;
      if (prev && (prev.tagName === "UL" || prev.tagName === "OL")) prev = prev.lastElementChild;
      if (!btn || !prev || (prev.tagName !== "P" && prev.tagName !== "LI") || prev.classList.contains("ai-note")) return;
      // Letztes Wort (bzw. letzter Verweis) und Link bilden eine untrennbare Einheit: bricht die Zeile um,
      // wandern beide gemeinsam, der Link steht nie allein in einer eigenen Zeile
      var tail = document.createElement("span");
      tail.className = "ai-more-tail";
      var last = prev.lastChild;
      while (last && last.nodeType === 3 && !last.nodeValue.trim()) { var w = last; last = last.previousSibling; w.remove(); }
      if (last && last.nodeType === 3) {
        var m = /\S+\s*$/.exec(last.nodeValue);
        tail.appendChild(m && m.index > 0 ? last.splitText(m.index) : last);
      } else if (last && last.nodeType === 1 && last.tagName !== "UL" && last.tagName !== "OL") {
        tail.appendChild(last);
      }
      tail.appendChild(document.createTextNode(tail.firstChild ? " " : ""));
      tail.appendChild(btn);
      prev.appendChild(tail);
      p.remove();
    });
  }
  var GUIDE_LEVEL_KEY = "autodocs-guide-level:";
  var GUIDE_LEVEL_MIN = 2, GUIDE_LEVEL_MAX = 4, GUIDE_LEVEL_START = 2;
  function guideLevelStored(kind) {
    try {
      var v = parseInt(localStorage.getItem(GUIDE_LEVEL_KEY + kind) || "", 10);
      return v >= GUIDE_LEVEL_MIN && v <= GUIDE_LEVEL_MAX ? v : 0;
    } catch (e) { return 0; }
  }
  // Gezeigte Stufen der Guide-Art (data-ai-levels-shown, Anzeigeprofil in lib_docmodel.AI_LEVEL_PROFILES)
  function guideLevels(ai) {
    var l = (ai.getAttribute("data-ai-levels-shown") || "2 3 4").split(/\s+/).map(function (x) { return parseInt(x, 10); })
      .filter(function (x) { return x >= GUIDE_LEVEL_MIN && x <= GUIDE_LEVEL_MAX; });
    return l.length ? l : [GUIDE_LEVEL_MAX];
  }
  function setGuideLevel(ai, n, remember) {
    if (!ai) return;
    var levels = guideLevels(ai);
    n = n | 0;
    if (levels.indexOf(n) < 0) {
      // nicht gezeigte Stufe: nächsthöhere gezeigte (Anker landen so in der ausführlichen Fassung)
      n = levels.filter(function (x) { return x >= n; })[0] || levels[levels.length - 1];
    }
    ai.setAttribute("data-ai-level-cur", String(n));
    // Badges und Beschriftung der Gruppe (aktuelle und nächste Stufe, serverseitig in der Seitensprache)
    ai.querySelectorAll(".ai-level-nav").forEach(function (nav) {
      if (nav.closest(".ai[data-ai-levels]") !== ai) return;
      nav.querySelectorAll("[data-ai-level-go]").forEach(function (b) {
        var on = parseInt(b.getAttribute("data-ai-level-go"), 10) === n;
        b.classList.toggle("is-current", on);
        var lbl = on && b.getAttribute("data-ai-level-label");
        if (lbl) { nav.title = lbl; nav.setAttribute("aria-label", lbl); }
      });
    });
    if (remember) {
      try { localStorage.setItem(GUIDE_LEVEL_KEY + (ai.getAttribute("data-ai-level-kind") || "guide"), String(n)); } catch (e) {}
    }
    var variants = ai.closest && ai.closest(".ai-variants");
    if (variants) scheduleGuideVariantAlignment(variants);
  }
  function syncOneLiners(scope) {
    (scope || document).querySelectorAll("details > summary .ai-oneliner").forEach(function (span) {
      var d = span.closest("details");
      if (!d) return;
      var cands = Array.prototype.filter.call(d.querySelectorAll(".ai[data-ai-oneliner]"), function (ai) {
        var v = ai.closest(".ai-guide-release-variant"), f = ai.closest(".ai-variant");
        return (!v || v.style.display !== "none") && (!f || !f.hidden);
      });
      var ai = cands[0];
      if (!ai) return;
      var t = ai.getAttribute("data-ai-oneliner") || "";
      if (span.textContent !== t) span.textContent = t;
      span.title = t;
    });
    syncStaleChips(scope);
  }
  // Markierung „veraltet“ im Fold-Kopf (lib_docmodel._summary_stale_chip): folgt dem sichtbaren Leitfaden. Zeigt er nach
  // einem Release- oder Fassungswechsel einen veralteten Text (data-ai-stale), steht die Markierung da, sonst nicht.
  // Beschriftung und Titel kommen aus dem Abzeichen des Leitfadens (.ai-stale-badge, schon in der Seitensprache).
  function syncStaleChips(scope) {
    var folds = [];
    var root = scope || document;
    root.querySelectorAll(".ai[data-ai-stale], details > summary .ai-stale-chip").forEach(function (el) {
      var d = el.closest("details");
      if (d && folds.indexOf(d) < 0) folds.push(d);
    });
    folds.forEach(function (d) {
      var sum = null;
      for (var c = d.firstElementChild; c; c = c.nextElementSibling) { if (c.tagName === "SUMMARY") { sum = c; break; } }
      if (!sum) return;
      var cands = Array.prototype.filter.call(d.querySelectorAll(".ai[data-trace-prompt]"), function (ai) {
        var v = ai.closest(".ai-guide-release-variant"), f = ai.closest(".ai-variant");
        return (!v || v.style.display !== "none") && (!f || !f.hidden);
      });
      var ai = cands[0];
      var badge = ai && ai.hasAttribute("data-ai-stale") ? ai.querySelector(".ai-stale-badge") : null;
      var chip = sum.querySelector(".ai-stale-chip");
      if (!badge) {
        if (chip) chip.remove();
        return;
      }
      if (!chip) {
        chip = document.createElement("span");
        chip.className = "ai-stale-chip";
        var one = sum.querySelector(".ai-oneliner"), h = sum.querySelector("h1, h2, h3, h4, h5, h6");
        if (one) one.insertAdjacentElement("afterend", chip);
        else if (h) h.insertAdjacentElement("afterend", chip);
        else sum.appendChild(chip);
      }
      chip.textContent = badge.textContent;
      chip.title = badge.getAttribute("title") || "";
    });
  }
  function applyGuideLevelsNow() {
    inlineMoreLinks();
    document.querySelectorAll(".ai[data-ai-levels]").forEach(function (ai) {
      var lv = guideLevels(ai);
      var n = guideLevelStored(ai.getAttribute("data-ai-level-kind") || "guide");
      setGuideLevel(ai, lv.indexOf(n) >= 0 ? n : lv[0], false);
    });
    syncOneLiners();
    // Anker auf einen Inhalt einer verborgenen Stufe (Querverweis #diag-…): diese Stufe zeigen
    var tid = getAnchorTargetFromHash(location.hash), tel = null;
    try { tel = tid && document.getElementById(tid); } catch (e) { tel = null; }
    var tlv = tel && tel.closest(".ai-level[data-ai-level]");
    if (tlv) window.autodocsGuideLevels.showLevelOf(tlv);
  }

  function bindGuideLevels() {
    applyGuideLevelsNow();
    if (bindGuideLevels.done) return;
    bindGuideLevels.done = true;
    // Enter und Leertaste lösen am Knopf selbst einen Klick aus (Ziel ist dann der Knopf, nicht ein Badge)
    document.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-ai-level-cycle], [data-ai-level-step]");
      if (!b) return;
      var ai = b.closest(".ai[data-ai-levels]");
      if (!ai) return;
      var lv = guideLevels(ai);
      if (lv.length < 2) return;
      e.preventDefault();
      var cur = parseInt(ai.getAttribute("data-ai-level-cur"), 10) || GUIDE_LEVEL_START;
      var ci = lv.indexOf(cur), inline = !b.hasAttribute("data-ai-level-cycle");
      var go = !inline && e.target.closest("[data-ai-level-go]");
      var g = go ? parseInt(go.getAttribute("data-ai-level-go"), 10) : 0;
      var n = g && g !== cur && lv.indexOf(g) >= 0 ? g                       // anderes Badge: direkt dorthin
        : inline ? lv[Math.min(lv.length - 1, ci + 1)]                        // „mehr ›“: nächste, kein Umlauf
        : lv[(ci + 1) % lv.length];                                           // Gruppe: weiter, mit Umlauf
      setGuideLevel(ai, n, true);
      // Fokus bleibt auf der Gruppe (auch nach „mehr ›“ am Ende einer Stufe)
      var nav = inline ? ai.querySelector(".ai-level-nav") : b;
      if (nav && nav.focus) nav.focus({ preventScroll: true });
      if (inline && nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: "nearest" });
    });
  }
  window.autodocsGuideLevels = {
    set: setGuideLevel,
    inlineMore: inlineMoreLinks,
    syncOneLiners: syncOneLiners,
    showLevelOf: function (levelEl) {
      var ai = levelEl.closest(".ai[data-ai-levels]");
      var n = parseInt(levelEl.getAttribute("data-ai-level"), 10);
      if (ai && n >= GUIDE_LEVEL_MIN && String(n) !== ai.getAttribute("data-ai-level-cur")) setGuideLevel(ai, n, false);
    },
    oneliner: function (scope) {
      var cands = Array.prototype.filter.call((scope || document).querySelectorAll(".ai[data-ai-oneliner]"), function (ai) {
        var v = ai.closest(".ai-guide-release-variant"), f = ai.closest(".ai-variant");
        return (!v || v.style.display !== "none") && (!f || !f.hidden);
      });
      return cands.length ? cands[0].getAttribute("data-ai-oneliner") || "" : "";
    }
  };

  // ---- Fassungen der KI-Leitfäden in den Zielsprachen (direct_recipes.py, lib_docmodel._render_single_ai_fragment)
  // .ai-variants enthält zwei .ai-variant: "translated" (übersetzt aus dem deutschen Leitfaden) und "direct"
  // (direkt in der Zielsprache KI-generiert). Der Fassungs-Badge im Kopf des Guides schaltet ohne Neuladen um
  // (Klick, Enter, Leertaste; Klick auf die andere Bezeichnung springt direkt), die Wahl gilt je Seite und Leitfaden
  // und liegt im Browser-Speicher. Die Daumen stimmen nur angemeldet ab (proxy/guide-votes.mjs, POST/DELETE
  // /guide-votes); abgemeldet öffnen sie die Anmeldung. Nur ein relativer Gesamtscore beeinflusst die Schriftgröße;
  // Einzelzählungen und Stimmzettel werden nicht gerendert.
  var GUIDE_VARIANT_KEY = "autodocs-guide-variant:";
  function variantPageId() {
    // Seitenpfad relativ zur Website-Wurzel (z. B. fr/modules/com.html): Tiefe aus dem Stylesheet-Verweis
    var css = document.querySelector('link[rel="stylesheet"][href$="style.css"]');
    var up = css ? (css.getAttribute("href").match(/\.\.\//g) || []).length : 0;
    var segs = location.pathname.split("/").filter(Boolean);
    if (!segs.length || /\/$/.test(location.pathname)) segs.push("index.html");
    return segs.slice(Math.max(0, segs.length - up - 1)).join("/").replace(/[^A-Za-z0-9_.\/-]/g, "_").slice(0, 200);
  }
  function variantStoreKey(box) { return GUIDE_VARIANT_KEY + variantPageId() + "|" + (box.getAttribute("data-ai-guide-id") || ""); }
  function variantShown(box) {
    var v = Array.prototype.filter.call(box.children, function (c) { return c.classList.contains("ai-variant") && !c.hidden; })[0];
    return v ? v.getAttribute("data-ai-variant") : "";
  }
  function layoutLabel(sideBySide) { return T(sideBySide ? "Vereinigen" : "Trennen"); }
  function setLayoutButtonState(box, sideBySide) {
    box.querySelectorAll("[data-ai-variant-layout]").forEach(function (b) {
      var label = layoutLabel(sideBySide);
      b.setAttribute("aria-pressed", sideBySide ? "true" : "false");
      b.title = label;
      b.setAttribute("aria-label", label);
      var icon = b.querySelector(".ai-variant-layout-icon") || b.querySelector("[aria-hidden='true']");
      if (icon) { icon.className = "ai-variant-layout-icon"; icon.textContent = sideBySide ? "▣" : "▥"; }
    });
  }
  function normalizeVariantControls(box) {
    box.querySelectorAll("[data-ai-variant-opt]").forEach(function (wrap) {
      var kind = wrap.getAttribute("data-ai-variant-opt");
      var label = wrap.querySelector("[data-ai-variant-go]");
      var single = wrap.querySelector('[data-vote-strength="1"]') || wrap.querySelector("[data-ai-variant-vote]");
      if (!label || !single) return;
      if (kind === "translated") { wrap.appendChild(single); wrap.appendChild(label); }
      else { wrap.appendChild(label); wrap.appendChild(single); }
      attachStrongVote(single);
    });
    Array.prototype.forEach.call(box.children, function (panel) {
      if (!panel.classList.contains("ai-variant")) return;
      var kind = panel.getAttribute("data-ai-variant") || "";
      var badgeLabel = panel.querySelector('[data-ai-variant-opt="' + kind + '"] [data-ai-variant-go]');
      panel.querySelectorAll(".btn-contribute-entry, .btn-feedback-action, .btn-discuss-ai").forEach(function (button) {
        if (!button.getAttribute("data-ai-variant-context")) button.setAttribute("data-ai-variant-context", kind);
        if (!button.getAttribute("data-ai-variant-context-label") && badgeLabel) {
          button.setAttribute("data-ai-variant-context-label", (badgeLabel.textContent || "").trim());
        }
      });
    });
  }
  function ensureVariantCompareToolbar(box) {
    var toolbar = box.querySelector(":scope > .ai-variant-compare-toolbar");
    if (toolbar) return toolbar;
    var source = box.querySelector(":scope > .ai-variant .ai-variant-badge[data-ai-guide-id]");
    if (!source) return null;
    toolbar = document.createElement("div");
    toolbar.className = "ai-variant-compare-toolbar";
    toolbar.setAttribute("role", "group");
    var badge = source.cloneNode(true);
    badge.classList.add("ai-variant-badge--shared");
    var meta = badge.querySelector(".ai-variant-meta");
    if (meta) meta.remove();
    toolbar.appendChild(badge);
    box.insertBefore(toolbar, box.firstChild);
    return toolbar;
  }
  function guideVariantHeadings(panel) {
    var ai = panel && panel.querySelector(".ai[data-ai-levels]");
    if (!ai) return [];
    return Array.prototype.filter.call(ai.querySelectorAll(".ai-level h3, .ai-level h4, .ai-level h5"), function (h) {
      return h.getClientRects().length > 0;
    });
  }
  function alignGuideVariantHeadings(box) {
    box.querySelectorAll("[data-ai-heading-align]").forEach(function (h) {
      h.style.removeProperty("--ai-heading-align");
      h.removeAttribute("data-ai-heading-align");
    });
    if (box.getAttribute("data-ai-variant-layout") !== "side-by-side" || window.matchMedia("(max-width: 640px)").matches) return;
    var panels = Array.prototype.filter.call(box.children, function (c) { return c.classList.contains("ai-variant"); });
    if (panels.length !== 2) return;
    var left = guideVariantHeadings(panels[0]), right = guideVariantHeadings(panels[1]);
    for (var i = 0; i < Math.min(left.length, right.length); i += 1) {
      var delta = left[i].getBoundingClientRect().top - right[i].getBoundingClientRect().top;
      var earlier = delta < 0 ? left[i] : right[i];
      var space = Math.abs(delta);
      if (space > 0.5) {
        earlier.style.setProperty("--ai-heading-align", space.toFixed(1) + "px");
        earlier.setAttribute("data-ai-heading-align", "");
      }
    }
  }
  function scheduleGuideVariantAlignment(box) {
    if (!box) return;
    cancelAnimationFrame(box._aiHeadingAlignFrame || 0);
    box._aiHeadingAlignFrame = requestAnimationFrame(function () { alignGuideVariantHeadings(box); });
  }
  function showGuideVariant(box, v, remember, focus) {
    var prev = variantShown(box);
    var target = null, prevAi = null;
    Array.prototype.forEach.call(box.children, function (c) {
      if (!c.classList.contains("ai-variant")) return;
      var on = c.getAttribute("data-ai-variant") === v;
      if (!on && !c.hidden) prevAi = c.querySelector(".ai[data-ai-levels]");
      c.hidden = !on;
      if (on) target = c;
    });
    if (!target) return;
    box.removeAttribute("data-ai-variant-layout");
    setLayoutButtonState(box, false);
    box.setAttribute("data-ai-variant-cur", v);
    // gleiche Ausführlichkeitsstufe in der neuen Fassung
    var ai = target.querySelector(".ai[data-ai-levels]");
    if (ai && prevAi && window.autodocsGuideLevels) {
      window.autodocsGuideLevels.set(ai, parseInt(prevAi.getAttribute("data-ai-level-cur"), 10) || 0, false);
    }
    if (remember) { try { localStorage.setItem(variantStoreKey(box), v); } catch (e) {} }
    if (window.autodocsGuideLevels) window.autodocsGuideLevels.syncOneLiners();
    if (focus && prev !== v) {
      var t = target.querySelector("[data-ai-variant-toggle]");
      if (t && t.focus) t.focus({ preventScroll: true });
    }
  }
  function setGuideVariantLayout(box, sideBySide) {
    if (!box) return;
    if (sideBySide) {
      ensureVariantCompareToolbar(box);
      box.setAttribute("data-ai-variant-layout", "side-by-side");
      Array.prototype.forEach.call(box.children, function (c) {
        if (c.classList.contains("ai-variant")) c.hidden = false;
      });
    } else {
      box.removeAttribute("data-ai-variant-layout");
      showGuideVariant(box, box.getAttribute("data-ai-variant-cur") || box.getAttribute("data-ai-variant-default"), false, false);
    }
    setLayoutButtonState(box, sideBySide);
    scheduleGuideVariantAlignment(box);
    if (window.autodocsGuideLevels) window.autodocsGuideLevels.syncOneLiners();
  }
  function variantService() {
    return window.AiAccess && window.AiAccess.service ? window.AiAccess.service() : Promise.resolve("");
  }
  function variantBoxes(scope) { return (scope || document).querySelectorAll(".ai-variants[data-ai-guide-id]"); }
  var GUIDE_VOTE_PENDING_KEY = "autodocs-guide-vote-pending";
  // IDs of pending actions consumed or cancelled while removeItem refused to delete them, per guide+language,
  // each with the time it was consumed: a stored record with such an ID is not replayed again, also after a
  // reload. Suppression is by identity only; a record time never suppresses another action. An ID is pruned
  // only by age, once every record that could carry it has expired (GUIDE_VOTE_CONSUMED_KEEP); there is no
  // count cap, so volume can never un-suppress a live pending record.
  var GUIDE_VOTE_CONSUMED_KEY = "autodocs-guide-vote-pending-consumed";
  // New actions carry 32 hex digits; a record stored before IDs existed gets a derived "l" + 16 hex digits.
  var GUIDE_VOTE_PENDING_ID_RX = /^(?:[0-9a-f]{32}|l[0-9a-f]{16})$/;
  var GUIDE_VOTE_PENDING_TTL = 10 * 60 * 1000;
  // A pending record stamped further ahead than this is corrupt and dropped.
  var GUIDE_VOTE_PENDING_FUTURE = 60 * 1000;
  // A record valid when its ID was consumed is stamped at most FUTURE ahead and expires TTL after its stamp.
  var GUIDE_VOTE_CONSUMED_KEEP = GUIDE_VOTE_PENDING_TTL + GUIDE_VOTE_PENDING_FUTURE;
  var GUIDE_VOTE_LANGS = ["en", "es", "pt", "fr", "nl", "ru", "ar", "hi", "ko", "zh"];
  var GUIDE_VOTE_ID_RX = /^[a-z0-9][a-z0-9_.\/-]{0,199}$/i;
  var GUIDE_VOTE_HEX64 = /^[0-9a-f]{64}$/;
  var GUIDE_VOTE_MAX_REV = 2147483647;
  var pendingVote = null;
  // IDs of pending records consumed or cancelled by this document (kept for its lifetime, also when no
  // storage accepts the consumed marker): a stored copy with such an ID is not replayed again.
  var consumedPendingIds = {};
  var replayingPending = false;
  var lastCastVotes = {};
  // Server revision per guide+language as last seen by this page (GET /mine, POST/DELETE, 409).
  // Every mutation sends it as base_rev; the Worker applies it only when it is still current, so
  // causal order across tabs and devices never depends on a client clock. A page that has not seen the
  // rev reads /mine before it mutates, so every mutation carries one. Only a Worker without revisions
  // (voteRevsSupported false) gets none (last writer wins, the legacy contract).
  var voteRevs = {};
  var voteRevsSupported = null;
  function validRev(n) { return typeof n === "number" && Math.floor(n) === n && n >= 0 && n <= GUIDE_VOTE_MAX_REV; }
  function learnRev(gk, n) { if (validRev(n)) voteRevs[gk] = n; }
  function voteKeyFromItem(v) {
    if (!v) return "";
    if (typeof v === "string") {
      var sm = /^(translated|direct)(?::([12]))?$/.exec(v);
      return sm ? sm[1] + ":" + (sm[2] === "2" ? "2" : "1") : "";
    }
    if (typeof v.value === "string") {
      var vm = /^(translated|direct)(?::([12]))?$/.exec(v.value);
      if (vm) return vm[1] + ":" + (vm[2] === "2" ? "2" : "1");
    }
    var ch = v.choice || v.variant || "";
    if (ch === "direct" || ch === "translated") return ch + ":" + (v.strength === 2 ? "2" : "1");
    return "";
  }
  function parseVoteKey(key) {
    var m = /^(translated|direct)(?::([12]))?$/.exec(typeof key === "string" ? key : "");
    if (!m) return null;
    var strength = m[2] === "2" ? 2 : 1;
    return { voteKey: m[1] + ":" + strength, choice: m[1], strength: strength };
  }
  // Zweite Stufe neben dem vorhandenen Daumen (Stärke 1). Ein Knopf, ein versetztes Symbol
  // (.ai-double-thumb), nicht zwei Daumen nebeneinander. Der Katalog liefert die Bezeichnung;
  // fehlt der Eintrag, bleibt der deutsche Text stehen.
  function attachStrongVote(single) {
    if (!single || !single.parentNode || typeof document === "undefined" || !document.createElement) return null;
    var parent = single.parentNode;
    if (parent.querySelector && parent.querySelector('[data-vote-strength="2"]')) return null;
    var choice = single.getAttribute("data-vote-choice") || "";
    if (choice !== "translated" && choice !== "direct") return null;
    var label = T("Diese Version ist deutlich besser");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ai-variant-vote";
    btn.setAttribute("data-ai-variant-vote", choice + ":2");
    btn.setAttribute("data-vote-choice", choice);
    btn.setAttribute("data-vote-strength", "2");
    btn.setAttribute("data-vote-label", label);
    btn.setAttribute("aria-pressed", "false");
    btn.title = label;
    btn.setAttribute("aria-label", label);
    var mark = document.createElement("span");
    mark.className = "ai-double-thumb";
    mark.setAttribute("aria-hidden", "true");
    var back = document.createElement("span");
    back.textContent = "\uD83D\uDC4D";
    var front = document.createElement("span");
    front.textContent = "\uD83D\uDC4D";
    mark.appendChild(back);
    mark.appendChild(front);
    btn.appendChild(mark);
    if (single.nextSibling) parent.insertBefore(btn, single.nextSibling);
    else parent.appendChild(btn);
    return btn;
  }
  // Leiste für Seiten mit genau einer Fassung: −2 … +2. Doppeldaumen für ±2, nach unten gespiegelt.
  function absoluteVoteLabel(value) {
    if (value === -2) return T("Doppeldaumen runter");
    if (value === -1) return T("Daumen runter");
    if (value === 0) return T("Neutral");
    if (value === 1) return T("Daumen hoch");
    return T("Doppeldaumen hoch");
  }
  function absoluteThumb(value) {
    var down = value < 0;
    var mark = document.createElement("span");
    mark.setAttribute("aria-hidden", "true");
    if (value === -2 || value === 2) {
      mark.className = "ai-double-thumb" + (down ? " ai-thumb-down" : "");
      var back = document.createElement("span");
      back.textContent = "\uD83D\uDC4D";
      var front = document.createElement("span");
      front.textContent = "\uD83D\uDC4D";
      mark.appendChild(back);
      mark.appendChild(front);
    } else if (value === 0) {
      mark.className = "ai-absolute-zero";
      mark.textContent = "0";
    } else {
      mark.className = down ? "ai-thumb-down" : "";
      mark.textContent = "\uD83D\uDC4D";
    }
    return mark;
  }
  function buildAbsoluteBar(parent, guide, lang) {
    if (!parent || parent.querySelector && parent.querySelector(".ai-absolute-vote")) return null;
    var bar = document.createElement("div");
    bar.className = "ai-absolute-vote";
    bar.setAttribute("role", "group");
    bar.setAttribute("data-guide", guide || "");
    bar.setAttribute("data-lang", lang || "");
    var label = T("Bewertung dieser Fassung");
    bar.setAttribute("aria-label", label);
    [-2, -1, 0, 1, 2].forEach(function (value) {
      var txt = absoluteVoteLabel(value);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ai-variant-vote";
      btn.setAttribute("data-absolute-value", String(value));
      btn.setAttribute("aria-pressed", "false");
      btn.title = txt;
      btn.setAttribute("aria-label", txt);
      btn.appendChild(absoluteThumb(value));
      bar.appendChild(btn);
    });
    parent.appendChild(bar);
    return bar;
  }
  // Gespeicherte absolute Stufe auf die Leiste legen und die Revision für base_rev merken.
  // spec ist {value, rev} aus GET /guide-votes/mine (Feld absolute) oder aus der 409-Antwort.
  function applyOwnAbsolute(bar, spec) {
    if (!bar) return;
    var guide = bar.getAttribute("data-guide") || "";
    var lang = bar.getAttribute("data-lang") || "";
    if (spec && validRev(spec.rev)) learnRev("a|" + guide + "|" + lang, spec.rev);
    var value = spec && typeof spec.value === "number" && [-2, -1, 0, 1, 2].indexOf(spec.value) >= 0 ? spec.value : null;
    var buttons = bar.querySelectorAll ? bar.querySelectorAll("[data-absolute-value]") : [];
    Array.prototype.forEach.call(buttons, function (b) {
      var on = value !== null && b.getAttribute("data-absolute-value") === String(value);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  async function loadOwnAbsolute(bar) {
    if (!signedIn() || !bar) return;
    var guide = bar.getAttribute("data-guide") || "";
    var lang = bar.getAttribute("data-lang") || "";
    if (!guide || !lang) return;
    var r = await variantFetch("GET", "/guide-votes/mine?guide=" + encodeURIComponent(guide)
      + "&lang=" + encodeURIComponent(lang));
    if (!r || r.unavailable || r.status !== 200 || !r.json || !r.json.absolute) return;
    applyOwnAbsolute(bar, r.json.absolute);
  }
  function attachAbsoluteBars(scope) {
    var root = scope || document;
    if (!root.querySelectorAll) return;
    root.querySelectorAll(".ai-guide-container[data-guide-id]").forEach(function (box) {
      if (box.closest && box.closest(".ai-variants")) return;
      if (box.querySelector && box.querySelector(".ai-variants")) return;
      var lang = (document.documentElement && document.documentElement.getAttribute("lang") || "").toLowerCase().slice(0, 2);
      var allowed = GUIDE_VOTE_LANGS.indexOf(lang) >= 0 || lang === "id" || lang === "bn" || lang === "ja" || lang === "he";
      if (!allowed) return;
      var bar = buildAbsoluteBar(box, box.getAttribute("data-guide-id") || "", lang);
      if (bar) loadOwnAbsolute(bar);
    });
  }
  function defaultVoteLabel(b) {
    var attr = b.getAttribute("data-vote-label");
    if (attr) return attr;
    return T("Diese Version ist besser");
  }
  function setVoteState(box, voted) {
    var key = voteKeyFromItem(voted);
    box.querySelectorAll("[data-ai-variant-vote]").forEach(function (b) {
      var on = !!key && b.getAttribute("data-ai-variant-vote") === key;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      var lbl = on ? T("Stimme zurücknehmen") : defaultVoteLabel(b);
      b.title = lbl; b.setAttribute("aria-label", lbl);
    });
    box.setAttribute("data-ai-voted", key || "");
  }
  function setVariantRelative(box, raw) {
    var relative = typeof raw === "number" && isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : null;
    Array.prototype.forEach.call(box.children, function (panel) {
      if (!panel.classList.contains("ai-variant")) return;
      var factor = panel.getAttribute("data-ai-variant") === "direct" ? 1 + relative : 1 - relative;
      if (relative === null) {
        panel.style.removeProperty("--ai-variant-font-factor");
        panel.removeAttribute("data-ai-relative-score");
      } else {
        panel.style.setProperty("--ai-variant-font-factor", String(factor));
        panel.setAttribute("data-ai-relative-score", String(relative));
      }
    });
  }
  function signedIn() {
    try { return !!(window.AiAccess && window.AiAccess.snapshot().auth === "signed-in"); } catch (e) { return false; }
  }
  // Complete schema of a pending operation before it is replayed: op, guide, lang, page, base_rev, id, the
  // record time within [now - TTL, now + 60 s] (TTL only; ordering is the server rev, identity is the id),
  // and for a put a consistent choice, strength, voteKey and both hashes. Records without op predate
  // retraction replay and are puts; records without id predate action IDs (see pendingRecordId).
  function validPendingVote(p, now) {
    if (!p || typeof p !== "object" || Array.isArray(p)) return false;
    var op = p.op === undefined ? "put" : p.op;
    if (op !== "put" && op !== "delete") return false;
    if (typeof p.guide !== "string" || !GUIDE_VOTE_ID_RX.test(p.guide) || p.guide.indexOf("|") >= 0) return false;
    if (GUIDE_VOTE_LANGS.indexOf(p.lang) < 0) return false;
    if (p.page !== undefined && p.page !== "" && (typeof p.page !== "string" || !GUIDE_VOTE_ID_RX.test(p.page)
        || p.page.indexOf("|") >= 0)) return false;
    if (p.base_rev !== undefined && !validRev(p.base_rev)) return false;
    if (p.id !== undefined && (typeof p.id !== "string" || !GUIDE_VOTE_PENDING_ID_RX.test(p.id))) return false;
    var at = p.at;
    if (typeof at !== "number" || !isFinite(at) || Math.floor(at) !== at) return false;
    if (at < now - GUIDE_VOTE_PENDING_TTL || at > now + GUIDE_VOTE_PENDING_FUTURE) return false;
    if (op === "delete") return true;
    var parsed = parseVoteKey(p.voteKey);
    if (!parsed || typeof p.voteKey !== "string" || parsed.voteKey !== p.voteKey) return false;
    if (p.choice !== parsed.choice || p.strength !== parsed.strength) return false;
    var h = p.hashes;
    return !!(h && typeof h === "object" && typeof h.direct === "string" && typeof h.translated === "string"
      && GUIDE_VOTE_HEX64.test(h.direct) && GUIDE_VOTE_HEX64.test(h.translated));
  }
  function loadPendingVote() {
    var p = pendingVote;
    if (!p) {
      try {
        var raw = sessionStorage.getItem(GUIDE_VOTE_PENDING_KEY);
        p = raw ? JSON.parse(raw) : null;
      } catch (e) {
        // Unreadable JSON is a corrupt record: dropped like any other invalid one.
        savePendingVote(null);
        return null;
      }
      if (p && typeof p === "object" && !Array.isArray(p) && p.id === undefined) p.id = legacyPendingId(raw);
      if (p && pendingConsumed(p)) return null;
    }
    if (!p) return null;
    // Corrupt, expired or future-stamped records are dropped silently, never sent.
    if (!validPendingVote(p, Date.now())) {
      savePendingVote(null);
      return null;
    }
    pendingVote = p;
    return p;
  }
  // Returns false when sessionStorage refused the write. The in-memory record stays authoritative for this
  // page; a pending action survives a reload only when persisted, so the person is told not to reload.
  function savePendingVote(p) {
    if (p && !p.at) p.at = Date.now();
    if (p && !p.id) p.id = newPendingId();
    var cleared = pendingVote;
    pendingVote = p;
    try {
      if (p) sessionStorage.setItem(GUIDE_VOTE_PENDING_KEY, JSON.stringify(p));
      else sessionStorage.removeItem(GUIDE_VOTE_PENDING_KEY);
      return true;
    } catch (e) {
      if (p) voteToast("Bitte nach der Anmeldung die Seite nicht neu laden");
      else if (cleared) markPendingConsumed(cleared);
      return false;
    }
  }
  var pendingIdSeq = 0;
  function randomPendingId() {
    var c = typeof crypto !== "undefined" ? crypto : null;
    if (c && typeof c.randomUUID === "function") {
      try { return c.randomUUID().replace(/-/g, "").toLowerCase(); } catch (e) {}
    }
    var b = [];
    if (c && typeof c.getRandomValues === "function") {
      try { b = Array.prototype.slice.call(c.getRandomValues(new Uint8Array(16))); } catch (e2) { b = []; }
    }
    if (b.length !== 16) {
      // No Web Crypto: a per-document counter (2 bytes), the time (6 bytes) and the sub-millisecond page
      // clock (2 bytes) make IDs of this document distinct, Math.random (6 bytes) separates documents.
      pendingIdSeq = (pendingIdSeq + 1) & 0xffff;
      var t = Date.now(), pf = 0;
      try { pf = Math.floor((performance.now() % 1) * 65536) & 0xffff; } catch (e3) { pf = 0; }
      b = [pendingIdSeq >>> 8, pendingIdSeq & 255];
      for (var s = 5; s >= 0; s--) b.push(Math.floor(t / Math.pow(256, s)) % 256);
      b.push(pf >>> 8, pf & 255);
      for (var i = 0; i < 6; i++) b.push(Math.floor(Math.random() * 256) & 255);
    }
    return b.map(function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join("");
  }
  // Is id already held by a pending action of this document or its storage, or by a consumed one?
  function pendingIdTaken(id) {
    if (consumedPendingIds[id] || (pendingVote && pendingVote.id === id)) return true;
    try {
      var raw = sessionStorage.getItem(GUIDE_VOTE_PENDING_KEY), s = raw ? JSON.parse(raw) : null;
      if (s && s.id === id) return true;
    } catch (e) {}
    var all = readConsumedIds();
    return Object.keys(all).some(function (gk) { return consumedIdIn(all, gk, id); });
  }
  // Immutable identity of one pending action, fixed when it is created; regenerated while taken (by default
  // pendingIdTaken) says it is in use.
  function newPendingId(taken) {
    var isTaken = typeof taken === "function" ? taken : pendingIdTaken;
    var id = randomPendingId();
    for (var n = 0; n < 64 && isTaken(id); n++) id = randomPendingId();
    return id;
  }
  // A record stored before action IDs existed gets an ID derived from its stored bytes, so the same stored
  // copy has the same identity after every reload (two FNV-1a 32-bit hashes, 16 hex digits).
  function legacyPendingId(raw) {
    var s = String(raw || "");
    function fnv(seed) {
      var h = seed >>> 0;
      for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      return ("0000000" + h.toString(16)).slice(-8);
    }
    return "l" + fnv(2166136261) + fnv(0x9747b28c);
  }
  function consumedGuideKey(p) { return String(p.guide) + "|" + String(p.lang); }
  // Persisted consumed IDs: { "guide|lang": [[id, consumedAt], ...] }, oldest first. parseConsumedIds merges
  // one stored value into acc (an ID in both keeps the later time) and drops entries older than
  // GUIDE_VOTE_CONSUMED_KEEP. A bare ID (the earlier count-bounded form) counts as consumed at now.
  // Unreadable or foreign values (e.g. the former record-time marker) add nothing.
  function parseConsumedIds(raw, acc, now) {
    var out = acc || {}, m = null;
    if (typeof now !== "number") now = Date.now();
    try { m = JSON.parse(raw || "null"); } catch (e) { m = null; }
    if (!m || typeof m !== "object" || Array.isArray(m)) return out;
    Object.keys(m).forEach(function (gk) {
      if (!Array.isArray(m[gk])) return;
      m[gk].forEach(function (e) {
        var id = Array.isArray(e) ? e[0] : e, at = Array.isArray(e) ? e[1] : now;
        if (typeof id !== "string" || !GUIDE_VOTE_PENDING_ID_RX.test(id)) return;
        if (typeof at !== "number" || !isFinite(at) || at < now - GUIDE_VOTE_CONSUMED_KEEP) return;
        var list = out[gk] || (out[gk] = []);
        for (var i = 0; i < list.length; i++) {
          if (list[i][0] === id) { list[i][1] = Math.max(list[i][1], at); return; }
        }
        list.push([id, at]);
      });
    });
    Object.keys(out).forEach(function (gk) { out[gk].sort(function (a, b) { return a[1] - b[1]; }); });
    return out;
  }
  // Adds id to gk as consumed at now and prunes by AGE ONLY (older than GUIDE_VOTE_CONSUMED_KEEP = pending TTL +
  // skew). There is deliberately no count cap: a tombstone must outlive every pending record that it suppresses, and
  // the number of actions inside that window is bounded by the user's own click rate (each action needs a completed
  // operation of the per-guide lock), so the set cannot grow beyond a few thousand short entries.
  function addConsumedId(all, gk, id, now) {
    if (typeof now !== "number") now = Date.now();
    var next = {};
    function byTime(a, b) { return a[1] - b[1]; }
    Object.keys(all).forEach(function (k) {
      var list = (all[k] || []).filter(function (e) {
        return Array.isArray(e) && !(k === gk && e[0] === id) && e[1] >= now - GUIDE_VOTE_CONSUMED_KEEP;
      }).map(function (e) { return [e[0], e[1]]; }).sort(byTime);
      if (list.length) next[k] = list;
    });
    (next[gk] || (next[gk] = [])).push([id, now]);
    return next;
  }
  // Union of sessionStorage and its localStorage mirror.
  function readConsumedIds() {
    var out = {}, now = Date.now();
    [function () { return sessionStorage; }, function () { return localStorage; }].forEach(function (get) {
      try { parseConsumedIds(get().getItem(GUIDE_VOTE_CONSUMED_KEY), out, now); } catch (e) {}
    });
    return out;
  }
  function consumedIdIn(all, gk, id) {
    var list = all[gk];
    return !!(list && list.some(function (e) { return e[0] === id; }));
  }
  function pendingConsumed(p) {
    if (typeof p.id !== "string") return false;
    if (consumedPendingIds[p.id]) return true;
    return consumedIdIn(readConsumedIds(), consumedGuideKey(p), p.id);
  }
  // The retained copy must not replay after a reload: its ID is kept for this document and persisted under
  // another key (sessionStorage and a localStorage mirror) until every record that could carry it has
  // expired. If every write refuses, the stored copy is found again after each reload and replays
  // again. That stays non-destructive by compare-and-swap: the copy carries the base_rev it was sent with
  // (or reads the current one first), so the Worker answers 409 with the current vote, or the replay finds
  // its own choice already stored and writes nothing. Server state is never changed by such a repeat.
  function markPendingConsumed(p) {
    if (!p || typeof p.id !== "string") return;
    consumedPendingIds[p.id] = true;
    var v = JSON.stringify(addConsumedId(readConsumedIds(), consumedGuideKey(p), p.id, Date.now()));
    try { sessionStorage.setItem(GUIDE_VOTE_CONSUMED_KEY, v); } catch (e) {}
    try { localStorage.setItem(GUIDE_VOTE_CONSUMED_KEY, v); } catch (e2) {}
  }
  // Current own vote and rev for one guide+language (per-page /mine, the form every Worker serves).
  // rev is undefined only when the Worker has no revisions. A vote on other guide content is no vote.
  async function fetchOwnVote(guide, lang, boxes) {
    var gk = guide + "|" + lang;
    var r = await variantFetch("GET", "/guide-votes/mine?page=" + encodeURIComponent(variantPageId())
      + currentHashQuery(boxes));
    if (r.unavailable || r.status !== 200 || !r.json) return { ok: false, res: r };
    var found = null;
    (r.json.votes || []).forEach(function (v) { if (v.guide + "|" + v.lang === gk) found = v; });
    var revs = r.json.revs && typeof r.json.revs === "object" ? r.json.revs : null;
    voteRevsSupported = !!revs || !!(found && validRev(found.rev));
    var rev = revs ? (validRev(revs[gk]) ? revs[gk] : (found && validRev(found.rev) ? found.rev : 0))
      : (found && validRev(found.rev) ? found.rev : undefined);
    if (found && boxes.length && !boxes.every(function (box) { return voteIsCurrent(box, found); })) found = null;
    return { ok: true, vote: found, rev: rev };
  }
  // A pending action is an explicit operation: "put" (choice and strength) or "delete" (retract).
  // base_rev is the server rev this page had seen when the action was made; the replay sends it, so it can
  // never overwrite a newer vote from another tab or device. at only bounds the record's lifetime; id is
  // its identity (a consumed copy is recognised by it, never by time).
  function pendingAction(op, guide, lang, parsed, hashes) {
    var p = { op: op, page: variantPageId(), guide: guide, lang: lang, at: Date.now(), id: newPendingId() };
    var rev = voteRevs[guide + "|" + lang];
    if (validRev(rev)) p.base_rev = rev;
    if (op === "put") {
      p.voteKey = parsed.voteKey; p.choice = parsed.choice; p.strength = parsed.strength; p.hashes = hashes;
    }
    return p;
  }
  function deleteVotePath(guide, lang, baseRev) {
    return "/guide-votes?guide=" + encodeURIComponent(guide) + "&lang=" + encodeURIComponent(lang)
      + (validRev(baseRev) ? "&base_rev=" + baseRev : "");
  }
  function putVoteBody(page, guide, lang, choice, strength, hashes, baseRev) {
    var b = { page: page, guide: guide, lang: lang, choice: choice, strength: strength, hashes: hashes };
    if (validRev(baseRev)) b.base_rev = baseRev;
    return b;
  }
  // 409 stale_rev: the vote changed since base_rev (another tab, device or an earlier action). The
  // response carries the current vote (or null) and rev.
  function staleRev(r) {
    return !!(r && r.status === 409 && r.json && r.json.error && r.json.error.code === "stale_rev");
  }
  function dropPendingFor(guide, lang) {
    var p = loadPendingVote();
    if (p && p.guide === guide && p.lang === lang) savePendingVote(null);
  }
  function voteToast(de) {
    if (window.AiAccess && window.AiAccess.toast) window.AiAccess.toast(T(de));
  }
  // One in-flight vote per guide+language. A response may change the pressed state only
  // when its token still owns the lock; a read stamped earlier is stale after commit.
  function createVoteOpGate() {
    var locks = Object.create(null);
    var rev = Object.create(null);
    var seq = 0;
    return {
      tryBegin: function (key) {
        if (locks[key]) return null;
        seq += 1;
        locks[key] = seq;
        return seq;
      },
      isCurrent: function (key, token) {
        return locks[key] === token;
      },
      stamp: function (key) { return rev[key] || 0; },
      canApplyRead: function (key, stamp) {
        return !locks[key] && (rev[key] || 0) === stamp;
      },
      commit: function (key, token) {
        if (locks[key] !== token) return false;
        rev[key] = (rev[key] || 0) + 1;
        return true;
      },
      end: function (key, token) {
        if (locks[key] !== token) return false;
        delete locks[key];
        return true;
      },
      busy: function () {
        for (var k in locks) return true;
        return false;
      }
    };
  }
  var voteOpGate = createVoteOpGate();
  var GUIDE_VOTE_DEADLINE_MS = 12000;
  var GUIDE_VOTE_CHANGED_KEY = "autodocs-guide-vote-changed";
  var voteReadSeq = 0;
  var reconcileQueued = false;
  var voteChannel = null;
  function voteDeadlineMs() {
    var n = window.__autodocsVoteDeadlineMs;
    if (typeof n === "number" && isFinite(n) && n >= 0 && n <= 60000) return n;
    return GUIDE_VOTE_DEADLINE_MS;
  }
  function issueVoteRead() {
    voteReadSeq += 1;
    return voteReadSeq;
  }
  function voteReadCurrent(id) { return id === voteReadSeq; }
  // Another tab stored a newer vote. Refresh /mine; a read stamped under the lock is not applied.
  function signalRemoteVote() {
    reconcileQueued = true;
    refreshVariantVotes();
  }
  function notifyVoteChanged(guide, lang) {
    var msg = { type: "changed", guide: guide, lang: lang };
    try { if (voteChannel) voteChannel.postMessage(msg); } catch (e) {}
    try {
      localStorage.setItem(GUIDE_VOTE_CHANGED_KEY, JSON.stringify({
        type: "changed", guide: guide, lang: lang, at: Date.now()
      }));
    } catch (e2) {}
  }
  function setVoteBusy(box, on) {
    if (!box) return;
    if (on) box.setAttribute("aria-busy", "true");
    else box.removeAttribute("aria-busy");
    box.querySelectorAll("[data-ai-variant-vote]").forEach(function (b) {
      if (on) {
        b.setAttribute("aria-disabled", "true");
        b.classList.add("is-busy");
      } else {
        b.removeAttribute("aria-disabled");
        b.classList.remove("is-busy");
      }
    });
  }
  // Discovery, token, fetch and JSON share one deadline so a hung promise cannot leave the controls disabled.
  // Tests shorten it with window.__autodocsVoteDeadlineMs (milliseconds).
  async function variantFetch(method, path, body) {
    var ms = voteDeadlineMs();
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = null;
    var timed = new Promise(function (resolve) {
      timer = setTimeout(function () {
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        resolve({ status: 0, unavailable: true, timeout: true, json: null });
      }, ms);
    });
    var work = (async function () {
      try {
        var base = await variantService();
        var tok = window.AiAccess && await window.AiAccess.idToken();
        // Missing service or token is not a 401: a signed-in static preview must not open the login dialog.
        if (!base || !tok) return { status: 0, unavailable: true, json: null };
        var res = await fetch(base + path, { method: method, credentials: "omit", mode: "cors",
          signal: ctrl ? ctrl.signal : undefined,
          headers: Object.assign({ Authorization: "Bearer " + tok }, body ? { "Content-Type": "application/json" } : {}),
          body: body ? JSON.stringify(body) : undefined });
        var json = null;
        try { json = await res.json(); } catch (e) { json = null; }
        return { status: res.status, json: json };
      } catch (e) {
        if (e && e.name === "AbortError") return { status: 0, unavailable: true, timeout: true, json: null };
        throw e;
      }
    })();
    work.then(function () {}, function () {});
    try {
      return await Promise.race([work, timed]);
    } finally {
      clearTimeout(timer);
    }
  }
  function currentHashQuery(boxes) {
    var map = {};
    boxes.forEach(function (box) {
      var badge = box.querySelector(".ai-variant-badge[data-hash-direct]");
      if (!badge) return;
      var g = box.getAttribute("data-ai-guide-id"), l = box.getAttribute("data-ai-lang");
      var d = badge.getAttribute("data-hash-direct") || "", t = badge.getAttribute("data-hash-translated") || "";
      if (g && l && /^[0-9a-f]{64}$/.test(d) && /^[0-9a-f]{64}$/.test(t)) map[g + "|" + l] = { direct: d, translated: t };
    });
    return Object.keys(map).length ? "&current=" + encodeURIComponent(JSON.stringify(map)) : "";
  }
  function voteIsCurrent(box, v) {
    if (!v || !v.hashes) return true;
    var badge = box.querySelector(".ai-variant-badge[data-hash-direct]");
    if (!badge) return true;
    return badge.getAttribute("data-hash-direct") === v.hashes.direct
      && badge.getAttribute("data-hash-translated") === v.hashes.translated;
  }
  function boxVoteStore(box, badge) {
    var b = badge || (box && box.querySelector(".ai-variant-badge[data-vote-store]"));
    var s = b && b.getAttribute("data-vote-store");
    return s === "firestore" ? "firestore" : "guidevotes";
  }
  function newContributionId() {
    var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    var s = "cb_";
    for (var i = 0; i < 19; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
  }
  function detectContributionSubjectBase(guide) {
    var g = String(guide || "");
    var path = (typeof location !== "undefined" && location.pathname) || "";
    var universe = "classic";
    if (/^(adaptive|foundation)\//.test(g)) universe = g.split("/")[0];
    else if (/\/adaptive\//.test(path)) universe = "adaptive";
    else if (/\/foundation\//.test(path)) universe = "foundation";
    var relEl = typeof document !== "undefined" && document.querySelector
      ? document.querySelector("#nav-release [data-release], [data-current-release], [data-release]")
      : null;
    var release = (relEl && (relEl.getAttribute("data-release") || relEl.getAttribute("data-current-release"))) || "R24-11";
    if (typeof window !== "undefined" && window.ReleaseAxis && typeof window.ReleaseAxis.chain === "function") {
      try {
        var platform = universe === "adaptive" ? "AP" : universe === "foundation" ? "FO" : "CP";
        var chain = window.ReleaseAxis.chain(platform);
        if (Array.isArray(chain) && chain.length && chain.indexOf(release) === -1) release = chain[0];
      } catch (e) {}
    }
    return { universe: universe, release: release, view: 0 };
  }
  async function refreshVariantVotes(scope) {
    var allBoxes = Array.prototype.slice.call(variantBoxes(scope));
    if (!allBoxes.length) return;
    var boxes = [];
    allBoxes.forEach(function (box) {
      setVariantRelative(box, null);
      if (boxVoteStore(box) === "firestore") {
        var gk = box.getAttribute("data-ai-guide-id") + "|" + box.getAttribute("data-ai-lang");
        setVoteState(box, lastCastVotes[gk] || "");
      } else {
        boxes.push(box);
      }
    });
    if (!boxes.length) return;
    if (!signedIn()) { boxes.forEach(function (box) { setVoteState(box, ""); }); return; }
    var pageRaw = variantPageId();
    var pend = loadPendingVote();
    // A second refresh (auth callback racing the explicit one) must not post the same vote twice.
    if (!replayingPending && pend && pend.guide && pend.lang && (!pend.page || pend.page === pageRaw)) {
      var pk = pend.guide + "|" + pend.lang;
      var replayToken = voteOpGate.tryBegin(pk);
      if (replayToken != null) {
        replayingPending = true;
        var replayBoxes = [];
        boxes.forEach(function (box) {
          if (box.getAttribute("data-ai-guide-id") === pend.guide && box.getAttribute("data-ai-lang") === pend.lang) {
            replayBoxes.push(box);
          }
        });
        var keptFocus = document.activeElement;
        replayBoxes.forEach(function (box) { setVoteBusy(box, true); });
        // Records without op predate retraction replay and are puts. The replay carries the base_rev seen
        // when the action was made: if the vote changed since, the Worker answers 409 and keeps the newer one.
        var replayDelete = pend.op === "delete";
        var wantKey = replayDelete ? "" : pend.voteKey;
        try {
          var pr = null, settled = "", own = null;
          var replayRev = pend.base_rev;
          if (!validRev(replayRev)) {
            // No rev was seen when the action was made (first signed-out click). Read the current vote first:
            // none -> send with that rev (compare-and-swap); the same -> done; another -> it stays.
            own = await fetchOwnVote(pend.guide, pend.lang, replayBoxes);
            if (!own.ok) pr = own.res;
            else {
              learnRev(pk, own.rev);
              var ownKey = own.vote ? voteKeyFromItem(own.vote) : "";
              if (ownKey === wantKey) settled = "same";
              else if (ownKey) settled = "kept";
              else {
                replayRev = own.rev;
                if (validRev(replayRev) && pendingVote === pend) {
                  // A failed send keeps the record; its later replay then compares against this rev.
                  pend.base_rev = replayRev;
                  try { sessionStorage.setItem(GUIDE_VOTE_PENDING_KEY, JSON.stringify(pend)); } catch (e3) {}
                }
              }
            }
          }
          if (!pr && !settled) {
            pr = replayDelete
              ? await variantFetch("DELETE", deleteVotePath(pend.guide, pend.lang, replayRev))
              : await variantFetch("POST", "/guide-votes", putVoteBody(pend.page || pageRaw, pend.guide, pend.lang,
                  pend.choice, pend.strength, pend.hashes, replayRev));
          }
          if (voteOpGate.isCurrent(pk, replayToken)) {
            if (settled) {
              // Nothing is written: the server already holds this choice, or a vote from another tab or device
              // that the person made after this action could have been seen. The server state is shown.
              savePendingVote(null);
              voteOpGate.commit(pk, replayToken);
              replayBoxes.forEach(function (box) { applyServerVote(box, pk, own.vote); });
              voteToast(settled === "same" ? (replayDelete ? "Stimme zurücknehmen" : "Stimme gespeichert.")
                : "Deine Stimme von einem anderen Gerät bleibt bestehen");
            } else if (staleRev(pr)) {
              // Superseded: drop it, show the current server state; the /mine read below confirms it.
              savePendingVote(null);
              voteOpGate.commit(pk, replayToken);
              learnRev(pk, pr.json.rev);
              replayBoxes.forEach(function (box) { applyServerVote(box, pk, pr.json.vote || null); });
              voteToast("Die Stimme wurde inzwischen an anderer Stelle geändert; der aktuelle Stand wird angezeigt.");
            } else if (pr.status === 200) {
              savePendingVote(null);
              voteOpGate.commit(pk, replayToken);
              if (pr.json && validRev(pr.json.rev)) voteRevsSupported = true;
              learnRev(pk, pr.json && pr.json.rev);
              if (replayDelete) delete lastCastVotes[pk];
              else lastCastVotes[pk] = pend.voteKey;
              replayBoxes.forEach(function (box) { setVoteState(box, replayDelete ? "" : pend.voteKey); });
              notifyVoteChanged(pend.guide, pend.lang);
              voteToast(replayDelete ? "Stimme zurücknehmen" : "Stimme gespeichert.");
            } else if (pr.unavailable) {
              voteToast("Abstimmung derzeit nicht verfügbar");
            } else {
              voteToast("Abstimmung fehlgeschlagen.");
            }
          }
        } catch (e) {
          if (voteOpGate.isCurrent(pk, replayToken)) voteToast("Abstimmung fehlgeschlagen.");
        } finally {
          if (voteOpGate.isCurrent(pk, replayToken)) {
            voteOpGate.end(pk, replayToken);
            replayBoxes.forEach(function (box) { setVoteBusy(box, false); });
          }
          replayingPending = false;
          if (keptFocus && keptFocus !== document.body && keptFocus !== document.documentElement
              && typeof keptFocus.focus === "function" && document.contains(keptFocus)) {
            try { keptFocus.focus({ preventScroll: true }); } catch (e2) {}
          }
        }
      }
    }
    var page = encodeURIComponent(pageRaw);
    var curQ = currentHashQuery(boxes);
    var stamps = {};
    boxes.forEach(function (box) {
      var gk = box.getAttribute("data-ai-guide-id") + "|" + box.getAttribute("data-ai-lang");
      stamps[gk] = voteOpGate.stamp(gk);
    });
    var readId = 0;
    try {
      readId = issueVoteRead();
      var mine = await variantFetch("GET", "/guide-votes/mine?page=" + page + curQ);
      // A failed or empty-because-failed /mine must not revive lastCastVotes as the pressed state.
      // A read that started before a newer vote committed, or while a vote is in flight, is ignored.
      // A newer read issued since this one started wins; this body must not paint over it.
      if (!voteReadCurrent(readId)) {
        if (voteOpGate.busy() || replayingPending) reconcileQueued = true;
      } else if (!mine.unavailable && mine.status === 200 && mine.json) {
        var byGuide = {};
        var mineVotes = mine.json.votes || [];
        mineVotes.forEach(function (v) {
          byGuide[v.guide + "|" + v.lang] = v;
        });
        var mineRevs = mine.json.revs && typeof mine.json.revs === "object" ? mine.json.revs : null;
        voteRevsSupported = !!mineRevs || mineVotes.some(function (v) { return validRev(v.rev); });
        var kept = {};
        var blocked = false;
        boxes.forEach(function (box) {
          var gk = box.getAttribute("data-ai-guide-id") + "|" + box.getAttribute("data-ai-lang");
          if (!voteOpGate.canApplyRead(gk, stamps[gk])) {
            blocked = true;
            if (lastCastVotes[gk]) kept[gk] = lastCastVotes[gk];
            return;
          }
          var v = byGuide[gk];
          // A Worker with revisions lists every rev of this page; a guide it omits was never voted on (rev 0).
          if (mineRevs) learnRev(gk, validRev(mineRevs[gk]) ? mineRevs[gk] : (v && validRev(v.rev) ? v.rev : 0));
          else if (v) learnRev(gk, v.rev);
          if (v && voteIsCurrent(box, v)) {
            kept[gk] = voteKeyFromItem(v);
            setVoteState(box, kept[gk]);
            setVariantRelative(box, v.relative);
          } else {
            setVoteState(box, "");
          }
        });
        lastCastVotes = kept;
        reconcileQueued = blocked;
      }
      if (!voteReadCurrent(readId)) return;
      // Zählungen nur, wenn der Dienst sie herausgibt (Kuration, Verwalter); 403 sonst: nichts zeigen
      var all = await variantFetch("GET", "/guide-votes?page=" + page + curQ);
      if (!voteReadCurrent(readId)) return;
      if (all.status !== 200 || !all.json) return;
      var aggs = {};
      (all.json.aggregates || []).forEach(function (a) { aggs[a.guide + "|" + a.lang] = a; });
      boxes.forEach(function (box) {
        var a = aggs[box.getAttribute("data-ai-guide-id") + "|" + box.getAttribute("data-ai-lang")];
        setVariantRelative(box, a && a.relative);
      });
    } catch (e) { /* Dienst nicht erreichbar: kein Zustand */ }
    finally {
      if (reconcileQueued && !voteOpGate.busy() && !replayingPending && !refreshVariantVotes._retry) {
        refreshVariantVotes._retry = true;
        reconcileQueued = false;
        try { await refreshVariantVotes(scope); }
        finally { refreshVariantVotes._retry = false; }
      }
    }
  }
  function applyServerVote(box, gk, voteOrNull) {
    if (voteOrNull && voteIsCurrent(box, voteOrNull)) {
      var key = voteKeyFromItem(voteOrNull);
      lastCastVotes[gk] = key;
      setVoteState(box, key);
      return;
    }
    delete lastCastVotes[gk];
    setVoteState(box, "");
  }
  // [vote-store:firestore:start]
  function buildPairVoteRecord(guide, lang, choice, hashes) {
    var base = detectContributionSubjectBase(guide);
    var rec = {
      schema: "contribution@1",
      id: newContributionId(),
      kind: "feedback",
      action: "thumbs_up",
      subject: {
        universe: base.universe,
        release: base.release,
        view: base.view,
        fragment: { kind: "guide", slug: String(guide || ""), lang: String(lang || "de"), release: base.release },
        pair: {
          direct_sha256: String((hashes && hashes.direct) || "").toLowerCase(),
          translated_sha256: String((hashes && hashes.translated) || "").toLowerCase()
        }
      },
      body: { side: choice },
      created_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z")
    };
    if (window.ContributionsCore && typeof window.ContributionsCore.normalize === "function") {
      try { return window.ContributionsCore.normalize(rec); } catch (e) {}
    }
    return rec;
  }
  async function castVariantVoteFirestore(box, btn, guide, lang, parsed, hashes) {
    var gk = guide + "|" + lang;
    if (btn.getAttribute("aria-disabled") === "true") return;
    var token = voteOpGate.tryBegin(gk);
    if (token == null) return;
    var previous = box.getAttribute("data-ai-voted") || "";
    setVoteBusy(box, true);
    try {
      var sendVote = window.AiAccess && window.AiAccess.contributions && window.AiAccess.contributions.sendVote;
      if (typeof sendVote !== "function") {
        voteToast("Abstimmung derzeit nicht verfügbar");
        setVoteState(box, previous);
        return;
      }
      var record = buildPairVoteRecord(guide, lang, parsed.choice, hashes);
      var res = await sendVote(record);
      if (!voteOpGate.isCurrent(gk, token) || !voteOpGate.commit(gk, token)) return;
      if (!res || res.ok === false) {
        voteToast("Abstimmung derzeit nicht verfügbar");
        setVoteState(box, previous);
        return;
      }
      lastCastVotes[gk] = parsed.voteKey;
      setVoteState(box, parsed.voteKey);
      notifyVoteChanged(guide, lang);
      voteToast("Stimme gespeichert.");
    } catch (e) {
      if (voteOpGate.isCurrent(gk, token)) {
        voteToast(e && (e.code === "paused" || e.code === "channel" || e.code === "anon_off")
          ? "Abstimmung derzeit nicht verfügbar" : "Abstimmung fehlgeschlagen.");
        setVoteState(box, previous);
      }
    } finally {
      if (voteOpGate.isCurrent(gk, token)) {
        voteOpGate.end(gk, token);
        setVoteBusy(box, false);
        if (btn.focus) btn.focus({ preventScroll: true });
      }
    }
  }
  // [vote-store:firestore:end]
  // Startzustand für den Review-Dialog nach einer gespeicherten absoluten Bewertung.
  // release bleibt "", wenn der Seiten-Hash keines nennt.
  function ratingDialogSeed(guide, lang, value, release) {
    if (!guide || !lang || ![-2, -1, 0, 1, 2].includes(value)) return null;
    return {
      action: "rating",
      assessment: value,
      guide: String(guide),
      lang: String(lang),
      release: release ? String(release) : ""
    };
  }
  function offerRatingDialog(bar, seed) {
    if (!bar || !seed || !bar.parentNode) return;
    var next = bar.nextElementSibling;
    if (next && next.classList && next.classList.contains("ai-rating-dialog-offer")) next.remove();
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ai-rating-dialog-offer";
    var label = "Begründung nennen";
    if (window.ContributionsI18n && typeof window.ContributionsI18n.t === "function") {
      var via = window.ContributionsI18n.t("review.ratingOffer");
      if (via && via !== "review.ratingOffer") label = via;
    }
    btn.textContent = T(label);
    btn.addEventListener("click", function () {
      window.dispatchEvent(new CustomEvent("autodocs:review-dialog", { detail: { seed: seed } }));
    });
    bar.parentNode.insertBefore(btn, bar.nextSibling);
  }
  async function castAbsoluteVote(btn) {
    var bar = btn.closest && btn.closest(".ai-absolute-vote");
    if (!bar) return;
    var guide = bar.getAttribute("data-guide") || "";
    var lang = bar.getAttribute("data-lang") || "";
    var value = Number(btn.getAttribute("data-absolute-value"));
    if (!guide || !lang || ![-2, -1, 0, 1, 2].includes(value)) return;
    if (!signedIn()) {
      if (window.AiAccess && window.AiAccess.feedback && window.AiAccess.feedback.signIn) window.AiAccess.feedback.signIn();
      else if (window.AiAccess && window.AiAccess.open) window.AiAccess.open("signin");
      return;
    }
    var gk = "a|" + guide + "|" + lang;
    var body = { kind: "absolute", page: variantPageId(), guide: guide, lang: lang, value: value };
    if (validRev(voteRevs[gk])) body.base_rev = voteRevs[gk];
    var r = await variantFetch("POST", "/guide-votes", body);
    if (r && r.status === 200 && r.json) {
      learnRev(gk, r.json.rev);
      bar.querySelectorAll("[data-absolute-value]").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-absolute-value") === String(value) ? "true" : "false");
      });
      voteToast("Stimme gespeichert.");
      offerRatingDialog(bar, ratingDialogSeed(guide, lang, value, parseReleaseFromHash(location.hash)));
    } else if (staleRev(r)) {
      var stored = r.json && r.json.vote;
      applyOwnAbsolute(bar, {
        value: stored && typeof stored.value === "number" ? stored.value : null,
        rev: r.json && r.json.rev
      });
      voteToast("Die Stimme wurde inzwischen an anderer Stelle geändert; der aktuelle Stand wird angezeigt.");
    } else {
      voteToast("Abstimmung fehlgeschlagen.");
    }
  }
  async function castVariantVote(btn) {
    var box = btn.closest(".ai-variants");
    if (!box) return;
    var parsed = parseVoteKey(btn.getAttribute("data-ai-variant-vote"));
    if (!parsed) return;
    var badge = btn.closest(".ai-variant-badge");
    var guide = box.getAttribute("data-ai-guide-id"), lang = box.getAttribute("data-ai-lang");
    var hashes = { direct: badge.getAttribute("data-hash-direct"), translated: badge.getAttribute("data-hash-translated") };
    var storeKind = boxVoteStore(box, badge);
    // [vote-store:firestore-dispatch:start]
    if (storeKind === "firestore") {
      return await castVariantVoteFirestore(box, btn, guide, lang, parsed, hashes);
    }
    // [vote-store:firestore-dispatch:end]
    if (!signedIn()) {
      savePendingVote(pendingAction("put", guide, lang, parsed, hashes));
      if (window.AiAccess && window.AiAccess.feedback && window.AiAccess.feedback.signIn) window.AiAccess.feedback.signIn();
      else if (window.AiAccess && window.AiAccess.open) window.AiAccess.open("signin");
      return;
    }
    var gk = guide + "|" + lang;
    if (btn.getAttribute("aria-disabled") === "true") return;
    var token = voteOpGate.tryBegin(gk);
    if (token == null) return;
    var previous = box.getAttribute("data-ai-voted") || "";
    var withdraw = btn.getAttribute("aria-pressed") === "true";
    // This explicit action supersedes any action still pending for this guide+language (a copy that
    // storage refuses to delete is marked consumed by its ID).
    dropPendingFor(guide, lang);
    setVoteBusy(box, true);
    var applied = false, superseded = false;
    var baseRev = voteRevs[gk];
    try {
      var r = null;
      if (!validRev(baseRev) && voteRevsSupported !== false) {
        // This page has not seen the rev (e.g. its /mine failed): read it, so the mutation is a compare-and-swap.
        var own = await fetchOwnVote(guide, lang, [box]);
        if (!voteOpGate.isCurrent(gk, token)) return;
        if (!own.ok) {
          if (own.res.unavailable || own.res.status === 401) r = own.res;
          else throw new Error("status " + own.res.status);
        } else {
          learnRev(gk, own.rev);
          baseRev = own.rev;
        }
      }
      if (!r) {
        r = withdraw
          ? await variantFetch("DELETE", deleteVotePath(guide, lang, baseRev))
          : await variantFetch("POST", "/guide-votes", putVoteBody(variantPageId(), guide, lang,
              parsed.choice, parsed.strength, hashes, baseRev));
      }
      if (!voteOpGate.isCurrent(gk, token)) return;
      if (r.unavailable) {
        voteToast("Abstimmung derzeit nicht verfügbar");
        setVoteState(box, previous);
        return;
      }
      if (r.status === 401 && window.AiAccess && window.AiAccess.feedback) {
        savePendingVote(pendingAction(withdraw ? "delete" : "put", guide, lang, parsed, hashes));
        window.AiAccess.feedback.signIn();
        setVoteState(box, previous);
        return;
      }
      if (staleRev(r)) {
        // The vote changed elsewhere since this page read it: show the current state, no error.
        // The next action uses the fresh rev; /mine is re-read once the lock is released.
        if (voteOpGate.commit(gk, token)) {
          superseded = true;
          learnRev(gk, r.json.rev);
          applyServerVote(box, gk, r.json.vote || null);
          voteToast("Die Stimme wurde inzwischen an anderer Stelle geändert; der aktuelle Stand wird angezeigt.");
        }
        return;
      }
      if (r.status !== 200) throw new Error("status " + r.status);
      learnRev(gk, r.json && r.json.rev);
      if (r.json && validRev(r.json.rev)) voteRevsSupported = true;
      var confirmRead = issueVoteRead();
      var mine = await variantFetch("GET", "/guide-votes/mine?page=" + encodeURIComponent(variantPageId()) + currentHashQuery([box]));
      if (!voteOpGate.isCurrent(gk, token) || !voteOpGate.commit(gk, token)) return;
      applied = true;
      if (voteReadCurrent(confirmRead)) {
        if (!mine.unavailable && mine.status === 200 && mine.json) {
          var found = null;
          (mine.json.votes || []).forEach(function (v) {
            if (v.guide + "|" + v.lang === gk) found = v;
          });
          if (mine.json.revs && validRev(mine.json.revs[gk])) learnRev(gk, mine.json.revs[gk]);
          else if (found) learnRev(gk, found.rev);
          applyServerVote(box, gk, found);
        } else if (withdraw || (r.json && r.json.deleted)) {
          applyServerVote(box, gk, null);
        } else {
          applyServerVote(box, gk, (r.json && r.json.vote) || parsed.voteKey);
        }
      }
      notifyVoteChanged(guide, lang);
      if (window.AiAccess && window.AiAccess.toast) window.AiAccess.toast(T(withdraw ? "Stimme zurücknehmen" : "Stimme gespeichert."));
    } catch (e) {
      if (voteOpGate.isCurrent(gk, token)) {
        voteToast("Abstimmung fehlgeschlagen.");
        setVoteState(box, previous);
      }
    } finally {
      if (voteOpGate.isCurrent(gk, token)) {
        voteOpGate.end(gk, token);
        setVoteBusy(box, false);
        if (btn.focus) btn.focus({ preventScroll: true });
      }
    }
    if (applied || superseded || (reconcileQueued && !voteOpGate.busy())) {
      reconcileQueued = false;
      refreshVariantVotes(box.parentNode);
    }
  }
  function initGuideVariants(scope) {
    variantBoxes(scope).forEach(function (box) {
      normalizeVariantControls(box);
      setLayoutButtonState(box, false);
      var v = "";
      try { v = localStorage.getItem(variantStoreKey(box)) || ""; } catch (e) { v = ""; }
      if (v === "direct" || v === "translated") showGuideVariant(box, v, false, false);
    });
    refreshVariantVotes(scope);
    attachAbsoluteBars(scope);
  }
  function bindGuideVariants() {
    if (bindGuideVariants.done) { initGuideVariants(); return; }
    bindGuideVariants.done = true;
    initGuideVariants();
    document.addEventListener("click", function (e) {
      var absBtn = e.target.closest && e.target.closest("[data-absolute-value]");
      if (absBtn) { e.preventDefault(); castAbsoluteVote(absBtn); return; }
      var vote = e.target.closest && e.target.closest("[data-ai-variant-vote]");
      if (vote) { e.preventDefault(); castVariantVote(vote); return; }
      var layout = e.target.closest && e.target.closest("[data-ai-variant-layout]");
      if (layout) {
        e.preventDefault();
        var layoutBox = layout.closest(".ai-variants");
        var open = layoutBox.getAttribute("data-ai-variant-layout") !== "side-by-side";
        setGuideVariantLayout(layoutBox, open);
        var focusLayout = open ? layoutBox.querySelector(":scope > .ai-variant-compare-toolbar [data-ai-variant-layout]") :
          layoutBox.querySelector(":scope > .ai-variant:not([hidden]) [data-ai-variant-layout]");
        if (focusLayout) focusLayout.focus({ preventScroll: true });
        return;
      }
      var tog = e.target.closest && e.target.closest("[data-ai-variant-toggle]");
      if (!tog) return;
      var box = tog.closest(".ai-variants"), own = tog.closest(".ai-variant");
      if (!box) return;
      e.preventDefault();
      var cur = own ? own.getAttribute("data-ai-variant") :
        (box.getAttribute("data-ai-variant-cur") || box.getAttribute("data-ai-variant-default"));
      var go = e.target.closest("[data-ai-variant-go]");
      var next = go && go.getAttribute("data-ai-variant-go") !== cur ? go.getAttribute("data-ai-variant-go")
        : (cur === "direct" ? "translated" : "direct");
      showGuideVariant(box, next, true, true);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (e.target && e.target.closest && e.target.closest("[data-ai-variant-vote]")) return;
      if (e.target && e.target.closest && e.target.closest("[data-ai-variant-layout]")) return;
      var tog = e.target && e.target.closest && e.target.closest("[data-ai-variant-toggle]");
      if (!tog) return;
      var box = tog.closest(".ai-variants"), own = tog.closest(".ai-variant");
      if (!box) return;
      e.preventDefault();
      var cur = own ? own.getAttribute("data-ai-variant") :
        (box.getAttribute("data-ai-variant-cur") || box.getAttribute("data-ai-variant-default"));
      showGuideVariant(box, cur === "direct" ? "translated" : "direct", true, true);
    });
    window.addEventListener("resize", function () {
      variantBoxes().forEach(function (box) { scheduleGuideVariantAlignment(box); });
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
      variantBoxes().forEach(function (box) { scheduleGuideVariantAlignment(box); });
    });
    window.addEventListener("aiaccess-change", function () { refreshVariantVotes(); });
    window.addEventListener("autodocs:navigated", function () { initGuideVariants(); });
    try {
      if (typeof BroadcastChannel === "function") {
        voteChannel = new BroadcastChannel("autodocs-guide-votes");
        voteChannel.onmessage = function (ev) {
          var d = ev && ev.data;
          if (!d || d.type !== "changed" || !d.guide || !d.lang) return;
          signalRemoteVote();
        };
      }
    } catch (e) {}
    window.addEventListener("storage", function (e) {
      if (!e || e.key !== GUIDE_VOTE_CHANGED_KEY || !e.newValue) return;
      signalRemoteVote();
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") signalRemoteVote();
    });
    window.addEventListener("focus", function () { signalRemoteVote(); });
    // Closing the sign-in dialog without signing in drops the remembered vote.
    document.addEventListener("close", function (e) {
      var d = e.target;
      if (!d || !d.classList || !d.classList.contains("aia-dialog") || d.classList.contains("aia-sub")) return;
      if (!signedIn()) savePendingVote(null);
    }, true);
    // Escape does not reach the dialog's native cancel on these pages, so close it here.
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var dialogs = document.querySelectorAll("dialog.aia-dialog");
      for (var i = 0; i < dialogs.length; i++) {
        var d = dialogs[i];
        if (!d.open || d.classList.contains("aia-sub")) continue;
        try { d.close(); } catch (err) { /* already closed */ }
      }
    }, true);
  }
  window.autodocsGuideVariants = { show: showGuideVariant, pageId: variantPageId, refresh: refreshVariantVotes };
  if (typeof module !== "undefined" && module.exports) {
    module.exports._createVoteOpGate = createVoteOpGate;
    module.exports._validPendingVote = validPendingVote;
    module.exports._newPendingId = newPendingId;
    module.exports._legacyPendingId = legacyPendingId;
    module.exports._parseConsumedIds = parseConsumedIds;
    module.exports._addConsumedId = addConsumedId;
    module.exports._applyStandardsLinkRewrites = applyStandardsLinkRewrites;
    module.exports.truncateAtWord = truncateAtWord;
    module.exports._parseVoteKey = parseVoteKey;
    module.exports._putVoteBody = putVoteBody;
    module.exports._attachStrongVote = attachStrongVote;
    module.exports._buildAbsoluteBar = buildAbsoluteBar;
    module.exports._applyOwnAbsolute = applyOwnAbsolute;
    module.exports._ratingDialogSeed = ratingDialogSeed;
    module.exports._voteRev = function (gk) { return voteRevs[gk]; };
  }

  // Reiter „User Guide“ / „Implementer's Guide“ an Elementen (ARIA tablist, Klick + Pfeiltasten)
  function bindGuideTabs() {
    if (bindGuideTabs.done) return;
    bindGuideTabs.done = true;
    function activate(tab, focus) {
      var list = tab.closest('[role="tablist"]');
      if (!list) return;
      list.querySelectorAll('[role="tab"]').forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    }
    document.addEventListener("click", function (e) {
      var tab = e.target.closest && e.target.closest('.guide-tabs [role="tab"]');
      if (tab) activate(tab, false);
    });
    document.addEventListener("keydown", function (e) {
      var tab = e.target.closest && e.target.closest('.guide-tabs [role="tab"]');
      if (!tab) return;
      var tabs = Array.prototype.slice.call(tab.closest('[role="tablist"]').querySelectorAll('[role="tab"]'));
      var i = tabs.indexOf(tab), rtl = getComputedStyle(tab).direction === "rtl", next = -1;
      if (e.key === "ArrowRight") next = i + (rtl ? -1 : 1);
      else if (e.key === "ArrowLeft") next = i + (rtl ? 1 : -1);
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = tabs.length - 1;
      else return;
      e.preventDefault();
      activate(tabs[(next + tabs.length) % tabs.length], true);
    });
  }

  var DOSSIER_DATA_CACHE = {};
  var DOSSIER_MODAL_CACHE = {};
  function parseDossierPayload(root, d) {
    if (!d || typeof d !== "object") throw new Error("keine Daten");
    var items = Array.isArray(d["new"]) ? d["new"] : null;
    var used = Array.isArray(d.used) ? d.used : null;
    if (!items && !used) throw new Error("keine Daten");
    return { root: root, items: items || [], used: used || [] };
  }
  function fetchDossierDataJson(root, src, signal) {
    var url = root + (src || "");
    if (!url) return Promise.resolve(null);
    if (DOSSIER_DATA_CACHE[url]) return DOSSIER_DATA_CACHE[url];
    var init = signal ? { credentials: "same-origin", signal: signal, priority: "low" } : { credentials: "same-origin" };
    DOSSIER_DATA_CACHE[url] = fetch(url, init).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) { return parseDossierPayload(root, d); });
    DOSSIER_DATA_CACHE[url].catch(function () { delete DOSSIER_DATA_CACHE[url]; });
    return DOSSIER_DATA_CACHE[url];
  }
  function fetchDossierModalHtml(modalUrl, modalPath, signal) {
    if (DOSSIER_MODAL_CACHE[modalUrl]) return DOSSIER_MODAL_CACHE[modalUrl];
    var init = { credentials: "same-origin" };
    if (signal) { init.signal = signal; init.priority = "low"; }
    var req = fetch(modalUrl, init).then(function (res) {
      if (!res.ok) {
        var altUrl = "/dossier-data/" + modalPath;
        if (modalUrl !== altUrl && !modalUrl.endsWith(altUrl)) return fetch(altUrl, init);
        throw new Error("Status " + res.status);
      }
      return res;
    }).then(function (res) {
      if (!res.ok) throw new Error("Status " + res.status);
      return res.text();
    });
    DOSSIER_MODAL_CACHE[modalUrl] = req;
    req.catch(function () { delete DOSSIER_MODAL_CACHE[modalUrl]; });
    return req;
  }

  function bindSnippetCurationControls() {
    // Mehrere Kurations-Dialoge pro Seite (Namespace + eingebettete Klasse) tragen
    // dieselben festen IDs: zuerst im geöffneten Dialog suchen, dann seitenweit.
    function dScope() { return document.querySelector("dialog.dossier-modal[open]") || document; }
    // Gegenstand des geöffneten Dossiers (Klasse, Namespace, Modul …) statt eines festen Ersatzwerts
    function dossierSubject() {
      var m = document.querySelector("dialog.dossier-modal[open]");
      return m ? m.id.replace(/^dossier-modal-(?:impl-)?/, "") : "";
    }
    // Guide-Art des geöffneten Dossiers: „impl“ (Implementer's Guide) oder „user“ (Standard/Altdaten)
    function activeGuideKind() {
      var m = document.querySelector("dialog.dossier-modal[open]");
      if (!m) return "user";
      return (m.getAttribute("data-guide-kind") === "impl" || /^dossier-modal-impl-/.test(m.id)) ? "impl" : "user";
    }
    // Vote-Schlüssel nach (guide_kind, snippet_id): „user“ = unveränderte ID (Altdaten), „impl“ mit Präfix
    function voteKey(id, kind) { return (kind || activeGuideKind()) === "impl" ? "impl:" + id : id; }
    function dEl(id) {
      var m = document.querySelector("dialog.dossier-modal[open]");
      var hit = null;
      if (m && id) { try { hit = m.querySelector("#" + CSS.escape(id)); } catch (e) { hit = null; } }
      return hit || document.getElementById(id);
    }
    var VOTE_STORE = "ara-curation-snippet-votes-v1";
    var attachedDiscussionItems = new Set();
    // Aktive Suche/Filter: alle Treffer gehören zum Kontext der KI-Diskussion (einzeln abwählbar)
    var excludedHits = new Set(), lastFilterKey = "";
    function filterKey() {
      var sc = dScope(), q = sc.querySelector("#dossier-search-input");
      var k = sc.querySelector(".dossier-filter-pill[data-filter-kind].is-active");
      var st = sc.querySelector(".dossier-filter-pill[data-filter-status].is-active");
      return [(q && q.value.trim()) || "", k ? k.getAttribute("data-filter-kind") : "all", st ? st.getAttribute("data-filter-status") : "all"].join("\u0001");
    }
    function searchHits() {
      var key = filterKey();
      if (key === ["", "all", "all"].join("\u0001")) return [];
      return Array.prototype.filter.call(dScope().querySelectorAll(".snippet-card"), function (c) { return c.style.display !== "none"; })
        .map(function (c) { return c.getAttribute("data-snippet-id") || c.id; })
        .filter(function (id) { return id && !excludedHits.has(id) && !attachedDiscussionItems.has(id); });
    }
    function focusIds() { return Array.from(attachedDiscussionItems).concat(searchHits()); }
    function cardFor(id) {
      var sc = dScope();
      try { return sc.querySelector('.snippet-card[data-snippet-id="' + CSS.escape(id) + '"]') || sc.querySelector("#" + CSS.escape(id)); } catch (e) { return null; }
    }
    var selectedSnippetIds = new Set();
    var lastSelectedSnippetId = null;

    function getVisibleSnippetCards() {
      var cards = Array.from(document.querySelectorAll("#dossier-view-editor .snippet-card"));
      return cards.filter(function (c) {
        return c.style.display !== "none" && !c.hidden;
      });
    }

    function applySnippetRangeSelection(anchorId, targetId, selectState) {
      var visibleCards = getVisibleSnippetCards();
      var cardIds = visibleCards.map(function (c) { return c.getAttribute("data-snippet-id") || c.id; });
      var fromIdx = anchorId ? cardIds.indexOf(anchorId) : -1;
      var toIdx = cardIds.indexOf(targetId);
      if (toIdx === -1) return false;
      if (fromIdx === -1) fromIdx = 0;
      var start = Math.min(fromIdx, toIdx);
      var end = Math.max(fromIdx, toIdx);
      for (var i = start; i <= end; i++) {
        if (selectState) {
          selectedSnippetIds.add(cardIds[i]);
        } else {
          selectedSnippetIds.delete(cardIds[i]);
        }
      }
      lastSelectedSnippetId = targetId;
      updateSelectionUI();
      return true;
    }

    function updateSelectionUI() {
      var count = selectedSnippetIds.size;
      var selBar = dEl("dossier-selection-bar");
      var selCount = dEl("selection-count");
      var selLabel = dEl("selection-label");
      var bConfCount = dEl("batch-confirm-count");
      var bDismCount = dEl("batch-dismiss-count");
      var bDiscCount = dEl("batch-discuss-count");
      var editorView = dEl("dossier-view-editor");

      if (selBar) selBar.hidden = (count === 0);
      if (selCount) selCount.textContent = count;
      if (selLabel) selLabel.textContent = (count === 1 ? T("Element ausgewählt") : T("Elemente ausgewählt"));
      if (bConfCount) bConfCount.textContent = count;
      if (bDismCount) bDismCount.textContent = count;
      if (bDiscCount) bDiscCount.textContent = count;

      if (editorView) {
        editorView.classList.toggle("has-active-selection", count > 0);
      }

      dScope().querySelectorAll(".snippet-card").forEach(function (card) {
        var sId = card.getAttribute("data-snippet-id") || card.id;
        var isSelected = selectedSnippetIds.has(sId);
        card.classList.toggle("is-selected", isSelected);
        var cb = card.querySelector(".card-select-checkbox");
        if (cb) cb.checked = isSelected;
      });
    }

    function updatePromptTokenCount(modal) {
      modal = modal || document;
      var ta = modal.querySelector("#raw-prompt-textarea");
      var badge = modal.querySelector("#raw-prompt-tokens-badge");
      if (!ta || !badge) return;
      var text = ta.value || "";
      var approxTokens = Math.max(1, Math.round(text.length / 4));
      badge.textContent = T("~{n} Tokens", { n: approxTokens.toLocaleString() });
    }

    function switchDossierViewMode(targetMode, modal) {
      modal = modal || document;
      modal.querySelectorAll(".dossier-mode-tab").forEach(function (tab) {
        var isTarget = tab.getAttribute("data-view-mode") === targetMode;
        tab.classList.toggle("is-active", isTarget);
        tab.setAttribute("aria-selected", isTarget ? "true" : "false");
        tab.tabIndex = isTarget ? 0 : -1;
      });

      var promptView = modal.querySelector("#dossier-view-prompt") || modal.querySelector("#dossier-view-raw");
      var outputView = modal.querySelector("#dossier-view-output");
      var richView = modal.querySelector("#dossier-view-rich");
      var editorView = modal.querySelector("#dossier-view-editor");
      var chatToggleBtn = modal.querySelector("#btn-toggle-workbench-chat");

      var isPrompt = (targetMode === "prompt" || targetMode === "raw");
      var isOutput = (targetMode === "output" || targetMode === "diff");
      var isEditor = (targetMode === "editor");

      if (promptView) {
        promptView.hidden = !isPrompt;
        if (isPrompt) updatePromptTokenCount(modal);
      }
      if (outputView) {
        outputView.hidden = !isOutput;
        if (isOutput && typeof selectRawSubTab === "function" && typeof rawWorkbenchState !== "undefined") {
          selectRawSubTab(rawWorkbenchState.activeSubTab || "current");
        }
      }
      if (richView) richView.hidden = (targetMode !== "rich");
      if (editorView) editorView.hidden = !isEditor;

      if (chatToggleBtn) {
        chatToggleBtn.hidden = !isEditor;
      }
    }

    function bindDossierModeTabEnhancements() {
      document.querySelectorAll("dialog.dossier-modal .dossier-mode-switcher").forEach(function (switcher) {
        var modal = switcher.closest("dialog");
        if (!modal || switcher.getAttribute("data-mode-tabs-bound") === "1") return;
        switcher.setAttribute("data-mode-tabs-bound", "1");

        switcher.addEventListener("keydown", function (e) {
          var tabs = Array.from(switcher.querySelectorAll(".dossier-mode-tab"));
          if (!tabs.length) return;
          var activeIdx = tabs.findIndex(function (t) { return t.classList.contains("is-active"); });
          if (activeIdx < 0) activeIdx = 0;
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            var nextIdx = e.key === "ArrowRight" ? activeIdx + 1 : activeIdx - 1;
            if (nextIdx < 0) nextIdx = tabs.length - 1;
            if (nextIdx >= tabs.length) nextIdx = 0;
            var nextTab = tabs[nextIdx];
            var mode = nextTab.getAttribute("data-view-mode") || "raw";
            switchDossierViewMode(mode, modal);
            if (typeof nextTab.focus === "function") nextTab.focus();
          }
        });
      });

      document.addEventListener("dragstart", function (e) {
        if (e.target.closest(".subtab-controls") || e.target.closest("button") || e.target.closest("select")) return;
        var subTab = e.target.closest(".raw-subtab");
        if (!subTab || !subTab.closest("dialog.dossier-modal")) return;
        var tabId = subTab.getAttribute("data-subtab") || subTab.id.replace(/^subtab-/, "");
        if (!tabId) return;
        e.dataTransfer.setData("text/autodocs-raw-subtab", tabId);
        e.dataTransfer.effectAllowed = "link";
        subTab.classList.add("is-dragging");
      });

      document.addEventListener("dragend", function (e) {
        var subTab = e.target.closest(".raw-subtab");
        if (subTab) subTab.classList.remove("is-dragging");
      });

      document.addEventListener("dragover", function (e) {
        var dropTab = e.target.closest(".raw-subtab");
        if (!dropTab || !dropTab.closest("dialog.dossier-modal")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "link";
        dropTab.classList.add("is-drop-target");
      });

      document.addEventListener("dragleave", function (e) {
        var dropTab = e.target.closest(".raw-subtab");
        if (dropTab) dropTab.classList.remove("is-drop-target");
      });

      document.addEventListener("drop", function (e) {
        var dropTab = e.target.closest(".raw-subtab");
        if (!dropTab || !dropTab.closest("dialog.dossier-modal")) return;
        e.preventDefault();
        dropTab.classList.remove("is-drop-target");
        var sourceId = e.dataTransfer.getData("text/autodocs-raw-subtab");
        var targetId = dropTab.getAttribute("data-subtab") || dropTab.id.replace(/^subtab-/, "");
        if (!sourceId || !targetId || sourceId === targetId) return;
        if (typeof linkCompareTabs === "function") {
          linkCompareTabs(sourceId, targetId);
        } else if (typeof initiateCompare === "function") {
          initiateCompare(targetId);
        }
      });

      document.querySelectorAll(".raw-subtab").forEach(function (tab) {
        if (!tab.closest("dialog.dossier-modal")) return;
        if (tab.getAttribute("draggable") === "true") return;
        tab.setAttribute("draggable", "true");
        tab.setAttribute("title", (tab.getAttribute("title") || T("Vergleichsreiter")) + T(" — zum Verknüpfen auf anderen Reiter ziehen"));
      });
    }

    function loadVotes() {
      try {
        return JSON.parse(localStorage.getItem(VOTE_STORE) || "{}");
      } catch (e) {
        return {};
      }
    }

    function storeVote(snippetId, data, kind) {
      try {
        var votes = loadVotes(), gk = kind || activeGuideKind(), key = voteKey(snippetId, gk);
        votes[key] = Object.assign({}, votes[key] || {}, data, { guide_kind: gk });
        localStorage.setItem(VOTE_STORE, JSON.stringify(votes));
      } catch (e) {}
    }

    function contributionsStore() {
      if (window.ContributionsCore && typeof window.ContributionsCore.createStore === "function") {
        try { return window.ContributionsCore.createStore(window.localStorage); } catch (e) {}
      }
      return null;
    }

    function loadContributionEntries() {
      var st = contributionsStore();
      if (!st || typeof st.list !== "function") return [];
      try { return st.list() || []; } catch (e) { return []; }
    }

    function syncReviewBar() {
      var st = contributionsStore();
      var n = 0;
      if (st && typeof st.counts === "function") {
        try {
          var c = st.counts() || {};
          n = typeof c.total === "number" ? c.total : ((c.draft || 0) + (c.submitted || 0) + (c.draftCount || 0) + (c.submittedCount || 0));
        } catch (e) { n = 0; }
      }
      if (!n) n = loadContributionEntries().length;
      document.querySelectorAll("[data-review-count], [data-contributions-count]").forEach(function (e) { e.textContent = n; });
      document.querySelectorAll("[data-review-open], [data-contributions-open]").forEach(function (e) {
        e.classList.toggle("has-items", n > 0);
      });
      if (window.AutodocsContributions && typeof window.AutodocsContributions.update === "function") {
        try { window.AutodocsContributions.update(); } catch (e2) {}
      }
    }

    function updateSnippetBadges() {
      var localVotes = loadVotes(), esc = escapeHtmlDiff;
      dScope().querySelectorAll(".snippet-card[data-snippet-id]").forEach(function (card) {
        var sId = card.getAttribute("data-snippet-id");
        var record = localVotes[voteKey(sId)];
        var badge = card.querySelector('[data-badge-for="' + sId + '"]');
        var btnConfirm = card.querySelector('.curation-btn[data-action="confirm"][data-snippet="' + sId + '"]');
        var btnDismiss = card.querySelector('.curation-btn[data-action="dismiss"][data-snippet="' + sId + '"]');
        var btnDiscuss = card.querySelector('.curation-btn[data-action="discuss"][data-snippet="' + sId + '"]');

        var isInDiscussion = attachedDiscussionItems.has(sId);
        if (isInDiscussion) {
          card.classList.add("is-in-discussion");
          if (btnDiscuss) btnDiscuss.classList.add("is-active");
        } else {
          card.classList.remove("is-in-discussion");
          if (btnDiscuss) btnDiscuss.classList.remove("is-active");
        }

        if (!badge) return;

        if (isInDiscussion) {
          badge.className = "curation-status-pill status-in-discussion";
          badge.textContent = T("💬 In Diskussion");
          if (btnConfirm) btnConfirm.classList.remove("is-active");
          if (btnDismiss) btnDismiss.classList.remove("is-active");
        } else if (record && record.queued) {
          badge.className = "curation-status-pill status-queued";
          badge.innerHTML = '<span>' + esc(T("⏳ Im Review-Paket")) + '</span> <button type="button" class="btn-clear-badge" data-clear-badge-for="' + sId + '" title="' + esc(T("Aus Curation-Queue entfernen")) + '" aria-label="' + esc(T("Aus Curation-Queue entfernen")) + '">✕</button>';
          if (btnDismiss) btnDismiss.classList.add("is-active");
          if (btnConfirm) btnConfirm.classList.remove("is-active");
        } else if (record && record.vote === "justified_dismiss") {
          badge.className = "curation-status-pill status-justified-dismiss";
          badge.innerHTML = '<span>' + esc(T("👎 Begründet beanstandet ✓")) + '</span> <button type="button" class="btn-clear-badge" data-clear-badge-for="' + sId + '" title="' + esc(T("Beanstandung aufheben")) + '" aria-label="' + esc(T("Beanstandung aufheben")) + '">✕</button>';
          if (btnDismiss) btnDismiss.classList.add("is-active");
          if (btnConfirm) btnConfirm.classList.remove("is-active");
        } else if (record && record.vote === "justified_confirm") {
          badge.className = "curation-status-pill status-justified-confirm";
          badge.innerHTML = '<span>' + esc(T("👍 Begründet bestätigt ✓")) + '</span> <button type="button" class="btn-clear-badge" data-clear-badge-for="' + sId + '" title="' + esc(T("Bestätigung aufheben")) + '" aria-label="' + esc(T("Bestätigung aufheben")) + '">✕</button>';
          if (btnConfirm) btnConfirm.classList.add("is-active");
          if (btnDismiss) btnDismiss.classList.remove("is-active");
        } else if (record && record.vote === "confirm") {
          badge.className = "curation-status-pill status-confirmed";
          badge.innerHTML = '<span>' + esc(T("👍 Bestätigt ✓")) + '</span> <button type="button" class="btn-clear-badge" data-clear-badge-for="' + sId + '" title="' + esc(T("Bestätigung aufheben")) + '" aria-label="' + esc(T("Bestätigung aufheben")) + '">✕</button>';
          if (btnConfirm) btnConfirm.classList.add("is-active");
          if (btnDismiss) btnDismiss.classList.remove("is-active");
        } else if (record && record.vote === "dismiss") {
          badge.className = "curation-status-pill status-dismissed";
          badge.innerHTML = '<span>' + esc(T("👎 Beanstandet ✕")) + '</span> <button type="button" class="btn-clear-badge" data-clear-badge-for="' + sId + '" title="' + esc(T("Beanstandung aufheben")) + '" aria-label="' + esc(T("Beanstandung aufheben")) + '">✕</button>';
          if (btnDismiss) btnDismiss.classList.add("is-active");
          if (btnConfirm) btnConfirm.classList.remove("is-active");
        } else {
          badge.className = "curation-status-pill status-neutral";
          badge.textContent = T("Unbewertet");
          if (btnConfirm) btnConfirm.classList.remove("is-active");
          if (btnDismiss) btnDismiss.classList.remove("is-active");
        }
      });
      applyDossierFilters();
      updateSelectionUI();
    }

    // Eine Dossier-Karte (Record oder Beleg). Gemeinsamer Renderer für die Karten des Prompt-Kontexts
    // (hydratePromptContext) und die seit der Generierung zugeordneten Belege (hydrateCurrentContext);
    // Markup wie früher serverseitig in lib_curation_modal.py, damit Filter, Zähler, Abstimmung,
    // Auswahl und Diskussion unverändert greifen. c: id, title, sws, name, kind, chip, doc, docChip,
    // page, constituting, isNew, extraClass, bodyHtml.
    function dossierCardHtml(c) {
      var esc = escapeHtmlDiff;
      var id = esc(c.id);
      var cls = c.constituting ? "snippet-card constituting-card is-collapsed" : "snippet-card inbound-snippet-card is-collapsed";
      if (c.extraClass) cls += " " + c.extraClass;
      var attrs = ' id="' + id + '" data-snippet-id="' + id + '" data-sws="' + esc(c.sws || c.id) + '" data-doc="' + esc(c.doc || "") +
        (c.constituting ? "" : '" data-page="' + esc(String(c.page == null ? "" : c.page))) +
        '" data-name="' + esc(c.name || c.id) + '" data-kind="' + esc(c.kind || "inbound") + '"' +
        (c.constituting ? ' data-is-constituting="true"' : ' data-is-inbound="true"') + (c.isNew ? ' data-current-new="true"' : "");
      var confirmTitle = c.constituting ? T("Element bestätigen (Daumen hoch)") : T("Snippet bestätigen (Daumen hoch)");
      var dismissTitle = c.constituting ? T("Element beanstanden (Daumen runter)") : T("Snippet beanstanden (Daumen runter)");
      return '<div class="' + cls + '"' + attrs + '>' +
        '<div class="snippet-card-header" data-card-toggle="' + id + '" tabindex="0" role="button" aria-expanded="false" title="' + esc(T("Klicken zum Auf-/Zuklappen der Details")) + '">' +
        '<div class="snippet-card-summary"><span class="card-chevron" aria-hidden="true">▸</span>' +
        '<input type="checkbox" class="card-select-checkbox" data-select-card="' + id + '" title="' + esc(T("Element auswählen")) + '" aria-label="' + esc(T("Element {id} auswählen", { id: c.sws || c.id })) + '">' +
        '<strong class="snippet-title" title="' + esc(truncateAtWord(c.fullTitle || c.title || c.id, 600)) + '">' + esc(c.title || c.id) + '</strong>' +
        (c.constituting ? '<code class="snippet-sws">[' + esc(c.sws || c.id) + ']</code>' : "") +
        '<span class="chip-kind kind-' + esc(c.kind || "inbound") + '">' + esc((c.chip ? T(c.chip) : null) || c.kind || "inbound") + '</span>' +
        (c.isNew ? '<span class="chip-new" title="' + esc(T("Seit der letzten Generierung zugeordnet")) + '">' + esc(T("neu")) + '</span>' : "") +
        '<span class="chip-doc">' + esc(c.docChip || c.doc || "") + '</span></div>' +
        '<div class="snippet-card-header-actions"><div class="curation-status-box"><span class="curation-status-pill status-neutral" data-badge-for="' + id + '">' + esc(T("Unbewertet")) + '</span></div>' +
        '<div class="curation-btn-group" data-snippet-id="' + id + '">' +
        '<button type="button" class="curation-btn btn-confirm" data-action="confirm" data-snippet="' + id + '" title="' + esc(confirmTitle) + '"><span class="vote-icon">👍</span> <span class="vote-label">' + esc(T("Bestätigen")) + '</span></button>' +
        '<button type="button" class="curation-btn btn-dismiss" data-action="dismiss" data-snippet="' + id + '" title="' + esc(dismissTitle) + '"><span class="vote-icon">👎</span> <span class="vote-label">' + esc(T("Beanstanden")) + '</span></button>' +
        '<button type="button" class="curation-btn btn-discuss" data-action="discuss" data-snippet="' + id + '" title="' + esc(T("Mit KI diskutieren")) + '"><span class="vote-icon">💬</span> <span class="vote-label">' + esc(T("Mit KI diskutieren")) + '</span></button>' +
        '</div></div></div>' +
        '<div class="snippet-card-body">' + (c.bodyHtml || "") + '</div></div>';
    }

    var QUOTE_STYLE = "margin: 0 0 8px; padding: 8px 12px; background: #faf9f5; border-left: 3px solid #005f73; font-family: Georgia, serif; font-size: 0.95em; line-height: 1.45;";
    var FOOT_STYLE = "font-size: 0.78em; color: #888; display: flex; justify-content: space-between; margin-top: 6px;";

    // Karte nur im Arbeitsbereich der Liste zeigen. element.scrollIntoView() scrollt auch die umgebenden
    // Rahmen (Dialog, Dialogkörper: overflow hidden ist programmatisch scrollbar) und schob so den Kopf mit
    // Reitern und ✕ aus dem Bild (UX-Aufnahme 09.10.2026 21:45).
    function scrollCardIntoPane(card, block) {
      var pane = card && card.closest(".dossier-viewer-pane");
      if (!pane) return;
      var tb = pane.querySelector(".dossier-toolbar");
      var stuck = tb && window.getComputedStyle(tb).position === "sticky" ? tb.offsetHeight + 8 : 0;
      var pr = pane.getBoundingClientRect(), cr = card.getBoundingClientRect();
      var rel = pane.scrollTop + (cr.top - pr.top);
      if (block === "center") {
        pane.scrollTop = Math.max(0, rel - stuck - (pane.clientHeight - stuck - cr.height) / 2);
      } else if (typeof pane.scrollTo === "function") {
        pane.scrollTo({ top: Math.max(0, rel - stuck - 8), behavior: "smooth" });
      } else {
        pane.scrollTop = Math.max(0, rel - stuck - 8);
      }
    }
    // Rahmen des Dossiers scrollen nie: Verschiebungen durch Dritte (Anker, Fokus, Skripte) sofort zurücknehmen.
    document.addEventListener("scroll", function (e) {
      var el = e.target;
      if (el && el.nodeType === 1 && (el.scrollTop || el.scrollLeft) &&
          el.matches("dialog.dossier-modal, .dossier-modal-body, .dossier-view-mode, .dossier-workbench-layout")) {
        el.scrollTop = 0;
        el.scrollLeft = 0;
      }
    }, true);

    // Modul- und Cluster-Leitfäden: Die Karten stehen vollständig im Prompt-Payload (API-Elemente,
    // Requirements, Dokumentstellen). Ableitung wie lib_curation_modal.cards_from_payload; der
    // Generator setzt from_prompt nur, wenn beide Ableitungen übereinstimmen. Quelle ist der
    // ursprüngliche Prompttext (defaultValue), nicht eine Bearbeitung im Textfeld.
    function cardsFromPayload(modal) {
      var ta = modal.querySelector("#raw-prompt-textarea");
      var text = ta ? (ta.defaultValue || ta.value || "") : "";
      var user = text.split("=== USER PROMPT ===")[1] || "";
      // Payload beginnt mit „{“ am Zeilenanfang (wie lib_curation_modal._payload_from_prompt); Klammern in der
      // Titelzeile („struct Output {...}“) sind nicht sein Anfang
      var starts = [], re = /\n\{/g, mm;
      while ((mm = re.exec(user))) starts.push(mm.index + 1);
      var first = user.indexOf("{");
      if (first >= 0 && starts.indexOf(first) < 0) starts.push(first);
      var payload = {};
      for (var si = 0; si < starts.length; si++) {
        try { payload = JSON.parse(user.slice(starts[si])); break; } catch (err) { payload = {}; }
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) payload = {};
      var dec = document.createElement("textarea");
      function unesc(v) { dec.innerHTML = String(v == null ? "" : v); return dec.value; }
      var modDoc = String(payload.module || "AUTOSAR Specification").toUpperCase();
      var reqDoc = String(payload.module || payload.cluster || "AUTOSAR Specification").toUpperCase();
      var seen = new Set(), recs = [], inb = [];
      (payload.api_elemente || []).forEach(function (e) {
        var eid = e.id || e.element_id || "", name = e.name || eid;
        if (eid) seen.add(eid);
        recs.push({ i: eid || name, n: name, s: eid || name, k: e.kind || "function", d: modDoc, t: unesc(e.signature || name) });
      });
      // get(k, Standard) wie dict.get in Python: Standard nur bei fehlendem Schlüssel
      function get(o, k, dflt) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : dflt; }
      (payload.requirements || []).forEach(function (r) {
        var rid = get(r, "id", "");
        if (rid && seen.has(rid)) return;
        if (rid) seen.add(rid);
        recs.push({ i: rid, n: rid, s: rid, k: "requirement", d: reqDoc, t: unesc(get(r, "text", "")) });
      });
      // Dokument und Seite nur, wenn der Payload sie nennt (wie lib_curation_modal.inbound_name)
      (payload.dokumentstellen || []).forEach(function (ds) {
        var page = get(ds, "page", null), doc = ds.doc || "";
        inb.push({ i: get(ds, "id", "DS_01"), n: inboundName(doc, page), d: doc, p: page,
                   t: unesc(get(ds, "text", "")) });
      });
      return { records: recs, inbound: inb };
    }

    function inboundName(doc, page) {
      return (page == null || page === "") ? String(doc || "") : doc + ", " + T("S. {page}", { page: page });
    }
    // Dokument-Chip einer Belegkarte: „Dokument (S. 3)“ in der Sprache der Seite, ohne Seite nur das Dokument
    function docChipText(doc, page) {
      return (doc || "") + ((page == null || page === "") ? "" : " (" + T("S. {page}", { page: page }) + ")");
    }

    // Zusätze des Prompt-Kontexts (lib_curation_modal.build_dossier_modal_html): entfernte Inbound-Kopien
    // konstituierender Records ("deduped") und die Verweise, die der Leitfaden selbst setzt, ohne dass sie als
    // Record oder Beleg im Prompt stehen ("cited"). Die Zitate sind Modellausgabe, keine Belege: eigene Liste
    // ohne Abstimmung, mit Verweis auf die Record-Seite.
    function renderPromptContextExtras(modal, ctx) {
      var esc = escapeHtmlDiff;
      var snipBox = modal.querySelector(".snippets-container");
      if (!snipBox) return;
      var deduped = Array.isArray(ctx.deduped) ? ctx.deduped : [];
      if (deduped.length && !modal.querySelector(".dossier-dedupe-note")) {
        snipBox.insertAdjacentHTML("beforebegin", '<p class="dossier-dedupe-note" role="note">' +
          esc(T("Konstituierender Record nicht zusätzlich als Inbound-Beleg geführt: {ids}", { ids: deduped.join(", ") })) + '</p>');
      }
      var cited = Array.isArray(ctx.cited) ? ctx.cited : [];
      if (!cited.length || modal.querySelector(".dossier-cited-section")) return;
      var lang = (document.documentElement && document.documentElement.lang) || "de";
      var recBase = getRootBasePrefix() + ((lang && lang !== "root") ? lang + "/" : "") + "spec/record.html?id=";
      var items = cited.map(function (c) {
        var label, href = "";
        if (c.k === "docref") {
          label = docChipText(c.d || "", c.p);
        } else {
          label = "[" + c.i + "]";
          href = recBase + encodeURIComponent(c.i);
        }
        var where = c.m ? T("im Prompttext erwähnt, kein eigener Record oder Beleg") : T("nicht im Prompt");
        return '<li data-cited-id="' + esc(c.i) + '" data-cited-kind="' + esc(c.k || "requirement") + '">' +
          (href ? '<a class="cited-ref" href="' + esc(href) + '">' + esc(label) + '</a>' : '<span class="cited-ref">' + esc(label) + '</span>') +
          ' <span class="cited-where">' + esc(where) + '</span></li>';
      }).join("");
      snipBox.insertAdjacentHTML("afterend",
        '<section class="dossier-cited-section" aria-labelledby="' + esc(modal.id) + '-cited-title">' +
        '<h3 id="' + esc(modal.id) + '-cited-title">' + esc(T("Im Leitfaden zitiert (nicht als Record oder Beleg im Prompt) ({n})", { n: cited.length })) + '</h3>' +
        '<p class="dossier-section-desc">' + esc(T("Diese Verweise stammen aus dem generierten Text selbst. Sie sind keine Belege und standen nicht als Record oder Inbound-Beleg im Prompt.")) + '</p>' +
        '<ul class="dossier-cited-list">' + items + '</ul></section>');
    }

    // Karten des Prompt-Kontexts (konstituierende Records, Inbound-Belege des Prompts) liegen als
    // kompaktes JSON im Dossier (lib_curation_modal.py) und werden beim ersten Öffnen gerendert.
    function hydratePromptContext(modal) {
      if (!modal || modal.getAttribute("data-prompt-hydrated") === "1") return;
      var data = modal.querySelector("script.dossier-prompt-context");
      if (!data) return;
      modal.setAttribute("data-prompt-hydrated", "1");
      var ctx = {};
      try { ctx = JSON.parse(data.textContent || "{}"); } catch (err) { ctx = {}; }
      if (ctx.from_prompt) {
        var derived = cardsFromPayload(modal);
        derived.cited = ctx.cited;
        derived.deduped = ctx.deduped;
        ctx = derived;
      }
      var esc = escapeHtmlDiff;
      var recBox = modal.querySelector(".records-container");
      var snipBox = modal.querySelector(".snippets-container");
      var recs = ctx.records || [], inb = ctx.inbound || [];
      if (recBox && recs.length) {
        Array.prototype.forEach.call(recBox.querySelectorAll(":scope > p.dossier-hydrate-hint"), function (p) { p.remove(); });
        recBox.insertAdjacentHTML("beforeend", recs.map(function (o) {
          var sws = o.s || o.i, kind = o.k || "requirement", doc = o.d || "";
          return dossierCardHtml({
            id: o.i, title: o.n || o.i, sws: sws, name: o.n || o.i, kind: kind, doc: doc, constituting: true,
            bodyHtml: '<div style="display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 6px; margin-bottom: 8px;">' +
              '<div><strong>' + esc(doc) + '</strong> <span style="font-size: 0.85em; color: #666;">(<code>[' + esc(sws) + ']</code>)</span></div>' +
              '<div><span style="background: #e3f2fd; color: #0d47a1; padding: 2px 6px; border-radius: 3px; font-size: 0.8em; font-weight: bold;">' + esc(T("Konstituierend · {kind}", { kind: kind })) + '</span></div></div>' +
              '<blockquote style="' + QUOTE_STYLE + '"><div class="desc"><p>' + esc(o.t || "") + '</p></div></blockquote>' +
              '<div style="' + FOOT_STYLE + '"><span>' + esc(T("Eigenschaft:")) + ' <em>' + esc(T("Konstituierende Modul-Spezifikation")) + '</em></span><span>' + esc(T("Record-ID:")) + ' <code>' + esc(o.i) + '</code></span></div>'
          });
        }).join(""));
      }
      if (snipBox && inb.length) {
        Array.prototype.forEach.call(snipBox.querySelectorAll(":scope > p"), function (p) { p.remove(); });
        snipBox.insertAdjacentHTML("afterbegin", inb.map(function (o) {
          var page = o.p == null ? "" : String(o.p), doc = o.d || "";
          var name = o.n || inboundName(doc, page);
          return dossierCardHtml({
            id: o.i, title: cardTitle(o.t, name), fullTitle: o.t, sws: name, name: name, kind: "inbound", chip: "inbound", doc: doc, page: page,
            docChip: docChipText(doc, page),
            bodyHtml: '<blockquote class="snippet-fulltext" style="' + QUOTE_STYLE + '"><div class="desc"><p>' + esc(o.t || "") + '</p></div></blockquote>' +
              '<div style="' + FOOT_STYLE + '"><span>' + esc(T("Eigenschaft:")) + ' <em>' + esc(T("Inbound-Spezifikationsbeleg")) + '</em></span><span>ID: <code>' + esc(o.i) + '</code></span></div>'
          });
        }).join(""));
      }
      renderPromptContextExtras(modal, ctx);
      enrichDossierCards(modal);
      setTimeout(updateSnippetBadges, 0);
      watchUi(modal);
    }

    // Nachladedaten des Dialogs (lib_curation_modal.augment_dossiers): seit der Generierung zugeordnete Belege
    // mit Volltext und die Begründungen der Zuordnung liegen nicht in der Seite, sondern je Dialog in
    // dossier-data/<name>.json (sprachunabhängig, neben spec/ und static/). Die Seite trägt nur den Verweis
    // <script class="dossier-data-ref" data-root data-src="dossier-data/<name>.json?v=<hash>">; geholt wird
    // beim ersten Öffnen, je Adresse einmal. Ältere Seiten mit den Daten inline (dossier-current-context,
    // dossier-used-context) gehen weiter.
    function dossierDataRef(modal) {
      return modal && modal.querySelector ? modal.querySelector("script.dossier-data-ref") : null;
    }
    function loadDossierData(modal) {
      var ref = dossierDataRef(modal);
      if (!ref) {
        var cur = modal.querySelector("script.dossier-current-context"), used = modal.querySelector("script.dossier-used-context");
        var parse = function (el) {
          if (!el) return [];
          try { var a = JSON.parse(el.textContent || "[]"); return Array.isArray(a) ? a : []; } catch (err) { return []; }
        };
        if (!cur && !used) return Promise.resolve(null);
        return Promise.resolve({ root: (cur || used).getAttribute("data-root") || "", items: parse(cur), used: parse(used) });
      }
      var root = ref.getAttribute("data-root") || "";
      return fetchDossierDataJson(root, ref.getAttribute("data-src") || "");
    }

    // Lade- bzw. Fehlerhinweis über den Belegkarten (kein <p>: die Platzhalter-Absätze des Containers
    // werden beim Rendern entfernt)
    function dossierDataStatus(modal, state) {
      var box = modal.querySelector(".snippets-container");
      var el = modal.querySelector(".dossier-data-status");
      if (!state) { if (el) el.remove(); return; }
      if (!box) return;
      if (!el) {
        el = document.createElement("div");
        el.className = "dossier-data-status";
        el.setAttribute("role", "status");
        box.insertAdjacentElement("beforebegin", el);
      }
      el.setAttribute("data-state", state);
      el.textContent = "";
      if (state === "loading") {
        el.textContent = T("Zuordnungsdaten werden geladen…");
        return;
      }
      el.appendChild(document.createTextNode(T("Zuordnungsdaten konnten nicht geladen werden (Begründungen, Volltexte, seit der Generierung zugeordnete Belege).") + " "));
      var b = document.createElement("button");
      b.type = "button"; b.className = "curation-btn"; b.setAttribute("data-dossier-data-retry", "");
      b.textContent = T("Erneut versuchen");
      el.appendChild(b);
    }

    // Öffnen des Dossiers: Karten des Prompts sofort, Nachladedaten asynchron. Liefert ein Promise, das nach
    // dem Rendern erfüllt ist (auch bei Fehlschlag: dann steht der Hinweis im Dialog, _assignMap.failed).
    function hydrateCurrentContext(modal) {
      if (!modal || !modal.getAttribute) return Promise.resolve();
      hydratePromptContext(modal);
      if (modal._dossierData) return modal._dossierData;
      var hasRef = !!dossierDataRef(modal);
      if (hasRef) dossierDataStatus(modal, "loading");
      var p = loadDossierData(modal).then(function (data) {
        dossierDataStatus(modal, null);
        var retry = modal._assignMap && modal._assignMap.failed;
        modal._assignMap = { items: {}, root: data ? data.root : null };
        if (data) {
          data.used.concat(data.items).forEach(function (it) {
            if (it && it.id) modal._assignMap.items[it.id] = Object.assign(modal._assignMap.items[it.id] || {}, it);
          });
          appendCurrentCards(modal, data.items, data.root);
        }
        if (retry) resetFailedCards(modal);
        enrichDossierCards(modal);
      }, function () {
        modal._dossierData = null;      // erneuter Versuch möglich (Knopf im Hinweis, erneutes Öffnen)
        var ref = dossierDataRef(modal);
        modal._assignMap = { items: {}, root: ref ? ref.getAttribute("data-root") || "" : null, failed: true };
        dossierDataStatus(modal, "error");
        enrichDossierCards(modal);
      });
      modal._dossierData = p;
      return p;
    }

    function appendCurrentCards(modal, items, root) {
      if (modal.getAttribute("data-current-hydrated") === "1") return;
      var box = modal.querySelector(".snippets-container");
      if (!box || !items || !items.length) return;
      modal.setAttribute("data-current-hydrated", "1");
      Array.prototype.forEach.call(box.querySelectorAll(":scope > p"), function (p) { p.remove(); });
      var esc = escapeHtmlDiff;
      var html = items.map(function (it) {
        var page = String(it.page || "");
        var kind = it.is_figure ? T("Schaubild") : "Snippet";
        // Beleg im Versions-Explorer des Sprachbaums der Seite
        var href = evidenceExplorerHref(root, it);
        var conf = typeof it.confidence === "number" ? " · " + T("Konfidenz {c}", { c: it.confidence.toFixed(2) }) : "";
        var targets = (it.targets || []).map(function (t) { return "<code>" + esc(t) + "</code>"; }).join(" ");
        // Volltext aus den Nachladedaten ("text"); ältere Seiten trugen nur den Auszug ("excerpt")
        var text = it.no_text ? "" : String(it.text || it.excerpt || "");
        return dossierCardHtml({
          id: it.id, title: cardTitle(text, it.id), fullTitle: text, sws: it.id, name: it.id, kind: "inbound", chip: kind,
          doc: it.doc || "", page: page, docChip: docChipText(it.doc || "", page),
          isNew: true, extraClass: "is-current-new",
          bodyHtml: (text
              ? '<blockquote class="current-excerpt snippet-fulltext"><div class="desc"><p>' + esc(text) + '</p></div></blockquote>'
              : '<p class="snippet-no-text">' + esc(it.is_figure ? T("Keine Bildunterschrift gespeichert.") : T("Kein Belegtext gespeichert.")) + '</p>') +
            '<div class="current-meta"><span>' + esc(it.relation || "") + conf + (targets ? " · " + esc(T("für")) + " " + targets : "") + '</span>' +
            '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(it.is_figure ? T("🔍 Schaubild öffnen") : T("🔍 Snippet öffnen")) + '</a></div>'
        });
      }).join("");
      box.insertAdjacentHTML("beforeend", html);
      setTimeout(updateSnippetBadges, 0);
    }

    // ---- Zuordnung eines Belegs: Begründung des Kontext-Verteilers und Volltext (lib_current_context.py) ----
    var ELLIPSIS_RE = /(?:…|\.\.\.)\s*$/;

    // Verweis auf einen Beleg: Versions-Explorer im Sprachbaum der Seite. Die Belegseiten außerhalb der
    // Sprachbäume sind abgelöst (generate_snippet_pages.py); ein Verweis dorthin verlor die Sprache der
    // Leserin (UX-Aufnahme 19.10.2026, 14:33).
    function evidenceExplorerHref(root, it) {
      var fig = it.is_figure || /^FIG-/.test(it.id || "");
      var lang = String(document.documentElement.lang || "").toLowerCase().split("-")[0];
      if (!/^[a-z]{2}$/.test(lang)) lang = "de";
      return (root || "") + lang + "/versions.html?tab=" + (fig ? "fig&fid=" : "snip&sid=") + encodeURIComponent(it.id || "");
    }

    // Kartentitel: Anfang des Belegtexts, an Wortgrenze, ohne die Anzeige mitten im Wort abzuschneiden;
    // der vollständige Text steht im aufgeklappten Beleg.
    function cardTitle(text, fallback) {
      var s = String(text || "").replace(/\s+/g, " ").trim().replace(ELLIPSIS_RE, "").trim();
      if (!s) return fallback;
      return truncateAtWord(s, 110);
    }

    function reasonLine(e) {
      var parts = [];
      if (typeof e.c === "number") parts.push(T("Konfidenz {c}", { c: e.c.toFixed(2) }));
      if (e.rel) parts.push(T("Beziehung {v}", { v: e.rel }));
      if (e.role) parts.push(T("Rolle {v}", { v: e.role }));
      if (e.m) parts.push(T("Methode {v}", { v: e.m }));
      if (e.mod) parts.push(T("Modell {v}", { v: e.mod }));
      if (e.rls && e.rls.length) parts.push(T("Release {v}", { v: e.rls.join(", ") }));
      return parts.join(" · ");
    }

    // Begründung(en) der Zuordnung: Kopfzeile (erste Begründung vollständig) und Abschnitt im Karteninhalt.
    // why: Zuordnungen zu den Records des Dossiers; also: Zuordnungen desselben Belegs zu anderen Elementen
    // (nur, wenn es zu den Records keine Begründung gibt); sr: Begründung des Snippet-Speichers.
    function assignmentParts(info) {
      var esc = escapeHtmlDiff;
      info = info || {};
      var why = info.why || [], also = info.also || [];
      var direct = why.filter(function (e) { return e.r; });
      var others = also.filter(function (e) { return e.r; });
      var none = T("keine Begründung gespeichert");
      function codes(list) { return (list || []).map(function (x) { return "<code>" + esc(x) + "</code>"; }).join(" "); }
      function headLine(label, e, withTargets, extra) {
        var meta = reasonLine(e);
        if (withTargets && e.t && e.t.length) meta = T("für") + " " + e.t.join(", ") + (meta ? " · " + meta : "");
        var h = '<span class="why-label">' + esc(label) + '</span> <span class="why-text desc">' + esc(e.r) + '</span>';
        if (meta) h += ' <span class="why-meta">(' + esc(meta) + ')</span>';
        return h + (extra || "");
      }
      var head;
      if (direct.length) {
        head = headLine(T("Begründung:"), direct[0], false,
          direct.length > 1 ? ' <span class="why-more">' + esc(T("+{n} weitere Begründungen", { n: direct.length - 1 })) + '</span>' : "");
      } else if (others.length) {
        head = headLine(T("Begründung zu anderen Elementen:"), others[0], true,
          others.length > 1 ? ' <span class="why-more">' + esc(T("+{n} weitere Begründungen", { n: others.length - 1 })) + '</span>' : "");
      } else if (info.sr) {
        head = '<span class="why-label">' + esc(T("Begründung:")) + '</span> <span class="why-text desc">' + esc(info.sr) + '</span> ' +
          '<span class="why-meta">(' + esc(T("aus dem Snippet-Speicher")) + ')</span>';
      } else {
        head = '<span class="why-label">' + esc(T("Begründung:")) + '</span> <span class="why-none">' + esc(none) + '</span>';
      }
      function li(e) {
        var targets = codes(e.t), meta2 = reasonLine(e);
        return '<li>' +
          (e.r ? '<span class="assign-reason desc">' + esc(e.r) + '</span>' : '<span class="why-none">' + esc(none) + '</span>') +
          '<span class="assign-meta">' + (targets ? esc(T("für")) + " " + targets : "") +
          (targets && meta2 ? " · " : "") + esc(meta2) + '</span></li>';
      }
      var body = "";
      if (why.length) body += '<ul>' + why.map(li).join("") + '</ul>';
      if (also.length) {
        body += (why.length ? '<div class="assign-sub-title">' + esc(T("Weitere Zuordnungen dieses Belegs (andere Elemente)")) + '</div>' : "") +
          '<ul>' + also.map(li).join("") + '</ul>';
      }
      if (!why.length && !also.length && info.sr) {
        body += '<ul><li><span class="assign-reason desc">' + esc(info.sr) + '</span><span class="assign-meta">' +
          esc(T("aus dem Snippet-Speicher; kein Zuordnungseintrag je Element")) + '</span></li></ul>';
      }
      if (!body) {
        body = '<ul><li><span class="why-none">' + esc(none) + '</span><span class="assign-meta">' +
          esc(T("Kein Zuordnungseintrag mit Begründung im Kontext-Verteiler.")) + '</span></li></ul>';
      }
      var section = '<section class="snippet-assign"><div class="assign-title">' + esc(T("Begründung der Zuordnung")) +
        ' <span class="assign-sub">' + esc(T("(Kontext-Verteiler)")) + '</span></div>' + body + '</section>';
      return { head: '<div class="snippet-card-why">' + head + '</div>', section: section };
    }

    // Zuordnungsdaten eines Dossiers je Kennung (Belege des Prompts und seit der Generierung zugeordnete),
    // gesetzt von hydrateCurrentContext. null, solange die Nachladedaten noch nicht da sind; Seiten ohne
    // Verweis (Daten inline oder keine) bekommen die Karte sofort.
    function assignmentMap(modal) {
      if (modal._assignMap) return modal._assignMap;
      if (dossierDataRef(modal)) return null;
      var map = {}, root = null;
      ["script.dossier-used-context", "script.dossier-current-context"].forEach(function (sel) {
        var s = modal.querySelector(sel);
        if (!s) return;
        if (root === null) root = s.getAttribute("data-root");
        var arr = [];
        try { arr = JSON.parse(s.textContent || "[]"); } catch (err) { arr = []; }
        (Array.isArray(arr) ? arr : []).forEach(function (it) { if (it && it.id) map[it.id] = Object.assign(map[it.id] || {}, it); });
      });
      modal._assignMap = { items: map, root: root };
      return modal._assignMap;
    }

    function setQuoteText(quote, txt) {
      var p = quote.querySelector("p");
      if (!p) { quote.textContent = ""; p = document.createElement("p"); var d = document.createElement("div"); d.className = "desc"; d.appendChild(p); quote.appendChild(d); }
      p.textContent = txt;
    }

    function fullTextNoteText(n) {
      // Der Miner schneidet Abschnitte bei 1500 Zeichen ab (inbound_snippet_miner.MAX_SECTION_CHARS)
      return n >= 1499
        ? T("Volltext aus dem Speicher ({n} Zeichen); der Miner begrenzt Abschnitte auf 1500 Zeichen, die Fundstelle kann länger sein.", { n: n })
        : T("Volltext ({n} Zeichen)", { n: n });
    }

    // Karten, die ohne Nachladedaten ergänzt wurden, nach erfolgreichem erneutem Laden zurücksetzen
    function resetFailedCards(modal) {
      Array.prototype.forEach.call(modal.querySelectorAll('.snippet-card[data-assign-done="failed"]'), function (card) {
        Array.prototype.forEach.call(card.querySelectorAll(".snippet-card-why, .snippet-assign"), function (el) { el.remove(); });
        if (card.getAttribute("data-fulltext") !== "full") {
          Array.prototype.forEach.call(card.querySelectorAll(".snippet-fulltext-note"), function (el) { el.remove(); });
          card.removeAttribute("data-fulltext");
        }
        card.removeAttribute("data-assign-done");
      });
    }

    // Karten der Belege ergänzen (einmal je Karte): Begründung in der Kopfzeile, Abschnitt "Begründung der
    // Zuordnung" und Volltext (aus den Nachladedaten; nur ersatzweise aus den Packs des Versions-Explorers).
    function enrichDossierCards(modal) {
      if (!modal) return;
      var am = assignmentMap(modal);
      if (!am) return;              // Nachladedaten unterwegs: hydrateCurrentContext ergänzt danach
      var esc = escapeHtmlDiff;
      var cards = modal.querySelectorAll(".snippet-card[data-is-inbound]:not([data-assign-done])");
      Array.prototype.forEach.call(cards, function (card) {
        card.setAttribute("data-assign-done", am.failed ? "failed" : "1");
        var id = card.getAttribute("data-snippet-id") || card.id;
        var info = am.items[id] || {};
        var isFig = info.is_figure || /^FIG-/.test(id);
        var parts;
        if (am.failed) {
          // Ohne Nachladedaten nichts behaupten: weder „keine Begründung“ noch einen erfundenen Text
          var href0 = evidenceExplorerHref(am.root, { id: id, is_figure: isFig });
          parts = {
            head: '<div class="snippet-card-why"><span class="why-label">' + esc(T("Begründung:")) + '</span> <span class="why-none">' + esc(T("nicht geladen")) + '</span></div>',
            section: '<section class="snippet-assign" data-state="failed"><div class="assign-title">' + esc(T("Begründung der Zuordnung")) +
              ' <span class="assign-sub">' + esc(T("(Kontext-Verteiler)")) + '</span></div><ul><li><span class="why-none">' +
              esc(T("Zuordnungsdaten nicht geladen; die Belegseite zeigt den Beleg.")) + '</span> <a href="' + esc(href0) +
              '" target="_blank" rel="noopener">' + esc(T("Belegseite öffnen")) + '</a></li></ul></section>'
          };
        } else {
          parts = assignmentParts(info);
        }
        var summary = card.querySelector(".snippet-card-summary");
        if (summary) summary.insertAdjacentHTML("beforeend", parts.head);
        var body = card.querySelector(".snippet-card-body");
        if (body) body.insertAdjacentHTML("afterbegin", parts.section);
        var quote = body && body.querySelector("blockquote");
        if (quote) quote.classList.add("snippet-fulltext");
        if (!quote || card.getAttribute("data-fulltext") === "full") return;
        var text = quote.textContent;
        var shown = text.replace(ELLIPSIS_RE, "").replace(/\s+/g, " ").trim();
        var full = typeof info.text === "string" ? info.text : "";
        var note;
        if (full && full.length >= shown.length) {
          // Volltext aus den Nachladedaten
          if (full.length > shown.length) setQuoteText(quote, full);
          if (full.length > shown.length || full.length >= 1499) {
            card.setAttribute("data-fulltext", "full");
            note = document.createElement("div");
            note.className = "snippet-fulltext-note";
            note.textContent = fullTextNoteText(full.length);
            quote.insertAdjacentElement("afterend", note);
          }
          return;
        }
        // Ersatzweg: Text gekürzt und nicht in den Daten (z. B. Daten nicht geladen) → Wortlaut aus dem Pack des
        // Versions-Explorers beim Aufklappen
        var cutText = info.more || ELLIPSIS_RE.test(text);
        if (cutText && am.root !== null) {
          card.setAttribute("data-fulltext", "pending");
          card._fullTextSource = { root: am.root, id: id, isFig: isFig };
          card.setAttribute("data-evidence-href", evidenceExplorerHref(am.root, { id: id, is_figure: isFig }));
          note = document.createElement("div");
          note.className = "snippet-fulltext-note";
          note.textContent = info.more
            ? T("Auszug: {n} von {total} Zeichen", { n: shown.length, total: info.more })
            : T("Auszug – Volltext wird beim Aufklappen geladen");
          quote.insertAdjacentElement("afterend", note);
        }
      });
      watchFullText(modal);
      loadExpandedFullTexts(modal);
    }

    // Ersatzquelle des Volltexts: Einheiten und Kennungsroute (versions/route/, versions/einheiten/) bzw.
    // Datensätze (versions/data/) über static/kshard.js und static/wortlaut.js, erst beim ersten Bedarf geladen.
    var WORTLAUT_SCRIPTS = null;
    function loadStaticScript(src, check, label) {
      if (check()) return Promise.resolve();
      return new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = src;
        s.onload = function () { if (check()) resolve(); else reject(new Error(label + " fehlt")); };
        s.onerror = function () { s.remove(); reject(new Error(label + " nicht geladen")); };
        document.head.appendChild(s);
      });
    }
    function wortlautReader(root) {
      if (window.KShard && window.Wortlaut) return Promise.resolve(window.Wortlaut);
      if (!WORTLAUT_SCRIPTS) {
        var base = (root || "") + "static/";
        WORTLAUT_SCRIPTS = Promise.all([
          loadStaticScript(base + "kshard.js", function () { return !!window.KShard; }, "kshard.js"),
          loadStaticScript(base + "wortlaut.js", function () { return !!window.Wortlaut; }, "wortlaut.js")
        ]).then(function () { return window.Wortlaut; });
        WORTLAUT_SCRIPTS.catch(function () { WORTLAUT_SCRIPTS = null; });
      }
      return WORTLAUT_SCRIPTS;
    }

    // Wortlaut einer Einheit oder eines Datensatzes (wie Versions-Explorer):
    // Detailtext (einschließlich text_on/tps_on über Wortlaut.unitText), sonst letztes Release (rv/rt oder versions).
    // Schaubilder: Bildunterschrift.
    function unitWording(rec, isFig, WL) {
      if (!rec || typeof rec !== "object") return "";
      var rd = rec.rd || {};
      var detailText = rec.text || rd.text;
      if (!isFig && !detailText && WL && typeof WL.unitText === "function" &&
          (rec.text_on != null || rec.tps_on != null || Array.isArray(rec.rt))) {
        detailText = WL.unitText(rec);
      }
      var txt = String((isFig ? rec.caption || rd.caption : detailText || rec.content) || "");
      if (!(isFig ? txt : detailText) && Array.isArray(rec.rv) && Array.isArray(rec.rt)) {
        var rows = rec.rv.filter(function (v) { return v && typeof rec.rt[v.t] === "string"; });
        var last = rows.length ? rec.rt[rows[rows.length - 1].t] : "";
        if (last.length > txt.length) txt = last;
      }
      if (!txt && !isFig && Array.isArray(rec.versions) && rec.versions.length) {
        var latest = rec.versions[rec.versions.length - 1];
        if (latest) txt = String((WL && typeof WL.shownContent === "function" ? WL.shownContent(latest) : latest.content) || "");
      }
      return txt.replace(/\s+/g, " ").trim();
    }

    // Wortlaut eines Belegs aus Einheiten/Route (sonst Datensatz), je Site-Wurzel und Kennung einmal geladen
    var FULLTEXT_CACHE = {};
    function fetchUnitWording(src) {
      var root = src.root || "";
      var key = root + "|" + src.id;
      if (!FULLTEXT_CACHE[key]) {
        FULLTEXT_CACHE[key] = wortlautReader(root).then(function (WL) {
          var ctx = WL.page(root);
          return WL.unitById(root, src.id, ctx).then(function (got) {
            return { rec: got && got.entry, WL: WL };
          }, function () {
            return WL.family(ctx, "data").getText(src.id + ".json").then(function (raw) {
              return WL.resolveRecord(JSON.parse(raw), ctx).then(function (rec) {
                return { rec: rec, WL: WL };
              });
            });
          });
        }).then(function (res) {
          var txt = unitWording(res.rec, src.isFig, res.WL);
          if (!txt) throw new Error("kein Wortlaut gefunden");
          return txt;
        });
        FULLTEXT_CACHE[key].catch(function () { delete FULLTEXT_CACHE[key]; });
      }
      return FULLTEXT_CACHE[key];
    }

    function loadFullText(card) {
      if (card.getAttribute("data-fulltext") !== "pending") return;
      var src = card._fullTextSource;
      if (!src) return;
      card.setAttribute("data-fulltext", "loading");
      var note = card.querySelector(".snippet-fulltext-note");
      var quote = card.querySelector(".snippet-fulltext");
      if (note) note.textContent = T("Volltext wird geladen…");
      fetchUnitWording(src).then(function (txt) {
        var shown = quote ? quote.textContent.replace(ELLIPSIS_RE, "").replace(/\s+/g, " ").trim() : "";
        // Volltext nur, wenn der geladene Wortlaut mindestens den Auszug umfasst; ein kürzerer Wortlaut ist kein Beleg dafür,
        // dass der Auszug vollständig war (nichts behaupten, was nicht geladen wurde)
        if (!quote || txt.length < shown.length || (txt.length === shown.length && txt !== shown)) {
          throw new Error("Wortlaut nicht länger als der Auszug");
        }
        setQuoteText(quote, txt);
        card.setAttribute("data-fulltext", "full");
        if (note) note.textContent = T("Volltext ({n} Zeichen)", { n: txt.length });
      }).catch(function () {
        card.setAttribute("data-fulltext", "error");
        if (note) {
          note.textContent = "";
          note.appendChild(document.createTextNode(T("Volltext konnte nicht geladen werden.") + " "));
          var a = document.createElement("a");
          a.href = card.getAttribute("data-evidence-href"); a.target = "_blank"; a.rel = "noopener";
          a.textContent = T("Belegseite öffnen");
          note.appendChild(a);
        }
      });
    }

    function loadExpandedFullTexts(modal) {
      Array.prototype.forEach.call(modal.querySelectorAll('.snippet-card.is-expanded[data-fulltext="pending"]'), loadFullText);
    }

    // Aufgeklappte Karten laden ihren Volltext nach (egal über welchen Weg sie aufgeklappt wurden)
    function watchFullText(modal) {
      if (modal._fullTextWatch || typeof MutationObserver === "undefined") return;
      modal._fullTextWatch = true;
      new MutationObserver(function (records) {
        records.forEach(function (r) {
          var el = r.target;
          if (el.classList && el.classList.contains("is-expanded") && el.getAttribute("data-fulltext") === "pending") loadFullText(el);
        });
      }).observe(modal, { subtree: true, attributes: true, attributeFilter: ["class"] });
    }
    window.autodocsHydrateDossier = hydrateCurrentContext;
    document.addEventListener("click", function (e) {
      var trig = e.target.closest("[data-dossier-target]");
      if (trig) hydrateCurrentContext(document.getElementById(trig.getAttribute("data-dossier-target")));
      var retry = e.target.closest("[data-dossier-data-retry]");
      if (retry) {
        e.preventDefault();
        var rm = retry.closest("dialog");
        if (rm && !rm._dossierData) hydrateCurrentContext(rm);
        return;
      }
      var show = e.target.closest("[data-dossier-show-new]");
      var regen = e.target.closest("[data-dossier-regen-new]");
      if (!show && !regen) return;
      e.preventDefault();
      var modal = (show || regen).closest("dialog");
      if (!modal) return;
      var editorTab = modal.querySelector('.dossier-mode-tab[data-view-mode="editor"]');
      if (editorTab) editorTab.click();
      if (regen) {
        var btn = modal.querySelector("#btn-regenerate-from-context");
        if (btn) btn.click();      // wartet selbst auf die Nachladedaten
        return;
      }
      // Neue Belege erst nach dem Laden der Nachladedaten zeigen (bei Fehlschlag steht der Hinweis da)
      hydrateCurrentContext(modal).then(function () {
        var pill = modal.querySelector('.dossier-filter-pill[data-filter-kind="inbound"]');
        if (pill) pill.click();
        var first = modal.querySelector(".snippet-card.is-current-new") || modal.querySelector(".dossier-data-status");
        if (first) scrollCardIntoPane(first, "center");
      });
    }, true);

    function applyDossierFilters() {
      var searchInput = dEl("dossier-search-input");
      var query = searchInput ? searchInput.value.trim().toLowerCase() : "";
      var clearBtn = dEl("btn-clear-dossier-search");
      if (clearBtn) clearBtn.hidden = (query.length === 0);

      var activeKindPill = dScope().querySelector(".dossier-filter-pill[data-filter-kind].is-active");
      var activeKind = activeKindPill ? activeKindPill.getAttribute("data-filter-kind") : "all";

      var activeStatusPill = dScope().querySelector(".dossier-filter-pill[data-filter-status].is-active");
      var activeStatus = activeStatusPill ? activeStatusPill.getAttribute("data-filter-status") : "all";

      var cards = dScope().querySelectorAll(".snippet-card");
      var totalCount = cards.length;
      var visibleCount = 0;
      var votes = loadVotes();

      cards.forEach(function (card) {
        var sId = card.getAttribute("data-snippet-id") || card.id;
        var kind = card.getAttribute("data-kind") || "";
        var isInbound = card.hasAttribute("data-is-inbound") || kind === "inbound";
        var isConstituting = card.hasAttribute("data-is-constituting");
        var name = (card.getAttribute("data-name") || "").toLowerCase();
        var sws = (card.getAttribute("data-sws") || "").toLowerCase();
        var doc = (card.getAttribute("data-doc") || "").toLowerCase();

        // 1. Kind filter
        var matchKind = true;
        if (activeKind === "inbound") {
          matchKind = isInbound;
        } else if (activeKind === "function") {
          matchKind = (kind === "function");
        } else if (activeKind === "type") {
          matchKind = (kind === "type");
        }

        // 2. Status filter
        var matchStatus = true;
        var currentStatus = "unrated";
        if (attachedDiscussionItems.has(sId)) {
          currentStatus = "in-discussion";
        } else {
          var v = votes[voteKey(sId)];
          if (v && v.queued) {
            currentStatus = "queued";
          } else if (v && (v.vote === "confirm" || v.vote === "justified_confirm")) {
            currentStatus = "confirmed";
          } else if (v && (v.vote === "dismiss" || v.vote === "justified_dismiss")) {
            currentStatus = "dismissed";
          } else {
            currentStatus = "unrated";
          }
        }

        if (activeStatus !== "all") {
          matchStatus = (currentStatus === activeStatus);
        }

        // 3. Search query filter
        var matchSearch = true;
        if (query.length > 0) {
          var cardText = (card.textContent || "").toLowerCase();
          matchSearch = (name.indexOf(query) !== -1 ||
                         sws.indexOf(query) !== -1 ||
                         doc.indexOf(query) !== -1 ||
                         sId.toLowerCase().indexOf(query) !== -1 ||
                         cardText.indexOf(query) !== -1);
        }

        var isVisible = matchKind && matchStatus && matchSearch;
        if (isVisible) {
          card.style.display = "";
          visibleCount++;
        } else {
          card.style.display = "none";
        }
      });

      var visibleCountEl = dEl("dossier-visible-count");
      if (visibleCountEl) {
        visibleCountEl.textContent = T("{shown} von {total} Elementen angezeigt", { shown: visibleCount, total: totalCount });
      }

      var resetBtn = dEl("btn-reset-dossier-filters");
      if (resetBtn) {
        var isFiltered = (activeKind !== "all" || activeStatus !== "all" || query.length > 0);
        resetBtn.hidden = !isFiltered;
      }
      var fk = filterKey();
      if (fk !== lastFilterKey) { lastFilterKey = fk; excludedHits.clear(); }
      renderAttachedChips();
    }

    function formatHitsLabel(q, count) {
      var query = (q || "").trim();
      var n = typeof count === "number" ? count : 0;
      if (n === 1) {
        return query ? T("🔍 „{q}“: 1 Treffer", { q: query }) : T("🔍 Filter: 1 Treffer");
      }
      return query ? T("🔍 „{q}“: {n} Treffer", { q: query, n: n }) : T("🔍 Filter: {n} Treffer", { n: n });
    }
    window.autodocsFormatHitsLabel = formatHitsLabel;

    function renderAttachedChips() {
      var chipsContainer = dEl("chat-attached-chips");
      var countBadge = dEl("chat-attached-count");
      var headerBadge = dEl("header-chat-badge");
      var clearBtn = dEl("btn-clear-attached");
      var hits = searchHits();
      var count = attachedDiscussionItems.size + hits.length;

      if (countBadge) {
        countBadge.textContent = count === 1 ? T("1 Element im Fokus") : T("{n} Elemente im Fokus", { n: count });
      }
      if (headerBadge) {
        headerBadge.textContent = count;
        headerBadge.hidden = count === 0;
      }
      if (clearBtn) {
        clearBtn.hidden = count === 0;
      }

      if (!chipsContainer) return;
      chipsContainer.innerHTML = "";

      if (count === 0) {
        var hint = document.createElement("span");
        hint.className = "chat-attached-empty-hint";
        hint.textContent = T("Kein Element im Fokus: bei einem Element „💬 Mit KI diskutieren“ wählen oder oben suchen bzw. filtern – alle Treffer gehen dann in die Diskussion ein.");
        chipsContainer.appendChild(hint);
        return;
      }
      // Gleichnamige Elemente (Überladungen) zusätzlich mit ihrer SWS-ID unterscheiden
      var seenNames = {};
      Array.from(attachedDiscussionItems).concat(hits).forEach(function (id) {
        var c = cardFor(id), n = c ? c.getAttribute("data-name") : id;
        seenNames[n] = (seenNames[n] || 0) + 1;
      });
      function chip(id, hit) {
        var card = cardFor(id);
        var name = card ? (card.getAttribute("data-name") || card.getAttribute("data-sws") || id) : id;
        var sws = card ? (card.getAttribute("data-sws") || "") : "";
        var label = escHtml(name) + (seenNames[name] > 1 && sws && sws !== name
          ? '<span class="chat-chip-sws">' + escHtml(sws.replace(/^SWS_[A-Z]+_/, "")) + "</span>" : "");
        var el = document.createElement("span");
        el.className = "chat-attached-chip" + (hit ? " is-hit" : "");
        el.innerHTML = '<button type="button" class="chat-chip-goto" data-item-id="' + escAttr(id) + '" title="' + escAttr(sws || id) + '"><code>' + label + "</code></button>"
          + '<button type="button" class="' + (hit ? "btn-detach-hit" : "btn-detach-item") + '" data-item-id="' + escAttr(id) + '" title="' + escAttr(T("Aus Diskussion entfernen")) + '">✕</button>';
        chipsContainer.appendChild(el);
      }
      attachedDiscussionItems.forEach(function (id) { chip(id, false); });
      if (hits.length) {
        var q = (dEl("dossier-search-input") || {}).value || "";
        var lab = document.createElement("span");
        lab.className = "chat-attached-hits-label";
        lab.textContent = formatHitsLabel(q, hits.length);
        chipsContainer.appendChild(lab);
        hits.forEach(function (id) { chip(id, true); });
      }
    }
    function escHtml(t) { return String(t).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
    function escAttr(t) { return escHtml(t).replace(/"/g, "&quot;"); }

    function appendDiscussionSystemNote(htmlText) {
      var thread = dEl("chat-pane-thread");
      if (!thread) return;
      var note = document.createElement("div");
      note.className = "chat-system-note";
      note.innerHTML = htmlText;
      thread.appendChild(note);
      thread.scrollTop = thread.scrollHeight;
    }

    function openDiscussionForItem(itemId) {
      var chatPane = dEl("dossier-chat-pane");
      var modal = chatPane ? chatPane.closest("dialog") : null;
      if (chatPane) {
        chatPane.hidden = false;
        if (modal) modal.classList.add("has-chat-open");
      }
      if (itemId) {
        if (!attachedDiscussionItems.has(itemId)) {
          attachedDiscussionItems.add(itemId);
          appendDiscussionSystemNote(T("Element <code>{id}</code> zur Diskussion hinzugefügt.", { id: itemId }));
        }
        var targetCard = cardFor(itemId);
        if (targetCard) {
          targetCard.classList.remove("is-collapsed");
          targetCard.classList.add("is-expanded");
          var header = targetCard.querySelector(".snippet-card-header");
          if (header) header.setAttribute("aria-expanded", "true");
        }
      }
      renderAttachedChips();
      updateSnippetBadges();
    }

    function toggleDiscussionItem(itemId) {
      var chatPane = dEl("dossier-chat-pane");
      var modal = chatPane ? chatPane.closest("dialog") : null;

      if (attachedDiscussionItems.has(itemId)) {
        if (chatPane && chatPane.hidden) {
          chatPane.hidden = false;
          if (modal) modal.classList.add("has-chat-open");
        } else {
          attachedDiscussionItems.delete(itemId);
          appendDiscussionSystemNote(T("Element <code>{id}</code> aus Diskussion entfernt.", { id: itemId }));
        }
      } else {
        attachedDiscussionItems.add(itemId);
        if (chatPane) {
          chatPane.hidden = false;
          if (modal) modal.classList.add("has-chat-open");
        }
        appendDiscussionSystemNote(T("Element <code>{id}</code> zur Diskussion hinzugefügt.", { id: itemId }));
        var targetCard = cardFor(itemId);
        if (targetCard) {
          targetCard.classList.remove("is-collapsed");
          targetCard.classList.add("is-expanded");
          var header = targetCard.querySelector(".snippet-card-header");
          if (header) header.setAttribute("aria-expanded", "true");
        }
      }
      renderAttachedChips();
      updateSnippetBadges();
    }

    // Server-side vote synchronization if available
    try {
      if (!localApiReachable()) throw new Error("kein lokaler Dienst");
      fetch(localApi("/api/curation/votes")).then(function (r) { return r.json(); }).then(function (data) {
        if (data && data.votes) {
          var local = loadVotes();
          Object.keys(data.votes).forEach(function (sid) {
            var v = data.votes[sid];
            if (!local[sid]) {
              if (v.is_dismissed || v.dismisses > 0) local[sid] = { vote: "dismiss" };
              else if (v.confirms > 0) local[sid] = { vote: "confirm" };
            }
          });
          try { localStorage.setItem(VOTE_STORE, JSON.stringify(local)); } catch (e) {}
          updateSnippetBadges();
        }
      }).catch(function () {});
    } catch (e) {}

    // --- Provenance Explorer Side-by-Side Diff Engine ---
    var lastPromptDiffData = null;
    var currentDiffViewMode = "side";

    function escapeHtmlDiff(str) {
      if (!str) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function formatHtmlLinesForDiff(htmlStr) {
      if (!htmlStr) return [];
      var norm = htmlStr
        .replace(/>\s*</g, ">\n<")
        .replace(/\r\n/g, "\n");
      var rawLines = norm.split("\n");
      var lines = [];
      for (var i = 0; i < rawLines.length; i++) {
        var l = rawLines[i].trim();
        if (!l) continue;
        if (l.length > 100 && !l.startsWith("<") && !l.endsWith(">")) {
          var sents = l.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ])/);
          for (var s = 0; s < sents.length; s++) {
            if (sents[s].trim()) lines.push(sents[s].trim());
          }
        } else {
          lines.push(l);
        }
      }
      return lines;
    }

    function getDiffOpcodes(a, b) {
      var m = a.length;
      var n = b.length;
      var dp = Array.from({ length: m + 1 }, function () { return new Int32Array(n + 1); });
      for (var i = 0; i < m; i++) {
        for (var j = 0; j < n; j++) {
          if (a[i] === b[j]) {
            dp[i + 1][j + 1] = dp[i][j] + 1;
          } else {
            dp[i + 1][j + 1] = Math.max(dp[i + 1][j], dp[i][j + 1]);
          }
        }
      }

      var iIdx = m;
      var jIdx = n;
      var rawEdits = [];

      while (iIdx > 0 || jIdx > 0) {
        if (iIdx > 0 && jIdx > 0 && a[iIdx - 1] === b[jIdx - 1]) {
          rawEdits.push({ type: "equal", aIdx: iIdx - 1, bIdx: jIdx - 1 });
          iIdx--;
          jIdx--;
        } else if (jIdx > 0 && (iIdx === 0 || dp[iIdx][jIdx - 1] >= dp[iIdx - 1][jIdx])) {
          rawEdits.push({ type: "insert", aIdx: iIdx, bIdx: jIdx - 1 });
          jIdx--;
        } else if (iIdx > 0 && (jIdx === 0 || dp[iIdx][jIdx - 1] < dp[iIdx - 1][jIdx])) {
          rawEdits.push({ type: "delete", aIdx: iIdx - 1, bIdx: jIdx });
          iIdx--;
        }
      }
      rawEdits.reverse();

      var opcodes = [];
      var idx = 0;
      while (idx < rawEdits.length) {
        var curType = rawEdits[idx].type;
        var startA = rawEdits[idx].aIdx;
        var startB = rawEdits[idx].bIdx;
        var endA = startA;
        var endB = startB;

        var k = idx;
        while (k < rawEdits.length && rawEdits[k].type === curType) {
          if (curType === "equal") {
            endA = rawEdits[k].aIdx + 1;
            endB = rawEdits[k].bIdx + 1;
          } else if (curType === "delete") {
            endA = rawEdits[k].aIdx + 1;
          } else if (curType === "insert") {
            endB = rawEdits[k].bIdx + 1;
          }
          k++;
        }
        opcodes.push([curType, startA, endA, startB, endB]);
        idx = k;
      }

      var merged = [];
      for (var mIdx = 0; mIdx < opcodes.length; mIdx++) {
        var curr = opcodes[mIdx];
        var next = opcodes[mIdx + 1];
        if (next && ((curr[0] === "delete" && next[0] === "insert") || (curr[0] === "insert" && next[0] === "delete"))) {
          var i1 = Math.min(curr[1], next[1]);
          var i2 = Math.max(curr[2], next[2]);
          var j1 = Math.min(curr[3], next[3]);
          var j2 = Math.max(curr[4], next[4]);
          merged.push(["replace", i1, i2, j1, j2]);
          mIdx++;
        } else {
          merged.push(curr);
        }
      }
      return merged;
    }

    function computeWordDiff(textA, textB) {
      var tokenRegex = /[<>\-]|[\w\u00C0-\u024F]+|[^\s\w\u00C0-\u024F<>\-]+|\s+/g;
      var tokensA = textA.match(tokenRegex) || [];
      var tokensB = textB.match(tokenRegex) || [];
      var opcodes = getDiffOpcodes(tokensA, tokensB);

      var outA = "";
      var outB = "";

      for (var w = 0; w < opcodes.length; w++) {
        var tag = opcodes[w][0];
        var i1 = opcodes[w][1];
        var i2 = opcodes[w][2];
        var j1 = opcodes[w][3];
        var j2 = opcodes[w][4];
        var subA = tokensA.slice(i1, i2).join("");
        var subB = tokensB.slice(j1, j2).join("");

        if (tag === "equal") {
          outA += escapeHtmlDiff(subA);
          outB += escapeHtmlDiff(subB);
        } else if (tag === "replace") {
          outA += subA.trim() ? '<del class="ve-word-deleted">' + escapeHtmlDiff(subA) + "</del>" : subA;
          outB += subB.trim() ? '<ins class="ve-word-added">' + escapeHtmlDiff(subB) + "</ins>" : subB;
        } else if (tag === "delete") {
          outA += subA.trim() ? '<del class="ve-word-deleted">' + escapeHtmlDiff(subA) + "</del>" : subA;
        } else if (tag === "insert") {
          outB += subB.trim() ? '<ins class="ve-word-added">' + escapeHtmlDiff(subB) + "</ins>" : subB;
        }
      }
      return [outA, outB];
    }

    function redrawPromptSvgConnectors() {
      var wrapper = dEl("prompt-diff-split-wrapper");
      var svg = dEl("prompt-diff-gutter-svg");
      var gutter = dEl("prompt-diff-split-gutter");
      if (!wrapper || !svg || !lastPromptDiffData || !lastPromptDiffData.aligned_blocks) return;

      var canvasWrap = (gutter && gutter.querySelector(".ve-gutter-canvas-wrap")) || gutter;
      if (canvasWrap) {
        var gH = canvasWrap.offsetHeight || (gutter ? gutter.offsetHeight : 0);
        if (gH > 0) {
          svg.setAttribute("height", gH);
          svg.style.height = gH + "px";
        }
      }

      var svgRect = svg.getBoundingClientRect();
      var W = 70;
      var blocks = lastPromptDiffData.aligned_blocks;
      var pathsHtml = "";

      blocks.forEach(function (b) {
        if (b.tag === "equal") return;

        var leftEl = wrapper.querySelector('#prompt-diff-pane-left [data-block-id="' + b.id + '"]');
        var rightEl = wrapper.querySelector('#prompt-diff-pane-right [data-block-id="' + b.id + '"]');
        if (!leftEl || !rightEl) return;

        var lRect = leftEl.getBoundingClientRect();
        var rRect = rightEl.getBoundingClientRect();

        var y1Top = lRect.top - svgRect.top;
        var y1Bot = (b.tag === "insert") ? y1Top : (lRect.bottom - svgRect.top);
        var y2Top = rRect.top - svgRect.top;
        var y2Bot = (b.tag === "delete") ? y2Top : (rRect.bottom - svgRect.top);

        var cp1x = W * 0.45;
        var cp2x = W * 0.55;

        var d = "";
        var cls = "ve-connector ";

        if (b.tag === "replace") {
          cls += "ve-connector-replace";
          d = "M 0 " + y1Top + " C " + cp1x + " " + y1Top + ", " + cp2x + " " + y2Top + ", " + W + " " + y2Top + " L " + W + " " + y2Bot + " C " + cp2x + " " + y2Bot + ", " + cp1x + " " + y1Bot + ", 0 " + y1Bot + " Z";
        } else if (b.tag === "delete") {
          cls += "ve-connector-delete";
          d = "M 0 " + y1Top + " C " + cp1x + " " + y1Top + ", " + cp2x + " " + y2Top + ", " + W + " " + y2Top + " L " + W + " " + y2Top + " C " + cp2x + " " + y2Top + ", " + cp1x + " " + y1Bot + ", 0 " + y1Bot + " Z";
        } else if (b.tag === "insert") {
          cls += "ve-connector-insert";
          d = "M 0 " + y1Top + " C " + cp1x + " " + y1Top + ", " + cp2x + " " + y2Top + ", " + W + " " + y2Top + " L " + W + " " + y2Bot + " C " + cp2x + " " + y2Bot + ", " + cp1x + " " + y1Top + ", 0 " + y1Top + " Z";
        }

        pathsHtml += '<path d="' + d + '" class="' + cls + '" data-connector-id="' + b.id + '"><title>' + b.tag.toUpperCase() + ': ' + b.id + '</title></path>';
      });

      svg.innerHTML = pathsHtml;

      svg.querySelectorAll(".ve-connector").forEach(function (path) {
        var id = path.dataset.connectorId;
        path.addEventListener("mouseenter", function () {
          wrapper.querySelectorAll('[data-block-id="' + id + '"]').forEach(function (b) { b.classList.add("is-hovered"); });
          path.classList.add("is-hovered");
        });
        path.addEventListener("mouseleave", function () {
          wrapper.querySelectorAll('[data-block-id="' + id + '"]').forEach(function (b) { b.classList.remove("is-hovered"); });
          path.classList.remove("is-hovered");
        });
        path.addEventListener("click", function () {
          if (wrapper._syncController && typeof wrapper._syncController.scrollToBlock === "function") {
            wrapper._syncController.scrollToBlock(id);
          }
        });
      });
    }

    function renderPromptUnifiedDiff(diffLines) {
      var uniEl = dEl("prompt-diff-unified");
      if (!uniEl) return;
      if (!diffLines || diffLines.length === 0) {
        uniEl.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--color-ink-muted);">' + escapeHtmlDiff(T("Beide Versionen sind inhaltlich identisch (keine Unterschiede).")) + '</div>';
        return;
      }
      var rowsHtml = diffLines.map(function (line) {
        var m = line.type === "added" ? "+" : (line.type === "deleted" ? "−" : " ");
        return '<div class="ve-diff-line ve-diff-' + line.type + '">' +
          '<span class="ve-diff-marker">' + m + '</span>' +
          '<span class="ve-diff-text">' + escapeHtmlDiff(line.text) + '</span>' +
        '</div>';
      }).join("");

      uniEl.innerHTML = '<div class="ve-unified-container">' + rowsHtml + '</div>';
    }

    function renderSideBySideDiff(originalHtml, generatedHtml, meta) {
      var bodyEl = dEl("raw-diff-body") || dEl("prompt-diff-body");
      var previewEl = dEl("prompt-diff-preview");
      var metaEl = dEl("prompt-diff-meta");
      if (!bodyEl) return;

      if (metaEl) {
        var dur = meta.duration_ms ? (meta.duration_ms / 1000).toFixed(1) + "s" : "";
        var prov = meta.provider || "Gemini";
        var m = meta.model || "gemini-3.8-flash-medium";
        metaEl.innerHTML = T(" · Provider: <strong>{prov}</strong> · Modell: <code>{model}</code> · Dauer: <strong>{dur}</strong>", { prov: escapeHtmlDiff(prov), model: escapeHtmlDiff(m), dur: dur });
      }

      if (previewEl) {
        previewEl.innerHTML = generatedHtml;
      }

      var linesA = formatHtmlLinesForDiff(originalHtml);
      var linesB = formatHtmlLinesForDiff(generatedHtml);
      var opcodes = getDiffOpcodes(linesA, linesB);

      var alignedBlocks = [];
      var diffLines = [];
      var blockIdx = 0;
      var changesCount = 0;

      for (var k = 0; k < opcodes.length; k++) {
        var tag = opcodes[k][0];
        var i1 = opcodes[k][1];
        var i2 = opcodes[k][2];
        var j1 = opcodes[k][3];
        var j2 = opcodes[k][4];

        var chunkA = linesA.slice(i1, i2);
        var chunkB = linesB.slice(j1, j2);
        var leftHtml = "";
        var rightHtml = "";

        if (tag === "equal") {
          leftHtml = escapeHtmlDiff(chunkA.join("\n"));
          rightHtml = escapeHtmlDiff(chunkB.join("\n"));
          for (var l = 0; l < chunkA.length; l++) {
            diffLines.push({ type: "unchanged", text: chunkA[l] });
          }
        } else if (tag === "replace") {
          changesCount++;
          var pair = computeWordDiff(chunkA.join("\n"), chunkB.join("\n"));
          leftHtml = pair[0];
          rightHtml = pair[1];
          for (var l = 0; l < chunkA.length; l++) diffLines.push({ type: "deleted", text: chunkA[l] });
          for (var l = 0; l < chunkB.length; l++) diffLines.push({ type: "added", text: chunkB[l] });
        } else if (tag === "delete") {
          changesCount++;
          leftHtml = escapeHtmlDiff(chunkA.join("\n"));
          for (var l = 0; l < chunkA.length; l++) diffLines.push({ type: "deleted", text: chunkA[l] });
        } else if (tag === "insert") {
          changesCount++;
          rightHtml = escapeHtmlDiff(chunkB.join("\n"));
          for (var l = 0; l < chunkB.length; l++) diffLines.push({ type: "added", text: chunkB[l] });
        }

        blockIdx++;
        alignedBlocks.push({
          id: "pb-" + blockIdx,
          tag: tag,
          left_lines: chunkA,
          right_lines: chunkB,
          left_html: leftHtml,
          right_html: rightHtml
        });
      }

      lastPromptDiffData = {
        aligned_blocks: alignedBlocks,
        diff_lines: diffLines,
        changesCount: changesCount
      };

      var leftBlocksHtml = "";
      var rightBlocksHtml = "";

      alignedBlocks.forEach(function (b) {
        var tag = b.tag;
        if (tag === "delete") {
          leftBlocksHtml += '<div class="ve-block ve-block-deleted" data-block-id="' + b.id + '" data-tag="delete">' + b.left_html + '</div>';
          rightBlocksHtml += '<div class="ve-block ve-block-anchor" data-block-id="' + b.id + '" data-tag="delete"></div>';
        } else if (tag === "replace") {
          leftBlocksHtml += '<div class="ve-block ve-block-replaced ve-block-left" data-block-id="' + b.id + '" data-tag="replace">' + b.left_html + '</div>';
          rightBlocksHtml += '<div class="ve-block ve-block-replaced ve-block-right" data-block-id="' + b.id + '" data-tag="replace">' + b.right_html + '</div>';
        } else if (tag === "equal") {
          leftBlocksHtml += '<div class="ve-block ve-block-equal" data-block-id="' + b.id + '" data-tag="equal">' + b.left_html + '</div>';
          rightBlocksHtml += '<div class="ve-block ve-block-equal" data-block-id="' + b.id + '" data-tag="equal">' + b.right_html + '</div>';
        } else if (tag === "insert") {
          leftBlocksHtml += '<div class="ve-block ve-block-anchor" data-block-id="' + b.id + '" data-tag="insert"></div>';
          rightBlocksHtml += '<div class="ve-block ve-block-added" data-block-id="' + b.id + '" data-tag="insert">' + b.right_html + '</div>';
        }
      });

      bodyEl.innerHTML = `
        <div class="ve-diff-summary-bar" style="margin-bottom:12px; font-size:0.85em; color:var(--color-ink-muted, #666); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <span>Unterschiede erkannt: <strong>${changesCount}</strong> geänderte, entfallene oder hinzugefügte Abschnitte.</span>
          <span style="font-size:0.8em; color:var(--color-ink-muted, #888);">💡 Hover über Abschnitte oder Verbindungsbänder hebt Korrespondenzen hervor</span>
        </div>
        <div class="ve-split-diff-wrapper" id="prompt-diff-split-wrapper">
          <div class="ve-split-columns" id="prompt-diff-split-columns">
            <div class="ve-split-pane ve-split-left" id="prompt-diff-pane-left-wrap">
              <div class="ve-split-header ve-header-left">
                <span>${(meta && meta.leftTitle) ? escapeHtmlDiff(meta.leftTitle) : "Bisheriger Stand (Ist-Zustand)"}</span>
                <span style="background:#e0f2fe; color:#0369a1; padding:2px 6px; border-radius:4px; font-size:0.75em; font-weight:700;">${(meta && meta.leftBadge) ? escapeHtmlDiff(meta.leftBadge) : "Basis"}</span>
              </div>
              <div class="ve-split-body" id="prompt-diff-pane-left">
                ${leftBlocksHtml || '<em style="color:#888;">(Kein bisheriges Fragment vorhanden)</em>'}
              </div>
            </div>

            <div class="ve-split-gutter" id="prompt-diff-split-gutter">
              <div class="ve-split-header ve-header-gutter">
                <span>Diff</span>
              </div>
              <div class="ve-gutter-canvas-wrap">
                <svg class="ve-gutter-svg" id="prompt-diff-gutter-svg" width="70" height="100%"></svg>
              </div>
            </div>

            <div class="ve-split-pane ve-split-right" id="prompt-diff-pane-right-wrap">
              <div class="ve-split-header ve-header-right">
                <span>${(meta && meta.rightTitle) ? escapeHtmlDiff(meta.rightTitle) : "Neuer Stand (KI-Ergebnis)"}</span>
                <span style="background:#dcfce7; color:#15803d; padding:2px 6px; border-radius:4px; font-size:0.75em; font-weight:700;">${(meta && meta.rightBadge) ? escapeHtmlDiff(meta.rightBadge) : "Vergleich"}</span>
              </div>
              <div class="ve-split-body" id="prompt-diff-pane-right">
                ${rightBlocksHtml || '<em style="color:#888;">(Keine Ausgabe erzeugt)</em>'}
              </div>
            </div>
          </div>
        </div>
      `;

      renderPromptUnifiedDiff(diffLines);

      // Synchronous Hover
      var wrapper = dEl("prompt-diff-split-wrapper");
      if (wrapper) {
        wrapper.querySelectorAll(".ve-block").forEach(function (el) {
          var id = el.dataset.blockId;
          el.addEventListener("mouseenter", function () {
            wrapper.querySelectorAll('[data-block-id="' + id + '"]').forEach(function (b) { b.classList.add("is-hovered"); });
            var path = wrapper.querySelector('path[data-connector-id="' + id + '"]');
            if (path) path.classList.add("is-hovered");
          });
          el.addEventListener("mouseleave", function () {
            wrapper.querySelectorAll('[data-block-id="' + id + '"]').forEach(function (b) { b.classList.remove("is-hovered"); });
            var path = wrapper.querySelector('path[data-connector-id="' + id + '"]');
            if (path) path.classList.remove("is-hovered");
          });
        });

        var paneLeft = dEl("prompt-diff-pane-left");
        var paneRight = dEl("prompt-diff-pane-right");
        initPromptPiecewiseSyncScroll(wrapper, paneLeft, paneRight, alignedBlocks, redrawPromptSvgConnectors);
      }
    }

    function initPromptPiecewiseSyncScroll(wrapper, paneLeft, paneRight, blocks, redrawFn) {
      if (!wrapper || !paneLeft || !paneRight || !blocks || blocks.length === 0) return;

      var blockLayouts = [];
      var cumV = [0];
      var V_total = 0;
      var globalS = 0;
      var isProgrammatic = false;

      function measureLayout() {
        blockLayouts = [];
        cumV = [0];
        var runningV = 0;

        for (var i = 0; i < blocks.length; i++) {
          var b = blocks[i];
          var elL = paneLeft.querySelector('[data-block-id="' + b.id + '"]');
          var elR = paneRight.querySelector('[data-block-id="' + b.id + '"]');

          var hL = (elL && b.tag !== "insert") ? elL.offsetHeight : 0;
          var topL = elL ? elL.offsetTop : (i > 0 ? blockLayouts[i - 1].botL : 0);
          var botL = topL + hL;

          var hR = (elR && b.tag !== "delete") ? elR.offsetHeight : 0;
          var topR = elR ? elR.offsetTop : (i > 0 ? blockLayouts[i - 1].botR : 0);
          var botR = topR + hR;

          var hV = Math.max(hL, hR);
          runningV += hV;
          cumV.push(runningV);

          blockLayouts.push({
            id: b.id,
            tag: b.tag,
            topL: topL, hL: hL, botL: botL,
            topR: topR, hR: hR, botR: botR,
            hV: hV,
            startV: cumV[i],
            endV: runningV
          });
        }

        V_total = runningV;
      }

      function getTargetsForS(S) {
        if (blockLayouts.length === 0) return { targetL: 0, targetR: 0 };
        if (S <= 0) return { targetL: 0, targetR: 0 };

        var k = 0;
        while (k < blockLayouts.length - 1 && S >= blockLayouts[k].endV) {
          k++;
        }

        var blk = blockLayouts[k];
        var offset = S - blk.startV;
        var t = blk.hV > 0 ? Math.min(1, Math.max(0, offset / blk.hV)) : 0;

        var targetL = blk.topL + t * blk.hL;
        var targetR = blk.topR + t * blk.hR;

        return { targetL: targetL, targetR: targetR };
      }

      function getSFromR(scrollTopR) {
        if (blockLayouts.length === 0) return 0;
        for (var i = 0; i < blockLayouts.length; i++) {
          var blk = blockLayouts[i];
          if (scrollTopR >= blk.topR && (scrollTopR < blk.botR || i === blockLayouts.length - 1)) {
            var t = blk.hR > 0 ? (scrollTopR - blk.topR) / blk.hR : 0;
            return blk.startV + t * blk.hV;
          }
        }
        return 0;
      }

      function getSFromL(scrollTopL) {
        if (blockLayouts.length === 0) return 0;
        for (var i = 0; i < blockLayouts.length; i++) {
          var blk = blockLayouts[i];
          if (scrollTopL >= blk.topL && (scrollTopL < blk.botL || i === blockLayouts.length - 1)) {
            var t = blk.hL > 0 ? (scrollTopL - blk.topL) / blk.hL : 0;
            return blk.startV + t * blk.hV;
          }
        }
        return 0;
      }

      function applyScroll(S) {
        var maxScrollL = Math.max(0, paneLeft.scrollHeight - paneLeft.clientHeight);
        var maxScrollR = Math.max(0, paneRight.scrollHeight - paneRight.clientHeight);
        var viewH = Math.min(paneLeft.clientHeight || 450, paneRight.clientHeight || 450);
        var maxS = Math.max(0, V_total - viewH);

        globalS = Math.max(0, Math.min(maxS, S));
        var targets = getTargetsForS(globalS);

        isProgrammatic = true;
        paneLeft.scrollTop = Math.min(maxScrollL, Math.max(0, targets.targetL));
        paneRight.scrollTop = Math.min(maxScrollR, Math.max(0, targets.targetR));

        if (redrawFn) redrawFn();
        requestAnimationFrame(function () { isProgrammatic = false; });
      }

      wrapper.addEventListener("wheel", function (e) {
        if (e.deltaY !== 0) {
          e.preventDefault();
          applyScroll(globalS + e.deltaY);
        }
      }, { passive: false });

      paneLeft.addEventListener("scroll", function () {
        if (isProgrammatic) return;
        var S = getSFromL(paneLeft.scrollTop);
        applyScroll(S);
      }, { passive: true });

      paneRight.addEventListener("scroll", function () {
        if (isProgrammatic) return;
        var S = getSFromR(paneRight.scrollTop);
        applyScroll(S);
      }, { passive: true });

      wrapper._syncController = {
        scrollToBlock: function (blockId) {
          var idx = -1;
          for (var i = 0; i < blockLayouts.length; i++) {
            if (blockLayouts[i].id === blockId) { idx = i; break; }
          }
          if (idx >= 0) {
            applyScroll(blockLayouts[idx].startV);
          }
        },
        applyScroll: applyScroll,
        measure: measureLayout
      };

      setTimeout(function () {
        measureLayout();
        applyScroll(0);
      }, 25);

      if (window.ResizeObserver) {
        var ro = new ResizeObserver(function () {
          measureLayout();
          if (redrawFn) redrawFn();
        });
        ro.observe(paneLeft);
        ro.observe(paneRight);
      }
    }

    window.addEventListener("resize", function () {
      if (currentDiffViewMode === "side") {
        redrawPromptSvgConnectors();
      }
    });

    // --- 3-Reiter-Konzept Plaintext Prompt, Aktueller Output & Vorschau ---
    var rawWorkbenchState = {
      activeSubTab: "prompt",
      compareSourceId: null,
      linkedSourceId: null,
      linkedTargetId: null,
      isCompareActive: false,
      nextPreviewSeq: 2,
      previews: {
        "preview-1": {
          id: "preview-1",
          seq: 1,
          state: "idle",
          model: "gemini-3.8-flash",
          effort: "medium",
          provider: "agy",
          modelNameDisplay: "Gemini 3.8 Flash (med)",
          abortController: null,
          timerInterval: null,
          startTime: 0,
          durationMs: 0,
          html: "",
          error: "",
          rawOutput: ""
        }
      }
    };

    function getRawTabShortTitle(tabId) {
      if (tabId === "prompt") return "Prompt";
      if (tabId === "current") return T("Aktueller Output");
      if (tabId && tabId.startsWith("preview-")) {
        var prev = rawWorkbenchState.previews[tabId];
        if (prev && prev.modelNameDisplay) {
          return T("Vorschau {n}", { n: prev.seq });
        }
        return T("Vorschau {n}", { n: tabId.replace("preview-", "") });
      }
      return tabId || "";
    }

    function getRawTabFullTitle(tabId) {
      if (tabId === "prompt") return "Plaintext Prompt";
      if (tabId === "current") return T("Aktueller Stand (Ist-Zustand)");
      if (tabId && tabId.startsWith("preview-")) {
        var prev = rawWorkbenchState.previews[tabId];
        if (prev && prev.modelNameDisplay) {
          return T("Vorschau ({name})", { name: prev.modelNameDisplay });
        }
        return T("Vorschau {n}", { n: tabId.replace("preview-", "") });
      }
      return tabId || "";
    }

    function getRawTabHtml(tabId) {
      if (tabId === "current") {
        var dataEl = dEl("raw-current-output-data");
        if (dataEl) return dataEl.textContent || "";
        var codeEl = dEl("raw-current-output-code");
        if (codeEl) return codeEl.textContent || "";
        return "";
      }
      if (tabId && tabId.startsWith("preview-")) {
        var prev = rawWorkbenchState.previews[tabId];
        return (prev && prev.html) ? prev.html : "";
      }
      return "";
    }

    function selectRawSubTab(tabId) {
      if (rawWorkbenchState.compareSourceId) {
        if (tabId === "prompt") {
          alert(T("Der Plaintext Prompt kann nur exklusiv angezeigt und nicht mit generiertem Output verglichen werden."));
          return;
        }
        if (tabId === rawWorkbenchState.compareSourceId) {
          cancelComparePick();
          return;
        }
        if (tabId.startsWith("preview-")) {
          var p = rawWorkbenchState.previews[tabId];
          if (!p || p.state !== "done") {
            alert(T("Diese Vorschau ist noch nicht fertig generiert."));
            return;
          }
        }
        linkCompareTabs(rawWorkbenchState.compareSourceId, tabId);
        return;
      }

      if (rawWorkbenchState.isCompareActive) {
        exitCompareMode();
      }

      if (tabId && tabId.startsWith("preview-") && !rawWorkbenchState.showOnly) {
        var prevItem = rawWorkbenchState.previews[tabId];
        if (prevItem && prevItem.state === "idle") {
          startPreviewGeneration(prevItem.seq);
          return;
        }
      }

      rawWorkbenchState.activeSubTab = tabId;

      document.querySelectorAll(".raw-subtab").forEach(function (tab) {
        var tId = tab.getAttribute("data-subtab");
        var isThis = (tId === tabId);
        tab.classList.toggle("is-active", isThis);
        tab.setAttribute("aria-selected", isThis ? "true" : "false");
      });

      var diffPane = dEl("raw-pane-compare-diff");
      if (diffPane) diffPane.style.display = "none";

      var panePrompt = dEl("raw-pane-prompt");
      var paneCurrent = dEl("raw-pane-current");

      if (panePrompt) panePrompt.style.display = (tabId === "prompt" ? "" : "none");
      if (paneCurrent) paneCurrent.style.display = (tabId === "current" ? "" : "none");

      document.querySelectorAll(".raw-pane-preview").forEach(function (pane) {
        var expectedId = "raw-pane-" + tabId;
        pane.style.display = (pane.id === expectedId ? "" : "none");
      });
    }

    function initiateCompare(sourceId) {
      if (sourceId === "prompt") {
        alert(T("Der Plaintext Prompt kann nur exklusiv angezeigt und nicht verglichen werden."));
        return;
      }
      if (rawWorkbenchState.compareSourceId === sourceId) {
        cancelComparePick();
        return;
      }
      if (rawWorkbenchState.isCompareActive) {
        exitCompareMode();
      }

      rawWorkbenchState.compareSourceId = sourceId;

      document.querySelectorAll(".raw-subtab").forEach(function (t) {
        t.classList.remove("is-compare-source");
        if (t.getAttribute("data-subtab") === sourceId) {
          t.classList.add("is-compare-source");
        }
      });

      var hintBar = dEl("raw-compare-hint-bar");
      var hintText = dEl("raw-compare-hint-text");
      if (hintBar) {
        hintBar.style.display = "flex";
        if (hintText) {
          hintText.textContent = T("💡 Basis gewählt: „{name}“. Klicke nun auf einen zweiten Reiter (z.B. Aktueller Output oder eine andere Vorschau), um den Side-by-Side-Vergleich zu öffnen.", { name: getRawTabFullTitle(sourceId) });
        }
      }
    }

    function cancelComparePick() {
      rawWorkbenchState.compareSourceId = null;
      document.querySelectorAll(".raw-subtab").forEach(function (t) {
        t.classList.remove("is-compare-source");
      });
      var hintBar = dEl("raw-compare-hint-bar");
      if (hintBar) hintBar.style.display = "none";
    }

    function linkCompareTabs(sourceId, targetId) {
      cancelComparePick();

      rawWorkbenchState.isCompareActive = true;
      rawWorkbenchState.linkedSourceId = sourceId;
      rawWorkbenchState.linkedTargetId = targetId;

      document.querySelectorAll(".raw-subtab").forEach(function (t) {
        var s = t.getAttribute("data-subtab");
        var isLinked = (s === sourceId || s === targetId);
        t.classList.toggle("is-compare-linked", isLinked);
      });

      var linkBadge = dEl("raw-tab-link-badge");
      var linkLabel = dEl("raw-tab-link-label");
      if (linkBadge) {
        linkBadge.style.display = "inline-flex";
        linkBadge.title = T("Vergleich aktiv: {a} ⇄ {b} (Klick kehrt zur Einzelansicht zurück)", { a: getRawTabShortTitle(sourceId), b: getRawTabShortTitle(targetId) });
      }
      if (linkLabel) {
        linkLabel.textContent = T("Verknüpft: {a} ⇄ {b}", { a: getRawTabShortTitle(sourceId), b: getRawTabShortTitle(targetId) });
      }

      var panePrompt = dEl("raw-pane-prompt");
      var paneCurrent = dEl("raw-pane-current");
      if (panePrompt) panePrompt.style.display = "none";
      if (paneCurrent) paneCurrent.style.display = "none";
      document.querySelectorAll(".raw-pane-preview").forEach(function (p) {
        p.style.display = "none";
      });

      var diffPane = dEl("raw-pane-compare-diff");
      if (diffPane) diffPane.style.display = "block";

      var tagLeft = dEl("diff-tag-left");
      var tagRight = dEl("diff-tag-right");
      if (tagLeft) tagLeft.textContent = T("Basis: {name}", { name: getRawTabShortTitle(sourceId) });
      if (tagRight) tagRight.textContent = T("Vergleich: {name}", { name: getRawTabShortTitle(targetId) });

      var leftHtml = getRawTabHtml(sourceId);
      var rightHtml = getRawTabHtml(targetId);
      renderSideBySideDiff(leftHtml, rightHtml, {
        leftTitle: getRawTabFullTitle(sourceId),
        rightTitle: getRawTabFullTitle(targetId),
        leftBadge: getRawTabShortTitle(sourceId),
        rightBadge: getRawTabShortTitle(targetId)
      });
      setTimeout(redrawPromptSvgConnectors, 30);
    }

    function exitCompareMode() {
      if (!rawWorkbenchState.isCompareActive) return;
      rawWorkbenchState.isCompareActive = false;
      var returnTab = rawWorkbenchState.linkedTargetId || rawWorkbenchState.linkedSourceId || "current";
      rawWorkbenchState.linkedSourceId = null;
      rawWorkbenchState.linkedTargetId = null;

      document.querySelectorAll(".raw-subtab").forEach(function (t) {
        t.classList.remove("is-compare-linked");
      });

      var linkBadge = dEl("raw-tab-link-badge");
      if (linkBadge) linkBadge.style.display = "none";

      var diffPane = dEl("raw-pane-compare-diff");
      if (diffPane) diffPane.style.display = "none";

      selectRawSubTab(returnTab);
    }

    // --- Modellwahl der Vorschau-Reiter ---
    // Die Liste kommt aus AiAccess.models(): lokale CLIs von _src/serve.py (jede gefundene CLI, die
    // /api/ai/execute_prompt ausführen kann: runnable), Projektkontingent und alle Modelle eigener Schlüssel und
    // Endpunkte, gruppiert nach Quelle. Ohne ai-access.js bleibt der statische Rückfall mit den lokalen
    // CLIs (gleiches Format wie lib_curation_modal.preview_controls_html).
    var PREVIEW_LOCAL_DEFAULTS = [
      { source: "local", provider: "agy", model: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
      { source: "local", provider: "cursor", model: "composer-2.5", label: "Cursor Composer 2.5" }
    ];
    var PREVIEW_EFFORT_RE = /-(low|medium|high|xhigh|max)$/;
    function previewText(key, fallback, arg) {
      var a = window.AiAccess, t = a && typeof a.text === "function" ? a.text(key, arg) : "";
      return t && t !== key ? t : String(fallback).replace("%s", arg == null ? "" : arg);
    }
    // Effort hat nur bei lokalen Gemini-Modellen über agy eine Bedeutung (wird Teil der Modell-ID).
    function previewEffortApplies(source, provider, model) {
      // Nur agy kodiert den Effort in der Modell-ID; die Gemini-CLI („gemini“) nimmt die ID unverändert.
      return source === "local" && (provider === "agy" || (!provider && /^gemini-/.test(model || "")));
    }
    function baseModelName(id) {
      return String(id || "").replace(/\s+\(\d+\)$/, "");
    }
    function previewOptionValue(m) { return m.source + "|" + m.provider + "|" + m.model; }
    function previewOptionLabel(m) {
      var label = String(m.label || m.model);
      if (previewEffortApplies(m.source, m.provider, m.model)) {
        label = label.replace(/\s*\((low|medium|high|xhigh|max)\)\s*$/i, "");
      }
      if (m.sources && m.sources.length > 1) {
        var via = m.source === "project" ? previewText("viaProject", "Projektkontingent") : previewText("viaKey", "eigener Schlüssel");
        label += " (" + via + ")";
      }
      return label;
    }
    function previewUsableModels() {
      var a = window.AiAccess;
      if (!a || typeof a.models !== "function") return null;
      return a.models().filter(function (m) {
        return m.source !== "local" || m.runnable !== false;
      });
    }
    function previewOptionHtml(m, selected) {
      return '<option value="' + escapeHtmlDiff(previewOptionValue(m)) + '" data-source="' + escapeHtmlDiff(m.source) +
        '" data-provider="' + escapeHtmlDiff(m.provider) + '" data-model="' + escapeHtmlDiff(m.model) + '"' +
        (selected ? " selected" : "") + ">" + escapeHtmlDiff(previewOptionLabel(m)) + "</option>";
    }
    function previewOptionsHtml(list, wanted) {
      if (!list) return PREVIEW_LOCAL_DEFAULTS.map(function (m, i) { return previewOptionHtml(m, i === 0); }).join("");
      if (!list.length) {
        return '<option value="" data-source="none" selected>' + escapeHtmlDiff(previewText("pvNoModels", "Kein KI-Modell verfügbar")) + "</option>";
      }
      var pick = wanted && list.some(function (m) { return previewOptionValue(m) === wanted; }) ? wanted : "";
      if (!pick) pick = previewOptionValue(list.filter(function (m) { return m.current; })[0] || list[0]);
      var groups = [], byGroup = {};
      list.forEach(function (m) {
        var g = m.group || m.source;
        if (!byGroup[g]) { byGroup[g] = []; groups.push(g); }
        byGroup[g].push(m);
      });
      return groups.map(function (g) {
        var items = byGroup[g];
        var byBase = {}, baseOrder = [];
        items.forEach(function (m) {
          var base = baseModelName(m.model);
          if (!byBase[base]) { byBase[base] = []; baseOrder.push(base); }
          byBase[base].push(m);
        });
        var collapsed = baseOrder.map(function (base) {
          var variants = byBase[base];
          var baseExact = variants.filter(function (v) { return v.model === base; })[0];
          var winner = baseExact || variants[0];
          var res = Object.assign({}, winner);
          res.label = base;
          return res;
        });
        return '<optgroup label="' + escapeHtmlDiff(g) + '" data-source="' + escapeHtmlDiff(byGroup[g][0].source) + '">' +
          collapsed.map(function (m) { return previewOptionHtml(m, previewOptionValue(m) === pick); }).join("") + "</optgroup>";
      }).join("");
    }
    if (typeof window !== "undefined") {
      window._previewOptionsHtml = previewOptionsHtml;
      window._previewOptionLabel = previewOptionLabel;
      window._previewOptionValue = previewOptionValue;
      window._baseModelName = baseModelName;
    }
    if (typeof module !== "undefined" && module.exports) {
      module.exports._previewOptionsHtml = previewOptionsHtml;
      module.exports._previewOptionLabel = previewOptionLabel;
      module.exports._previewOptionValue = previewOptionValue;
      module.exports._baseModelName = baseModelName;
    }
    // Gewählte Option lesen; versteht auch ältere statische Optionen (value = Modell-ID, data-provider = agy|cursor).
    function previewChoice(sel, effortSel) {
      var opt = sel && sel.selectedOptions ? sel.selectedOptions[0] : null;
      if (!opt) return null;
      var source = opt.getAttribute("data-source");
      var provider = opt.getAttribute("data-provider") || "";
      var model = opt.getAttribute("data-model");
      if (!source) {
        source = "local";
        model = opt.value;
        provider = provider || (opt.value === "composer-2.5" ? "cursor" : "agy");
      }
      if (source === "none") return { source: "none" };
      var group = opt.parentNode && opt.parentNode.tagName === "OPTGROUP" ? opt.parentNode.label : "";
      var c = { source: source, provider: provider, model: model || "", label: (opt.textContent || "").trim(), group: group };
      if (previewEffortApplies(source, provider, c.model)) {
        c.effort = (effortSel && effortSel.value) || (PREVIEW_EFFORT_RE.exec(c.model) || [])[1] || "medium";
        c.execModel = c.model.replace(PREVIEW_EFFORT_RE, "") + "-" + c.effort;
        c.displayName = c.label + " (" + c.effort + ")";
      } else {
        c.effort = "";
        c.execModel = c.model;
        c.displayName = source === "local" ? c.label : c.model;
      }
      return c;
    }
    function syncPreviewEffort(sel) {
      var box = sel && sel.closest(".subtab-controls");
      var eff = box && box.querySelector(".subtab-select-effort");
      if (!eff || sel.disabled) return;
      var c = previewChoice(sel, null);
      var on = !!c && previewEffortApplies(c.source, c.provider, c.model);
      eff.hidden = !on;
      eff.style.display = on ? "" : "none";
      eff.disabled = !on;
      eff.style.opacity = "";
      if (on && eff.getAttribute("data-user-choice") !== "1") {
        var m = PREVIEW_EFFORT_RE.exec(c.model);
        if (m && eff.querySelector('option[value="' + m[1] + '"]')) eff.value = m[1];
      }
    }
    function fillPreviewModelSelect(sel) {
      if (!sel || sel.disabled) return; // laufender oder beendeter Lauf: Auswahl bleibt, wie sie war
      var list = previewUsableModels();
      if (list) {
        var wanted = sel.getAttribute("data-user-choice") === "1" ? sel.value : (rawWorkbenchState.lastPreviewChoice || "");
        sel.innerHTML = previewOptionsHtml(list, wanted);
      }
      syncPreviewEffort(sel);
    }
    function refreshPreviewModelSelects() {
      document.querySelectorAll(".subtab-select-model").forEach(fillPreviewModelSelect);
    }
    // Kein Modell und keine Route: Einladung des KI-Zugangs im Vorschau-Bereich statt einer Fehlermeldung.
    function showPreviewGate(seq, reason) {
      var pId = "preview-" + seq;
      var paneEl = dEl("raw-pane-" + pId);
      // Nur anzeigen: ein leerlaufender Reiter würde beim Auswählen sonst erneut starten (und wieder hier landen).
      rawWorkbenchState.showOnly = true;
      try { selectRawSubTab(pId); } finally { rawWorkbenchState.showOnly = false; }
      var access = window.AiAccess;
      if (!paneEl || !access || typeof access.gate !== "function") return;
      paneEl.innerHTML = "";
      var box = document.createElement("div");
      box.className = "raw-preview-gate";
      box.appendChild(access.gate(reason || "key"));
      paneEl.appendChild(box);
    }
    // Antwort eines Modells mit eigenem Schlüssel wie der lokale Dienst (_parse_agent_html) auslesen:
    // FRAGMENT-Block, JSON mit html bzw. ergebnisse[0].html, <div class="ai…">; sonst die Antwort ohne Codezaun.
    function extractPreviewFragment(raw) {
      var s = String(raw || "");
      var m = s.match(/<<<FRAGMENT\s*\n([\s\S]*?)\nFRAGMENT>>>/);
      if (m && m[1].trim()) return m[1].trim();
      var j = null, f = s.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
      if (f) { try { j = JSON.parse(f[1]); } catch (e) { j = null; } }
      if (!j) {
        var a = s.indexOf("{"), b = s.lastIndexOf("}");
        if (a !== -1 && b > a) { try { j = JSON.parse(s.slice(a, b + 1)); } catch (e) { j = null; } }
      }
      if (j && typeof j === "object") {
        var h = (j.ergebnisse && j.ergebnisse[0] && j.ergebnisse[0].html) || j.html;
        if (h) return String(h).trim();
      }
      var d = s.match(/(<div\s+class=['"]ai\b[\s\S]*?<\/div>(?:\s*<\/div>)*)/);
      if (d) return d[1].trim();
      return s.replace(/^\s*```[a-z]*\s*\n?/i, "").replace(/\n?```\s*$/, "").trim();
    }
    // HTTP-Fehler des lokalen Dienstes ohne res.json() auf Nicht-JSON (Safari: „The string did not match
    // the expected pattern.“), stattdessen „Server HTTP <status>“ mit kurzem Hinweis.
    async function previewHttpError(res) {
      var text = "", j = null;
      try { text = await res.text(); } catch (e) { text = ""; }
      try { j = JSON.parse(text); } catch (e) { j = null; }
      var detail = j && (j.error || j.message);
      var hint = detail ? String(typeof detail === "string" ? detail : JSON.stringify(detail))
        : (res.status === 404 || res.status === 405 || res.status === 501)
          ? previewText("pvLocalOnly", "Die lokale Vorschau läuft nur mit _src/serve.py. Wähle ein Modell mit eigenem Schlüssel.")
          : previewText("pvNotJson", "Der Server hat keine JSON-Antwort geliefert.");
      return new Error("Server HTTP " + res.status + " – " + hint);
    }
    async function previewReadJson(res) {
      var text = await res.text();
      try { return JSON.parse(text); }
      catch (e) { throw new Error("Server HTTP " + res.status + " – " + previewText("pvNotJson", "Der Server hat keine JSON-Antwort geliefert.")); }
    }

    function spawnNewPreviewTab(seq) {
      var pId = "preview-" + seq;
      rawWorkbenchState.previews[pId] = {
        id: pId,
        seq: seq,
        state: "idle",
        model: "gemini-3.8-flash",
        effort: "medium",
        provider: "agy",
        modelNameDisplay: "Gemini 3.8 Flash (med)",
        abortController: null,
        timerInterval: null,
        startTime: 0,
        durationMs: 0,
        html: "",
        error: "",
        rawOutput: ""
      };

      var tabsContainer = dEl("raw-preview-tabs-list");
      if (tabsContainer) {
        var tabDiv = document.createElement("div");
        tabDiv.className = "raw-subtab raw-subtab-preview";
        tabDiv.setAttribute("data-subtab", pId);
        tabDiv.setAttribute("data-preview-id", String(seq));
        tabDiv.setAttribute("data-state", "idle");
        tabDiv.setAttribute("role", "tab");
        tabDiv.id = "subtab-" + pId;
        tabDiv.setAttribute("aria-selected", "false");
        tabDiv.innerHTML = `
          <span class="subtab-click-area" data-action="select-subtab" data-subtab="${pId}" title="Vorschau anzeigen / konfigurieren">
            <span class="subtab-icon">⚡</span>
            <span class="subtab-title">Vorschau</span>
          </span>
          <div class="subtab-controls" id="subtab-controls-${pId}">
            <select class="subtab-select-model" title="Modell auswählen">${previewOptionsHtml(previewUsableModels(), rawWorkbenchState.lastPreviewChoice || "")}</select>
            <select class="subtab-select-effort" title="Reasoning / Effort auswählen">
              <option value="medium" selected>med</option>
              <option value="low">low</option>
              <option value="high">high</option>
            </select>
            <button type="button" class="btn-subtab-start" data-preview-id="${seq}" title="Generierung starten">⚡ Start</button>
          </div>
          <button type="button" class="btn-compare-tab" data-compare-id="${pId}" title="Diesen Stand vergleichen" style="display:none;" aria-label="Vergleichen">
            <span class="compare-icon">⚖️</span>
          </button>
          <button type="button" class="btn-subtab-close" data-preview-id="${seq}" title="Diesen Lauf schließen" style="display:none;" aria-label="Schließen">✕</button>
        `;
        tabsContainer.appendChild(tabDiv);
        syncPreviewEffort(tabDiv.querySelector(".subtab-select-model"));
      }

      var panesContainer = dEl("raw-preview-panes-container");
      if (panesContainer) {
        var paneDiv = document.createElement("div");
        paneDiv.className = "raw-content-pane raw-pane-preview";
        paneDiv.id = "raw-pane-" + pId;
        paneDiv.style.display = "none";
        paneDiv.innerHTML = `
          <div class="preview-idle-banner" style="padding:40px 20px; text-align:center; color:var(--color-ink-muted, #666); background:var(--bg-canvas, #fafafa); border:1px dashed var(--border-default, #ccc); border-radius:8px;">
            <div style="font-size:2rem; margin-bottom:8px;">⚡</div>
            <div style="font-weight:600; font-size:1rem; margin-bottom:6px;">Noch keine Vorschau generiert</div>
            <div style="font-size:0.85rem; max-width:440px; margin:0 auto 16px;">Wähle oben im Reiter das Modell (bei lokalen Gemini-Modellen auch den Effort) und klicke auf <strong>⚡ Start</strong>, um die Generierung anzustoßen.</div>
            <button type="button" class="btn-subtab-start-pane" data-preview-id="${seq}" style="padding:6px 16px; font-size:0.9rem; font-weight:700; background:var(--color-teal-600, #01696f); color:#fff; border:none; border-radius:6px; cursor:pointer;">⚡ Generierung jetzt starten</button>
          </div>
        `;
        panesContainer.appendChild(paneDiv);
      }
    }

    // Uniform sub-tab title: [status slot] name [timer]. Every state uses the same
    // structure so the tab width does not jump between running / done / error.
    function subtabTitleHtml(statusIcon, statusColor, name, timerText, pId) {
      var st = '<span class="subtab-status"' + (statusColor ? ' style="color:' + statusColor + ';"' : '') + '>' + statusIcon + '</span>';
      var tm = '<span class="subtab-timer"' + (pId ? ' id="subtab-timer-' + pId + '"' : '') + '>' + (timerText || "") + '</span>';
      return st + ' ' + escapeHtmlDiff(name) + ' ' + tm;
    }

    function previewErrorMessage(err, choice, isLocal) {
      var msg = String((err && err.message) || err || "");
      // fetch ohne HTTP-Antwort: Netzfehler oder vom Browser blockiert (CORS) – der Browser verrät nicht, was davon.
      if (err && err.name === "TypeError" && /failed to fetch|load failed|networkerror|network error/i.test(msg)) {
        return isLocal ? msg + " – " + previewText("pvLocalOnly", "Die lokale Vorschau läuft nur mit _src/serve.py. Wähle ein Modell mit eigenem Schlüssel.")
          : previewText("epCors", "%s ist nicht erreichbar oder erlaubt keine Anfragen aus dem Browser (CORS).", choice.group || choice.provider);
      }
      return msg;
    }
    function resetPreviewTab(seq) {
      var pId = "preview-" + seq, prev = rawWorkbenchState.previews[pId], tabEl = dEl("subtab-" + pId);
      if (prev) { prev.state = "idle"; prev.abortController = null; }
      if (!tabEl) return;
      tabEl.setAttribute("data-state", "idle");
      var sel = tabEl.querySelector(".subtab-select-model");
      if (sel) { sel.disabled = false; sel.style.display = ""; }
      var eff = tabEl.querySelector(".subtab-select-effort");
      if (eff) { eff.disabled = false; eff.style.display = ""; }
      var start = tabEl.querySelector(".btn-subtab-start");
      if (start) start.style.display = "";
      var cancel = tabEl.querySelector(".btn-subtab-cancel");
      if (cancel) cancel.style.display = "none";
      var title = tabEl.querySelector(".subtab-title");
      if (title) title.textContent = "Vorschau";
      if (sel) fillPreviewModelSelect(sel);
    }

    var PREVIEW_FALLBACK_CHOICE = { source: "local", provider: "agy", model: "gemini-3.8-flash", label: "Gemini 3.8 Flash",
                                    effort: "medium", execModel: "gemini-3.8-flash-medium", displayName: "Gemini 3.8 Flash (medium)" };

    function startPreviewGeneration(seq, autoCompareWithCurrent) {
      var pId = "preview-" + seq;
      var prev = rawWorkbenchState.previews[pId];
      if (!prev || prev.state === "running") return;

      var tabEl = dEl("subtab-" + pId);
      if (!tabEl) return;

      var modelSelect = tabEl.querySelector(".subtab-select-model");
      var effortSelect = tabEl.querySelector(".subtab-select-effort");
      var choice = previewChoice(modelSelect, effortSelect) || PREVIEW_FALLBACK_CHOICE;

      var ta = dEl("raw-prompt-textarea");
      var promptText = ta ? ta.value.trim() : "";
      if (!promptText) {
        alert(T("Prompt-Text darf nicht leer sein."));
        return;
      }
      var job = {
        promptText: promptText,
        modName: (ta && ta.getAttribute("data-module")) || "LinIf",
        fragRel: (ta && ta.getAttribute("data-fragment")) || "content/ai/classic/modules/linif/main_01.html",
        autoCompare: autoCompareWithCurrent
      };

      var access = window.AiAccess;
      if (choice.source !== "none" || !access) {
        runPreviewGeneration(seq, choice.source === "none" ? PREVIEW_FALLBACK_CHOICE : choice, job);
        return;
      }
      // Keine Modellliste: die Route entscheidet. Lokal → lokaler Dienst, eigener Schlüssel → dessen
      // Modell, sonst die Einladung des KI-Zugangs im Vorschau-Bereich.
      access.route().then(function (r) {
        if (r.kind === "none") { showPreviewGate(seq, r.reason); return; }
        refreshPreviewModelSelects();
        var again = previewChoice(modelSelect, effortSelect);
        if (again && again.source !== "none") runPreviewGeneration(seq, again, job);
        else if (r.kind === "byok") {
          runPreviewGeneration(seq, { source: r.provider === "project" ? "project" : "byok", provider: r.provider, model: r.model || "",
                                      label: r.model || r.provider, group: "", effort: "", execModel: r.model || "",
                                      displayName: r.model || r.provider }, job);
        } else runPreviewGeneration(seq, PREVIEW_FALLBACK_CHOICE, job);
      }, function () { showPreviewGate(seq, "key"); });
    }

    function runPreviewGeneration(seq, choice, job) {
      var pId = "preview-" + seq;
      var prev = rawWorkbenchState.previews[pId];
      if (!prev || prev.state === "running") return;
      var tabEl = dEl("subtab-" + pId);
      if (!tabEl) return;
      var modelSelect = tabEl.querySelector(".subtab-select-model");
      var effortSelect = tabEl.querySelector(".subtab-select-effort");
      var isLocal = choice.source === "local";
      var access = window.AiAccess;
      var displayName = choice.displayName || choice.model;
      var autoCompareWithCurrent = job.autoCompare;
      if (modelSelect && modelSelect.value) rawWorkbenchState.lastPreviewChoice = modelSelect.value;

      prev.state = "running";
      prev.model = choice.execModel;
      prev.effort = choice.effort || "";
      prev.provider = choice.provider;
      prev.source = choice.source;
      prev.modelNameDisplay = displayName;
      prev.startTime = performance.now();
      prev.abortController = new AbortController();

      if (modelSelect) { modelSelect.disabled = true; modelSelect.style.display = "none"; }
      if (effortSelect) { effortSelect.disabled = true; effortSelect.style.display = "none"; }
      var btnStart = tabEl.querySelector(".btn-subtab-start");
      if (btnStart) btnStart.style.display = "none";

      var controls = tabEl.querySelector(".subtab-controls");
      var btnCancel = tabEl.querySelector(".btn-subtab-cancel");
      if (!btnCancel && controls) {
        btnCancel = document.createElement("button");
        btnCancel.type = "button";
        btnCancel.className = "btn-subtab-cancel";
        btnCancel.setAttribute("data-preview-id", String(seq));
        btnCancel.title = "Generierung abbrechen";
        btnCancel.setAttribute("aria-label", "Abbrechen");
        btnCancel.textContent = "✕";
        controls.appendChild(btnCancel);
      } else if (btnCancel) {
        btnCancel.style.display = "inline-flex";
      }

      var titleEl = tabEl.querySelector(".subtab-title");
      if (titleEl) {
        titleEl.innerHTML = subtabTitleHtml('<span class="subtab-spinner">⏳</span>', null, displayName, "0.0s", pId);
      }
      tabEl.setAttribute("data-state", "running");

      var paneEl = dEl("raw-pane-" + pId);
      if (paneEl) {
        paneEl.innerHTML = `
          <div class="raw-preview-loading" style="padding:28px 20px; text-align:center; background:var(--bg-canvas, #fafafa); border:1px solid var(--border-default, #ddd); border-radius:8px;">
            <div style="display:flex; justify-content:center; align-items:center; gap:10px; margin-bottom:12px; flex-wrap:wrap;">
              <span id="pane-hz-${pId}" style="background:#059669; color:#fff; padding:2px 8px; border-radius:4px; font-size:0.75rem; font-weight:700;">${isLocal ? "Live 4.0 Hz" : escapeHtmlDiff(choice.group || choice.provider)}</span>
              <span id="pane-phase-${pId}" style="font-family:monospace; background:#e0f2fe; color:#0369a1; padding:2px 8px; border-radius:4px; font-size:0.78rem;">[Phase: Initialisierung…]</span>
            </div>
            <div class="diff-spinner" style="display:inline-block; width:30px; height:30px; border:3px solid rgba(1,105,111,0.2); border-top-color:#01696f; border-radius:50%; animation:spin 0.8s linear infinite;"></div>
            <div style="margin-top:10px; font-weight:700; font-size:1.02rem; color:var(--color-ink, #222);">Generiere Vorschau mit ${escapeHtmlDiff(displayName)}…</div>
            <div style="font-size:0.85rem; color:var(--color-ink-muted, #666); margin-top:4px;">Tokens: <strong id="pane-tokens-${pId}">0</strong> · Zeit: <span id="pane-timer-${pId}" style="font-weight:700; font-family:monospace;">0.0s</span></div>
            <pre id="pane-stream-${pId}" style="margin-top:14px; text-align:left; max-height:220px; overflow-y:auto; background:#1e293b; color:#e2e8f0; padding:12px; border-radius:6px; font-family:monospace; font-size:0.82rem; line-height:1.45; white-space:pre-wrap; word-break:break-word; border:1px solid #334155; display:none;"></pre>
            <div style="margin-top:16px;">
              <button type="button" class="btn-cancel-run-pane" data-preview-id="${seq}" style="padding:5px 14px; font-size:0.82rem; font-weight:600; background:#fee2e2; border:1px solid #fca5a5; color:#b91c1c; border-radius:6px; cursor:pointer;">✕ Generierung abbrechen</button>
            </div>
          </div>
        `;
      }
      // Elemente im eigenen Bereich suchen (mehrere Kurationsfenster tragen dieselben IDs).
      function inPane(id) {
        var hit = null;
        if (paneEl) { try { hit = paneEl.querySelector("#" + CSS.escape(id)); } catch (e) { hit = null; } }
        return hit || dEl(id);
      }

      if (prev.timerInterval) clearInterval(prev.timerInterval);
      prev.timerInterval = setInterval(function () {
        var elapsedSec = ((performance.now() - prev.startTime) / 1000).toFixed(1) + "s";
        var tTab = dEl("subtab-timer-" + pId);
        var tPane = inPane("pane-timer-" + pId);
        if (tTab) tTab.textContent = elapsedSec;
        if (tPane) tPane.textContent = elapsedSec;
      }, 100);

      selectRawSubTab(pId);

      var hasIdlePreview = Object.keys(rawWorkbenchState.previews).some(function (k) {
        return rawWorkbenchState.previews[k].state === "idle";
      });
      if (!hasIdlePreview) {
        var nextSeq = rawWorkbenchState.nextPreviewSeq++;
        spawnNewPreviewTab(nextSeq);
      }

      var run;
      if (!isLocal) {
        // Eigener Schlüssel, eigener Endpunkt oder Projektkontingent: direkt aus dem Browser, gestreamt.
        var phaseB = inPane("pane-phase-" + pId), tokensB = inPane("pane-tokens-" + pId), streamB = inPane("pane-stream-" + pId);
        if (phaseB) phaseB.textContent = T("[Phase: Warte auf das Modell…]");
        var runMeta = {};
        run = access.complete({
          source: choice.source, provider: choice.provider, model: choice.model, prompt: job.promptText,
          signal: prev.abortController.signal, meta: runMeta,
          // Gemini-Abo: „Wartet auf Läufer …“ / „Modell denkt …“ im Phasenfeld.
          onStatus: function (status) { if (phaseB) phaseB.textContent = "[" + status + "]"; },
          onDelta: function (delta, all) {
            if (phaseB) phaseB.textContent = "[Phase: Generiere Fragment…]";
            if (tokensB) tokensB.textContent = "~" + Math.max(1, Math.round(all.length / 4));
            if (streamB) {
              streamB.style.display = "block";
              streamB.textContent = all;
              streamB.scrollTop = streamB.scrollHeight;
            }
          }
        }).then(function (text) {
          var frag = extractPreviewFragment(text);
          return {
            ok: !!frag, generated_html: frag, raw_output: String(text || "").slice(0, 3000),
            error: frag ? null : previewText("pvEmpty", "Das Modell hat keinen Text geliefert."),
            provider: choice.provider, model: runMeta.model || choice.model, profile: runMeta.profile || "",
            duration_ms: Math.round(performance.now() - prev.startTime)
          };
        });
      } else {
        run = fetch(localApi("/api/ai/execute_prompt"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "text/event-stream"
          },
          signal: prev.abortController.signal,
          body: JSON.stringify({
            prompt: job.promptText,
            module: job.modName,
            fragment: job.fragRel,
            model: choice.execModel,
            provider: choice.provider,
            stream: true
          })
        })
          .then(async function (res) {
            if (!res.ok) throw await previewHttpError(res);

            var cType = res.headers.get("Content-Type") || "";
            if (cType.includes("text/event-stream") && res.body && res.body.getReader) {
              var reader = res.body.getReader();
              var decoder = new TextDecoder("utf-8");
              var buffer = "";
              var finalData = null;
              var hzBadge = inPane("pane-hz-" + pId);
              var phaseBadge = inPane("pane-phase-" + pId);
              var tokensBadge = inPane("pane-tokens-" + pId);
              var streamBox = inPane("pane-stream-" + pId);
              var streamAcc = "";

              while (true) {
                var r = await reader.read();
                if (r.done) break;
                buffer += decoder.decode(r.value, { stream: true });
                var lines = buffer.split("\n");
                buffer = lines.pop();

                for (var i = 0; i < lines.length; i++) {
                  var line = lines[i].trim();
                  if (line.startsWith("data: ")) {
                    var jsonStr = line.slice(6).trim();
                    if (!jsonStr) continue;
                    var ev = null;
                    try { ev = JSON.parse(jsonStr); } catch (parseErr) { ev = null; }
                    if (!ev) continue;
                    if (ev.hz && hzBadge) {
                      hzBadge.textContent = "Live " + parseFloat(ev.hz).toFixed(1) + " Hz";
                    }
                    if (ev.phase && phaseBadge) {
                      var pLabels = {
                        "thinking": "[Phase: Denkvorgang / Reasoning…]",
                        "reasoning": "[Phase: Analysiere Spezifikation…]",
                        "generating": "[Phase: Generiere Fragment…]"
                      };
                      phaseBadge.textContent = T(pLabels[ev.phase] || "[Phase: {name}…]", { name: ev.phase });
                    }
                    if (ev.tokens !== undefined && tokensBadge) {
                      tokensBadge.textContent = ev.tokens;
                    }
                    if (ev.delta) {
                      streamAcc += ev.delta;
                      if (streamBox) {
                        streamBox.style.display = "block";
                        streamBox.textContent = streamAcc;
                        streamBox.scrollTop = streamBox.scrollHeight;
                      }
                    }
                    if (ev.event === "complete") {
                      finalData = ev;
                    } else if (ev.event === "error") {
                      throw new Error(ev.error || T("Der KI-Agent hat einen Fehler gemeldet (ohne Detailtext)."));
                    }
                  }
                }
              }
              if (!finalData) throw new Error(T("Verbindung zum Server abgebrochen, bevor das Modell ein Ergebnis geliefert hat."));
              return finalData;
            }
            return previewReadJson(res);
          });
      }

      run
        .then(function (data) {

          if (prev.timerInterval) { clearInterval(prev.timerInterval); prev.timerInterval = null; }
          var durMs = data.duration_ms || Math.round(performance.now() - prev.startTime);
          prev.durationMs = durMs;

          if (!data.ok) {
            prev.state = "error";
            prev.error = data.error || T("Modell lieferte kein gültiges Ergebnis.");
            tabEl.setAttribute("data-state", "error");
            if (btnCancel) btnCancel.style.display = "none";
            var btnClose = tabEl.querySelector(".btn-subtab-close");
            if (btnClose) btnClose.style.display = "inline-flex";
            if (titleEl) titleEl.innerHTML = subtabTitleHtml('<span class="subtab-err-mark">!</span>', "#b91c1c", displayName, ((prev.durationMs || 0) / 1000).toFixed(1) + "s", null);

            if (paneEl) {
              paneEl.innerHTML = `
                <div style="padding:18px; color:#b91c1c; background:#fee2e2; border-radius:8px; border:1px solid #fca5a5; margin-bottom:12px;">
                  <div style="font-weight:700; font-size:0.95rem; margin-bottom:6px;">Fehler bei der Generierung (${(durMs / 1000).toFixed(1)}s):</div>
                  <div>${escapeHtmlDiff(prev.error)}</div>
                  ${data.raw_output ? '<pre style="margin-top:10px; font-size:0.8em; max-height:160px; overflow:auto; background:#fff; padding:8px; border-radius:4px; border:1px solid #fca5a5;">' + escapeHtmlDiff(data.raw_output) + '</pre>' : ''}
                  <div style="margin-top:12px;">
                    <button type="button" class="btn-subtab-start-pane" data-preview-id="${seq}" style="padding:5px 12px; background:#b91c1c; color:#fff; border:none; border-radius:4px; font-size:0.85rem; font-weight:600; cursor:pointer;">Erneut versuchen</button>
                  </div>
                </div>
              `;
            }
            return;
          }

          prev.state = "done";
          prev.html = data.generated_html || "";
          prev.rawOutput = data.raw_output || "";
          tabEl.setAttribute("data-state", "done");

          if (btnCancel) btnCancel.style.display = "none";
          var btnCmp = tabEl.querySelector('.btn-compare-tab[data-compare-id="' + pId + '"]');
          if (btnCmp) btnCmp.style.display = "inline-flex";
          var btnClose = tabEl.querySelector(".btn-subtab-close");
          if (btnClose) btnClose.style.display = "inline-flex";

          if (titleEl) {
            titleEl.innerHTML = subtabTitleHtml("✓", "#15803d", displayName, (durMs / 1000).toFixed(1) + "s", null);
          }

          if (paneEl) {
            paneEl.innerHTML = `
              <div class="raw-pane-banner" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                <span>⚡ Vorschau: <strong>${escapeHtmlDiff(displayName)}</strong> · Dauer: <strong>${(durMs / 1000).toFixed(1)}s</strong> · Länge: <strong>${prev.html.length} Zeichen</strong>${
                  /* Gemini-Abo: welches Profil (leo/neo) geantwortet hat */
                  data.profile && access && access.answerLabel ? " · " + escapeHtmlDiff(access.answerLabel({ model: data.model, profile: data.profile },
                    { kind: "byok", provider: choice.provider, model: data.model })) : ""}</span>
                <div style="display:flex; gap:8px;">
                  <button type="button" class="btn-compare-tab" data-compare-id="${pId}" title="Diesen Stand vergleichen">⚖️ Vergleichen</button>
                </div>
              </div>
              <pre class="raw-code-box" id="raw-preview-code-${pId}">${escapeHtmlDiff(prev.html)}</pre>
            `;
          }

          if (autoCompareWithCurrent) {
            setTimeout(function () {
              linkCompareTabs("current", pId);
            }, 60);
          }
        })
        .catch(function (err) {
          if (prev.timerInterval) { clearInterval(prev.timerInterval); prev.timerInterval = null; }
          if (err && err.name === "AiAccessRouteError" && err.code === "none") {
            // Zugang inzwischen weg (z. B. Schlüssel entfernt): Reiter zurücksetzen, Einladung zeigen.
            resetPreviewTab(seq);
            showPreviewGate(seq, err.reason);
            return;
          }
          if (err.name === "AbortError") {
            prev.state = "cancelled";
            tabEl.setAttribute("data-state", "cancelled");
            if (btnCancel) btnCancel.style.display = "none";
            var btnClose = tabEl.querySelector(".btn-subtab-close");
            if (btnClose) btnClose.style.display = "inline-flex";
            if (titleEl) titleEl.innerHTML = subtabTitleHtml("✕", "#6b7280", displayName, "abgebr.", null);
            if (paneEl) {
              paneEl.innerHTML = `
                <div style="padding:24px; text-align:center; color:var(--color-ink-muted, #666); background:var(--bg-canvas, #fafafa); border:1px dashed var(--border-default, #ccc); border-radius:8px;">
                  <div style="font-size:1.5rem; margin-bottom:6px;">✕</div>
                  <div style="font-weight:600; margin-bottom:4px;">Generierung wurde abgebrochen</div>
                  <div style="font-size:0.85rem; margin-bottom:12px;">Der laufende Modellaufruf wurde vom Benutzer gestoppt.</div>
                  <button type="button" class="btn-subtab-start-pane" data-preview-id="${seq}" style="padding:5px 14px; background:var(--color-teal-600, #01696f); color:#fff; border:none; border-radius:4px; font-weight:600; cursor:pointer;">⚡ Neu starten</button>
                </div>
              `;
            }
          } else {
            prev.state = "error";
            prev.error = previewErrorMessage(err, choice, isLocal);
            tabEl.setAttribute("data-state", "error");
            if (btnCancel) btnCancel.style.display = "none";
            var btnClose = tabEl.querySelector(".btn-subtab-close");
            if (btnClose) btnClose.style.display = "inline-flex";
            if (titleEl) titleEl.innerHTML = subtabTitleHtml('<span class="subtab-err-mark">!</span>', "#b91c1c", displayName, ((prev.durationMs || 0) / 1000).toFixed(1) + "s", null);
            if (paneEl) {
              paneEl.innerHTML = `
                <div style="padding:18px; color:#b91c1c; background:#fee2e2; border-radius:8px; border:1px solid #fca5a5; margin-bottom:12px;">
                  <div style="font-weight:700; font-size:0.95rem; margin-bottom:6px;">Verbindungsfehler:</div>
                  <div>${escapeHtmlDiff(prev.error)}</div>
                  <div style="margin-top:12px;">
                    <button type="button" class="btn-subtab-start-pane" data-preview-id="${seq}" style="padding:5px 12px; background:#b91c1c; color:#fff; border:none; border-radius:4px; font-size:0.85rem; font-weight:600; cursor:pointer;">Erneut versuchen</button>
                  </div>
                </div>
              `;
            }
          }
        });
    }

    function cancelPreviewGeneration(seq) {
      var pId = "preview-" + seq;
      var prev = rawWorkbenchState.previews[pId];
      if (prev && prev.abortController) {
        prev.abortController.abort();
      }
    }

    function closePreviewTab(seq) {
      var pId = "preview-" + seq;
      if (rawWorkbenchState.isCompareActive && (rawWorkbenchState.linkedSourceId === pId || rawWorkbenchState.linkedTargetId === pId)) {
        exitCompareMode();
      }
      if (rawWorkbenchState.compareSourceId === pId) {
        cancelComparePick();
      }
      var prev = rawWorkbenchState.previews[pId];
      if (prev && prev.timerInterval) {
        clearInterval(prev.timerInterval);
      }
      if (prev && prev.abortController && prev.state === "running") {
        prev.abortController.abort();
      }
      delete rawWorkbenchState.previews[pId];

      var tabEl = dEl("subtab-" + pId);
      if (tabEl) tabEl.remove();
      var paneEl = dEl("raw-pane-" + pId);
      if (paneEl) paneEl.remove();

      if (rawWorkbenchState.activeSubTab === pId) {
        selectRawSubTab("current");
      }
    }

    // Interaction delegation
    document.addEventListener("click", function (e) {
      // Dossier mode tab switcher
      var modeTab = e.target.closest(".dossier-mode-tab");
      if (modeTab) {
        e.preventDefault();
        var targetMode = modeTab.getAttribute("data-view-mode") || "raw";
        var modal = modeTab.closest("dialog") || document;
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(function () { switchDossierViewMode(targetMode, modal); });
        } else {
          switchDossierViewMode(targetMode, modal);
        }
        return;
      }

      // Copy raw prompt text
      var btnCopyPrompt = e.target.closest("#btn-copy-raw-prompt");
      if (btnCopyPrompt) {
        e.preventDefault();
        var rawTa = dEl("raw-prompt-textarea");
        var rawPre = dEl("raw-prompt-text");
        var text = rawTa ? rawTa.value : (rawPre ? rawPre.textContent : "");
        if (text) {
          var showCopyHint = function () {
            var hint = dEl("copy-success-hint");
            if (hint) {
              hint.hidden = false;
              setTimeout(function () { hint.hidden = true; }, 2200);
            }
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(showCopyHint).catch(function () {
              fallbackCopy(text, showCopyHint);
            });
          } else {
            fallbackCopy(text, showCopyHint);
          }
        }
        function fallbackCopy(val, cb) {
          var ta = document.createElement("textarea");
          ta.value = val;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          try { document.execCommand("copy"); if (cb) cb(); } catch (err) {}
          document.body.removeChild(ta);
        }
        return;
      }

      // Regenerate from context (⚡ Aus Kontext neu generieren)
      var btnRegenContext = e.target.closest("#btn-regenerate-from-context");
      if (btnRegenContext) {
        e.preventDefault();
        e.stopPropagation();
        var modal = btnRegenContext.closest("dialog") || document;

        // Kontext-Kurationseinstellungen sammeln
        var confirmed = [];
        var dismissed = [];
        var added = [];
        // Die seit der Generierung zugeordneten Belege kommen aus den Nachladedaten (hydrateCurrentContext)
        hydrateCurrentContext(modal).then(function () {
        var dataFailed = !!(modal._assignMap && modal._assignMap.failed);
        var localVotes = (typeof loadVotes === "function") ? loadVotes() : {};

        modal.querySelectorAll(".snippet-card").forEach(function (card) {
          var sId = card.getAttribute("data-snippet-id") || card.id;
          var rec = localVotes[voteKey(sId)] || {};
          var status = rec.vote || (rec.queued ? "queued" : "unrated");
          var titleEl = card.querySelector("strong");
          var docTitle = titleEl ? titleEl.textContent.trim() : "";
          var descEl = card.querySelector("blockquote");
          var descSnippet = descEl ? truncateAtWord(descEl.textContent, 100) : "";
          var label = (docTitle ? docTitle + " (" + sId + ")" : sId) + (descSnippet ? ": „" + descSnippet + "“" : "");

          if (status === "confirm" || status === "justified_confirm") {
            confirmed.push(label);
          } else if (status === "dismiss" || status === "justified_dismiss") {
            dismissed.push(label);
          } else if (card.hasAttribute("data-current-new")) {
            added.push(label);
          }
        });

        // Prompt im Textarea um Kurations-Ergebnisse anreichern
        var ta = modal.querySelector("#raw-prompt-textarea");
        if (ta) {
          var val = ta.value;
          var addendum = "\n\n### Kurations-Feedback & angepasster Kontext aus dem Audit-Dossier:\n";
          if (confirmed.length > 0) {
            addendum += "- Bestätigte Referenzen & Kern-Aussagen:\n  * " + confirmed.join("\n  * ") + "\n";
          }
          if (dismissed.length > 0) {
            addendum += "- Beanstandete / zu entfernende Referenzen:\n  * " + dismissed.join("\n  * ") + "\n";
          }
          if (added.length > 0) {
            addendum += "- Seit der letzten Generierung neu zugeordnete Belege (Snippets und Schaubilder):\n  * " +
              added.slice(0, 80).join("\n  * ") + (added.length > 80 ? "\n  * … (" + (added.length - 80) + " weitere)" : "") + "\n";
          }
          if (dataFailed) {
            addendum += "- Hinweis: Die Zuordnungsdaten des Dossiers (seit der Generierung zugeordnete Belege) konnten nicht geladen werden; diese Belege fehlen hier.\n";
          } else if (confirmed.length === 0 && dismissed.length === 0 && added.length === 0) {
            addendum += "- Alle aktuellen Inbound- und Spezifikations-Referenzen wurden im Dossier geprüft und bestätigt.\n";
          }
          if (!val.includes("### Kurations-Feedback & angepasster Kontext")) {
            ta.value = val.trimEnd() + addendum;
          }
          if (typeof updatePromptTokenCount === "function") {
            updatePromptTokenCount(modal);
          }
        }

        // Umschalten auf Output-Ansicht
        if (typeof switchDossierViewMode === "function") {
          switchDossierViewMode("output", modal);
        }

        // Neuen Vorschau-Reiter anlegen und Generierung mit autoCompare starten
        rawWorkbenchState.nextPreviewSeq = (rawWorkbenchState.nextPreviewSeq || 1) + 1;
        var nextSeq = rawWorkbenchState.nextPreviewSeq;
        if (typeof spawnNewPreviewTab === "function") {
          spawnNewPreviewTab(nextSeq);
        }
        if (typeof selectRawSubTab === "function") {
          selectRawSubTab("preview-" + nextSeq);
        }
        if (typeof startPreviewGeneration === "function") {
          startPreviewGeneration(nextSeq, true);
        }
        });
        return;
      }

      // 3-Reiter-Konzept: Interaction Delegation

      // Compare Button (⚖️)
      var btnCompare = e.target.closest(".btn-compare-tab");
      if (btnCompare) {
        e.preventDefault();
        e.stopPropagation();
        var cid = btnCompare.getAttribute("data-compare-id");
        if (cid) {
          initiateCompare(cid);
        }
        return;
      }

      // Start preview generation (⚡ Start)
      var btnStartTab = e.target.closest(".btn-subtab-start");
      var btnStartPane = e.target.closest(".btn-subtab-start-pane");
      if (btnStartTab || btnStartPane) {
        e.preventDefault();
        e.stopPropagation();
        var pSeq = (btnStartTab || btnStartPane).getAttribute("data-preview-id");
        if (pSeq) {
          startPreviewGeneration(pSeq);
        }
        return;
      }

      // Cancel preview generation (✕ Abbrechen)
      var btnCancelTab = e.target.closest(".btn-subtab-cancel") || e.target.closest(".btn-cancel-run-pane");
      if (btnCancelTab) {
        e.preventDefault();
        e.stopPropagation();
        var pSeq = btnCancelTab.getAttribute("data-preview-id");
        if (pSeq) {
          cancelPreviewGeneration(pSeq);
        }
        return;
      }

      // Close preview tab (✕)
      var btnCloseTab = e.target.closest(".btn-subtab-close");
      if (btnCloseTab) {
        e.preventDefault();
        e.stopPropagation();
        var pSeq = btnCloseTab.getAttribute("data-preview-id");
        if (pSeq) {
          closePreviewTab(pSeq);
        }
        return;
      }

      // Exit compare mode (Link Badge or Unlink Button)
      if (e.target.closest("#raw-tab-link-badge") || e.target.closest("#btn-unlink-compare")) {
        e.preventDefault();
        e.stopPropagation();
        exitCompareMode();
        return;
      }

      // Cancel compare picking mode
      if (e.target.closest("#btn-cancel-compare-pick")) {
        e.preventDefault();
        e.stopPropagation();
        cancelComparePick();
        return;
      }

      // Ignore clicks inside inline selects so user can freely open dropdowns
      if (e.target.closest(".subtab-controls select")) {
        return;
      }

      // Subtab selection (Click on tab or click area)
      var subtabClick = e.target.closest("[data-action='select-subtab']") || e.target.closest(".raw-subtab");
      if (subtabClick) {
        e.preventDefault();
        var subtabId = subtabClick.getAttribute("data-subtab") || (subtabClick.closest(".raw-subtab") ? subtabClick.closest(".raw-subtab").getAttribute("data-subtab") : null);
        if (subtabId) {
          selectRawSubTab(subtabId);
        }
        return;
      }

      // Clear badge button (x an der Badge)
      var btnClearBadge = e.target.closest(".btn-clear-badge");
      if (btnClearBadge) {
        e.preventDefault();
        e.stopPropagation();
        var bId = btnClearBadge.getAttribute("data-clear-badge-for");
        if (bId) {
          var votes = loadVotes();
          delete votes[voteKey(bId)];
          try { localStorage.setItem(VOTE_STORE, JSON.stringify(votes)); } catch (err) {}

          var st = contributionsStore();
          if (st && typeof st.list === "function" && typeof st.remove === "function") {
            try {
              (st.list() || []).forEach(function (entry) {
                var rec = entry && entry.record ? entry.record : entry;
                if (rec && rec.subject && rec.subject.element_id === bId && entry.state !== "eingereicht") {
                  st.remove(rec.id);
                }
              });
            } catch (err2) {}
          }
          syncReviewBar();

          if (localApiReachable()) {
            try {
              fetch(localApi("/api/curation/vote"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ snippet_id: bId, item_id: bId, vote: "reset", guide_kind: activeGuideKind() })
              }).catch(function () {});
            } catch (err) {}
          }

          updateSnippetBadges();
        }
        return;
      }

      // Card checkbox click (inkl. Shift-Range auf sichtbare Inbound-Snippets)
      var cb = e.target.closest(".card-select-checkbox");
      if (cb) {
        var cCard = cb.closest(".snippet-card");
        var cId = cb.getAttribute("data-select-card") || (cCard ? cCard.getAttribute("data-snippet-id") : null);
        if (cId) {
          if (e.shiftKey) {
            e.preventDefault();
            var selectState = cb.checked;
            if (lastSelectedSnippetId) {
              applySnippetRangeSelection(lastSelectedSnippetId, cId, selectState);
            } else {
              if (selectState) {
                selectedSnippetIds.add(cId);
              } else {
                selectedSnippetIds.delete(cId);
              }
              lastSelectedSnippetId = cId;
              updateSelectionUI();
            }
          } else if (cb.checked) {
            selectedSnippetIds.add(cId);
            lastSelectedSnippetId = cId;
            updateSelectionUI();
          } else {
            selectedSnippetIds.delete(cId);
            updateSelectionUI();
          }
        }
        return;
      }

      // Batch Action Buttons
      if (e.target.closest("#btn-batch-confirm")) {
        e.preventDefault();
        selectedSnippetIds.forEach(function (sId) {
          storeVote(sId, { vote: "confirm", queued: false, drafted: false });
          if (localApiReachable()) {
            try {
              fetch(localApi("/api/curation/vote"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ snippet_id: sId, item_id: sId, vote: "confirm", guide_kind: activeGuideKind() })
              }).catch(function () {});
            } catch (err) {}
          }
        });
        selectedSnippetIds.clear();
        updateSelectionUI();
        updateSnippetBadges();
        return;
      }

      if (e.target.closest("#btn-batch-dismiss")) {
        e.preventDefault();
        selectedSnippetIds.forEach(function (sId) {
          storeVote(sId, { vote: "dismiss", queued: false, drafted: false });
          if (localApiReachable()) {
            try {
              fetch(localApi("/api/curation/vote"), {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ snippet_id: sId, item_id: sId, vote: "dismiss", guide_kind: activeGuideKind() })
              }).catch(function () {});
            } catch (err) {}
          }
        });
        selectedSnippetIds.clear();
        updateSelectionUI();
        updateSnippetBadges();
        return;
      }

      if (e.target.closest("#btn-batch-discuss")) {
        e.preventDefault();
        var chatPane = dEl("dossier-chat-pane");
        var modal = chatPane ? chatPane.closest("dialog") : null;
        if (chatPane) {
          chatPane.hidden = false;
          if (modal) modal.classList.add("has-chat-open");
        }
        var countAdded = 0;
        selectedSnippetIds.forEach(function (sId) {
          if (!attachedDiscussionItems.has(sId)) {
            attachedDiscussionItems.add(sId);
            countAdded++;
          }
          var targetCard = dEl(sId);
          if (targetCard) {
            targetCard.classList.remove("is-collapsed");
            targetCard.classList.add("is-expanded");
            var h = targetCard.querySelector(".snippet-card-header");
            if (h) h.setAttribute("aria-expanded", "true");
          }
        });
        appendDiscussionSystemNote(T("{n} Element(e) aus Multiselektion zur Diskussion hinzugefügt.", { n: countAdded }));
        selectedSnippetIds.clear();
        updateSelectionUI();
        renderAttachedChips();
        updateSnippetBadges();
        return;
      }

      if (e.target.closest("#btn-clear-selection")) {
        e.preventDefault();
        selectedSnippetIds.clear();
        updateSelectionUI();
        return;
      }

      // Shift/Cmd-Klick auf Snippet-Kartenkörper (nicht nur Header)
      var snippetCardArea = e.target.closest(".snippet-card");
      if (snippetCardArea && !e.target.closest("[data-card-toggle]") && !e.target.closest(".curation-btn") && !e.target.closest("a") && !e.target.closest(".card-select-checkbox") && !e.target.closest(".btn-clear-badge")) {
        var areaId = snippetCardArea.getAttribute("data-snippet-id") || snippetCardArea.id;
        if (e.shiftKey && areaId) {
          e.preventDefault();
          applySnippetRangeSelection(lastSelectedSnippetId, areaId, true);
          return;
        }
        if ((e.ctrlKey || e.metaKey) && areaId) {
          e.preventDefault();
          if (selectedSnippetIds.has(areaId)) {
            selectedSnippetIds.delete(areaId);
          } else {
            selectedSnippetIds.add(areaId);
            lastSelectedSnippetId = areaId;
          }
          updateSelectionUI();
          return;
        }
      }

      // 0. Card header toggle (collapse / expand & mouse selection)
      var cardToggle = e.target.closest("[data-card-toggle]");
      if (cardToggle) {
        if (!e.target.closest(".curation-btn") && !e.target.closest("a") && !e.target.closest(".card-select-checkbox") && !e.target.closest(".btn-clear-badge")) {
          var cardId = cardToggle.getAttribute("data-card-toggle");
          var card = dEl(cardId) || cardToggle.closest(".snippet-card");
          var sId = card ? (card.getAttribute("data-snippet-id") || card.id) : cardId;

          // Ctrl / Cmd + Click: Toggle element selection
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            if (selectedSnippetIds.has(sId)) {
              selectedSnippetIds.delete(sId);
            } else {
              selectedSnippetIds.add(sId);
              lastSelectedSnippetId = sId;
            }
            updateSelectionUI();
            return;
          }

          // Shift + Click: Range multiselection
          if (e.shiftKey) {
            e.preventDefault();
            applySnippetRangeSelection(lastSelectedSnippetId, sId, true);
            return;
          }

          // Regular click: Expand / Collapse
          e.preventDefault();
          lastSelectedSnippetId = sId;
          if (card) {
            var isCollapsed = card.classList.contains("is-collapsed");
            if (isCollapsed) {
              card.classList.remove("is-collapsed");
              card.classList.add("is-expanded");
              cardToggle.setAttribute("aria-expanded", "true");
            } else {
              card.classList.remove("is-expanded");
              card.classList.add("is-collapsed");
              cardToggle.setAttribute("aria-expanded", "false");
            }
          }
          return;
        }
      }

      // View Compact
      if (e.target.closest("#btn-view-compact")) {
        e.preventDefault();
        dScope().querySelectorAll(".snippet-card").forEach(function (c) {
          c.classList.add("is-collapsed");
          c.classList.remove("is-expanded");
          var h = c.querySelector(".snippet-card-header");
          if (h) h.setAttribute("aria-expanded", "false");
        });
        document.querySelectorAll("#btn-view-compact").forEach(function (b) { b.classList.add("is-active"); });
        document.querySelectorAll("#btn-view-detailed").forEach(function (b) { b.classList.remove("is-active"); });
        var btnToggleAll = dEl("btn-toggle-all-expand");
        if (btnToggleAll) btnToggleAll.textContent = "⊞ Alle ausklappen";
        return;
      }

      // View Detailed
      if (e.target.closest("#btn-view-detailed")) {
        e.preventDefault();
        dScope().querySelectorAll(".snippet-card").forEach(function (c) {
          c.classList.remove("is-collapsed");
          c.classList.add("is-expanded");
          var h = c.querySelector(".snippet-card-header");
          if (h) h.setAttribute("aria-expanded", "true");
        });
        document.querySelectorAll("#btn-view-detailed").forEach(function (b) { b.classList.add("is-active"); });
        document.querySelectorAll("#btn-view-compact").forEach(function (b) { b.classList.remove("is-active"); });
        var btnToggleAll = dEl("btn-toggle-all-expand");
        if (btnToggleAll) btnToggleAll.textContent = "⊟ Alle einklappen";
        return;
      }

      // Toggle All Expand / Collapse
      if (e.target.closest("#btn-toggle-all-expand")) {
        e.preventDefault();
        var hasCollapsed = !!dScope().querySelector(".snippet-card.is-collapsed");
        if (hasCollapsed) {
          dScope().querySelectorAll(".snippet-card").forEach(function (c) {
            c.classList.remove("is-collapsed");
            c.classList.add("is-expanded");
            var h = c.querySelector(".snippet-card-header");
            if (h) h.setAttribute("aria-expanded", "true");
          });
          var btnToggleAll = dEl("btn-toggle-all-expand");
          if (btnToggleAll) btnToggleAll.textContent = "⊟ Alle einklappen";
          var btnD = dEl("btn-view-detailed");
          var btnC = dEl("btn-view-compact");
          if (btnD) btnD.classList.add("is-active");
          if (btnC) btnC.classList.remove("is-active");
        } else {
          dScope().querySelectorAll(".snippet-card").forEach(function (c) {
            c.classList.add("is-collapsed");
            c.classList.remove("is-expanded");
            var h = c.querySelector(".snippet-card-header");
            if (h) h.setAttribute("aria-expanded", "false");
          });
          var btnToggleAll = dEl("btn-toggle-all-expand");
          if (btnToggleAll) btnToggleAll.textContent = "⊞ Alle ausklappen";
          var btnD = dEl("btn-view-detailed");
          var btnC = dEl("btn-view-compact");
          if (btnD) btnD.classList.remove("is-active");
          if (btnC) btnC.classList.add("is-active");
        }
        return;
      }

      // Filter kind pill
      var pillKind = e.target.closest(".dossier-filter-pill[data-filter-kind]");
      if (pillKind) {
        e.preventDefault();
        var grp = pillKind.closest(".dossier-filter-group");
        if (grp) grp.querySelectorAll(".dossier-filter-pill[data-filter-kind]").forEach(function (p) { p.classList.remove("is-active"); });
        pillKind.classList.add("is-active");
        applyDossierFilters();
        return;
      }

      // Filter status pill
      var pillStatus = e.target.closest(".dossier-filter-pill[data-filter-status]");
      if (pillStatus) {
        e.preventDefault();
        var grp = pillStatus.closest(".dossier-filter-group");
        if (grp) grp.querySelectorAll(".dossier-filter-pill[data-filter-status]").forEach(function (p) { p.classList.remove("is-active"); });
        pillStatus.classList.add("is-active");
        applyDossierFilters();
        return;
      }

      // Clear search
      if (e.target.closest("#btn-clear-dossier-search")) {
        e.preventDefault();
        var sInput = dEl("dossier-search-input");
        if (sInput) {
          sInput.value = "";
          sInput.focus();
        }
        applyDossierFilters();
        return;
      }

      // Reset filters
      if (e.target.closest("#btn-reset-dossier-filters")) {
        e.preventDefault();
        var sInput = dEl("dossier-search-input");
        if (sInput) sInput.value = "";
        dScope().querySelectorAll(".dossier-filter-pill[data-filter-kind]").forEach(function (p) {
          p.classList.toggle("is-active", p.getAttribute("data-filter-kind") === "all");
        });
        dScope().querySelectorAll(".dossier-filter-pill[data-filter-status]").forEach(function (p) {
          p.classList.toggle("is-active", p.getAttribute("data-filter-status") === "all");
        });
        applyDossierFilters();
        return;
      }

      // 1. Confirm button (Single card)
      var btnConf = e.target.closest('.curation-btn[data-action="confirm"]');
      if (btnConf) {
        e.preventDefault();
        var sId = btnConf.getAttribute("data-snippet");
        storeVote(sId, { vote: "confirm", queued: false, drafted: false });
        updateSnippetBadges();
        if (localApiReachable()) {
          try {
            fetch(localApi("/api/curation/vote"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ snippet_id: sId, vote: "confirm", guide_kind: activeGuideKind() })
            }).catch(function () {});
          } catch (err) {}
        }
        return;
      }

      // 2. Dismiss button (Single card)
      var btnDism = e.target.closest('.curation-btn[data-action="dismiss"]');
      if (btnDism) {
        e.preventDefault();
        var sId = btnDism.getAttribute("data-snippet");
        storeVote(sId, { vote: "dismiss", queued: false, drafted: false });
        updateSnippetBadges();
        if (localApiReachable()) {
          try {
            fetch(localApi("/api/curation/vote"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ snippet_id: sId, item_id: sId, vote: "dismiss", guide_kind: activeGuideKind() })
            }).catch(function () {});
          } catch (err) {}
        }
        return;
      }

      // 3. Discuss toggle button on card
      var btnDisc = e.target.closest('.curation-btn[data-action="discuss"]');
      if (btnDisc) {
        e.preventDefault();
        var sId = btnDisc.getAttribute("data-snippet") || (btnDisc.closest(".snippet-card") ? btnDisc.closest(".snippet-card").getAttribute("data-snippet-id") : null);
        if (sId) {
          toggleDiscussionItem(sId);
        }
        return;
      }

      // 4a. Suchtreffer aus der Diskussion nehmen
      var btnDetachHit = e.target.closest(".btn-detach-hit");
      if (btnDetachHit) {
        e.preventDefault();
        excludedHits.add(btnDetachHit.getAttribute("data-item-id"));
        renderAttachedChips();
        return;
      }
      // 4b. Chip anklicken: Element im Dossier zeigen
      var btnGoto = e.target.closest(".chat-chip-goto");
      if (btnGoto) {
        e.preventDefault();
        var gc = cardFor(btnGoto.getAttribute("data-item-id"));
        if (gc) {
          if (gc.style.display === "none") gc.style.display = "";
          gc.classList.remove("is-collapsed");
          gc.classList.add("is-expanded");
          var gh = gc.querySelector(".snippet-card-header");
          if (gh) gh.setAttribute("aria-expanded", "true");
          scrollCardIntoPane(gc, "start");
          gc.classList.add("rec-jump-focus");
          setTimeout(function () { gc.classList.remove("rec-jump-focus"); }, 1600);
        }
        return;
      }
      // 4. Detach item button from chip
      var btnDetach = e.target.closest(".btn-detach-item");
      if (btnDetach) {
        e.preventDefault();
        var dId = btnDetach.getAttribute("data-item-id");
        if (dId) {
          attachedDiscussionItems.delete(dId);
          appendDiscussionSystemNote(T("Element <code>{id}</code> aus Diskussion entfernt.", { id: dId }));
          renderAttachedChips();
          updateSnippetBadges();
        }
        return;
      }

      // 5. Clear all attached items
      var btnClear = e.target.closest("#btn-clear-attached");
      if (btnClear) {
        e.preventDefault();
        attachedDiscussionItems.clear();
        searchHits().forEach(function (id) { excludedHits.add(id); });
        appendDiscussionSystemNote(T("Alle Elemente aus der Diskussion gelöst."));
        renderAttachedChips();
        updateSnippetBadges();
        return;
      }

      // 6. Header toggle button for workbench chat
      var btnToggleChat = e.target.closest("#btn-toggle-workbench-chat");
      if (btnToggleChat) {
        e.preventDefault();
        var chatPane = dEl("dossier-chat-pane");
        var modal = chatPane ? chatPane.closest("dialog") : null;
        if (chatPane) {
          var willHide = !chatPane.hidden;
          chatPane.hidden = willHide;
          if (modal) modal.classList.toggle("has-chat-open", !willHide);
          // Schließen beendet nur die Ansicht; der Fokus bleibt für das erneute Öffnen erhalten
          renderAttachedChips();
        }
        return;
      }

      // 7. Chat pane close button
      var btnCloseChat = e.target.closest("#btn-close-chat-pane");
      if (btnCloseChat) {
        e.preventDefault();
        var chatPane = dEl("dossier-chat-pane");
        var modal = chatPane ? chatPane.closest("dialog") : null;
        if (chatPane) {
          chatPane.hidden = true;
          if (modal) modal.classList.remove("has-chat-open");
        }
        renderAttachedChips();
        return;
      }

      // 7b. Chat bubble contribution actions
      if (e.target.closest('[data-contribution-submit], [data-contributions-submit]')) {
        draftSnippetVotes();
      }
      if (e.target.closest('[data-action="open-review-drawer"]')) {
        e.preventDefault();
        draftSnippetVotes();
        if (window.AutodocsContributions && typeof window.AutodocsContributions.openDrawer === "function") {
          window.AutodocsContributions.openDrawer("list");
        } else {
          var openBtn = document.querySelector("[data-contributions-open], [data-review-open]");
          if (openBtn) openBtn.click();
        }
        return;
      }

      if (e.target.closest('[data-action="export-curation-json"]')) {
        e.preventDefault();
        var exportBtn = document.querySelector("[data-contributions-export], [data-review-export]");
        if (exportBtn) {
          exportBtn.click();
        } else {
          var storeItems = loadContributionEntries();
          var exportPayload = {
            schema: "autodocs-contributions@1",
            exported_at: new Date().toISOString(),
            entries: storeItems
          };
          var blob = new Blob([JSON.stringify(exportPayload, null, 2) + "\n"], { type: "application/json" });
          var a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "autodocs-contributions-" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
          a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        }
        return;
      }

      // 8. Workbench quick prompt chips
      var wbChip = e.target.closest(".workbench-prompt-chip");
      if (wbChip) {
        e.preventDefault();
        var prompt = wbChip.getAttribute("data-prompt");
        if (wbChip.classList.contains("chip-criticism") || (prompt && prompt.endsWith(": "))) {
          var chatInput = dEl("chat-pane-input");
          if (chatInput) {
            chatInput.value = prompt;
            chatInput.focus();
            if (chatInput.setSelectionRange) {
              chatInput.setSelectionRange(chatInput.value.length, chatInput.value.length);
            }
          }
        } else {
          sendWorkbenchMessage(prompt);
        }
        return;
      }

      // 9a. Exit 1: Submit proposal to curation queue (Review-Paket)
      var btnSubmitProp = e.target.closest("#btn-submit-workbench-proposal");
      if (btnSubmitProp) {
        e.preventDefault();
        submitWorkbenchProposal();
        return;
      }

      // 9b. Exit 2: Apply proposal directly as justified locally in dossier
      var btnApplyLocal = e.target.closest("#btn-apply-justified-locally");
      if (btnApplyLocal) {
        e.preventDefault();
        applyProposalLocallyJustified();
        return;
      }

      // 9c. Dismiss proposal
      var btnDismissProp = e.target.closest("#btn-dismiss-proposal");
      if (btnDismissProp) {
        e.preventDefault();
        var propBox = dEl("chat-pane-proposal-box");
        if (propBox) propBox.hidden = true;
        appendDiscussionSystemNote(T("Kurationsvorschlag verworfen."));
        return;
      }

      // 10. Backward compatibility for legacy inline chips / queue button if present
      var oldChip = e.target.closest(".snippet-chip");
      if (oldChip) {
        e.preventDefault();
        var sId = oldChip.getAttribute("data-snippet");
        var prompt = oldChip.getAttribute("data-prompt");
        openDiscussionForItem(sId);
        sendWorkbenchMessage(prompt);
        return;
      }
      var oldQueue = e.target.closest(".btn-submit-curation-queue");
      if (oldQueue) {
        e.preventDefault();
        submitWorkbenchProposal();
        return;
      }
    });

    // Change listener for inline model selects inside raw subtab controls
    document.addEventListener("change", function (e) {
      var selectModel = e.target.closest(".subtab-select-model");
      if (selectModel) {
        // Ausdrückliche Wahl bleibt bei späterem Neufüllen erhalten und gilt für neue Reiter.
        selectModel.setAttribute("data-user-choice", "1");
        rawWorkbenchState.lastPreviewChoice = selectModel.value;
        syncPreviewEffort(selectModel);
      }
      var selectEffort = e.target.closest(".subtab-select-effort");
      if (selectEffort) selectEffort.setAttribute("data-user-choice", "1");
    });

    // Form submission
    document.addEventListener("submit", function (e) {
      var wbForm = e.target.closest("#chat-pane-form");
      if (wbForm) {
        e.preventDefault();
        var input = dEl("chat-pane-input");
        if (input && input.value.trim()) {
          var val = input.value.trim();
          input.value = "";
          sendWorkbenchMessage(val);
        }
        return;
      }

      var legacyForm = e.target.closest(".snippet-chat-input-form");
      if (legacyForm) {
        e.preventDefault();
        var sId = legacyForm.getAttribute("data-snippet");
        var inp = legacyForm.querySelector(".snippet-msg-input");
        if (inp && inp.value.trim()) {
          var text = inp.value.trim();
          inp.value = "";
          openDiscussionForItem(sId);
          sendWorkbenchMessage(text);
        }
      }
    });

    // Input listener for dossier real-time live search & prompt token count
    document.addEventListener("input", function (e) {
      if (e.target && e.target.id === "dossier-search-input") {
        applyDossierFilters();
      }
      if (e.target && e.target.id === "raw-prompt-textarea") {
        updatePromptTokenCount(e.target.closest("dialog"));
      }
    });

    // Keyboard support for accessible card toggles, range multiselection, and Esc reset
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (selectedSnippetIds.size > 0) {
          e.preventDefault();
          e.stopPropagation();
          selectedSnippetIds.clear();
          updateSelectionUI();
          return;
        }
      }

      if (e.shiftKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        var activeEl = document.activeElement;
        var focusedCard = activeEl ? activeEl.closest(".snippet-card") : null;
        if (!focusedCard && lastSelectedSnippetId) {
          focusedCard = dEl(lastSelectedSnippetId);
        }
        if (focusedCard) {
          var visibleCards = getVisibleSnippetCards();
          var cardIds = visibleCards.map(function (c) { return c.getAttribute("data-snippet-id") || c.id; });
          var currId = focusedCard.getAttribute("data-snippet-id") || focusedCard.id;
          var currIdx = cardIds.indexOf(currId);
          if (currIdx !== -1) {
            var nextIdx = e.key === "ArrowDown" ? currIdx + 1 : currIdx - 1;
            if (nextIdx >= 0 && nextIdx < cardIds.length) {
              e.preventDefault();
              var targetCard = visibleCards[nextIdx];
              var targetId = cardIds[nextIdx];
              selectedSnippetIds.add(currId);
              selectedSnippetIds.add(targetId);
              lastSelectedSnippetId = targetId;
              updateSelectionUI();
              var targetHeader = targetCard.querySelector(".snippet-card-header");
              if (targetHeader && typeof targetHeader.focus === "function") {
                targetHeader.focus();
              }
              return;
            }
          }
        }
      }

      if (e.key === "Enter" || e.key === " ") {
        var header = e.target.closest("[data-card-toggle]");
        if (header && !e.target.closest(".curation-btn") && !e.target.closest("a") && !e.target.closest(".card-select-checkbox") && !e.target.closest(".btn-clear-badge")) {
          e.preventDefault();
          header.click();
        }
      }
    });

    function getOfflineWorkbenchReply(attachedIds, message) {
      var lower = message.toLowerCase();
      var items = attachedIds.map(function (id) {
        var card = dEl(id);
        return {
          id: id,
          sws: card ? (card.getAttribute("data-sws") || id) : id,
          doc: (card && card.getAttribute("data-doc")) || T("AUTOSAR Spezifikation"),
          isConstituting: card ? card.hasAttribute("data-is-constituting") : false,
          name: card ? (card.getAttribute("data-name") || id) : id
        };
      });

      if (items.length === 0) {
        return {
          reply: T("Aktuell ist kein Element im Diskussions-Fokus. Wähle im Dossier ein oder mehrere Elemente (Inbound-Snippets oder konstituierende Records) mit „💬 Mit KI diskutieren“ aus."),
          suggestion: null,
          rationale: ""
        };
      }

      var itemsList = items.map(function (it) {
        return "• " + it.id + " (" + (it.isConstituting ? T("Konstituierend · {kind}", { kind: it.name }) : T("Inbound aus {doc}", { doc: it.doc })) + ")";
      }).join("\n");

      if (lower.indexOf("woher") !== -1 || lower.indexOf("herkunft") !== -1 || lower.indexOf("quelle") !== -1) {
        return {
          reply: T("Herkunftsnachweis (Offline-Modus) für {n} fokussierte(s) Element(e):\n\n{items}\n\nAlle Elemente stammen aus unveränderlichen, im Repository gepinnten Spezifikationen und bilden den Audit-Trail für das Modul.", { n: items.length, items: itemsList }),
          suggestion: null,
          rationale: ""
        };
      }
      if (lower.indexOf("sinn") !== -1 || lower.indexOf("zweck") !== -1 || lower.indexOf("warum") !== -1 || lower.indexOf("relevan") !== -1 || lower.indexOf("schnittstelle") !== -1 || lower.indexOf("beziehung") !== -1) {
        return {
          reply: T("Schnittstellenbezug & Kontext:\n\n{items}\n\nDie konstituierenden APIs definieren den Kernvertrag des Moduls, während Inbound-Snippets die verbindlichen Aufrufe und Rollenverteilungen durch Nachbarmodule belegen.", { items: itemsList }),
          suggestion: null,
          rationale: ""
        };
      }
      if (lower.indexOf("falsch") !== -1 || lower.indexOf("beanstand") !== -1 || lower.indexOf("ausschlie") !== -1 || lower.indexOf("irrelevant") !== -1 || lower.indexOf("nicht konstituierend") !== -1 || lower.indexOf("stimmt nicht") !== -1) {
        var isSubstantiated = message.trim().length >= 25 && (
          lower.indexOf("weil") !== -1 || lower.indexOf("da ") !== -1 || lower.indexOf("grund") !== -1 ||
          lower.indexOf("begründ") !== -1 || lower.indexOf("treiber") !== -1 || lower.indexOf("schnittstelle") !== -1 ||
          lower.indexOf("schicht") !== -1 || lower.indexOf("redundant") !== -1 || lower.indexOf("intern") !== -1 ||
          lower.indexOf("architektur") !== -1 || lower.indexOf("nicht konstituierend") !== -1 || lower.indexOf("falsch für") !== -1 ||
          lower.indexOf("soll ausgeschlossen") !== -1 || lower.indexOf("ausgeschlossen werden") !== -1 || lower.indexOf("kein bezug") !== -1
        );
        if (!isSubstantiated) {
          return {
            reply: T("Deine Beanstandung zu den ausgewählten Elementen wurde registriert.\n\nUm die Beanstandung fachlich zu prüfen und als „begründet“ zu akzeptieren, ist eine stichhaltige technische Begründung erforderlich (z. B. Schichtentrennung, falsche Modulzuordnung, Redundanz oder Architekturwiderspruch).\n\nBitte erläutere kurz: *Warum genau* ist die Zuordnung oder Eigenschaft falsch?"),
            suggestion: null,
            rationale: ""
          };
        }
        var targets = items.map(function (it) { return it.id; }).join(", ");
        return {
          reply: T("✓ Fachliche Prüfung bestanden: Deine Begründung („{msg}“) ist plausibel und stichhaltig.\n\nIch habe einen gemeinsamen Kurationsvorschlag formuliert. Du kannst ihn im Vorschlags-Dialog unten entweder in die Curation-Queue einreihen (Exit 1) oder direkt als „begründet beanstandet“ im Dossier vermerken (Exit 2).", { msg: message }),
          suggestion: "[STATUS: EXCLUDE_OR_REVISE]\nElemente im Fokus: " + targets + "\nBegründung (durch KI geprüft): " + message,
          rationale: "Im Multi-Item-Curation-Dialog begründet beanstandet: " + message
        };
      }
      return {
        reply: T("Fokus auf {n} Element(e):\n\n{items}\n\nStelle Fragen zu Herkunft, Schnittstellenbezug oder formuliere Beanstandungen für die Curation-Queue.", { n: items.length, items: itemsList }),
        suggestion: null,
        rationale: ""
      };
    }

    // Kontext für Anfragen mit eigenem Schlüssel: Text der Karten im Fokus, wie der
    // Nutzer ihn sieht (Form wie package_context in _src/tools/ai_discuss.py).
    function workbenchContext(ids, primaryId) {
      function item(id) {
        var c = dEl(id);
        if (!c) return { record_id: id, requirement_text: "" };
        var body = c.querySelector(".snippet-card-body");
        var head = "[" + (c.getAttribute("data-sws") || id) + "] " + (c.getAttribute("data-name") || id) +
          (c.getAttribute("data-doc") ? " (" + c.getAttribute("data-doc") + ")" : "");
        return { record_id: id, requirement_text: head + "\n" + (body ? body.textContent.replace(/\s+/g, " ").trim() : "") };
      }
      var path = location.pathname;
      var primary = item(primaryId);
      return {
        record_id: primaryId,
        universe: /\/foundation\//.test(path) ? "AUTOSAR Foundation" :
          (/\/adaptive\//.test(path) ? "AUTOSAR Adaptive Platform" : "AUTOSAR Classic Platform"),
        module: dossierSubject(),
        requirement_text: primary.requirement_text.slice(0, 6000),
        attached_items: ids.filter(function (id) { return id !== primaryId; }).map(item)
      };
    }

    // Herkunft der Antwort (Zugang und Modell) unter der Sprechblase.
    function appendAnswerMeta(bubble, text) {
      if (!text) return;
      var meta = document.createElement("div");
      meta.className = "chat-answer-meta";
      meta.textContent = text;
      bubble.appendChild(meta);
    }

    var cachedContributionRole = "";
    function refreshCachedContributionRole() {
      try {
        if (window.AiAccess && window.AiAccess.contributions && typeof window.AiAccess.contributions.role === "function") {
          var r = window.AiAccess.contributions.role();
          if (typeof r === "string" && r) cachedContributionRole = r;
          else if (r && typeof r.then === "function") {
            r.then(function (val) { if (typeof val === "string" && val) cachedContributionRole = val; }, function () {});
          }
        }
      } catch (e) {}
    }

    function currentContributionRole() {
      if (window.AiAccess && window.AiAccess.contributions && typeof window.AiAccess.contributions.role === "function") {
        try {
          var r = window.AiAccess.contributions.role();
          if (typeof r === "string" && r) return r;
        } catch (e) {}
      }
      if (cachedContributionRole) return cachedContributionRole;
      if (typeof window.__autodocsContributionRole === "string" && window.__autodocsContributionRole) {
        return window.__autodocsContributionRole;
      }
      if (window.AiAccess && typeof window.AiAccess.snapshot === "function") {
        try {
          var snap = window.AiAccess.snapshot() || {};
          if (typeof snap.role === "string" && snap.role) return snap.role;
          if (snap.curator) return "curator";
          if (snap.admin) return "admin";
        } catch (e2) {}
      }
      return "user";
    }

    function currentDossierFragmentSha() {
      var m = document.querySelector("dialog.dossier-modal[open]") || document;
      var el = m.querySelector("[data-fragment-sha]") || document.querySelector("[data-fragment-sha]");
      var sha = el && el.getAttribute("data-fragment-sha");
      if (sha && /^[0-9a-f]{64}$/i.test(sha)) return sha.toLowerCase();
      var codeEl = m.querySelector("code");
      if (codeEl && /^[0-9a-f]{64}$/i.test((codeEl.textContent || "").trim())) {
        return (codeEl.textContent || "").trim().toLowerCase();
      }
      return "0000000000000000000000000000000000000000000000000000000000000000";
    }

    function syncLocalOnlyExits() {
      var localOk = localApiReachable();
      document.querySelectorAll("#btn-apply-justified-locally, [data-curation-local-exit]").forEach(function (btn) {
        btn.hidden = !localOk;
      });
    }

    function addContributionDraft(seed) {
      if (window.AutodocsContributions && typeof window.AutodocsContributions.addDraft === "function") {
        return window.AutodocsContributions.addDraft(seed);
      }
      var st = contributionsStore();
      if (!st || typeof st.add !== "function") return null;
      var base = detectContributionSubjectBase(dossierSubject());
      var rec = {
        schema: "contribution@1",
        id: newContributionId(),
        kind: seed.kind || "feedback",
        action: seed.action || "hinweis",
        subject: Object.assign({ universe: base.universe, release: base.release, view: base.view }, seed.subject || {}),
        seen: Object.assign({ at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z") }, seed.seen || {}),
        body: Object.assign({}, seed.body || {}),
        created_at: new Date().toISOString().replace(/\.\d{3}Z$/, "Z")
      };
      if (window.ContributionsCore && typeof window.ContributionsCore.normalize === "function") {
        try { rec = window.ContributionsCore.normalize(rec); } catch (e) {}
      }
      return st.add(rec);
    }

    function draftSnippetVotes(skipSet) {
      var votes = loadVotes();
      var base = detectContributionSubjectBase(dossierSubject());
      var changedVotes = false;
      Object.keys(votes).forEach(function (vk) {
        var rec = votes[vk];
        if (!rec || rec.drafted) return;
        var sId = vk.replace(/^impl:/, "");
        if (skipSet && skipSet.has(sId)) return;
        var thumbAction = (rec.vote === "confirm" || rec.vote === "justified_confirm") ? "thumbs_up"
          : ((rec.vote === "dismiss" || rec.vote === "justified_dismiss") ? "thumbs_down" : "");
        if (!thumbAction) return;
        try {
          addContributionDraft({
            kind: "feedback",
            action: thumbAction,
            subject: {
              universe: base.universe,
              release: base.release,
              view: base.view,
              element_id: sId
            },
            body: rec.rationale ? { rationale: String(rec.rationale).slice(0, 2000) } : {}
          });
          votes[vk] = Object.assign({}, rec, { drafted: true, queued: true });
          changedVotes = true;
        } catch (e) {}
      });
      if (changedVotes) {
        try { localStorage.setItem(VOTE_STORE, JSON.stringify(votes)); } catch (e2) {}
      }
    }

    function showWorkbenchProposal(data, attachedIds, primaryId) {
      var propBox = dEl("chat-pane-proposal-box");
      if (!propBox) return;
      if (!data || !data.suggestion) { propBox.hidden = true; return; }
      var propText = dEl("chat-pane-proposal-text");
      var propBtn = dEl("btn-submit-workbench-proposal");
      if (!propText || !propBtn) return;
      syncLocalOnlyExits();
      propText.textContent = data.suggestion + "\n\n" + T("Begründung:") + " " + (data.rationale || "");
      propBox.hidden = false;
      var thr = dEl("chat-pane-thread");
      if (thr) thr.scrollTop = thr.scrollHeight;
      propBtn.dataset.suggestion = data.suggestion;
      propBtn.dataset.rationale = data.rationale || "";
      propBtn.dataset.attachedIds = JSON.stringify(attachedIds);
      propBtn.dataset.primaryId = primaryId;
    }

    async function sendWorkbenchMessage(message) {
      var thread = dEl("chat-pane-thread");
      if (!thread) return;

      var attachedIds = focusIds();
      var primaryId = attachedIds.length > 0 ? attachedIds[0] : dossierSubject();

      var userBubble = document.createElement("div");
      userBubble.className = "chat-bubble bubble-user";
      userBubble.textContent = message;
      thread.appendChild(userBubble);
      thread.scrollTop = thread.scrollHeight;

      var assistantBubble = document.createElement("div");
      assistantBubble.className = "chat-bubble bubble-assistant";
      assistantBubble.textContent = T("Analysiere Fokus-Kontext…");
      thread.appendChild(assistantBubble);
      thread.scrollTop = thread.scrollHeight;

      var access = window.AiAccess;
      var aiRoute = access ? await access.route() : { kind: "local" };
      if (aiRoute.kind === "none") {
        // Ohne Anmeldung oder Modell: Einladung statt simulierter Antwort.
        assistantBubble.textContent = "";
        assistantBubble.appendChild(access.gate(aiRoute.reason));
        var inp = dEl("chat-pane-input");
        if (inp) inp.value = message;
        thread.scrollTop = thread.scrollHeight;
        return;
      }
      if (aiRoute.kind === "byok") {
        assistantBubble.textContent = T("KI überlegt… ({route})", { route: access.routeLabel(aiRoute) });
        try {
          var reply = await access.discuss({
            route: aiRoute,
            message: message,
            context: workbenchContext(attachedIds, primaryId),
            onDelta: function (delta, all) {
              assistantBubble.textContent = all;
              thread.scrollTop = thread.scrollHeight;
            },
            // Gemini-Abo ohne Streaming: Zwischenstand statt „KI überlegt…“.
            onStatus: function (status) { assistantBubble.textContent = status; }
          });
          assistantBubble.textContent = reply.reply;
          appendAnswerMeta(assistantBubble, access.answerLabel(reply, aiRoute));
          showWorkbenchProposal(reply, attachedIds, primaryId);
        } catch (err) {
          assistantBubble.textContent = T("⚠️ Keine KI-Antwort: {err}", { err: String((err && err.message) || err) });
        }
        thread.scrollTop = thread.scrollHeight;
        return;
      }

      try {
        var res = await fetch(localApi("/api/discuss"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "chat",
            record_id: primaryId,
            attached_ids: attachedIds,
            message: message,
            provider: aiRoute.cli || undefined,
            fallback: aiRoute.fallback || undefined
          })
        });
        var data = await res.json();
        assistantBubble.textContent = data.reply || data.error || T("Keine Antwort erhalten.");
        if (data.reply && access) appendAnswerMeta(assistantBubble, access.answerLabel(data, aiRoute));
        showWorkbenchProposal(data, attachedIds, primaryId);
      } catch (err) {
        var offlineReply = getOfflineWorkbenchReply(attachedIds, message);
        assistantBubble.textContent = offlineReply.reply;
        showWorkbenchProposal(offlineReply, attachedIds, primaryId);
      }
      thread.scrollTop = thread.scrollHeight;
    }

    function submitWorkbenchProposal() {
      var propBtn = dEl("btn-submit-workbench-proposal");
      if (!propBtn) return;
      var suggestion = propBtn.dataset.suggestion || "";
      var rationale = propBtn.dataset.rationale || "";
      var primaryId = propBtn.dataset.primaryId || dossierSubject();
      var attachedIds = [];
      try {
        attachedIds = JSON.parse(propBtn.dataset.attachedIds || "[]");
      } catch (e) {
        attachedIds = focusIds();
      }
      if (attachedIds.length === 0) {
        attachedIds = [primaryId];
      }

      var thread = dEl("chat-pane-thread");
      var role = currentContributionRole();
      var isCurator = (role === "curator" || role === "admin");
      var draftKind = isCurator ? "kuratierung" : "feedback";
      var base = detectContributionSubjectBase(dossierSubject());
      var fragSha = currentDossierFragmentSha();

      attachedIds.forEach(function (id) {
        var card = dEl(id);
        var name = card ? (card.getAttribute("data-name") || id) : id;
        var itemRationale = rationale || ("Beanstandung für " + id + " (" + name + "): " + (suggestion || "Ausschluss/Revision"));
        var subject = {
          universe: base.universe,
          release: base.release,
          view: base.view,
          element_id: id
        };
        var seen = { fragment_sha256: fragSha };
        var body = isCurator
          ? { rationale: String(itemRationale).slice(0, 2000), proposal: String(suggestion || "").slice(0, 8000) }
          : { text: (itemRationale + "\n\n" + T("Hinweis: Ein fachliches Review erfordert den KI-Dialog.")).slice(0, 4000) };

        try {
          addContributionDraft({
            kind: draftKind,
            action: isCurator ? "invalidate_ai_text" : "hinweis",
            subject: subject,
            meta: { title: name || id },
            seen: seen,
            body: body
          });
        } catch (err) {}

        storeVote(id, { vote: "dismiss", queued: true, drafted: true, rationale: rationale });

        if (localApiReachable()) {
          try {
            fetch(localApi("/api/curation/vote"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ item_id: id, snippet_id: id, vote: "dismiss", guide_kind: activeGuideKind(), rationale: rationale, reviewer: role })
            }).catch(function () {});
          } catch (e) {}
        }
      });

      draftSnippetVotes();
      syncReviewBar();
      var propBox = dEl("chat-pane-proposal-box");
      if (propBox) propBox.hidden = true;
      updateSnippetBadges();

      if (thread) {
        var totalEntries = loadContributionEntries().length;
        var conf = document.createElement("div");
        conf.className = "chat-bubble bubble-assistant";
        conf.innerHTML =
          T("✓ <strong>Entwurf in „Beiträge“ übernommen.</strong><br>") +
          T("Für <strong>{n}</strong> Element(e) ({ids}) wurde ein Beitrag (<code>{kind}</code>) als Entwurf erfasst.<br>", { n: attachedIds.length, ids: escHtml(attachedIds.join(", ")), kind: escHtml(draftKind) }) +
          T("In „Beiträge“ liegen jetzt <strong>{n}</strong> Eintrag/Einträge.<br><br>", { n: totalEntries }) +
          "<div style='display:flex; gap:0.5rem; margin-top:0.4rem;'>" +
            "<button type=\"button\" class=\"curation-btn\" data-action=\"open-review-drawer\" style=\"padding:4px 10px; cursor:pointer;\">" + T("📦 Beiträge öffnen") + "</button>" +
            "<button type=\"button\" class=\"curation-btn\" data-action=\"export-curation-json\" style=\"padding:4px 10px; cursor:pointer;\">" + T("⬇️ JSON exportieren") + "</button>" +
          "</div>";
        thread.appendChild(conf);
        thread.scrollTop = thread.scrollHeight;
      }
    }

    function applyProposalLocallyJustified() {
      if (!localApiReachable()) {
        syncLocalOnlyExits();
        return;
      }
      var propBtn = dEl("btn-submit-workbench-proposal");
      var rationale = propBtn ? (propBtn.dataset.rationale || "") : "";
      var primaryId = (propBtn && propBtn.dataset.primaryId) || dossierSubject();
      var attachedIds = [];
      try {
        attachedIds = JSON.parse(propBtn ? (propBtn.dataset.attachedIds || "[]") : "[]");
      } catch (e) {
        attachedIds = focusIds();
      }
      if (attachedIds.length === 0) {
        attachedIds = [primaryId];
      }

      var thread = dEl("chat-pane-thread");
      var role = currentContributionRole();

      attachedIds.forEach(function (id) {
        storeVote(id, { vote: "justified_dismiss", queued: false, rationale: rationale, justified_by_ai: true });

        try {
          fetch(localApi("/api/curation/vote"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ item_id: id, snippet_id: id, vote: "dismiss", rationale: rationale, reviewer: role })
          }).catch(function () {});
        } catch (e) {}
      });

      var propBox = dEl("chat-pane-proposal-box");
      if (propBox) propBox.hidden = true;

      updateSnippetBadges();

      if (thread) {
        var conf = document.createElement("div");
        conf.className = "chat-bubble bubble-assistant";
        conf.innerHTML =
          T("✓ <strong>Direkt als „begründet beanstandet“ im Dossier vermerkt.</strong><br>") +
          T("Für <strong>{n}</strong> Element(e) ({ids}) wurde die Beanstandung mit der KI-Begründung im lokalen Audit-Trail markiert. Das Element wird im Dossier hervorgehoben und kann jederzeit über das <code>✕</code> an der Badge zurückgesetzt werden.", { n: attachedIds.length, ids: escHtml(attachedIds.join(", ")) });
        thread.appendChild(conf);
        thread.scrollTop = thread.scrollHeight;
      }
    }

    function onContributionsStoreSync() {
      var entries = loadContributionEntries();
      var pkgIds = new Set();
      entries.forEach(function (entry) {
        var rec = entry && entry.record ? entry.record : entry;
        var elId = rec && rec.subject && rec.subject.element_id;
        if (elId) {
          pkgIds.add(voteKey(elId, "user"));
          pkgIds.add(voteKey(elId, "impl"));
        }
      });
      var currentVotes = loadVotes();
      Object.keys(currentVotes).forEach(function (sid) {
        if (currentVotes[sid].queued && !pkgIds.has(sid)) {
          var upd = loadVotes();
          upd[sid] = Object.assign({}, upd[sid], { queued: false, drafted: false });
          try { localStorage.setItem(VOTE_STORE, JSON.stringify(upd)); } catch (e) {}
        }
      });
      syncReviewBar();
      updateSnippetBadges();
    }

    try {
      window.addEventListener("autodocs:contributions-changed", onContributionsStoreSync);
      window.addEventListener("ara-package-changed", onContributionsStoreSync);
    } catch (e) {}

    // Reset discussion and selection state whenever a dossier modal is closed
    document.querySelectorAll("dialog.dossier-modal").forEach(function (modal) {
      modal.addEventListener("close", function () {
        var chatPane = modal.querySelector("#dossier-chat-pane");
        if (chatPane) chatPane.hidden = true;
        modal.classList.remove("has-chat-open");
        attachedDiscussionItems.clear();
        selectedSnippetIds.clear();
        updateSelectionUI();
        renderAttachedChips();
        updateSnippetBadges();
      });
    });

    // Modelllisten der Vorschau-Reiter aus dem KI-Zugang füllen und bei jeder Änderung nachziehen
    // (Schlüssel verbunden oder entfernt, lokaler Dienst gefunden, Modell gewählt).
    refreshPreviewModelSelects();
    refreshCachedContributionRole();
    syncLocalOnlyExits();
    window.addEventListener("aiaccess-change", function () {
      refreshPreviewModelSelects();
      refreshCachedContributionRole();
      syncLocalOnlyExits();
    });
    if (window.AiAccess && typeof window.AiAccess.route === "function") {
      window.AiAccess.route().then(function () {
        refreshPreviewModelSelects();
        refreshCachedContributionRole();
        syncLocalOnlyExits();
      }, function () {});
    }

    bindDossierModeTabEnhancements();
    syncReviewBar();
    updateSnippetBadges();
  }

  function bindDossierControls() {
    document.addEventListener("click", function (e) {
      var badge = e.target.closest(".ai-badge");
      var badgeButton = e.target.closest(".ai-badge-dossier-btn");
      // Badge-Text und die Badge selbst öffnen das Modal nicht.
      // Nur der Icon-Button (zugleich .dossier-open-link) tut das.
      var trigger = null;
      if (!(badge && !badgeButton)) {
        trigger = badgeButton || e.target.closest(".dossier-open-link");
      }
      if (trigger) {
        e.preventDefault();
        var targetId = trigger.getAttribute("data-dossier-target");
        var modal = targetId ? document.getElementById(targetId) : null;
        if (!modal && !targetId) {
          modal = document.querySelector("dialog.dossier-modal");
        }
        function openFoundModal(m) {
          var targetMode = trigger.getAttribute("data-view-mode");
          var tabToClick = null;
          if (targetMode) {
            tabToClick = m.querySelector('.dossier-mode-tab[data-view-mode="' + targetMode + '"]');
          }
          if (!tabToClick) {
            tabToClick = m.querySelector('.dossier-mode-tab[data-view-mode="prompt"]') || m.querySelector('.dossier-mode-tab[data-view-mode="raw"]');
          }
          if (tabToClick) tabToClick.click();
          if (typeof window.autodocsHydrateDossier === "function") window.autodocsHydrateDossier(m);
          try {
            if (!m.open) {
              m.showModal();
            }
          } catch (err) {
            m.setAttribute("open", "");
          }
        }

        if (modal && typeof modal.showModal === "function") {
          openFoundModal(modal);
          return;
        }

        function fallbackNavigation() {
          // Kein passendes Modal im DOM und nicht nachladbar:
          // Wenn trigger einen direkten Link trägt (nicht nur Anker auf der aktuellen Seite):
          var href = trigger.getAttribute("href") || "";
          if (href && !href.startsWith("#")) {
            window.location.href = href;
            return;
          }
          var foldId = href.replace(/^#/, "");
          var fold = foldId ? document.getElementById(foldId) : null;
          if (fold) {
            fold.open = true;
            oeffnePfad(fold);
            fold.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
          }
          function showDossierLoadError() {
            console.warn("Kurations-Dossier konnte nicht geladen werden:", targetId);
            var errToast = document.getElementById("dossier-load-error-toast");
            if (!errToast) {
              errToast = document.createElement("div");
              errToast.id = "dossier-load-error-toast";
              errToast.setAttribute("role", "alert");
              errToast.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#991b1b;color:#fff;padding:10px 18px;border-radius:8px;font-size:13px;z-index:99999;box-shadow:0 4px 12px rgba(0,0,0,0.3);transition:opacity 0.3s;pointer-events:none;";
              document.body.appendChild(errToast);
            }
            errToast.textContent = T("Kurations-Dossier konnte nicht geladen werden ({id}).", { id: targetId || T("unbekannt") });
            errToast.style.opacity = "1";
            setTimeout(function () { errToast.style.opacity = "0"; }, 4000);
          }
          // Wenn der Trigger ein Button oder Element ohne echten Link ist, die aktuelle Seite NICHT verlassen!
          if (trigger.tagName === "BUTTON" || !href) {
            showDossierLoadError();
            return;
          }
          var targetParam = targetId ? targetId.replace(/^dossier-modal-/, "") : "";
          var funcId = trigger.getAttribute("data-func-id") || trigger.getAttribute("data-record-id") || targetParam;
          var pfx = getRootBasePrefix();
          var lang = (document.documentElement && document.documentElement.lang) || "de";
          var langPrefix = (lang && lang !== "root") ? lang + "/" : "";
          if (funcId) {
            var snipId = trigger.getAttribute("data-snippet-id");
            var hash = snipId ? "#curate-" + encodeURIComponent(snipId) : "#curate-" + encodeURIComponent(funcId);
            if (funcId.startsWith("cluster-") || funcId.startsWith("module-")) {
              showDossierLoadError();
            } else {
              window.location.href = pfx + langPrefix + "spec/record.html?id=" + encodeURIComponent(funcId) + hash;
            }
            return;
          }
          showDossierLoadError();
        }

        // On-Demand Nachladen des Kurations-Dossiers aus dossier-data/<data-dossier-src>: der Auslöser nennt die
        // Datei seines Dialogs (lib_docmodel.render_page), in allen Sprachen den kanonischen Dialog; mehrfach
        // verwendete IDs (AP- und Classic-Modul gleichen Namens) haben seitenbezogene Dateien. Ältere Seiten ohne
        // Attribut: dossier-data/<targetId>.html.
        if (targetId) {
          var pfx = getRootBasePrefix();
          var modalFile = trigger.getAttribute("data-dossier-src") || (targetId + ".html");
          var modalPath = modalFile.split("/").map(encodeURIComponent).join("/");
          var modalUrl = pfx + "dossier-data/" + modalPath;
          trigger.classList.add("is-loading-dossier");

          // Sofortiges Öffnen eines Platzhalter-Modals (< 16ms), damit die UI niemals einfriert
          var placeholder = document.getElementById("dossier-placeholder-modal");
          if (!placeholder) {
            placeholder = document.createElement("dialog");
            placeholder.id = "dossier-placeholder-modal";
            placeholder.className = "dossier-modal is-loading-placeholder";
            placeholder.setAttribute("aria-label", T("Audit-Dossier wird geladen"));
            placeholder.innerHTML =
              '<div class="dossier-modal-content" style="min-height:360px; display:flex; flex-direction:column; height:100%;">' +
                '<div class="dossier-header-bar" style="display:flex; justify-content:space-between; align-items:center; padding:14px 20px; border-bottom:1px solid var(--border-default, #e2e8f0); background:var(--bg-subtle, #f8fafc);">' +
                  '<h3 style="margin:0; font-size:15px; font-weight:600; display:flex; align-items:center; gap:8px;">' +
                    '<span class="ai-badge" style="background:#0284c7; color:#fff; padding:2px 7px; border-radius:4px; font-size:11px; font-weight:700;">AUDIT-DOSSIER</span>' +
                    '<span>' + esc(T("Agenten-Kontext & Nachweis-Dossier")) + '</span>' +
                  '</h3>' +
                  '<button type="button" class="dossier-close-btn" aria-label="' + esc(T("Schließen")) + '" style="background:none; border:none; font-size:22px; cursor:pointer; color:var(--color-ink-muted, #64748b); padding:4px 8px; line-height:1;">✕</button>' +
                '</div>' +
                '<div style="flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:3rem 1.5rem; text-align:center;">' +
                  '<div class="dossier-loading-spinner" style="width:40px; height:40px; margin-bottom:1.2rem;"></div>' +
                  '<div style="font-size:16px; font-weight:600; color:var(--color-ink, #0f172a); margin-bottom:0.4rem;">' + esc(T("Dossier wird geladen…")) + '</div>' +
                  '<div style="font-size:13px; color:var(--color-ink-muted, #64748b); max-width:440px; line-height:1.5;">' + esc(T("Der vollständige Audit-Trail, Belege und der interaktive Kurations-Editor werden geladen.")) + '</div>' +
                '</div>' +
              '</div>';
            document.body.appendChild(placeholder);
          }
          try {
            if (!placeholder.open) placeholder.showModal();
          } catch (err) {
            placeholder.setAttribute("open", "");
          }

          fetchDossierModalHtml(modalUrl, modalPath).then(function (html) {
            trigger.classList.remove("is-loading-dossier");
            if (placeholder && placeholder.open) placeholder.close();
            var div = document.createElement("div");
            div.innerHTML = html.trim();
            var escId = (window.CSS && CSS.escape) ? CSS.escape(targetId) : targetId;
            var loaded = div.querySelector("dialog#" + escId) || div.querySelector("dialog.dossier-modal") || div.firstElementChild;
            if (loaded) {
              // Nachladedaten relativ zur Site-Wurzel dieser Seite, nicht zur Seite, die den Dialog erzeugt hat
              Array.prototype.forEach.call(loaded.querySelectorAll("script.dossier-data-ref"), function (s) {
                s.setAttribute("data-root", pfx);
              });
              document.body.appendChild(loaded);
              // Der Dialog ist kanonisch (deutsch); nur seine Bedienelemente folgen der Sprache der Seite
              watchUi(loaded);
              openFoundModal(loaded);
            } else {
              fallbackNavigation();
            }
          }).catch(function (err) {
            trigger.classList.remove("is-loading-dossier");
            if (placeholder && placeholder.open) placeholder.close();
            console.warn("Kurations-Dossier konnte nicht asynchron geladen werden:", modalUrl, err);
            fallbackNavigation();
          });
          return;
        }

        fallbackNavigation();
      }
      if (e.target.closest(".dossier-close-btn")) {
        var dialog = e.target.closest("dialog");
        if (dialog) dialog.close();
      }

      var jump = e.target.closest(".rec-jump-link");
      if (jump) {
        var href = jump.getAttribute("href") || "";
        var dialog = jump.closest("dialog");
        if (href.startsWith("#")) {
          var targetId = href.substring(1);
          var targetEl = document.getElementById(targetId);
          if (dialog) {
            dialog.close();
          }
          if (targetEl) {
            e.preventDefault();
            oeffnePfad(targetEl);
            targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
            targetEl.classList.add("rec-jump-focus");
            setTimeout(function () {
              targetEl.classList.remove("rec-jump-focus");
            }, 2400);
            try {
              history.pushState(null, null, "#" + targetId);
            } catch (err) {}
          }
        } else if (dialog && !jump.getAttribute("target")) {
          dialog.close();
        }
      }
    });

    document.addEventListener("click", function (e) {
      if (e.target.tagName === "DIALOG" && e.target.classList.contains("dossier-modal")) {
        var rect = e.target.getBoundingClientRect();
        var inside = (rect.top <= e.clientY && e.clientY <= rect.top + rect.height
          && rect.left <= e.clientX && e.clientX <= rect.left + rect.width);
        if (!inside) {
          e.target.close();
        }
      }
    });

    // Domain Dropdown Initialization (Movie 2026-10-05 23-43-56)
    var dd = document.querySelector(".domain-dropdown");
    if (dd) {
      var currentLink = dd.querySelector('.shell-dropdown-menu a[aria-current="page"]');
      var curLabel = dd.querySelector(".domain-current");
      if (currentLink && curLabel) {
        curLabel.textContent = currentLink.textContent.trim();
      }
      document.addEventListener("click", function (e) {
        if (!dd.contains(e.target)) {
          dd.removeAttribute("open");
        }
      });
    }

    initSeamlessRouter();
  }

  /* Seamless Router — Asynchrone Instant-Navigation für flüssige Seitenwechsel */
  function initSeamlessRouter() {
    if (window._seamlessRouterInitialized) return;
    window._seamlessRouterInitialized = true;

    var bar = document.getElementById("seamless-router-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "seamless-router-bar";
      document.body.appendChild(bar);
    }

    var progressTimer = null;

    function setProgress(pct, complete) {
      if (!bar) return;
      if (pct === 0) {
        bar.style.transition = "none";
        bar.style.width = "0%";
        bar.style.opacity = "1";
        bar.offsetHeight; // Reflow erzwingen
        bar.style.transition = "width 240ms ease, opacity 200ms ease";
      } else {
        bar.style.width = pct + "%";
      }
      if (complete) {
        bar.style.width = "100%";
        setTimeout(function () {
          bar.style.opacity = "0";
          setTimeout(function () { bar.style.width = "0%"; }, 220);
        }, 120);
      }
    }

    // Der Austausch ersetzt nur <main>; Kopf, Stylesheet-Links und geladene Skripte bleiben vom
    // vorigen Dokument. Relative Pfade, die Skripte daraus ableiten (Wurzelpräfix aus dem
    // style.css-Link, ROOT im Versions-Explorer, rootPrefix der Record-Seite), stimmen deshalb nur,
    // wenn Ziel und Quelle im selben Verzeichnis liegen. Seiten mit ausführbaren Skripten im <main>
    // (Record-Seite, Versions-Explorer, Schaubild-/Snippet-Seiten) sind eigenständige Anwendungen mit
    // globalen Listenern; sie werden immer vollständig geladen. Sonst: normale Navigation, die der
    // Back-Forward-Cache des Browsers sauber wiederherstellt.
    var shownPath = window.location.pathname;   // Seite, deren Inhalt das Dokument gerade zeigt

    function dirOf(href) {
      return new URL(href, window.location.href).pathname.replace(/[^/]*$/, "");
    }
    function runnableScripts(root) {
      return Array.from(root.querySelectorAll("script")).filter(function (s) {
        var type = (s.getAttribute("type") || "").trim().toLowerCase();
        return !type || type === "module" || /(?:java|ecma)script$/.test(type);
      });
    }
    function swappedBar(doc) {
      return doc.querySelector(".crumbbar") || doc.querySelector("nav.crumbs, nav");
    }
    // Rahmen außerhalb von <main>: Stylesheets, Skripte und die Verweise im Kopf (Release-, Domänen-,
    // Sprachwahl). Nur die Brotkrumenleiste wird mit getauscht; unterscheidet sich der übrige Rahmen
    // (z. B. eine Modulseite mit anderen Releases), wird vollständig geladen.
    function shellAssets(doc, base) {
      var out = [];
      var bar = swappedBar(doc);
      doc.querySelectorAll('link[rel~="stylesheet"][href], script[src], a[href]').forEach(function (el) {
        if (el.closest("main") || (bar && bar.contains(el))) return;
        var attr = el.tagName === "SCRIPT" ? "src" : "href";
        try { out.push(el.tagName + " " + new URL(el.getAttribute(attr), base).href); }
        catch (e) { out.push(el.tagName + " " + String(el.getAttribute(attr))); }
      });
      return out.join("\n");
    }
    // Darf url ohne vollständiges Laden in dieses Dokument getauscht werden?
    function swappable(url, newDoc) {
      if (dirOf(url) !== dirOf(shownPath)) return false;
      var oldMain = document.querySelector("main");
      var newMain = newDoc && newDoc.querySelector("main");
      if (!oldMain || !newMain) return false;
      if (runnableScripts(oldMain).length || runnableScripts(newMain).length) return false;
      return shellAssets(document, new URL(shownPath, window.location.href).href) === shellAssets(newDoc, url);
    }
    function hardNavigate(url, push) {
      if (push) window.location.assign(url);
      else window.location.replace(url);   // Zurück/Vor: Adresse steht schon, Eintrag nicht verdoppeln
    }
    window.AutodocsRouter = { swappable: swappable, shownPath: function () { return shownPath; } };

    function navigate(url, push) {
      var curMain = document.querySelector("main");
      if (dirOf(url) !== dirOf(shownPath) || !curMain || runnableScripts(curMain).length) {
        hardNavigate(url, push);
        return;
      }
      clearTimeout(progressTimer);
      setProgress(0);
      setProgress(35);
      progressTimer = setTimeout(function () { setProgress(75); }, 140);

      fetch(url, { credentials: "same-origin" }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      }).then(function (html) {
        clearTimeout(progressTimer);
        setProgress(90);

        var parser = new DOMParser();
        var newDoc = parser.parseFromString(html, "text/html");

        var oldMain = document.querySelector("main");
        var newMain = newDoc.querySelector("main");
        if (!oldMain || !newMain || !swappable(url, newDoc)) {
          setProgress(100, true);
          hardNavigate(url, push);
          return;
        }
        shownPath = new URL(url, window.location.href).pathname;

        // Title aktualisieren
        if (newDoc.title) document.title = newDoc.title;

        // URL in History
        if (push) {
          history.pushState({ seamless: true, url: url }, "", url);
        }

        // Schneller, weicher Inhaltsaustausch
        oldMain.style.transition = "opacity 60ms ease";
        oldMain.style.opacity = "0";

        setTimeout(function () {
          oldMain.className = newMain.className;
          oldMain.innerHTML = newMain.innerHTML;

          var oldBar = swappedBar(document);
          var newBar = swappedBar(newDoc);
          if (oldBar && newBar) {
            oldBar.innerHTML = newBar.innerHTML;
            // Neue Knoten der Leiste: Hover-Menüs, Release-Links und Suchfeld neu binden,
            // Zustand der Umschalter (aria-pressed, Beschriftung) aus <html> übernehmen
            bindCrumbsHover();
            bindReleaseLinks();
            bindSiteSearch(document.querySelector("[data-search-input]"));
            syncShellControls();
          }

          oldMain.style.opacity = "1";
          setProgress(100, true);

          // Skripte im neuen Inhalt reaktivieren (HTML5 ignoriert via innerHTML eingefügte <script>-Tags)
          oldMain.querySelectorAll("script").forEach(function (oldScript) {
            var s = document.createElement("script");
            Array.from(oldScript.attributes).forEach(function (attr) {
              s.setAttribute(attr.name, attr.value);
            });
            s.textContent = oldScript.textContent;
            oldScript.parentNode.replaceChild(s, oldScript);
          });

          // Scrollen: Anker anspringen oder nach oben scrollen
          var hashIdx = url.indexOf("#");
          if (hashIdx >= 0) {
            var hashTarget = document.getElementById(url.substring(hashIdx + 1));
            if (hashTarget) hashTarget.scrollIntoView();
          } else {
            window.scrollTo({ top: 0, left: 0, behavior: "instant" });
          }

          // Komponenten neu initialisieren ("Building in Pieces")
          if (typeof window.initNsx === "function") {
            window.initNsx();
          }
          if (typeof window.initRecordPage === "function") {
            window.initRecordPage();
          }
          if (typeof bindSnippetCurationControls === "function") {
            bindSnippetCurationControls();
          }
          window.dispatchEvent(new CustomEvent("autodocs:navigated", { detail: { url: url } }));
        }, 60);

      }).catch(function (err) {
        clearTimeout(progressTimer);
        setProgress(100, true);
        console.warn("Seamless Router Fallback:", err);
        hardNavigate(url, push);
      });
    }

    document.addEventListener("click", function (ev) {
      if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      var a = ev.target.closest && ev.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("javascript:") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      if (a.getAttribute("target") === "_blank" || a.hasAttribute("download") || a.classList.contains("no-router") || a.classList.contains("dossier-open-link")) return;

      var targetUrl = null;
      try {
        targetUrl = new URL(a.href, window.location.href);
      } catch (e) { return; }

      if (targetUrl.origin !== window.location.origin) return;

      // Nur Dokumentationsseiten (.html oder Verzeichnisse mit Slash)
      var path = targetUrl.pathname;
      if (!path.endsWith(".html") && !path.endsWith("/")) return;
      // Nicht für API-Endpunkte oder Demos mit eigenem Backend-Server
      if (path.indexOf("/api/") >= 0) return;

      ev.preventDefault();
      navigate(targetUrl.href, true);
    });

    // Nur Einträge, die der Router selbst angelegt hat, gehören zu ihm: Zustandswechsel der Seite
    // (Versions-Explorer, Anker, Namensraum-Index) behalten den Pfad und laden nichts neu.
    window.addEventListener("popstate", function () {
      if (window.location.pathname === shownPath) return;
      navigate(window.location.href, false);
    });
  }

  // Zeitpunkt-Navigation (.rec-version-nav), bisher review_request.js. Aufruf beim Laden der Seite.
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var __foldVnavScope = null;
  function queryVnavNodes() { return (__foldVnavScope || document).querySelectorAll(".rec-version-nav"); }

  function initVersionNav() {
    if (typeof document === "undefined") return;
    Array.prototype.forEach.call(queryVnavNodes(), function (nav) {
      if (nav.getAttribute("data-vnav-bound")) return;
      nav.setAttribute("data-vnav-bound", "1");

      var canonicalId = nav.getAttribute("data-canonical-id");
      var select = nav.querySelector("[data-asof-select]");
      var btn = nav.querySelector("[data-asof-btn]");
      var display = nav.querySelector("[data-asof-display]");
      var closeBtn = nav.querySelector("[data-asof-close]");
      var labelEl = nav.querySelector("[data-asof-label]");
      var textEl = nav.querySelector("[data-asof-text]");
      var decisionsWrap = nav.querySelector("[data-asof-decisions-wrap]");
      var decisionsList = nav.querySelector("[data-asof-decisions]");
      var graphWrap = nav.querySelector("[data-asof-graph-wrap]");
      var graphList = nav.querySelector("[data-asof-graph]");

      // Statische Website: kein Abfragedienst. Die Momentaufnahme ist die Datensatzansicht im gewählten Release.
      function recordViewUrl(release) {
        var lang = (document.documentElement && document.documentElement.lang) || "";
        var rid = nav.getAttribute("data-record-id") || String(canonicalId || "").split("/").pop();
        return getRootBasePrefix() + ((lang && lang !== "root") ? lang + "/" : "") + "spec/record.html?id=" +
          encodeURIComponent(rid) + "&release=" + encodeURIComponent(release);
      }
      function openRecordView(release) { window.location.href = recordViewUrl(release); }

      function loadSnapshot(release) {
        if (!release) return;
        if (!localApiReachable()) { openRecordView(release); return; }
        var url = localApi("/api/asof?id=" + encodeURIComponent(canonicalId) + "&release=" + encodeURIComponent(release));
        if (btn) btn.disabled = true;
        fetch(url)
          .then(function (response) {
            if (!response.ok) throw new Error("HTTP " + response.status);
            return response.json();
          })
          .then(function (data) {
            if (btn) btn.disabled = false;
            if (!data.ok) throw new Error(data.error || "Request failed");
            if (display) display.hidden = false;
            if (labelEl) labelEl.textContent = data.as_of ? data.as_of.value : release;
            if (textEl) {
              textEl.textContent = data.version && data.version.content
                ? data.version.content
                : "(No active version recorded as of release " + release + ")";
            }
            if (decisionsWrap && decisionsList) {
              if (data.decisions && data.decisions.length) {
                decisionsWrap.hidden = false;
                decisionsList.innerHTML = data.decisions.map(function (decision) {
                  return "<li>Decided on version: <code>" + esc(decision.decided_on_version) + "</code></li>";
                }).join("");
              } else {
                decisionsWrap.hidden = true;
                decisionsList.innerHTML = "";
              }
            }
            if (graphWrap && graphList) {
              var keys = data.artifact_graph ? Object.keys(data.artifact_graph) : [];
              if (keys.length) {
                graphWrap.hidden = false;
                graphList.innerHTML = keys.map(function (key) {
                  var node = data.artifact_graph[key];
                  var flags = [];
                  if (node.invalidated) flags.push('<span class="rec-status-invalid" style="padding:0.1rem 0.3rem;font-size:0.7rem;border-radius:3px;">invalidated</span>');
                  if (node.dismissed) flags.push('<span class="rec-status-neutral" style="padding:0.1rem 0.3rem;font-size:0.7rem;border-radius:3px;">dismissed</span>');
                  return "<li><code>" + esc(key) + "</code> " + flags.join(" ") + "</li>";
                }).join("");
              } else {
                graphWrap.hidden = true;
                graphList.innerHTML = "";
              }
            }
          })
          .catch(function () {
            // Dienst nicht erreichbar oder Abfrage gescheitert: dieselbe Ansicht wie auf der statischen Website.
            if (btn) btn.disabled = false;
            openRecordView(release);
          });
      }

      if (btn && select) btn.addEventListener("click", function () { loadSnapshot(select.value); });
      if (closeBtn && display) closeBtn.addEventListener("click", function () { display.hidden = true; });
      Array.prototype.forEach.call(nav.querySelectorAll("[data-inspect-version]"), function (inspectBtn) {
        inspectBtn.addEventListener("click", function () {
          var entry = inspectBtn.closest(".rec-version-entry");
          var release = entry ? entry.querySelector(".rec-ver-rel").textContent.replace(/^\s+|\s+$/g, "") : null;
          if (release && select) select.value = release;
          loadSnapshot(release || (select ? select.value : ""));
        });
      });
    });
  }

  var foldPrefetchState = { queue: [], seen: {}, active: 0, idle: null, ctrl: null, stopFn: null };
  function foldPrefetchDetach() {
    if (!foldPrefetchState.stopFn || typeof window === "undefined") return;
    window.removeEventListener("pagehide", foldPrefetchState.stopFn);
    window.removeEventListener("autodocs:navigated", foldPrefetchState.stopFn);
    foldPrefetchState.stopFn = null;
  }
  function abortFoldPrefetch() {
    foldPrefetchState.queue.length = 0;
    if (foldPrefetchState.idle !== null) {
      if (typeof cancelIdleCallback === "function") cancelIdleCallback(foldPrefetchState.idle);
      else clearTimeout(foldPrefetchState.idle);
      foldPrefetchState.idle = null;
    }
    if (foldPrefetchState.ctrl) { try { foldPrefetchState.ctrl.abort(); } catch (e) {} foldPrefetchState.ctrl = null; }
    foldPrefetchDetach();
  }
  function foldPrefetchArm() {
    if (foldPrefetchState.stopFn || typeof window === "undefined") return;
    if (!foldPrefetchState.ctrl && typeof AbortController === "function") foldPrefetchState.ctrl = new AbortController();
    foldPrefetchState.stopFn = abortFoldPrefetch;
    window.addEventListener("pagehide", foldPrefetchState.stopFn, { once: true });
    window.addEventListener("autodocs:navigated", foldPrefetchState.stopFn, { once: true });
  }
  function foldPrefetchSchedule() {
    if (foldPrefetchState.idle !== null || !foldPrefetchState.queue.length || foldPrefetchState.active >= 2) return;
    var run = function () { foldPrefetchState.idle = null; foldPrefetchPump(); };
    foldPrefetchState.idle = typeof requestIdleCallback === "function"
      ? requestIdleCallback(run, { timeout: 600 }) : setTimeout(run, 40);
  }
  function foldPrefetchPump() {
    var sig = foldPrefetchState.ctrl ? foldPrefetchState.ctrl.signal : null;
    while (foldPrefetchState.active < 2 && foldPrefetchState.queue.length) {
      var task = foldPrefetchState.queue.shift();
      foldPrefetchState.active += 1;
      Promise.resolve().then(function () { return task(sig); }).catch(function () {}).finally(function () {
        foldPrefetchState.active -= 1;
        if (!foldPrefetchState.queue.length && !foldPrefetchState.active) foldPrefetchDetach();
        else foldPrefetchSchedule();
      });
    }
  }
  function foldPrefetchPush(key, fn) {
    if (!key || foldPrefetchState.seen[key]) return;
    foldPrefetchState.seen[key] = true;
    foldPrefetchState.queue.push(fn);
  }
  function enqueueGuideHistoryPrefetch(scope) {
    scope.querySelectorAll(".ai-guide-container[data-guide-history]").forEach(function (c) {
      var href = c.getAttribute("data-guide-history") || "";
      foldPrefetchPush("gh|" + href, function (sig) { return fetchGuideHistoryIndex(href, "same-origin", sig); });
    });
  }
  function enqueueDossierPrefetch(scope) {
    scope.querySelectorAll("script.dossier-data-ref[data-src]").forEach(function (ref) {
      var root = ref.getAttribute("data-root") || "";
      var src = ref.getAttribute("data-src") || "";
      foldPrefetchPush("dd|" + root + src, function (sig) { return fetchDossierDataJson(root, src, sig); });
    });
    var pfx = getRootBasePrefix();
    scope.querySelectorAll("[data-dossier-src]").forEach(function (el) {
      var f = el.getAttribute("data-dossier-src") || "";
      if (!f) return;
      var mp = f.split("/").map(encodeURIComponent).join("/");
      var url = pfx + "dossier-data/" + mp;
      foldPrefetchPush("dm|" + url, function (sig) { return fetchDossierModalHtml(url, mp, sig); });
    });
  }
  function startFoldPrefetch(scope) {
    if (isNode || typeof fetch !== "function" || !scope || !scope.querySelectorAll) return;
    enqueueGuideHistoryPrefetch(scope);
    enqueueDossierPrefetch(scope);
    if (!foldPrefetchState.queue.length) return;
    foldPrefetchArm();
    foldPrefetchSchedule();
  }

  function activeLocationRelease() {
    var rel = parseReleaseFromHash(location.hash);
    if (rel) return rel;
    if (location.search) {
      var m = /[?&]release=([^&#]+)/.exec(location.search);
      if (m) return decodeURIComponent(m[1]);
    }
    return getActiveDropdownRelease() || "";
  }
  function bindLoadedCardFolds(el) {
    try {
      var saved = JSON.parse(sessionStorage.getItem("autodocs-open-folds") || "[]");
      el.querySelectorAll("details.fold[id]").forEach(function (d) {
        if (Array.isArray(saved) && saved.indexOf(d.id) !== -1) d.open = true;
        if (d.getAttribute("data-fold-bound")) return;
        d.setAttribute("data-fold-bound", "1");
        d.addEventListener("toggle", function () {
          try {
            var cur = Array.from(document.querySelectorAll("details.fold[id][open]")).map(function (x) { return x.id; });
            sessionStorage.setItem("autodocs-open-folds", JSON.stringify(cur));
          } catch (err) {}
        });
      });
    } catch (e) {}
  }
  function applyReleaseToLoadedCard(el, rel) {
    applyStandardsLinkRewrites(el, rel || "");
    if (!rel) return;
    el.querySelectorAll("select.rec-asof-select").forEach(function (sel) {
      for (var i = 0; i < sel.options.length; i++) {
        if (sel.options[i].value === rel) { sel.value = rel; break; }
      }
    });
    var targets = el.hasAttribute("data-changed-in") ? [el] : [];
    el.querySelectorAll("[data-changed-in]").forEach(function (n) { targets.push(n); });
    targets.forEach(function (n) {
      if (tokensChangedIn(n.getAttribute("data-changed-in")).indexOf(rel) === -1) return;
      n.classList.add("is-release-changed");
      if (n.tagName === "DETAILS") openReleasePanel(n);
      n.querySelectorAll("details.rec-history-panel, details.rec-diff, details.diff").forEach(openReleasePanel);
    });
  }
  function initVersionNavScoped(el) {
    __foldVnavScope = el;
    try { initVersionNav(); } finally { __foldVnavScope = null; }
  }
  function applyLoadedCard(el) {
    if (!el || !el.querySelectorAll) return;
    if (el.querySelector("details.fold[id]")) bindLoadedCardFolds(el);
    if (el.querySelector(".rec-version-nav")) initVersionNavScoped(el);
    el.querySelectorAll("dialog.dossier-modal").forEach(watchUi);
    if (el.querySelector(".ai-level")) applyGuideLevelsNow();
    if (el.querySelector(".ai-guide-container[data-guide-history]")) bindGuideHistoryUi();
    if (el.querySelector(".ai-guide-release-variant, [data-asof-release]")) bindGuideVariants();
    applyReleaseToLoadedCard(el, activeLocationRelease());
    if (el.querySelector("[data-guide-history], script.dossier-data-ref, [data-dossier-src]")) startFoldPrefetch(el);
  }
  function ensureEarlyAfterBodyReady() {
    var st = document.documentElement ? document.documentElement.getAttribute("data-body-state") : "";
    if (st !== "ready" || document._autodocsAfterBodyReadyDone) return;
    var run = function () {
      if (document._autodocsAfterBodyReadyDone) return;
      document._autodocsAfterBodyReadyDone = true;
      afterBodyReady();
    };
    if (!document._autodocsDclDone && document.readyState !== "complete") {
      document.addEventListener("DOMContentLoaded", run, { once: true });
    } else {
      queueMicrotask(run);
    }
  }

  var foldBooted = false;
  function rebindBodyContent() {
    // Einmal-Bindungen, die den Seitenkörper brauchen, nachdem site-shell.js ihn eingesetzt hat.
    if (!foldBooted) {
      bootFoldOnBodyReady();
      afterBodyReady();
      return;
    }
    try {
      var savedFolds = JSON.parse(sessionStorage.getItem("autodocs-open-folds") || "[]");
      if (Array.isArray(savedFolds)) {
        savedFolds.forEach(function (id) {
          var el = document.getElementById(id);
          if (el && el.tagName === "DETAILS") el.open = true;
        });
      }
      document.querySelectorAll("details.fold[id]").forEach(function (d) {
        if (d.getAttribute("data-fold-bound")) return;
        d.setAttribute("data-fold-bound", "1");
        d.addEventListener("toggle", function () {
          try {
            var currentOpen = Array.from(document.querySelectorAll("details.fold[id][open]")).map(function (el) { return el.id; });
            sessionStorage.setItem("autodocs-open-folds", JSON.stringify(currentOpen));
          } catch (err) {}
        });
      });
    } catch (e) {}
    initVersionNav();
    applyGuideLevelsNow();
    bindGuideHistoryUi();
    bindGuideVariants();
    applyReleaseHashFromLocation();
    afterBodyReady();
  }
  if (typeof window !== "undefined") {
    window.AutodocsFold = {
      bindShellControls: bindShellControls,
      zumAnker: zumAnker,
      afterBodyReady: afterBodyReady,
      rebindBody: rebindBodyContent,
      initVersionNav: initVersionNav,
      applyLoadedCard: applyLoadedCard,
      applyReleaseAvailability: applyReleaseAvailability,
      truncateAtWord: truncateAtWord
    };
  }

  if (isNode) {
    bindSnippetCurationControls();
  } else if (isShellBodyPending()) {
    bindShellDelegates();
    bindCrumbsHover();
    syncShellControls();
    document.addEventListener("autodocs:body-ready", bootFoldOnBodyReady, { once: true });
    document.addEventListener("autodocs:body-gap", bootFoldOnBodyGap, { once: true });
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      bootFoldOnBodyReady();
      ensureEarlyAfterBodyReady();
    });
  } else {
    bootFoldOnBodyReady();
    ensureEarlyAfterBodyReady();
  }

  function bootFoldOnBodyReady() {
    if (foldBooted) return;
    foldBooted = true;
    document.removeEventListener("autodocs:body-ready", bootFoldOnBodyReady);
    document.removeEventListener("autodocs:body-gap", bootFoldOnBodyGap);
    watchAllUi();
    bindShellControls();
    initVersionNav();
    startFoldPrefetch(document);
  }
  function bootFoldOnBodyGap() {
    if (foldBooted) return;
    foldBooted = true;
    document.removeEventListener("autodocs:body-ready", bootFoldOnBodyReady);
    document.removeEventListener("autodocs:body-gap", bootFoldOnBodyGap);
    bindShellControls();
  }
  // ---- SR-WEB-17: Rückverfolgung auf der Datensatzansicht (spec/record.html?id=…). Lädt das Teilstück
  // versions/trace/<shard_key(id)>.json (trace_nav_build.py) und die Beschriftungen der Seitensprache aus
  // versions/trace/_labels.ui.json (Gruppe „trace“ in _src/i18n/ui.json). Fehlt das Teilstück, bleibt der Block weg;
  // fehlt nur die Kennung darin, sagt der Block das ausdrücklich (keine Belege).
  var TRACE_LANGS = ["de", "en", "es", "pt", "fr", "ru", "ar", "hi", "ko", "zh", "nl", "id", "bn", "ja", "he"];
  var TRACE_PREFIXED = /^(AP|CP|FO)_([A-Za-z]{2,8}_[A-Za-z0-9][A-Za-z0-9_]*?_\d{3,6})$/i;
  function traceCanonicalId(rid) {
    var s = String(rid == null ? "" : rid).trim();
    var m = TRACE_PREFIXED.exec(s);
    return m ? m[2] : s;
  }
  function traceShardKey(rid) {
    var parts = traceCanonicalId(rid).split("_");
    var key = (parts.length > 1 ? parts.slice(0, 2).join("_") : parts[0]).replace(/[^A-Za-z0-9_-]/g, "-");
    return key || "_";
  }
  function traceReleaseSpan(rels) {
    if (!rels || !rels.length) return "";
    return rels.length === 1 ? String(rels[0]) : rels[0] + "\u2013" + rels[rels.length - 1];
  }
  function traceEl(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function renderTraceNav(rid, entry, labels) {
    var sec = traceEl("section", "trace-nav");
    sec.setAttribute("data-ui-area", "trace-nav");
    sec.id = "rec-trace-nav";
    sec.appendChild(traceEl("h2", null, labels.title));
    if (!entry || !((entry.up && entry.up.length) || (entry.down && entry.down.length))) {
      sec.appendChild(traceEl("p", "trace-nav-none", labels.none));
      return sec;
    }
    ["up", "down"].forEach(function (dir) {
      var links = entry[dir] || [];
      if (!links.length) return;
      var box = traceEl("div", "trace-nav-" + dir);
      box.appendChild(traceEl("h3", null, labels[dir]));
      var ul = traceEl("ul");
      links.forEach(function (link) {
        var li = traceEl("li");
        li.setAttribute("data-level", link.level || "");
        if (link.page) {
          var a = traceEl("a", null, link.id);
          a.href = "record.html?id=" + encodeURIComponent(link.id);
          li.appendChild(a);
        } else {
          li.appendChild(document.createTextNode(link.id + " "));
          li.appendChild(traceEl("span", "trace-nav-missing", "(" + labels.no_page + ")"));
        }
        var span = traceReleaseSpan(link.releases);
        if (span) {
          li.appendChild(document.createTextNode(" "));
          var rel = traceEl("span", "trace-nav-rel", span);
          rel.title = labels.releases + " " + (link.releases || []).join(", ");
          li.appendChild(rel);
        }
        ul.appendChild(li);
      });
      box.appendChild(ul);
      sec.appendChild(box);
    });
    return sec;
  }
  function traceSiteRoot() {
    // <root>/<lang>/spec/record.html -> ../../, <root>/spec/record.html -> ../
    var path = window.location.pathname || "";
    // Der Ordner vor spec/ muss ein Sprachbaum sein (site.json: de, en, …, he); sonst liegt die Seite unter <root>/spec/.
    var dir = path.slice(0, path.lastIndexOf("/spec/record.html")).split("/").pop().toLowerCase();
    return TRACE_LANGS.indexOf(dir) >= 0 ? "../../" : "../";
  }
  function tracePageLang() {
    // Beschriftungen folgen der Seite: Sprachbaum im Pfad, sonst das lang-Attribut, sonst Deutsch.
    var path = window.location.pathname || "";
    var dir = path.slice(0, path.lastIndexOf("/spec/record.html")).split("/").pop().toLowerCase();
    if (TRACE_LANGS.indexOf(dir) >= 0) return dir;
    return (document.documentElement.getAttribute("lang") || "de").split("-")[0].toLowerCase();
  }
  function initTraceNav() {
    if (typeof window === "undefined" || !/\/spec\/record\.html$/.test(window.location.pathname || "")) return;
    var rid = new URLSearchParams(window.location.search).get("id");
    var article = document.getElementById("rec-article");
    if (!rid || !article || document.getElementById("rec-trace-nav") || typeof fetch !== "function") return;
    var base = traceSiteRoot() + "versions/trace/";
    var lang = tracePageLang();
    var getJson = function (u) { return fetch(u, { cache: "default" }).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); };
    Promise.all([getJson(base + traceShardKey(rid) + ".json"), getJson(base + "_labels.ui.json")]).then(function (res) {
      var all = (res[1] && res[1].labels) || {};
      var labels = all[lang] || all.en || all.de;
      if (!labels || document.getElementById("rec-trace-nav")) return;
      article.appendChild(renderTraceNav(rid, ((res[0] && res[0].ids) || {})[traceCanonicalId(rid)], labels));
    }).catch(function () { /* ohne Teilstück keine Rückverfolgung (Website ohne traceability_rows) */ });
  }
  if (typeof window !== "undefined") {
    window.AutodocsTraceNav = { shardKey: traceShardKey, canonicalId: traceCanonicalId, render: renderTraceNav,
      siteRoot: traceSiteRoot, pageLang: tracePageLang };
    if (typeof document !== "undefined") {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initTraceNav);
      else initTraceNav();
      // Seitenrouter: neuer Körper ohne Neuladen (site-shell.js body-ready, fold.js navigated)
      document.addEventListener("autodocs:body-ready", initTraceNav);
      window.addEventListener("autodocs:navigated", function () { setTimeout(initTraceNav, 0); });
    }
  }
})();
