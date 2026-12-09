/*
 * ns-doc.js — Kompaktansicht der Dokumentseiten (Konzept D, Karte D-11).
 *
 * doc-page.js lädt dieses Skript, sobald html[data-density=compact] gilt (auch nach dem Umschalten). Es setzt den
 * Rahmen aus <template data-nsx-doc> (lib_nsdoc.render_doc_index) ein, baut je Zeile der Anforderungstabelle eine
 * div.nsx-row wie die Zeilen der Modul- und Clusterseiten und startet dann ns-index.js (Gliederung, Folds,
 * Seitenleiste, Historie). Die Zeilen tragen Store-Tags:
 *   data-releases  Releases, in denen die Anforderung vorhanden ist
 *   data-changes   Releases, in denen sie neu ist oder sich ändert
 *   data-dropped   Releases nach einem Entfall (bis zur Wiederaufnahme)
 *   data-present   Kettenlücken (Wortlaut nicht erfasst), solange sie vorhanden war
 * Quelle sind die Lebenslauf-Attribute der Tabellenzeilen (data-added-in, data-changed-in, data-removed-in; ein
 * Träger, D-3) und die leeren Kettenlücken der Versionsgeschichte; die Abbildung Achsenschlüssel → Store-Tag steht
 * am Rahmen (data-release-tags). Die Versionsgeschichte wandert in ihren Fold. Kein innerHTML.
 *
 * Karte D-12: Die Mitte zeigt den Wortlaut des Datensatzes der gewählten Zeile (renderDetail, siehe dort); die
 * Marker je Release (data-hchg) lassen ns-index.js den Vergleich wie bei Modulzeilen rechnen.
 * Karte D-13: Die rechte Spalte listet je Übergang der gewählten Anforderung einen aufklappbaren Eintrag (bindSteps).
 */
(function (win) {
  "use strict";
  if (!win || !win.document || win.NsDoc) return;
  var doc = win.document;
  var SELF = doc.currentScript && doc.currentScript.src ? doc.currentScript.src.replace(/[^\/]*$/, "") : "";

  function words(value) { return String(value || "").split(/\s+/).filter(Boolean); }

  /** Reihenfolge der Achsenschlüssel und ihr Store-Tag aus data-release-tags („4.1=R4.1.3 …“). */
  function tagMap(value) {
    var map = { order: [], tag: {} };
    words(value).forEach(function (pair) {
      var cut = pair.indexOf("=");
      if (cut < 1) return;
      map.order.push(pair.slice(0, cut));
      map.tag[pair.slice(0, cut)] = pair.slice(cut + 1);
    });
    return map;
  }

  /** Achsenschlüssel der leeren Kettenlücken (Zeilen „Wortlaut nicht erfasst“, auch Bereichszeilen). */
  function gapKeys(history) {
    var gaps = {};
    if (!history) return gaps;
    history.querySelectorAll("tbody tr[data-chain-gap]").forEach(function (tr) {
      if (!tr.querySelector("td.chain-gap-cells")) return;
      words(tr.getAttribute("data-releases") || tr.getAttribute("data-release")).forEach(function (k) { gaps[k] = true; });
    });
    return gaps;
  }

  function stepOf(key, ev) {
    if (ev.added.indexOf(key) >= 0) return "add";
    if (ev.removed.indexOf(key) >= 0) return "del";
    return ev.changed.indexOf(key) >= 0 ? "chg" : "";
  }

  // Marker je Release für ns-index.js (data-hchg, Form wie lib_nsindex.hchg_attr: „R20-11=~0“, ein Record)
  var MARKS = { add: "+0", chg: "~0", del: "-0" };

  /** Zustand einer Zeile je Release (reine Funktion; ev: {added, changed, removed} als Achsenschlüssel). */
  function lifecycle(ev, map, gaps) {
    var st = { releases: [], changes: [], dropped: [], present: [], hchg: [] }, on = false, seen = false;
    map.order.forEach(function (key) {
      var tag = map.tag[key], step = stepOf(key, ev);
      if (gaps[key]) {
        if (on) st.present.push(tag);
        return;
      }
      if (step === "add") on = seen = true;
      if (step === "del") on = false;
      if (step === "add" || step === "chg") st.changes.push(tag);
      if (step) st.hchg.push(tag + "=" + MARKS[step]);
      if (on) st.releases.push(tag);
      else if (seen) st.dropped.push(tag);
    });
    return st;
  }

  function eventsOf(tr) {
    return { added: words(tr.getAttribute("data-added-in")), changed: words(tr.getAttribute("data-changed-in")),
      removed: words(tr.getAttribute("data-removed-in")) };
  }

  function recordLink(tr) {
    return tr.cells[0] ? tr.cells[0].querySelector("a[href]") : null;
  }

  /** Datensatzschlüssel der Zeile: aus dem Explorer-Link der Zelle „Erste“, sonst aus dem Datensatzlink, sonst die
   * Kennung. */
  function keyOf(tr, id) {
    var a = tr.querySelector("a.doc-rel[href]") || recordLink(tr);
    if (!a) return id;
    return new URL(a.getAttribute("href"), doc.baseURI).searchParams.get("id") || id;
  }

  function anchorOf(id) {
    return "nsx-e-" + id.replace(/[^A-Za-z0-9_-]/g, function (c) { return "-" + c.charCodeAt(0).toString(16) + "-"; });
  }

  function nameCell(tr, id) {
    var nm = doc.createElement("div"), a = doc.createElement("a"), link = recordLink(tr);
    nm.className = "nsx-nm";
    a.className = "vis-req";
    a.setAttribute("href", link ? link.getAttribute("href") : "#" + anchorOf(id));
    a.textContent = id;
    nm.appendChild(a);
    return nm;
  }

  function descCell(tr) {
    var ds = doc.createElement("div"), p = doc.createElement("p");
    ds.className = "nsx-ds";
    p.className = "nsx-desc";
    p.setAttribute("dir", "ltr");
    p.textContent = tr.cells[1] ? tr.cells[1].textContent.replace(/\s+/g, " ").trim() : "";
    ds.appendChild(p);
    return ds;
  }

  function setWords(row, name, list) {
    if (list.length) row.setAttribute(name, list.join(" "));
  }

  function rowFor(tr, pos, map, gaps, dropLabel) {
    var id = tr.cells[0] ? tr.cells[0].textContent.trim() : "", st = lifecycle(eventsOf(tr), map, gaps);
    var row = doc.createElement("div");
    row.className = "nsx-row";
    row.id = anchorOf(id);
    row.setAttribute("data-n", id);
    row.setAttribute("data-kind", "req");
    ["releases", "changes", "dropped", "present", "hchg"].forEach(function (k) { setWords(row, "data-" + k, st[k]); });
    var legacy = tr.getAttribute("data-legacy");
    if (legacy) row.setAttribute("data-hlegacy", legacy);
    var droppedBefore = tr.getAttribute("data-dropped-before"), ownId = tr.getAttribute("data-own-id"), tip = [];
    // Eigene Kennung einer Alt-Anforderung (lib_legacy_own_ids): der Name bleibt die Alt-Kennung (Main110), der
    // Tooltip nennt die Kennung des Datensatzes (NsxHistoryGrid.rowTitle ebenso).
    if (ownId) {
      row.setAttribute("data-own-id", ownId);
      tip.push(ownId);
    }
    if (droppedBefore) {
      row.setAttribute("data-dropped-before", droppedBefore);
      tip.push((dropLabel || "entfallen vor {rel}").replace("{rel}", droppedBefore));
    }
    if (tip.length) row.setAttribute("title", tip.join(" \u00b7 "));
    // D-12: die Mitte zeigt den Datensatz des Schlüssels (data-src=data); ns-index.js lädt ihn wie eine Elementseite
    // über die Datensatzseite, deren Abruf renderDetail bedient. Ohne Datensatzlink bleibt der Auszug in der Seite.
    var link = recordLink(tr);
    row.setAttribute("data-href", link ? link.getAttribute("href") : "#" + row.id);
    row.setAttribute("data-hrecs", keyOf(tr, id));
    row.setAttribute("data-hdecl", "0");
    row.setAttribute("data-src", "data");
    row.setAttribute("data-group-doc", "0:" + pos);
    row.appendChild(nameCell(tr, id));
    row.appendChild(descCell(tr));
    return row;
  }

  function headingText() {
    var h = doc.getElementById("anforderungen");
    return h ? h.textContent.trim() : "";
  }

  function rowsSection(table, map, gaps, dropLabel) {
    var sec = doc.createElement("section"), gt = doc.createElement("h3");
    sec.className = "nsx-sec";
    sec.id = "nsx-g1";
    sec.setAttribute("data-g", "1");
    gt.className = "nsx-gt";
    gt.textContent = headingText();
    sec.appendChild(gt);
    Array.prototype.forEach.call(table.tBodies[0] ? table.tBodies[0].rows : [], function (tr, i) {
      sec.appendChild(rowFor(tr, i, map, gaps, dropLabel));
    });
    return sec;
  }

  /** Rahmen einsetzen; die Komfortansicht (Tabelle, Karte der Versionsgeschichte) tritt zurück. */
  function mount(tpl) {
    var table = doc.querySelector("table.document-records"), frag = tpl.content.cloneNode(true);
    var sec = frag.querySelector("section.nsx-doc");
    if (!table || !sec) return null;
    var history = doc.querySelector("table.document-history"), map = tagMap(sec.getAttribute("data-release-tags"));
    var dropLabel = asideLabel(sec, "hdropbefore") || "entfallen vor {rel}";
    sec.querySelector(".nsx-list").appendChild(rowsSection(table, map, gapKeys(history), dropLabel));
    var og = sec.querySelector(".nsx-og");
    if (og) og.textContent = headingText();
    var holder = sec.querySelector(".nsx-doc-hist"), card = history && history.closest(".doc-history-card");
    if (history && holder) holder.appendChild(history);
    if (card) card.hidden = true;
    [table, doc.getElementById("anforderungen")].forEach(function (el) { if (el) el.hidden = true; });
    sec.hidden = false;
    table.parentNode.insertBefore(sec, table);
    return sec;
  }

  // ---- D-12: Mitte mit dem Wortlaut des Datensatzes ------------------------------------------------------------
  // ns-index.js lädt für eine Zeile mit eigener Seite (data-href ohne „#“) deren Körper über
  // AutodocsSiteShell.loadForeignPage. Für die Datensatzlinks der Dokumentzeilen liefert renderDetail stattdessen
  // article.rec#<Schlüssel> aus versions/data (über ReqPreview.record und NsxHistory.wording): Kopf mit Kennung,
  // Namensraum und Explorer-Link, darunter der Wortlaut des gewählten Release (#release über die Release-Achse;
  // außerhalb der Fassungen „In {rel} nicht enthalten“ und die nächstgelegene Fassung). Text nur über textContent.
  var SITE_ROOT = SELF.replace(/static\/$/, "");

  // Zeilen je Link, einmal aufgebaut (D-13: der Suchlauf über 4.944 Zeilen mit URL-Objekten kostete je Auswahl
  // zweimal rund 0,3 s): roh wie data-href (so ruft ns-index.js den Lader) und als Pfad mit Query
  var rowIndex = null;
  function rowsByHref() {
    if (rowIndex) return rowIndex;
    var rows = doc.querySelectorAll("section.nsx-doc .nsx-row[data-src=data]"), raw = {}, byPath = null;
    if (!rows.length) return { raw: raw, path: function () { return {}; } };
    rows.forEach(function (r) { raw[r.getAttribute("data-href")] = r; });
    rowIndex = { raw: raw, path: function () {
      if (!byPath) {
        byPath = {};
        rows.forEach(function (r) {
          var h = new URL(r.getAttribute("data-href"), doc.baseURI);
          byPath[h.pathname + h.search] = r;
        });
      }
      return byPath;
    } };
    return rowIndex;
  }

  function docRowFor(url, href) {
    var index = rowsByHref();
    return (href != null && index.raw[href]) || index.path()[url.pathname + url.search] || null;
  }

  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function uiText(key, args) {
    var shell = win.AutodocsSiteShell;
    var lang = (doc && doc.documentElement && doc.documentElement.getAttribute("lang") || "de").slice(0, 2).toLowerCase();
    var fbPack = FALLBACK[lang] || FALLBACK.en;
    var fallback = fbPack[key] || "";
    if (!shell || !shell.loadUiCatalog) return Promise.resolve(fallback);
    return shell.loadUiCatalog(doc).then(function (cat) { return shell.resolveUi(cat, key, args || {}); }, function () { return fallback; });
  }
  // Ohne UI-Katalog (Testseiten, Ladefehler) die Knopftexte im Quelltext statt leerer Knöpfe
  var FALLBACK = {
    de: { "dp.expand_all": "Alle aufklappen", "dp.collapse_all": "Alle zuklappen" },
    en: { "dp.expand_all": "Expand all", "dp.collapse_all": "Collapse all" },
    es: { "dp.expand_all": "Expandir todo", "dp.collapse_all": "Contraer todo" },
    pt: { "dp.expand_all": "Expandir tudo", "dp.collapse_all": "Recolher tudo" },
    fr: { "dp.expand_all": "Tout déplier", "dp.collapse_all": "Tout replier" },
    ru: { "dp.expand_all": "Развернуть все", "dp.collapse_all": "Свернуть все" },
    ar: { "dp.expand_all": "توسيع الكل", "dp.collapse_all": "طيّ الكل" },
    hi: { "dp.expand_all": "सभी खोलें", "dp.collapse_all": "सभी बंद करें" },
    ko: { "dp.expand_all": "모두 펼치기", "dp.collapse_all": "모두 접기" },
    zh: { "dp.expand_all": "全部展开", "dp.collapse_all": "全部折叠" },
    nl: { "dp.expand_all": "Alles uitklappen", "dp.collapse_all": "Alles inklappen" },
    id: { "dp.expand_all": "Bentangkan semua", "dp.collapse_all": "Ciutkan semua" },
    bn: { "dp.expand_all": "সব প্রসারিত করুন", "dp.collapse_all": "সব সংকুচিত করুন" },
    ja: { "dp.expand_all": "すべて展開", "dp.collapse_all": "すべて折りたたむ" },
    he: { "dp.expand_all": "הרחב הכול", "dp.collapse_all": "כווץ הכול" }
  };

  function currentRelease() {
    var m = /(?:^|&)release=([^&]*)/.exec((win.location.hash || "").replace(/^#/, ""));
    return m ? decodeURIComponent(m[1]) : "";
  }

  // Felder des Wortlauts (NsxHistory.parseFields) als Absätze; Text vor dem ersten Feld (Titel der Anforderung) und
  // Fließtext ohne Felder ohne Beschriftung
  // Code im Wortlaut (static/spec-code.js): Feld mit Codeblock als div mit pre.spec-code-block, sonst Absatz wie bisher
  function specCode(value) {
    var SC = win.SpecCode;
    return SC && SC.segments(value).blocks.length ? SC : null;
  }

  function descNode(text) {
    var HK = win.NsxHistory, desc = el("div", "desc"), fields = HK ? HK.parseFields(text, "") : [{ label: "", value: text }];
    desc.setAttribute("dir", "ltr");
    fields.forEach(function (f) {
      var code = specCode(f.value), p = el(code ? "div" : "p", f.label ? "" : "nsx-rlead");
      if (f.label) p.appendChild(el("strong", "", f.label + ": "));
      if (code) code.fill(p.appendChild(el("span", "nsx-rtext")), f.value);
      else p.appendChild(doc.createTextNode(f.value));
      desc.appendChild(p);
    });
    return desc;
  }

  // Pfad aus dem doc-rel-Link der Tabelle; Ziel ist die gezeigte Fassung (from=to=rel), die Name und Titel nennen
  function explorerHref(row, key, rel) {
    var a = row && doc.querySelector('table.document-records a.doc-rel[href*="id=' + encodeURIComponent(key) + '&"]');
    if (!a) return "";
    var u = new URL(a.getAttribute("href"), doc.baseURI);
    if (rel) { u.searchParams.set("from", rel); u.searchParams.set("to", rel); }
    return u.href;
  }

  function recName(key, ns, version, explorer) {
    var rn = el("div", "recname"), id = el("code", "", key.split("@")[0]);
    if (ns) rn.appendChild(el("span", "kind", ns));
    rn.appendChild(id);
    rn.appendChild(doc.createTextNode(" · "));
    rn.appendChild(el("span", "nsx-rrel", version.release || ""));
    if (explorer.href) {
      // Kurzer Link (Pfeil) im Titel; Name und Titel nennen das Ziel („Im Versions-Explorer öffnen: R24-11“)
      var sws = el("span", "sws"), a = el("a", "nsx-rexp", "\u2197");
      a.setAttribute("href", explorer.href);
      a.setAttribute("title", explorer.text);
      a.setAttribute("aria-label", explorer.text);
      sws.appendChild(a);
      rn.appendChild(doc.createTextNode(" "));
      rn.appendChild(sws);
    }
    return rn;
  }

  function namespaceOf(key) {
    var at = key.split("@")[1], sec = doc.querySelector("section.nsx-doc");
    return at || (sec ? sec.getAttribute("data-ns") || "" : "");
  }

  function articleFor(key, picked, text, notes) {
    var art = el("article", "rec");
    art.id = key;
    art.appendChild(recName(key, namespaceOf(key), picked.version, notes.explorer));
    if (notes.missing) art.appendChild(el("p", "nsx-hint nsx-rmissing", notes.missing));
    art.appendChild(text === null ? el("p", "nsx-hint", notes.gap) : descNode(text));
    return art;
  }

  function wordingText(version) {
    var HK = win.NsxHistory;
    if (!HK || !HK.wording) return Promise.resolve(typeof version.content === "string" ? version.content : null);
    return HK.wording(SITE_ROOT, loadKShard).text(version, "");
  }

  function loadKShard() {
    return win.KShard ? Promise.resolve(win.KShard) : loadScript(SELF + "kshard.js").then(function () {
      if (!win.KShard) throw new Error("Lücke: kshard.js");
      return win.KShard;
    });
  }

  function detailNotes(row, key, picked) {
    var rel = picked.version.release || "";
    return Promise.all([uiText("dp.explorer_open", { rel: rel }), picked.missing ? uiText("dp.not_in", { rel: picked.missing }) : "",
      uiText("dp.no_wording")]).then(function (t) {
      return { explorer: { href: explorerHref(row, key, rel), text: t[0] }, missing: t[1], gap: t[2] };
    });
  }

  /** Körper der Mitte für den Datensatz der Zeile (Seitenobjekt wie AutodocsSiteShell.loadForeignPage). */
  function previewApi() { return win.ReqPreview && win.ReqPreview.record ? win.ReqPreview : null; }

  function renderDetail(url, href) {
    var row = docRowFor(url, href), api = previewApi(), key = row ? row.getAttribute("data-hrecs") : "";
    if (!(row && api)) return Promise.reject(new Error("Daten fehlen: Datensatz " + url.search));
    return api.record(key).then(function (data) {
      var picked = api.pick(data, currentRelease(), namespaceOf(key));
      if (!picked) throw new Error("Daten fehlen: Wortlaut " + key);
      return Promise.all([wordingText(picked.version), detailNotes(row, key, picked), specCodeScript()]).then(function (got) {
        var main = doc.createElement("main");
        main.appendChild(articleFor(key, picked, got[0], got[1]));
        return { kind: "full", url: url, main: main, bytes: 0 };
      });
    });
  }

  /** AutodocsSiteShell.loadForeignPage für die Datensatzseiten der Dokumentzeilen umleiten (einmal). */
  function wrapLoader() {
    var shell = win.AutodocsSiteShell;
    if (!shell || shell._nsDocLoader) return;
    var original = shell.loadForeignPage;
    shell._nsDocLoader = true;
    shell.loadForeignPage = function (href, opts) {
      var url = new URL(href, doc.baseURI);
      return docRowFor(url, href) ? renderDetail(url, href) : original.call(shell, href, opts);
    };
  }

  // static/spec-code.js für Codeblöcke im Wortlaut; fehlt es, bleibt der Text wie bisher
  var specCodeLoad = null;
  function specCodeScript() {
    if (win.SpecCode) return Promise.resolve();
    if (!specCodeLoad) specCodeLoad = loadScript(SELF + "spec-code.js");
    return specCodeLoad;
  }

  // ns-history-grid.js: lädt req-preview.js vorher ns-history.js, überspringt ns-index.js das Raster; hier nachholen.
  function historyGrid() {
    var HK = win.NsxHistory;
    if (!HK || win.NsxHistoryGrid) return Promise.resolve();
    return loadScript(SELF + "ns-history-grid.js").then(function () {
      if (win.NsxHistoryGrid) Object.assign(HK, win.NsxHistoryGrid);
    });
  }

  function loadScript(src) {
    return new Promise(function (done) {
      var sc = doc.createElement("script");
      sc.src = src;
      sc.onload = sc.onerror = done;
      doc.head.appendChild(sc);
    });
  }

  // Zeigen auf eine Zeile der Versionsgeschichte im Fold: Einträge der Gliederung mit einer Änderung in diesem Release
  // hervorheben (dieselben Klassen wie die Hervorhebung der Release-Köpfe in ns-index.js).
  function highlight(root, tag) {
    root.classList.toggle("nsx-relhl", !!tag);
    root.querySelectorAll(".relhit").forEach(function (x) { x.classList.remove("relhit"); });
    if (!tag) return;
    root.querySelectorAll("a.nsx-oi[data-changes]").forEach(function (a) {
      if (words(a.getAttribute("data-changes")).indexOf(tag) >= 0) a.classList.add("relhit");
    });
  }

  function bindHistory(root) {
    var current = null;
    root.addEventListener("mouseover", function (e) {
      var tr = e.target.closest ? e.target.closest(".nsx-doc-hist tbody tr[data-tag]") : null;
      if (tr === current) return;
      current = tr;
      highlight(root, tr ? tr.getAttribute("data-tag") : "");
    });
  }

  // ---- D-13: rechte Spalte, je Übergang ein aufklappbarer Eintrag ----------------------------------------------
  // Quelle: NsxHistory.transitions(record, {chain}) mit den Releases der Seite ohne leere Kettenlücken (Store-Tags),
  // chronologisch. Zusammenfassung „von → nach · Zustand“ mit dem Zustandschip des Rasters (HIST_LABELS der
  // Seitenleiste), Körper erst beim ersten Öffnen über ReqPreview.delta (Wortdiff aus NsxHistory.diffDl, neuer bzw.
  // letzter Wortlaut). Öffnet der Leser einen Eintrag, fixiert das Fragment cmp/cmpbase das Vergleichspaar der Mitte
  // (wie ein Klick auf die Zelle, ns-index.js setPin über hashchange); „Alle aufklappen/zuklappen“ fixiert nichts.
  var STEP_CHIP = { add: ["add", "hadd"], chg: ["chg", "hchg"], del: ["del", "hdel"], notext: ["none", "hnotext"] };

  function asideLabel(sec, key) {
    var n = sec.querySelector('.nsx-labels span[data-l="' + key + '"]');
    return n ? n.textContent : "";
  }

  function stepChain(sec) {
    var map = tagMap(sec.getAttribute("data-release-tags")), gaps = gapKeys(doc.querySelector("table.document-history"));
    return map.order.filter(function (k) { return !gaps[k]; }).map(function (k) { return map.tag[k]; });
  }

  // Vergleichsbasis eines Übergangs: die vorige Fassung, bei Einführung und Wiederaufnahme das Release davor in der Kette
  function stepBase(step, chain) {
    var i = chain.indexOf(step.to);
    return step.from || (i > 0 ? chain[i - 1] : "");
  }

  function stepSummary(sec, step, base) {
    var sum = el("summary", "nsx-dstep-sum"), chip = STEP_CHIP[step.state] || STEP_CHIP.notext;
    if (base) {
      sum.appendChild(el("bdi", "nsx-dstep-rel", base));
      sum.appendChild(el("span", "nsx-dstep-arrow", "\u2192")).setAttribute("aria-hidden", "true");
    }
    sum.appendChild(el("bdi", "nsx-dstep-rel", step.to));
    sum.appendChild(doc.createTextNode(" \u00B7 "));
    sum.appendChild(el("span", "nsx-hk nsx-hk-" + chip[0], asideLabel(sec, chip[1])));
    return sum;
  }

  function stepBody(det, key, step, sec) {
    var body = el("div", "nsx-dstep-body", asideLabel(sec, "hloading")), api = previewApi();
    body.setAttribute("aria-busy", "true");
    det.appendChild(body);
    var kind = step.state === "notext" ? "" : step.state;
    var got = api && api.delta && kind ? api.delta(key, kind, step.from || "", step.to || "") : Promise.reject(new Error("notext"));
    got.then(function (node) {
      body.textContent = "";
      body.appendChild(node);
    }, function () {
      body.textContent = asideLabel(sec, "hnotext");
    }).then(function () { body.removeAttribute("aria-busy"); });
  }

  // Vergleichspaar der Mitte wie ein Klick auf die Zelle: Fragment cmp/cmpbase, dann hashchange (ns-index.js fromHash)
  function pinStep(base, target) {
    var HK = win.NsxHistory && win.NsxHistory.writePinHash ? win.NsxHistory : null;
    if (!HK) return;
    if (!(base && target)) return;
    HK.writePinHash({ target: target, base: base });
    win.dispatchEvent(new win.HashChangeEvent("hashchange"));
  }

  function stepEntry(sec, key, step, chain) {
    var det = el("details", "nsx-dstep nsx-dstep-" + step.state), base = stepBase(step, chain);
    det.appendChild(stepSummary(sec, step, base));
    det.addEventListener("toggle", function () {
      if (!det.open) return;
      if (!det.querySelector(".nsx-dstep-body")) stepBody(det, key, step, sec);
      if (det.hasAttribute("data-bulk")) det.removeAttribute("data-bulk");
      else pinStep(base, step.to);
    });
    return det;
  }

  function setAll(box, open) {
    box.querySelectorAll("details.nsx-dstep").forEach(function (d) {
      if (d.open === open) return;
      if (open) d.setAttribute("data-bulk", "1");
      d.open = open;
    });
  }

  function stepButton(box, key, open) {
    var b = el("button", "nsx-dsteps-all");
    b.type = "button";
    b.setAttribute("data-open", open ? "1" : "0");
    uiText(key).then(function (t) { b.textContent = t; });
    b.addEventListener("click", function () { setAll(box, open); });
    return b;
  }

  function stepsBox(sec) {
    var aside = sec.querySelector("aside.nsx-aside"), box = aside ? aside.querySelector(":scope > section.nsx-dsteps") : null;
    if (box || !aside) return box;
    box = el("section", "nsx-dsteps");
    box.hidden = true;
    var head = el("div", "nsx-dsteps-head");
    head.appendChild(el("h3", "", asideLabel(sec, "docchanges")));
    head.appendChild(stepButton(box, "dp.expand_all", true));
    head.appendChild(stepButton(box, "dp.collapse_all", false));
    box.appendChild(head);
    box.appendChild(el("div", "nsx-dsteps-list"));
    aside.appendChild(box);
    return box;
  }

  function showSteps(sec, row) {
    var box = stepsBox(sec), HK = win.NsxHistory, api = previewApi(), key = row ? row.getAttribute("data-hrecs") : "";
    if (!box) return;
    var list = box.querySelector(".nsx-dsteps-list");
    list.textContent = "";
    box.hidden = !(key && HK && HK.transitions && api);
    if (box.hidden) return;
    box.setAttribute("data-key", key);
    api.record(key).then(function (data) {
      if (box.getAttribute("data-key") !== key) return;
      // Nur Übergänge in Releases der Seite (wie das Raster); ein späterer Entfall laut Store gehört nicht dazu
      var chain = stepChain(sec), inPage = function (step) { return chain.indexOf(step.to) >= 0; };
      HK.transitions(data, { chain: chain }).filter(inPage).forEach(function (step) { list.appendChild(stepEntry(sec, key, step, chain)); });
      box.hidden = !list.children.length;
    }, function () { box.hidden = true; });
  }

  /** Auswahl der Gliederung beobachten (aria-current, gesetzt von ns-index.js select) und die Übergänge zeigen. */
  function bindSteps(sec) {
    var shown = null;
    function sync() {
      var a = sec.querySelector('a.nsx-oi[aria-current="true"]'), name = a ? a.getAttribute("data-n") : "";
      if (name === shown) return;
      shown = name;
      showSteps(sec, name ? sec.querySelector('.nsx-row[data-src=data][data-n="' + win.CSS.escape(name) + '"]') : null);
    }
    if (win.MutationObserver) new win.MutationObserver(sync).observe(sec, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
  }

  function compact() { return doc.documentElement.getAttribute("data-density") === "compact"; }

  /** Template des Rahmens, solange er in der Kompaktdichte noch einzusetzen ist; sonst null. */
  function pendingFrame() {
    if (!compact() || doc.querySelector("section.nsx-doc")) return null;
    return doc.querySelector("template[data-nsx-doc]");
  }

  /** In der Kompaktdichte einmal einsetzen und ns-index.js starten; sonst nichts. */
  function start() {
    var tpl = pendingFrame();
    if (!tpl) return null;
    var sec = mount(tpl);
    if (!sec) return null;
    bindHistory(sec);
    bindSteps(sec);
    wrapLoader();
    var ready = historyGrid().then(function () { return win.initNsx ? null : loadScript(SELF + "../ns-index.js"); });
    return ready.then(function () { if (win.initNsx) win.initNsx(); return sec; });
  }

  win.NsDoc = { start: start, lifecycle: lifecycle, tagMap: tagMap, renderDetail: renderDetail };
  start();
})(typeof window !== "undefined" ? window : null);
