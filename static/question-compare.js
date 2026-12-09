/*
 * question-compare.js — Releasevergleich im Kasten „Bezieht sich auf“ eines Lückenfalls (Konzept F, F-8,
 * Feedback des Eigentümers vom 04.12.2026: „die Versionen zur direkten Vergleichbarkeit unmittelbar anzeigen“).
 *
 * Spalten in Leserichtung (unter dir=rtl gespiegelt wie der Vergleichsbaukasten): die Fassung vorher, je
 * Befundabschnitt eine Spalte, die Fassung nachher. Die Spalte „nachher“ und ein Fund unter fremder Kennung zeigen
 * ihre Inline-Deltas gegen „vorher“ direkt (TextDiff.opcodes, als ins/del-Knoten). Ein Lückenabschnitt lässt sich
 * aufklappen: je Release Dokument, Seite und ein Link in die Lesesicht. „Wortlaute vergleichen“ hängt den vollen
 * Vergleichsbaukasten des Explorers ein (revisionKit.mountElement). Nur DOM-Knoten und textContent, kein HTML aus Daten.
 * Die Releases in den Spaltenköpfen und in der Release-Liste sind Verweise a.spec-record-ref (data-req, data-req-release)
 * im Rahmen data-req-preview=<Plattform>: Zeigen öffnet die gemeinsame Wortlaut-Vorschau static/req-preview.js (dieselbe
 * Karte wie auf Dokumentseiten und in Leitfäden, Integration 1205), mit „In … nicht enthalten“ bei Lückenreleases.
 *
 * VEQuestionCompare.mount(host, info, deps); deps = {t, root, stems, C (Kern des Explorers: loadRecordShard,
 * resolveExplorerVersion, shownContent, decodeFully), TD (TextDiff), mountElement (revisionKit), changesets
 * (bool: Änderungsseiten vorhanden)}. Ergebnis: Promise mit {columns: [{role, release, text}]} (für den KI-Kontext,
 * F-10). Namen mit Vorsilbe qcmp.
 */
"use strict";

/* global module */

var QCMP_TOKENS = /[<>\-]|[\wÀ-ɏ]+|[^\s\wÀ-ɏ<>\-]+|\s+/g;

function qcmpEl(tag, cls, text) {
  var el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = String(text);
  return el;
}

function qcmpLtr(text, cls) {
  var b = qcmpEl("bdi", cls || "", text);
  b.setAttribute("dir", "ltr");
  return b;
}

function qcmpShort(id) {
  return String(id || "").split("/").pop();
}

// Datensatzschlüssel einer Kennung neben dem Gegenstand (AUTOSAR/AP/record/X -> AUTOSAR/AP/record/<id>).
function qcmpKeyOf(subject, id) {
  var parts = String(subject || "").split("/");
  parts[parts.length - 1] = id;
  return parts.join("/");
}

// Verweis mit Wortlaut-Vorschau: Kennung id im Release, Inhalt node; führt zum Element im Explorer.
function qcmpRef(subject, id, release, node) {
  var a = qcmpEl("a", "spec-record-ref ve-qc-ref");
  a.setAttribute("href", "versions.html?tab=el&id=" + encodeURIComponent(qcmpKeyOf(subject, id)));
  a.setAttribute("data-req", id);
  a.setAttribute("data-req-release", release);
  a.appendChild(node);
  return a;
}

function qcmpStem(doc) {
  return String(doc || "").replace(/\.pdf$/i, "").replace(/^AUTOSAR_/i, "").replace(/^(?:AP|CP|FO|TC)_/i, "");
}

function qcmpReadHref(doc, release) {
  var stem = qcmpStem(doc);
  if (!/^[A-Za-z][\w-]*$/.test(stem) || !/^R[\w.-]+$/.test(String(release || ""))) return "";
  return "versions.html?tab=doc&rd=" + encodeURIComponent(stem) + "&hr=" + encodeURIComponent(release);
}

// Inline-Delta von a nach b: gleiche Wörter als Text, entfallene als del, neue als ins (TextDiff.opcodes).
function qcmpDelta(TD, a, b) {
  var A = String(a || "").match(QCMP_TOKENS) || [];
  var B = String(b || "").match(QCMP_TOKENS) || [];
  var frag = document.createDocumentFragment();
  TD.opcodes(A, B).forEach(function (op) {
    var sa = A.slice(op[1], op[2]).join(""), sb = B.slice(op[3], op[4]).join("");
    if (op[0] === "equal") { frag.appendChild(document.createTextNode(sb)); return; }
    if (op[0] !== "insert") frag.appendChild(qcmpMark("del", "ve-word-deleted", sa));
    if (op[0] !== "delete") frag.appendChild(qcmpMark("ins", "ve-word-added", sb));
  });
  return frag;
}

function qcmpMark(tag, cls, text) {
  return text.trim() ? qcmpEl(tag, cls, text) : document.createTextNode(text);
}

function qcmpVersion(rec, release) {
  var list = (rec && rec.versions) || [];
  for (var i = list.length - 1; i >= 0; i--) if (list[i].release === release) return list[i];
  return null;
}

// Wortlaut einer Kennung in einem Release: {text, document, section, page} oder null.
function qcmpWording(deps, id, release) {
  var C = deps.C;
  return C.loadRecordShard(deps.root, qcmpShort(id), deps.stems, deps.signal).then(function (rec) {
    var v = qcmpVersion(rec, release);
    if (!v) return null;
    return C.resolveExplorerVersion(deps.root, v).then(function (resolved) {
      var full = Object.assign({}, v, resolved || {});
      var meta = full.meta || {};
      return { text: C.decodeFully(C.shownContent(full) || ""), document: meta.source_pdf || "", section: meta.section || "",
               page: meta.page || meta.source_page || null };
    });
  }).catch(function () { return null; });
}

function qcmpMetaLine(t, w) {
  var parts = [];
  if (w.document) parts.push(w.document);
  if (w.section) parts.push(w.section);
  if (w.page) parts.push(t("qc_page", { p: w.page }));
  return qcmpEl("p", "ve-qc-meta", parts.join(" · "));
}

function qcmpHead(t, role, rangeNode, note) {
  var head = qcmpEl("div", "ve-qc-head");
  head.appendChild(qcmpEl("span", "ve-qc-role", t("qc_" + role)));
  head.appendChild(rangeNode);
  if (note) head.appendChild(qcmpEl("span", "ve-qc-note", note));
  return head;
}

function qcmpRangeText(t, seg) {
  if (seg.n === 1 || seg.from === seg.to) return t("rng_single", { r: seg.from });
  return t("rng_range", { from: seg.from, to: seg.to, n: seg.n });
}

function qcmpColumn(role) {
  var col = qcmpEl("section", "ve-qc-col ve-qc-" + role);
  col.setAttribute("data-qc-role", role);
  return col;
}

function qcmpBody(col, text, base, TD) {
  var body = qcmpEl("p", "ve-qc-text");
  body.setAttribute("dir", "auto");
  body.setAttribute("lang", "en");
  if (base != null && TD) body.appendChild(qcmpDelta(TD, base, text));
  else body.textContent = text;
  col.appendChild(body);
}

function qcmpGap(col, t, release) {
  col.appendChild(qcmpEl("p", "ve-qc-gap gap", t("qc_missing", { r: release })));
}

function qcmpHint(t, info, release) {
  var hints = ((info.case || {}).hints || []).filter(function (h) { return h.type === "listed_only" && h.release === release; });
  return hints.length ? t("qc_listed_only") : "";
}

// Spalte vorher bzw. nachher aus dem Datensatz der Kennung.
function qcmpEdgeColumn(deps, info, role, base) {
  var t = deps.t, block = info.case, release = role === "before" ? block.before : block.after;
  var col = qcmpColumn(role);
  var ref = qcmpRef(block.subject, qcmpShort(block.subject), release, qcmpLtr(release, "ve-rng"));
  col.appendChild(qcmpHead(t, role, ref, qcmpHint(t, info, release)));
  return qcmpWording(deps, block.subject, release).then(function (w) {
    if (!w) { qcmpGap(col, t, release); return { col: col, text: null, release: release }; }
    qcmpBody(col, w.text, role === "after" ? base : null, deps.TD);
    col.appendChild(qcmpMetaLine(t, w));
    return { col: col, text: w.text, release: release, meta: w };
  });
}

// Fremde Kennung eines Funds unter anderer Kennung, sonst "".
function qcmpForeign(seg) {
  if (seg.finding !== "found_other_id") return "";
  return (seg.under || [])[0] || "";
}

function qcmpReleaseList(t, seg, subject) {
  var id = qcmpForeign(seg) || qcmpShort(subject);
  var det = qcmpEl("details", "ve-qc-releases");
  det.appendChild(qcmpEl("summary", "", t("qc_release_list", { n: (seg.releases || []).length })));
  var ul = qcmpEl("ul", "ve-qc-rlist");
  (seg.releases || []).forEach(function (item) {
    var li = qcmpEl("li", "");
    li.appendChild(qcmpRef(subject, id, item.r, qcmpLtr(item.r, "ve-rng")));
    if (item.doc) li.appendChild(document.createTextNode(" · " + item.doc));
    if (item.page) li.appendChild(document.createTextNode(" · " + t("qc_page", { p: item.page })));
    var href = qcmpReadHref(item.doc || seg.document, item.r);
    if (href) {
      li.appendChild(document.createTextNode(" · "));
      var a = qcmpEl("a", "ve-qc-read", t("rd_open"));
      a.setAttribute("href", href);
      li.appendChild(a);
    }
    ul.appendChild(li);
  });
  det.appendChild(ul);
  return det;
}

function qcmpFindingNote(t, seg) {
  var note = t("qc_f_" + seg.finding, { under: (seg.under || []).join(", ") });
  return seg.similarity != null ? note + " · " + t("qc_similarity", { v: Number(seg.similarity).toFixed(2) }) : note;
}

function qcmpExcerpt(col, t, seg) {
  if (!seg.excerpt) return;
  col.appendChild(qcmpEl("p", "ve-qc-label", t("qc_excerpt")));
  var q = qcmpEl("blockquote", "ve-qc-excerpt", seg.excerpt);
  q.setAttribute("lang", "en");
  q.setAttribute("dir", "ltr");
  col.appendChild(q);
}

// Befundabschnitt: Fund unter fremder Kennung mit Delta gegen vorher, Funde mit Auszug, sonst die Release-Liste.
function qcmpSegmentColumn(deps, seg, base, subject) {
  var t = deps.t, col = qcmpColumn("segment");
  col.setAttribute("data-qc-finding", seg.finding);
  col.appendChild(qcmpHead(t, "gap", qcmpLtr(qcmpRangeText(t, seg), "ve-rng"), qcmpFindingNote(t, seg)));
  var foreign = qcmpForeign(seg);
  var load = foreign ? qcmpWording(deps, foreign, seg.from) : Promise.resolve(null);
  return load.then(function (w) {
    if (w) {
      qcmpBody(col, w.text, base, deps.TD);
      col.appendChild(qcmpMetaLine(t, w));
    } else {
      qcmpExcerpt(col, t, seg);
    }
    col.appendChild(qcmpReleaseList(t, seg, subject));
    return { col: col, text: w ? w.text : seg.excerpt || null, release: seg.from, segment: seg };
  });
}

function qcmpActions(deps, info, grid, host) {
  var t = deps.t, bar = qcmpEl("div", "ve-qc-actions");
  var btn = qcmpEl("button", "ve-linkbtn ve-qc-compare", t("qc_compare"));
  btn.type = "button";
  btn.setAttribute("aria-expanded", "false");
  var box = qcmpEl("div", "ve-qc-kit");
  box.hidden = true;
  btn.addEventListener("click", function () { qcmpToggleKit(deps, info, btn, box); });
  bar.appendChild(btn);
  bar.appendChild(qcmpChangesLink(deps, info));
  host.appendChild(bar);
  host.appendChild(box);
}

function qcmpChangesLink(deps, info) {
  var t = deps.t, block = info.case;
  if (!deps.changesets) return qcmpEl("span", "ve-muted ve-qc-cs", t("qc_changes_soon"));
  var a = qcmpEl("a", "ve-qc-cs", t("qc_changes_link"));
  a.setAttribute("href", "versions.html?tab=cs&cq=" + encodeURIComponent(qcmpShort(block.subject)) +
    "&cfrom=" + encodeURIComponent(block.before) + "&cto=" + encodeURIComponent(block.after));
  return a;
}

function qcmpToggleKit(deps, info, btn, box) {
  var open = box.hidden;
  box.hidden = !open;
  btn.setAttribute("aria-expanded", open ? "true" : "false");
  btn.textContent = deps.t(open ? "qc_compare_close" : "qc_compare");
  if (!open || box.firstChild) return;
  deps.C.loadRecordShard(deps.root, qcmpShort(info.case.subject), deps.stems, deps.signal).then(function (rec) {
    rec.id = qcmpShort(info.case.subject);
    deps.mountElement(box, rec, { from: info.case.before, to: info.case.after, lazyWording: true });
  }).catch(function () { box.appendChild(qcmpEl("p", "gap", deps.t("qc_missing", { r: info.case.before }))); });
}

function qcmpResultColumn(c) {
  return { role: c.col.getAttribute("data-qc-role"), release: c.release, text: c.text, segment: c.segment || null,
           meta: c.meta || null };
}

function qcmpMount(host, info, deps) {
  if (!host || !info || !info.case) return Promise.resolve({ columns: [] });
  host.textContent = "";
  var t = deps.t;
  var grid = qcmpEl("div", "ve-qc-grid");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", t("qc_head"));
  grid.setAttribute("data-req-preview", info.case.platform || "");
  host.appendChild(grid);
  qcmpActions(deps, info, grid, host);
  return qcmpEdgeColumn(deps, info, "before", null).then(function (before) {
    var parts = [qcmpEdgeColumn(deps, info, "after", before.text)];
    var segs = (info.case.segments || []).map(function (seg) { return qcmpSegmentColumn(deps, seg, before.text, info.case.subject); });
    return Promise.all(segs.concat(parts)).then(function (rest) {
      var columns = [before].concat(rest);
      columns.forEach(function (c) { grid.appendChild(c.col); });
      grid.style.setProperty("--qc-cols", String(columns.length));
      return { columns: columns.map(qcmpResultColumn) };
    });
  });
}

var VEQuestionCompare = { mount: qcmpMount, delta: qcmpDelta, readHref: qcmpReadHref, stem: qcmpStem };
if (typeof globalThis !== "undefined") globalThis.VEQuestionCompare = VEQuestionCompare;
if (typeof module === "object" && module.exports) module.exports = VEQuestionCompare;
