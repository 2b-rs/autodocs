/*
 * selection-model.js — Auswahlmodell für Listen mit Mehrfachauswahl (Konzept F, F-11; gemeinsam mit der Lesesicht, G).
 *
 * Rein, ohne DOM, unter Node geprüft (selection_model_check.mjs). Zustand {keys: [...], anchor: key|null}; jede
 * Operation liefert einen neuen Zustand und ob die Grenze gegriffen hat:
 *   toggle(state, key, limit)            Schlüssel ein/aus, Anker wird der Schlüssel
 *   range(state, order, key, limit)      Bereich vom Anker bis key in der sichtbaren Reihenfolge order (ohne Anker:
 *                                        nur key); vorhandene Auswahl außerhalb bleibt
 *   all(state, keys, limit)              alle gegebenen Schlüssel (z. B. alle gefilterten), höchstens limit
 *   group(state, keys, limit)            eine Gruppe hinzufügen; ist sie schon ganz gewählt, wird sie abgewählt
 *   clear()                              leerer Zustand
 *   fromList(keys, limit)                Zustand aus einer Liste (URL-Parameter), Dubletten entfernt
 * Ergebnis jeder Operation: {state, capped}. Die Reihenfolge der Auswahl ist die Reihenfolge des Hinzufügens.
 * Außen: window.SelectionModel bzw. module.exports. Namen mit Vorsilbe selm.
 */
"use strict";

/* global module */

var SELM_LIMIT = 25;

function selmState(keys, anchor) {
  return { keys: keys, anchor: anchor === undefined ? null : anchor };
}

function selmEmpty() {
  return selmState([], null);
}

function selmLimit(limit) {
  return limit > 0 ? limit : SELM_LIMIT;
}

function selmAdd(keys, add, limit) {
  var out = keys.slice();
  var capped = false;
  add.forEach(function (key) {
    if (out.indexOf(key) >= 0) return;
    if (out.length >= limit) { capped = true; return; }
    out.push(key);
  });
  return { keys: out, capped: capped };
}

function selmToggle(state, key, limit) {
  var keys = state.keys.slice();
  var at = keys.indexOf(key);
  if (at >= 0) {
    keys.splice(at, 1);
    return { state: selmState(keys, key), capped: false };
  }
  var added = selmAdd(keys, [key], selmLimit(limit));
  return { state: selmState(added.keys, key), capped: added.capped };
}

function selmRange(state, order, key, limit) {
  var to = order.indexOf(key);
  var from = state.anchor == null ? -1 : order.indexOf(state.anchor);
  if (to < 0) return { state: state, capped: false };
  if (from < 0) from = to;
  var lo = Math.min(from, to), hi = Math.max(from, to);
  var added = selmAdd(state.keys, order.slice(lo, hi + 1), selmLimit(limit));
  return { state: selmState(added.keys, state.anchor == null ? key : state.anchor), capped: added.capped };
}

function selmAll(state, keys, limit) {
  var added = selmAdd(state.keys, keys, selmLimit(limit));
  return { state: selmState(added.keys, state.anchor), capped: added.capped };
}

function selmGroup(state, keys, limit) {
  var all = keys.length > 0 && keys.every(function (key) { return state.keys.indexOf(key) >= 0; });
  if (all) {
    return { state: selmState(state.keys.filter(function (key) { return keys.indexOf(key) < 0; }), state.anchor), capped: false };
  }
  return selmAll(state, keys, limit);
}

function selmFromList(keys, limit) {
  var added = selmAdd([], (keys || []).filter(Boolean), selmLimit(limit));
  return { state: selmState(added.keys, added.keys.length ? added.keys[added.keys.length - 1] : null), capped: added.capped };
}

var SelectionModel = {
  LIMIT: SELM_LIMIT,
  empty: selmEmpty,
  toggle: selmToggle,
  range: selmRange,
  all: selmAll,
  group: selmGroup,
  clear: selmEmpty,
  fromList: selmFromList
};
if (typeof globalThis !== "undefined") globalThis.SelectionModel = SelectionModel;
if (typeof module === "object" && module.exports) module.exports = SelectionModel;
