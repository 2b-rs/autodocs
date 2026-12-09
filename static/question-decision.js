/*
 * question-decision.js — „Mögliche Deutungen“ eines Lückenfalls und die Entscheidung des Kurators (Konzept F, F-17;
 * Feedback des Eigentümers vom 04.12.2026: „da könnte die KI doch mehrere Deutungen vorschlagen und der Kurator müsste
 * sich nur noch eine aussuchen und eine Begründung angeben“).
 *
 * Deutungen (Detailfeld suggestions, F-14): KI-Vorschläge mit Modell und Datum, Regelhinweise getrennt als „Hinweis aus
 * den Daten“; Typbeschriftung (qi_type_*) und Satz aus Vorlagen (qi_tpl_*) in der Seitensprache, Zitate als englisches
 * Original mit Quelle, Notiz übersetzt (F-15) oder englisch mit der Marke „nicht übersetzt“ (Original der Übersetzung
 * im Tooltip). Übersetzte Notizen liegen je Sprache in 16 Teilen versions/explorer/fragen-notizen/<lang>/<nn>.json
 * (nn = FNV-1a-32(note_key) % 16, {"notes": {note_key: Text}}); ein fehlender Teil oder Schlüssel heißt „nicht
 * übersetzt“. Die Deutungen erscheinen sofort englisch, die Übersetzungen ersetzen sie danach. Entscheidung (nur Kurator
 * und Admin, Art gap/unclear): Optionsgruppe der Deutungen und „Eigene Deutung“ (Typ other, Freitext 3..600 wie
 * lib_question_decision.TEXT_MAX), Begründung Pflicht (3..4000), Senden als contribution@1 answer_question mit
 * body.outcome answered und body.decision.interpretation: gewählter Vorschlag {sid, type, params} (ein Vorschlag vom
 * Typ other zusätzlich mit text aus params.text bzw. note_en), eigene Deutung {type: other, text} ohne sid.
 * Bezug (seen): contribution@1 verlangt für kuratierung außer confirm/revert seen.fragment_sha256 oder seen.text_fp
 * (ContributionsCore.validate, lib_contributions._validate_seen). Die Fragen-Details tragen keinen Hash; der Bezug ist
 * darum seen.fragment_sha256 = SHA-256 (UTF-8, hex) des kanonischen Fragetexts info.text (englische Normalform, unabhängig
 * von der Seitensprache; ohne Text die Fragen-ID), Python: hashlib.sha256(text.encode()).hexdigest(). Neue Befunde ändern
 * den Text eines Falls und damit den Bezug. Ohne WebCrypto (kein sicherer Kontext, etwa die LAN-Vorschau über http)
 * rechnet sha256Hex denselben Hash in reinem JavaScript (UTF-8 wie TextEncoder, einzelne Surrogate als U+FFFD; Gleichheit
 * mit node:crypto prüft question_decision_sha256_check.mjs). Nur DOM-Knoten und textContent.
 *
 * VEQuestionDecision: mountInterpretations(host, info, {t, lang, base}), mountDecision(host, info, {t, submit(seed,
 * note), subject(info)}), adopt(text), interpretationText(interp, t), seed(info, choice, reason, subject) (ohne Bezug),
 * seen(info) -> Promise<{fragment_sha256}>, decisionSeed(info, choice, reason, subject) -> Promise<Beitrag mit Bezug>
 * (so sendet das Formular), sha256Hex(text), loadNotes(base, lang, info), applyNotes(host, notes). Vorsilbe qdec.
 */
"use strict";

/* global module */

var QDEC = { form: null, t: null };
var QDEC_TEXT_MAX = 600; // wie lib_question_decision.TEXT_MAX
var QDEC_REASON_MAX = 4000;

function qdecEl(tag, cls, text) {
  var el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = String(text);
  return el;
}

function qdecRange(params) {
  var from = params.from || "", to = params.to || "";
  return to && to !== from ? from + " – " + to : from;
}

var QDEC_PARAMS = ["after", "release", "id", "document"];

function qdecVars(p) {
  var vars = { range: qdecRange(p) };
  QDEC_PARAMS.forEach(function (name) { vars[name] = p[name] == null ? "" : String(p[name]); });
  return vars;
}

function qdecOwnText(item) {
  var p = item.params || {};
  return String([item.text, p.text, item.note_en].filter(Boolean)[0] || "");
}

// Satz einer Deutung aus der Vorlage des Typs; ohne Vorlage die Typbeschriftung.
function qdecSentence(item, t) {
  if (item.type === "other") return qdecOwnText(item);
  var key = "qi_tpl_" + item.type;
  var text = t(key, qdecVars(item.params || {}));
  return text === key ? t("qi_type_" + item.type) : text;
}

function qdecInterpretationText(interp, t) {
  return t("qi_type_" + interp.type) + ": " + qdecSentence(interp, t);
}

function qdecQuotes(item) {
  var ul = qdecEl("ul", "ve-qi-quotes");
  (item.quotes || []).forEach(function (q) {
    var li = qdecEl("li", "");
    var text = qdecEl("q", "", q.text);
    text.setAttribute("lang", "en");
    text.setAttribute("dir", "ltr");
    li.appendChild(text);
    li.appendChild(document.createTextNode(" (" + (q.source || "") + ")"));
    ul.appendChild(li);
  });
  return ul;
}

// Notiz zuerst englisch; auf einer nicht englischen Seite mit der Marke, bis applyNotes die Übersetzung einsetzt.
function qdecNote(item, deps) {
  if (!item.note_en) return null;
  var p = qdecEl("p", "ve-qi-note");
  if (item.note_key) p.setAttribute("data-note-key", item.note_key);
  p.setAttribute("lang", "en");
  p.appendChild(qdecEl("span", "ve-qi-note-text", item.note_en));
  if (deps.lang !== "en") p.appendChild(qdecEl("span", "ve-qi-mark", " " + deps.t("qi_untranslated")));
  return p;
}

var QDEC_PARTS = 16;
var QDEC_NOTE_PARTS = {};

function qdecFnv(text) {
  var h = 0x811c9dc5;
  for (var i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function qdecPartUrl(base, lang, key) {
  var n = qdecFnv(key) % QDEC_PARTS;
  return base + "versions/explorer/fragen-notizen/" + lang + "/" + (n < 10 ? "0" : "") + n + ".json";
}

function qdecPartNotes(doc) {
  return doc && doc.notes ? doc.notes : {};
}

function qdecPartJson(res) {
  return res.ok ? res.json().then(qdecPartNotes) : {};
}

function qdecEmpty() {
  return {};
}

function qdecFetchPart(url) {
  if (!QDEC_NOTE_PARTS[url]) QDEC_NOTE_PARTS[url] = fetch(url).then(qdecPartJson).catch(qdecEmpty);
  return QDEC_NOTE_PARTS[url];
}

function qdecNoteKeys(info) {
  return qdecList(info).map(function (s) { return s.note_en ? s.note_key : ""; }).filter(Boolean);
}

// Übersetzte Notizen der Seitensprache (F-15) als {note_key: Text}; Englisch braucht keine.
function qdecLoadNotes(base, lang, info) {
  var keys = lang === "en" ? [] : qdecNoteKeys(info);
  if (!keys.length) return Promise.resolve({});
  return Promise.all(keys.map(function (key) { return qdecFetchPart(qdecPartUrl(base || "", lang, key)); })).then(function (parts) {
    var out = {};
    keys.forEach(function (key, i) { if (parts[i][key]) out[key] = String(parts[i][key]); });
    return out;
  });
}

// Übersetzung einsetzen: Text in der Seitensprache, das englische Original im Tooltip, Marke entfällt.
function qdecApplyNote(p, text) {
  var span = p.querySelector(".ve-qi-note-text"), mark = p.querySelector(".ve-qi-mark");
  p.title = span.textContent;
  span.textContent = text;
  p.removeAttribute("lang");
  span.setAttribute("dir", "auto");
  if (mark) mark.remove();
}

function qdecApplyNotes(host, notes) {
  host.querySelectorAll(".ve-qi-note[data-note-key]").forEach(function (p) {
    var text = notes[p.getAttribute("data-note-key")];
    if (text) qdecApplyNote(p, text);
  });
  return host;
}

function qdecSource(item, t) {
  if (item.source === "rule") return t("qi_rule");
  return t("qi_ai", { model: item.model || "–", date: item.date || "–" });
}

function qdecItem(item, deps) {
  var t = deps.t, li = qdecEl("li", "ve-qi-item ve-qi-" + (item.source || "model"));
  var head = qdecEl("p", "ve-qi-head");
  head.appendChild(qdecEl("strong", "", (item.sid ? item.sid + " " : "") + t("qi_type_" + item.type)));
  head.appendChild(qdecEl("span", "ve-qi-src", qdecSource(item, t)));
  li.appendChild(head);
  li.appendChild(qdecEl("p", "ve-qi-text", qdecSentence(item, t)));
  if ((item.quotes || []).length) li.appendChild(qdecQuotes(item));
  var note = qdecNote(item, deps);
  if (note) li.appendChild(note);
  return li;
}

function qdecList(info) {
  return info.suggestions || (info.case || {}).suggestions || [];
}

function qdecMountInterpretations(host, info, deps) {
  var list = qdecList(info);
  var empty = !list.length && !info.suggestions_gap;
  if (!host || empty) return null;
  host.textContent = "";
  host.appendChild(qdecEl("h3", "", deps.t("qi_head")));
  if (info.suggestions_gap) host.appendChild(qdecEl("p", "ve-muted ve-qi-gap gap", deps.t("qi_gap")));
  var ol = qdecEl("ol", "ve-qi-list");
  list.forEach(function (item) { ol.appendChild(qdecItem(item, deps)); });
  host.appendChild(ol);
  host.hidden = false;
  if (deps.base != null) qdecLoadNotes(deps.base, deps.lang, info).then(function (notes) { qdecApplyNotes(host, notes); });
  return host;
}

// Eigene Deutung ohne sid (Freitext); ein gewählter Vorschlag behält sid und params, ein Vorschlag other bringt seinen
// Text mit, den der Import für other verlangt.
function qdecInterp(choice) {
  if (!choice.sid) return { type: "other", text: choice.text };
  var interp = { sid: choice.sid, type: choice.type, params: choice.params || {} };
  if (choice.type === "other") interp.text = qdecOwnText(choice).trim().slice(0, QDEC_TEXT_MAX);
  return interp;
}

// Beitrag des Kurators: Antwort mit der gewählten oder eigenen Deutung und der Begründung (ohne Bezug, siehe decisionSeed).
function qdecSeed(info, choice, reason, subject) {
  var interp = qdecInterp(choice);
  return { kind: "kuratierung", action: "answer_question", subject: subject,
           body: { outcome: "answered", text: reason, decision: { interpretation: interp } } };
}

function qdecHex(buf) {
  return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
}

function qdecSeenOf(buf) {
  return { fragment_sha256: qdecHex(buf) };
}

// SHA-256 in reinem JavaScript für Seiten ohne WebCrypto (crypto.subtle gibt es nur im sicheren Kontext).
var QDEC_SHA_H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
var QDEC_SHA_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];

function qdecUtf8Push(out, c) {
  if (c < 0x80) out.push(c);
  else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
  else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
  else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
}

// UTF-8 wie TextEncoder: Surrogatpaare als ein Zeichen, einzelne Surrogate als U+FFFD.
function qdecUtf8(text) {
  var out = [];
  for (var i = 0; i < text.length; i++) {
    var c = text.codePointAt(i);
    if (c > 0xffff) i++;
    else if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
    qdecUtf8Push(out, c);
  }
  return out;
}

// Nachricht als 32-Bit-Wörter (big-endian) mit 0x80, Nullen und der Bitlänge als 64-Bit-Zahl am Ende.
function qdecShaWords(bytes) {
  var n = bytes.length, words = new Int32Array(((n + 72) >> 6) << 4);
  for (var i = 0; i < n; i++) words[i >> 2] |= bytes[i] << (24 - (i & 3) * 8);
  words[n >> 2] |= 0x80 << (24 - (n & 3) * 8);
  words[words.length - 2] = Math.floor(n / 0x20000000);
  words[words.length - 1] = n * 8;
  return words;
}

function qdecRotr(x, n) {
  return (x >>> n) | (x << (32 - n));
}

function qdecShaSchedule(words, off) {
  var m = new Int32Array(64);
  for (var i = 0; i < 64; i++) {
    if (i < 16) { m[i] = words[off + i]; continue; }
    var a = m[i - 15], b = m[i - 2];
    m[i] = m[i - 16] + (qdecRotr(a, 7) ^ qdecRotr(a, 18) ^ (a >>> 3)) + m[i - 7] + (qdecRotr(b, 17) ^ qdecRotr(b, 19) ^ (b >>> 10));
  }
  return m;
}

// 64 Runden eines Blocks; s = [a, b, c, d, e, f, g, h], danach h += s.
function qdecShaRounds(h, m) {
  var s = h.slice();
  for (var i = 0; i < 64; i++) {
    var a = s[0], e = s[4];
    var t1 = s[7] + (qdecRotr(e, 6) ^ qdecRotr(e, 11) ^ qdecRotr(e, 25)) + ((e & s[5]) ^ (~e & s[6])) + QDEC_SHA_K[i] + m[i] | 0;
    var t2 = (qdecRotr(a, 2) ^ qdecRotr(a, 13) ^ qdecRotr(a, 22)) + ((a & s[1]) ^ (a & s[2]) ^ (s[1] & s[2])) | 0;
    s.pop();
    s.unshift(t1 + t2 | 0);
    s[4] = s[4] + t1 | 0;
  }
  for (i = 0; i < 8; i++) h[i] = h[i] + s[i] | 0;
}

function qdecSha256Hex(text) {
  var words = qdecShaWords(qdecUtf8(String(text))), h = QDEC_SHA_H0.slice();
  for (var off = 0; off < words.length; off += 16) qdecShaRounds(h, qdecShaSchedule(words, off));
  return h.map(function (x) { return ("0000000" + (x >>> 0).toString(16)).slice(-8); }).join("");
}

function qdecLocalSeen(text) {
  return { fragment_sha256: qdecSha256Hex(text) };
}

function qdecDigest(subtle, text) {
  return new Promise(function (resolve) { resolve(subtle.digest("SHA-256", new TextEncoder().encode(text))); });
}

// Bezug der Entscheidung (Kopf): SHA-256 des kanonischen Fragetexts; WebCrypto im sicheren Kontext, sonst (und wenn
// WebCrypto scheitert) derselbe Hash aus qdecSha256Hex.
function qdecSeen(info) {
  var text = String(info.text || info.id || ""), local = qdecLocalSeen.bind(null, text);
  var subtle = typeof crypto !== "undefined" && crypto.subtle;
  if (!subtle || typeof TextEncoder === "undefined") return Promise.resolve().then(local);
  return qdecDigest(subtle, text).then(qdecSeenOf, local);
}

// So sendet das Formular: Beitrag mit Bezug (seen) der entschiedenen Frage.
function qdecDecisionSeed(info, choice, reason, subject) {
  return qdecSeen(info).then(function (seen) { return Object.assign(qdecSeed(info, choice, reason, subject), { seen: seen }); });
}

function qdecOption(name, value, label, checked) {
  var row = qdecEl("label", "ve-qd-opt");
  var input = qdecEl("input", "");
  input.type = "radio";
  input.name = name;
  input.value = value;
  input.checked = !!checked;
  row.appendChild(input);
  row.appendChild(qdecEl("span", "", label));
  return row;
}

function qdecChoice(form, list) {
  var picked = form.querySelector("input[type=radio]:checked");
  if (!picked) return null;
  if (picked.value === "other") return { type: "other", text: form.querySelector(".ve-qd-own").value.trim() };
  return list.filter(function (s) { return s.sid === picked.value; })[0] || null;
}

function qdecOwnLong(t) {
  return t("qi_own_long", { n: QDEC_TEXT_MAX });
}

function qdecOwnProblem(text, t) {
  if (text.length > QDEC_TEXT_MAX) return qdecOwnLong(t);
  return text.length < 3 ? t("qi_pick_missing") : "";
}

// Fehlertext der Wahl (leer = gültig): eigene Deutung 3..600 Zeichen, ein Vorschlag other braucht einen Text.
function qdecChoiceProblem(choice, t) {
  if (!choice) return t("qi_pick_missing");
  if (!choice.sid) return qdecOwnProblem(choice.text, t);
  var textless = choice.type === "other" && !qdecOwnText(choice).trim();
  return textless ? t("qi_pick_missing") : "";
}

function qdecValid(choice, reason, t) {
  var problem = qdecChoiceProblem(choice, t);
  if (problem) return problem;
  var size = reason.length;
  return size < 3 || size > QDEC_REASON_MAX ? t("qi_reason_missing") : "";
}

function qdecTextarea(cls, label, placeholder, max) {
  var wrap = qdecEl("label", "ve-qd-field");
  wrap.appendChild(qdecEl("span", "", label));
  var area = qdecEl("textarea", cls);
  area.rows = 3;
  area.maxLength = max;
  area.placeholder = placeholder;
  area.setAttribute("dir", "auto");
  wrap.appendChild(area);
  return wrap;
}

function qdecFields(form, info, list, t) {
  var group = qdecEl("fieldset", "ve-qd-group");
  group.appendChild(qdecEl("legend", "", t("qi_decide_head")));
  list.forEach(function (s, i) { group.appendChild(qdecOption("qd-" + info.id, s.sid, s.sid + " " + qdecSentence(s, t), i === 0)); });
  group.appendChild(qdecOption("qd-" + info.id, "other", t("qi_own"), !list.length));
  form.appendChild(group);
  form.appendChild(qdecTextarea("ve-qd-own", t("qi_own"), t("qi_own_ph"), QDEC_TEXT_MAX));
  form.appendChild(qdecTextarea("ve-qd-reason", t("qi_reason"), t("qi_reason_ph"), QDEC_REASON_MAX));
}

function qdecDecidable(info) {
  return info.kind === "gap" || info.kind === "unclear";
}

function qdecMountDecision(host, info, deps) {
  if (!host || !qdecDecidable(info)) return null;
  var t = deps.t, list = qdecList(info);
  var form = qdecEl("form", "ve-qd");
  form.noValidate = true;
  qdecFields(form, info, list, t);
  var send = qdecEl("button", "ve-qa-send", t("qi_send"));
  send.type = "submit";
  form.appendChild(send);
  var note = qdecEl("div", "ve-qd-note");
  note.setAttribute("role", "status");
  form.appendChild(note);
  form.addEventListener("submit", function (e) { e.preventDefault(); qdecSubmit(form, info, list, deps, note); });
  host.appendChild(form);
  QDEC.form = form;
  QDEC.t = t;
  return form;
}

function qdecSubmit(form, info, list, deps, note) {
  var choice = qdecChoice(form, list), reason = form.querySelector(".ve-qd-reason").value.trim();
  var problem = qdecValid(choice, reason, deps.t);
  note.textContent = problem;
  if (problem) return;
  qdecDecisionSeed(info, choice, reason, deps.subject(info)).then(function (seed) { deps.submit(seed, note); });
}

// „Als Deutung übernehmen“ aus dem KI-Dialog: Text editierbar in „Eigene Deutung“, gekürzt auf 600 Zeichen mit Hinweis.
function qdecAdopt(text) {
  var form = QDEC.form;
  if (!form || !form.isConnected) return false;
  var own = form.querySelector('input[value="other"]');
  if (own) own.checked = true;
  var full = String(text || ""), area = form.querySelector(".ve-qd-own");
  area.value = full.slice(0, QDEC_TEXT_MAX);
  form.querySelector(".ve-qd-note").textContent = full.length > QDEC_TEXT_MAX ? qdecOwnLong(QDEC.t) : "";
  area.focus();
  return true;
}

var VEQuestionDecision = {
  mountInterpretations: qdecMountInterpretations, mountDecision: qdecMountDecision, adopt: qdecAdopt,
  interpretationText: qdecInterpretationText, sentence: qdecSentence, seed: qdecSeed, seen: qdecSeen,
  decisionSeed: qdecDecisionSeed, sha256Hex: qdecSha256Hex, loadNotes: qdecLoadNotes, applyNotes: qdecApplyNotes,
  notePart: qdecPartUrl
};
if (typeof globalThis !== "undefined") globalThis.VEQuestionDecision = VEQuestionDecision;
if (typeof module === "object" && module.exports) module.exports = VEQuestionDecision;
