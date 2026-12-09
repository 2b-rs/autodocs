/*
 * tip-box.js — gemeinsamer Baustein für Schwebefelder (Konzept D, Karte D-5).
 *
 * Herausgelöst aus TextDiff.chipTips (static/text-diff.js): Zeigen (Maus) und Tastaturfokus öffnen das Feld, ein Klick
 * auf einen Auslöser, der kein Link ist, hält es offen (gepinnt) bzw. schließt es wieder; Esc, ein Tipp daneben oder
 * das Verlassen von Auslöser und Feld schließen es. Das Feld steht fest positioniert unter dem Auslöser (bei
 * Platzmangel darüber), nie über dem Auslöser selbst, ist höchstens min(60vh, 22rem) hoch und scrollbar, rechtsbündig
 * bei rechts-nach-links. Immer nur eines offen.
 *
 * Neu gegenüber chipTips: Inhaltsfabrik beim ersten Öffnen (je Auslöser gemerkt), Auslöser als Link (Touch: der erste
 * Tipp öffnet, der zweite navigiert; Maus und Tastatur navigieren sofort), Tab vom Auslöser führt in ein Feld mit
 * Links und kreist darin, Esc gibt den Fokus an den Auslöser zurück.
 *
 * window.TipBox = {
 *   delegate(root, selector, opts) -> {destroy()}   Auslöser unter root (Standard document), die selector treffen.
 *     opts.content(trigger) -> Node   Fabrik, beim ersten Öffnen je Auslöser (gemerkt, außer opts.fresh)
 *     opts.link       Auslöser ist ein Link (siehe oben)
 *     opts.className  Zusatzklasse am Feld;  opts.delay  Öffnungsverzögerung bei Maus in ms (Standard 150)
 *     opts.onOpen(trigger, box), opts.onClose(trigger)
 *     opts.maxRem     Obergrenze der Höhe in rem (Standard 22; 0: nur 60vh, wie die Explorer-Chips)
 *     opts.box(trigger) -> Element    vorhandenes, verborgenes Element als Feld (bleibt an seinem Ort; Explorer)
 *   open(trigger, node, opts) -> box,  close(),  current() -> {trigger, box} | null,  place(box, trigger)
 * }
 * Inhalte sind Knoten: der Baustein setzt nie innerHTML.
 */
(function (win) {
  "use strict";
  if (!win || !win.document || win.TipBox) return;
  var doc = win.document;
  var GRACE = 160, GAP = 6, EDGE = 8, MIN_H = 60, ROOM = 180;
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),' +
    'textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
  var ACTIVATES = /^(BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/;
  var seq = 0, cur = null, closeTimer = 0, pending = null, lastPointer = "", refocus = null;

  // ---------------------------------------------------------------- kleine Prüfungen

  function contains(el, node) { return el === node || el.contains(node); }
  function within(node, el) { return node && el ? contains(el, node) : false; }
  function inOpen(node) { return cur ? within(node, cur.box) || within(node, cur.trigger) : false; }
  function isOpenFor(trigger) { return cur ? cur.trigger === trigger : false; }
  function isPinnedFor(trigger) { return isOpenFor(trigger) ? cur.pinned : false; }
  function isRtl(el) { return win.getComputedStyle(el).direction === "rtl"; }
  function isLink(el) { return el.tagName === "A" ? el.hasAttribute("href") : false; }
  function activates(el) { return isLink(el) || ACTIVATES.test(el.tagName); }
  function isTouch(e) { return e.pointerType === "touch"; }
  function hoverNone() { return win.matchMedia ? win.matchMedia("(hover: none)").matches : false; }
  function isEsc(e) { return e.key === "Escape" || e.key === "Esc"; }
  function isActivationKey(e) { return e.key === "Enter" || e.key === " "; }
  function visible(el) { return el.getClientRects().length > 0; }
  function focusables(box) { return Array.prototype.filter.call(box.querySelectorAll(FOCUSABLE), visible); }
  function remPx() {
    var fs = parseFloat(win.getComputedStyle(doc.documentElement).fontSize);
    return fs > 0 ? fs : 16;
  }
  // Touch: Zeiger des Klicks, sonst der letzte pointerdown; Tastatur (detail 0) zählt nie als Touch.
  function touchLike(e) {
    if (e.pointerType) return isTouch(e);
    if (e.detail === 0) return false;
    return lastPointer === "touch" || hoverNone();
  }

  // ---------------------------------------------------------------- Lage

  function viewport() {
    var el = doc.documentElement;
    return { w: win.innerWidth || el.clientWidth, h: win.innerHeight || el.clientHeight };
  }
  function heightCap(opts, vh) {
    var rem = opts.maxRem == null ? 22 : opts.maxRem;
    return rem > 0 ? Math.min(vh * 0.6, rem * remPx()) : vh * 0.6;
  }
  function clamp(value, low, high) { return Math.min(Math.max(low, value), Math.max(low, high)); }

  function sideOf(r, vh) {
    var below = vh - r.bottom - GAP - EDGE, above = r.top - GAP - EDGE;
    var down = below >= ROOM || below >= above;
    return { down: down, room: down ? below : above };
  }
  function position(box, trigger, opts) {
    var r = trigger.getBoundingClientRect(), vp = viewport(), side = sideOf(r, vp.h);
    box.style.maxHeight = Math.max(MIN_H, Math.min(heightCap(opts, vp.h), side.room)) + "px";
    box.style.left = "0px";
    box.style.top = "0px";
    var w = box.offsetWidth, left = isRtl(trigger) ? r.right - w : r.left;
    box.style.left = Math.round(clamp(left, EDGE, vp.w - w - EDGE)) + "px";
    box.style.top = Math.round(side.down ? r.bottom + GAP : r.top - GAP - box.offsetHeight) + "px";
    box.setAttribute("data-tip-side", side.down ? "below" : "above");
  }
  function optsFor(box) { return cur && cur.box === box ? cur.opts : {}; }
  function placeable(box, trigger) {
    if (!box || !trigger) return false;
    return !box.hidden;
  }
  function place(box, trigger) {
    var state = cur || {};
    box = box || state.box;
    trigger = trigger || state.trigger;
    if (placeable(box, trigger)) position(box, trigger, optsFor(box));
  }

  // ---------------------------------------------------------------- Feld

  function contentOf(trigger, opts) {
    if (!opts.content) return null;
    if (opts.fresh) return opts.content(trigger);
    if (!opts.cache.has(trigger)) opts.cache.set(trigger, opts.content(trigger));
    return opts.cache.get(trigger);
  }

  function createBox(trigger, node, opts) {
    var box = doc.createElement("div");
    box.className = opts.className ? "tip-box " + opts.className : "tip-box";
    box.id = "tip-box-" + (++seq);
    box.setAttribute("dir", isRtl(trigger) ? "rtl" : "ltr");
    box.appendChild(node);
    (doc.body || doc.documentElement).appendChild(box);
    return box;
  }

  // Rolle eines erzeugten Felds: dialog mit Links/Knöpfen (benannt nach dem Auslöser), sonst tooltip.
  function asDialog(state) {
    var trigger = state.trigger;
    state.box.setAttribute("role", "dialog");
    if (!trigger.id) trigger.id = "tip-trigger-" + (++seq);
    state.box.setAttribute("aria-labelledby", trigger.id);
    if (isLink(trigger)) return;
    trigger.setAttribute("aria-expanded", "true");
    state.expanded = true;
  }
  function asTooltip(state) {
    state.box.setAttribute("role", "tooltip");
    // Ein Auslöser mit eigener Beschreibung (Explorer: verborgener Tooltip) behält sie.
    if (state.trigger.hasAttribute("aria-describedby")) return;
    state.trigger.setAttribute("aria-describedby", state.box.id);
    state.described = true;
  }
  function linkAria(state) {
    if (state.box.querySelector(FOCUSABLE)) asDialog(state);
    else asTooltip(state);
  }

  function boxOut(state, e) {
    if (isTouch(e)) return;
    if (within(e.relatedTarget, state.box) || within(e.relatedTarget, state.trigger)) return;
    later();
  }
  function boxFocusOut(state, e) {
    var to = e.relatedTarget;
    if (!to) return;
    if (within(to, state.box) || within(to, state.trigger)) return;
    close();
  }
  // Tab kreist in einem Feld mit Links.
  function cycleTarget(f, active, back, box) {
    var first = f[0], last = f[f.length - 1];
    if (back) return active === first || active === box ? last : null;
    return active === last || active === box ? first : null;
  }
  function boxKey(state, e) {
    if (e.key !== "Tab") return;
    var f = focusables(state.box);
    if (!f.length) return;
    var next = cycleTarget(f, doc.activeElement, e.shiftKey, state.box);
    if (!next) return;
    e.preventDefault();
    next.focus();
  }

  function listen(el, handlers) {
    Object.keys(handlers).forEach(function (k) { el.addEventListener(k, handlers[k]); });
    return function () { Object.keys(handlers).forEach(function (k) { el.removeEventListener(k, handlers[k]); }); };
  }
  function watchBox(state) {
    state.off = listen(state.box, {
      pointerover: function () { clearTimeout(closeTimer); },
      pointerout: function (e) { boxOut(state, e); },
      focusout: function (e) { boxFocusOut(state, e); },
      keydown: function (e) { boxKey(state, e); }
    });
  }

  // ---------------------------------------------------------------- Öffnen und Schließen

  function cancelPending() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending = null;
  }
  function later() {
    clearTimeout(closeTimer);
    if (cur && !cur.pinned) closeTimer = setTimeout(close, GRACE);
  }

  function boxFor(trigger, opts, node) {
    if (node !== undefined) return node ? { box: createBox(trigger, node, opts), own: false } : null;
    var own = opts.box ? opts.box(trigger) : null;
    if (own) return { box: own, own: true };
    var made = contentOf(trigger, opts);
    return made ? { box: createBox(trigger, made, opts), own: false } : null;
  }

  function show(trigger, opts, pin, node) {
    clearTimeout(closeTimer);
    cancelPending();
    if (node === undefined && isOpenFor(trigger)) {
      cur.pinned = cur.pinned || !!pin;
      place();
      return cur.box;
    }
    close();
    var made = boxFor(trigger, opts, node);
    if (!made) return null;
    var state = { trigger: trigger, opts: opts, pinned: !!pin, own: made.own, box: made.box };
    state.box.hidden = false;
    // tabindex -1: Ein Klick ins Feld hält den Fokus im Feld statt ihn auf die Seite fallen zu lassen.
    if (!state.box.hasAttribute("tabindex")) state.box.setAttribute("tabindex", "-1");
    if (!made.own) linkAria(state);
    watchBox(state);
    cur = state;
    if (opts.onOpen) opts.onOpen(trigger, state.box);
    place();
    return state.box;
  }

  function release(c) {
    if (c.own) c.box.hidden = true;
    else if (c.box.parentNode) c.box.parentNode.removeChild(c.box);
    if (c.described) c.trigger.removeAttribute("aria-describedby");
    if (c.expanded) c.trigger.setAttribute("aria-expanded", "false");
  }

  function close() {
    clearTimeout(closeTimer);
    cancelPending();
    if (!cur) return;
    var c = cur;
    cur = null;
    c.off();
    release(c);
    if (c.opts.onClose) c.opts.onClose(c.trigger);
  }

  function schedule(trigger, opts) {
    cancelPending();
    if (!(opts.delay > 0)) { show(trigger, opts, false); return; }
    pending = { trigger: trigger, timer: setTimeout(function () { pending = null; show(trigger, opts, false); }, opts.delay) };
  }

  function toggle(trigger, opts) {
    if (isPinnedFor(trigger)) close();
    else show(trigger, opts, true);
  }

  // ---------------------------------------------------------------- Auslöser (delegiert)

  function triggerOf(d, node) {
    var t = node && node.closest ? node.closest(d.selector) : null;
    if (!t || !within(t, d.scope)) return null;
    return insideOpenBox(t) ? null : t;
  }
  // Ein Auslöser im offenen Feld (Listen der Dokumentseiten) öffnet kein zweites Feld.
  function insideOpenBox(t) {
    if (!cur || t === cur.trigger) return false;
    return within(t, cur.box);
  }

  function onOver(d, e) {
    if (isTouch(e)) return;
    var t = triggerOf(d, e.target);
    if (!t || within(e.relatedTarget, t)) return;
    if (isOpenFor(t)) clearTimeout(closeTimer);
    else schedule(t, d.opts);
  }
  function onOut(d, e) {
    if (isTouch(e)) return;
    var t = triggerOf(d, e.target), to = e.relatedTarget;
    if (!t || within(to, t)) return;
    if (pending && pending.trigger === t) cancelPending();
    if (isOpenFor(t) && !within(to, cur.box)) later();
  }
  function onFocusIn(d, e) {
    var t = triggerOf(d, e.target);
    if (!t) return;
    if (refocus === t) { refocus = null; return; }
    if (!isOpenFor(t)) show(t, d.opts, false);
  }
  function onFocusOut(d, e) {
    var t = triggerOf(d, e.target);
    if (!t || !isOpenFor(t)) return;
    if (inOpen(e.relatedTarget)) return;
    close();
  }
  // Link-Auslöser: Maus und Tastatur navigieren; Touch: erster Tipp öffnet (ohne Navigation), der zweite navigiert.
  function linkClick(d, t, e) {
    if (!touchLike(e) || isPinnedFor(t)) return;
    e.preventDefault();
    show(t, d.opts, true);
  }
  function onClick(d, e) {
    var t = triggerOf(d, e.target);
    if (!t) return;
    if (d.opts.link && isLink(t)) linkClick(d, t, e);
    else toggle(t, d.opts);
  }
  function tabInto(e) {
    var f = focusables(cur.box);
    if (!f.length) return;
    e.preventDefault();
    f[0].focus();
  }
  function onKey(d, e) {
    var t = triggerOf(d, e.target);
    if (t !== e.target) return;
    if (e.key === "Tab" && !e.shiftKey) {
      if (isOpenFor(t)) tabInto(e);
      return;
    }
    if (!isActivationKey(e) || activates(t)) return;
    e.preventDefault();
    toggle(t, d.opts);
  }

  function options(given) {
    var opts = {};
    Object.keys(given || {}).forEach(function (k) { opts[k] = given[k]; });
    if (opts.delay == null) opts.delay = 150;
    opts.cache = new WeakMap();
    return opts;
  }

  function delegate(root, selector, given) {
    root = root || doc;
    var d = { selector: selector, opts: options(given), scope: root === doc ? doc.documentElement : root };
    var off = listen(root, {
      pointerover: function (e) { onOver(d, e); },
      pointerout: function (e) { onOut(d, e); },
      focusin: function (e) { onFocusIn(d, e); },
      focusout: function (e) { onFocusOut(d, e); },
      click: function (e) { onClick(d, e); },
      keydown: function (e) { onKey(d, e); }
    });
    return {
      destroy: function () {
        off();
        if (cur && cur.opts === d.opts) close();
      }
    };
  }

  // ---------------------------------------------------------------- Dokumentweit: Tipp daneben, Esc, Scrollen

  function onDocDown(e) {
    lastPointer = e.pointerType || "";
    if (cur && !inOpen(e.target)) close();
  }
  function onDocKey(e) {
    if (!cur || !isEsc(e)) return;
    var back = within(doc.activeElement, cur.box) ? cur.trigger : null;
    close();
    e.stopPropagation();
    if (!back) return;
    refocus = back;
    back.focus();
    if (doc.activeElement !== back) refocus = null;
  }
  function onMove() {
    if (!cur) return;
    if (cur.trigger.isConnected) place();
    else close();
  }
  doc.addEventListener("pointerdown", onDocDown, true);
  doc.addEventListener("keydown", onDocKey, true);
  win.addEventListener("scroll", onMove, true);
  win.addEventListener("resize", onMove);

  win.TipBox = {
    delegate: delegate,
    open: function (trigger, node, opts) { var o = options(opts); return show(trigger, o, !!o.pin, node || null); },
    close: close,
    current: function () { return cur ? { trigger: cur.trigger, box: cur.box } : null; },
    place: place
  };
})(typeof window !== "undefined" ? window : null);
