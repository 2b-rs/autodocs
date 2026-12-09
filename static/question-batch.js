/*
 * question-batch.js — Sammelansicht mehrerer ausgewählter Fragen (Konzept F, F-12; Feedback des Eigentümers vom
 * 04.12.2026: „mehrere selektierte Rückfragen gemeinsam bearbeiten / mit der KI diskutieren“).
 *
 * Ab zwei ausgewählten Fragen ersetzt die Sammelansicht die Einzelansicht rechts: Karten der Auswahl (Satz, Art,
 * Status, erster Vorschlag; Klick öffnet die Einzelansicht, die Auswahl bleibt), der Releasevergleich je Anforderung
 * ohne Dubletten (question-compare.js) und genau ein KI-Dialog mit nach Frage gruppierten Abzeichen (Budget 24.000
 * Zeichen; Verlauf unter ve-q-thread:sel-<Hash der sortierten IDs>). Nur DOM-Knoten und textContent.
 *
 * VEQuestionBatch.render(host, ids, deps) -> Promise; deps = {t, lang, loadDetail(id) -> Promise<info>, open(id),
 * compareDeps, mountChat (question-entry.js), entryInput(info) -> Fragefelder, role, submit(seed, note), subject(info)}.
 * Sammelentscheidung (F-18, Kurator/Admin): ein Typ, eine Begründung, je Frage der eigene Vorschlag dieses Typs,
 * subject.question_ids und body.decision.interpretation {type, by_question}. Bezug (seen), Element und Release sind die
 * der ersten Frage mit passendem Vorschlag (subject.question_id; ausgenommene Fragen davor zählen nicht) wie bei der
 * Einzelentscheidung (VEQuestionDecision.seen: SHA-256 des Fragetexts).
 * selectionKey, types, matches, seed (ohne Bezug) rein; decisionSeed -> Promise<Beitrag mit Bezug> (so sendet das
 * Formular). Namen mit Vorsilbe qbat.
 */
"use strict";

/* global module, VEQuestionCase, VEQuestionCompare, VEQuestionContext, VEQuestionDecision, ContextBadges */

var QBAT_BUDGET = 24000;

function qbatEl(tag, cls, text) {
  var el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = String(text);
  return el;
}

// FNV-1a über die sortierten IDs: stabiler Schlüssel des gemeinsamen Dialogs.
function qbatSelectionKey(ids) {
  var text = ids.slice().sort().join(","), h = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return "sel-" + ("0000000" + h.toString(16)).slice(-8);
}

function qbatCaseApi() {
  return typeof VEQuestionCase !== "undefined" && VEQuestionCase.leadText ? VEQuestionCase : null;
}

function qbatSentence(info, t) {
  var api = info.case ? qbatCaseApi() : null;
  return api ? api.leadText(info, t) : String(info.text || info.id || "");
}

function qbatFirstSuggestion(info, t) {
  var s = (info.suggestions || (info.case || {}).suggestions || [])[0];
  return s ? t("qbat_first", { type: t("qi_type_" + s.type) }) : "";
}

function qbatCard(info, deps) {
  var t = deps.t, card = qbatEl("li", "ve-qb-card");
  card.setAttribute("data-qid", info.id);
  var head = qbatEl("div", "ve-qb-card-head");
  head.appendChild(qbatEl("span", "ve-mini ve-qk ve-qk-" + info.kind, t("qk_" + info.kind)));
  head.appendChild(qbatEl("span", "ve-mini ve-qst ve-qst-" + info.status, t("qs_" + info.status)));
  card.appendChild(head);
  var open = qbatEl("button", "ve-qb-open", qbatSentence(info, t));
  open.type = "button";
  open.setAttribute("dir", "auto");
  open.addEventListener("click", function () { deps.open(info.id); });
  card.appendChild(open);
  var first = qbatFirstSuggestion(info, t);
  if (first) card.appendChild(qbatEl("p", "ve-qb-sugg", first));
  return card;
}

function qbatSubject(info) {
  return info.case ? String(info.case.subject || "").split("/").pop() : "";
}

// Vergleich je Anforderung ohne Dubletten: ein Abschnitt je Gegenstand, darin die Fälle in Folge.
function qbatCompares(infos, deps, host) {
  var bySubject = {}, order = [];
  infos.forEach(function (info) {
    var key = qbatSubject(info);
    if (!key) return;
    if (!bySubject[key]) { bySubject[key] = []; order.push(key); }
    bySubject[key].push(info);
  });
  return order.map(function (key) {
    var sect = qbatEl("section", "ve-qb-subject");
    sect.appendChild(qbatEl("h4", "", key)).setAttribute("dir", "ltr");
    host.appendChild(sect);
    return Promise.all(bySubject[key].map(function (info) {
      var box = qbatEl("div", "ve-qc-host");
      sect.appendChild(box);
      return VEQuestionCompare.mount(box, info, deps.compareDeps).then(function (res) { return { info: info, compare: res }; });
    }));
  });
}

// Einträge aller Fragen, nach Frage gruppiert (Beschriftung trägt die Fragen-ID).
function qbatItems(results, deps) {
  var out = [];
  results.forEach(function (row) {
    VEQuestionContext.items(row.info, row.compare, deps.t, row.info.text || "").forEach(function (item) {
      out.push(Object.assign({}, item, { id: row.info.id + "|" + item.id, label: row.info.id + " · " + item.label,
                                         group: row.info.id }));
    });
  });
  return out;
}

function qbatContext(deps, key) {
  var ctl = { list: [], badges: null, budget: QBAT_BUDGET, lang: deps.lang, key: key };
  ctl.enabled = function () { return ctl.badges ? ctl.badges.enabledItems() : ctl.list.slice(); };
  ctl.block = function () { return VEQuestionContext.block(ctl.enabled()); };
  ctl.mount = function (doc, id) {
    var host = doc.createElement("div");
    host.className = "ve-q-chat-ctx ve-q-ctx";
    host.id = id;
    ctl.badges = ContextBadges.mount(host, { items: ctl.list, budget: ctl.budget, t: deps.t, exactText: ctl.block });
    return host;
  };
  ctl.update = function (items) { ctl.list = items; if (ctl.badges) ctl.badges.update(items); };
  return ctl;
}

function qbatQuestion(infos, deps, key) {
  var first = deps.entryInput(infos[0]);
  return Object.assign({}, first, { id: key, text: infos.map(function (i) { return i.id + ": " + (i.text || ""); }).join("\n") });
}

function qbatChat(host, infos, deps, ready) {
  var key = qbatSelectionKey(infos.map(function (i) { return i.id; }));
  var ctl = qbatContext(deps, key);
  var question = qbatQuestion(infos, deps, key);
  deps.mountChat(host, { qid: key, t: deps.t, block: question.text, question: question, recordId: question.recordId,
                         context: ctl });
  ready.then(function (results) { ctl.update(qbatItems(results, deps)); });
  return ctl;
}

// Fragen ohne Fall (kein Vergleich) gehen mit ihrer Frage in den gemeinsamen Kontext; Reihenfolge der Auswahl.
function qbatWithAll(infos, rows) {
  var byId = {};
  rows.forEach(function (row) { byId[row.info.id] = row; });
  return infos.map(function (info) { return byId[info.id] || { info: info, compare: null }; });
}

// F-18 Sammelentscheidung (nur Kurator und Admin): ein Typ und eine Begründung; je Frage gilt deren eigener Vorschlag
// dieses Typs, Fragen ohne passenden Vorschlag werden genannt und ausgenommen. Ein Beitrag mit subject.question_ids.
function qbatSuggestions(info) {
  return info.suggestions || (info.case || {}).suggestions || [];
}

function qbatTypes(infos) {
  var counts = {}, order = [];
  infos.forEach(function (info) {
    var seen = {};
    qbatSuggestions(info).forEach(function (s) {
      if (s.type === "other" || seen[s.type]) return;
      seen[s.type] = true;
      if (!counts[s.type]) { counts[s.type] = 0; order.push(s.type); }
      counts[s.type] += 1;
    });
  });
  return order.map(function (type) { return { type: type, count: counts[type] }; });
}

function qbatMatches(infos, type) {
  var by = {}, ids = [], excluded = [];
  infos.forEach(function (info) {
    var hit = qbatSuggestions(info).filter(function (s) { return s.type === type; })[0];
    if (!hit) { excluded.push(info.id); return; }
    by[info.id] = { sid: hit.sid, params: hit.params || {} };
    ids.push(info.id);
  });
  return { by: by, ids: ids, excluded: excluded };
}

// Erste Frage mit passendem Vorschlag (m.ids[0]); ausgenommene Fragen davor tragen weder Bezug noch Element und Release.
function qbatFirst(infos, m) {
  return infos.filter(function (info) { return info.id === m.ids[0]; })[0];
}

function qbatSeed(infos, deps, type, reason, m) {
  var first = qbatFirst(infos, m) || infos[0];
  var subject = Object.assign({}, deps.subject(first), { question_ids: m.ids, question_id: m.ids[0] });
  return { kind: "kuratierung", action: "answer_question", subject: subject,
           body: { outcome: "answered", text: reason, decision: { interpretation: { type: type, by_question: m.by } } } };
}

// Bezug der ersten Frage mit passendem Vorschlag (subject.question_id); ohne question-decision.js leer.
function qbatSeen(infos, m) {
  var api = typeof VEQuestionDecision !== "undefined" && VEQuestionDecision.seen ? VEQuestionDecision : null;
  var first = qbatFirst(infos, m);
  return api && first ? api.seen(first) : Promise.resolve({});
}

function qbatDecisionSeed(infos, deps, type, reason, m) {
  return qbatSeen(infos, m).then(function (seen) {
    return Object.assign(qbatSeed(infos, deps, type, reason, m), { seen: seen });
  });
}

function qbatDecisionProblem(t, reason, m) {
  if (m.ids.length < 2) return t("qbat_too_few");
  if (reason.length < 3 || reason.length > 4000) return t("qi_reason_missing");
  return "";
}

function qbatDecisionSubmit(form, infos, deps, note) {
  var t = deps.t, picked = form.querySelector("input[type=radio]:checked");
  var reason = form.querySelector(".ve-qd-reason").value.trim();
  var m = qbatMatches(infos, picked ? picked.value : "");
  var problem = qbatDecisionProblem(t, reason, m);
  note.textContent = problem;
  if (problem) return;
  qbatDecisionSeed(infos, deps, picked.value, reason, m).then(function (seed) { deps.submit(seed, note); });
}

function qbatTypeOption(row, i, n, t) {
  var label = qbatEl("label", "ve-qd-opt");
  var input = qbatEl("input", "");
  input.type = "radio";
  input.name = "qbat-type";
  input.value = row.type;
  input.checked = i === 0;
  label.appendChild(input);
  label.appendChild(qbatEl("span", "", t("qbat_type_count", { type: t("qi_type_" + row.type), k: row.count, n: n })));
  return label;
}

function qbatCurator(role) {
  return role === "curator" || role === "admin";
}

function qbatLabel(info) {
  return qbatSubject(info) || info.id;
}

// Fragen ohne Vorschlag des gewählten Typs: Karte markiert, eine Zeile im Formular nennt sie (bleibt beim Senden stehen).
function qbatMarkExcluded(form, infos, cards, t) {
  var picked = form.querySelector("input[type=radio]:checked");
  var out = qbatMatches(infos, picked ? picked.value : "").excluded;
  cards.querySelectorAll(".ve-qb-card").forEach(function (card) {
    card.classList.toggle("is-excluded", out.indexOf(card.getAttribute("data-qid")) >= 0);
  });
  var names = infos.filter(function (info) { return out.indexOf(info.id) >= 0; }).map(qbatLabel);
  var line = form.querySelector(".ve-qb-excl");
  line.textContent = names.length ? t("qbat_excluded", { list: names.join(", ") }) : "";
  line.hidden = !names.length;
}

function qbatTypeGroup(types, n, t) {
  var group = qbatEl("fieldset", "ve-qd-group");
  group.appendChild(qbatEl("legend", "", t("qbat_decide_head")));
  types.forEach(function (row, i) { group.appendChild(qbatTypeOption(row, i, n, t)); });
  return group;
}

function qbatReasonField(t) {
  var wrap = qbatEl("label", "ve-qd-field");
  wrap.appendChild(qbatEl("span", "", t("qi_reason")));
  var area = qbatEl("textarea", "ve-qd-reason");
  area.rows = 3;
  area.maxLength = 4000;
  area.placeholder = t("qi_reason_ph");
  area.setAttribute("dir", "auto");
  wrap.appendChild(area);
  return wrap;
}

function qbatDecision(host, infos, deps, cards) {
  var t = deps.t, types = qbatTypes(infos);
  if (!qbatCurator(deps.role) || !types.length) return null;
  var form = qbatEl("form", "ve-qd ve-qb-decide");
  form.noValidate = true;
  form.appendChild(qbatTypeGroup(types, infos.length, t));
  form.appendChild(qbatEl("p", "ve-muted ve-qb-excl"));
  form.appendChild(qbatReasonField(t));
  var send = qbatEl("button", "ve-qa-send", t("qi_send"));
  send.type = "submit";
  form.appendChild(send);
  var note = qbatEl("div", "ve-qd-note");
  note.setAttribute("role", "status");
  form.appendChild(note);
  form.addEventListener("change", function () { qbatMarkExcluded(form, infos, cards, t); });
  form.addEventListener("submit", function (e) { e.preventDefault(); qbatDecisionSubmit(form, infos, deps, note); });
  host.appendChild(form);
  qbatMarkExcluded(form, infos, cards, t);
  return form;
}

function qbatLayout(host, ids, t) {
  host.textContent = "";
  var wrap = qbatEl("div", "ve-qb");
  wrap.appendChild(qbatEl("h2", "ve-q-head", t("qbat_head", { n: ids.length })));
  wrap.appendChild(qbatEl("p", "ve-muted ve-qb-lead", t("qbat_lead")));
  var cards = qbatEl("ol", "ve-qb-cards");
  var decide = qbatEl("div", "ve-qb-decision");
  var compares = qbatEl("div", "ve-qb-compares");
  var chat = qbatEl("section", "ve-sect ve-q-chat ve-qb-chat");
  [cards, decide, compares, chat].forEach(function (el) { wrap.appendChild(el); });
  host.appendChild(wrap);
  return { cards: cards, decide: decide, compares: compares, chat: chat };
}

function qbatRender(host, ids, deps) {
  var parts = qbatLayout(host, ids, deps.t);
  return Promise.all(ids.map(function (id) { return deps.loadDetail(id).catch(function () { return null; }); })).then(function (all) {
    var infos = all.filter(function (info) { return info && info.ok !== false; });
    infos.forEach(function (info) { parts.cards.appendChild(qbatCard(info, deps)); });
    Promise.resolve(deps.role).then(function (role) { qbatDecision(parts.decide, infos, Object.assign({}, deps, { role: role }), parts.cards); });
    var ready = Promise.all(qbatCompares(infos, deps, parts.compares)).then(function (groups) {
      return qbatWithAll(infos, [].concat.apply([], groups));
    });
    var ctl = qbatChat(parts.chat, infos, deps, ready);
    return { infos: infos, context: ctl, ready: ready };
  });
}

var VEQuestionBatch = { render: qbatRender, selectionKey: qbatSelectionKey, BUDGET: QBAT_BUDGET, types: qbatTypes,
  matches: qbatMatches, seed: qbatSeed, decisionSeed: qbatDecisionSeed };
if (typeof globalThis !== "undefined") globalThis.VEQuestionBatch = VEQuestionBatch;
if (typeof module === "object" && module.exports) module.exports = VEQuestionBatch;
