/*
 * doc-page.js — Skript der Dokumentseiten (Konzept D, Anforderungsansicht).
 *
 * Karte D-4: Bereiche und Anzeigenamen. lib_docmodel.compact_document_chips leert Texte, die vollständig in Attributen
 * stehen; dieses Skript setzt sie wieder ein:
 *   - span.doc-run (Plattformverlauf):   „Classic 2.1 – 4.2“ aus data-platform, data-release, data-release-to
 *   - span.doc-alias (frühere Namen):    hängt „2.1 – 3.2“ an den Namen an
 *   - tr[data-release-to] > th:          Bereichszeile der Versionsgeschichte „2.1 – 4.0“
 *   - Elemente mit data-release-label:   PDF-Link, Release-Chip und Zeilenkopf mit dem Anzeigenamen („R1.3.0“)
 * Ein Bereich steht als Ganzes in <bdi dir="ltr">, damit er auch auf ar/he von links nach rechts läuft. Den übrigen
 * Text (Chips ohne abweichenden Namen) setzt site-shell.js (fillChromeLabels). Kein innerHTML.
 *
 * Karte D-6: Änderungslisten der Versionsgeschichte im Schwebefeld (tip-box.js) und Hervorhebung der betroffenen
 * Tabellenzeilen beim Zeigen auf eine Zeile der Versionsgeschichte.
 *
 * Karte D-9: Eine Zahl mit Release-Paar ist ein Link in die Änderungsansicht (versions.html?tab=cs&cp=…&cr=…); das
 * Schwebefeld nennt denselben Ort als Kopflink (Touch: der erste Tipp öffnet das Feld), ohne Paar den Grund.
 *
 * Karte D-11: In der Kompaktdichte (auch nach dem Umschalten) lädt es static/ns-doc.js, die dreispaltige Ansicht.
 *
 * Karte D-8: Jeder Eintrag der Änderungsliste lässt sich aufklappen (Wortdiff bzw. Wortlaut, ReqPreview.delta).
 *
 * Verweise der Auszugszellen (dok-verweise-1207): Die Kennung einer anderen Zeile führt zu deren Datensatzseite im
 * Release ihres Auszugs, der Sprung im Dokument bleibt als Ankerlink a.doc-jump dahinter; beides schreibt der Erzeuger
 * (lib_document_page.record_targets), dieses Skript setzt nur Titel und Namen aus dem UI-Katalog.
 *
 * Dokumente ohne Anforderungen (07.12.): Gibt es section[data-doc-reading], lädt es static/doc-reading.js (Link in die
 * Lesesicht des gewählten Release, Zahlen der Snippets, Aussagen und Ontologie-Belege).
 */
(function (win) {
  "use strict";
  if (!win || !win.document || win.DocPage) return;
  var doc = win.document;
  var STATIC = doc.currentScript && doc.currentScript.src ? doc.currentScript.src.replace(/[^\/]*$/, "") : "";
  var RUN_PLATFORMS = { CP: "Classic", FO: "Foundation", AP: "Adaptive" };
  var DASH = " – ";
  var RANGES = "span.doc-run[data-release], span.doc-alias[data-release], tr[data-release-to] > th";
  var LABELS = "a.document-pdf[data-release-label], a[data-owner-platform][data-release-label], " +
    "tr[data-release-label]:not([data-release-to]) > th";

  function relName(node, attr) {
    var a = attr || "data-release";
    return node.getAttribute(a + "-label") || node.getAttribute(a) || "";
  }

  function ltrBdi(owner, text) {
    var b = owner.createElement("bdi");
    b.setAttribute("dir", "ltr");
    b.textContent = text;
    return b;
  }

  function hostOf(node) {
    return node.tagName === "TH" ? node.parentNode : node;
  }

  function rangeText(host) {
    var text = relName(host);
    return host.hasAttribute("data-release-to") ? text + DASH + relName(host, "data-release-to") : text;
  }

  // Lauf, früherer Name und Bereichskopf stehen je als eine Einheit von links nach rechts in <bdi dir="ltr">
  // („Classic 2.1 – 4.2“, „MainRequirements 2.1 – 3.2“), auch auf ar/he; die Trenner zwischen den Einheiten (CSS)
  // folgen der Seitenrichtung.
  function aliasUnit(node, unit, owner) {
    var range = owner.createElement("span");
    range.className = "doc-range";
    range.textContent = rangeText(node);
    unit.textContent = node.textContent + " ";
    unit.appendChild(range);
    node.textContent = "";
  }

  // Schon gefüllt: markiert, oder (außer beim früheren Namen, dessen Text der Name ist) mit Text.
  function filled(node, alias) {
    if (node.hasAttribute("data-range-filled")) return true;
    return alias ? false : !!node.textContent;
  }

  function fillRange(node) {
    var alias = node.classList.contains("doc-alias");
    if (filled(node, alias)) return 0;
    var owner = node.ownerDocument || doc, unit = ltrBdi(owner, "");
    var plat = RUN_PLATFORMS[node.getAttribute("data-platform") || ""];
    if (alias) aliasUnit(node, unit, owner);
    else unit.textContent = (plat ? plat + " " : "") + rangeText(hostOf(node));
    node.appendChild(unit);
    node.setAttribute("data-range-filled", "");
    return 1;
  }

  // Wie site-shell.js für die übrigen Chips: schlichter Text („PDF R1.3.0“, „R1.3.0“).
  function fillLabel(node) {
    if (node.textContent) return 0;
    node.textContent = (node.classList.contains("document-pdf") ? "PDF " : "") + relName(hostOf(node));
    node.hidden = false;
    return 1;
  }

  function each(root, selector, fn) {
    var list = root.querySelectorAll(selector), n = 0;
    for (var i = 0; i < list.length; i++) n += fn(list[i]);
    return n;
  }

  // ---- Verweise der Auszugszellen (dok-verweise-1207) ------------------------------------------------------------
  // Hat eine Zeile denselben Auszug wie eine andere, steht in ihrer Auszugszelle die Kennung der anderen Zeile. Ziel und
  // Release schreibt der Erzeuger (lib_document_page.record_targets, foundation_pages._excerpt_cells): a.doc-ref führt zur
  // Datensatzseite im Release ihres Auszugs (data-rec-release; fold.js schreibt solche Links nicht auf das Seitenrelease
  // um), der leere Ankerlink a.doc-jump dahinter zur Zeile im Dokument (Zeichen aus style.css, Name „#Kennung“ als
  // Rückfall ohne Katalog). Hier nur Titel und Namen aus dem UI-Katalog; der Zellentext bleibt die Kennung (D-6, D-11).
  var REFS = "table.document-records a.doc-ref[data-rec-release]:not([data-i18n-attr])";

  function i18nAttr(node, spec, args) {
    node.setAttribute("data-i18n-attr", spec);
    Object.keys(args).forEach(function (name) { node.setAttribute("data-i18n-attr-arg-" + name, args[name]); });
  }

  // Kennung und Release als isolierte Einheiten (LRI … PDI), auch in ar/he in Leserichtung
  function isolated(text) { return "\u2066" + text + "\u2069"; }

  function refTitles(a) {
    var id = isolated(a.textContent.replace(/^\s*\[|\]\s*$/g, "").trim()), jump = a.nextElementSibling;
    i18nAttr(a, "title:dp.record_open", { id: id, rel: isolated(a.getAttribute("data-rec-release")) });
    if (jump && jump.classList.contains("doc-jump")) i18nAttr(jump, "title:dp.jump_doc;aria-label:dp.jump_doc", { name: id });
    return a.parentNode;
  }

  function refLinks(scope) {
    var list = scope.querySelectorAll(REFS), cells = [];
    for (var i = 0; i < list.length; i++) cells.push(refTitles(list[i]));
    localizeAll(cells);
    return cells.length;
  }

  /** Bereiche, Anzeigenamen und Verweise der Auszugszellen unter root (Standard: document) füllen; idempotent. */
  function fill(root) {
    var scope = root || doc;
    if (!scope.querySelectorAll) return 0;
    return each(scope, RANGES, fillRange) + each(scope, LABELS, fillLabel) + refLinks(scope);
  }

  // ---- D-11: Kompaktansicht (static/ns-doc.js) nur in der Kompaktdichte, auch nach dem Umschalten -----------------
  function compactView() {
    if (doc.documentElement.getAttribute("data-density") !== "compact") return;
    if (!doc.querySelector("template[data-nsx-doc]")) return;
    if (win.NsDoc) {
      win.NsDoc.start();
      return;
    }
    if (compactView.loading) return;
    compactView.loading = true;
    var sc = doc.createElement("script");
    sc.src = STATIC + "ns-doc.js";
    doc.head.appendChild(sc);
  }

  function watchDensity() {
    if (doc._docPageDensity || !win.MutationObserver) return;
    doc._docPageDensity = true;
    new win.MutationObserver(compactView).observe(doc.documentElement, { attributes: true, attributeFilter: ["data-density"] });
  }

  // ---- Dokumente ohne Anforderungen (Eigentümer 07.12.): Lesesicht und Zahlen in static/doc-reading.js -------------
  function readingView() {
    if (!doc.querySelector("section[data-doc-reading]")) return;
    if (win.DocReading) {
      win.DocReading.start(win);
      return;
    }
    if (readingView.loading) return;
    readingView.loading = true;
    var sc = doc.createElement("script");
    sc.src = STATIC + "doc-reading.js";
    doc.head.appendChild(sc);
  }

  function start() {
    fill(doc);
    bindHistory();
    compactView();
    watchDensity();
    readingView();
  }

  function bodyPending() {
    var main = doc.getElementById("main");
    var state = (main && main.getAttribute("data-body-state")) || doc.documentElement.getAttribute("data-body-state");
    if (state === "ready" || state === "gap") return false;
    return state === "pending" || !!doc.querySelector("p.page-body-gap[data-body-src]");
  }

  // ---- D-6: Änderungslisten der Versionsgeschichte im Schwebefeld (static/tip-box.js) ----------------------------
  // Zeigen oder Fokussieren einer Zahl > 0 (td.hc > .hc-n) öffnet die Liste der betroffenen Anforderungen. Mitglieder
  // sind die Tabellenzeilen mit dem Token (data-added-in / data-changed-in / data-removed-in, ein Träger); der Kopf
  // ist die Zählform aus data-tip, aufgelöst über den UI-Katalog (site-shell.js).
  var ATTRS = { add: "data-added-in", chg: "data-changed-in", del: "data-removed-in" };
  var PAGE = 200, EXCERPT = 90;

  function localize(node) {
    localizeAll([node]);
  }

  function localizeAll(nodes) {
    var shell = catalogShell();
    if (!shell || !nodes.length) return;
    shell.loadUiCatalog(doc).then(function (cat) {
      if (cat) nodes.forEach(function (node) { shell.fillChromeLabels(node, cat); });
    }, function () {});
  }

  function keySpan(owner, key, args) {
    var span = owner.createElement("span");
    span.setAttribute("data-i18n-key", key);
    Object.keys(args).forEach(function (name) { span.setAttribute("data-i18n-arg-" + name, args[name]); });
    return span;
  }

  // Store-Tag des Vorgängers: die letzte Zeile davor, die keine leere Kettenlücke ist (sie trägt data-tag).
  function previousTag(tr) {
    for (var p = tr.previousElementSibling; p; p = p.previousElementSibling) {
      if (p.hasAttribute("data-tag")) return p.getAttribute("data-tag");
    }
    return "";
  }

  function recordKey(row) {
    var a = row.querySelector("a.doc-rel[href]");
    if (!a) return null;
    var url = new URL(a.getAttribute("href"), doc.baseURI);
    return { path: a.getAttribute("href").split("?")[0], id: url.searchParams.get("id") };
  }

  function compareHref(key, kind, from, to) {
    var a = kind === "add" ? to : (from || to);
    return key.path + "?id=" + encodeURIComponent(key.id) + "&from=" + encodeURIComponent(a) + "&to=" +
      encodeURIComponent(to);
  }

  function excerptOf(row) {
    var cell = row.cells[1], text = cell ? cell.textContent.replace(/\s+/g, " ").trim() : "";
    return text.length > EXCERPT ? text.slice(0, EXCERPT - 1) + "\u2026" : text;
  }

  function item(owner, row, ctx) {
    var li = owner.createElement("li"), code = owner.createElement("code"), key = recordKey(row);
    code.textContent = row.cells[0] ? row.cells[0].textContent.trim() : "";
    code.setAttribute("dir", "ltr");
    if (key && key.id) {
      var a = owner.createElement("a");
      a.href = compareHref(key, ctx.kind, ctx.from, ctx.to);
      a.appendChild(code);
      li.appendChild(a);
    } else {
      li.appendChild(code);
    }
    var ex = owner.createElement("span");
    ex.className = "doc-tip-ex";
    ex.setAttribute("dir", "auto");
    ex.textContent = excerptOf(row);
    li.appendChild(ex);
    var ref = row.querySelector("a.spec-record-ref[data-req]");
    if (ref) li.insertBefore(deltaToggle(owner, ref.getAttribute("data-req"), ctx), li.firstChild);
    return li;
  }

  // ---- D-8: Eintrag aufklappen: Wortdiff (geändert), Wortlaut in R (neu) bzw. letzter Wortlaut in P (entfallen) über
  // static/req-preview.js (ReqPreview.delta); geladen wird nur für den geöffneten Eintrag.
  function deltaToggle(owner, id, ctx) {
    var btn = owner.createElement("button"), mark = owner.createElement("span"), label = keySpan(owner, "dp.show_wording", {});
    btn.type = "button";
    btn.className = "doc-tip-x";
    btn.setAttribute("aria-expanded", "false");
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "\u25B8";
    label.className = "visually-hidden";
    btn.appendChild(mark);
    btn.appendChild(label);
    btn.addEventListener("click", function () { toggleDelta(btn, id, ctx); });
    return btn;
  }

  function relayout() { if (win.TipBox) win.TipBox.place(); }

  function deltaLoaded(box, node) {
    box.textContent = "";
    box.appendChild(node);
    box.removeAttribute("aria-busy");
    relayout();
  }

  function openDelta(btn, id, ctx) {
    var owner = btn.ownerDocument || doc, box = owner.createElement("div"), api = win.ReqPreview;
    box.className = "doc-tip-delta";
    box.setAttribute("aria-busy", "true");
    box.textContent = "\u2026";
    btn.parentNode.appendChild(box);
    var gap = function () { var p = keySpan(owner, "dp.no_wording", {}); localize(p); return p; };
    var job = api && api.delta ? api.delta(id, ctx.kind, ctx.from, ctx.to) : Promise.resolve(gap());
    job.then(function (node) { deltaLoaded(box, node); }, function () { deltaLoaded(box, gap()); });
    return box;
  }

  function toggleDelta(btn, id, ctx) {
    var open = btn.getAttribute("aria-expanded") !== "true", box = btn.parentNode.querySelector(".doc-tip-delta");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    if (box) box.hidden = !open;
    else if (open) openDelta(btn, id, ctx);
    relayout();
  }

  function memberRows(kind, rel) {
    var sel = "table.document-records tbody tr[" + ATTRS[kind] + '~="' + rel.replace(/["\\]/g, "") + '"]';
    return Array.prototype.slice.call(doc.querySelectorAll(sel));
  }

  function appendItems(list, rows, ctx, from, to) {
    var owner = list.ownerDocument || doc;
    for (var i = from; i < Math.min(to, rows.length); i++) list.appendChild(item(owner, rows[i], ctx));
  }

  function moreButton(owner, list, rows, ctx) {
    var btn = owner.createElement("button");
    btn.type = "button";
    btn.className = "doc-tip-more";
    btn.appendChild(keySpan(owner, "dp.more", { n: String(rows.length - PAGE) }));
    btn.addEventListener("click", function () {
      appendItems(list, rows, ctx, PAGE, rows.length);
      btn.remove();
    });
    return btn;
  }

  // D-9: Zahl mit Paar → Kopflink „Änderungsansicht öffnen“ (derselbe Ort, auch für Touch); ohne Paar der Grund.
  function changesetLine(owner, trigger, tr) {
    var table = tr.closest("table.document-history"), why = tr.getAttribute("data-why");
    var key = table ? table.getAttribute(trigger.tagName === "A" ? "data-cs-open" : "data-cs-" + why) : "";
    if (!key) return null;
    var line = owner.createElement("p");
    line.className = "doc-tip-cs";
    if (trigger.tagName !== "A") {
      line.appendChild(keySpan(owner, key, {}));
      return line;
    }
    var a = owner.createElement("a");
    a.href = trigger.getAttribute("href");
    a.appendChild(keySpan(owner, key, {}));
    line.appendChild(a);
    return line;
  }

  function buildList(trigger) {
    var owner = trigger.ownerDocument || doc, tr = trigger.closest("tr[data-release]"), td = trigger.closest("td.hc");
    var kind = td.getAttribute("data-k");
    var ctx = { kind: kind, to: tr.getAttribute("data-tag") || "", from: previousTag(tr) };
    var rows = memberRows(kind, tr.getAttribute("data-release")), box = owner.createElement("div"), head = owner.createElement("p");
    head.className = "doc-tip-head";
    // Release als isolierte Einheit (LRI … PDI), damit „R21-11: 78“ auch in ar/he in der richtigen Folge steht.
    var rel = "\u2066" + relName(tr) + "\u2069";
    head.appendChild(keySpan(owner, trigger.getAttribute("data-tip") || "", { n: trigger.textContent.trim(), rel: rel }));
    var list = owner.createElement("ul");
    list.className = "doc-tip-list";
    appendItems(list, rows, ctx, 0, PAGE);
    box.appendChild(head);
    var target = changesetLine(owner, trigger, tr);
    if (target) box.appendChild(target);
    box.appendChild(list);
    if (rows.length > PAGE) box.appendChild(moreButton(owner, list, rows, ctx));
    localize(box);
    return box;
  }

  // Zeigen auf eine Zeile der Versionsgeschichte hebt die betroffenen Tabellenzeilen hervor.
  var lit = [], litRow = null;
  function highlight(tr) {
    lit.forEach(function (row) { row.classList.remove("doc-hl"); });
    lit = [];
    litRow = tr;
    if (!tr) return;
    var rel = tr.getAttribute("data-release");
    Object.keys(ATTRS).forEach(function (kind) { lit = lit.concat(memberRows(kind, rel)); });
    lit.forEach(function (row) { row.classList.add("doc-hl"); });
  }

  function onHistoryHover(e) {
    var tr = e.target.closest ? e.target.closest("table.document-history tbody tr[data-tag]") : null;
    if (tr !== litRow) highlight(tr);
  }

  // Titel der Explorer-Links (Erste/Letzte Release) erst beim Zeigen oder Fokussieren, aus dem Link selbst: Paar der
  // Store-Tags; data-cf: die erste Fassung mit Wortlaut liegt nach dem gezeigten ersten Release (D-2).
  function untitledLink(target) {
    var a = target.closest ? target.closest("a.doc-rel[href]") : null;
    return a && !a.hasAttribute("title") ? a : null;
  }

  function linkTitleArgs(a) {
    var url = new URL(a.getAttribute("href"), doc.baseURI);
    var from = url.searchParams.get("from") || "", to = url.searchParams.get("to") || "";
    return { rel: "\u2066" + (from === to ? from : from + " \u2192 " + to) + "\u2069" };
  }

  function catalogShell() {
    var shell = win.AutodocsSiteShell;
    return shell && shell.loadUiCatalog ? shell : null;
  }

  function linkTitle(e) {
    var a = untitledLink(e.target), shell = catalogShell();
    if (!a || !shell) return;
    var key = a.hasAttribute("data-cf") ? "dp.captured_from" : "dp.explorer_open", args = linkTitleArgs(a);
    a.setAttribute("title", "");
    shell.loadUiCatalog(doc).then(function (cat) { if (cat) a.setAttribute("title", shell.resolveUi(cat, key, args)); },
      function () {});
  }

  function bindHistory() {
    if (doc._docPageBound) return;
    doc._docPageBound = true;
    if (win.TipBox) {
      win.TipBox.delegate(doc, "td.hc > span.hc-n", { content: buildList, className: "doc-tip" });
      win.TipBox.delegate(doc, "td.hc > a.hc-n", { content: buildList, className: "doc-tip", link: true });
    }
    doc.addEventListener("mouseover", onHistoryHover);
    doc.addEventListener("mouseover", linkTitle);
    doc.addEventListener("focusin", linkTitle);
  }

  win.DocPage = { fill: fill, list: buildList };
  if (bodyPending()) doc.addEventListener("autodocs:body-ready", start, { once: true });
  else if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
  win.addEventListener("autodocs:navigated", start);
})(typeof window !== "undefined" ? window : null);
