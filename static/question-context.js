/*
 * question-context.js — Kontext einer Frage für den KI-Dialog als Einträge (Konzept F, F-10; Feedback des Eigentümers
 * vom 04.12.2026: „die Bezüge in den Kontext für die KI-Diskussion einblenden und diesen Kontext als Badge im
 * KI-Dialog visualisieren; die Kontext-Badges sollten dann Tooltips mit den Details enthalten“).
 *
 * Einträge {id, kind, label, text, facts[]} (kind question, version, gap, foreign, document, suggestion, result,
 * history) aus dem Fall und dem Ergebnis des Releasevergleichs (question-compare.js, ohne zweiten Abruf). Die Leiste
 * (ContextBadges, context-badges.js) steht über dem Eingabefeld; abgewählte Einträge gehen nicht mit. Gesendet wird
 * über die gemeinsame Schicht (ai-access.js context.items, Budget 12.000 Zeichen für eine Frage, 24.000 für eine
 * Auswahl, Antwortsprache = Seitensprache); der lokale Weg bekommt den Block der eingeschlossenen Einträge.
 *
 * VEQuestionContext.create(info, compare, opts) -> Steuerung {items(), enabled(), block(), budget, lang, mount(doc,
 * id), update(compareResult)}; opts = {t, lang, budget, block (bisheriger Fragekontext)}.
 * VEQuestionContext.items(info, compare, t, block) ist rein (Node-Prüfung). Nur DOM und textContent. Namen mit Vorsilbe qctx.
 */
"use strict";

/* global module, ContextBadges */

var QCTX_ROLE_KIND = { before: "version", after: "version" };

function qctxShort(id) {
  return String(id || "").split("/").pop();
}

function qctxRange(seg) {
  return seg.n === 1 || seg.from === seg.to ? seg.from : seg.from + " – " + seg.to + " (" + seg.n + ")";
}

// Die Frage selbst: der bisherige Fragekontext (question-entry.js contextBlock) bzw. der Fragetext.
function qctxQuestion(info, t, block) {
  var facts = [t("qk_" + info.kind), t("qs_" + (info.status || "open"))];
  return { id: "q:" + info.id, kind: "question", label: t("ctxq_question", { id: info.id }), facts: facts,
           text: String(block || info.text || "") };
}

function qctxMetaFacts(meta, t) {
  if (!meta) return [];
  return [meta.document, meta.section, meta.page ? t("qc_page", { p: meta.page }) : ""].filter(Boolean);
}

function qctxVersion(info, col, t) {
  var subject = qctxShort((info.case || {}).subject);
  var label = subject + " · " + col.release;
  return { id: "v:" + subject + "@" + col.release, kind: "version", label: label,
           facts: [t("qc_" + col.role), col.release].concat(qctxMetaFacts(col.meta, t)),
           text: col.text ? subject + " (" + col.release + "): " + col.text : "", state: col.text ? undefined : "missing" };
}

function qctxSegFacts(seg, t) {
  var facts = [t("qc_f_" + seg.finding, { under: (seg.under || []).join(", ") })];
  if (seg.document) facts.push(seg.document);
  if (seg.page) facts.push(t("qc_page", { p: seg.page }));
  return facts;
}

function qctxSegReleases(seg) {
  return (seg.releases || []).map(function (r) { return r.r + (r.doc ? " " + r.doc : ""); }).join("; ");
}

function qctxSegText(seg) {
  var excerpt = seg.excerpt ? " — " + seg.excerpt : "";
  var releases = qctxSegReleases(seg);
  return qctxRange(seg) + ": " + seg.finding + excerpt + (releases ? " [" + releases + "]" : "");
}

function qctxForeign(seg, col) {
  return seg.finding === "found_other_id" && col.text ? (seg.under || [])[0] : "";
}

function qctxSegment(info, col, t) {
  var seg = col.segment, foreign = qctxForeign(seg, col);
  var item = { id: "s:" + seg.from + ":" + seg.finding, kind: seg.excerpt ? "document" : "gap",
               label: t("ctxq_gap") + " " + qctxRange(seg), facts: qctxSegFacts(seg, t), text: qctxSegText(seg) };
  if (foreign) {
    item.kind = "foreign";
    item.label = foreign + " · " + qctxRange(seg);
    item.text = foreign + " (" + seg.from + "): " + col.text;
  }
  return item;
}

function qctxSuggestionLine(s, i) {
  var note = s.note_en ? " — " + s.note_en : "";
  return (s.sid || "S" + (i + 1)) + " " + s.type + " " + JSON.stringify(s.params || {}) + note;
}

function qctxSuggestions(info, t) {
  var list = info.suggestions || (info.case || {}).suggestions || [];
  if (!list.length) return null;
  return { id: "sug", kind: "suggestion", label: t("ctxq_suggestions", { n: list.length }), facts: [],
           text: list.map(qctxSuggestionLine).join("\n") };
}

function qctxResult(info, t) {
  if (!info.outcome && !info.explanation) return null;
  return { id: "res", kind: "result", label: t("q_result_head"), facts: [info.outcome ? t("qo_" + info.outcome) : ""],
           text: [info.outcome || "", info.explanation || ""].filter(Boolean).join(": ") };
}

// Einträge in Anzeigefolge: Frage, Fassungen und Abschnitte des Vergleichs, Deutungen, Ergebnis.
function qctxItems(info, compare, t, block) {
  var out = [qctxQuestion(info, t, block)];
  ((compare && compare.columns) || []).forEach(function (col) {
    if (QCTX_ROLE_KIND[col.role]) out.push(qctxVersion(info, col, t));
    else if (col.segment) out.push(qctxSegment(info, col, t));
  });
  [qctxSuggestions(info, t), qctxResult(info, t)].forEach(function (item) { if (item) out.push(item); });
  return out;
}

function qctxBlock(items) {
  return items.map(function (item) { return item.label + "\n" + item.text; }).join("\n\n");
}

function qctxMount(ctl, doc, id) {
  var host = doc.createElement("div");
  host.className = "ve-q-chat-ctx ve-q-ctx";
  host.id = id;
  if (typeof ContextBadges === "undefined") return host;
  ctl.badges = ContextBadges.mount(host, { items: ctl.list, budget: ctl.budget, t: ctl.t,
    exactText: function () { return qctxBlock(ctl.enabled()); } });
  return host;
}

function qctxEnabled(ctl) {
  return ctl.badges ? ctl.badges.enabledItems() : ctl.list.filter(function (item) { return !item.state; });
}

function qctxUpdate(ctl, result) {
  ctl.list = qctxItems(ctl.info, result, ctl.t, ctl.questionBlock);
  if (ctl.badges) ctl.badges.update(ctl.list);
  return ctl;
}

function qctxCreate(info, compare, opts) {
  var ctl = { info: info, t: opts.t, lang: opts.lang || "de", budget: opts.budget || 12000, badges: null,
              questionBlock: opts.block };
  ctl.list = qctxItems(info, null, opts.t, opts.block);
  ctl.items = function () { return ctl.list.slice(); };
  ctl.enabled = function () { return qctxEnabled(ctl); };
  ctl.block = function () { return qctxBlock(qctxEnabled(ctl)); };
  ctl.mount = function (doc, id) { return qctxMount(ctl, doc, id); };
  ctl.update = function (result) { return qctxUpdate(ctl, result); };
  if (compare && typeof compare.then === "function") compare.then(ctl.update, function () { return null; });
  return ctl;
}

var VEQuestionContext = { create: qctxCreate, items: qctxItems, block: qctxBlock };
if (typeof globalThis !== "undefined") globalThis.VEQuestionContext = VEQuestionContext;
if (typeof module === "object" && module.exports) module.exports = VEQuestionContext;
