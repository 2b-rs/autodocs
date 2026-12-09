/*
 * release-context.js — das gewählte Release geht bei jeder Navigation mit (alle Seiten, defer, nach fold.js).
 *
 * Quelle des aktiven Releases (gleich für alle Seitentypen, _src/WARTUNG.md „Release-Kontext“):
 *   1. URL: ?release=… (Record-Seite) bzw. #release=… (Seiten der Universen),
 *      dazu optional view=N in derselben Form (INV-LIVE-03: ohne view = neueste Sicht, view=0 bleibt 0),
 *   2. sonst die gespeicherte Wahl dieses Browsers je Universum (localStorage "autodocs-release",
 *      geschrieben bei einer Wahl im Release-Menü oder auf der Record-Seite; Sicht in "autodocs-view"),
 *   3. sonst der Standard (jüngstes Release des Menüs; wird nicht in Verweise geschrieben).
 * Das Kopfskript der Seite (lib_release_context.boot_script) übernimmt Schritt 2 schon vor dem ersten
 * Zeichnen in die URL; danach gilt nur noch die URL.
 *
 * Verweise: Ziele mit releaseabhängigem Inhalt bekommen das Release in ihrer eigenen Form —
 * Seiten der Universen (adaptive/, modules/, namespaces/, classes/, services/, classic/)
 * #release=…, nur wenn das Universum des Ziels dieses Release kennt (sonst dessen gespeicherte Wahl);
 * spec/record.html ?release=…. Releaseunabhängig (keine Änderung): Versions-Explorer, Snippet- und
 * Schaubildseiten (zeigen alle Releases nebeneinander), Berichte, Startseite. Links im Inhalt und in
 * der Brotkrumenleiste werden sofort umgeschrieben (sichtbar beim Überfahren und Kopieren), Kopf-Links
 * erst beim Klick (der Seitenrouter in fold.js vergleicht die Kopf-Assets zweier Seiten). Ein Release,
 * das ein Verweis schon trägt, bleibt. Wechsel des Releases (Menü, Record-Auswahl, Zurück) schreibt
 * alle Verweise neu.
 *
 * Brotkrumen: Ohne gewähltes Release zeigt das Release-Menü den Standard (jüngstes Release) statt
 * „Release“, damit die Leiste immer sagt, welcher Stand zu sehen ist.
 */
(function (root, factory) {
  var core = factory();
  if (typeof module === "object" && module.exports) module.exports = core;
  else root.AutodocsReleaseCore = core;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var LANGS = ["de", "en", "es", "pt", "fr", "ru", "ar", "hi", "ko", "zh", "nl", "id", "bn", "ja", "he"];
  var STORE = "autodocs-release";
  var VIEW_STORE = "autodocs-view";
  var manifestCache = {};

  function releaseOf(search, hash) {
    var m = /[?&]release=([^&#]+)/.exec(search || "");
    if (m) { try { return decodeURIComponent(m[1]).trim(); } catch (e) { return m[1]; } }
    var h = String(hash || "").replace(/^#/, "");
    try { h = decodeURIComponent(h); } catch (e) { /* unkodiert */ }
    m = /(?:^|&)release=([^&]*)/.exec(h);
    return m ? String(m[1] || "").trim() : "";
  }

  function intView(raw) {
    var s = String(raw == null ? "" : raw).trim();
    if (!/^(?:0|[1-9]\d*)$/.test(s)) return null;
    return parseInt(s, 10);
  }
  function viewOf(search, hash) {
    var m = /[?&]view=([^&#]*)/.exec(search || "");
    if (m) return intView(m[1]);
    var h = String(hash || "").replace(/^#/, "");
    try { h = decodeURIComponent(h); } catch (e) { /* unkodiert */ }
    m = /(?:^|&)view=([^&]*)/.exec(h);
    return m ? intView(m[1]) : null;
  }

  // Pfad relativ zur Site-Wurzel (ohne Sprachbaum) -> { kind: "record"|"universe"|"", uni }
  function classify(relPath, cfg) {
    var p = String(relPath || "").replace(/^\/+/, "");
    var seg = p.split("/");
    if (LANGS.indexOf(seg[0]) >= 0) p = seg.slice(1).join("/");
    if (p === "spec/record.html") return { kind: "record", uni: "" };
    var unis = (cfg && cfg.u) || {};
    for (var uid in unis) {
      var pre = unis[uid].p || [];
      for (var k = 0; k < pre.length; k++) if (p.indexOf(pre[k]) === 0) return { kind: "universe", uni: uid };
    }
    return { kind: "", uni: "" };
  }

  function stored(uni) {
    try { var all = JSON.parse(window.localStorage.getItem(STORE) || "{}") || {}; return uni ? all[uni] || "" : all; }
    catch (e) { return uni ? "" : {}; }
  }
  function store(uni, rel) {
    if (!uni || !rel) return;
    try {
      var all = JSON.parse(window.localStorage.getItem(STORE) || "{}") || {};
      all[uni] = rel;
      window.localStorage.setItem(STORE, JSON.stringify(all));
    } catch (e) { /* privater Modus: nur die URL */ }
  }
  function storedView(uni, rel) {
    try {
      var all = JSON.parse(window.localStorage.getItem(VIEW_STORE) || "{}") || {};
      var e = uni ? all[uni] : null;
      if (!e || typeof e !== "object") return null;
      if (rel && e.r !== rel) return null;
      var v = e.v;
      if (typeof v !== "number" || v < 0 || v !== Math.floor(v)) return null;
      return v;
    } catch (e) { return null; }
  }
  function storeView(uni, rel, view) {
    if (!uni) return;
    try {
      var all = JSON.parse(window.localStorage.getItem(VIEW_STORE) || "{}") || {};
      if (typeof view !== "number" || view < 0 || view !== Math.floor(view)) {
        delete all[uni];
      } else {
        all[uni] = { r: rel, v: view };
      }
      window.localStorage.setItem(VIEW_STORE, JSON.stringify(all));
    } catch (e) { /* privater Modus: nur die URL */ }
  }
  function resolveView(requested, newest) {
    if (requested === null || requested === undefined) return { view: newest, clamped: false };
    if (typeof requested !== "number" || requested !== requested || requested < 0) {
      return { view: newest, clamped: false };
    }
    if (requested > newest) return { view: newest, clamped: true };
    return { view: requested, clamped: false };
  }

  // Release für ein Ziel: das aktive, wenn das Ziel es kennt; sonst die gespeicherte Wahl seines Universums
  function releaseFor(target, active, cfg, storedMap) {
    if (!target.kind) return "";
    if (target.kind === "record") return active || "";
    var rels = (((cfg && cfg.u) || {})[target.uni] || {}).r || [];
    if (active && rels.indexOf(active) >= 0) return active;
    var st = storedMap && storedMap[target.uni];
    return st && rels.indexOf(st) >= 0 ? st : "";
  }

  // href (Original) + Release -> neues href; Form je Ziel (Record: Query, sonst Hash); vorhandenes Release bleibt
  function withRelease(href, base, target, rel, view) {
    var u;
    try { u = new URL(href, base); } catch (e) { return href; }
    if (releaseOf(u.search, u.hash)) return href;
    if (!rel) return href;
    var hasView = typeof view === "number" && view >= 0 && view === Math.floor(view);
    if (target.kind === "record") {
      u.searchParams.set("release", rel);
      if (hasView) u.searchParams.set("view", String(view));
    } else {
      var h = (u.hash || "").replace(/^#/, "");
      var parts = h ? h.split("&").filter(function (x) {
        return x && x.indexOf("release=") !== 0 && !(hasView && x.indexOf("view=") === 0);
      }) : [];
      var anchor = parts.filter(function (x) { return x.indexOf("=") < 0; }).slice(0, 1);
      var rest = parts.filter(function (x) { return x.indexOf("=") >= 0; });
      var extra = ["release=" + encodeURIComponent(rel)];
      if (hasView) extra.push("view=" + encodeURIComponent(String(view)));
      u.hash = anchor.concat(extra, rest).join("&");
    }
    return u.pathname + u.search + u.hash;
  }

  function loadManifest(universe, release, fetchImpl) {
    var key = String(universe) + "\0" + String(release);
    if (Object.prototype.hasOwnProperty.call(manifestCache, key)) {
      return Promise.resolve(manifestCache[key]);
    }
    var impl = fetchImpl || (typeof fetch === "function" ? fetch : null);
    var root = loadManifest.siteRoot || "/";
    if (!root) root = "/";
    if (root.charAt(root.length - 1) !== "/") root += "/";
    var url = root + "versions/views/" + encodeURIComponent(universe) + "/" + encodeURIComponent(release) + ".json";
    function done(data) {
      manifestCache[key] = data;
      return data;
    }
    if (!impl) return Promise.resolve(done(null));
    return Promise.resolve()
      .then(function () { return impl(url); })
      .then(function (res) {
        if (!res || !res.ok) return null;
        if (typeof res.json === "function") return res.json();
        return JSON.parse(res.body);
      })
      .then(function (data) {
        if (!data || typeof data !== "object" || Array.isArray(data)) return done(null);
        return done(data);
      })
      .catch(function () { return done(null); });
  }

  function setHidden(el, hide) {
    if (!el) return;
    el.hidden = !!hide;
    if (hide) {
      if (typeof el.setAttribute === "function") el.setAttribute("hidden", "");
    } else {
      if (typeof el.removeAttribute === "function") el.removeAttribute("hidden");
    }
  }

  function findOverlayScope(startEl) {
    var cur = startEl ? startEl.parentNode : null;
    while (cur) {
      if (typeof cur.querySelector === "function" && cur.querySelector(".reqtext, .reqtext-original")) {
        return cur;
      }
      cur = cur.parentNode;
    }
    return startEl ? startEl.parentNode : null;
  }

  function toggleOriginal(btn) {
    if (!btn) return false;
    var scope = findOverlayScope(btn);
    var reqEl = scope && typeof scope.querySelector === "function"
      ? (scope.querySelector(".reqtext[data-view-corrected]") || scope.querySelector(".reqtext"))
      : null;
    var origEl = scope && typeof scope.querySelector === "function"
      ? (scope.querySelector(".reqtext-original") || scope.querySelector("[data-original]"))
      : null;
    var barEl = scope && typeof scope.querySelector === "function"
      ? scope.querySelector(".view-overlay-bar")
      : null;
    var pressed = (typeof btn.getAttribute === "function" && btn.getAttribute("aria-pressed") === "true") ? false : true;
    if (typeof btn.setAttribute === "function") btn.setAttribute("aria-pressed", pressed ? "true" : "false");
    btn.ariaPressed = pressed ? "true" : "false";
    setHidden(origEl, !pressed);
    setHidden(reqEl, pressed);
    var lblOrig = (typeof btn.getAttribute === "function" && btn.getAttribute("data-label-original")) ||
      (barEl && typeof barEl.getAttribute === "function" && barEl.getAttribute("data-label-original")) || "";
    var lblCorr = (typeof btn.getAttribute === "function" && btn.getAttribute("data-label-corrected")) ||
      (barEl && typeof barEl.getAttribute === "function" && barEl.getAttribute("data-label-corrected")) || "";
    if (pressed && lblCorr) btn.textContent = lblCorr;
    else if (!pressed && lblOrig) btn.textContent = lblOrig;
    return pressed;
  }

  function openInvalidated(target) {
    if (!target) return false;
    var details = null;
    if (target.tagName && String(target.tagName).toLowerCase() === "details") {
      details = target;
    } else if (typeof target.closest === "function") {
      details = target.closest("details.ai-invalidated, details[data-view-invalidated]");
    }
    if (!details) {
      var cur = target.parentNode;
      while (cur) {
        if ((cur.tagName && String(cur.tagName).toLowerCase() === "details") ||
            (typeof cur.getAttribute === "function" && cur.getAttribute("data-view-invalidated") !== null)) {
          details = cur;
          break;
        }
        cur = cur.parentNode;
      }
    }
    if (!details) return false;
    details.open = true;
    if (typeof details.setAttribute === "function") {
      details.setAttribute("open", "");
      details.setAttribute("data-user-opened", "true");
    }
    return true;
  }

  function applyViewOverlay(doc, viewOrDetail) {
    if (!doc || typeof doc.querySelectorAll !== "function") return;
    var isZero = false;
    if (typeof viewOrDetail === "number") {
      isZero = viewOrDetail === 0;
    } else if (viewOrDetail && typeof viewOrDetail === "object") {
      isZero = viewOrDetail.view === 0 || viewOrDetail.state === "zero";
    } else if (typeof window !== "undefined" && window.AutodocsViews && typeof window.AutodocsViews.view === "number") {
      isZero = window.AutodocsViews.view === 0;
    }
    var reqs = doc.querySelectorAll(".reqtext[data-view-corrected], p[data-view-corrected]");
    Array.prototype.forEach.call(reqs, function (reqEl) {
      var scope = findOverlayScope(reqEl);
      var origEl = scope && typeof scope.querySelector === "function"
        ? (scope.querySelector(".reqtext-original") || scope.querySelector("[data-original]"))
        : null;
      var barEl = scope && typeof scope.querySelector === "function"
        ? scope.querySelector(".view-overlay-bar")
        : null;
      var noteEl = scope && typeof scope.querySelector === "function"
        ? scope.querySelector(".view-note")
        : null;
      var btnEl = scope && typeof scope.querySelector === "function"
        ? scope.querySelector(".view-original-toggle")
        : null;
      if (isZero) {
        setHidden(origEl, false);
        setHidden(reqEl, true);
        setHidden(barEl, true);
        setHidden(noteEl, true);
        setHidden(btnEl, true);
        if (typeof reqEl.setAttribute === "function") reqEl.setAttribute("data-view-zero", "true");
      } else {
        if (typeof reqEl.removeAttribute === "function") reqEl.removeAttribute("data-view-zero");
        setHidden(barEl, false);
        setHidden(noteEl, false);
        setHidden(btnEl, false);
        var pressed = btnEl && typeof btnEl.getAttribute === "function" && btnEl.getAttribute("aria-pressed") === "true";
        if (btnEl && typeof btnEl.getAttribute === "function" && btnEl.getAttribute("aria-pressed") === null) {
          if (typeof btnEl.setAttribute === "function") btnEl.setAttribute("aria-pressed", "false");
        }
        setHidden(origEl, !pressed);
        setHidden(reqEl, !!pressed);
      }
    });
    var invs = doc.querySelectorAll("details.ai-invalidated, details[data-view-invalidated]");
    Array.prototype.forEach.call(invs, function (detailsEl) {
      var sumEl = typeof detailsEl.querySelector === "function"
        ? (detailsEl.querySelector("summary.ai-invalidated-summary") || detailsEl.querySelector("summary"))
        : null;
      if (isZero) {
        detailsEl.open = true;
        if (typeof detailsEl.setAttribute === "function") {
          detailsEl.setAttribute("open", "");
          detailsEl.setAttribute("data-view-zero-bypass", "true");
        }
        setHidden(sumEl, true);
      } else {
        var wasBypass = typeof detailsEl.getAttribute === "function" && detailsEl.getAttribute("data-view-zero-bypass") === "true";
        if (wasBypass && typeof detailsEl.removeAttribute === "function") {
          detailsEl.removeAttribute("data-view-zero-bypass");
        }
        var userOpened = typeof detailsEl.getAttribute === "function" && detailsEl.getAttribute("data-user-opened") === "true";
        if (!userOpened) {
          detailsEl.open = false;
          if (typeof detailsEl.removeAttribute === "function") detailsEl.removeAttribute("open");
        }
        setHidden(sumEl, false);
      }
    });
  }

  function bindViewOverlay(doc) {
    if (!doc || doc._autodocsOverlayBound) return;
    doc._autodocsOverlayBound = true;
    if (typeof doc.addEventListener !== "function") return;
    doc.addEventListener("autodocs:view-ready", function (ev) {
      applyViewOverlay(doc, ev && ev.detail ? ev.detail : null);
    });
    doc.addEventListener("click", function (ev) {
      var t = ev && ev.target;
      if (!t) return;
      var origBtn = typeof t.closest === "function" ? t.closest(".view-original-toggle") :
        (t.classList && t.classList.contains("view-original-toggle") ? t : null);
      if (origBtn) {
        if (typeof ev.preventDefault === "function") ev.preventDefault();
        toggleOriginal(origBtn);
        return;
      }
      var showBtn = typeof t.closest === "function" ? t.closest(".ai-invalidated-toggle, [data-view-show-anyway]") :
        (t.classList && t.classList.contains("ai-invalidated-toggle") ? t : null);
      if (showBtn) {
        if (typeof ev.preventDefault === "function") ev.preventDefault();
        if (typeof ev.stopPropagation === "function") ev.stopPropagation();
        openInvalidated(showBtn);
      }
    });
  }

  function fireView(doc, type, detail) {
    if (!doc || typeof doc.dispatchEvent !== "function") return;
    var ev;
    try {
      ev = typeof CustomEvent === "function" ? new CustomEvent(type, { detail: detail }) : { type: type, detail: detail };
    } catch (e) {
      ev = { type: type, detail: detail };
    }
    try { doc.dispatchEvent(ev); } catch (e2) { /* keine Konsole */ }
  }
  function presentView(opts) {
    opts = opts || {};
    var manifest = opts.manifest;
    var doc = opts.document;
    if (!manifest || typeof manifest.version !== "number" || manifest.version === 0) return null;
    var resolved = resolveView(opts.requested, manifest.version);
    var view = resolved.view;
    var newest = manifest.version;
    var state = view === 0 ? "zero" : (view === newest ? "newest" : "other");
    var detail = {
      universe: opts.universe, release: opts.release, view: view, newest: newest,
      manifest: manifest, state: state, clamped: resolved.clamped
    };
    if (typeof window !== "undefined") window.AutodocsViews = detail;
    if (doc && doc.documentElement) {
      if (state === "other") doc.documentElement.setAttribute("data-view-notice", String(view));
    }
    applyViewOverlay(doc, detail);
    fireView(doc, "autodocs:view-ready", detail);
    if (state === "other") fireView(doc, "autodocs:view-notice", detail);
    return detail;
  }

  return { releaseOf: releaseOf, classify: classify, releaseFor: releaseFor, withRelease: withRelease,
           stored: stored, store: store, STORE: STORE, LANGS: LANGS,
           viewOf: viewOf, storedView: storedView, storeView: storeView, VIEW_STORE: VIEW_STORE,
           resolveView: resolveView, loadManifest: loadManifest, presentView: presentView,
           applyViewOverlay: applyViewOverlay, toggleOriginal: toggleOriginal,
           openInvalidated: openInvalidated, bindViewOverlay: bindViewOverlay };
});

(function () {
  "use strict";
  if (typeof document === "undefined") return;
  var R = window.AutodocsReleaseCore;
  var cfg = window.__autodocsRelease || null;
  if (!R || !cfg) return;
  var SELF = document.currentScript;
  var siteRoot = (function () {
    var m = /^(.*\/)static\/release-context\.js(?:[?#].*)?$/.exec((SELF && SELF.src) || "");
    return m ? new URL(m[1]).pathname : "/";
  })();

  function active() {
    var rel = R.releaseOf(location.search, location.hash);
    if (rel) return rel;
    // Seiten ohne eigenes Release (Berichte, Explorer, Belegseiten): nichts Aktives, Ziele nehmen ihre
    // gespeicherte Wahl (releaseFor)
    return "";
  }
  function targetOf(url) {
    if (url.origin !== location.origin || url.pathname.indexOf(siteRoot) !== 0) return { kind: "", uni: "" };
    return R.classify(url.pathname.slice(siteRoot.length), cfg);
  }
  function rewriteLink(a, rel, st, view) {
    if (a.closest("details.release-dropdown, .langs")) return;
    // Original merken; setzt ein Seitenskript das href später neu (z. B. Record: Explorer-Knopf), gilt das neue
    var cur = a.getAttribute("href");
    var orig = a.getAttribute("data-rel-orig");
    if (orig === null || cur !== a.getAttribute("data-rel-set")) {
      orig = cur;
      if (!orig || orig.charAt(0) === "#" || /^(?:[a-z]+:|\/\/)/i.test(orig) && orig.indexOf(location.origin) !== 0) return;
      a.setAttribute("data-rel-orig", orig);
    }
    var url;
    try { url = new URL(orig, location.href); } catch (e) { return; }
    var target = targetOf(url);
    var relFor = R.releaseFor(target, rel, cfg, st);
    var carry = (typeof view === "number" && relFor === rel) ? view : undefined;
    var next = target.kind ? R.withRelease(orig, location.href, target, relFor, carry) : orig;
    if (a.getAttribute("href") !== next) a.setAttribute("href", next);
    a.setAttribute("data-rel-set", next);
  }
  // Inhalt und Brotkrumen sofort; Kopf (außerhalb von <main> und der Brotkrumenleiste) erst beim Klick
  function scopes() {
    var out = [];
    var main = document.querySelector("main");
    if (main) out.push(main);
    var bar = document.querySelector(".crumbbar") || document.querySelector("nav.crumbs");
    if (bar) out.push(bar);
    return out;
  }
  function urlView() { return R.viewOf(location.search, location.hash); }
  function rewriteAll(rootEl) {
    var rel = active(), st = R.stored(), view = urlView();
    (rootEl ? [rootEl] : scopes()).forEach(function (s) {
      s.querySelectorAll("a[href]").forEach(function (a) { rewriteLink(a, rel, st, view); });
    });
  }
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    // Wahl im Release-Menü einer Universumsseite merken (fold.js setzt danach #release=)
    var menu = a.closest("details.release-dropdown");
    if (menu) {
      var rel = a.getAttribute("data-release") || R.releaseOf("", (a.getAttribute("href") || "").replace(/^[^#]*/, "")) ||
        String(a.textContent || "").trim();
      if (cfg.page) {
        R.store(cfg.page, rel);
        var dv = a.getAttribute("data-view");
        var parsed = dv !== null && dv !== "" ? R.viewOf("?view=" + encodeURIComponent(dv), "") : null;
        if (parsed !== null) R.storeView(cfg.page, rel, parsed);
        else R.storeView(cfg.page, rel, null);
      }
      return;
    }
    rewriteLink(a, active(), R.stored(), urlView());
  }, true);

  // Ohne gewähltes Release: Standard (jüngstes Release des Menüs) als Brotkrume statt „Release“
  function showDefault() {
    if (!cfg.page || active()) return;
    document.querySelectorAll("details.release-dropdown").forEach(function (d) {
      if (d.closest(".rec-release-nav")) return;
      var first = d.querySelector(".releases a");
      var sum = d.querySelector("summary");
      if (!first || !sum) return;
      var rel = first.getAttribute("data-release") || String(first.textContent || "").trim();
      var caret = sum.querySelector(".dropdown-caret");
      Array.prototype.slice.call(sum.childNodes).forEach(function (n) { if (n !== caret) sum.removeChild(n); });
      sum.insertBefore(document.createTextNode(rel + (caret ? " " : "")), caret || null);
      sum.classList.add("is-default-release");
    });
  }
  function hasReleaseView(rel) {
    var menus = document.querySelectorAll("details.release-dropdown");
    if (!menus.length) return true;
    for (var i = 0; i < menus.length; i++) {
      var entries = menus[i].querySelectorAll("a.release-view-entry[data-release]");
      for (var j = 0; j < entries.length; j++) {
        if (entries[j].getAttribute("data-release") === rel) return true;
      }
    }
    return false;
  }
  function presentActiveView() {
    var uni = cfg.page;
    var rel = active();
    var requested = urlView();
    if (requested === null && uni && rel) requested = R.storedView(uni, rel);
    R.applyViewOverlay(document, requested === 0 ? 0 : null);
    if (!uni || !rel) return;
    if (requested === null && !hasReleaseView(rel)) return;
    R.loadManifest.siteRoot = siteRoot;
    R.loadManifest(uni, rel).then(function (manifest) {
      var reqNow = urlView();
      if (reqNow === null) reqNow = R.storedView(uni, rel);
      R.presentView({ universe: uni, release: rel, requested: reqNow, manifest: manifest, document: document });
    });
  }
  function refresh() {
    document.querySelectorAll("summary.is-default-release").forEach(function (s) { s.classList.remove("is-default-release"); });
    rewriteAll();
    showDefault();
    presentActiveView();
  }

  var pending = null;
  function later(node) {
    if (!pending) {
      pending = [];
      (window.requestAnimationFrame || setTimeout)(function () {
        var nodes = pending;
        pending = null;
        var rel = active(), st = R.stored(), view = urlView();
        nodes.forEach(function (n) {
          if (!n.isConnected) return;
          if (n.matches && n.matches("a[href]")) rewriteLink(n, rel, st, view);
          if (n.querySelectorAll) n.querySelectorAll("a[href]").forEach(function (a) { rewriteLink(a, rel, st, view); });
        });
      });
    }
    pending.push(node);
  }
  function watch() {
    if (!window.MutationObserver) return;
    var mo = new MutationObserver(function (list) {
      list.forEach(function (m) {
        m.addedNodes.forEach(function (n) {
          if (n.nodeType === 1 && (n.closest("main") || n.closest(".crumbbar"))) later(n);
        });
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  window.addEventListener("hashchange", refresh);
  window.addEventListener("popstate", refresh);
  window.addEventListener("autodocs:release", refresh);
  window.addEventListener("autodocs:navigated", refresh);
  window.AutodocsRelease = { refresh: refresh, active: active, store: R.store, stored: R.stored, config: cfg };
  function isShellBodyPending() {
    var main = document.getElementById && document.getElementById("main");
    var st = (main && main.getAttribute("data-body-state")) ||
      (document.documentElement && document.documentElement.getAttribute("data-body-state"));
    if (st === "ready" || st === "gap") return false;
    if (st === "pending") return true;
    return !!(document.querySelector && document.querySelector("p.page-body-gap[data-body-src]"));
  }
  var started = false;
  function start() {
    if (started) return;
    started = true;
    document.removeEventListener("autodocs:body-ready", start);
    document.removeEventListener("autodocs:body-gap", start);
    R.bindViewOverlay(document);
    refresh();
    watch();
  }
  if (isShellBodyPending()) {
    document.addEventListener("autodocs:body-ready", start, { once: true });
    document.addEventListener("autodocs:body-gap", start, { once: true });
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
