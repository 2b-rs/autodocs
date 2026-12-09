/*
 * context-badges.js — Abzeichenleiste „Die KI sieht“ für KI-Dialoge (F-9, Konzept F 04.12.).
 *
 * Jeder Kontext-Eintrag ({id?, kind, label, text, facts?, state?}) wird ein Abzeichen über dem Eingabefeld. Die Leiste
 * ist eine Werkzeugleiste (role=toolbar) mit wanderndem Tabindex: Pfeiltasten (unter dir=rtl gespiegelt), Pos1 und
 * Ende bewegen den Fokus; Enter, Leertaste oder Klick heften die Karte an bzw. lösen sie; Entf oder Rücktaste
 * schalten den Eintrag ab und wieder zu; Escape schließt die Karte. Hover und Fokus zeigen die Karte. Das Feld ist das
 * gemeinsame Schwebefeld static/tip-box.js (Konzept D, D-5) in der Gestalt der Wortlaut-Vorschau (Klasse req-preview,
 * Kopf · Angaben · Text · Herkunftszeile wie static/req-preview.js); Integration 1205 ersetzt damit ref-preview.js. Zustände: included, excluded, cut (gekürzt oder aus Platzgründen ausgelassen), loading, missing. Das letzte
 * Abzeichen „Genauer Text“ zeigt den genau gesendeten Text (opts.exactText()).
 *
 *   ContextBadges.mount(host, opts) -> {el, update(items), enabledItems(), excluded(), setState(id, state), destroy()}
 *     opts.items       Einträge in Anzeigefolge
 *     opts.budget      Zeichenbudget für den Plan (AiAccess.planContextItems), Vorgabe 12.000
 *     opts.plan        (items, budget) -> [{item, state, chars}] (Vorgabe AiAccess.planContextItems)
 *     opts.t           (key, vars) -> Text aus dem Katalog (Schlüssel ctx_*); fehlt er, englische Vorgaben
 *     opts.exactText   () -> genau gesendeter Text
 *     opts.onChange    (enabledItems) nach jedem Ab- oder Zuschalten
 *   ContextBadges.states(items, excludedIds, plan, budget)  reine Zustandsberechnung (Node-Prüfung)
 * Nur DOM und textContent. Namen mit Vorsilbe ctxBdg; nach außen window.ContextBadges, in Node module.exports.
 */
"use strict";

/* global module, TipBox, AiAccess */

var CTX_BDG_DEFAULTS = {
  ctx_bar: "The AI sees", ctx_exact: "Exact text", ctx_state_included: "included",
  ctx_state_excluded: "excluded", ctx_state_cut: "shortened", ctx_state_omitted: "left out for lack of space",
  ctx_state_loading: "loading", ctx_state_missing: "missing", ctx_sent: "{n} characters sent",
  ctx_keys: "Enter: details · Delete: exclude or include", ctx_close: "Close"
};
var CTX_BDG_MARK = { included: "", excluded: "⊘", cut: "✂", omitted: "✂", loading: "…", missing: "!" };

function ctxBdgText(t, key, vars) {
  var value = typeof t === "function" ? t(key, vars) : null;
  var text = value && value !== key ? String(value) : CTX_BDG_DEFAULTS[key] || key;
  return text.replace(/\{(\w+)\}/g, function (all, name) { return vars && name in vars ? String(vars[name]) : all; });
}

function ctxBdgId(item, index) {
  return item && item.id ? String(item.id) : String(index) + ":" + String(item && item.kind || "") + ":" +
    String(item && item.label || "");
}

function ctxBdgPlan(plan, items, budget) {
  if (typeof plan === "function") return plan(items, budget);
  var api = typeof AiAccess !== "undefined" ? AiAccess : null;
  return api && api.planContextItems ? api.planContextItems(items, budget) : [];
}

// Zustand je Eintrag: loading/missing aus dem Eintrag, excluded durch die Person, sonst aus dem Plan.
function ctxBdgStates(items, excluded, plan, budget) {
  var list = Array.isArray(items) ? items : [];
  var ids = list.map(ctxBdgId);
  var sent = list.filter(function (item, i) { return !excluded[ids[i]] && !item.state; });
  var byItem = new Map(ctxBdgPlan(plan, sent, budget).map(function (row) { return [row.item, row]; }));
  return list.map(function (item, i) {
    var row = byItem.get(item);
    var state = item.state || (excluded[ids[i]] ? "excluded" : row ? row.state : "missing");
    return { id: ids[i], item: item, state: state, chars: row ? row.chars : 0 };
  });
}

function ctxBdgEl(doc, tag, cls, text) {
  var node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = String(text);
  return node;
}

function ctxBdgCard(ctl, row) {
  var t = ctl.opts.t, item = row.item;
  var facts = (item.facts || []).concat([ctxBdgText(t, "ctx_state_" + row.state)]);
  return { title: item.label || item.kind || "", facts: facts, excerpt: item.text || "",
    source: ctxBdgText(t, "ctx_sent", { n: row.chars }) };
}

function ctxBdgExactCard(ctl) {
  var text = typeof ctl.opts.exactText === "function" ? String(ctl.opts.exactText() || "") : "";
  return { title: ctxBdgText(ctl.opts.t, "ctx_exact"), facts: [],
    excerpt: text, source: ctxBdgText(ctl.opts.t, "ctx_sent", { n: Array.from(text).length }) };
}

function ctxBdgData(ctl, button) {
  var key = button.getAttribute("data-ctx-id");
  if (key === "__exact__") return ctxBdgExactCard(ctl);
  var row = ctl.rows.filter(function (r) { return r.id === key; })[0];
  return row ? ctxBdgCard(ctl, row) : null;
}

// Karteninhalt in den Teilen der Wortlaut-Vorschau: Kopf (Titel, Angaben), Text, Herkunftszeile.
function ctxBdgHead(doc, data) {
  var head = ctxBdgEl(doc, "div", "req-preview-head");
  var title = head.appendChild(ctxBdgEl(doc, "code", "", data.title));
  title.setAttribute("dir", "auto");
  if (data.facts.length) head.appendChild(ctxBdgEl(doc, "span", "req-preview-where", data.facts.filter(Boolean).join(" · ")));
  return head;
}

function ctxBdgCardNode(ctl, button) {
  var doc = ctl.doc, data = ctxBdgData(ctl, button), box = ctxBdgEl(doc, "div", "req-preview-body");
  if (!data) return box;
  box.appendChild(ctxBdgHead(doc, data));
  box.appendChild(ctxBdgEl(doc, "p", "req-preview-text", data.excerpt)).setAttribute("dir", "auto");
  box.appendChild(ctxBdgEl(doc, "p", "req-preview-source", data.source));
  return box;
}

function ctxBdgButton(ctl, row) {
  var doc = ctl.doc, t = ctl.opts.t;
  var button = ctxBdgEl(doc, "button", "ctx-badge ctx-badge-" + row.state);
  button.type = "button";
  button.setAttribute("data-ctx-id", row.id);
  button.setAttribute("data-state", row.state);
  button.setAttribute("aria-pressed", String(row.state !== "excluded"));
  var mark = CTX_BDG_MARK[row.state] || "";
  if (mark) button.appendChild(ctxBdgEl(doc, "span", "ctx-badge-mark", mark)).setAttribute("aria-hidden", "true");
  button.appendChild(ctxBdgEl(doc, "bdi", "ctx-badge-label", row.item.label || row.item.kind || ""));
  button.setAttribute("aria-label", (row.item.label || row.item.kind || "") + " – " + ctxBdgText(t, "ctx_state_" + row.state));
  return button;
}

function ctxBdgExactButton(ctl) {
  var button = ctxBdgEl(ctl.doc, "button", "ctx-badge ctx-badge-exact");
  button.type = "button";
  button.setAttribute("data-ctx-id", "__exact__");
  button.appendChild(ctxBdgEl(ctl.doc, "bdi", "ctx-badge-label", ctxBdgText(ctl.opts.t, "ctx_exact")));
  return button;
}

function ctxBdgButtons(ctl) {
  return Array.prototype.slice.call(ctl.el.querySelectorAll("button.ctx-badge"));
}

function ctxBdgFocus(ctl, index) {
  var buttons = ctxBdgButtons(ctl);
  if (!buttons.length) return;
  ctl.focusIndex = Math.max(0, Math.min(index, buttons.length - 1));
  buttons.forEach(function (b, i) { b.tabIndex = i === ctl.focusIndex ? 0 : -1; });
  buttons[ctl.focusIndex].focus();
}

function ctxBdgRtl(el) {
  var host = el.closest ? el.closest("[dir]") : null;
  return host ? host.getAttribute("dir") === "rtl" : false;
}

function ctxBdgToggle(ctl, button) {
  var key = button.getAttribute("data-ctx-id");
  if (key === "__exact__") return;
  ctl.excluded[key] = !ctl.excluded[key];
  ctxBdgRender(ctl);
  ctxBdgFocus(ctl, ctl.focusIndex);
  if (typeof ctl.opts.onChange === "function") ctl.opts.onChange(ctxBdgEnabled(ctl));
}

var CTX_BDG_STEPS = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 };

// Zielindex einer Taste (Pfeile unter dir=rtl waagerecht gespiegelt) oder -1.
function ctxBdgTarget(ctl, key) {
  if (key === "Home") return 0;
  if (key === "End") return ctxBdgButtons(ctl).length - 1;
  var step = CTX_BDG_STEPS[key] || 0;
  var flip = ctxBdgRtl(ctl.el) && /^Arrow(Left|Right)$/.test(key);
  return step ? ctl.focusIndex + (flip ? -step : step) : -1;
}

function ctxBdgMove(ctl, key) {
  var target = ctxBdgTarget(ctl, key);
  if (target < 0 && !CTX_BDG_STEPS[key]) return false;
  ctxBdgFocus(ctl, target);
  return true;
}

function ctxBdgBadge(ev) {
  var target = ev.target;
  return target && target.closest ? target.closest("button.ctx-badge") : null;
}

function ctxBdgTips() {
  return typeof TipBox !== "undefined" && TipBox.delegate ? TipBox : null;
}

// Enter und Leertaste lösen den Klick des Knopfs aus; das Schwebefeld heftet die Karte dann an bzw. löst sie.
var CTX_BDG_ACTIONS = { Delete: ctxBdgToggle, Backspace: ctxBdgToggle };

function ctxBdgKey(ctl, ev) {
  var button = ctxBdgBadge(ev);
  if (!button) return;
  ctl.focusIndex = ctxBdgButtons(ctl).indexOf(button);
  var action = CTX_BDG_ACTIONS[ev.key];
  if (action) action(ctl, button);
  if (action || ctxBdgMove(ctl, ev.key)) ev.preventDefault();
}

function ctxBdgRender(ctl) {
  ctxBdgCloseTip(ctl);
  var rows = ctxBdgStates(ctl.items, ctl.excluded, ctl.opts.plan, ctl.opts.budget);
  ctl.rows = rows;
  ctl.el.textContent = "";
  rows.map(function (row) { return ctxBdgButton(ctl, row); }).concat([ctxBdgExactButton(ctl)]).forEach(function (b, i) {
    b.tabIndex = i === ctl.focusIndex ? 0 : -1;
    ctl.el.appendChild(b);
  });
}

function ctxBdgEnabled(ctl) {
  return (ctl.rows || []).filter(function (row) { return row.state !== "excluded" && !row.item.state; })
    .map(function (row) { return row.item; });
}

function ctxBdgController(ctl) {
  return {
    el: ctl.el,
    update: function (items) { ctl.items = items || []; ctxBdgRender(ctl); },
    enabledItems: function () { return ctxBdgEnabled(ctl); },
    excluded: function () { return Object.keys(ctl.excluded).filter(function (k) { return ctl.excluded[k]; }); },
    states: function () { return ctl.rows.map(function (row) { return { id: row.id, state: row.state, chars: row.chars }; }); },
    setState: function (id, state) { ctxBdgSetState(ctl, id, state); },
    destroy: function () { ctxBdgCloseTip(ctl); if (ctl.tips) ctl.tips.destroy(); ctl.el.remove(); }
  };
}

// Ein offenes Feld eines Abzeichens dieser Leiste schließen (vor dem Neuzeichnen: der Auslöser wird ersetzt).
function ctxBdgCloseTip(ctl) {
  var tips = ctxBdgTips(), cur = tips ? tips.current() : null;
  if (cur && ctl.el.contains(cur.trigger)) tips.close();
}

function ctxBdgSetState(ctl, id, state) {
  ctl.items = ctl.items.map(function (item, i) {
    if (ctxBdgId(item, i) !== id) return item;
    var copy = Object.assign({}, item);
    if (state) copy.state = state; else delete copy.state;
    return copy;
  });
  ctxBdgRender(ctl);
}

function ctxBdgMount(host, opts) {
  var o = opts || {};
  var doc = host.ownerDocument;
  var el = ctxBdgEl(doc, "div", "ctx-badges");
  el.setAttribute("role", "toolbar");
  el.setAttribute("aria-label", ctxBdgText(o.t, "ctx_bar"));
  el.setAttribute("aria-description", ctxBdgText(o.t, "ctx_keys"));
  host.appendChild(el);
  var ctl = { doc: doc, el: el, opts: o, items: o.items || [], excluded: {}, rows: [], focusIndex: 0, tips: null };
  el.addEventListener("keydown", function (ev) { ctxBdgKey(ctl, ev); });
  var tips = ctxBdgTips();
  if (tips) ctl.tips = tips.delegate(el, "button.ctx-badge", { content: function (b) { return ctxBdgCardNode(ctl, b); },
    fresh: true, className: "req-preview ctx-tip" });
  ctxBdgRender(ctl);
  return ctxBdgController(ctl);
}

var ContextBadges = { mount: ctxBdgMount, states: ctxBdgStates, text: ctxBdgText, DEFAULTS: CTX_BDG_DEFAULTS };
if (typeof globalThis !== "undefined") globalThis.ContextBadges = ContextBadges;
if (typeof module === "object" && module.exports) module.exports = ContextBadges;
