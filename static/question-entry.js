/*
 * question-entry.js — Eintrag im Reiter „Fragen & Diskussionen“ des Versions-Explorers.
 *
 * 1. Verweise im Fragetext: Kennungen von Anforderungen (RS_HM_09256, SWS_…, PRS_…, TPS_…, ATR_…, ECUC_…, auch als
 *    Elementpfad AUTOSAR/FO/record/RS_HM_09256) und Dokumentnamen (AUTOSAR_RS_HealthMonitoring.pdf) werden
 *    deterministisch erkannt (tokenize) und als echte Links gesetzt, die ref-window.js im Schwebefenster öffnet
 *    (data-ref-window). Ziel einer Kennung ist die Datensatzansicht spec/record.html?id=…; Ziel eines Dokuments ist
 *    seine Dokumentseite laut Seitennavigation (seiten-nav/tree.json, Titel = Dokumentstamm), sonst der Reiter
 *    Dokumente des Explorers, gefiltert auf den Dateinamen. Der Text wird nur über Textknoten eingesetzt.
 * 2. KI-Dialog je Frage (mountChat): Eingabefeld direkt am Eintrag; Fragetext, Bezüge und Quelle gehen als Kontext
 *    mit (contextBlock). Weg zur KI über window.AiAccess (route: eigener Schlüssel/Kontingent → AiAccess.discuss,
 *    lokaler Dienst → POST /api/discuss). Ohne verbundene KI bleibt der Text im Feld; der Eintrag zeigt den Weg zum
 *    Verbinden (AiAccess.gate/chip). Entwurf und Verlauf je Frage überleben das Wechseln der Frage (sessionStorage).
 *
 * Alle sichtbaren Texte kommen vom Aufrufer (t, Katalog explorer_ui.json). Reine Funktionen sind unter Node prüfbar.
 */
"use strict";
// Blockbereich statt Fabrikfunktion: nichts gelangt außer der API in den globalen Namensraum.
{
  const root = typeof globalThis !== "undefined" ? globalThis : this;

  // ------------------------------------------------------------------ Verweise erkennen
  let ID_SRC = "(?:AP_|CP_|FO_)?(?:SWS|SRS|RS|PRS|TPS|ECUC|ATR|TR|EXP|CONC)_[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z][A-Za-z0-9]*){0,3}_\\d{4,5}";
  let PATH_SRC = "AUTOSAR\\/(?:AP|CP|FO|TC)\\/record\\/(" + ID_SRC + ")";
  let DOC_SRC = "[A-Za-z0-9][A-Za-z0-9_\\-]{1,120}\\.pdf";
  let ID_RE = new RegExp("^" + ID_SRC + "$");
  let DOC_RE = new RegExp("^" + DOC_SRC + "$");
  // Release-Parameter nur als sicheres Kurzwort durchreichen; Release-Formate kennt allein die Release-Achse.
  let SAFE_TOKEN_RE = /^[A-Za-z0-9._-]{1,32}$/;
  let PAGE_RE = /^[a-z0-9][a-z0-9_\-]*(?:\/[a-z0-9][a-z0-9_\-]*)*\.html$/i;
  let DOC_TITLE_RE = /^[A-Z]{2,5}_[A-Za-z0-9_]+$/;

  function tokenRe() {
    return new RegExp("(^|[^A-Za-z0-9_\\/\\-])(?:(" + PATH_SRC + ")|(" + DOC_SRC + ")|(" + ID_SRC + "))(?![A-Za-z0-9_])", "g");
  }
  // Text -> [{t: "text"|"req"|"doc", v: angezeigter Text, id?, doc?}]
  function tokenize(text) {
    var s = String(text == null ? "" : text), out = [], re = tokenRe(), m, last = 0;
    while ((m = re.exec(s))) {
      var start = m.index + m[1].length;
      if (start > last) out.push({ t: "text", v: s.slice(last, start) });
      if (m[2]) out.push({ t: "req", v: m[2], id: m[3] });
      else if (m[4]) out.push({ t: "doc", v: m[4], doc: m[4] });
      else out.push({ t: "req", v: m[5], id: m[5] });
      last = re.lastIndex;
    }
    if (last < s.length) out.push({ t: "text", v: s.slice(last) });
    return out;
  }
  // Verweise eines Texts ohne Doppelte, in Reihenfolge des Auftretens
  // Nachschlage-Objekte ohne Prototyp: Schlüssel wie „constructor“ treffen nichts Geerbtes.
  function dict() { return Object.create(null); }
  function own(obj, key) { return !!obj && Object.prototype.hasOwnProperty.call(obj, key); }
  function refsOf(text) {
    var seen = dict(), out = [];
    tokenize(text).forEach(function (tok) {
      if (tok.t === "text") return;
      var key = tok.t + ":" + (tok.id || tok.doc);
      if (seen[key]) return;
      seen[key] = true;
      out.push(tok.t === "req" ? { t: "req", id: tok.id } : { t: "doc", doc: tok.doc });
    });
    return out;
  }
  // Kennung aus einem Elementpfad (AUTOSAR/FO/record/RS_HM_09256) oder die Kennung selbst; sonst ""
  function recordIdOf(elementId) {
    var last = String(elementId || "").split("/").pop();
    return ID_RE.test(last) ? last : "";
  }

  // ------------------------------------------------------------------ Linkziele (relativ zum Sprachbaum)
  function recordHref(id, release) {
    if (!ID_RE.test(String(id || ""))) return "";
    var rel = release && SAFE_TOKEN_RE.test(String(release)) ? "&release=" + encodeURIComponent(release) : "";
    return "spec/record.html?id=" + encodeURIComponent(id) + rel;
  }
  function docKeys(doc) {
    var stem = String(doc || "").replace(/\.pdf$/i, "").replace(/^AUTOSAR_/i, "");
    var keys = [stem.toLowerCase()];
    var bare = stem.replace(/^(?:AP|CP|FO|TC)_/i, "");
    if (bare !== stem) keys.push(bare.toLowerCase());
    return keys;
  }
  // seiten-nav@1 -> {dokumentstamm (klein): Seitenpfad}; nur Seiten, deren Titel ein Dokumentstamm ist (RS_…, SWS_…)
  function navPages(tree) {
    if (!tree || tree.schema !== "seiten-nav@1") return {};
    return tree.pages && typeof tree.pages === "object" ? tree.pages : {};
  }
  function docTitle(pages, path) {
    var titel = pages[path] && pages[path].titel;
    if (typeof titel !== "string" || !DOC_TITLE_RE.test(titel)) return "";
    return PAGE_RE.test(path) ? titel.toLowerCase() : "";
  }
  function docIndex(tree) {
    var pages = navPages(tree), idx = dict();
    Object.keys(pages).forEach(function (path) {
      var key = docTitle(pages, path);
      if (key && !idx[key]) idx[key] = path;
    });
    return idx;
  }
  function docHref(doc, idx) {
    if (!DOC_RE.test(String(doc || ""))) return "";
    var keys = docKeys(doc);
    for (var i = 0; i < keys.length; i++) if (own(idx, keys[i])) return idx[keys[i]];
    return "versions.html?tab=doc&doc_q=" + encodeURIComponent(doc);
  }

  // ------------------------------------------------------------------ Text mit Links (DOM, nur Textknoten)
  function refLink(doc, tok, opts) {
    var a = doc.createElement("a");
    var isDoc = tok.t === "doc";
    a.className = "ve-qref " + (isDoc ? "ve-qref-doc" : "ve-qref-req");
    a.href = isDoc ? docHref(tok.doc, opts.docIndex || lastDocIndex) : recordHref(tok.id, opts.release);
    a.textContent = tok.v;
    a.setAttribute("data-ref-window", "");
    a.setAttribute("data-ref-title", isDoc ? tok.doc : tok.id);
    if (isDoc) a.setAttribute("data-ref-doc", tok.doc);
    var title = opts.t ? opts.t(isDoc ? "q_ref_title_doc" : "q_ref_title_req", isDoc ? { doc: tok.doc } : { id: tok.id }) : "";
    if (title) a.title = title;
    return a;
  }
  function renderText(container, text, opts) {
    opts = opts || {};
    var doc = container.ownerDocument;
    while (container.firstChild) container.removeChild(container.firstChild);
    tokenize(text).forEach(function (tok) {
      container.appendChild(tok.t === "text" ? doc.createTextNode(tok.v) : refLink(doc, tok, opts));
    });
    return container;
  }
  function upgradeDocLinks(scope, idx) {
    if (!scope || !idx) return;
    scope.querySelectorAll("a[data-ref-doc]").forEach(function (a) {
      var href = docHref(a.getAttribute("data-ref-doc"), idx);
      if (href) a.setAttribute("href", href);
    });
  }
  // Dokumentindex aus der Seitennavigation (dieselbe Adresse wie die Brotkrumen, also aus dem Browser-Cache)
  let docIndexPromise = null;
  let lastDocIndex = null;
  function navTreeUrl(rootPrefix) {
    var nav = root.document && root.document.querySelector("nav.crumbs[data-nav-tree-src]");
    var rel = (nav && nav.getAttribute("data-nav-tree-src")) || "seiten-nav/tree.json";
    try { return new URL(rel, new URL(rootPrefix || "../", root.location.href)).href; } catch (e) { return ""; }
  }
  function sameOrigin(url) {
    try { return new URL(url).origin === root.location.origin; } catch (e) { return false; }
  }
  function loadDocIndex(rootPrefix) {
    if (docIndexPromise) return docIndexPromise;
    var url = navTreeUrl(rootPrefix);
    if (typeof root.fetch !== "function" || !sameOrigin(url)) return Promise.resolve(null);
    docIndexPromise = root.fetch(url, { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (tree) { lastDocIndex = docIndex(tree); return lastDocIndex; })
      .catch(function () { docIndexPromise = null; return null; });
    return docIndexPromise;
  }

  // ------------------------------------------------------------------ Kontext für die KI
  function clip(text, max) {
    var s = String(text || "").replace(/\s+/g, " ").trim();
    return s.length > max ? s.slice(0, max - 1) + "…" : s;
  }
  function refLabel(r) { return r.t === "req" ? r.id : r.doc; }
  // q: {id, text, kind, status, platform, modules[], anchors[], assumption, rationale, explanation, source}
  function listText(list) { return (list || []).join(", "); }
  // Zeilen des Kontexts: [Katalogschlüssel, Wert]; leere Werte entfallen.
  function contextRows(q, t) {
    return [
      [t("q_ctx_facts"), [q.kind, q.status, q.platform].filter(Boolean).join(" · ")],
      [t("q_ctx_modules"), listText(q.modules)],
      [t("q_ctx_assumption"), clip(q.assumption, 800)],
      [t("q_ctx_rationale"), clip(q.rationale, 600)],
      [t("q_ctx_anchors"), listText(q.anchors)],
      [t("q_ctx_refs"), listText(refsOf(q.text).map(refLabel))],
      [t("q_ctx_answer"), clip(q.explanation, 800)],
      [t("q_ctx_source"), q.source || ""]
    ];
  }
  function contextLines(q, t) {
    var lines = [t("q_ctx_question", { id: q.id }) + " " + clip(q.text, 1500)];
    contextRows(q, t).forEach(function (row) { if (row[1]) lines.push(row[0] + " " + row[1]); });
    return lines;
  }
  function contextBlock(q, t) { return contextLines(q, t).join("\n"); }
  // Kontext im Format von discuss.js (packageContextFromFields: Kürzung, Schwärzung von Geheimnissen). Mit ctx
  // (question-context.js, Konzept F, F-10) gehen die eingeschlossenen Einträge, Budget und Antwortsprache mit.
  function discussContext(q, block, ctx) {
    var cited = refsOf(q.text).map(function (r) { return r.t === "req" ? { id: r.id } : { document: r.doc }; });
    var fields = { recordId: q.recordId || q.id, universe: q.universe || "", module: (q.modules || []).join(", "),
                   requirementText: block, citedReferences: cited, viewedRelease: q.release || "" };
    var d = root.AiDiscuss;
    if (ctx) return contextWithItems(d, fields, ctx);
    if (d && typeof d.packageContextFromFields === "function") return d.packageContextFromFields(fields);
    return { record_id: fields.recordId, universe: fields.universe, module: fields.module, requirement_text: block,
             cited_references: cited };
  }
  function contextWithItems(d, fields, ctx) {
    fields.items = ctx.enabled();
    fields.answerLang = ctx.lang;
    if (d && typeof d.packageContextFromFields === "function") return d.packageContextFromFields(fields, { budget: ctx.budget });
    return { record_id: fields.recordId, universe: fields.universe, module: fields.module, requirement_text: fields.requirementText,
             cited_references: fields.citedReferences, items: fields.items, budget: ctx.budget, answer_lang: ctx.lang };
  }
  // Block der eingeschlossenen Einträge (lokaler Weg, „Genauer Text“), sonst der bisherige Fragekontext.
  function sentBlock(opts) {
    return opts.context ? opts.context.block() : opts.block;
  }
  // Nachricht an die KI: bisheriger Dialog (gekürzt) und die neue Eingabe; mit withBlock auch der Fragekontext
  // (der lokale Dienst baut seinen Kontext selbst aus record_id und vertraut keinem mitgeschickten Text).
  function composeMessage(opts) {
    var parts = [];
    if (opts.withBlock && opts.block) parts.push(opts.block);
    var prev = (opts.history || []).slice(-6).map(function (m) {
      return opts.t("q_chat_turn", { who: opts.t(m.role === "user" ? "q_chat_you" : "q_chat_ai"), text: clip(m.text, 700) });
    });
    if (prev.length) parts.push(opts.t("q_chat_prev") + "\n" + prev.join("\n"));
    parts.push(String(opts.text || "").trim());
    return parts.join("\n\n");
  }

  // ------------------------------------------------------------------ Entwurf und Verlauf je Frage
  let chats = dict();
  let DRAFT = "ve-q-draft:";
  let THREAD = "ve-q-thread:";
  function store() { try { return root.sessionStorage || null; } catch (e) { return null; } }
  function readJson(key, fallback) {
    var s = store();
    try { var v = s && s.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function writeJson(key, value) {
    var s = store();
    try { if (s) s.setItem(key, JSON.stringify(value)); } catch (e) { /* Speicher voll oder gesperrt */ }
  }
  function chatState(qid) {
    if (!chats[qid]) chats[qid] = { messages: readJson(THREAD + qid, []), busy: false };
    return chats[qid];
  }
  function saveDraft(qid, text) { writeJson(DRAFT + qid, String(text || "")); }
  function loadDraft(qid) { var v = readJson(DRAFT + qid, ""); return typeof v === "string" ? v : ""; }
  function saveThread(qid, st) { writeJson(THREAD + qid, st.messages.slice(-20)); }

  // ------------------------------------------------------------------ KI-Wege
  function answerMeta(access, answer, route) {
    return typeof access.answerLabel === "function" ? access.answerLabel(answer, route) : "";
  }
  async function viaByok(access, route, req) {
    var answer = await access.discuss({ route: route, message: req.message, context: req.context, onDelta: req.onDelta });
    return { text: answer.reply, meta: answerMeta(access, answer, route) };
  }
  function localUrl(access) {
    return typeof access.localUrl === "function" ? access.localUrl("/api/discuss") : "/api/discuss";
  }
  // Nachricht an den lokalen Dienst (serve.py /api/discuss, ohne Streaming): Kontext baut der Dienst aus record_id,
  // deshalb trägt die Nachricht den Fragekontext selbst.
  function localBody(route, req) {
    return JSON.stringify({ action: "chat", stream: false, record_id: req.recordId, message: req.messageWithBlock,
                            context: req.context, provider: route.cli || undefined, fallback: route.fallback || undefined });
  }
  async function responseJson(res) {
    try { return await res.json(); } catch (e) { return null; }
  }
  function localFailure(res, data) {
    var status = "HTTP " + res.status;
    if (!data) return status;
    if (!res.ok || data.ok === false) return data.error || status;
    return data.reply ? "" : status;
  }
  async function viaLocal(access, route, req) {
    var res = await root.fetch(localUrl(access), {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: localBody(route, req)
    });
    var data = await responseJson(res);
    var failure = localFailure(res, data);
    if (failure) throw new Error(failure);
    return { text: String(data.reply), meta: answerMeta(access, data, route) };
  }
  async function currentRoute() {
    var access = root.AiAccess;
    if (!access || typeof access.route !== "function") return { kind: "none", reason: "key" };
    try { return (await access.route()) || { kind: "none", reason: "key" }; } catch (e) { return { kind: "none", reason: "key" }; }
  }

  // ------------------------------------------------------------------ Dialog-Oberfläche
  function node(doc, tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function bubble(ui, role, text, opts) {
    var li = node(ui.doc, "li", "ve-q-msg ve-q-msg-" + role);
    li.appendChild(node(ui.doc, "span", "ve-q-msg-who", opts.t(role === "user" ? "q_chat_you" : "q_chat_ai")));
    var body = node(ui.doc, "div", "ve-q-msg-body");
    body.setAttribute("dir", "auto");
    li.appendChild(body);
    setBody(body, text, role, opts);
    ui.log.appendChild(li);
    ui.log.hidden = false;
    return li;
  }
  function setBody(body, text, role, opts) {
    if (role === "ai") renderText(body, text, opts);
    else body.textContent = text;
  }
  function addMeta(li, text) {
    if (text) li.appendChild(node(li.ownerDocument, "div", "ve-q-msg-meta", text));
  }
  function showConnect(ui, reason, opts) {
    var access = root.AiAccess;
    ui.note.textContent = "";
    ui.note.appendChild(node(ui.doc, "p", "ve-q-chat-warn", opts.t("q_chat_no_ai")));
    if (access && typeof access.gate === "function") {
      ui.note.appendChild(access.gate(reason));
    } else if (access && typeof access.open === "function") {
      var b = node(ui.doc, "button", "ve-linkbtn", opts.t("q_chat_connect"));
      b.type = "button";
      b.addEventListener("click", function () { access.open(); });
      ui.note.appendChild(b);
    }
    ui.note.hidden = false;
  }
  function clearNote(ui) { ui.note.textContent = ""; ui.note.hidden = true; }
  function restoreInput(ui, qid, text) {
    var cur = ui.input.value.trim();
    ui.input.value = cur ? text + "\n" + cur : text;
    saveDraft(qid, ui.input.value);
  }
  function request(st, text, opts) {
    var history = st.messages.slice(0, -1);
    var block = sentBlock(opts);
    return {
      recordId: opts.recordId || opts.qid, context: discussContext(opts.question, opts.block, opts.context),
      message: composeMessage({ t: opts.t, history: history, text: text, withBlock: false, block: block }),
      messageWithBlock: composeMessage({ t: opts.t, history: history, text: text, withBlock: true, block: block })
    };
  }
  async function exchange(ui, st, text, route, opts) {
    var access = root.AiAccess;
    st.messages.push({ role: "user", text: text });
    bubble(ui, "user", text, opts);
    var li = bubble(ui, "ai", opts.t("q_chat_wait"), opts);
    li.classList.add("is-pending");
    var body = li.querySelector(".ve-q-msg-body");
    var req = request(st, text, opts);
    req.onDelta = function (delta, all) { body.textContent = all; };
    try {
      var answer = route.kind === "byok" ? await viaByok(access, route, req) : await viaLocal(access, route, req);
      setBody(body, answer.text, "ai", opts);
      addMeta(li, answer.meta);
      addAdopt(li, answer.text, opts);
      st.messages.push({ role: "ai", text: answer.text });
    } catch (err) {
      st.messages.pop();
      li.classList.add("is-error");
      body.textContent = opts.t("q_chat_err", { e: String((err && err.message) || err) });
      restoreInput(ui, opts.qid, text);
    }
    li.classList.remove("is-pending");
    saveThread(opts.qid, st);
  }
  async function send(ui, opts) {
    var st = chatState(opts.qid);
    var text = ui.input.value.trim();
    if (!text) { ui.input.focus(); return; }
    if (st.busy) return;
    st.busy = true;
    ui.send.disabled = true;
    try {
      var route = await currentRoute();
      if (route.kind === "none") { showConnect(ui, route.reason, opts); return; }
      clearNote(ui);
      ui.input.value = "";
      saveDraft(opts.qid, "");
      await exchange(ui, st, text, route, opts);
    } finally {
      st.busy = false;
      ui.send.disabled = false;
    }
  }
  function buildForm(ui, opts) {
    var doc = ui.doc, inputId = "ve-q-chat-in-" + opts.qid;
    var form = node(doc, "form", "ve-q-chat-form");
    form.noValidate = true;
    var label = node(doc, "label", "ve-q-chat-label", opts.t("q_chat_label"));
    label.htmlFor = inputId;
    ui.input = node(doc, "textarea", "ve-q-chat-input");
    ui.input.id = inputId;
    ui.input.rows = 3;
    ui.input.maxLength = 4000;
    ui.input.placeholder = opts.t("q_chat_ph");
    ui.input.setAttribute("dir", "auto");
    ui.input.setAttribute("aria-describedby", inputId + "-ctx");
    var bar = node(doc, "div", "ve-q-chat-bar");
    ui.send = node(doc, "button", "ve-q-chat-send", opts.t("q_chat_send"));
    ui.send.type = "submit";
    bar.appendChild(ui.send);
    bar.appendChild(node(doc, "span", "ve-q-chat-hint", opts.t("q_chat_hint")));
    ui.route = node(doc, "span", "ve-q-chat-route");
    bar.appendChild(ui.route);
    form.appendChild(label);
    form.appendChild(ui.input);
    addMoreButton(bar, ui, opts);
    form.appendChild(bar);
    placeCtx(form, label, buildCtx(ui, opts, inputId + "-ctx"), opts);
    ui.note = node(doc, "div", "ve-q-chat-note");
    ui.note.setAttribute("role", "status");
    ui.note.hidden = true;
    form.appendChild(ui.note);
    return form;
  }
  // Konzept F, F-17: Voreinstellung „Weitere Deutungen vorschlagen“ (füllt das Eingabefeld) bei Fällen mit Entscheidung.
  function addMoreButton(bar, ui, opts) {
    if (!opts.onAdopt) return;
    var more = node(ui.doc, "button", "ve-linkbtn ve-q-more", opts.t("qi_more"));
    more.type = "button";
    more.addEventListener("click", function () { ui.input.value = opts.t("qi_more_prompt"); ui.input.focus(); });
    bar.appendChild(more);
  }
  // „Als Deutung übernehmen“ an einer KI-Antwort: der Text geht editierbar in „Eigene Deutung“.
  function addAdopt(li, text, opts) {
    if (!opts.onAdopt || !text) return;
    var b = node(li.ownerDocument, "button", "ve-linkbtn ve-q-adopt", opts.t("qi_adopt"));
    b.type = "button";
    b.addEventListener("click", function () { opts.onAdopt(text); });
    li.appendChild(b);
  }
  // Mit Kontext-Einträgen (Konzept F, F-10) steht die Abzeichenleiste über dem Eingabefeld; der genaue Text ist ihr
  // letztes Abzeichen. Ohne sie bleibt der bisherige Block „Was die KI sieht“ unter dem Feld.
  function placeCtx(form, label, box, opts) {
    if (opts.context) form.insertBefore(box, label);
    else form.appendChild(box);
  }
  function buildCtx(ui, opts, id) {
    if (opts.context) return opts.context.mount(ui.doc, id);
    var doc = ui.doc;
    var box = node(doc, "div", "ve-q-chat-ctx");
    var p = node(doc, "p", "", opts.t("q_chat_ctx_note"));
    p.id = id;
    box.appendChild(p);
    var det = node(doc, "details", "ve-q-chat-ctxbox");
    det.appendChild(node(doc, "summary", "", opts.t("q_chat_ctx_show")));
    det.appendChild(node(doc, "pre", "", opts.block));
    box.appendChild(det);
    return box;
  }
  function isSendKey(e) { return e.key === "Enter" && (e.ctrlKey || e.metaKey); }
  function bindForm(form, ui, opts) {
    form.addEventListener("submit", function (e) { e.preventDefault(); send(ui, opts); });
    ui.input.addEventListener("keydown", function (e) {
      if (isSendKey(e)) { e.preventDefault(); send(ui, opts); }
    });
    ui.input.addEventListener("input", function () { saveDraft(opts.qid, ui.input.value); });
    if (root.addEventListener) {
      root.addEventListener("aiaccess-change", function () { if (ui.note.isConnected) clearNote(ui); });
    }
  }
  function mountRoute(ui) {
    var access = root.AiAccess;
    if (access && typeof access.chip === "function") {
      try { ui.route.appendChild(access.chip()); } catch (e) { /* Kopfzeile zeigt den Zugang weiter */ }
    }
  }
  // host: leeres Element; opts: {qid, t, block, question, recordId, docIndex, release, context?} (context:
  // question-context.js, Abzeichen und strukturierte Einträge)
  function mountChat(host, opts) {
    var doc = host.ownerDocument;
    var ui = { doc: doc };
    host.textContent = "";
    var h = node(doc, "h3", "ve-q-chat-head", opts.t("q_chat_head"));
    h.id = "ve-q-chat-h-" + opts.qid;
    host.setAttribute("aria-labelledby", h.id);
    host.appendChild(h);
    ui.log = node(doc, "ol", "ve-q-chat-log");
    ui.log.setAttribute("role", "log");
    ui.log.setAttribute("aria-live", "polite");
    ui.log.hidden = true;
    host.appendChild(ui.log);
    var form = buildForm(ui, opts);
    host.appendChild(form);
    bindForm(form, ui, opts);
    mountRoute(ui);
    chatState(opts.qid).messages.forEach(function (m) { bubble(ui, m.role, m.text, opts); });
    ui.input.value = loadDraft(opts.qid);
    return ui;
  }

  const api = {
    tokenize: tokenize, refsOf: refsOf, recordIdOf: recordIdOf, recordHref: recordHref, docHref: docHref,
    docIndex: docIndex, docKeys: docKeys, renderText: renderText, upgradeDocLinks: upgradeDocLinks,
    loadDocIndex: loadDocIndex, contextBlock: contextBlock, discussContext: discussContext,
    composeMessage: composeMessage, mountChat: mountChat, send: send
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && typeof root === "object" && !root.VEQuestionEntry) root.VEQuestionEntry = api;
}
