/*
 * late-content.js — Nachgereichte KI-Texte und Übersetzungsteile ohne Neubau der Website.
 *
 * Ein Platzhalter (<p data-late-slots=…> oder eine leere, verborgene Release-Variante) nennt
 * Gegenstand (data-late-subject), Art (data-late-kind), Sprache (data-late-lang), Seitentiefe (data-late-depth) und je
 * Äquivalenzklasse <Fragmentname>:<Prompt-Hash, 12 Zeichen>:<Releases>. Dieses Skript holt das Objekt aus dem
 * Asset-Speicher (tools/late_content.py schreibt es, s7.assets lädt es hoch). Nur ein Objekt mit demselben Schlüssel,
 * derselben Sprache und ausschließlich zulässigem Markup ersetzt den Platzhalter; in jedem anderen Fall bleibt der
 * Platzhalter stehen, ohne Fehlermeldung. Die Regeln entsprechen lib_late_content.py (Vergleich: test_late_content.py).
 *
 * Speicheradresse: ai-access.config.json "late_dienst", sonst <Website>/late-content/ (lokal: serve.py).
 * Grenzen: Nachgereichtes steht nicht im statischen HTML und nicht im Suchindex, bis ein Build es einbaut; ohne
 * JavaScript bleibt der Platzhalter.
 */
var __lateState = { queue: [], active: 0, idle: null, aborted: false, ctrl: null, armed: false, fillFn: null, resumeFn: null };
async function __lateFetch(arg, opts, runOne) {
  if (!Array.isArray(arg)) {
    try {
      var res = await fetch(arg, Object.assign({ credentials: "omit" }, opts));
      return res.ok ? res.json() : null;
    } catch (e) { return null; }
  }
  if (!opts || !opts.sequential) return Promise.all(arg.map(runOne));
  var out = [];
  for (var i = 0; i < arg.length; i++) {
    if (opts.signal.aborted) throw new Error("Aborted");
    out.push(await runOne(arg[i]));
  }
  return out;
}
async function __latePump() {
  var s = __lateState;
  s.idle = null;
  while (!s.aborted && s.active < 2) {
    if (!s.queue.length) break;
    var el = s.queue.shift();
    if (!el.isConnected || el.getAttribute("data-late-state")) continue;
    s.active += 1;
    if (s.active < 2 && s.queue.length) __latePump();
    try { await s.fillFn(el, { priority: "low", signal: s.ctrl.signal, sequential: true }); } finally { s.active -= 1; }
    if (s.aborted) el.removeAttribute("data-late-state");
  }
}
function __lateEnqueue(list, fillFn, resumeFn) {
  var s = __lateState;
  if (list === "pageshow") return fillFn.persisted ? s.resumeFn() : undefined;
  if (list === "stop") {
    s.aborted = true; s.queue.length = 0; clearTimeout(s.idle); s.idle = null;
    if (s.ctrl) s.ctrl.abort();
    s.ctrl = null;
    return;
  }
  s.aborted = false; s.fillFn = fillFn; s.resumeFn = resumeFn;
  s.ctrl = s.ctrl || new AbortController();
  s.queue.push.apply(s.queue, list);
  if (!s.armed) {
    s.armed = true;
    window.addEventListener("pagehide", __lateEnqueue.bind(null, "stop"));
    window.addEventListener("autodocs:navigated", __lateEnqueue.bind(null, "stop"));
    window.addEventListener("pageshow", __lateEnqueue.bind(null, "pageshow"));
  }
  if (s.queue.length && s.idle === null) s.idle = setTimeout(__latePump, 40);
}
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.LateContent = api;
  if (typeof document !== "undefined") {
    api.capture(document.currentScript);
    var mainEl = document.getElementById && document.getElementById("main");
    var bodyState = (mainEl && mainEl.getAttribute && mainEl.getAttribute("data-body-state")) ||
      (document.documentElement && document.documentElement.getAttribute && document.documentElement.getAttribute("data-body-state"));
    var shellPending = bodyState === "pending" ||
      (bodyState !== "ready" && bodyState !== "gap" && !!document.querySelector && !!document.querySelector("p.page-body-gap[data-body-src]"));
    if (shellPending) {
      var onLateReady = function () {
        document.removeEventListener("autodocs:body-gap", onLateGap);
        api.start();
      };
      var onLateGap = function () {
        document.removeEventListener("autodocs:body-ready", onLateReady);
      };
      document.addEventListener("autodocs:body-ready", onLateReady, { once: true });
      document.addEventListener("autodocs:body-gap", onLateGap, { once: true });
    } else if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", api.start);
    } else {
      api.start();
    }
    window.addEventListener("autodocs:navigated", api.start);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var STORE_SCHEMA = "late-content-store@1";
  var OBJECT_SCHEMA = "late-fragment@1";
  var TAGS = {};
  ("a abbr b blockquote br caption code dd div dl dt em figcaption figure h2 h3 h4 h5 h6 hr i li ol p pre section " +
   "small span strong sub sup table tbody td tfoot th thead tr u ul " +
   "svg g path rect circle ellipse line polyline polygon text tspan title desc defs marker")
    .split(" ").forEach(function (t) { TAGS[t] = true; });
  var ATTRS = {};
  ("class id lang dir title role aria-label aria-hidden colspan rowspan scope href target rel " +
   "data-gap-kind data-req data-q data-snip data-doc data-page " +
   "viewbox width height x y x1 y1 x2 y2 cx cy r rx ry dx dy d points transform fill stroke stroke-width " +
   "stroke-dasharray stroke-linecap stroke-linejoin stroke-opacity fill-opacity opacity font-family font-size " +
   "font-weight font-style text-anchor dominant-baseline markerwidth markerheight refx refy orient markerunits " +
   "marker-end marker-start xmlns xmlns:xlink xlink:href xlink:title version preserveaspectratio direction")
    .split(" ").forEach(function (a) { ATTRS[a] = true; });
  var TAG_RE = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*(?:\s*=\s*(?:"[^"<>]*"|'[^'<>]*'))?)*)\s*(\/?)>$/;
  // Ein Doppelpunkt zählt nur vor dem ersten /, ? oder # als Schema; in einer Abfrage ist er erlaubt.
  var SAFE_URL = /^\s*(?:https?:|mailto:|#|[^:\/?#]*(?:[\/?#]|$))/i;

  // Zulässiges Markup oder null (Gegenstück: lib_late_content.check_html)
  function check(html) {
    if (typeof html !== "string" || !html.trim()) return null;
    if (html.indexOf("<!--") !== -1 || /<(?![^<>]*>)/.test(html)) return null;
    var tags = html.match(/<[^>]*>/g) || [];
    for (var i = 0; i < tags.length; i++) {
      var m = TAG_RE.exec(tags[i]);
      if (!m || !TAGS[m[2].toLowerCase()]) return null;
      var re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)'))?/g, a;
      while ((a = re.exec(m[3] || ""))) {
        var name = a[1].toLowerCase();
        if (!ATTRS[name]) return null;
        var value = a[2] !== undefined ? a[2] : (a[3] || "");
        if ((name === "href" || name === "xlink:href") && !SAFE_URL.test(value)) return null;
      }
    }
    return html;
  }

  function parseSlots(text) {
    return String(text || "").split(";").map(function (row) {
      var p = row.split(":");
      if (p.length !== 3 || !p[0] || !p[1]) return null;
      return { name: p[0], hash: p[1], releases: p[2].split(/\s+/).filter(Boolean) };
    }).filter(Boolean);
  }

  function expectedKey(subject, slot) { return subject + "/" + slot.name + "@" + slot.hash; }
  function objectPath(lang, subject, slot) { return lang + "/" + subject + "/" + slot.name + "." + slot.hash + ".json"; }

  function validObject(obj, subject, kind, lang, slot) {
    if (!obj || obj.schema !== OBJECT_SCHEMA) return null;
    if (obj.key !== expectedKey(subject, slot) || obj.lang !== lang || obj.kind !== kind) return null;
    return check(obj.html);
  }

  // Die Objekte stehen auf der Tiefe des Sprachwurzelordners; ein relativer Verweis wandert auf die Seitentiefe.
  function rebase(href, depth) {
    if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) return href;
    var prefix = "";
    for (var i = 0; i < depth; i++) prefix += "../";
    return prefix + href;
  }

  var siteRoot = "";
  var basePromise = null;
  var indexPromise = null;

  function capture(script) {
    var src = script && script.src;
    if (src) siteRoot = src.replace(/static\/late-content\.js(?:[?#].*)?$/, "");
  }

  function storeBase() {
    if (basePromise) return basePromise;
    basePromise = fetch(siteRoot + "ai-access.config.json", { cache: "no-cache", credentials: "same-origin" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .catch(function () { return null; })
      .then(function (cfg) {
        var raw = String((cfg && cfg.late_dienst) || "").trim().replace(/\/+$/, "");
        return raw || (siteRoot + "late-content");
      });
    return basePromise;
  }

  function getJson(url, opts) { return __lateFetch(url, opts); }

  function storeIndex() {
    if (indexPromise) return indexPromise;
    indexPromise = storeBase().then(function (base) { return getJson(base + "/index.json"); })
      .then(function (idx) { return idx && idx.schema === STORE_SCHEMA ? idx : null; });
    return indexPromise;
  }

  // Für spec-text-i18n.js: ein Übersetzungsteil aus dem Speicher, oder null
  function specShard(lang, shard) {
    return storeIndex().then(function (idx) {
      if (!idx || !idx.spec_i18n || !idx.spec_i18n[lang]) return null;
      return storeBase().then(function (base) {
        return getJson(base + "/spec-i18n/" + encodeURIComponent(lang) + "/" + shard + ".json");
      });
    });
  }

  function rewriteLinks(box, depth) {
    Array.prototype.forEach.call(box.querySelectorAll("a"), function (a) {
      ["href", "xlink:href"].forEach(function (name) {
        var v = a.getAttribute(name);
        if (v) a.setAttribute(name, rebase(v, depth));
      });
    });
  }

  function variantFrom(doc, html, slot, depth) {
    var tmpl = doc.createElement("template");
    tmpl.innerHTML = html;
    var box = doc.createElement("div");
    box.className = "ai-guide-release-variant ai-late";
    box.setAttribute("data-asof-release", slot.releases[0] || "");
    box.setAttribute("data-asof-anchor", slot.releases[0] || "");
    box.setAttribute("data-applicable-releases", slot.releases.join(" "));
    box.appendChild(tmpl.content);
    rewriteLinks(box, depth);
    return box;
  }

  function fill(el, opts) {
    if (el.getAttribute("data-late-state")) return Promise.resolve(0);
    el.setAttribute("data-late-state", "pending");
    var subject = el.getAttribute("data-late-subject") || "";
    var kind = el.getAttribute("data-late-kind") || "";
    var lang = el.getAttribute("data-late-lang") || "";
    var depth = parseInt(el.getAttribute("data-late-depth"), 10) || 0;
    var slots = parseSlots(el.getAttribute("data-late-slots"));
    return storeIndex().then(function (idx) {
      var counts = idx && idx.langs && idx.langs[lang];
      if (!counts || !counts.fragments) return [];
      return storeBase().then(function (base) {
        return __lateFetch(slots, opts, function (slot) {
          return getJson(base + "/" + objectPath(lang, subject, slot), opts).then(function (obj) {
            var html = validObject(obj, subject, kind, lang, slot);
            return html ? { slot: slot, html: html } : null;
          });
        });
      });
    }).then(function (found) {
      found = found.filter(Boolean);
      if (!found.length || !el.parentNode) {
        el.setAttribute("data-late-state", "none");
        return 0;
      }
      var wanted = el.getAttribute("data-gap-release") || "";
      var isNote = el.tagName === "P";
      var covered = false;
      found.forEach(function (item, i) {
        var box = variantFrom(el.ownerDocument, item.html, item.slot, depth);
        var active = wanted ? item.slot.releases.indexOf(wanted) !== -1 : i === 0;
        if (active && isNote) covered = true;
        if (!(active && isNote)) box.style.display = "none";
        el.parentNode.insertBefore(box, el);
      });
      if (covered || !wanted || !isNote) el.parentNode.removeChild(el);
      else el.setAttribute("data-late-state", "partial");
      window.dispatchEvent(new CustomEvent("autodocs:late-filled"));
      return found.length;
    }).catch(function () {
      el.setAttribute("data-late-state", "none");
      return 0;
    });
  }

  var observer = null;
  // Wiedereintritt nach dem Körper: site-shell.js ruft start() erneut auf
  // (autodocs:body-ready). Platzhalter ohne data-late-state werden nachgezogen.
  function start() {
    var doc = typeof document !== "undefined" ? document : null;
    if (!doc || typeof fetch !== "function") return;
    var list = doc.querySelectorAll("[data-late-slots]:not([data-late-state])");
    if (!list.length) return;
    storeIndex().then(function (idx) {
      if (!idx) return;
      Array.prototype.forEach.call(list, function (el) {
        if (typeof IntersectionObserver !== "function") { fill(el); return; }
        if (!observer) observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            observer.unobserve(entry.target);
            (entry.target.__lateSlots || [entry.target]).forEach(function (node) { fill(node); });
          });
        }, { rootMargin: "400px" });
        var watch = el.hasAttribute("hidden") ? el.parentElement : el;
        if (watch !== el) (watch.__lateSlots = watch.__lateSlots || []).push(el);
        observer.observe(watch);
      });
      __lateEnqueue(list, fill, start);
    });
  }

  return {
    capture: capture, start: start, check: check, parseSlots: parseSlots, expectedKey: expectedKey,
    objectPath: objectPath, validObject: validObject, rebase: rebase, specShard: specShard,
    TAGS: TAGS, ATTRS: ATTRS
  };
});
