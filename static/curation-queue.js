/*
 * curation-queue.js — Queue and question page for curators and Verwalter (curation.html, curation.html?qid=<id>).
 *
 * Concept: docs/concepts/fachkonzept-aussagen-zuordnung-und-kuratoren-rueckfluss.md, sections 6.2 and 6.3.
 * The Worker (proxy/curation-discussion.mjs) holds the rules: role, gates, dossier, confirmed decisions. This page
 * shows what the Worker returns and repeats the two gates, so a faulty response still shows no model view.
 * Only the curator's confirmation posts a decision. Model output only fills a draft the curator takes over by hand.
 *
 * No data lives in the page: without the role the Worker returns nothing and the page shows the way to get it.
 * UMD: window.CurationQueue in the browser, require() in Node for the pure functions.
 */
(function (root, factory) {
  // Hilfen aus static/curation-answers.js: im Browser vorher geladen, in Node über require().
  var kit = root.CurationAnswers || (typeof module === "object" && module.exports ? require("./curation-answers.js") : null);
  var api = factory(root, kit);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.CurationQueue = api;
  if (typeof document !== "undefined" && document.querySelector) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", api.start);
    else api.start();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root, kit) {
  "use strict";

  var MESSAGE_MAX = 4000, RULE_MAX = 2000, CONDITION_MAX = 1000, NOTE_MAX = 2000;
  // Worker limits of one request (proxy/curation-discussion.mjs): the page offers a restart before it hits them.
  var HISTORY_MAX_MESSAGES = 16, HISTORY_MAX_CHARS = 8000;
  var DRAFT_RE = /```curation-draft[^\n]*\n([\s\S]*?)(?:```|$)/;
  var HTTPS_RE = /^https:\/\/[^\s<>"']+$/;
  var MODULES_SHOWN = 6;

  var PAIR_LABEL_MAX = 90;
  var CLAUSE_OPS = ["eq", "ne", "in", "not_in"];
  var ANSWERS = [{ id: "yes", label: "yes" }, { id: "no", label: "no" }, { id: "yes_if", label: "yes_if" }];
  var DIRECTION_ANSWER = "newer_release_wins";

  var S = {
    app: null, phase: "loading", qid: "", rows: [], skipped: 0, detail: null, hint: null, notice: null, busy: "",
    assessment: { answer: "", note: "" },
    draft: kit.emptyDraft(),
    confirming: false, messages: [], offer: null, input: "", model: "",
    answers: [], answersFailed: false, revoking: "", revokingAnswer: "", revoke: { reason: "" }
  };

  var t = kit.t, esc = kit.esc, hintHtml = kit.hintHtml, codeOf = kit.codeOf, discussionHint = kit.discussionHint, loadHint = kit.loadHint;
  function access() { return root.AiAccess || null; }

  // ---------------------------------------------------------------- pure rules

  function modelViewVisible(detail) {
    if (!detail || !detail.model_view || !detail.gates || detail.gates.model_view !== true) return false;
    return !!(detail.question && detail.question.blind === false && detail.state && detail.state.first_assessment);
  }

  function discussionVisible(detail) {
    if (!detail || !detail.gates || detail.gates.discussion_open !== true || !detail.question || !detail.state) return false;
    return detail.question.blind === false ? !!detail.state.first_assessment : !!detail.state.decision;
  }

  function ownOption(list, id) {
    return (list || []).filter(function (o) { return o.id === id; })[0] || null;
  }

  // The page's own text for an option id; the delivered label for anything it does not know.
  function optionLabel(prefix, option) {
    var key = prefix + option.id, text = t(key);
    return text === key ? option.label : text;
  }
  function answerLabel(option) { return optionLabel("cq.answer.", option); }
  function scopeLabel(option) { return optionLabel("cq.scope.", option); }
  // Die Richtung ist eine eigene Wahl, auch wenn die gelieferte Fragenliste sie nicht führt.
  function answerChoices(q) {
    var list = (q && q.answer_options) || [];
    if (!q || q.rule_proposal || list.some(function (o) { return o.id === DIRECTION_ANSWER; })) return list;
    return list.concat([{ id: DIRECTION_ANSWER, label: DIRECTION_ANSWER }]);
  }
  function translated(list, label) {
    return (list || []).map(function (o) { return { id: o.id, label: label(o) }; });
  }

  // Evidence with a pair: what a decision can name.
  function listedItems(q) {
    return [q.example_for, q.example_against].concat(q.evidence || []).filter(function (item) { return item && item.pair; });
  }

  function samePair(a, b) {
    return a.statement_id === b.statement_id && a.element_id === b.element_id && a.release === b.release;
  }
  function hasPair(list, pair) { return (list || []).some(function (p) { return samePair(p, pair); }); }

  function pairLabel(item) {
    var text = Array.from(String(item.text || ""));
    var short = text.length > PAIR_LABEL_MAX ? text.slice(0, PAIR_LABEL_MAX - 1).join("") + "…" : text.join("");
    return short + " → " + item.pair.element_id + " · " + item.pair.release;
  }

  function clauseComplete(clause) {
    var value = clausePayload(clause).value;
    return !!(clause.field && clause.op && value.length);
  }

  // Model text → prose and a draft. Only the listed fields are read, so nothing else in the block can reach the form.
  function parseReply(text, scopeOptions) {
    var raw = String(text || ""), match = DRAFT_RE.exec(raw), draft = null;
    var prose = (match ? raw.slice(0, match.index) + raw.slice(match.index + match[0].length) : raw).trim();
    if (match) {
      var value = null;
      try { value = JSON.parse(match[1]); } catch (e) { value = null; }
      if (value && typeof value === "object" && !Array.isArray(value) && typeof value.rule === "string" && value.rule.trim()) {
        draft = {
          rule: value.rule.trim(),
          scope: typeof value.scope === "string" && ownOption(scopeOptions, value.scope) ? value.scope : "",
          condition: typeof value.condition === "string" ? value.condition.trim() : "",
          counterexamples: Array.isArray(value.counterexamples) ? value.counterexamples.filter(function (c) { return typeof c === "string" && c.trim(); }) : [],
          missing_distinction: typeof value.missing_distinction === "string" ? value.missing_distinction.trim() : ""
        };
      }
    }
    return { prose: prose, draft: draft };
  }

  // "" when the form can be confirmed, else the i18n key of what is missing.
  function decisionProblem(form, question) {
    if (form.answer === DIRECTION_ANSWER) return question && question.rule_proposal ? "cq.assessment.pick" : "";
    var option = ownOption(question.answer_options, form.answer);
    if (!option) return "cq.assessment.pick";
    if (question.rule_proposal) return String(form.rule || "").trim().length < 3 ? "cq.rule.needReason" : "";
    if (String(form.rule || "").trim().length < 3) return "cq.decision.needRule";
    if ((question.scope || []).length && !ownOption(question.scope, form.scope)) return "cq.decision.needScope";
    if (option.requires_condition && !String(form.condition || "").trim()) return "cq.decision.needCondition";
    var named = (form.pairs || []).length, generalise = form.generalise === true;
    if (question.blind && !named) return "cq.decision.needPairs";
    if (!named && !generalise) return "cq.decision.needPairsOrRule";
    if (generalise && (question.releases || []).length > 1 && (question.releases || []).indexOf(form.release) === -1) return "cq.decision.needRelease";
    if (!(form.clauses || []).every(clauseComplete)) return "cq.decision.needClause";
    return "";
  }

  function clausePayload(clause) {
    var value = String(clause.value || "").trim();
    var many = clause.op === "in" || clause.op === "not_in";
    return {
      field: clause.field, op: clause.op,
      value: many ? value.split(",").map(function (v) { return v.trim(); }).filter(Boolean) : value
    };
  }

  // The machine-readable part: curation_backflow takes pairs, temporal scope, condition and generalise from here.
  // A rule proposal needs none of it: the Worker takes rule and proposal from the question.
  function decisionPayload(qid, form, question) {
    if (form && form.answer === DIRECTION_ANSWER && !(question && question.rule_proposal)) {
      var named = t("cq.answer.newer_release_wins");
      var ruleText = String(form.rule || "").trim();
      if (ruleText.length < 3) ruleText = named && named !== "cq.answer.newer_release_wins" ? named : DIRECTION_ANSWER;
      return {
        qid: qid, confirmed: true, answer: DIRECTION_ANSWER, rule: ruleText, scope: "", condition: "",
        note: String(form.note || "").trim(), release: "",
        decision: { pairs: [], temporal_scope: "", generalise: true, direction: DIRECTION_ANSWER }
      };
    }
    if (question && question.rule_proposal) {
      return { qid: qid, confirmed: true, answer: form.answer, rule: String(form.rule || "").trim(), scope: "", condition: "", note: String(form.note || "").trim() };
    }
    var condition = String(form.condition || "").trim();
    var clauses = (form.clauses || []).map(clausePayload);
    var decision = { pairs: (form.pairs || []).slice(), temporal_scope: form.scope || "", generalise: form.generalise === true };
    if (condition || clauses.length) decision.condition = { text: condition, all: clauses };
    return {
      qid: qid, confirmed: true, answer: form.answer, rule: String(form.rule || "").trim(), scope: form.scope || "",
      condition: condition, note: String(form.note || "").trim(), release: form.release || "", decision: decision
    };
  }

  // Die Karte verlangt nur die Antwort. Ohne Fallliste oder Vorgabe bleibt die Lücke benannt.
  function cardProblem(form, question) {
    if (!question || form.answer === DIRECTION_ANSWER) return "cq.assessment.pick";
    var option = ownOption(question.answer_options, form.answer);
    if (!option) return "cq.assessment.pick";
    if (question.rule_proposal) return "";
    if (option.requires_condition && !String(form.condition || "").trim()) return "cq.decision.needCondition";
    var scope = form.scope || question.scope_default || "";
    if ((question.scope || []).length && !ownOption(question.scope, scope)) return "cq.card.scopeMissing";
    if (!Array.isArray(question.case_list)) return "cq.card.casesMissing";
    var more = Number.isInteger(question.affected_pairs) && Number.isInteger(question.case_count) && question.affected_pairs > question.case_count;
    if (more && !question.blind) {
      if (!question.case_list_hash) return "cq.card.hashMissing";
      if ((question.releases || []).length > 1 && (question.releases || []).indexOf(form.release) === -1) return "cq.decision.needRelease";
    }
    return "";
  }

  function cardPayload(qid, form, question) {
    var isRule = !!(question && question.rule_proposal);
    var scope = isRule ? "" : (form.scope || (question && question.scope_default) || "");
    return {
      qid: qid, confirmed: true, card: true, answer: form.answer,
      rule: String(form.rule || "").trim(), scope: scope,
      condition: String(form.condition || "").trim(), note: String(form.note || "").trim(),
      release: form.release || ""
    };
  }

  function history(messages) {
    return messages.map(function (m) { return { role: m.role, content: String(m.text).slice(0, HISTORY_MAX_CHARS) }; });
  }

  function discussionFull(messages) { return messages.length + 2 > HISTORY_MAX_MESSAGES; }

  // ---------------------------------------------------------------- HTML

  function button(action, label, primary, disabled, index) {
    return kit.buttonHtml({ action: action, label: label, primary: primary, disabled: disabled, index: index });
  }

  function metaHtml(row) {
    var parts = ['<span class="cq-chip cq-status-' + esc(row.status) + '">' + esc(t("cq.status." + row.status)) + "</span>"];
    if (row.rule) parts.push('<span class="cq-chip">' + esc(t("cq.rule.label")) + "</span>");
    if (row.blind) parts.push('<span class="cq-chip">' + esc(t("cq.blind.label")) + "</span>");
    parts.push("<span>" + esc(row.affected_pairs == null ? t("cq.pairsUnknown") : t("cq.pairs", { n: row.affected_pairs })) + "</span>");
    var modules = row.modules || [];
    if (modules.length) {
      var names = modules.slice(0, MODULES_SHOWN).join(", ") + (modules.length > MODULES_SHOWN ? " …" : "");
      parts.push("<span>" + esc(t("cq.modules", { n: modules.length, names: names })) + "</span>");
    }
    return '<div class="cq-meta">' + parts.join("") + "</div>";
  }

  function queueHtml(rows, skipped) {
    var items = (rows || []).map(function (row) {
      return '<li class="cq-item"><a class="cq-item-link no-router" href="curation.html?qid=' + encodeURIComponent(row.id) + '">' + esc(row.text) + "</a>" + metaHtml(row) + "</li>";
    }).join("");
    return '<div class="cq-head"><div><h1>' + esc(t("cq.title")) + "</h1><p>" + esc(t("cq.lead")) + "</p></div>" + button("reload", t("mine.refresh")) + "</div>" +
      (skipped ? '<p class="cq-note">' + esc(t("cq.skipped", { n: skipped })) + "</p>" : "") +
      (items ? '<ol class="cq-list">' + items + "</ol>" : '<p class="cq-note">' + esc(t("cq.empty")) + "</p>");
  }

  function sourceHtml(source) {
    if (!source || !source.label) return "";
    var label = esc(source.label);
    return "<dt>" + esc(t("cq.evidence.source")) + "</dt><dd>" +
      (source.url ? '<a href="' + esc(source.url) + '" target="_blank" rel="noopener noreferrer">' + label + "</a>" : label) +
      esc(locationText(source)) + "</dd>";
  }

  function locationText(place) {
    return (place.chapter ? " · " + t("cq.evidence.chapter", { n: place.chapter }) : "") + (place.page ? " · " + t("cq.evidence.page", { n: place.page }) : "");
  }

  function gapText(gap) {
    var key = "cq.evidence.gap." + gap, text = t(key);
    return text === key ? gap : text;
  }

  // The element text a curator judges against. A gap stands where the text would be, never a blank.
  function elementHtml(item) {
    var e = item.element;
    if (!e) return item.pair ? "<dt>" + esc(t("cq.evidence.element")) + "</dt><dd>" + esc(item.pair.element_id) + "</dd>" : "";
    var head = e.release ? t("cq.evidence.elementText", { release: e.release }) : t("cq.evidence.element");
    return "<dt>" + esc(t("cq.evidence.element")) + "</dt><dd>" + esc(e.id) + "</dd>" +
      (e.text ? "<dt>" + esc(head) + '</dt><dd class="cq-element-text">' + esc(e.text) + "</dd>" : "") +
      (e.gap ? '<dd class="cq-gap" data-cq-element-gap="' + esc(e.gap) + '">' + esc(gapText(e.gap)) + "</dd>" : "") +
      (e.document ? "<dt>" + esc(t("cq.evidence.elementSource")) + "</dt><dd>" + esc(e.document + locationText({ page: e.page })) + "</dd>" : "");
  }

  function statementHtml(item, title, tone) {
    if (!item) return "";
    return '<article class="cq-card' + (tone ? " cq-card-" + tone : "") + '"><h3>' + esc(title) + '</h3><p class="cq-statement">' + esc(item.text) + "</p><dl>" +
      elementHtml(item) +
      (item.context ? "<dt>" + esc(t("cq.evidence.context")) + "</dt><dd>" + esc(item.context) + "</dd>" : "") +
      (item.previous ? "<dt>" + esc(t("cq.evidence.previous")) + "</dt><dd>" + esc(item.previous) + "</dd>" : "") +
      (item.next ? "<dt>" + esc(t("cq.evidence.next")) + "</dt><dd>" + esc(item.next) + "</dd>" : "") +
      (item.reason ? "<dt>" + esc(t("cq.evidence.reason")) + "</dt><dd>" + esc(item.reason) + "</dd>" : "") +
      sourceHtml(item.source) + "</dl></article>";
  }

  function evidenceHtml(q) {
    // A blind question has no example for or against: its statements are simply numbered.
    var paired = q.example_for || q.example_against;
    var cards = statementHtml(q.example_for, t("cq.evidence.for"), "for") + statementHtml(q.example_against, t("cq.evidence.against"), "against") +
      (q.evidence || []).map(function (item, index) { return statementHtml(item, paired ? t("cq.evidence.more") : t("cq.evidence.item", { n: index + 1 }), ""); }).join("");
    return '<section class="cq-section"><h2>' + esc(t("cq.evidence.title")) + "</h2>" + (cards || '<p class="cq-note">' + esc(t("cq.evidence.none")) + "</p>") + "</section>";
  }

  function ruleHtml(q) {
    var rule = q.rule_proposal;
    if (!rule) return "";
    var verdict = ownOption(ANSWERS, rule.verdict);
    var clauses = (rule.clauses || []).map(function (c) { return "<li>" + esc(clauseText(c)) + "</li>"; }).join("");
    return '<section class="cq-section" data-cq-rule><h2>' + esc(t("cq.rule.title")) + '</h2><article class="cq-card"><p class="cq-statement">' + esc(rule.statement) + "</p><dl>" +
      "<dt>" + esc(t("cq.rule.verdict")) + "</dt><dd>" + esc(verdict ? answerLabel(verdict) : rule.verdict) + "</dd>" +
      "<dt>" + esc(t("cq.decision.scope")) + "</dt><dd>" + esc(scopeLabel({ id: rule.temporal_scope, label: rule.temporal_scope })) + " · " + esc(rule.release) + "</dd>" +
      (rule.condition ? "<dt>" + esc(t("cq.decision.condition")) + "</dt><dd>" + esc(rule.condition) + "</dd>" : "") +
      (clauses ? "<dt>" + esc(t("cq.decision.clauses")) + "</dt><dd><ul>" + clauses + "</ul></dd>" : "") + "</dl></article></section>";
  }

  function assessmentHtml(detail, view) {
    var q = detail.question, first = detail.state.first_assessment;
    if (!first) return "";
    var option = ownOption(q.answer_options, first.answer);
    return '<section class="cq-section"><p class="cq-note">' + esc(t("cq.assessment.yours", { answer: option ? answerLabel(option) : first.answer })) +
      (first.note ? " · " + esc(first.note) : "") + "</p></section>";
  }

  function caseCountText(q) {
    return Number.isInteger(q.case_count) && q.case_count >= 0 ? t("cq.card.cases", { n: q.case_count }) : t("cq.card.casesMissing");
  }

  function originText(q) {
    if (q.prefill && q.prefill.origin) return q.prefill.origin;
    if (q.rule_proposal && q.rule_proposal.origin) return q.rule_proposal.origin;
    if (q.model_rule && q.model_rule.origin) return q.model_rule.origin;
    return "";
  }

  function caseListHtml(q) {
    if (!Array.isArray(q.case_list)) return esc(t("cq.why.casesMissing"));
    if (!q.case_list.length) return esc(t("cq.card.cases", { n: 0 }));
    return "<ul>" + q.case_list.map(function (item) {
      var parts = Array.isArray(item) ? item : [item.statement_id, item.element_id, item.release];
      return "<li>" + esc(parts.join(" · ")) + "</li>";
    }).join("") + "</ul>";
  }

  function cardHtml(detail, view) {
    if (detail.state.decision || view.confirming) return "";
    var q = detail.question, d = view.draft;
    var buttons = (q.answer_options || []).map(function (o) {
      var selected = d.answer === o.id;
      return '<button type="button" class="cq-btn' + (selected ? " cq-btn-primary" : "") + '" data-cq-action="pick-answer" data-cq-answer="' +
        esc(o.id) + '">' + esc(answerLabel(o)) + "</button>";
    }).join("");
    var option = ownOption(q.answer_options, d.answer);
    var condition = option && option.requires_condition
      ? '<label class="cq-field"><span>' + esc(t("cq.decision.condition")) + '</span><textarea rows="2" maxlength="' + CONDITION_MAX +
        '" data-cq-field="draft.condition">' + esc(d.condition) + "</textarea></label>"
      : "";
    var more = !q.rule_proposal && !q.blind && Number.isInteger(q.affected_pairs) && Number.isInteger(q.case_count) && q.affected_pairs > q.case_count;
    var releaseField = "";
    if (more && (q.releases || []).length > 1) {
      var releases = q.releases.map(function (r) { return { id: r, label: r }; });
      releaseField = '<label class="cq-field"><span>' + esc(t("cq.decision.release")) + "</span>" +
        selectHtml("draft.release", releases, d.release, t("cq.decision.scopePick")) + "</label>";
    }
    var notice = view.notice && (view.notice.area === "card" || view.notice.area === "assessment") ? view.notice : null;
    return '<section class="cq-section" data-cq-card><p class="cq-note" data-cq-case-count>' + esc(caseCountText(q)) + "</p>" +
      '<p class="cq-gap" data-cq-english-gap>' + esc(t("cq.card.englishOnly")) + "</p>" +
      '<div class="cq-actions">' + buttons + "</div>" + condition + releaseField + hintHtml(notice) +
      '<div class="cq-actions">' + button("confirm-card", t("cq.card.confirm"), true, view.busy) + "</div></section>";
  }

  function whyHtml(detail) {
    if (!modelViewVisible(detail)) return "";
    var q = detail.question;
    var origin = originText(q);
    return '<section class="cq-section" data-cq-why data-cq-model-view><h2>' + esc(t("cq.card.why")) + "</h2><dl>" +
      "<dt>" + esc(t("cq.why.origin")) + "</dt><dd>" + esc(origin || t("cq.why.originMissing")) + "</dd>" +
      "<dt>" + esc(t("cq.why.cases")) + "</dt><dd>" + caseListHtml(q) + "</dd></dl>" +
      '<h3>' + esc(t("cq.model.title")) + '</h3><p class="cq-statement">' + esc(detail.model_view) + "</p></section>";
  }

  function draftHtml(offer, q, view) {
    if (!offer) return "";
    var scope = ownOption(q.scope, offer.scope);
    return '<article class="cq-card cq-card-draft"><h3>' + esc(t("cq.draft.title")) + '</h3><p class="cq-statement">' + esc(offer.rule) + "</p><dl>" +
      (scope ? "<dt>" + esc(t("cq.decision.scope")) + "</dt><dd>" + esc(scopeLabel(scope)) + "</dd>" : "") +
      (offer.condition ? "<dt>" + esc(t("cq.decision.condition")) + "</dt><dd>" + esc(offer.condition) + "</dd>" : "") +
      (offer.counterexamples.length ? "<dt>" + esc(t("cq.draft.counter")) + "</dt><dd><ul>" + offer.counterexamples.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul></dd>" : "") +
      (offer.missing_distinction ? "<dt>" + esc(t("cq.draft.distinction")) + "</dt><dd>" + esc(offer.missing_distinction) + "</dd>" : "") +
      "</dl>" + (detailOpen(view) ? '<div class="cq-actions">' + button("take-draft", t("cq.draft.take"), false, view.busy) + "</div>" : "") + "</article>";
  }

  function detailOpen(view) { return !!(view.detail && view.detail.gates.decision_open); }

  function transcriptHtml(messages) {
    return messages.map(function (m) {
      return '<div class="cq-msg cq-msg-' + esc(m.role) + '"><span class="cq-msg-who">' + esc(t(m.role === "user" ? "cq.discussion.you" : "cq.discussion.model")) +
        '</span><div class="cq-msg-text">' + esc(m.prose == null ? m.text : m.prose) + "</div></div>";
    }).join("");
  }

  function discussionHtml(detail, view) {
    var q = detail.question;
    if (!discussionVisible(detail)) {
      return q.blind ? '<section class="cq-section"><p class="cq-note">' + esc(t("cq.blind.note")) + "</p></section>" : "";
    }
    var body;
    if (!view.model) {
      body = hintHtml({ key: "cq.discussion.noQuota", action: "quota", label: "cq.discussion.openQuota" });
    } else if (discussionFull(view.messages)) {
      body = hintHtml({ key: "cq.discussion.tooLong", action: "restart", label: "cq.discussion.restart" });
    } else if (!view.messages.length) {
      body = '<div class="cq-actions">' + button("send", t("cq.discussion.start"), true, view.busy) + "</div>";
    } else {
      body = '<label class="cq-field"><span>' + esc(t("cq.discussion.message")) + '</span><textarea rows="3" maxlength="' + MESSAGE_MAX + '" data-cq-field="input">' +
        esc(view.input) + '</textarea></label><div class="cq-actions">' + button("send", t("cq.discussion.send"), true, view.busy) +
        button("restart", t("cq.discussion.restart"), false, view.busy) + "</div>";
    }
    return '<section class="cq-section"><h2>' + esc(t("cq.discussion.title")) + '</h2><p class="cq-note">' + esc(t("cq.discussion.lead")) + "</p>" +
      transcriptHtml(view.messages) + draftHtml(view.offer, q, view) + kit.noticeHtml(view, "discussion") +
      (view.busy === "send" ? '<p class="cq-note" role="status">' + esc(t("cq.discussion.busy")) + "</p>" : "") + body + "</section>";
  }

  function selectHtml(field, list, value, pick) {
    return '<select data-cq-field="' + esc(field) + '">' + (pick ? '<option value="">' + esc(pick) + "</option>" : "") +
      list.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === value ? " selected" : "") + ">" + esc(o.label) + "</option>"; }).join("") + "</select>";
  }

  function clauseText(clause) { return clause.field + " " + t("cq.op." + clause.op) + " " + clause.value; }

  // Pairs, rule proposal and clauses of a decision, for the review step and the stored view.
  function machineHtml(block, release) {
    var pairs = (block.pairs || []).map(function (p) { return "<li>" + esc(p.statement_id + " → " + p.element_id + " · " + p.release) + "</li>"; }).join("");
    var clauses = ((block.condition && block.condition.all) || []).map(function (c) { return "<li>" + esc(clauseText(c)) + "</li>"; }).join("");
    if (block.direction) return "";
    return (pairs ? "<dt>" + esc(t("cq.decision.pairs")) + "</dt><dd><ul>" + pairs + "</ul></dd>" : "") +
      (block.generalise ? "<dt>" + esc(t("cq.decision.generalise")) + "</dt><dd>" + esc(release || "") + "</dd>" : "") +
      (clauses ? "<dt>" + esc(t("cq.decision.clauses")) + "</dt><dd><ul>" + clauses + "</ul></dd>" : "");
  }

  function confirmHtml(q, view) {
    var d = view.draft, option = ownOption(answerChoices(q), d.answer), scope = ownOption(q.scope, d.scope);
    var release = (q.releases || []).length === 1 ? q.releases[0] : d.release;
    var reason = t(q.rule_proposal ? "cq.rule.reason" : "cq.decision.rule");
    return '<section class="cq-section cq-confirm"><h2>' + esc(t("cq.decision.confirmTitle")) + '</h2><p class="cq-note">' + esc(t("cq.decision.confirmLead")) + "</p><dl>" +
      "<dt>" + esc(t("cq.decision.answer")) + "</dt><dd>" + esc(option ? answerLabel(option) : d.answer) + "</dd>" +
      "<dt>" + esc(reason) + "</dt><dd>" + esc(d.rule) + "</dd>" +
      (scope ? "<dt>" + esc(t("cq.decision.scope")) + "</dt><dd>" + esc(scopeLabel(scope)) + "</dd>" : "") +
      (d.condition ? "<dt>" + esc(t("cq.decision.condition")) + "</dt><dd>" + esc(d.condition) + "</dd>" : "") +
      (q.rule_proposal ? "" : machineHtml(decisionPayload("", d).decision, release)) +
      (d.note ? "<dt>" + esc(t("cq.note")) + "</dt><dd>" + esc(d.note) + "</dd>" : "") + "</dl>" +
      kit.noticeHtml(view, "decision") +
      '<div class="cq-actions">' + button("confirm-decision", t("cq.decision.confirm"), true, view.busy) + button("edit-decision", t("cq.decision.edit"), false, view.busy) + "</div></section>";
  }

  function pairsHtml(q, d) {
    var items = listedItems(q);
    if (!items.length) return "";
    var boxes = items.map(function (item, index) {
      return '<label class="cq-radio cq-pair"><input type="checkbox" data-cq-pair="' + index + '"' + (hasPair(d.pairs, item.pair) ? " checked" : "") +
        "> <span>" + esc(pairLabel(item)) + "</span></label>";
    }).join("");
    return '<fieldset class="cq-fieldset"><legend class="cq-legend">' + esc(t("cq.decision.pairs")) + "</legend>" + boxes + "</fieldset>";
  }

  function generaliseHtml(q, d) {
    var box = '<label class="cq-radio"><input type="checkbox" data-cq-field="draft.generalise"' + (d.generalise ? " checked" : "") + "> <span>" + esc(t("cq.decision.generalise")) + "</span></label>";
    var releases = (q.releases || []).map(function (r) { return { id: r, label: r }; });
    if (!d.generalise || releases.length < 2) return box;
    return box + '<label class="cq-field"><span>' + esc(t("cq.decision.release")) + "</span>" + selectHtml("draft.release", releases, d.release, t("cq.decision.scopePick")) + "</label>";
  }

  function clausesHtml(q, d, view) {
    var fields = (q.condition_fields || []).map(function (f) { return { id: f, label: f }; });
    if (!fields.length) return "";
    var ops = CLAUSE_OPS.map(function (o) { return { id: o, label: t("cq.op." + o) }; });
    var rows = d.clauses.map(function (clause, index) {
      var name = "clause." + index + ".";
      return '<div class="cq-clause">' + selectHtml(name + "field", fields, clause.field, t("cq.decision.clauseField")) + selectHtml(name + "op", ops, clause.op, t("cq.decision.clauseOp")) +
        '<input type="text" aria-label="' + esc(t("cq.decision.clauseValue")) + '" placeholder="' + esc(t("cq.decision.clauseValue")) + '" data-cq-field="' + name + 'value" value="' + esc(clause.value) + '">' +
        button("remove-clause", t("cq.decision.clauseRemove"), false, view.busy, index) + "</div>";
    }).join("");
    return '<fieldset class="cq-fieldset"><legend class="cq-legend">' + esc(t("cq.decision.clauses")) + "</legend>" + rows +
      '<div class="cq-actions">' + button("add-clause", t("cq.decision.clauseAdd"), false, view.busy) + "</div></fieldset>";
  }

  function decisionHtml(detail, view) {
    var q = detail.question, d = view.draft, stored = detail.state.decision;
    if (stored) {
      var option = ownOption(answerChoices(q), stored.answer), scope = ownOption(q.scope, stored.scope);
      return '<section class="cq-section"><h2>' + esc(t("cq.decision.stored")) + "</h2><dl>" +
        "<dt>" + esc(t("cq.decision.answer")) + "</dt><dd>" + esc(option ? answerLabel(option) : stored.answer) + "</dd>" +
        "<dt>" + esc(t(q.rule_proposal ? "cq.rule.reason" : "cq.decision.rule")) + "</dt><dd>" + esc(stored.rule) + "</dd>" +
        (scope ? "<dt>" + esc(t("cq.decision.scope")) + "</dt><dd>" + esc(scopeLabel(scope)) + "</dd>" : "") +
        (stored.condition ? "<dt>" + esc(t("cq.decision.condition")) + "</dt><dd>" + esc(stored.condition) + "</dd>" : "") +
        (stored.decision ? machineHtml(stored.decision, stored.release) : "") +
        '</dl><p class="cq-note">' + esc(t("cq.decision.by", { name: stored.by && stored.by.name || "—" })) + "</p>" +
        kit.cardRevokeHtml(detail, view) + "</section>";
    }
    if (!detail.gates.decision_open) return "";
    if (view.confirming) return confirmHtml(q, view);
    var isRule = !!q.rule_proposal;
    var isDirection = !isRule && d.answer === DIRECTION_ANSWER;
    return '<details class="cq-more"><summary>' + esc(t("cq.card.more")) + '</summary><section class="cq-section"><h2>' + esc(t("cq.decision.title")) + '</h2><label class="cq-field"><span>' + esc(t("cq.decision.answer")) + "</span>" +
      selectHtml("draft.answer", translated(answerChoices(q), answerLabel), d.answer, "") + '</label>' + (isRule || isDirection ? "" : pairsHtml(q, d)) +
      '<label class="cq-field"><span>' + esc(t(isRule ? "cq.rule.reason" : "cq.decision.rule")) +
      '</span><textarea rows="3" maxlength="' + RULE_MAX + '" data-cq-field="draft.rule">' + esc(d.rule) + "</textarea></label>" +
      (q.scope.length && !isDirection ? '<label class="cq-field"><span>' + esc(t("cq.decision.scope")) + "</span>" + selectHtml("draft.scope", translated(q.scope, scopeLabel), d.scope, t("cq.decision.scopePick")) + "</label>" : "") +
      (isRule || isDirection ? "" : generaliseHtml(q, d) +
      '<label class="cq-field"><span>' + esc(t("cq.decision.condition")) + '</span><textarea rows="2" maxlength="' + CONDITION_MAX + '" data-cq-field="draft.condition" placeholder="' +
      esc(q.condition) + '">' + esc(d.condition) + "</textarea></label>" + clausesHtml(q, d, view)) + '<label class="cq-field"><span>' + esc(t("cq.note")) +
      '</span><textarea rows="2" maxlength="' + NOTE_MAX + '" data-cq-field="draft.note">' + esc(d.note) + "</textarea></label>" +
      kit.noticeHtml(view, "decision") +
      '<div class="cq-actions">' + button("review-decision", t("cq.decision.review"), true, view.busy) + "</div></section></details>";
  }

  // view: the state fields used for rendering. Exported, so the node check sees the client output of each state.
  function questionHtml(detail, view) {
    var q = detail.question;
    var row = { status: detail.state.status, blind: q.blind, rule: !!q.rule_proposal, affected_pairs: q.affected_pairs, modules: q.modules };
    return '<p class="cq-back"><a class="no-router" href="curation.html">' + esc(t("cq.back")) + "</a></p>" +
      '<div class="cq-head"><div><h1>' + esc(t("cq.question.title")) + '</h1><p class="cq-question">' + esc(q.text) + "</p>" + metaHtml(row) + "</div></div>" +
      kit.noticeHtml(view, "question") +
      cardHtml(detail, view) + ruleHtml(q) + evidenceHtml(q) + assessmentHtml(detail, view) + whyHtml(detail) +
      discussionHtml(detail, view) + decisionHtml(detail, view);
  }

  function render() {
    if (!S.app) return;
    if (S.phase === "loading") S.app.innerHTML = '<p class="cq-note" role="status">' + esc(t("cq.loading")) + "</p>";
    else if (S.phase === "hint") {
      S.app.innerHTML = '<div class="cq-head"><div><h1>' + esc(t("cq.title")) + "</h1></div></div>" + hintHtml(S.hint) +
        (S.qid && !S.hint.action ? '<p class="cq-back"><a class="no-router" href="curation.html">' + esc(t("cq.back")) + "</a></p>" : "");
    } else if (S.phase === "queue") S.app.innerHTML = queueHtml(S.rows, S.skipped) + kit.answersHtml(S.answers, S);
    else if (S.detail) {
      S.app.innerHTML = questionHtml(S.detail, S);
      appendContribution(S.app.querySelector(".cq-head"), S.detail.question);
    }
  }

  // Eine Zeile aus Kanal und Kennung. Der Verweis wird mit textContent gebaut, nie über innerHTML.
  function appendContribution(host, question) {
    var ref = question && question.contribution;
    if (!host || !ref || typeof ref.id !== "string" || !ref.id || typeof ref.channel !== "string" || !ref.channel) return;
    var doc = host.ownerDocument;
    if (!doc || typeof doc.createElement !== "function") return;
    var line = doc.createElement("p");
    line.className = "cq-contribution";
    var label = t("cq.contribution.line", { channel: ref.channel, id: ref.id });
    var url = typeof ref.url === "string" ? ref.url : "";
    if (HTTPS_RE.test(url)) {
      var link = doc.createElement("a");
      link.className = "no-router";
      link.href = url;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
      link.textContent = label;
      line.appendChild(link);
    } else {
      line.textContent = label;
    }
    host.appendChild(line);
  }

  // ---------------------------------------------------------------- Worker

  async function call(method, path, body) {
    var a = access();
    try {
      var base = a && a.service ? await a.service() : "";
      if (!base) return { status: 0, json: null };
      var token = await a.idToken();
      if (!token) return { status: 401, json: null };
      var res = await root.fetch(base + path, {
        method: method, credentials: "omit", mode: "cors",
        headers: Object.assign({ Authorization: "Bearer " + token, Accept: "application/json" }, body ? { "Content-Type": "application/json" } : {}),
        body: body ? JSON.stringify(body) : undefined
      });
      var payload = null;
      try { payload = await res.json(); } catch (e) { payload = null; }
      return { status: res.status, json: payload };
    } catch (e) {
      return { status: 0, json: null };
    }
  }

  function applyDetail(detail) {
    S.detail = detail;
    S.confirming = false;
    if (detail.state.first_assessment && !S.draft.answer) S.draft.answer = detail.state.first_assessment.answer;
    if (!S.draft.scope && detail.question.scope_default && ownOption(detail.question.scope, detail.question.scope_default)) {
      S.draft.scope = detail.question.scope_default;
    }
    if (detail.question.scope.length === 1 && !S.draft.scope) S.draft.scope = detail.question.scope[0].id;
    if ((detail.question.releases || []).length === 1) S.draft.release = detail.question.releases[0];
    S.phase = "question";
  }

  async function resolveModel() {
    var a = access();
    if (!a || !a.models) { S.model = ""; return; }
    if (a.route) { try { await a.route(); } catch (e) { /* the hint below offers the dialog */ } }
    S.model = currentModel(a);
  }

  // The discussion runs on the project quota: only entries of that source, not own keys or the Gemini subscription.
  function currentModel(a) {
    var list = (a.models() || []).filter(function (m) {
      return (m.sources || [m.source]).indexOf("project") !== -1 && m.provider !== "abo";
    });
    var chosen = list.filter(function (m) { return m.current; })[0] || list[0];
    return chosen ? chosen.model : "";
  }

  async function load() {
    S.phase = "loading"; S.notice = null; S.hint = null; kit.revokeReset(S);
    render();
    var res = S.qid ? await call("GET", "/curation/question?qid=" + encodeURIComponent(S.qid)) : await kit.loadQueue(call, S);
    if (res.status !== 200 || !res.json) {
      S.hint = loadHint(res);
      S.phase = "hint";
    } else if (S.qid) {
      await resolveModel();
      applyDetail(res.json);
    } else {
      S.phase = "queue";
    }
    render();
  }

  function notice(area, hint) { S.notice = Object.assign({ area: area }, hint); render(); }

  async function saveAssessment() {
    if (!S.assessment.answer) { notice("assessment", { key: "cq.assessment.pick" }); return; }
    S.busy = "assessment"; S.notice = null; render();
    var res = await call("POST", "/curation/assessment", { qid: S.qid, answer: S.assessment.answer, note: S.assessment.note });
    S.busy = "";
    if (res.status === 200 && res.json) {
      await resolveModel();
      applyDetail(res.json);
      render();
    } else if (codeOf(res) === "curation_already_decided") {
      load();
    } else if (res.status === 401 || res.status === 403) {
      S.hint = loadHint(res); S.phase = "hint"; render();
    } else {
      notice("assessment", { key: "cq.hint.failed", action: "save-assessment", label: "cq.discussion.retry" });
    }
  }

  async function sendMessage() {
    var text = S.input.trim();
    if (S.messages.length && !text) { notice("discussion", { key: "cq.discussion.needText" }); return; }
    var turns = text ? S.messages.concat([{ role: "user", text: text }]) : S.messages;
    S.busy = "send"; S.notice = null; render();
    var res = await call("POST", "/curation/discussion", { qid: S.qid, model: S.model, lang: root.ContributionsI18n ? root.ContributionsI18n.lang() : "de", messages: history(turns) });
    S.busy = "";
    var choice = res.status === 200 && res.json && res.json.choices && res.json.choices[0];
    var reply = choice && choice.message && typeof choice.message.content === "string" ? choice.message.content.trim() : "";
    if (reply) {
      var parsed = parseReply(reply, S.detail.question.scope);
      S.messages = turns.concat([{ role: "assistant", text: reply, prose: parsed.prose }]);
      if (parsed.draft) S.offer = parsed.draft;
      S.input = "";
      render();
    } else if (res.status === 200) {
      notice("discussion", { key: "cq.discussion.empty", action: "send", label: "cq.discussion.retry" });
    } else {
      notice("discussion", discussionHint(res.status, codeOf(res)));
    }
  }

  function reviewDecision() {
    var problem = decisionProblem(S.draft, S.detail.question);
    if (problem) { notice("decision", { key: problem }); return; }
    S.notice = null; S.confirming = true; render();
  }

  async function confirmCard() {
    var problem = cardProblem(S.draft, S.detail.question);
    if (problem) { notice("card", { key: problem }); return; }
    if (S.detail.gates.assessment_open) {
      S.assessment.answer = S.draft.answer;
      await saveAssessment();
      return;
    }
    S.busy = "decision"; S.notice = null; render();
    var res = await call("POST", "/curation/decision", cardPayload(S.qid, S.draft, S.detail.question));
    S.busy = "";
    if (res.status === 200 && res.json) {
      applyDetail(res.json);
      await resolveModel();
      render();
    } else if (codeOf(res) === "curation_already_decided") {
      await load();
      notice("card", { key: "cq.decision.taken" });
    } else {
      notice("card", { key: "cq.hint.failed", action: "confirm-card", label: "cq.discussion.retry" });
    }
  }

  async function confirmDecision() {
    if (!S.confirming) return;
    S.busy = "decision"; S.notice = null; render();
    var res = await call("POST", "/curation/decision", decisionPayload(S.qid, S.draft, S.detail.question));
    S.busy = "";
    if (res.status === 200 && res.json) {
      applyDetail(res.json);
      await resolveModel();
      render();
    } else if (codeOf(res) === "curation_already_decided") {
      await load();
      notice("assessment", { key: "cq.decision.taken" });
    } else {
      notice("decision", { key: "cq.hint.failed", action: "confirm-decision", label: "cq.discussion.retry" });
    }
  }

  // Abgemeldet oder ohne Rolle: der Hinweis der Seite; sonst der Hinweis im Bestätigungsschritt.
  function revokeRefused(res) {
    var hint = kit.revokeAccessHint(res);
    if (!hint) { notice("revoke", kit.revokeRefusal(res)); return; }
    S.hint = hint; S.phase = "hint"; render();
  }

  // Nach einer Rücknahme aus der Liste: Warteschlange und Antworten an Ort und Stelle neu, ohne Ladezustand; die
  // Meldung steht an der Zeile der Antwort und bekommt den Fokus, so bleiben Bildlauf und Fokus erhalten.
  async function refreshQueue(answerId) {
    await kit.loadQueue(call, S);
    notice("answers", { key: "cq.revoke.done", answerId: answerId });
    kit.focus(S.app, kit.noticeSelector(answerId));
  }

  async function confirmRevoke() {
    if (S.busy || !kit.revoking(S)) return;
    S.busy = "revoke"; S.notice = null; render();
    var res = await call("POST", "/curation/revoke", kit.revokePayload(S.revoking, S.revokingAnswer, S.revoke.reason));
    S.busy = "";
    if (res.status !== 200 || !res.json) { revokeRefused(res); return; }
    var shown = kit.revokeReset(S);
    if (!S.qid) { await refreshQueue(shown); return; }
    S.draft = kit.emptyDraft(); S.messages = []; S.offer = null; S.input = "";
    // Die Frage wird nicht mehr ausgeliefert: eigener Erfolgsstand ohne Karte, mit dem Weg zur Warteschlange.
    if (!res.json.question) { S.detail = null; S.hint = { key: "cq.revoke.doneGone" }; S.phase = "hint"; render(); return; }
    applyDetail(res.json);
    notice("question", { key: "cq.revoke.done" });
  }

  var ACTIONS = {
    reload: load, send: sendMessage, "save-assessment": saveAssessment, "confirm-decision": confirmDecision, "confirm-card": confirmCard, "review-decision": reviewDecision,
    "pick-answer": function (el) {
      var id = el.getAttribute("data-cq-answer") || "";
      S.draft.answer = id;
      S.assessment.answer = id;
      if (S.detail && S.detail.gates && S.detail.gates.assessment_open) saveAssessment();
      else render();
    },
    signin: function () { var a = access(); if (a && a.open) a.open("signin"); },
    quota: function () { var a = access(); if (a && a.open) a.open("request"); },
    role: function () { root.dispatchEvent(new root.CustomEvent("autodocs:request-role", { detail: { kind: "curator" } })); },
    restart: function () { S.messages = []; S.offer = null; S.input = ""; S.notice = null; render(); },
    "edit-decision": function () { S.confirming = false; S.notice = null; render(); },
    "revoke-start": function (el) { kit.revokeStart(S, el); render(); kit.focus(S.app, '[data-cq-field="revoke.reason"]'); },
    "revoke-confirm": confirmRevoke,
    "revoke-cancel": function () {
      var shown = kit.revokeReset(S); S.notice = null; render(); kit.focus(S.app, kit.startSelector(shown));
    },
    "take-draft": function () {
      var o = S.offer;
      S.draft.rule = o.rule;
      if (o.scope) S.draft.scope = o.scope;
      S.draft.condition = o.condition;
      S.notice = null;
      render();
    },
    "add-clause": function () { S.draft.clauses.push({ field: "", op: "", value: "" }); render(); },
    "remove-clause": function (el) { S.draft.clauses.splice(Number(el.getAttribute("data-cq-index")), 1); render(); }
  };

  function onClick(event) {
    var el = event.target.closest && event.target.closest("[data-cq-action]");
    if (!el || el.disabled) return;
    if (S.busy === "revoke") return;
    var act = ACTIONS[el.getAttribute("data-cq-action")];
    if (act) act(el);
  }

  function onPair(el) {
    var item = listedItems(S.detail.question)[Number(el.getAttribute("data-cq-pair"))];
    if (!item) return;
    var others = S.draft.pairs.filter(function (p) { return !samePair(p, item.pair); });
    S.draft.pairs = el.checked ? others.concat([item.pair]) : others;
  }

  function onInput(event) {
    var el = event.target, field = el.getAttribute && el.getAttribute("data-cq-field");
    if (el.hasAttribute && el.hasAttribute("data-cq-pair")) { onPair(el); return; }
    if (!field) return;
    var path = field.split(".");
    if (path[0] === "clause") S.draft.clauses[Number(path[1])][path[2]] = el.value;
    else if (field === "draft.generalise") {
      if (S.draft.generalise !== el.checked) { S.draft.generalise = el.checked; render(); }
    } else if (path.length === 2) S[path[0]][path[1]] = el.value;
    else S[field] = el.value;
  }

  function onAccessChange() {
    var a = access();
    if (!a) return;
    if (S.phase === "hint" && S.hint && S.hint.action === "signin") { a.idToken().then(function (tok) { if (tok) load(); }); return; }
    if (S.phase !== "question") return;
    var model = a.models ? currentModel(a) : "";
    if (model !== S.model) { S.model = model; render(); }
  }

  function applyTitle() {
    document.title = t("cq.title");
    var crumb = document.querySelector("[data-cq-crumb]");
    if (crumb) crumb.textContent = t("cq.title");
  }

  function start() {
    var app = document.querySelector("[data-curation-queue]");
    if (!app || S.app) return;
    S.app = app;
    S.qid = new URLSearchParams(root.location.search).get("qid") || "";
    applyTitle();
    app.addEventListener("click", onClick);
    app.addEventListener("input", onInput);
    app.addEventListener("change", onInput);
    root.addEventListener("autodocs:i18n-ready", function () { applyTitle(); render(); });
    root.addEventListener("aiaccess-change", onAccessChange);
    load();
  }

  return {
    start: start, modelViewVisible: modelViewVisible, discussionVisible: discussionVisible, parseReply: parseReply,
    decisionProblem: decisionProblem, decisionPayload: decisionPayload, cardProblem: cardProblem, cardPayload: cardPayload, discussionHint: discussionHint,
    queueHtml: queueHtml, answersHtml: kit.answersHtml, questionHtml: questionHtml, revokePayload: kit.revokePayload,
    appendContribution: appendContribution, currentModel: currentModel
  };
});
