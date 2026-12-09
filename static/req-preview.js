/*
 * req-preview.js — Wortlaut einer Anforderung als Schwebefeld (Konzept D, Karte D-7).
 *
 * Gemeinsamer Baustein für KI-Leitfäden (bisher installRequirementPreviews in ns-index.js) und Dokumentseiten.
 * Auslöser: a.spec-record-ref[data-req] in Leitfäden (.ai, .ai-guide-container, details[data-fold^='guide']) und in
 * [data-req-preview] (Anforderungstabelle der Dokumentseiten, lib_document_page); dort zeigt auch die Auszugszelle den
 * Wortlaut der Kennung ihrer Zeile. Die Kennung bleibt ein normaler Link; Zeigen oder Fokussieren öffnet das Feld
 * (static/tip-box.js), Esc schließt.
 *
 * Release: #release= (Achsenschlüssel) wird über ReleaseAxis.resolve mit dem Namensraum des Schlüssels auf die
 * Fassung abgebildet (Regel wie nsxHgPageRelease); ein Auslöser mit data-req-release nennt sein Release selbst (Explorer,
 * „Bezieht sich auf“ eines Lückenfalls: je Spalte bzw. Release-Eintrag, Konzept F, Integration 1205). Fehlt die Kennung im gewählten Release, steht „In {rel} nicht
 * enthalten“ über der nächstgelegenen Fassung; nie still der Wortlaut eines anderen Release. Kopf: nackte Kennung (Link
 * auf die Datensatzseite der gezeigten Fassung, dok-verweise-1207) ·
 * Namensraum · Release.
 *
 * Daten sind Daten: übersetztes HTML geht nur inert durch DOMParser (textContent); kein innerHTML. Der Baustein lädt
 * kshard.js, ns-history.js, spec-text-i18n.js und tip-box.js bei Bedarf selbst. Vorabruf auf Dokumentseiten: im
 * Leerlauf höchstens zwei versions/data-Pakete (erste und letzte Kennung der Tabelle), versions/einheiten erst beim
 * ersten Zeigen.
 */
(function (win) {
  "use strict";
  if (!win || !win.document || win.ReqPreview) return;
  var doc = win.document;
  var SCRIPT = doc.currentScript && doc.currentScript.src ? doc.currentScript.src : "";
  var SITE_ROOT = SCRIPT.replace(/static\/req-preview\.js(?:[?#].*)?$/, "");
  var GUIDE = [".ai", ".ai-guide-container", "details[data-fold^='guide']"].map(function (s) {
    return s + " a.spec-record-ref[data-req]";
  }).join(", ");
  var DOCS = "[data-req-preview] a.spec-record-ref[data-req], table[data-req-preview] > tbody > tr > td:nth-child(2)";
  var FALLBACK = {
    "dp.no_wording": "Wording not available",
    "dp.not_in": "Not included in {rel}",
    "dp.summary_tag": "AI",
    "dp.summary_note": "AI summary (machine-generated) \u00b7 {model} \u00b7 {date}",
    "dp.record_open": "Open specification record: {id} ({rel})"
  };
  var loaders = {}, records = {}, family = null, summaryFamilies = {}, summaryPacks = {}, installed = false, stopped = false;

  // ---------------------------------------------------------------- Nachladen

  function loadScript(name, ready) {
    if (ready()) return Promise.resolve(true);
    if (!loaders[name]) {
      loaders[name] = new Promise(function (done) {
        var sc = doc.createElement("script");
        sc.src = SITE_ROOT + "static/" + name;
        sc.onload = function () { done(!!ready()); };
        sc.onerror = function () { delete loaders[name]; done(false); };
        (doc.head || doc.documentElement).appendChild(sc);
      });
    }
    return loaders[name];
  }
  function loadKShard() {
    return loadScript("kshard.js", function () { return !!win.KShard; }).then(function (ok) {
      if (!ok) throw new Error("Lücke: kshard.js");
      return win.KShard;
    });
  }
  function historyKit() {
    return loadScript("ns-history.js", function () { return !!win.NsxHistory; }).then(function () {
      return win.NsxHistory || null;
    });
  }
  // spec-text-i18n.js: ein vorhandenes Kopf-Skript wird genutzt (Dokumentseiten), sonst eines nachgeladen.
  var specTextReady = null;
  function loadSpecText() {
    if (win.SpecTextI18n) return Promise.resolve(win.SpecTextI18n);
    if (!specTextReady) {
      specTextReady = new Promise(function (resolve) {
        var sc = doc.querySelector('script[data-nsx-spec-text-i18n], script[src$="static/spec-text-i18n.js"], ' +
          'script[src*="static/spec-text-i18n.js?"]');
        if (!sc) {
          sc = doc.createElement("script");
          sc.src = SITE_ROOT + "static/spec-text-i18n.js";
          (doc.head || doc.documentElement).appendChild(sc);
        }
        sc.setAttribute("data-nsx-spec-text-i18n", "1");
        function done() { resolve(win.SpecTextI18n || null); }
        if (win.SpecTextI18n) done();
        sc.addEventListener("load", done, { once: true });
        sc.addEventListener("error", done, { once: true });
      });
    }
    return specTextReady;
  }

  // ---------------------------------------------------------------- Datensatz

  // Groß-/Kleinschreibung im Dateinamen (wie export_versions: <stamm>~<maske> bei Kennungen, die sich nur darin unterscheiden)
  function caseMask(id) {
    var out = "", value = 0, count = 0;
    String(id).split("").forEach(function (ch) {
      if (!/[A-Za-z]/.test(ch)) return;
      value = value * 2 + (/[A-Z]/.test(ch) ? 1 : 0);
      count += 1;
      if (count === 4) { out += value.toString(16); value = 0; count = 0; }
    });
    if (count) out += (value << (4 - count)).toString(16);
    return out || "0";
  }
  function bare(id) { return String(id).split("@")[0]; }
  function recordJson(stem) {
    return loadKShard().then(function (api) {
      if (!family) family = api.open(SITE_ROOT + "versions/data/");
      return family.getText(stem + ".json");
    }).then(function (text) { return JSON.parse(text); }).catch(function (err) {
      warnGap(stem, err);
      throw err;
    });
  }
  function warnGap(stem, err) {
    var msg = String(err && err.message || "");
    if (win.console && /^Lücke/.test(msg)) win.console.warn("req-preview: " + msg + " (" + stem + ")");
  }
  // Nur die Schreibung weicht ab (anderer Datensatz derselben Kennung in anderer Groß-/Kleinschreibung).
  function caseVariant(own, want) { return own !== want && own.toLowerCase() === want.toLowerCase(); }
  function checkCase(id, data) {
    var own = String(data && data.canonical_id || "").split("/").pop();
    if (own && caseVariant(own, bare(id))) throw new Error("case variant");
    return data;
  }
  function getJson(id) {
    if (records[id]) return records[id];
    var stem = String(id).replace(/[^A-Za-z0-9_.\-]/g, "_");
    records[id] = recordJson(stem).then(function (data) { return checkCase(id, data); }).catch(function () {
      return recordJson(stem + "~" + caseMask(bare(id)));
    });
    records[id].catch(function () { delete records[id]; });
    return records[id];
  }
  // Fehlt die Familie (optionaler Schritt nicht gelaufen), wird ihr Index je Sprache nur einmal angefragt, nicht je Tooltip.
  function summaryFamily(l) {
    if (!summaryFamilies[l]) {
      summaryFamilies[l] = loadKShard().then(function (api) {
        var fam = api.open(SITE_ROOT + "versions/kurzfassungen/" + l + "/");
        return fam.index().then(function () { return fam; }, function () { return null; });
      }).catch(function () { return null; });
    }
    return summaryFamilies[l];
  }
  function summaryPack(l, stem) {
    var key = l + "\0" + stem;
    if (!summaryPacks[key]) {
      summaryPacks[key] = summaryFamily(l).then(function (fam) {
        return fam ? fam.getText(stem + ".json") : Promise.reject(new Error("keine Kurzfassungen"));
      }).then(function (text) { return JSON.parse(text); }).catch(function () { return null; });
    }
    return summaryPacks[key];
  }
  function extractSummary(docData, textKey, l) {
    if (!docData) return null;
    var entries = docData.s;
    if (!entries) return null;
    if (!Object.prototype.hasOwnProperty.call(entries, textKey)) return null;
    return { triplet: entries[textKey], p: docData.p || [], lang: l };
  }
  function lookupSummary(l, id, textKey) {
    if (!textKey) return Promise.resolve(null);
    var stem = String(id).replace(/[^A-Za-z0-9_.\-]/g, "_");
    var masked = stem + "~" + caseMask(bare(id));
    return summaryPack(l, stem).then(function (docData) {
      var hit = extractSummary(docData, textKey, l);
      if (hit || masked === stem) return hit;
      return summaryPack(l, masked).then(function (alt) {
        return extractSummary(alt, textKey, l);
      });
    });
  }
  function summaryFor(id, textKey) {
    if (!textKey) return Promise.resolve(null);
    var pageLang = lang();
    return lookupSummary(pageLang, id, textKey).then(function (hit) {
      if (hit || pageLang === "en") return hit;
      return lookupSummary("en", id, textKey);
    });
  }

  // ---------------------------------------------------------------- Release

  function currentRelease() {
    var h = (win.location.hash || "").replace(/^#/, "");
    try { h = decodeURIComponent(h); } catch (e) { /* unkodiert */ }
    var m = /(?:^|&)release=([^&]*)/.exec(h) || /[?&]release=([^&#]+)/.exec(win.location.search || "");
    return m ? String(m[1]).trim() : "";
  }
  function axisApi() { var A = win.ReleaseAxis; return A && A.resolve ? A : null; }
  function axisRow(tag, ns) {
    var A = axisApi();
    if (!A || !tag) return null;
    return (ns ? A.resolve(tag, ns) : null) || A.resolve(tag);
  }
  function axisKey(tag, ns) { var row = axisRow(tag, ns); return row ? row.key : String(tag || ""); }
  function distance(v, target, ns) {
    var row = axisRow(v.release, ns);
    if (!row || target == null) return Infinity;
    return Math.abs(row.ordinal - target) + (row.ordinal > target ? 0.5 : 0);
  }
  function hasText(v) {
    if (!v || v.text_captured === false) return false;
    return (typeof v.content === "string" && v.content !== "") || v.w != null;
  }
  function nearest(captured, rel, ns) {
    var row = axisRow(rel, ns), target = row ? row.ordinal : null, best = captured[captured.length - 1], dist = Infinity;
    captured.forEach(function (v) {
      var d = distance(v, target, ns);
      if (d < dist) { dist = d; best = v; }
    });
    return best;
  }
  /** Fassung für das gewählte Release: {version, missing}; missing nennt ein Release ohne Fassung. Ohne Wortlaut null. */
  function pick(data, rel, ns) {
    var captured = (data && data.versions || []).filter(hasText);
    if (!captured.length) return null;
    if (!rel) return { version: captured[captured.length - 1], missing: "" };
    var key = axisKey(rel, ns), exact = captured.filter(function (v) { return axisKey(v.release, ns) === key; });
    if (exact.length) return { version: exact[exact.length - 1], missing: "" };
    return { version: nearest(captured, rel, ns), missing: rel };
  }

  // ---------------------------------------------------------------- Texte

  function format(text, args) {
    return String(text).replace(/\{(\w+)\}/g, function (m, k) { return args && args[k] != null ? args[k] : m; });
  }
  function uiText(key, args) {
    var shell = win.AutodocsSiteShell;
    if (!shell || !shell.loadUiCatalog) return Promise.resolve(format(FALLBACK[key], args));
    return shell.loadUiCatalog(doc).then(function (cat) {
      var val = shell.resolveUi(cat, key, args || {});
      return val != null ? val : format(FALLBACK[key], args);
    }).catch(function () {
      return format(FALLBACK[key], args);
    });
  }
  function lang() { return String(doc.documentElement.lang || "en").toLowerCase().split("-")[0]; }
  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  // Übersetztes HTML inert lesen: DOMParser lädt keine Bilder und führt keine Ereignisattribute aus.
  function plainText(html) {
    if (typeof win.DOMParser !== "function") return "";
    return new win.DOMParser().parseFromString(String(html || ""), "text/html").body.textContent || "";
  }

  // ---------------------------------------------------------------- Feld

  function refOf(trigger) {
    if (trigger.matches("a.spec-record-ref[data-req]")) return trigger;
    var row = trigger.closest("tr");
    return row ? row.querySelector("a.spec-record-ref[data-req]") : null;
  }
  function namespaceOf(a, id) {
    var own = a.getAttribute("data-req-ns"), at = String(id).split("@")[1];
    if (own || at) return own || at;
    var host = a.closest("[data-req-preview]");
    return host ? host.getAttribute("data-req-preview") || "" : "";
  }
  // Kopf: Die Kennung führt zur Datensatzseite der gezeigten Fassung (spec/record.html?id=…&release=<Store-Tag>,
  // dok-verweise-1207). Grundlage ist der Datensatzlink des Auslösers ohne ein angehängtes Release; ohne ihn bleibt die
  // Kennung Text. data-rec-release hält das Release gegen das Umschreiben auf das Seitenrelease (fold.js).
  function recordHref(a, rel) {
    var href = a.getAttribute("data-rel-orig") || a.getAttribute("href") || "", key = "";
    if (href.indexOf("spec/record.html") < 0) return "";
    try { key = new URL(href, doc.baseURI).searchParams.get("id") || ""; } catch (e) { return ""; }
    if (!key) return "";
    return href.split(/[?#]/)[0] + "?id=" + encodeURIComponent(key) + (rel ? "&release=" + encodeURIComponent(rel) : "");
  }
  function idNode(id, version, href) {
    var code = el("code", "", bare(id));
    if (!href) return code;
    var a = el("a", "req-preview-id"), rel = version.release || "";
    a.setAttribute("href", href);
    if (rel) a.setAttribute("data-rec-release", rel);
    a.appendChild(code);
    if (rel) {
      uiText("dp.record_open", { id: "\u2066" + bare(id) + "\u2069", rel: "\u2066" + rel + "\u2069" }).then(function (t) {
        a.setAttribute("title", t);
      });
    }
    return a;
  }
  function head(id, ns, version, href) {
    var h = el("div", "req-preview-head"), where = el("span", "req-preview-where");
    h.appendChild(idNode(id, version, href));
    if (ns) {
      where.appendChild(el("span", "req-preview-ns", ns));
      where.appendChild(doc.createTextNode(" · "));
    }
    where.appendChild(el("span", "req-preview-release", version.release || ""));
    h.appendChild(where);
    return h;
  }
  function wordingOf(version) {
    return historyKit().then(function (HK) {
      return HK && HK.wording ? HK.wording(SITE_ROOT, loadKShard).version(version) : version;
    });
  }
  function translate(id, version) {
    return loadSpecText().then(function (api) {
      var original = api ? api.decodeFully(api.shownContent(version)) : String(version.content || "");
      var lookup = api && version.text_key ? api.lookup(SITE_ROOT, lang(), bare(id), version.text_key) : Promise.resolve(null);
      return lookup.then(function (fields) { return { api: api, fields: fields, original: original }; });
    });
  }
  function sourceLine(api, translated, version) {
    var S = api ? api.strings(lang()) : { note: "Machine-translated", original_note: "Showing the original (English)" };
    var pdf = (version.meta && version.meta.source_pdf) || "Versions-Store";
    return el("p", "req-preview-source", (translated ? S.note : S.original_note) + " · " + pdf);
  }
  function gapLine(box) {
    return uiText("dp.no_wording").then(function (text) {
      box.textContent = "";
      box.appendChild(el("p", "req-preview-gap", text));
      relayout();
    });
  }
  function relayout() { if (win.TipBox) win.TipBox.place(); }
  function summaryTriplet(summary) {
    if (!summary) return null;
    var t = summary.triplet;
    if (!t || t.length < 2) return null;
    return t;
  }
  // Thema: Kurzbeschreibung \u2013 Abgrenzung. Die Trenner sind sprachneutral und gehören nicht in den Übersetzungskatalog:
  // Ein Katalogschlüssel dieser Form würde als allgemeine Vorlage auf jede Seite wirken.
  function summaryBody(t) {
    return (t[0] || "") + ": " + (t[1] || "") + (t[2] ? " \u2013 " + t[2] : "");
  }
  function summaryNotePromise(p) {
    if (!p) return Promise.resolve("");
    var model = p[0] || "";
    var date = p[1] || "";
    if (!model && !date) return Promise.resolve("");
    return uiText("dp.summary_note", { model: model, date: date });
  }
  function summaryTexts(summary) {
    var t = summaryTriplet(summary);
    if (!t) return Promise.resolve(null);
    return Promise.all([Promise.resolve(summaryBody(t)), uiText("dp.summary_tag"), summaryNotePromise(summary.p)]).then(function (got) {
      return { body: got[0], tag: got[1], note: got[2] };
    });
  }
  function summaryNode(summary, ui) {
    var p = el("p", "req-preview-summary");
    p.setAttribute("dir", "auto");
    if (summary.lang && summary.lang !== lang()) p.setAttribute("lang", summary.lang);
    if (ui.tag) p.appendChild(el("span", "req-preview-summary-tag", ui.tag));
    var body = el("span", "req-preview-summary-body", ui.body);
    body.setAttribute("dir", "auto");
    p.appendChild(body);
    var full = ui.tag ? ui.tag + ": " + ui.body : ui.body;
    p.setAttribute("aria-label", full);
    p.setAttribute("title", ui.note ? full + " \u00b7 " + ui.note : full);
    return p;
  }
  function render(box, ctx) {
    var tr = ctx.result.fields && ctx.result.fields.description;
    var text = tr ? plainText(tr.html) || ctx.result.original : ctx.result.original;
    box.textContent = "";
    box.appendChild(head(ctx.id, ctx.ns, ctx.version, recordHref(ctx.ref, ctx.version.release)));
    if (ctx.missing) box.appendChild(el("p", "req-preview-missing", ctx.missing));
    // Eigentümer: Die Kurzfassung steht unter dem Wortlaut. Das Feld wird so hoch wie nötig und scrollt erst am Rand; die Zeile bricht um und bleibt ungekürzt.
    box.appendChild(textNode(text));
    if (ctx.summaryUi) box.appendChild(summaryNode(ctx.summary, ctx.summaryUi));
    box.appendChild(sourceLine(ctx.result.api, !!tr, ctx.version));
    relayout();
  }
  // Wortlaut als Absatz; mit Codeblock (static/spec-code.js) als div mit pre.spec-code-block, Text unverändert
  function textNode(text) {
    var SC = win.SpecCode, code = SC && SC.segments(text).blocks.length > 0;
    var p = el(code ? "div" : "p", "req-preview-text", code ? "" : text);
    p.setAttribute("dir", "ltr");
    if (code) SC.fill(p, text);
    return p;
  }
  function missingText(picked) {
    return picked.missing ? uiText("dp.not_in", { rel: picked.missing }) : Promise.resolve("");
  }
  function releaseOf(a) { return a.getAttribute("data-req-release") || currentRelease(); }
  function fill(box, a, id, ns, data) {
    var picked = pick(data, releaseOf(a), ns), ctx = { id: id, ns: ns, ref: a };
    if (!picked) return gapLine(box);
    return Promise.all([
      wordingOf(picked.version),
      missingText(picked),
      loadScript("spec-code.js", function () { return !!win.SpecCode; }),
      summaryFor(id, picked.version.text_key)
    ]).then(function (got) {
      ctx.version = got[0];
      ctx.missing = got[1];
      ctx.summary = got[3];
      return Promise.all([translate(id, ctx.version), summaryTexts(ctx.summary)]);
    }).then(function (pair) {
      ctx.result = pair[0];
      ctx.summaryUi = pair[1];
      if (box.isConnected) render(box, ctx);
    });
  }
  function build(trigger) {
    // Zeile ohne Katalogeintrag (kein spec-record-ref): kein Feld (TipBox überspringt null) statt endloser Ladezeile
    var a = refOf(trigger);
    if (!a) return null;
    var box = el("div", "req-preview-body");
    var api = win.SpecTextI18n, heading = api ? api.strings(lang()).heading : "Specification Text";
    box.appendChild(el("p", "req-preview-loading", heading + " …"));
    var id = a.getAttribute("data-req") || "", ns = namespaceOf(a, id);
    getJson(id).then(function (data) { return fill(box, a, id, ns, data); }).catch(function (err) {
      if (win.console) win.console.warn("req-preview: Wortlaut nicht geladen (" + id + "): " + (err && err.message || err));
      return gapLine(box);
    });
    return box;
  }

  // ---------------------------------------------------------------- Änderung eines Eintrags (D-8)

  // Escapte Bausteine aus NsxHistory.diffDl inert lesen (DOMParser) und als Knoten übernehmen, ohne HTML-Zuweisung.
  function fromEscaped(html) {
    var body = new win.DOMParser().parseFromString(String(html || ""), "text/html").body, frag = doc.createDocumentFragment();
    while (body.firstChild) frag.appendChild(doc.adoptNode(body.firstChild));
    return frag;
  }
  function textOf(HK, v, id) { return v ? HK.wording(SITE_ROOT, loadKShard).text(v, id) : Promise.resolve(""); }
  function ltr(node) { node.setAttribute("dir", "ltr"); return node; }
  function deltaNode(HK, state, t) {
    if (state === "add") return ltr(el("p", "req-delta-text", t[1]));
    var p = ltr(el("p", "req-delta-text"));
    if (state === "del") {
      p.appendChild(el("del", "ve-word-deleted", t[0]));
      return p;
    }
    var fields = HK.fieldDiff(t[0], t[1], "Text"), box = ltr(el("div", "req-delta"));
    if (!fields.some(function (f) { return f.kind !== "same"; })) return ltr(el("p", "req-delta-text", t[1]));
    box.appendChild(fromEscaped(HK.diffDl({ state: "chg", fields: fields }, {})));
    return box;
  }
  function deltaGap() {
    var box = el("p", "req-preview-gap");
    uiText("dp.no_wording").then(function (text) { box.textContent = text; });
    return box;
  }
  /** Änderung der Anforderung id zwischen den Store-Tags from und to als Knoten: kind add zeigt den Wortlaut in to,
   * del den letzten Wortlaut in from, chg den Wortdiff from → to (escapte Bausteine aus NsxHistory.diffDl). Geladen wird
   * nur dieser Datensatz und sein Wortlaut (versions/data, versions/einheiten); ohne Daten die Zeile „Wortlaut nicht
   * verfügbar“. */
  function delta(id, kind, from, to) {
    var tools = [getJson(id), historyKit(), loadScript("text-diff.js", function () { return !!win.TextDiff; })];
    return Promise.all(tools).then(function (got) {
      var HK = got[1], st = HK.recordState(got[0], kind === "add" ? "" : from, kind === "del" ? "" : to);
      if (!st.va && !st.vb) return deltaGap();
      return Promise.all([textOf(HK, st.va, id), textOf(HK, st.vb, id)]).then(function (t) {
        return t[0] === null || t[1] === null ? deltaGap() : deltaNode(HK, st.state, t);
      });
    }).catch(deltaGap);
  }

  // ---------------------------------------------------------------- Vorabruf (Dokumentseiten)

  function prefetch() {
    if (stopped) return;
    var refs = doc.querySelectorAll("table[data-req-preview] a.spec-record-ref[data-req]");
    if (!refs.length) return;
    var ids = [refs[0].getAttribute("data-req"), refs[refs.length - 1].getAttribute("data-req")];
    ids.filter(function (id, i) { return id && ids.indexOf(id) === i; }).forEach(function (id) {
      if (!stopped) getJson(id).catch(function () { /* Lücke wird beim Zeigen benannt */ });
    });
  }
  function idle(fn) {
    if (typeof win.requestIdleCallback === "function") win.requestIdleCallback(fn, { timeout: 4000 });
    else win.setTimeout(fn, 600);
  }
  function bodyPending() {
    var main = doc.getElementById("main");
    var state = (main && main.getAttribute("data-body-state")) || doc.documentElement.getAttribute("data-body-state");
    if (state === "ready" || state === "gap") return false;
    return state === "pending" || !!doc.querySelector("p.page-body-gap[data-body-src]");
  }
  function schedulePrefetch() {
    win.addEventListener("pagehide", function () { stopped = true; }, { once: true });
    if (bodyPending()) doc.addEventListener("autodocs:body-ready", function () { idle(prefetch); }, { once: true });
    else idle(prefetch);
  }

  // ---------------------------------------------------------------- Start

  /** Vorschau für Leitfäden und Dokumentseiten einrichten (idempotent). */
  function install() {
    if (installed) return;
    installed = true;
    loadScript("tip-box.js", function () { return !!win.TipBox; }).then(function (ok) {
      if (!ok) return;
      win.TipBox.delegate(doc, GUIDE + ", " + DOCS, { content: build, fresh: true, link: true, className: "req-preview" });
    });
    schedulePrefetch();
  }

  win.ReqPreview = { install: install, pick: pick, delta: delta, record: getJson, wording: wordingOf };
  install();
})(typeof window !== "undefined" ? window : null);
