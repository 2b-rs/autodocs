/*
 * question-case.js — Lückenfälle im Reiter „Fragen & Diskussionen“ (Konzept F, F-6, Feedback des Eigentümers 04.12.).
 *
 * Ein Fall (export_questions.py mit req_gap_catalog: Block case, Indexspalte cs) steht als Satz in der Seitensprache
 * da, aus den Vorlagen q_case_* und rng_* des Katalogs explorer_ui.json; die englische Normalform bleibt den
 * technischen Angaben. Kennungen, Releases, Bereiche und Dokumente stehen als LTR-Isolat (<bdi dir="ltr">), damit
 * sie unter ar und he lesbar bleiben. Alle Daten werden escaped; der Aufrufer übergibt t() und esc() des Explorers.
 * Außen: window.VEQuestionCase (rowHtml, leadHtml, rangeText, rangeHtml, reasonText, helpKey, techHtml);
 * in Node module.exports. Namen mit Vorsilbe qcase.
 */
"use strict";

/* global module */

var QCASE_PLACEHOLDER = /(\{[a-z_]+\})/;

function qcaseRangeText(t, from, to, n) {
  if (!from) return "";
  if (Number(n) === 1 || from === to) return t("rng_single", { r: from });
  return t("rng_range", { from: from, to: to, n: n });
}

function qcaseLtr(esc, text) {
  return '<bdi dir="ltr">' + esc(text) + "</bdi>";
}

// Bereich als LTR-Isolat ohne Zeilenumbruch (versions-explorer.css, Block „Konzept F“).
function qcaseRangeHtml(t, esc, from, to, n) {
  return '<bdi dir="ltr" class="ve-rng">' + esc(qcaseRangeText(t, from, to, n)) + "</bdi>";
}

// Vorlage escapen und Platzhalter {name} durch fertiges HTML ersetzen (fehlende bleiben als Text stehen).
function qcaseFill(template, vars, esc) {
  return String(template).split(QCASE_PLACEHOLDER).map(function (part) {
    var m = /^\{([a-z_]+)\}$/.exec(part);
    if (m && Object.prototype.hasOwnProperty.call(vars, m[1])) return vars[m[1]];
    return esc(part);
  }).join("");
}

function qcaseShortSubject(block) {
  var subject = String(block.subject || "");
  return block.subject_kind === "requirement" ? subject.split("/").pop() : subject;
}

// Listenzeile aus der Indexspalte cs = [Gegenstand, von, bis, n, Befund].
function qcaseRowHtml(cs, t, esc) {
  return qcaseFill(t("q_case_row"), {
    subject: qcaseLtr(esc, cs[0]),
    range: qcaseRangeHtml(t, esc, cs[1], cs[2], cs[3])
  }, esc);
}

function qcaseReasonText(t, reason) {
  return String(reason || "missing").split("+").map(function (r) { return t("q_case_reason_" + r); }).join(", ");
}

function qcaseSegmentHtml(seg, t, esc) {
  return qcaseFill(t("q_case_seg_" + seg.finding), {
    span: qcaseRangeHtml(t, esc, seg.from, seg.to, seg.n),
    doc: qcaseLtr(esc, seg.document || "–"),
    under: qcaseLtr(esc, (seg.under || []).join(", ")),
    reason: esc(qcaseReasonText(t, seg.reason))
  }, esc);
}

// Satz des Eintrags: Kopf (vorher, Bereich, nachher), je Abschnitt ein Satz, Schlussfrage nach Art.
function qcaseLeadHtml(info, t, esc) {
  var block = info.case || {};
  var gap = block.gap || {};
  var head = qcaseFill(t(block.subject_kind === "document" ? "q_case_head_doc" : "q_case_head_req"), {
    subject: qcaseLtr(esc, qcaseShortSubject(block)),
    range: qcaseRangeHtml(t, esc, gap.from, gap.to, gap.n),
    before: qcaseRangeHtml(t, esc, block.before, block.before, 1),
    after: qcaseRangeHtml(t, esc, block.after, block.after, 1)
  }, esc);
  var segs = (block.segments || []).map(function (seg) { return qcaseSegmentHtml(seg, t, esc); });
  return [head].concat(segs, [esc(t("q_case_tail_" + (info.kind === "unclear" ? "unclear" : "gap")))]).join(t("q_case_sep"));
}

function qcaseEscape(s) {
  return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
}

function qcaseUnescape(s) {
  return s.replace(/&(lt|gt|quot|amp);/g, function (all, name) { return { lt: "<", gt: ">", quot: '"', amp: "&" }[name]; });
}

// Satz als reiner Text (Karten der Sammelansicht, F-12).
function qcaseLeadText(info, t) {
  return qcaseUnescape(qcaseLeadHtml(info, t, qcaseEscape).replace(/<[^>]+>/g, ""));
}

function qcaseHelpKey(info) {
  if (info.case && info.kind === "unclear") return "q_kind_help_case_unclear";
  return "q_kind_help_" + info.kind;
}

// Technische Angaben eines Falls: englische Normalform und frühere Fragen-IDs (Aliase).
function qcaseTechHtml(info, t, esc) {
  if (!info.case) return "";
  var rows = [[t("q_case_tech_en"), info.text || ""], [t("q_case_tech_aliases"), (info.aliases || []).join(", ") || "–"]];
  return '<dl class="ve-meta ve-q-case-tech">' + rows.map(function (row) {
    return "<div><dt>" + esc(row[0]) + '</dt><dd dir="ltr" lang="en">' + esc(row[1]) + "</dd></div>";
  }).join("") + "</dl>";
}

// Detail einer Frage; ein Alias-Schlüssel {alias_of} führt zum Fall (alte Lauf- und Nachrecherche-IDs).
function qcaseAliasTarget(raw, id) {
  var target = raw ? raw.alias_of : null;
  return typeof target === "string" && target !== id ? target : null;
}

function qcaseDetail(load, root, id, signal) {
  return load(root, id, signal).then(function (raw) {
    var target = qcaseAliasTarget(raw, id);
    return target ? load(root, target, signal) : raw;
  });
}

// Nach einem Alias nennt die Adresse die Fall-ID; Filter und übrige Parameter bleiben (history.replaceState).
function qcaseFollowAlias(id, state, serialize) {
  return function (info) {
    var caseId = info ? info.id : null;
    if (!caseId || caseId === id) return info;
    state.q.id = caseId;
    try {
      window.history.replaceState(window.history.state, "", window.location.pathname + serialize(state) + window.location.hash);
    } catch (e) { /* ignore */ }
    return info;
  };
}

var VEQuestionCase = {
  detail: qcaseDetail,
  followAlias: qcaseFollowAlias,
  rowHtml: qcaseRowHtml,
  leadHtml: qcaseLeadHtml,
  leadText: qcaseLeadText,
  rangeText: qcaseRangeText,
  rangeHtml: qcaseRangeHtml,
  reasonText: qcaseReasonText,
  helpKey: qcaseHelpKey,
  techHtml: qcaseTechHtml,
  fill: qcaseFill
};
if (typeof globalThis !== "undefined") globalThis.VEQuestionCase = VEQuestionCase;
if (typeof module === "object" && module.exports) module.exports = VEQuestionCase;
