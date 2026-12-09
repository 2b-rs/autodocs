/*
 * question-select.js — Zeilenauswahl im Reiter „Fragen & Diskussionen“ (Konzept F, F-11, Feedback des Eigentümers
 * vom 04.12.2026: „mehrere selektierte Rückfragen gemeinsam bearbeiten / mit der KI diskutieren“).
 *
 * Klick öffnet weiter eine Frage. Die Auswahl ist ein eigener Zustand (SelectionModel, höchstens 25) mit einer
 * Leiste über der Liste: Strg/⌘-Klick schaltet um, Umschalt-Klick wählt einen Bereich, Leertaste schaltet die aktive
 * Zeile (auf einem Gruppenkopf die Gruppe), Umschalt+↑/↓ erweitert, Strg/⌘+A wählt alle gefilterten (Grenze mit
 * Hinweis), Escape hebt auf. Unter 900 px zeigt jede Zeile ein Kästchen. Die Liste wird aria-multiselectable:
 * aria-selected nennt die Auswahl, aria-current die geöffnete Zeile. Die virtuelle Liste des Explorers bleibt
 * unverändert: Ereignisse werden in der Einfangphase behandelt, Zeilen nach jedem Zeichnen ausgezeichnet.
 *
 * VEQuestionSelect.connect(api); api = {list, keyAt(k), filtered(), groupKeys(k), selected[], t, onChange(keys)}.
 * Nur DOM-Knoten und textContent. Namen mit Vorsilbe qsel.
 */
"use strict";

/* global module, SelectionModel */

var QSEL = { api: null, state: null, bar: null, observer: null, pendingShift: null, note: "" };

function qselModel() {
  return typeof SelectionModel !== "undefined" ? SelectionModel : require("./selection-model.js");
}

function qselEl(tag, cls, text) {
  var el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = String(text);
  return el;
}

function qselRowIndex(row) {
  return row ? Number(row.getAttribute("data-k")) : -1;
}

function qselRowOf(target) {
  return target && target.closest ? target.closest("[data-k]") : null;
}

function qselApply(result) {
  QSEL.state = result.state;
  QSEL.note = result.capped ? QSEL.api.t("qsel_capped", { n: qselModel().LIMIT }) : "";
  QSEL.api.onChange(QSEL.state.keys.slice());
  qselDecorate();
  qselRenderBar();
}

function qselVisibleOrder() {
  var order = [];
  QSEL.api.list.querySelectorAll("[data-k]").forEach(function (row) {
    var key = QSEL.api.keyAt(qselRowIndex(row));
    if (key) order.push(key);
  });
  return order;
}

function qselRangeOrder(key) {
  var all = QSEL.api.filtered();
  return all.indexOf(key) >= 0 && all.indexOf(QSEL.state.anchor) >= 0 ? all : qselVisibleOrder();
}

function qselOnBox(target) {
  return !!(target.closest && target.closest(".ve-qsel-box"));
}

function qselModified(e) {
  return e.ctrlKey || e.metaKey;
}

// Nur Strg/⌘-, Umschalt-Klick und das Kästchen wählen; ein einfacher Klick öffnet weiter die Frage.
function qselSelecting(e) {
  return qselModified(e) || e.shiftKey || qselOnBox(e.target);
}

function qselStop(e) {
  e.preventDefault();
  e.stopPropagation();
}

function qselOnClick(e) {
  var row = qselRowOf(e.target);
  if (!row || !qselSelecting(e)) return;
  var k = qselRowIndex(row), key = QSEL.api.keyAt(k);
  qselStop(e);
  if (!key) { qselApply(qselModel().group(QSEL.state, QSEL.api.groupKeys(k))); return; }
  if (e.shiftKey) qselApply(qselModel().range(qselAnchored(), qselRangeOrder(key), key));
  else qselApply(qselModel().toggle(QSEL.state, key));
}

// Ohne Anker beginnt ein Bereich an der aktiven (zuletzt geöffneten) Zeile.
function qselAnchored() {
  if (QSEL.state.anchor != null) return QSEL.state;
  var active = QSEL.api.keyAt(qselActiveIndex());
  return active ? { keys: QSEL.state.keys, anchor: active } : QSEL.state;
}

function qselActiveIndex() {
  var id = QSEL.api.list.getAttribute("aria-activedescendant") || "";
  var m = /-(\d+)$/.exec(id);
  return m ? Number(m[1]) : -1;
}

function qselSpace(e) {
  var k = qselActiveIndex();
  if (k < 0) return;
  qselStop(e);
  var key = QSEL.api.keyAt(k);
  if (key) qselApply(qselModel().toggle(QSEL.state, key));
  else qselApply(qselModel().group(QSEL.state, QSEL.api.groupKeys(k)));
}

// Umschalt+↑/↓: die Liste bewegt die aktive Zeile selbst; danach wird der Bereich bis dorthin gewählt.
function qselShiftArrow() {
  var start = QSEL.api.keyAt(qselActiveIndex());
  if (start && QSEL.state.keys.indexOf(start) < 0) qselApply(qselModel().toggle(QSEL.state, start));
  setTimeout(function () {
    var key = QSEL.api.keyAt(qselActiveIndex());
    if (key) qselApply(qselModel().range(QSEL.state, qselRangeOrder(key), key));
  }, 0);
}

function qselAll(e) {
  qselStop(e);
  qselApply(qselModel().all(QSEL.state, QSEL.api.filtered()));
}

function qselEscape(e) {
  if (!QSEL.state.keys.length) return;
  qselStop(e);
  qselApply({ state: qselModel().clear(), capped: false });
}

var QSEL_KEYS = { " ": qselSpace, Spacebar: qselSpace, Escape: qselEscape };
var QSEL_ARROWS = { ArrowDown: 1, ArrowUp: 1 };
var QSEL_LETTER_A = { a: 1, A: 1 };

// Tastenbelegung: Leertaste, Escape; Umschalt+↑/↓ erweitert; Strg/⌘+A wählt alle gefilterten.
function qselKeyHandler(e) {
  if (QSEL_KEYS[e.key]) return QSEL_KEYS[e.key];
  if (e.shiftKey && QSEL_ARROWS[e.key]) return qselShiftArrow;
  return qselModified(e) && QSEL_LETTER_A[e.key] ? qselAll : null;
}

function qselOnKey(e) {
  var handler = qselKeyHandler(e);
  if (handler) handler(e);
}

function qselBox(row, on) {
  var box = row.querySelector(".ve-qsel-box");
  if (!box) {
    box = qselEl("span", "ve-qsel-box");
    box.setAttribute("aria-hidden", "true");
    row.insertBefore(box, row.firstChild);
  }
  box.classList.toggle("is-on", on);
}

// Zeilen nach jedem Zeichnen der virtuellen Liste auszeichnen.
function qselDecorate() {
  var list = QSEL.api.list;
  list.setAttribute("aria-multiselectable", "true");
  list.querySelectorAll("[data-k]").forEach(function (row) {
    var key = QSEL.api.keyAt(qselRowIndex(row));
    var on = !!key && QSEL.state.keys.indexOf(key) >= 0;
    if (row.classList.contains("is-open")) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
    row.setAttribute("aria-selected", on ? "true" : "false");
    row.classList.toggle("is-selected", on);
    if (key) qselBox(row, on);
  });
}

function qselButton(label, cls, onClick) {
  var b = qselEl("button", "ve-linkbtn " + cls, label);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

function qselRenderBar() {
  var t = QSEL.api.t, bar = QSEL.bar, n = QSEL.state.keys.length;
  bar.textContent = "";
  bar.appendChild(qselEl("span", "ve-qsel-count", n ? t("qsel_count", { n: n }) : t("qsel_hint")));
  bar.appendChild(qselButton(t("qsel_all"), "ve-qsel-all", function () { qselApply(qselModel().all(QSEL.state, QSEL.api.filtered())); }));
  if (n) bar.appendChild(qselButton(t("qsel_clear"), "ve-qsel-clear", function () { qselApply({ state: qselModel().clear(), capped: false }); }));
  if (n >= 2) bar.appendChild(qselButton(t("qsel_edit", { n: n }), "ve-qsel-edit", function () { QSEL.api.onChange(QSEL.state.keys.slice(), true); }));
  if (QSEL.note) bar.appendChild(qselEl("span", "ve-qsel-note", QSEL.note));
  bar.classList.toggle("has-selection", n > 0);
}

function qselConnect(api) {
  if (QSEL.api && QSEL.api.list === api.list) return QSEL;
  QSEL.api = api;
  QSEL.state = qselModel().fromList(api.selected || []).state;
  QSEL.bar = qselEl("div", "ve-qsel-bar");
  QSEL.bar.setAttribute("role", "region");
  QSEL.bar.setAttribute("aria-live", "polite");
  QSEL.bar.setAttribute("aria-label", api.t("qsel_region"));
  api.list.parentNode.insertBefore(QSEL.bar, api.list);
  api.list.addEventListener("click", qselOnClick, true);
  api.list.addEventListener("keydown", qselOnKey, true);
  QSEL.observer = new MutationObserver(function () { if (!QSEL.busy) { QSEL.busy = true; qselDecorate(); QSEL.busy = false; } });
  QSEL.observer.observe(api.list, { childList: true, subtree: true });
  qselDecorate();
  qselRenderBar();
  return QSEL;
}

function qselKeys() {
  return QSEL.state ? QSEL.state.keys.slice() : [];
}

var VEQuestionSelect = { connect: qselConnect, keys: qselKeys, decorate: qselDecorate };
if (typeof globalThis !== "undefined") globalThis.VEQuestionSelect = VEQuestionSelect;
if (typeof module === "object" && module.exports) module.exports = VEQuestionSelect;
