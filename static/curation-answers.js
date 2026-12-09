/*
 * curation-answers.js — Hilfen der Kurationsseite (static/curation-queue.js): Text, Maskierung, Knöpfe und Hinweise,
 * die Liste »Meine Antworten« und die Rücknahme einer Antwort (T-KUR-26).
 *
 * Reine Funktionen ohne Seitenzustand; was sie ändern, ist der übergebene Zustand. curation.html lädt die Datei vor
 * curation-queue.js, Node-Tests über require(). Namen mit Vorsilbe cq/CQ_, nach außen window.CurationAnswers.
 * Daten erreichen das HTML nur über cqEsc; Verweise nur mit encodeURIComponent.
 */
"use strict";

/* global module */

var CQ_RULE_MAX = 2000;

function cqT(key, vars) {
  var i18n = globalThis.ContributionsI18n;
  return i18n && typeof i18n.t === "function" ? i18n.t(key, vars) : key;
}

function cqEsc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function cqAttr(name, value) { return value == null ? "" : " " + name + '="' + cqEsc(value) + '"'; }

// Knopf aus {action, label, primary, disabled, index, qid, answerId}.
function cqButtonHtml(spec) {
  return '<button type="button" class="cq-btn' + (spec.primary ? " cq-btn-primary" : "") + '"' + cqAttr("data-cq-action", spec.action) +
    cqAttr("data-cq-index", spec.index) + cqAttr("data-cq-qid", spec.qid) + cqAttr("data-cq-answer-id", spec.answerId) +
    (spec.disabled ? " disabled" : "") + ">" + cqEsc(spec.label) + "</button>";
}

function cqHintHtml(hint) {
  if (!hint) return "";
  return '<div class="cq-hint" role="status"><p>' + cqEsc(cqT(hint.key, hint.vars)) + "</p>" +
    (hint.action ? cqButtonHtml({ action: hint.action, label: cqT(hint.label), primary: true }) : "") + "</div>";
}

// Der Hinweis eines Bereichs der Seite, sonst nichts.
function cqNoticeHtml(view, area) {
  return cqHintHtml(view.notice && view.notice.area === area ? view.notice : null);
}

function cqEmptyDraft() {
  return { answer: "", rule: "", scope: "", condition: "", note: "", pairs: [], generalise: false, release: "", clauses: [] };
}

function cqOwn(table, key) { return Object.prototype.hasOwnProperty.call(table, key); }

function cqCodeOf(res) {
  var error = (res.json || {}).error || {};
  return error.code || "";
}

var CQ_SIGNIN = { key: "cq.hint.signin", action: "signin", label: "review.signInAction" };
var CQ_ROLE = { key: "cq.hint.role", action: "role", label: "review.requestRole" };
var CQ_CLOSED = { key: "cq.discussion.closed", action: "reload", label: "mine.refresh" };
var CQ_DISCUSSION_HINTS = {
  role_required: CQ_ROLE, curation_blind_discussion_off: CQ_CLOSED, curation_assessment_required: CQ_CLOSED,
  curation_discussion_too_long: { key: "cq.discussion.tooLong", action: "restart", label: "cq.discussion.restart" }
};
var CQ_LOAD_HINTS = {
  401: CQ_SIGNIN, 403: CQ_ROLE, 404: { key: "cq.hint.notFound" },
  503: { key: "cq.hint.notConnected", action: "reload", label: "mine.refresh" }
};

// Worker refusal of the discussion → what the page offers.
function cqDiscussionHint(status, code) {
  if (status === 401) return CQ_SIGNIN;
  if (cqOwn(CQ_DISCUSSION_HINTS, code)) return CQ_DISCUSSION_HINTS[code];
  if (status === 403) return { key: "cq.discussion.noQuota", action: "quota", label: "cq.discussion.openQuota" };
  return { key: "cq.hint.failed", action: "send", label: "cq.discussion.retry" };
}

function cqLoadHint(res) {
  return cqOwn(CQ_LOAD_HINTS, res.status) ? CQ_LOAD_HINTS[res.status] : { key: "cq.hint.failed", action: "reload", label: "mine.refresh" };
}

// ---------------------------------------------------------------- Meine Antworten und Rücknahme (T-KUR-26)

function cqRevokePayload(qid, revokes, reason) {
  return { qid: qid, revokes: revokes, confirmed: true, rule: String(reason || "").trim() };
}

// Bestätigungsschritt: was geschieht, freiwillige Begründung, Bestätigen und Abbrechen.
function cqRevokeStep(view) {
  var feedback = view.notice && view.notice.area === "revoke" ? view.notice : null;
  var terminal = feedback ? feedback.terminal : false;
  return '<div class="cq-section" role="group" aria-labelledby="cq-revoke-lead"><p id="cq-revoke-lead">' +
    cqEsc(cqT("cq.revoke.lead")) + '</p><label class="cq-field"><span>' +
    cqEsc(cqT("cq.revoke.reason")) + '</span><textarea rows="2" maxlength="' + CQ_RULE_MAX + '" data-cq-field="revoke.reason"' +
    (view.busy ? " disabled" : "") + ">" + cqEsc(view.revoke && view.revoke.reason) + "</textarea></label>" +
    cqHintHtml(feedback) + '<div class="cq-actions">' +
    cqButtonHtml({ action: "revoke-confirm", label: cqT("cq.revoke.confirm"), primary: true, disabled: view.busy || terminal }) +
    cqButtonHtml({ action: "revoke-cancel", label: cqT("cq.revoke.cancel"), disabled: view.busy }) + "</div></div>";
}

function cqRevokeHtml(qid, answerId, view) {
  if (view.revoking === qid && view.revokingAnswer === answerId) return cqRevokeStep(view);
  return cqButtonHtml({ action: "revoke-start", label: cqT("cq.revoke.start"), disabled: view.busy, qid: qid, answerId: answerId });
}

// Der Knopf auf der entschiedenen Karte, nur wenn der Worker die Rücknahme erlaubt.
function cqCardRevokeHtml(detail, view) {
  return detail.state.revocable === true ? cqRevokeHtml(detail.question.id, detail.state.decision.id, view) : "";
}

function cqAnswerLabel(answer) {
  var key = "cq.answer." + answer, text = cqT(key);
  return text === key ? answer : text;
}

// Fragetext mit eigener Schreibrichtung (englischer Text in einer RTL-Seite), sonst die Kennung.
function cqAnswerQuestion(entry) {
  if (!entry.text) return '<span dir="ltr">' + cqEsc(entry.qid) + "</span>";
  return '<a class="cq-item-link no-router" dir="auto" href="curation.html?qid=' + encodeURIComponent(entry.qid) + '">' +
    cqEsc(entry.text) + "</a>";
}

// Datum und Uhrzeit in der Sprache der Seite; das Attribut datetime behält den gespeicherten Zeitpunkt.
function cqDateText(at) {
  var date = new Date(at);
  if (isNaN(date.getTime())) return String(at || "");
  var i18n = globalThis.ContributionsI18n;
  var lang = i18n && typeof i18n.lang === "function" ? i18n.lang() : undefined;
  return date.toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" });
}

function cqNoticeSelector(answerId) { return '[data-cq-answer-notice="' + answerId + '"]'; }

// Meldung nach einer Rücknahme aus der Liste, an der Zeile der Antwort; fokussierbar, damit der Platz bleibt.
function cqAnswerNotice(entry, view) {
  var notice = view.notice && view.notice.area === "answers" ? view.notice : null;
  if (!notice || notice.answerId !== entry.id) return "";
  return '<div tabindex="-1" data-cq-answer-notice="' + cqEsc(entry.id) + '">' + cqHintHtml(notice) + "</div>";
}

function cqAnswerItem(entry, view) {
  var cases = (entry.cases || []).map(function (pair) { return '<li dir="ltr">' + cqEsc(pair.join(" · ")) + "</li>"; }).join("");
  var revocable = entry.state === "active" && entry.revocable === true;
  return '<li class="cq-item">' + cqAnswerQuestion(entry) + '<div class="cq-meta"><span>' + cqEsc(cqAnswerLabel(entry.answer)) +
    '</span><time datetime="' + cqEsc(entry.at) + '">' + cqEsc(cqDateText(entry.at)) + '</time><span class="cq-chip">' +
    cqEsc(cqT("cq.answers." + entry.state)) + "</span></div><details><summary>" +
    cqEsc(cqT("cq.answers.cases", { n: entry.case_count })) + "</summary><ul>" + cases + "</ul></details>" +
    (revocable ? cqRevokeHtml(entry.qid, entry.id, view) : "") + cqAnswerNotice(entry, view) + "</li>";
}

function cqAnswersHtml(answers, view) {
  var head = '<section class="cq-section" data-cq-answers><h2>' + cqEsc(cqT("cq.answers.title")) + "</h2>";
  if (view.answersFailed) return head + cqHintHtml({ key: "cq.answers.failed" }) + "</section>";
  var items = (answers || []).map(function (entry) { return cqAnswerItem(entry, view); }).join("");
  var body = items ? '<ol class="cq-list">' + items + "</ol>" : '<p class="cq-note">' + cqEsc(cqT("cq.answers.empty")) + "</p>";
  return head + body + "</section>";
}

// Warteschlange und eigene Antworten zusammen laden; ein Fehler der Antworten zeigt sich nur in deren Abschnitt.
// Eine geladene Warteschlange steht danach im Zustand; die Antwort der Warteschlange geht an den Aufrufer.
async function cqLoadQueue(call, state) {
  var both = await Promise.all([call("GET", "/curation/queue"), call("GET", "/curation/answers")]);
  var listed = both[1].status === 200 && both[1].json ? both[1].json.answers : null;
  state.answersFailed = !Array.isArray(listed);
  state.answers = state.answersFailed ? [] : listed;
  if (both[0].status === 200 && both[0].json) cqTakeQueue(state, both[0].json);
  return both[0];
}

function cqTakeQueue(state, queue) {
  state.rows = queue.questions || [];
  state.skipped = queue.skipped || 0;
}

// Bestätigungsschritt schließen; liefert die Kennung der Antwort, die er zeigte.
function cqRevokeReset(state) {
  var shown = state.revokingAnswer;
  state.revoking = ""; state.revokingAnswer = ""; state.revoke.reason = "";
  return shown;
}

function cqRevokeStart(state, el) {
  state.revoking = el.getAttribute("data-cq-qid") || "";
  state.revokingAnswer = el.getAttribute("data-cq-answer-id") || "";
  state.revoke.reason = ""; state.notice = null;
}

var CQ_REVOKE_REFUSALS = {
  "403 curation_not_own_answer": { key: "cq.revoke.notOwn", terminal: true },
  "409 curation_not_decided": { key: "cq.revoke.notDecided", terminal: true },
  "409 curation_answer_changed": { key: "cq.revoke.changed", terminal: true },
  "400 curation_invalid": { key: "cq.revoke.invalid" }
};

// Abgemeldet oder ohne Rolle: der Hinweis der Seite mit Anmeldung oder Rollenantrag statt »erneut versuchen«.
function cqRevokeAccessHint(res) {
  var signedOut = res.status === 401 || (res.status === 403 && cqCodeOf(res) === "role_required");
  return signedOut ? cqLoadHint(res) : null;
}

function cqStartSelector(answerId) { return '[data-cq-action="revoke-start"][data-cq-answer-id="' + answerId + '"]'; }

// Fokus nach dem Neuzeichnen: in den Bestätigungsschritt oder zurück auf den Knopf.
function cqFocus(app, selector) {
  try {
    var el = app && app.querySelector ? app.querySelector(selector) : null;
    if (el && typeof el.focus === "function") el.focus();
  } catch (e) { /* ungültiger Selektor: kein Fokuswechsel */ }
}

// Hinweis im Bestätigungsschritt nach einer abgewiesenen Rücknahme.
function cqRevokeRefusal(res) {
  var known = res.status + " " + cqCodeOf(res);
  return cqOwn(CQ_REVOKE_REFUSALS, known) ? CQ_REVOKE_REFUSALS[known] : { key: "cq.revoke.failed" };
}

// Ist eine Rücknahme im Bestätigungsschritt (Frage und angezeigte Antwort)?
function cqRevoking(state) { return Boolean(state.revoking && state.revokingAnswer); }

var CurationAnswers = {
  t: cqT,
  esc: cqEsc,
  buttonHtml: cqButtonHtml,
  hintHtml: cqHintHtml,
  noticeHtml: cqNoticeHtml,
  emptyDraft: cqEmptyDraft,
  codeOf: cqCodeOf,
  discussionHint: cqDiscussionHint,
  loadHint: cqLoadHint,
  revokePayload: cqRevokePayload,
  revokeHtml: cqRevokeHtml,
  cardRevokeHtml: cqCardRevokeHtml,
  answersHtml: cqAnswersHtml,
  loadQueue: cqLoadQueue,
  revokeReset: cqRevokeReset,
  revokeStart: cqRevokeStart,
  revoking: cqRevoking,
  revokeRefusal: cqRevokeRefusal,
  revokeAccessHint: cqRevokeAccessHint,
  startSelector: cqStartSelector,
  noticeSelector: cqNoticeSelector,
  focus: cqFocus
};
if (typeof globalThis !== "undefined") globalThis.CurationAnswers = CurationAnswers;
if (typeof module === "object" && module.exports) module.exports = CurationAnswers;
