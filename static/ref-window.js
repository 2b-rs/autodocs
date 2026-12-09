/*
 * ref-window.js — Schwebefenster für Verweise (gemeinsamer Baustein der Website).
 *
 * Ein Link mit data-ref-window öffnet sein Ziel (nur Seiten derselben Website) in einem Fenster über der Seite:
 * verschiebbar (Kopfzeile ziehen oder Griff + Pfeiltasten), in der Größe änderbar (Ecke ziehen oder Griff +
 * Umschalt + Pfeiltasten), schließbar (Knopf oder Escape; das oberste Fenster zuerst), mehrere gleichzeitig.
 * „In eigenem Fenster öffnen“ dockt das Ziel mit window.open in ein eigenes Browser-Fenster derselben Größe ab.
 * Die Seite darunter und alle Eingaben bleiben unberührt. Strg/Cmd/Umschalt/Alt-Klick und Mittelklick bleiben
 * beim Browser (echtes href, neuer Tab).
 *
 *   <a href="spec/record.html?id=RS_HM_09256" data-ref-window data-ref-title="RS_HM_09256">RS_HM_09256</a>
 *   RefWindow.configure({ labels: { undock, close, move, dialog, blocked } })   // Texte der Seite
 *   RefWindow.open(url, { title, opener }) -> { close, undock, el } | null
 *   RefWindow.closeAll(); RefWindow.count()
 *
 * Fremde Ursprünge, javascript:- und data:-Adressen werden nicht geöffnet (sameSiteUrl).
 */
"use strict";
// Blockbereich statt Fabrikfunktion: nichts gelangt außer der API in den globalen Namensraum.
{
  const root = typeof globalThis !== "undefined" ? globalThis : this;

  let STYLE_ID = "ref-window-style";
  let STEP = 24;
  let MIN_W = 300;
  let MIN_H = 200;
  let CASCADE = 28;
  let NARROW = 640;
  let labels = {
    undock: "Open in own window",
    close: "Close",
    move: "Move window: arrow keys; Shift + arrow keys resize",
    dialog: "Floating window: {t}",
    blocked: "The browser blocked the new window."
  };
  let wins = [];
  let zTop = 2000;
  let seq = 0;
  let inited = false;

  let CSS = [
    ".rw{position:fixed;z-index:2000;display:flex;flex-direction:column;min-width:" + MIN_W + "px;min-height:" + MIN_H + "px;",
    "background:var(--bg-surface,#fff);color:var(--color-ink,#172126);border:1px solid var(--border-default,#c9cdca);",
    "border-radius:10px;box-shadow:0 18px 48px rgba(0,0,0,.28);overflow:hidden;font-family:var(--font-sans,system-ui,sans-serif)}",
    ".rw:focus{outline:none}",
    ".rw:focus-visible{outline:2px solid var(--color-focus,#7c3aed);outline-offset:2px}",
    ".rw-head{display:flex;align-items:center;gap:.35rem;padding:.3rem .4rem;background:var(--bg-subtle,#eceae3);",
    "border-bottom:1px solid var(--border-default,#c9cdca);cursor:move;user-select:none;touch-action:none}",
    ".rw-title{flex:1;min-width:0;margin:0;font-size:.88rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".rw-btn{appearance:none;display:inline-flex;align-items:center;gap:.3rem;padding:.25rem .55rem;font:inherit;font-size:.78rem;",
    "font-weight:600;line-height:1.2;border:1px solid var(--border-default,#c9cdca);border-radius:6px;",
    "background:var(--bg-surface,#fff);color:var(--color-ink,#172126);cursor:pointer;white-space:nowrap}",
    ".rw-btn:hover{border-color:var(--color-teal-600,#006d73);color:var(--color-teal-600,#006d73)}",
    ".rw-btn:focus-visible{outline:2px solid var(--color-focus,#7c3aed);outline-offset:1px}",
    ".rw-grip{cursor:move;padding:.25rem .4rem;letter-spacing:-.1em}",
    ".rw-close{font-size:1.05rem;padding:.1rem .5rem}",
    ".rw-note{margin:0;padding:.3rem .6rem;font-size:.78rem;background:var(--bg-subtle,#eceae3);color:var(--color-ink,#172126)}",
    ".rw-note[hidden]{display:none}",
    ".rw-frame{flex:1;display:block;width:100%;min-height:0;border:0;background:var(--bg-canvas,#f5f4ef)}",
    ".rw-resize{position:absolute;bottom:0;right:0;width:18px;height:18px;cursor:nwse-resize;touch-action:none;",
    "background:linear-gradient(135deg,transparent 52%,var(--color-ink-muted,#566269) 52% 58%,transparent 58% 70%,",
    "var(--color-ink-muted,#566269) 70% 76%,transparent 76%)}",
    ".rw[dir=rtl] .rw-resize{right:auto;left:0;cursor:nesw-resize;transform:scaleX(-1)}",
    "html.rw-dragging .rw-frame{pointer-events:none}",
    "html.rw-dragging{user-select:none}",
    "@media (max-width:" + (NARROW - 1) + "px){.rw-resize{display:none}.rw-head{cursor:default}.rw-undock-text{display:none}}",
    ".rw{container-type:inline-size}",
    "@container (max-width:520px){.rw-undock-text{display:none}}",
    "@media (prefers-reduced-motion:no-preference){.rw{animation:rw-in .12s ease-out}}",
    "@keyframes rw-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}"
  ].join("");

  // ------------------------------------------------------------------ Hilfen
  function fill(text, vars) {
    return String(text).replace(/\{(\w+)\}/g, function (all, k) { return vars && vars[k] != null ? String(vars[k]) : all; });
  }
  function configure(opts) {
    var given = (opts && opts.labels) || {};
    Object.keys(labels).forEach(function (k) {
      if (typeof given[k] === "string" && given[k]) labels[k] = given[k];
    });
  }
  // Absolute Adresse eines Ziels derselben Website (http/https, gleicher Ursprung); sonst null.
  function sameSiteUrl(href, base) {
    var loc = root.location;
    if (!loc || href == null) return null;
    var u;
    try { u = new URL(String(href), base || loc.href); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol) || u.origin !== loc.origin) return null;
    return u.href;
  }
  function isPlainClick(e) {
    return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  }
  function viewport() {
    var d = root.document.documentElement;
    return { w: root.innerWidth || d.clientWidth || 1024, h: root.innerHeight || d.clientHeight || 768 };
  }
  function pageDir() {
    var d = root.document.documentElement;
    return (d.getAttribute("dir") || (root.getComputedStyle ? root.getComputedStyle(d).direction : "") || "ltr") === "rtl" ? "rtl" : "ltr";
  }
  function ensureStyle() {
    var doc = root.document;
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }
  function el(tag, cls, text) {
    var n = root.document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function button(cls, text, aria) {
    var b = el("button", "rw-btn " + cls, text);
    b.type = "button";
    if (aria) { b.setAttribute("aria-label", aria); b.title = aria; }
    return b;
  }

  // ------------------------------------------------------------------ Lage und Größe
  // Erstes Fenster auf der dem Auslöser abgewandten Seite (der Text, aus dem der Verweis stammt, bleibt lesbar);
  // ohne Auslöser auf der Endseite der Leserichtung. Weitere Fenster versetzt.
  function openerRect(opener) {
    if (!opener || typeof opener.getBoundingClientRect !== "function") return null;
    var r = opener.getBoundingClientRect();
    return r.width || r.height ? r : null;
  }
  function startsLeft(opener, vp) {
    var r = openerRect(opener);
    if (r) return r.left + r.width / 2 > vp.w / 2;
    return pageDir() === "rtl";
  }
  function initialRect(n, opener) {
    var vp = viewport();
    if (vp.w < NARROW) return { left: 8, top: 8, width: vp.w - 16, height: vp.h - 16 };
    var width = Math.min(780, vp.w - 32);
    var height = Math.min(Math.round(vp.h * 0.8), 860, vp.h - 32);
    var off = (n % 6) * CASCADE;
    var left = startsLeft(opener, vp) ? 16 + off : vp.w - width - 16 - off;
    var top = Math.max(16, Math.min(64 + off, vp.h - height - 16));
    return { left: Math.max(8, left), top: top, width: width, height: height };
  }
  function clampRect(r) {
    var vp = viewport();
    var width = Math.max(MIN_W, Math.min(r.width, vp.w - 8));
    var height = Math.max(MIN_H, Math.min(r.height, vp.h - 8));
    var left = Math.max(48 - width, Math.min(r.left, vp.w - 48));
    var top = Math.max(0, Math.min(r.top, vp.h - 40));
    return { left: left, top: top, width: width, height: height };
  }
  function applyRect(w, r) {
    w.rect = clampRect(r);
    var s = w.el.style;
    s.left = w.rect.left + "px";
    s.top = w.rect.top + "px";
    s.width = w.rect.width + "px";
    s.height = w.rect.height + "px";
  }
  function moved(w, dx, dy) {
    return { left: w.rect.left + dx, top: w.rect.top + dy, width: w.rect.width, height: w.rect.height };
  }
  function resized(w, dx, dy) {
    var r = { left: w.rect.left, top: w.rect.top, width: w.rect.width + dx, height: w.rect.height + dy };
    if (w.dir === "rtl") { r.width = w.rect.width - dx; r.left = w.rect.left + dx; }
    return r;
  }

  // ------------------------------------------------------------------ Ziehen (Kopfzeile und Ecke)
  function dragWith(w, start, change) {
    var x0 = start.clientX, y0 = start.clientY, base = w.rect;
    var html = root.document.documentElement;
    html.classList.add("rw-dragging");
    function onMove(e) {
      w.rect = base;
      applyRect(w, change(w, e.clientX - x0, e.clientY - y0));
    }
    function onUp() {
      html.classList.remove("rw-dragging");
      root.removeEventListener("pointermove", onMove, true);
      root.removeEventListener("pointerup", onUp, true);
      root.removeEventListener("pointercancel", onUp, true);
    }
    root.addEventListener("pointermove", onMove, true);
    root.addEventListener("pointerup", onUp, true);
    root.addEventListener("pointercancel", onUp, true);
  }
  // Knöpfe der Kopfzeile (außer dem Griff) ziehen das Fenster nicht.
  function onHeadButton(target) {
    var b = target && target.closest ? target.closest("button") : null;
    return !!b && !b.classList.contains("rw-grip");
  }
  function bindDrag(w) {
    w.head.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || viewport().w < NARROW || onHeadButton(e.target)) return;
      e.preventDefault();
      dragWith(w, e, moved);
    });
    w.grip.addEventListener("pointerdown", function (e) { w.grip.focus(); });
    w.corner.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      dragWith(w, e, resized);
    });
  }
  let ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function bindKeys(w) {
    w.grip.addEventListener("keydown", function (e) {
      var d = Object.prototype.hasOwnProperty.call(ARROWS, e.key) ? ARROWS[e.key] : null;
      if (!d) return;
      e.preventDefault();
      var dx = d[0] * STEP, dy = d[1] * STEP;
      applyRect(w, e.shiftKey ? resized(w, dx, dy) : moved(w, dx, dy));
    });
  }

  // ------------------------------------------------------------------ Fenster
  function topWin() { return wins.length ? wins[wins.length - 1] : null; }
  function raise(w) {
    var i = wins.indexOf(w);
    if (i < 0) return;
    if (i !== wins.length - 1) { wins.splice(i, 1); wins.push(w); }
    if (Number(w.el.style.zIndex) !== zTop) w.el.style.zIndex = String(++zTop);
  }
  function focusable(node) {
    return node && node.isConnected && typeof node.focus === "function" && !node.disabled;
  }
  function closeWin(w) {
    var i = wins.indexOf(w);
    if (i < 0) return;
    wins.splice(i, 1);
    var hadFocus = w.el.contains(root.document.activeElement) || root.document.activeElement === w.frame;
    if (w.el.parentNode) w.el.parentNode.removeChild(w.el);
    var next = topWin();
    if (focusable(w.opener)) w.opener.focus();
    else if (next && hadFocus) next.el.focus();
  }
  function frameUrl(w) {
    try {
      var href = w.frame.contentWindow && w.frame.contentWindow.location.href;
      return sameSiteUrl(href) || w.url;
    } catch (e) { return w.url; }
  }
  function undockFeatures(w) {
    var sx = root.screenX || 0, sy = root.screenY || 0;
    var chrome = Math.max(0, (root.outerHeight || 0) - (root.innerHeight || 0));
    return "popup=yes,width=" + Math.round(w.rect.width) + ",height=" + Math.round(w.rect.height) +
      ",left=" + Math.round(sx + w.rect.left) + ",top=" + Math.round(sy + chrome + w.rect.top);
  }
  function undockWin(w) {
    var url = frameUrl(w);
    var win = null;
    try { win = root.open(url, "_blank", undockFeatures(w)); } catch (e) { win = null; }
    if (win) { closeWin(w); return true; }
    w.note.textContent = labels.blocked;
    w.note.hidden = false;
    return false;
  }
  // Im Fenster ist die große Kopfzeile der Website (Suche, Anmeldung, Beiträge) doppelt: ausblenden.
  // Brotkrumen mit Release-Wahl und der Inhalt bleiben.
  let EMBED_CSS = "html.rw-embedded header.shell,html.rw-embedded .skip-link{display:none!important}";
  function markEmbedded(doc) {
    var html = doc && doc.documentElement;
    if (!html || doc.getElementById(STYLE_ID + "-embed")) return;
    html.classList.add("rw-embedded");
    var st = doc.createElement("style");
    st.id = STYLE_ID + "-embed";
    st.textContent = EMBED_CSS;
    (doc.head || html).appendChild(st);
  }
  // Escape im Fenster (eigenes Dokument im iframe) schließt es; die Seite darin bleibt sonst unverändert.
  function bindFrame(w) {
    w.frame.addEventListener("load", function () {
      var win;
      try { win = w.frame.contentWindow; if (!win || !win.document) return; } catch (e) { return; }
      try {
        markEmbedded(win.document);
        win.addEventListener("keydown", function (e) {
          if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); closeWin(w); }
        });
        win.addEventListener("pointerdown", function () { raise(w); }, true);
      } catch (e2) { /* fremder Ursprung nach Navigation: Escape wirkt dann nur außerhalb */ }
    });
  }
  function buildHead(w, title) {
    var head = el("div", "rw-head");
    var grip = button("rw-grip", "⠿", labels.move);
    var h = el("h2", "rw-title", title);
    h.id = w.id + "-t";
    var undock = button("rw-undock", "", labels.undock);
    undock.appendChild(el("span", "", "↗"));
    undock.appendChild(el("span", "rw-undock-text", labels.undock));
    var close = button("rw-close", "×", labels.close);
    head.appendChild(grip);
    head.appendChild(h);
    head.appendChild(undock);
    head.appendChild(close);
    undock.addEventListener("click", function () { undockWin(w); });
    close.addEventListener("click", function () { closeWin(w); });
    w.head = head; w.grip = grip; w.undockBtn = undock; w.closeBtn = close;
    return head;
  }
  function buildWin(w, title) {
    var box = el("section", "rw");
    box.id = w.id;
    box.tabIndex = -1;
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "false");
    box.setAttribute("aria-label", fill(labels.dialog, { t: title }));
    box.setAttribute("dir", w.dir);
    box.setAttribute("data-ref-window-url", w.url);
    box.appendChild(buildHead(w, title));
    w.note = el("p", "rw-note");
    w.note.setAttribute("role", "status");
    w.note.hidden = true;
    box.appendChild(w.note);
    w.frame = el("iframe", "rw-frame");
    w.frame.title = title;
    w.frame.src = w.url;
    box.appendChild(w.frame);
    w.corner = el("div", "rw-resize");
    w.corner.setAttribute("aria-hidden", "true");
    box.appendChild(w.corner);
    box.addEventListener("pointerdown", function () { raise(w); }, true);
    box.addEventListener("focusin", function () { raise(w); });
    w.el = box;
    return box;
  }
  function handle(w) {
    return { el: w.el, url: w.url, close: function () { closeWin(w); }, undock: function () { return undockWin(w); } };
  }
  function hasBody() { return !!(root.document && root.document.body); }
  function open(url, opts) {
    opts = opts || {};
    var href = sameSiteUrl(url);
    if (!href || !hasBody()) return null;
    var same = wins.filter(function (x) { return x.url === href; })[0];
    if (same) { raise(same); same.el.focus(); return handle(same); }
    ensureStyle();
    var title = String(opts.title || href).replace(/\s+/g, " ").trim().slice(0, 160);
    var w = { id: "ref-window-" + (++seq), url: href, dir: pageDir(), opener: opts.opener || root.document.activeElement };
    buildWin(w, title);
    bindDrag(w);
    bindKeys(w);
    bindFrame(w);
    root.document.body.appendChild(w.el);
    wins.push(w);
    applyRect(w, initialRect(wins.length - 1, opts.opener));
    raise(w);
    w.el.focus();
    return handle(w);
  }
  function closeAll() { wins.slice().reverse().forEach(closeWin); }

  // ------------------------------------------------------------------ Seitenweite Bindung
  function onClick(e) {
    if (e.defaultPrevented || !isPlainClick(e)) return;
    var a = e.target && e.target.closest ? e.target.closest("a[data-ref-window][href]") : null;
    if (!a) return;
    var href = sameSiteUrl(a.getAttribute("href"), a.baseURI);
    if (!href) return;
    e.preventDefault();
    e.stopPropagation();
    open(href, { title: a.getAttribute("data-ref-title") || a.textContent, opener: a });
  }
  function modalOpen() {
    try { return !!root.document.querySelector("dialog:modal"); } catch (e) { return !!root.document.querySelector("dialog[open]"); }
  }
  function closesTop(e) {
    if (e.key !== "Escape" || !wins.length) return false;
    return !e.defaultPrevented && !modalOpen();
  }
  function onKey(e) {
    if (!closesTop(e)) return;
    e.preventDefault();
    e.stopPropagation();
    closeWin(topWin());
  }
  function init() {
    if (inited || !root.document) return;
    inited = true;
    root.addEventListener("click", onClick, true);
    root.addEventListener("keydown", onKey, true);
    root.addEventListener("resize", function () { wins.forEach(function (w) { applyRect(w, w.rect); }); });
  }

  const api = {
    init: init, configure: configure, open: open, closeAll: closeAll,
    count: function () { return wins.length; },
    sameSiteUrl: sameSiteUrl, isPlainClick: isPlainClick, clampRect: clampRect
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && typeof root === "object" && !root.RefWindow) {
    root.RefWindow = api;
    if (root.document && root.addEventListener) init();
  }
}
