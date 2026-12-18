/*
 * versions-explorer.js — Versions- & Provenienz-Explorer (<lang>/versions.html)
 *
 * Elemente, Schaubilder, Snippets und Fragen & Diskussionen als Master-Detail-Ansicht mit
 * kombinierbaren Facetten. Die erste Ansicht liest <liste>.head.json. Weitere Zeilen und
 * Spalten liegen in versions/explorer/listen, Zitate in refs, Fragen in fragen.
 * Versionsdaten liegen in versions/data (kshard-Familie, Schlüssel <id>.json).
 *
 * Dateinamen je Kennung folgen _src/tools/case_safe_names.py: schlicht <id>, bei
 * Kennungen, die sich nur in der Schreibweise unterscheiden, <id>~<Maske>. Welche
 * Stämme abweichen, steht in elements.json ("names") bzw. im "file" des Katalogs.
 *
 * Der reine Kern (Zustand <-> URL, Facettenfilter, Zählungen, Gruppieren & Sortieren, abbruchsicheres
 * Laden, Markdown der KI-Beschreibungen) ist unter Node als module.exports verfügbar und wird
 * von _src/tests/test_versions_explorer.py und test_figure_access.py geprüft.
 *
 * Laden (docs/design/versions-explorer-load.md): Das Kopfskript der Seite (versions.json "head_html") holt
 * den Kopf des aktiven Index (<name>.head.json: erste Zeilen, Facettenzähler) bzw. bei Filtern, Suche oder
 * Gruppierung gleich den vollen Index; der Explorer übernimmt ihn (takeBoot). Schaubild- und Snippet-Index
 * kommen ohne elements.json aus; der Elementindex lädt im Leerlauf nach dem ersten Zeichnen.
 *
 * Gruppieren & Sortieren: eine Kette Sortierung → Gruppierung → … → Sortierung, in der URL (o, fo, so, qo; alte
 * g/s-Verweise werden umgesetzt) und je Browser in localStorage ("autodocs-ve-order"); Gruppenköpfe sind Zeilen der
 * virtuellen Liste.
 *
 * Schaubilder sind nicht öffentlich: Bilder lädt static/figure-images.js (geschützt über
 * den Worker, nur mit Anmeldung und Freigabe); der Explorer setzt nur Platzhalter.
 *
 * Die Reiter „Ontologie“ (tab=onto) und „Änderungssätze“ (tab=cs) liegen in static/onto-explorer.js und werden
 * erst beim Öffnen nachgeladen; ihr URL-Zustand (XPARAMS) und die Gegenrichtung „Begriffe in der Ontologie“
 * stehen hier.
 */
// Ankerabbildung (K-ABLG-17): frühere Paarseite versions/changesets/<doc>/<von>__<nach>.html[?statement=…][#cv=…|#item-…]
// → Änderungsansicht im Reiter Änderungssätze (?tab=cs&cp=<doc>/<von>__<nach>[&cst=…][&cu=…][&ci=…]). Ohne
// erkennbaren Paarpfad "" (der Verweis bleibt dann unverändert). Außerhalb der Kernfabrik, über C.changesetViewQuery.
var VE_CS_PAGE_RE = /(?:^|\/)versions\/changesets\/([^\/?#]+)\/([^\/?#]+?)__([^\/?#]+?)\.html(?:\?([^#]*))?(?:#(.*))?$/;
function veCsDecode(v) {
  try { return decodeURIComponent(v); } catch (e) { return ""; }
}
// Aussage (?statement=) als cst, Hash #cv=<from|to>:<Einheit> als cu, #item-<Eintrag> als ci.
function veCsAnchor(q, m) {
  var statement = new URLSearchParams(m[4] || "").get("statement");
  if (statement) q.set("cst", statement);
  var hash = veCsDecode(m[5] || "");
  var cv = /^cv=(from|to):(.+)$/.exec(hash);
  if (cv) q.set("cu", cv[1] + ":" + cv[2]);
  var item = /^item-(.+)$/.exec(hash);
  if (item) q.set("ci", item[1]);
}
function veChangesetViewQuery(href) {
  var m = VE_CS_PAGE_RE.exec(String(href || ""));
  if (!m) return "";
  var parts = [m[1], m[2], m[3]].map(veCsDecode);
  if (parts.indexOf("") >= 0) return "";
  var q = new URLSearchParams();
  q.set("tab", "cs");
  q.set("cp", parts[0] + "/" + parts[1] + "__" + parts[2]);
  veCsAnchor(q, m);
  return "?" + q.toString().replace(/%2F/gi, "/").replace(/%3A/gi, ":");
}

// Code in Spezifikationstexten (static/spec-code.js, Eigentümerfeedback 04.12., Punkt 5). Ohne Modul bleibt alles
// wie bisher. Außerhalb der Fabrik, damit Kern und Ansicht nur Aufrufe tragen.
function veSpecChunks(text) {
  var SC = typeof globalThis !== "undefined" ? globalThis.SpecCode : null;
  return SC && SC.chunks ? SC.chunks(text) : [{ code: false, text: String(text == null ? "" : text) }];
}
// Spezifikationstext (Snippet, Teil): Prosa über md (renderMarkdown) wie bisher, erkannte Codeblöcke als
// pre.spec-code-block mit dem über esc maskierten Originaltext; veSetDetail rückt sie nach dem Einfügen ein.
// renderMarkdown allein zog eine Klassendefinition zu einem Absatz zusammen.
function veSpecTextHtml(text, md, esc) {
  return veSpecChunks(text).map(function (c) {
    if (!c.code) return md(c.text);
    return '<pre class="spec-code-block" data-lang="' + (c.lang === "xml" ? "xml" : "c") + '" data-sc-raw="1" dir="ltr" tabindex="0">' +
      '<code translate="no">' + esc(c.text) + "</code></pre>";
  }).join("");
}
// Zeilen für Vergleiche: Prosa über prose(text) wie bisher, jede Codezeile eine eigene Vergleichseinheit
function veSpecLines(text, prose) {
  var chunks = veSpecChunks(text), out = [];
  if (chunks.length === 1 && !chunks[0].code) return prose(chunks[0].text);
  chunks.forEach(function (c) {
    if (!c.code) { if (c.text.trim()) out.push.apply(out, prose(c.text.trim())); return; }
    c.text.split("\n").forEach(function (line) { if (line.trim()) out.push(line.trim()); });
  });
  return out;
}
// Detailansicht einsetzen; danach die Codeblöcke aus veSpecTextHtml (Snippet, Teile, Wortlaut des Elements) einrücken
// und nicht klappbare Ontologie-Rückverweise (.ve-onto-terms) automatisch nachladen.
function veSetDetail(box, html) {
  box.innerHTML = html;
  var SC = typeof window !== "undefined" ? window.SpecCode : null;
  if (SC) SC.upgrade(box);
  if (typeof window !== "undefined" && typeof window.VEOntoTermsMount === "function") window.VEOntoTermsMount(box);
}

// Format 2 der Ontologie-Familie: Kennungen der Provenienzzeile tragen kein Präfix (FC-/ST-/SU-), Dokument und
// Release stehen als Index in meta.prov_docs / meta.prov_rels; Suchpostings sind deltacodiert.
function veOntoId(val, prefix) { return /^[0-9a-f]{16}$/.test(String(val || "")) ? prefix + val : (val || ""); }
function veOntoProvRow(row, meta) {
  if (!Array.isArray(row)) return null;
  return [veOntoId(row[0], "FC-"), veOntoId(row[1], "ST-"), veOntoId(row[2], "SU-"), meta.prov_docs[row[3]] || "",
          meta.prov_rels[row[4]] || "", row[5], row[6]];
}
// Format 3 (onto-belege-1207): Belegzeile je Aussagenreihe der Kette bzw. Einzelbeleg (onto_export_parts._group_row):
// [Reihe 1/0, erstes Release, letztes Release, Fassungen, Aussage, Element, Dokument, Release, Satz, Seite, Zeile,
// Wortlaut, Einheit, Zeilenschlüssel] der jüngsten Fassung; Releases und Dokumente als Index in meta.prov_rels /
// meta.prov_docs. Einheit leer: dieselbe wie das Element, wenn es eine Einheit ist, sonst keine (Anforderungskennung
// ohne eindeutige Trägereinheit in der Kette).
var VE_ONTO_UNIT = /^(?:SU|FIG)-[0-9a-f]{16}(?:-\d+)?$/;
function veOntoAt(list, at) { return (list && list[at]) || ""; }
function veOntoUnit(id) {
  var unit = String(id || "").replace(/\.p[1-9][0-9]*$/, "");
  return VE_ONTO_UNIT.test(unit) ? unit : "";
}
function veOntoGroupRow(row, meta) {
  if (!Array.isArray(row) || row.length < 12) return null;
  var rels = meta.prov_rels, docs = meta.prov_docs, el = veOntoId(row[5], "SU-");
  return { series: row[0] === 1, from: veOntoAt(rels, row[1]), to: veOntoAt(rels, row[2]), versions: row[3],
    st: veOntoId(row[4], "ST-"), el: el, doc: veOntoAt(docs, row[6]), rel: veOntoAt(rels, row[7]),
    n: +row[8] || 0, page: row[9], row: row[10], w: String(row[11] || ""),
    unit: row[12] ? veOntoUnit(veOntoId(row[12], "SU-")) : veOntoUnit(el), key: String(row[13] || "") };
}
// Belegzeile (Format 3) zur dichten ID aus dem Shard grp/NNNN, sonst null (Schnittstelle des Reiters Ontologie).
// Ein langer Wortlaut, der schon in einer früheren Belegzeile steht (meta.wording_ref_min), trägt dort statt der
// Zeichenkette die dichte ID dieser Zeile als Zahl (onto_export_parts._groups, redundanz-tor-1209). Der Verweis zeigt
// immer auf eine Zeile mit der Zeichenkette; die Auflösung holt diese Zeile über denselben Shard-Zugriff.
function veOntoGroupRaw(id, pad, shard) {
  return shard("grp", pad(id, 10)).then(function (sh) {
    return sh && sh.r ? sh.r[Number(id) - sh.b] : null;
  });
}
function veOntoGroupFetch(id, pad, shard, meta) {
  return veOntoGroupRaw(id, pad, shard).then(function (row) {
    if (!Array.isArray(row) || typeof row[11] !== "number") return veOntoGroupRow(row, meta);
    return veOntoGroupRaw(row[11], pad, shard).then(function (origin) {
      var wording = Array.isArray(origin) && typeof origin[11] === "string" ? origin[11] : "";
      return veOntoGroupRow(row.slice(0, 11).concat([wording], row.slice(12)), meta);
    });
  });
}
// Lesesicht der jüngsten Fassung einer Belegzeile ("" ohne Dokumentstamm oder Einheit).
function veOntoReadingHref(g) {
  var query = veOntoReadingQuery(veOntoStem(g.doc), g.rel, g.unit, g);
  return query ? window.location.pathname + query : "";
}
// Dokumentstamm der Lesesicht (bundle-keys.js canonicalDoc, derselbe Schlüssel wie versions/einheiten); "" ohne Stamm.
function veOntoStem(doc) {
  var keys = typeof globalThis !== "undefined" ? globalThis.BundleKeys : null;
  if (!keys || !doc) return "";
  try { var stem = keys.canonicalDoc(doc); return stem === "~" ? "" : stem; } catch (e) { return ""; }
}
// Lesesicht einer Fassung in der Einheit unit (eine Teilkennung .pN zählt zur Einheit); at = {n, row, key}.
// Tabellenzeile (row ≥ 0 und Zeilenschlüssel key): hz=<row>~<key>, die Lesesicht sucht die Zeile mit diesem Wortlaut
// (lesesicht-kern.js findRow) und fokussiert ihre erste Aussage; Satzaussage: hs mit der Satznummer n der Aussagenreihe;
// sonst nur die Einheit (hn, kein Fokus, damit keine fremde Zeile markiert wird). "" ohne Stamm, Release oder Einheit.
function veOntoReadingQuery(stem, release, unit, at) {
  var id = veOntoUnit(unit), focus = at || {};
  if (!stem || !release || !id) return "";
  var query = "?tab=doc&rd=" + encodeURIComponent(stem) + "&hr=" + encodeURIComponent(release) + "&hn=" + encodeURIComponent(id);
  if (/^[0-9a-f]{8}$/.test(String(focus.key || "")) && focus.row >= 0) return query + "&hz=" + Math.floor(focus.row) + "~" + focus.key;
  return focus.n > 0 ? query + "&hs=" + encodeURIComponent(id + "~" + Math.floor(focus.n)) : query;
}
// Fundstelle einer Belegzeile für ihren Aussagen-Link (tab=st): dieselben Parameter rd, hr, hn und hz bzw. hs wie ihr
// Lesesicht-Link, als »&…«; "" ohne Stamm, Release oder Einheit. Das Blatt ohne Aussagenfamilie nennt diese Fundstelle
// immer zuerst, auch wenn die Liste der Fundstellen bei LOC_CAP endet (Befund 1207b).
function veOntoFromQuery(g) {
  var query = veOntoReadingQuery(veOntoStem(g.doc), g.rel, g.unit, g);
  return query ? query.replace(/^\?tab=doc/, "") : "";
}
// Fundstelle, von der ein Aussagen-Link (tab=st) kommt: {rd, hr, hn, hz, hs} aus der Adresse, null ohne Stamm, Release
// oder Einheit. Gelesen beim Laden des Skripts, bevor die Explorer-App die Adresse umschreibt (sie führt rd, hn, hr, hz
// und hs nur im Reiter Dokumente).
function veStmtFrom(search) {
  var u = new URLSearchParams(search || ""), from = {};
  ["rd", "hr", "hn", "hz", "hs"].forEach(function (k) { from[k] = (u.get(k) || "").trim(); });
  return u.get("tab") === "st" && from.rd && from.hr && from.hn ? from : null;
}
var VE_STMT_FROM = typeof window !== "undefined" && window.location ? veStmtFrom(window.location.search) : null;
// Titel eines Dokuments aus der Dokumentliste (Stamm wie versions/einheiten, ein Suffix »@…« zählt nicht), bevorzugt
// die Zeile des Release; "" ohne Treffer (dann nennt die Ansicht die Kennung).
function veOntoDocTitle(docs, stem, release) {
  var base = String(stem || "").split("@")[0];
  var rows = (Array.isArray(docs) ? docs : []).filter(function (d) {
    return !!d && typeof d.file_name === "string" && !!d.title && veOntoStem(d.file_name) === base;
  });
  var row = rows.filter(function (d) { return d.release_folder === release || d.release === release; })[0] || rows[0];
  return base && row ? String(row.title) : "";
}
// Fundstellen einer Aussage aus backlinks st:<id> (drittes Glied, Format 3): {total, rows, key}, sonst null.
function veOntoPlacesOf(link, meta) {
  var place = link && Array.isArray(link[2]) && Array.isArray(link[2][1]) ? link[2] : null;
  return place ? { meta: meta, total: place[0], rows: place[1], key: String(place[2] || "") } : null;
}
// Belege einer Kante im Reiter Ontologie (onto-explorer.js ruft host.evidence): Format 3 eine Zeile je Aussagenreihe
// der Kette bzw. Einzelbeleg, jüngste Fassung zuerst, mit Releasespanne, Zahl der Fassungen, Wortlaut und Sprung in die
// Lesesicht dieser Fassung (dort führen die Release-Pfeile durch die übrigen Fassungen); Format 2 die Provenienzzeilen je
// Release. Die Gruppierung kommt aus dem Export, nicht aus der Ansicht. ui ist die Schnittstelle extraHost, src die des
// Reiters ({shard, pad, meta}). Element und Dokument löst onto-explorer.js (resolveProvLinks) nach dem Zeichnen auf.
function veEvGap(field, ui) {
  return '<span class="ve-muted">' + ui.esc(ui.t("onto_prov_gap", { field: field })) + "</span>";
}
function veEvStatement(id, ui, from) {
  return '<a class="ox-pl" data-pl="st" data-st-id="' + ui.esc(id) + '" href="' + ui.esc(ui.pageHref("?tab=st&id=" + encodeURIComponent(id) + (from || ""))) + '">' +
    ui.esc(ui.t("onto_prov_st")) + " " + ui.esc(id) + "</a>";
}
function veEvElement(id, ui) {
  return '<span class="ox-pl-wait" data-el-id="' + ui.esc(id) + '">' + ui.esc(id) + "</span>";
}
function veEvDocument(r, ui) {
  var page = r[5] ? " · " + ui.esc(ui.t("onto_prov_page", { p: r[5] })) : "";
  var row = r[6] != null ? " · " + ui.esc(ui.t("onto_prov_row", { n: r[6] })) : "";
  return '<span class="ox-pl-wait" data-doc-id="' + ui.esc(r[3]) + '" data-doc-rel="' + ui.esc(r[4] || "") + '">' +
    ui.esc(r[3]) + page + row + "</span>";
}
// Fundstelle r = [Fakt, Aussage, Element, Dokument, Release, Seite, Zeile]; from: Fundstelle für den Aussagen-Link.
function veEvParts(r, ui, from) {
  var parts = r[0] ? ['<code class="ox-fc">' + ui.esc(r[0]) + "</code>"] : [];
  parts.push(r[1] ? veEvStatement(r[1], ui, from) : veEvGap("statement_id", ui));
  parts.push(r[2] ? veEvElement(r[2], ui) : veEvGap("element_id", ui));
  parts.push(r[3] ? veEvDocument(r, ui) : veEvGap("doc_id", ui));
  return parts;
}
function veEvCap(shown, total, ui) {
  return total > shown ? '<p class="ve-muted">' + ui.esc(ui.t("onto_capped", { n: shown, total: total })) + "</p>" : "";
}
function veEvProvHtml(rows, edge, ui) {
  var byRel = {}, order = [], html = "";
  rows.forEach(function (r) {
    var key = r[4] || "";
    if (!byRel[key]) { byRel[key] = []; order.push(key); }
    byRel[key].push(r);
  });
  order.forEach(function (rel) {
    html += '<div class="ox-prov-rel" data-rel="' + ui.esc(rel) + '"><h5>' + ui.esc(rel || ui.t("onto_prov_norel")) + '</h5><ul class="ox-plain">' +
      byRel[rel].map(function (r) { return "<li>" + veEvParts(r, ui).join(" · ") + "</li>"; }).join("") + "</ul></div>";
  });
  return html + veEvCap(edge.pv.length, edge.pvn, ui);
}
// Ohne Sprung in die Lesesicht nennt die Zeile den Grund: keine Einheit (Anforderungskennung ohne eindeutige
// Trägereinheit in den Reihen der Kette) oder kein Dokumentstamm bzw. Release.
function veEvRead(g, ui) {
  var href = ui.readingHref(g);
  if (href) return '<a class="ox-pl ox-bg-read" data-pl="rd" href="' + ui.esc(href) + '">' + ui.esc(ui.t("onto_bg_read", { rel: g.rel })) + "</a>";
  var gap = g.unit ? ui.t("onto_bg_noread", { field: g.rel ? "doc_id" : "release" }) : ui.t("onto_bg_nounit", { id: g.el || "element_id" });
  return '<span class="ve-muted">' + ui.esc(gap) + "</span>";
}
function veEvWords(g, info, ui) {
  if (g.w) return '<blockquote class="ox-bg-w" lang="en" dir="ltr">' + ui.esc(g.w) + "</blockquote>";
  var gap = info.ohne_wortlaut_eingabe ? ui.t("onto_bg_nowords_input") : ui.t("onto_bg_nowords", { id: g.st || "statement_id" });
  return '<p class="ve-muted ox-bg-w-gap">' + ui.esc(gap) + "</p>";
}
// Kopf einer Belegzeile: Reihe mit Spanne und Fassungen, Reihe mit nur einer belegten Fassung, Einzelbeleg.
function veEvHead(g, ui) {
  if (!g.series) return ui.t("onto_bg_single", { rel: g.rel || ui.t("onto_prov_norel") });
  return g.from === g.to ? ui.t("onto_bg_series_one", { rel: g.to }) : ui.t("onto_bg_series", { from: g.from, to: g.to, n: g.versions });
}
function veEvGroupRow(g, info, ui) {
  var head = veEvHead(g, ui);
  return '<li class="ox-bg-row" data-series="' + (g.series ? 1 : 0) + '" data-rel="' + ui.esc(g.rel || "") + '">' + veEvWords(g, info, ui) +
    '<p class="ox-bg-head"><span class="ox-bg-span">' + ui.esc(head) + "</span> " + veEvRead(g, ui) + "</p>" +
    '<p class="ox-bg-links">' + veEvParts([null, g.st, g.el, g.doc, g.rel, g.page, g.row], ui, veOntoFromQuery(g)).join(" · ") +
    "</p></li>";
}
function veEvGroupHtml(rows, edge, info, ui) {
  var html = info.ohne_reihen ? '<p class="ve-muted ox-bg-gap">' + ui.esc(ui.t("onto_bg_noseries")) + "</p>" : "";
  html += '<ul class="ox-plain ox-bg">' + rows.map(function (g) { return veEvGroupRow(g, info, ui); }).join("") + "</ul>";
  return html + veEvCap(edge.bg.length, edge.bgn, ui);
}
function veEvRows(found, kind, edge, ui, meta) {
  if (!found.length) return ui.esc(ui.t("onto_gap", { field: "versions/explorer/ontology/" + kind }));
  return kind === "grp" ? veEvGroupHtml(found, edge, meta.belegreihen || {}, ui) : veEvProvHtml(found, edge, ui);
}
function veOntoEvidence(edge, ui, src) {
  var kind = edge.bg ? "grp" : "prov", fetch = edge.bg ? veOntoGroupFetch : ui.provRow;
  return Promise.all((edge.bg || edge.pv || []).map(function (id) { return fetch(id, src.pad, src.shard, src.meta); }))
    .then(function (rows) {
      var found = rows.filter(Boolean), missing = rows.length - found.length;
      var note = missing ? '<p class="ve-muted">' + ui.esc(ui.t("onto_gap", { field: kind + " " + missing })) + "</p>" : "";
      return veEvRows(found, kind, edge, ui, src.meta) + note;
    });
}
function veOntoPostings(deltas) {
  var sum = 0;
  return (Array.isArray(deltas) ? deltas : []).map(function (step) { sum += step; return sum; });
}

// Anzeigename eines Release-Werts (dokumente-1207): Die Abnahmetests (TC) führt der Store unter den Ordnern R1.1.0 und
// R1.2.0; Dokumentliste, Lesesicht und Abnahmetest-Seiten nennen sie TC-1.1/TC-1.2 (Schlüssel der Achsenzeile).
// Umbenannt wird nur ein Store-Tag oder Cache-Ordner einer reinen TC-Zeile; Werte in URL, Filter und Vergleich bleiben
// die des Stores (alte Verweise mit from=R1.1.0 gelten weiter). Außerhalb der Kernfabrik, über C.releaseShown.
function veAxis() {
  if (typeof self !== "undefined" && self.ReleaseAxis) return self.ReleaseAxis;
  return typeof require === "function" ? require("./release-axis.js") : null;
}
function veTcRow(rel) {
  var axis = veAxis(), row = axis ? axis.resolve(rel) : null, lb = row ? row.labels || {} : {};
  return lb.TC && !lb.CP && !lb.AP && !lb.FO ? row : null;
}
function veReleaseShown(rel) {
  var s = rel == null ? "" : String(rel), row = s ? veTcRow(s) : null;
  if (!row) return s;
  return (row.store_tags || []).concat(row.cache_folders || []).indexOf(s) >= 0 ? String(row.key) : s;
}
function veReleasesShown(rels) { return (rels || []).map(veReleaseShown).join(", "); }
// Umkehrung für Adressen (from/to): ein TC-Schlüssel (TC-1.1) nennt den Store-Tag aus present, der ihn trägt.
function veReleaseStored(rel, present) {
  var s = rel == null ? "" : String(rel), row = s ? veTcRow(s) : null;
  if (!row || String(row.key) !== s || (present || []).indexOf(s) >= 0) return s;
  var hit = (present || []).filter(function (p) { return veReleaseShown(p) === s; })[0];
  return hit || s;
}
// Anfangswunsch from/to der Adresse über veReleaseStored auf die Store-Tags der Fassungen bzw. des Wegfalls.
function veStoredPair(rec, from, to) {
  var known = (rec.versions || []).map(function (v) { return v.release; }).concat((rec.lifecycle || {}).dropped_in || []);
  return [from && veReleaseStored(from, known), to && veReleaseStored(to, known)];
}
// Spanne der Elementzeile (explorer-zeile-1208) als Stücke, zwischen denen die Metazeile umbrechen darf: ein
// Stück, oder zwei (Start mit Wartungslinie und Vorgänger-Link, »–Ende«), wenn der Start eine Wartungslinie trägt;
// nie in einem Release, Badge oder Link. Das HTML aller Stücke hintereinander ist die Spanne der einzeiligen Zeile.
// Ein Release einer Wartungslinie trägt Badge und Vorgänger-Link wie releaseMarkHtml; der Link nennt in title und
// aria-label Release, Linie mit Abzweig und Vorgänger (»R3.2.3 · Wartungslinie CP-3.x, zweigt von 3.1 ab ·
// Vorgänger R3.1.5«), damit der Abzweig, sonst nur im title des Badges, auch per Tastatur und Screenreader
// erreichbar ist.
// Außerhalb der Fabrik; der Kern liefert Linie (branchInfo) und Vorgänger (predecessorTag).
var VE_HTML_ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function veEscHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function veEscChar(c) { return VE_HTML_ESC[c]; });
}
function veReleaseRowMarkHtml(rel, tr, core) {
  var nav = core.branchInfo(rel);
  if (!nav) return veEscHtml(veReleaseShown(rel));
  var pred = core.predecessorTag(rel, nav.platform);
  var tip = nav.fork ? tr("rel_branch_tip", { line: nav.line, fork: nav.fork })
    : tr("rel_branch_nofork", { line: nav.line });
  var html = veEscHtml(rel) + ' <span class="ve-branch-badge" title="' + veEscHtml(tip) + '">' + veEscHtml(nav.line) +
    "</span>";
  if (!pred) return html;
  var predText = tr("rel_pred", { rel: pred }), label = veEscHtml([rel, tip, predText].join(" · "));
  return html + ' <a class="ve-pred-link" data-pred-of="' + veEscHtml(rel) + '" href="#release=' + veEscHtml(pred) +
    '" title="' + label + '" aria-label="' + label + '">' + veEscHtml(predText) + "</a>";
}
function veReleaseRowSpanParts(relA, relB, tr, core) {
  var start = veReleaseRowMarkHtml(relA, tr, core);
  if (relA === relB) return [start];
  var end = "–" + veReleaseRowMarkHtml(relB, tr, core);
  return core.branchInfo(relA) ? [start, end] : [start + end];
}

function veAppendSnippetGap(segs, gap, entry, screenshot, crop) {
  var reason = entry.m === "page_excerpt" ? "page_excerpt" : "none";
  if (gap && gap.reason === reason) {
    gap.releases.push(entry.r);
    if (screenshot && !gap.screenshot) gap.screenshot = screenshot;
    if (crop && !gap.crop_key) Object.assign(gap, crop);
    return gap;
  }
  gap = { type: "nocapture", reason: reason, releases: [entry.r], page: entry.p || null, screenshot: screenshot };
  if (crop) Object.assign(gap, crop);
  segs.push(gap);
  return gap;
}

function veCropBadgePage(seg, info, epochIndex) {
  var rawPage = epochIndex != null ? seg.crop_page :
    (seg.crop_page != null ? seg.crop_page : (seg.page != null ? seg.page : info.page));
  return (typeof rawPage === "number" && Number.isInteger(rawPage) && rawPage > 0)
    ? 'data-unit-page="' + rawPage + '" ' : '';
}

function veSnippetSnapshot(attrs, alt, linkClass) {
  return '<div class="ve-snip-shot" ' + attrs +
    'data-fig-alt="' + alt + '" data-fig-size="thumb" ' +
    'data-full-target="[data-role=sniprev] .' + linkClass + '"></div>';
}

function veSnapshotFrame(image, rect) {
  if (!rect) return image;
  var style = vePctStyle(rect);
  return '<div class="ve-snapshot-frame">' + image +
    '<span class="ve-wordbox" aria-hidden="true" style="' + style + '"></span></div>';
}

function veRelRect(rect) {
  return rect[2] > 0 && rect[3] > 0 &&
    rect.every(function (n) { return Number.isFinite(n) && n >= 0 && n <= 1; }) &&
    rect[0] + rect[2] <= 1.0001 && rect[1] + rect[3] <= 1.0001;
}

function veMarkerRect(row) {
  return veRelRect(row.slice(3, 7));
}

var VE_CROP_KEY_RE = /^SU-[^#]+#(?:0|[1-9][0-9]*)$/;

// Seitenbereich eines Host-Snippets (snippet_part_markers): [Breite_pt, Höhe_pt, [[Crop, x, y, w, h], ...]].
function veMarkerRegion(region) {
  return Array.isArray(region) && region.length === 3 &&
    Number.isFinite(region[0]) && region[0] > 0 && Number.isFinite(region[1]) && region[1] > 0 &&
    Array.isArray(region[2]) && region[2].length >= 2 && region[2].every(function (tile) {
      return Array.isArray(tile) && tile.length === 5 && typeof tile[0] === "string" && VE_CROP_KEY_RE.test(tile[0]) &&
        veRelRect(tile.slice(1));
    });
}

function veCropMarker(info, release) {
  if (!Array.isArray(info.mk)) return null;
  return info.mk.find(function (row) {
    return Array.isArray(row) && (row.length === 7 || (row.length === 8 && veMarkerRegion(row[7]))) &&
      row[0] === release && VE_CROP_KEY_RE.test(row[1]) &&
      Number.isInteger(row[2]) && row[2] > 0 && veMarkerRect(row);
  });
}

function vePctStyle(rect) {
  return ["left", "top", "width", "height"].map(function (prop, i) {
    return prop + ":" + Number((rect[i] * 100).toFixed(2)) + "%";
  }).join(";");
}

// Ein Bild des Seitenbereichs aus den vorhandenen Segmentbildern des Hosts (kein eigener Ausschnitt im Speicher).
function veRegionImage(region, alt, size, fullTarget) {
  var ratio = Number((region.width / region.height).toFixed(4));
  return '<div class="ve-snapshot-region ve-snapshot-region-' + size + '" style="aspect-ratio:' + region.width + " / " +
    region.height + ";--ve-region-ar:" + ratio + '">' + region.tiles.map(function (tile, index) {
      return '<div class="ve-snapshot-tile" ' + tile.attrs + 'data-fig-size="tiny" data-fig-alt="' + alt + '"' +
        (index === 0 && fullTarget ? ' data-full-target="' + fullTarget + '"' : "") +
        ' style="' + vePctStyle(tile.rect) + '"></div>';
    }).join("") + "</div>";
}

function veDetailCropMarkup(attrs, alt, rect, label, region) {
  var image = region ? veRegionImage(region, alt, "detail", "[data-role=snipshot] .ve-snapshot-full") :
    '<div ' + attrs + 'data-fig-size="big" data-fig-alt="' + alt +
    '" data-full-target="[data-role=snipshot] .ve-snapshot-full"></div>';
  return '<div class="ve-snapshot-detail">' + veSnapshotFrame(image, rect) +
    '<a class="ve-snapshot-full" hidden target="_blank" rel="noopener noreferrer" aria-label="' + label + '"></a></div>';
}

function veCropBadgeMarkup(shot, attrs, epochIndex, escape, translate) {
  var linkClass = epochIndex == null ? "" : "ve-snip-shot-link-" + epochIndex;
  var alt = escape(translate("onto_prov_snip") + " " + shot.target);
  if (epochIndex === "detail") return veDetailCropMarkup(attrs, alt, shot.rect, escape(translate("open_image")), shot.region);
  var image = shot.region ? veRegionImage(shot.region, alt, "thumb", "[data-role=sniprev] ." + linkClass) :
    veSnippetSnapshot(attrs, alt, linkClass);
  var snapshot = linkClass ? veSnapshotFrame(image, shot.rect) : "";
  return '<div class="ve-epoch-shot">' + snapshot +
    '<a href="' + escape(shot.url) + '" target="_blank" rel="noopener noreferrer" class="ve-shot-badge' + (linkClass ? " " + linkClass : "") + '"' +
    (!linkClass ? ' ' + attrs : '') + ' title="' + escape(translate("open_page")) + '">' +
    '<span class="ve-shot-icon" aria-hidden="true">🖼️</span> ' + escape(translate("v_snip")) +
    '</a></div>';
}

function veBadgeCrop(seg, marker) {
  var key = marker ? marker[1] : seg.crop_key;
  if (typeof key !== "string" || !key) return { gap: "crop_key_fehlt" };
  var cut = key.lastIndexOf("#");
  if (cut <= 0) return { gap: "crop_key_einheit_fehlt" };
  var segment = key.slice(cut + 1);
  if (!/^(0|[1-9][0-9]*)$/.test(segment)) return { gap: "crop_key_segment_ungueltig" };
  return { unit: key.slice(0, cut), segment: segment };
}

function veBadgeDoc(seg, info) {
  return [seg.doc_id, seg.doc, info.doc_id, info.doc].find(function (doc) {
    return typeof doc === "string" && doc;
  });
}

function veBadgeAttrs(crop, release, doc, page, escape) {
  return 'data-unit-id="' + escape(crop.unit) + '" data-unit-segment="' + escape(crop.segment) + '" ' +
    (release ? 'data-unit-release="' + escape(release) + '" ' : '') +
    (doc ? 'data-unit-doc="' + escape(doc) + '" ' : '') + page;
}

function veBadgeTarget(api, release, info, crop, root) {
  var part = api.part(crop.unit);
  var target = info.id || (part ? part.unitId : crop.unit);
  var url = api.href(root || "", target, null) +
    (release ? "&sfrom=" + encodeURIComponent(release) + "&sto=" + encodeURIComponent(release) : "") +
    (part && target === part.unitId ? "#" + encodeURIComponent(crop.unit) : "");
  return { target: target, url: url };
}

function veBadgeRelease(seg) {
  return (typeof seg.crop_release === "string" && seg.crop_release) ||
    (seg.releases && seg.releases[seg.releases.length - 1]);
}

// Nur der vom Export belegte Schlüssel autorisiert einen Abruf.
function veCropBadgeHtml(api, seg, info, view, epochIndex) {
  seg = seg || {}; info = info || {};
  var render = view.render || {};
  var release = veBadgeRelease(seg);
  var marker = epochIndex == null ? null : veCropMarker(info, release);
  var crop = veBadgeCrop(seg, marker);
  if (crop.gap) return { html: "", gap: crop.gap };
  var escape = render.esc || api.escape;
  var translate = render.t || function (key) { return key; };
  var page = marker ? 'data-unit-page="' + marker[2] + '" ' : veCropBadgePage(seg, info, epochIndex);
  var attrs = veBadgeAttrs(crop, release, veBadgeDoc(seg, info), page, escape);
  var shot = veBadgeTarget(api, release, info, crop, view.root);
  if (marker) shot.rect = marker.slice(3, 7);
  if (marker && marker.length === 8) shot.region = veRegionTiles(marker[7], release, veBadgeDoc(seg, info), marker[2], escape);
  return { html: veCropBadgeMarkup(shot, attrs, epochIndex, escape, translate), gap: null };
}

function veRegionTiles(region, release, doc, page, escape) {
  return { width: region[0], height: region[1], tiles: region[2].map(function (tile) {
    var crop = veBadgeCrop({ crop_key: tile[0] }, null);
    return { attrs: veBadgeAttrs(crop, release, doc, 'data-unit-page="' + page + '" ', escape), rect: tile.slice(1) };
  }) };
}

function veSnippetSnapshotRelease(sortReleases, info) {
  var releases = (info.releases || []).concat((info.rv || []).map(function (row) { return row.r; }));
  (info.series || []).forEach(function (item) { releases = releases.concat(item.releases || []); });
  return sortReleases(releases).pop();
}

function veSnapshotCrop(info, release) {
  return (info.rv || []).find(function (row) { return row.r === release && row.crop_key; }) ||
    (info.series || []).find(function (item) {
      return item.crop_key && (item.releases || []).indexOf(release) >= 0;
    }) || {};
}

function veSnippetSnapshotHtml(api, info, selected, root, render) {
  var release = selected || api.latest(info);
  var crop = veSnapshotCrop(info, release);
  var seg = Object.assign({}, crop, { crop_release: release, crop_page: crop.crop_page ?? crop.page ?? crop.p });
  return api.badge(seg, info, root, render, "detail").html;
}

function veSnippetFigureId(info) {
  var ref = Array.isArray(info.fig) ? info.fig[2] : info.id;
  return /^FIG-/.test(ref) ? ref : "";
}

function veSnippetSnapshotGap(info, release, view) {
  var fig = veSnippetFigureId(info);
  var figure = fig || info.kind === "figure" || info.src === "figure";
  var trace = (info.rv || []).some(function (row) { return row.r === release && row.m === "trace"; });
  var key = figure ? "snip_image_figure" : trace ? "snip_image_trace" : "snip_image_missing";
  var link = fig ? ' <a href="' + view.esc(view.core.figureHref(view.root, fig, null)) + '">' +
    view.esc(view.t("v_fig")) + '</a>' : "";
  return '<p class="ve-muted">' + view.esc(view.t(key)) + link + '</p>';
}

function veSnippetSnapshotUpdater(box, info, view) {
  return function (selected) {
    if (!box) return;
    var release = selected || view.core.snippetSnapshotRelease(info);
    box.innerHTML = view.core.snippetSnapshotHtml(info, release, view.root, view) ||
      view.evidence(info, release) || veSnippetSnapshotGap(info, release, view);
    view.observe(box);
  };
}

(function (root, factory) {
  var core = factory();
  core.decodeOntoProvRow = veOntoProvRow;
  core.decodeOntoGroupRow = veOntoGroupRow;
  core.fetchOntoGroupRow = veOntoGroupFetch;
  core.ontoStem = veOntoStem;
  core.ontoReadingQuery = veOntoReadingQuery;
  core.ontoFromQuery = veOntoFromQuery;
  core.stmtFrom = veStmtFrom;
  core.ontoDocTitle = veOntoDocTitle;
  core.decodeOntoPostings = veOntoPostings;
  core.releaseShown = veReleaseShown;
  core.releaseStored = veReleaseStored;
  core.releaseRowSpanParts = function releaseRowSpanParts(relA, relB, tr) {
    return veReleaseRowSpanParts(relA, relB, tr || function trKey(k) { return k; }, core);
  };
  if (typeof module === "object" && module.exports) module.exports = core;
  else root.VersionsExplorerCore = core;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Release order comes from static/release-axis.js (a browser global, loaded before this script; under Node
  // the module itself).
  var ReleaseAxis = (typeof self !== "undefined" && self.ReleaseAxis) ||
    (typeof module === "object" && module.exports && typeof require === "function" ? require("./release-axis.js") : null);

  var STATUS = [["new", 1], ["changed", 2], ["removed", 4], ["unchanged", 8]];
  var HAS = ["fig", "snip", "ai", "cit"];

  // URL-Parameter je Bereich: [Zustandsschlüssel, URL-Name, mehrwertig]
  var PARAMS = {
    el: [["q", "q"], ["kind", "kind", 1], ["plat", "plat", 1], ["st", "st", 1], ["doc", "doc", 1],
         ["mod", "mod", 1], ["cl", "cl", 1], ["first", "first"], ["last", "last"], ["chg", "chg"],
         ["has", "has", 1]],
    fig: [["q", "fq"], ["plat", "fplat", 1], ["mod", "fmod", 1], ["doc", "fdoc"], ["multi", "fmulti"],
          ["role", "frole", 1], ["id", "fid"]],
    snip: [["q", "sq"], ["plat", "splat", 1], ["mod", "smod", 1], ["doc", "sdoc"], ["role", "srole", 1],
           ["id", "sid"]],
    // Fragen & Diskussionen (Fragen-Speicher): Art, Status, Plattform, Modul, Gegenstand (qsub, z. B.
    // element:adaptive:SWS_CM_00093). Deep-Link versions.html?tab=q&id=Q-… (id gehört dann der Frage).
    q: [["q", "qq"], ["kind", "qkind", 1], ["st", "qst", 1], ["plat", "qplat", 1], ["mod", "qmod", 1],
        ["sub", "qsub", 1], ["id", "qid"], ["sel", "qsel", 1]]
  };
  var TABS = ["el", "fig", "snip", "q"];
  // Zustand des Dokumentreiters in der URL: Lesesicht rd (Dokumentstamm), Knoten bzw. Einheit hn, Release hr,
  // Kapitel rc, Anforderung hq, Satz bzw. Aussage hs (Reihenfolge der Parameter im Link).
  var DOC_STATE = ["rd", "hn", "hr", "rc", "hq", "hs", "hz"];
  var VIEWS = ["ver", "fig", "snip", "cit"];
  var PLATFORMS = ["AP", "CP", "FO", "TC"];
  var UNIVERSES = ["CP", "AP", "FO", "TC", "other"];
  var GAP_PLATFORM = "gap";
  var TC_GAP_LABEL_DE = "TC-Daten fehlen im Bestand";
  var PLAT_LABELS_DE = {
    AP: "Adaptive (AP)",
    CP: "Classic (CP)",
    FO: "Foundation (FO)",
    TC: "Abnahmetests (TC)",
    gap: "ohne belegte Heimat",
    tc_gap: TC_GAP_LABEL_DE
  };

  function isPlatformGap(val) {
    var s = String(val || "");
    return s === "tc_gap" || s === TC_GAP_LABEL_DE || s.indexOf("fehlen im Bestand") >= 0;
  }

  function platformLabel(val, tr) {
    // Leere Plattform ist eine Lücke (Vollbau 01.12.: Facette „30.263“ ohne Beschriftung); mit Katalog lokalisiert
    // (plat_gap, plat_tc_gap), ohne Katalog das deutsche Label aus PLAT_LABELS_DE. Jede TC-Lücke heißt plat_tc_gap.
    var s = String(val || GAP_PLATFORM);
    if (isPlatformGap(s)) s = "tc_gap";
    if (tr && typeof tr === "function") {
      var k = "plat_" + s;
      var out = tr(k);
      if (out && out !== k) return out;
    }
    return Object.prototype.hasOwnProperty.call(PLAT_LABELS_DE, s) ? PLAT_LABELS_DE[s] : s;
  }

  function elementPlatformCode(rec) {
    rec = rec || {};
    var el = rec.element || {};
    if (el.platform === GAP_PLATFORM || el.universe === GAP_PLATFORM || isPlatformGap(el.platform) || isPlatformGap(el.universe)) {
      return GAP_PLATFORM;
    }
    if (rec.citation_only) {
      var refPlat = String(el.platform || el.universe || "");
      return PLATFORMS.indexOf(refPlat) >= 0 ? refPlat : GAP_PLATFORM;
    }
    if (PLATFORMS.indexOf(String(el.platform || "")) >= 0) return String(el.platform);
    var parts = String(rec.canonical_id || "").split("/");
    if (parts[0] === "AUTOSAR" && PLATFORMS.indexOf(parts[1]) >= 0) return parts[1];
    if (PLATFORMS.indexOf(String(el.universe || "")) >= 0) return String(el.universe);
    return GAP_PLATFORM;
  }

  function elementPlatformLabel(rec, tr) {
    return platformLabel(elementPlatformCode(rec), tr);
  }

  function rowPlatformLabel(idx, i, tr) {
    var plat = (idx && idx.dict && idx.dict.plat && idx.plat && idx.dict.plat[idx.plat[i]]) || GAP_PLATFORM;
    return plat === GAP_PLATFORM || isPlatformGap(plat) ? platformLabel(plat, tr) : plat;
  }

  function platformFacetItems(idx, res, tr) {
    var plats = (idx && idx.dict && idx.dict.plat) || [];
    var counts = (res && res.counts && res.counts.plat) || {};
    return plats.map(function (v, k) {
      var gap = isPlatformGap(v);
      return {
        code: v,
        label: platformLabel(v, tr),
        count: gap ? null : (counts[k] || 0),
        isGap: gap,
        filterable: !gap
      };
    });
  }

  function renderPlatformFacetHtml(idx, res, selected, tr) {
    var selArr = Array.isArray(selected) ? selected : (selected ? [selected] : []);
    return platformFacetItems(idx, res, tr).map(function (it) {
      if (it.isGap) {
        return '<span class="ve-fgap" data-fgap="plat">' + escHtml(it.label) + "</span>";
      }
      var on = selArr.indexOf(it.code) >= 0;
      var c = it.count || 0;
      return '<button type="button" class="ve-fchip' + (on ? " is-on" : "") + '" data-fkey="plat" data-fval="' +
        escHtml(it.code) + '" aria-pressed="' + (on ? "true" : "false") + '"' + (!c && !on ? " disabled" : "") +
        '><span class="ve-fchip-l">' + escHtml(it.label) + '</span><span class="ve-fchip-n">' + c + "</span></button>";
    }).join("");
  }

  function emptyState() {
    // from/to: Vergleich im Element-Viewer (Releases); ffrom/fto bzw. sfrom/sto: Schaubild-Reihe (Fassungen)
    // bzw. Snippet (Releases). Sie gehören zur Auswahl, nicht zu den Filtern (zählen nicht in activeCount).
    var s = { tab: "el", id: "", view: "ver", from: "", to: "", ffrom: "", fto: "", sfrom: "", sto: "", hn: "", hr: "", hs: "", hz: "", rd: "", rc: "", hq: "", el: {}, fig: {}, snip: {}, q: {} };
    TABS.forEach(function (t) {
      PARAMS[t].forEach(function (p) { s[t][p[0]] = p[2] ? [] : ""; });
      s[t].o = emptyChain();      // Kette aus Sortier- und Gruppierungsschritten, kein Filter
    });
    return s;
  }

  function parseState(search) {
    var u = new URLSearchParams(search || "");
    var s = emptyState();
    var tab = u.get("tab");
    if (TABS.indexOf(tab) >= 0) s.tab = tab;
    s.id = (u.get("id") || "").trim();
    // Aussage der Leitfäden: versions.html?tab=st&id=ST-…&el=<Elementdatei> (lib_statements.statement_href). Das
    // Blatt der Aussage steht über dem Explorer; die id gehört dann der Aussage, nicht einem Element.
    if (tab === "st") { s.stmt = { id: s.id, el: (u.get("el") || "").trim() }; s.id = ""; }
    var view = u.get("view");
    if (VIEWS.indexOf(view) >= 0) s.view = view;
    s.from = (u.get("from") || u.get("fromRel") || "").trim();
    s.to = (u.get("to") || u.get("toRel") || "").trim();
    ["ffrom", "fto", "sfrom", "sto"].forEach(function (k) { s[k] = (u.get(k) || "").trim(); });
    DOC_STATE.forEach(function (k) { s[k] = (u.get(k) || "").trim(); });
    TABS.forEach(function (t) {
      PARAMS[t].forEach(function (p) {
        var v = u.get(p[1]);
        if (v == null && t === "el" && p[0] === "q") v = u.get("query");
        if (v == null) return;
        s[t][p[0]] = p[2] ? v.split(",").map(function (x) { return x.trim(); }).filter(Boolean) : v.trim();
      });
      s[t].o = chainFromParams(t, u);
    });
    // Deep-Link einer Frage: versions.html?tab=q&id=Q-… (die Diskussionsverweise der Guides)
    if (s.tab === "q" && !s.q.id && /^Q-[0-9a-f]{16}$/.test(s.id)) { s.q.id = s.id; s.id = ""; }
    return s;
  }

  function serializeState(s) {
    var u = new URLSearchParams();
    // Das Aussagenblatt bleibt im Link, bis ein Element oder ein anderer Reiter gewählt wird.
    var stmt = s.stmt && s.stmt.id && !s.id && (!s.tab || s.tab === "el") ? s.stmt : null;
    if (stmt) u.set("tab", "st");
    if (s.tab && s.tab !== "el") u.set("tab", s.tab);
    TABS.forEach(function (t) {
      PARAMS[t].forEach(function (p) {
        var v = s[t][p[0]];
        if (p[2]) { if (v && v.length) u.set(p[1], v.join(",")); }
        else if (v) u.set(p[1], v);
      });
      var ot = chainText(s[t].o);
      if (ot) u.set(ORDER_PARAMS[t], ot);
    });
    // Frage im eigenen Reiter: kanonisch als id (versions.html?tab=q&id=Q-…), solange kein Element offen ist
    if (s.tab === "q" && s.q.id && !s.id) { u.delete("qid"); u.set("id", s.q.id); }
    if (s.id) u.set("id", s.id);
    if (stmt) { u.set("id", stmt.id); if (stmt.el) u.set("el", stmt.el); }
    if (s.id && s.view && s.view !== "ver") u.set("view", s.view);
    if (s.id && s.from && s.to) { u.set("from", s.from); u.set("to", s.to); }
    if (s.fig.id && s.ffrom && s.fto) { u.set("ffrom", s.ffrom); u.set("fto", s.fto); }
    if (s.snip.id && s.sfrom && s.sto) { u.set("sfrom", s.sfrom); u.set("sto", s.sto); }
    // rd, hn, hr, rc, hq und hs gehören nur zum Dokumentreiter. Andere Reiter tragen sie nicht.
    if (s.tab === "doc") DOC_STATE.forEach(function (k) { if (s[k]) u.set(k, s[k]); });
    var out = u.toString().replace(/%2C/g, ",").replace(/%3A/g, ":").replace(/%7E/gi, "~");
    return out ? "?" + out : "";
  }

  // Zusatzreiter aus static/onto-explorer.js. Ihre Parameter stehen nur im Link, solange der Reiter offen ist:
  // Ontologie en (Entität), od (Tiefe 2|3), orel (Release: R2 · R1,R3 · R1..R3), ocl (Klasse der Übersicht);
  // Änderungssätze cdoc, cplat, cfrom, cto, cchg, csort, cq, Änderungsansicht cp, cu, cst, ci. Deep-Link: versions.html?tab=onto&en=EN-…
  var XTABS = ["onto", "cs"];
  var XPARAMS = { onto: ["en", "od", "orel", "ocl"], cs: ["cdoc", "cplat", "cfrom", "cto", "cchg", "csort", "cq", "cp", "cu", "cst", "ci", "cr"] };
  function parseExtra(search) {
    var u = new URLSearchParams(search || ""), tab = u.get("tab");
    var x = { tab: XTABS.indexOf(tab) >= 0 ? tab : "" };
    XTABS.forEach(function (name) {
      x[name] = {};
      XPARAMS[name].forEach(function (key) {
        var v = (u.get(key) || "").trim();
        if (v) x[name][key] = v;
      });
    });
    return x;
  }
  function mergeExtra(qs, tab, x) {
    var u = new URLSearchParams(String(qs || "").replace(/^\?/, ""));
    XTABS.forEach(function (name) {
      XPARAMS[name].forEach(function (key) {
        var v = name === tab && x && x[name] ? x[name][key] : "";
        if (v) u.set(key, v); else u.delete(key);
      });
    });
    if (XTABS.indexOf(tab) >= 0) u.set("tab", tab);
    var out = u.toString().replace(/%7C/gi, "|").replace(/%2C/g, ",").replace(/%3A/g, ":").replace(/%7E/gi, "~");
    return out ? "?" + out : "";
  }
  // Shard eines sortierten Verzeichnisses (erster Schlüssel je Shard): der letzte mit first <= key, sonst -1.
  function shardIndex(first, key) {
    var lo = 0, hi = (first || []).length - 1, at = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (first[mid] <= key) { at = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return at;
  }

  function activeCount(s, tab) {
    var n = 0;
    PARAMS[tab].forEach(function (p) {
      if (p[0] === "q" || p[0] === "id") return;
      var v = s[tab][p[0]];
      n += p[2] ? v.length : (v ? 1 : 0);
    });
    return n;
  }

  // ------------------------------------------------------------------ Elementindex

  function decodeElements(raw) {
    var c = raw.cols;
    var n = c.id.length;
    var nm = raw.names || {};
    var zeros = function () { var a = new Array(n); for (var z = 0; z < n; z++) a[z] = 0; return a; };
    var plats = (raw.platforms || []).slice();
    var platGaps = (raw.platform_gaps || []).slice();
    var idx = {
      n: n, ids: c.id, names: c.name, kind: c.kind, mod: c.mod, cl: c.cl, doc: c.doc, plat: c.plat,
      rel: c.rel, chg: c.chg, first: c.first, last: c.last, st: c.st, nv: c.nv, fig: c.fig, snip: c.snip,
      ai: c.ai, page: c.page, cit: c.cit || zeros(), ref: c.ref || zeros(), full: true,
      stems: { rec: nm.records || {}, item: nm.items || {}, ref: nm.refs || {} },
      dict: { kind: raw.kinds, plat: plats, platGaps: platGaps, doc: raw.docs, mod: raw.modules, cl: raw.clusters,
              rel: raw.releases, modUni: raw.module_universe || [] },
      aliases: raw.aliases || {}, lower: null,
      counts: raw.counts || {}, byId: new Map(), hay: null,
      // Suchtext erst bei der ersten Suche (haystack): spart beim Start ~43 000 Zeichenketten
      mkHay: function () {
        var h = new Array(n);
        for (var k = 0; k < n; k++) {
          var m = c.mod[k] >= 0 ? raw.modules[c.mod[k]] : "";
          h[k] = (c.id[k] + " " + (c.name[k] || "") + " " + m).toLowerCase();
        }
        return h;
      }
    };
    for (var i = 0; i < n; i++) idx.byId.set(c.id[i], i);
    return idx;
  }

  // Kleinschreibung des Suchtexts je Eintrag, beim ersten Bedarf gebaut
  function haystack(idx) {
    if (!idx.hay) idx.hay = idx.mkHay();
    return idx.hay;
  }

  // Zitierte Kennung -> Index des Elements: exakt, über einen Alias (andere Schreibweise)
  // oder eindeutig ohne Groß-/Kleinschreibung; sonst -1
  function resolveId(idx, id) {
    if (!idx) return -1;
    if (idx.byId.has(id)) return idx.byId.get(id);
    var a = idx.aliases && idx.aliases[id];
    if (a && idx.byId.has(a)) return idx.byId.get(a);
    if (!idx.lower) {
      idx.lower = new Map();
      idx.ids.forEach(function (x, k) {
        var key = x.toLowerCase();
        idx.lower.set(key, idx.lower.has(key) ? -2 : k);
      });
    }
    var k = idx.lower.get(String(id).toLowerCase());
    return k >= 0 ? k : -1;
  }

  // Rückfall ohne Explorer-Index: versions/catalog.json (Plattform, Releases, Wegfall)
  function decodeCatalog(items) {
    var rels = {};
    var platSeen = {};
    items.forEach(function (it) {
      (it.releases || []).forEach(function (r) { rels[r] = 1; });
      var p = it.platform || GAP_PLATFORM;
      platSeen[p] = 1;
    });
    var releases = Object.keys(rels).sort();
    var ri = {};
    releases.forEach(function (r, i) { ri[r] = i; });
    var plats = Object.keys(platSeen).sort();
    var cols = { id: [], name: [], kind: [], mod: [], cl: [], doc: [], plat: [], rel: [], chg: [], first: [],
                 last: [], st: [], nv: [], fig: [], snip: [], ai: [], page: [] };
    var recStems = {};
    items.forEach(function (it) {
      var m = /^versions\/data\/(.+)\.json$/.exec(it.file || "");
      if (m && m[1] !== it.id) recStems[it.id] = m[1];
      var mask = 0, first = -1, last = -1;
      (it.releases || []).forEach(function (r) {
        var k = ri[r]; mask |= (1 << k);
        if (first < 0 || k < first) first = k;
        if (k > last) last = k;
      });
      var p = it.platform || GAP_PLATFORM;
      cols.id.push(it.id); cols.name.push(""); cols.kind.push(-1); cols.mod.push(-1); cols.cl.push(-1);
      cols.doc.push(-1); cols.plat.push(plats.indexOf(p)); cols.rel.push(mask);
      cols.chg.push(0); cols.first.push(first); cols.last.push(last);
      cols.st.push(it.is_dropped ? 4 : 0); cols.nv.push(it.version_count || 0);
      cols.fig.push(0); cols.snip.push(0); cols.ai.push(0); cols.page.push(0);
    });
    var idx = decodeElements({ cols: cols, kinds: [], platforms: plats, docs: [], modules: [], clusters: [],
                               releases: releases, names: { records: recStems } });
    idx.full = false;
    return idx;
  }

  // Facettengruppen. type: one (ein Wert je Eintrag), many (Liste von Werten),
  // bits (Bitmaske, ODER), flags (Bitmaske, UND-verknüpfte Merkmale)
  function elementGroups(idx) {
    var g = [
      { key: "kind", type: "one", get: function (i) { return idx.kind[i]; }, values: idx.dict.kind },
      { key: "plat", type: "one", get: function (i) { return idx.plat[i]; }, values: idx.dict.plat },
      { key: "st", type: "bits", get: function (i) { return idx.st[i]; },
        values: STATUS.map(function (s) { return s[0]; }), bit: function (k) { return STATUS[k][1]; } },
      { key: "doc", type: "one", get: function (i) { return idx.doc[i]; }, values: idx.dict.doc },
      { key: "mod", type: "one", get: function (i) { return idx.mod[i]; }, values: idx.dict.mod },
      { key: "cl", type: "one", get: function (i) { return idx.cl[i]; }, values: idx.dict.cl },
      { key: "first", type: "one", get: function (i) { return idx.first[i]; }, values: idx.dict.rel },
      { key: "last", type: "one", get: function (i) { return idx.last[i]; }, values: idx.dict.rel },
      { key: "chg", type: "bits", get: function (i) { return idx.chg[i]; }, values: idx.dict.rel,
        bit: function (k) { return 1 << k; } },
      { key: "has", type: "flags", values: HAS, get: function (i) {
        return (idx.fig[i] > 0 ? 1 : 0) | (idx.snip[i] > 0 ? 2 : 0) | (idx.ai[i] ? 4 : 0) | (idx.cit[i] > 0 ? 8 : 0);
      }, bit: function (k) { return 1 << k; } }
    ];
    return g;
  }

  // Auswahl (Werte als Text aus der URL) -> Codes der Gruppe
  function selectionCodes(group, selected) {
    var sel = Array.isArray(selected) ? selected : (selected ? [selected] : []);
    if (!sel.length) return [];
    var codes = [];
    sel.forEach(function (v) {
      if (group.key === "plat" && isPlatformGap(v)) {
        codes.push(-999);
        return;
      }
      var k = group.values.indexOf(v);
      codes.push(k >= 0 ? k : -999);
    });
    return codes;
  }

  function groupMatches(group, codes, i) {
    if (!codes.length) return true;
    var v = group.get(i);
    if (group.type === "one") return codes.indexOf(v) >= 0;
    if (group.type === "many") {
      for (var m = 0; m < v.length; m++) if (codes.indexOf(v[m]) >= 0) return true;
      return false;
    }
    if (group.type === "bits") {
      for (var a = 0; a < codes.length; a++) if (v & group.bit(codes[a])) return true;
      return false;
    }
    for (var b = 0; b < codes.length; b++) if (!(v & group.bit(codes[b]))) return false;
    return true;
  }

  function countValues(group, i, counts) {
    var v = group.get(i);
    if (group.type === "one") { if (v >= 0) counts[v] = (counts[v] || 0) + 1; return; }
    if (group.type === "many") {
      for (var m = 0; m < v.length; m++) counts[v[m]] = (counts[v[m]] || 0) + 1;
      return;
    }
    for (var k = 0; k < group.values.length; k++) {
      if (v & group.bit(k)) counts[k] = (counts[k] || 0) + 1;
    }
  }

  /**
   * Facettensuche mit disjunktiven Zählungen: Der Zähler eines Werts gibt an,
   * wie viele Treffer es mit allen übrigen Filtern und diesem Wert gäbe.
   * textMatch(i) -> bool filtert vorab (Freitext).
   */
  function facetFilter(n, groups, selection, textMatch) {
    var codes = groups.map(function (g) { return selectionCodes(g, selection[g.key]); });
    var counts = groups.map(function () { return {}; });
    var matches = [];
    var G = groups.length;
    for (var i = 0; i < n; i++) {
      if (textMatch && !textMatch(i)) continue;
      var fails = 0, failG = -1;
      for (var g = 0; g < G; g++) {
        if (!groupMatches(groups[g], codes[g], i)) {
          fails++; failG = g;
          if (fails > 1) break;
        }
      }
      if (fails === 0) {
        matches.push(i);
        for (var h = 0; h < G; h++) countValues(groups[h], i, counts[h]);
      } else if (fails === 1 && groups[failG].type !== "flags") {
        countValues(groups[failG], i, counts[failG]);
      }
    }
    var byKey = {};
    groups.forEach(function (g, k) { byKey[g.key] = counts[k]; });
    return { matches: matches, counts: byKey };
  }

  function textMatcher(hay, q) {
    var terms = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return null;
    return function (i) {
      var h = hay[i];
      for (var k = 0; k < terms.length; k++) if (h.indexOf(terms[k]) < 0) return false;
      return true;
    };
  }

  // Exakte Kennung schlägt Teilstring: „SWS_Can_1“ trifft nicht zusätzlich „SWS_Can_10“.
  // Alles andere bleibt Freitext. Eine leere Anfrage filtert nicht.
  function searchMatcher(idx, q) {
    var query = String(q || "").trim();
    if (!query) return null;
    if (idx && idx.byId && idx.byId.has(query)) {
      var hit = idx.byId.get(query);
      return function (i) { return i === hit; };
    }
    return textMatcher(haystack(idx), query);
  }

  function filterElements(idx, sel) {
    return facetFilter(idx.n, elementGroups(idx), sel, searchMatcher(idx, sel.q));
  }

  // ------------------------------------------------------------------ Schaubilder & Snippets

  // Schaubild-/Snippet-Index. v2 (export_explorer.slim_item_index, "cols"): Wörterbücher, Anzahl der Ziele
  // (nt) und deren Module (mod) sind vorberechnet; der Reiter braucht dafür elements.json nicht. v1 (ältere
  // Indizes, Testdaten: id/title/doc/…/targets je Feld) leitet die Module über elementIdx aus den Zielen ab.
  var ITEM_ROLES = ["constitutive", "heuristic", "mention"];
  function decodeItems(raw, elementIdx) {
    var v2 = !!(raw && raw.cols);
    var c = v2 ? raw.cols : raw;
    var n = c.id.length;
    var it = { n: n, ids: c.id, title: c.title, page: c.page, v2: v2,
               platCode: null, docCode: null, roleBits: null, modBits: null, nt: null, relCode: null,
               nser: c.nser || null, conf: c.conf || null, sha: v2 ? null : (c.sha || null),
               hay: null, byId: new Map(), names: (v2 && raw.names) || {}, counts: (v2 && raw.counts) || null,
               // Rohkopf: aliases (SU -> FIG, gefaltete Schaubild-Einheiten) und matrix_basis (E8) liest die Ansicht dort.
               raw: raw,
               dict: { plat: [], doc: [], role: ITEM_ROLES.slice(), mod: [], modUni: [], relsets: [] } };
    for (var i = 0; i < n; i++) it.byId.set(c.id[i], i);
    if (v2) {
      it.platCode = c.plat; it.docCode = c.doc; it.roleBits = c.role; it.modBits = c.mod; it.nt = c.nt;
      it.relCode = c.rel;
      it.dict.plat = (raw.platforms || []).slice(); it.dict.doc = raw.docs || []; it.dict.relsets = raw.relsets || [];
      it.dict.mod = raw.modules || []; it.dict.modUni = raw.module_universe || [];
      if (raw.roles && raw.roles.length) it.dict.role = raw.roles.slice();
    } else {
      var plats = it.dict.plat, docs = it.dict.doc, rels = it.dict.relsets, pi = {}, di = {}, ri = {};
      it.platCode = new Array(n); it.docCode = new Array(n); it.roleBits = new Array(n); it.modBits = new Array(n);
      it.nt = new Array(n); it.relCode = new Array(n);
      var mods = elementIdx && elementIdx.full ? elementIdx.dict.mod : [];
      it.dict.mod = mods;
      it.dict.modUni = (elementIdx && elementIdx.dict.modUni) || [];
      // Ältere Indizes ohne role-Spalte bleiben filterbar (keine Rolle = kein Treffer bei gesetztem Filter).
      var roleCol = Array.isArray(c.role) ? c.role : [];
      for (var j = 0; j < n; j++) {
        var p = c.plat[j] || "";
        if (!(p in pi)) { pi[p] = plats.length; plats.push(p); }
        it.platCode[j] = pi[p];
        var d = c.doc[j] || "";
        if (!(d in di)) { di[d] = docs.length; docs.push(d); }
        it.docCode[j] = di[d];
        var rs = (c.rel && c.rel[j]) || "";
        if (!(rs in ri)) { ri[rs] = rels.length; rels.push(rs); }
        it.relCode[j] = ri[rs];
        var rb = 0;
        String(roleCol[j] || "").split(",").forEach(function (r) {
          var k = ITEM_ROLES.indexOf(r); if (k >= 0) rb |= (1 << k);
        });
        it.roleBits[j] = rb;
        var tg = c.targets[j] || [];
        it.nt[j] = tg.length;
        var ms = [];
        if (mods.length) {
          tg.forEach(function (tid) {
            var e = elementIdx.byId.get(tid);
            if (e != null && elementIdx.mod[e] >= 0 && ms.indexOf(elementIdx.mod[e]) < 0) ms.push(elementIdx.mod[e]);
          });
        }
        it.modBits[j] = ms;
      }
    }
    if (!it.nser) { it.nser = new Array(n); for (var z = 0; z < n; z++) it.nser[z] = 0; }
    it.seriesEntries = Array.isArray(c.seriesEntries) ? c.seriesEntries : null;
    if (!it.seriesEntries && Array.isArray(c.series) && c.series.length === n) {
      it.seriesEntries = c.series.map(function (spans) {
        if (!Array.isArray(spans)) return null;
        return spans.some(seriesHasEntries) ? spans.length : 0;
      });
    }
    var D = it.dict.doc, dc = it.docCode;
    it.docOf = function (k) { return D[dc[k]] || ""; };
    it.mkHay = function () {
      var h = new Array(n);
      for (var k = 0; k < n; k++) h[k] = (c.id[k] + " " + (c.title[k] || "") + " " + (D[dc[k]] || "")).toLowerCase();
      return h;
    };
    // Dokumente alphabetisch für die Auswahlliste
    it.docOrder = D.map(function (x, k) { return k; }).sort(function (a, b) {
      return String(D[a]).localeCompare(String(D[b]));
    });
    return it;
  }

  // Braucht ein Schaubild-/Snippet-Index elements.json zum Dekodieren (v1: Module aus den Zielen)?
  function itemsNeedElements(raw) { return !(raw && raw.cols); }

  function itemGroups(it, kind) {
    var g = [
      { key: "plat", type: "one", get: function (i) { return it.platCode[i]; }, values: it.dict.plat },
      { key: "doc", type: "one", get: function (i) { return it.docCode[i]; }, values: it.dict.doc },
      { key: "mod", type: "many", get: function (i) { return it.modBits[i]; }, values: it.dict.mod }
    ];
    // Konstitutiv/heuristisch gilt für Snippets und Schaubilder (Matrix-Rolle je Zuordnung).
    // Bildreihen bleiben ein zusätzliches Kriterium nur der Schaubilder.
    g.push({ key: "role", type: "bits", get: function (i) { return it.roleBits[i]; }, values: it.dict.role,
             bit: function (k) { return 1 << k; } });
    if (kind === "fig") {
      g.push({ key: "multi", type: "flags", get: function (i) { return it.nser[i] > 1 ? 1 : 0; }, values: ["1"],
               bit: function () { return 1; } });
    }
    return g;
  }

  // Katalog und Filterliste: gleicher Start in allen Reitern. Eine Auswahl, auch per Deep-Link,
  // klappt sie nicht ein; das tut nur der Schalter.
  function catalogCollapsedOnLoad() { return false; }

  function filterItems(it, kind, sel) {
    var res = facetFilter(it.n, itemGroups(it, kind), sel, searchMatcher(it, sel.q));
    // A series row with no entries is not a result. Snippet rows without that column stay.
    if (kind !== "snip" || !it.seriesEntries) return res;
    return {
      matches: res.matches.filter(function (i) { return it.seriesEntries[i] !== 0; }),
      counts: res.counts
    };
  }

  // ------------------------------------------------------------------ Fragen & Diskussionen

  // Index der Fragen (export_questions.py, versions-explorer-questions@1): Wörterbücher für Art, Status, Plattform,
  // Modul, Ausgang und Gegenstände; Suchtext = Kennung, Frage und "x" (Annahme, Begründung, englische Form,
  // Verlauf, Gegenstände).
  function decodeQuestions(raw) {
    var c = raw.cols, n = c.id.length;
    var qplats = (raw.platforms || []).slice();
    var D = { n: n, ids: c.id, title: c.title, kind: c.kind, st: c.st, plat: c.plat, modBits: c.mod, sub: c.sub,
              oc: c.oc, na: c.na, ne: c.ne || [], at: c.at || [], rk: c.rk || [], x: c.x || [], asr: c.asr || [], cs: c.cs, byId: new Map(),
              hay: null, counts: raw.counts || null, names: {},
              dict: { kind: raw.kinds || [], st: raw.statuses || [], plat: qplats, mod: raw.modules || [],
                      modUni: raw.module_universe || [], oc: raw.outcomes || [], sub: raw.subjects || [] } };
    for (var i = 0; i < n; i++) D.byId.set(c.id[i], i);
    D.mkHay = function () {
      var h = new Array(n);
      for (var k = 0; k < n; k++) h[k] = (c.id[k] + " " + (c.title[k] || "") + " " + ((c.x && c.x[k]) || "")).toLowerCase();
      return h;
    };
    return D;
  }

  function questionGroups(D) {
    return [
      { key: "kind", type: "one", get: function (i) { return D.kind[i]; }, values: D.dict.kind },
      { key: "st", type: "one", get: function (i) { return D.st[i]; }, values: D.dict.st },
      { key: "plat", type: "one", get: function (i) { return D.plat[i]; }, values: D.dict.plat },
      { key: "mod", type: "many", get: function (i) { return D.modBits[i] || []; }, values: D.dict.mod },
      { key: "sub", type: "many", get: function (i) { return D.sub[i] || []; }, values: D.dict.sub }
    ];
  }

  function filterQuestions(D, sel) {
    return facetFilter(D.n, questionGroups(D), sel, searchMatcher(D, sel.q));
  }

  // Gegenstand einer Frage (subject_key "art:plattform:name") -> {type, platform, name}
  function parseSubject(key) {
    var m = /^([a-z]+):([a-z]*):(.+)$/.exec(String(key || ""));
    return m ? { type: m[1], platform: m[2], name: m[3] } : { type: "", platform: "", name: String(key || "") };
  }

  // ------------------------------------------------------------------ Gruppieren & Sortieren
  // Eine abwechselnde Kette Sortierung₁ → Gruppierung₁ → Sortierung₂ → … → Sortierungₙ (Zustand
  // { g: [Feld, …], s: [[{f, d}, …], …] }, s.length = g.length + 1). Ein Sortierblock vor Gruppierung k ordnet die
  // Gruppen dieser Ebene, der letzte Block die Einträge der innersten Gruppen (ohne Gruppen: die ganze Liste).
  // Beides wirkt auf die gefilterte Trefferliste. URL: ein Parameter je Reiter (el o, fig fo, snip so, q qo); Blöcke
  // und Gruppen abwechselnd mit „.“ getrennt, Kriterien kommagetrennt, „-“ vorn = absteigend
  // (z. B. o=-cnt.mod..kind.-nv: Module nach Größe absteigend, darin Arten, Einträge nach Versionen absteigend).
  // Alte Verweise mit getrennten Parametern (g/s, fg/fs, sg/ss, qg/qs) werden beim Laden umgesetzt.
  var ORDER_MAX = 3;                       // nur für alte g/s-Verweise (damals höchstens drei je Liste)
  var ORDER_PARAMS = { el: "o", fig: "fo", snip: "so", q: "qo" };
  var ORDER_LEGACY = { el: ["g", "s"], fig: ["fg", "fs"], snip: ["sg", "ss"], q: ["qg", "qs"] };
  var CNT = "cnt";                         // Sortierkriterium „Anzahl Einträge“ (nur vor einer Gruppierung wirksam)
  var STATUS_PRIO = [4, 1, 2, 8];          // primärer Status: entfallen vor neu vor geändert vor unverändert
  var STATUS_RANK = { 1: 0, 2: 1, 4: 2, 8: 3 };
  var MISSING = -1;                        // fehlender Wert: Gruppe „ohne Angabe“, beim Sortieren immer zuletzt

  function lowerRank(strings) {
    // Rang je Eintrag nach Kleinschreibung (schneller als localeCompare). Gleiche Werte bekommen den gleichen Rang,
    // damit Minimum/Maximum zweier Gruppen gleichstehen können und der Gruppenschlüssel entscheidet.
    var n = strings.length, idx = new Array(n), low = new Array(n), rank = new Float64Array(n);
    for (var i = 0; i < n; i++) { idx[i] = i; low[i] = String(strings[i] || "").toLowerCase(); }
    idx.sort(function (a, b) { return low[a] < low[b] ? -1 : low[a] > low[b] ? 1 : a - b; });
    for (var k = 0, r = 0; k < n; k++) {
      if (k && low[idx[k]] !== low[idx[k - 1]]) r = k;
      rank[idx[k]] = strings[idx[k]] ? r : MISSING;
    }
    return rank;
  }
  function dictRank(values) {
    // Code -> Rang nach Beschriftung (alphabetisch)
    var r = lowerRank(values), out = {};
    for (var k = 0; k < values.length; k++) out[k] = r[k];
    return out;
  }
  function codeKeys(codes, rank) {
    var n = codes.length, out = new Float64Array(n);
    for (var i = 0; i < n; i++) { var c = codes[i]; out[i] = c == null || c < 0 || rank[c] === MISSING ? MISSING : rank[c]; }
    return out;
  }
  function numKeys(n, get) {
    var out = new Float64Array(n);
    for (var i = 0; i < n; i++) { var v = get(i); out[i] = v == null || v < 0 ? MISSING : v; }
    return out;
  }
  // Release-Menge (Text „R19-11 R20-11“) -> erstes/letztes Release als Rang über alle vorkommenden Releases
  function relsetEnds(D) {
    if (D._relEnds) return D._relEnds;
    var sets = D.dict.relsets || [], all = [];
    var parts = sets.map(function (s) { var p = String(s || "").split(/\s+/).filter(Boolean); all = all.concat(p); return p; });
    var rels = sortReleases(all), ri = {};
    rels.forEach(function (r, k) { ri[r] = k; });
    var first = [], last = [];
    parts.forEach(function (p) {
      var ks = p.map(function (r) { return ri[r]; });
      first.push(ks.length ? Math.min.apply(null, ks) : MISSING);
      last.push(ks.length ? Math.max.apply(null, ks) : MISSING);
    });
    D._relEnds = { rels: rels, first: first, last: last };
    return D._relEnds;
  }
  function confBucket(c) { return c == null || c < 0 ? MISSING : c >= 90 ? 3 : c >= 70 ? 2 : c >= 50 ? 1 : 0; }

  // Felder je Reiter: g = gruppierbar, s = sortierbar; keys(D) -> Schlüssel je Eintrag (Zahl, MISSING = keiner)
  // für die Gruppierung (gkeys, falls abweichend) und die Sortierung; label(D, key, tr) -> Gruppenkopf.
  var ORDER_FIELDS = {
    el: [
      { f: "kind", g: 1, s: 1, keys: function (D) { return codeKeys(D.kind, dictRank(D.dict.kind)); },
        label: function (D, k, tr) { return tr.kind(D.dict.kind[rankCode(D, "kind", k)]); } },
      { f: "plat", g: 1, s: 1, keys: function (D) { return codeKeys(D.plat, dictRank(D.dict.plat)); },
        label: function (D, k, tr) { return tr.plat(D.dict.plat[rankCode(D, "plat", k)]); } },
      { f: "mod", g: 1, s: 1, keys: function (D) { return codeKeys(D.mod, dictRank(D.dict.mod)); },
        label: function (D, k, tr) { return tr.mod(D.dict.mod[rankCode(D, "mod", k)]); } },
      { f: "cl", g: 1, s: 1, keys: function (D) { return codeKeys(D.cl, dictRank(D.dict.cl)); },
        label: function (D, k) { return D.dict.cl[rankCode(D, "cl", k)]; } },
      { f: "doc", g: 1, s: 1, keys: function (D) { return codeKeys(D.doc, dictRank(D.dict.doc)); },
        label: function (D, k, tr) { var v = D.dict.doc[rankCode(D, "doc", k)]; return v === "other" ? tr.t("doc_other") : v; } },
      { f: "st", g: 1, s: 1, keys: function (D) {
          return numKeys(D.n, function (i) {
            for (var p = 0; p < STATUS_PRIO.length; p++) if (D.st[i] & STATUS_PRIO[p]) return STATUS_RANK[STATUS_PRIO[p]];
            return MISSING;
          });
        }, label: function (D, k, tr) { return tr.t("st_" + STATUS[k][0]); } },
      { f: "first", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.first[i]; }); },
        label: function (D, k) { return releaseListLabel(D.dict.rel[k]); } },
      { f: "last", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.last[i]; }); },
        label: function (D, k) { return releaseListLabel(D.dict.rel[k]); } },
      { f: "fig", g: 1, s: 1, gkeys: function (D) { return numKeys(D.n, function (i) { return D.fig[i] > 0 ? 0 : 1; }); },
        keys: function (D) { return numKeys(D.n, function (i) { return D.fig[i]; }); },
        label: function (D, k, tr) { return tr.t(k === 0 ? "has_fig" : "grp_no_fig"); } },
      { f: "snip", g: 1, s: 1, gkeys: function (D) { return numKeys(D.n, function (i) { return D.snip[i] > 0 ? 0 : 1; }); },
        keys: function (D) { return numKeys(D.n, function (i) { return D.snip[i]; }); },
        label: function (D, k, tr) { return tr.t(k === 0 ? "has_snip" : "grp_no_snip"); } },
      { f: "ai", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.ai[i] ? 0 : 1; }); },
        label: function (D, k, tr) { return tr.t(k === 0 ? "has_ai" : "grp_no_ai"); } },
      { f: "nv", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.nv[i]; }); },
        label: function (D, k, tr) { return tr.t("grp_versions", { n: k }); } },
      { f: "name", s: 1, keys: function (D) { return lowerRank(D.names); } },
      { f: "id", s: 1, keys: function (D) { return numKeys(D.n, function (i) { return i; }); } }
    ],
    fig: [
      { f: "doc", g: 1, s: 1, keys: itemDocKeys, label: itemDocLabel },
      { f: "series", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.nser[i] > 1 ? 0 : 1; }); },
        label: function (D, k, tr) { return tr.t(k === 0 ? "grp_series" : "grp_single"); } },
      { f: "nver", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.nser[i]; }); },
        label: function (D, k, tr) { return tr.t("series_n", { n: k }); } },
      { f: "mod", g: 1, s: 1, keys: itemModKeys, label: itemModLabel },
      { f: "plat", g: 1, s: 1, keys: itemPlatKeys, label: itemPlatLabel },
      { f: "role", g: 1, s: 1, keys: itemRoleKeys, label: itemRoleLabel },
      { f: "conf", g: 1, s: 1, gkeys: function (D) { return numKeys(D.n, function (i) { return confBucket(D.conf ? D.conf[i] : -1); }); },
        keys: function (D) { return numKeys(D.n, function (i) { return D.conf ? D.conf[i] : -1; }); },
        label: function (D, k, tr) { return tr.t("grp_conf_" + k); } },
      { f: "page", s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.page[i] || -1; }); } },
      { f: "title", s: 1, keys: function (D) { return lowerRank(D.title); } },
      { f: "id", s: 1, keys: function (D) { return numKeys(D.n, function (i) { return i; }); } }
    ],
    snip: [
      { f: "doc", g: 1, s: 1, keys: itemDocKeys, label: itemDocLabel },
      { f: "plat", g: 1, s: 1, keys: itemPlatKeys, label: itemPlatLabel },
      { f: "mod", g: 1, s: 1, keys: itemModKeys, label: itemModLabel },
      { f: "role", g: 1, s: 1, keys: itemRoleKeys, label: itemRoleLabel },
      { f: "nt", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.nt[i]; }); },
        label: function (D, k, tr) { return tr.t("n_elements", { n: k }); } },
      { f: "first", g: 1, s: 1, keys: function (D) { var e = relsetEnds(D); return codeKeys(D.relCode, e.first); },
        label: function (D, k) { return veReleaseShown(relsetEnds(D).rels[k]); } },
      { f: "last", g: 1, s: 1, keys: function (D) { var e = relsetEnds(D); return codeKeys(D.relCode, e.last); },
        label: function (D, k) { return veReleaseShown(relsetEnds(D).rels[k]); } },
      { f: "page", s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.page[i] || -1; }); } },
      { f: "title", s: 1, keys: function (D) { return lowerRank(D.title); } },
      { f: "id", s: 1, keys: function (D) { return numKeys(D.n, function (i) { return i; }); } }
    ],
    q: [
      { f: "qst", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.st[i]; }); },
        label: function (D, k, tr) { return tr.t("qs_" + D.dict.st[k]); } },
      { f: "qkind", g: 1, s: 1, keys: function (D) { return codeKeys(D.kind, dictRank(D.dict.kind)); },
        label: function (D, k, tr) { return tr.t("qk_" + D.dict.kind[rankCode(D, "kind", k)]); } },
      { f: "plat", g: 1, s: 1, keys: function (D) { return codeKeys(D.plat, dictRank(D.dict.plat)); },
        label: function (D, k, tr) { return tr.plat(D.dict.plat[rankCode(D, "plat", k)]); } },
      { f: "mod", g: 1, s: 1, keys: itemModKeys, label: itemModLabel },
      { f: "qsub", g: 1, s: 1, keys: function (D) {
          var r = dictRank(D.dict.sub), many = D.dict.sub.length;
          return numKeys(D.n, function (i) { var ss = D.sub[i] || []; return !ss.length ? MISSING : ss.length > 1 ? many : r[ss[0]]; });
        }, label: function (D, k, tr) { return k === D.dict.sub.length ? tr.t("grp_multi_sub") : tr.sub(D.dict.sub[rankCode(D, "sub", k)]); } },
      { f: "qoc", g: 1, s: 1, keys: function (D) { return codeKeys(D.oc, dictRank(D.dict.oc)); },
        label: function (D, k, tr) { return tr.t("qo_" + D.dict.oc[rankCode(D, "oc", k)]); } },
      { f: "qna", g: 1, s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.na[i]; }); },
        label: function (D, k, tr) { return tr.t("q_anchors_n", { n: k }); } },
      { f: "qat", s: 1, keys: function (D) { return lowerRank(D.at); } },
      { f: "qrk", s: 1, keys: function (D) { return numKeys(D.n, function (i) { return D.rk && D.rk[i] ? D.rk[i] : -1; }); } },
      { f: "title", s: 1, keys: function (D) { return lowerRank(D.title); } },
      { f: "id", s: 1, keys: function (D) { return numKeys(D.n, function (i) { return i; }); } }
    ]
  };
  // Rang -> Code für Wörterbuchfelder (Beschriftung der Gruppe)
  function rankCode(D, f, rank) {
    D._rankCode = D._rankCode || {};
    if (!D._rankCode[f]) {
      var r = dictRank(D.dict[f] || []), inv = {};
      Object.keys(r).forEach(function (c) { inv[r[c]] = +c; });
      D._rankCode[f] = inv;
    }
    return D._rankCode[f][rank];
  }
  function itemDocKeys(D) { return codeKeys(D.docCode, dictRank(D.dict.doc)); }
  function itemDocLabel(D, k) { return D.dict.doc[rankCode(D, "doc", k)]; }
  function itemPlatKeys(D) { return codeKeys(D.platCode, dictRank(D.dict.plat)); }
  function itemPlatLabel(D, k, tr) { return tr.plat(D.dict.plat[rankCode(D, "plat", k)]); }
  // Module eines Eintrags: genau eines -> dieses, mehrere -> eigene Gruppe „mehrere Module“ (hinter allen)
  function itemModKeys(D) {
    var r = dictRank(D.dict.mod), many = D.dict.mod.length;
    return numKeys(D.n, function (i) {
      var ms = D.modBits[i] || [];
      return !ms.length ? MISSING : ms.length > 1 ? many : r[ms[0]];
    });
  }
  // Gruppenköpfe nach Modul: tr.mod lokalisiert die Sammelbeschriftung „Modul unbekannt“ (UI, modLabel).
  function itemModLabel(D, k, tr) { return k === D.dict.mod.length ? tr.t("grp_multi_mod") : tr.mod(D.dict.mod[rankCode(D, "mod", k)]); }
  var ROLE_RANK = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6 };
  function itemRoleKeys(D) { return numKeys(D.n, function (i) { var b = D.roleBits[i]; return b in ROLE_RANK ? ROLE_RANK[b] : MISSING; }); }
  function itemRoleLabel(D, k, tr) {
    return ITEM_ROLES.filter(function (_, i) { return (k + 1) & (1 << i); })
      .map(function (role) { return tr.t("role_" + role); }).join(" + ");
  }

  function orderField(tab, f) {
    var list = ORDER_FIELDS[tab] || [];
    for (var k = 0; k < list.length; k++) if (list[k].f === f) return list[k];
    return null;
  }
  // "mod,-kind" -> [{f:"mod",d:1},{f:"kind",d:-1}] (nur bekannte Felder der Art, höchstens ORDER_MAX, ohne Doppelte;
  // Format der alten Parameter g/s)
  function parseOrderList(tab, text, kind) {
    var out = [], seen = {};
    String(text || "").split(",").forEach(function (x) {
      x = x.trim();
      var d = 1;
      if (x.charAt(0) === "-") { d = -1; x = x.slice(1); }
      var fd = orderField(tab, x);
      if (!fd || !fd[kind] || seen[x] || out.length >= ORDER_MAX) return;
      seen[x] = 1;
      out.push({ f: x, d: d });
    });
    return out;
  }
  function orderListText(list) {
    return (list || []).map(function (o) { return (o.d < 0 ? "-" : "") + o.f; }).join(",");
  }

  // ---- Kette
  function emptyChain() { return { g: [], s: [[]] }; }
  function isSortField(tab, f) { if (f === CNT) return true; var fd = orderField(tab, f); return !!(fd && fd.s); }
  function isGroupField(tab, f) { var fd = orderField(tab, f); return !!(fd && fd.g); }
  // Kriterien eines Blocks: bekannte sortierbare Felder (und „Anzahl Einträge“), ohne Doppelte, Richtung ±1
  function cleanBlock(tab, list) {
    var out = [], seen = {};
    (list || []).forEach(function (c) {
      if (!c || !isSortField(tab, c.f) || seen[c.f]) return;
      seen[c.f] = 1;
      out.push({ f: c.f, d: c.d < 0 ? -1 : 1 });
    });
    return out;
  }
  // Zwei Sortierblöcke zusammenführen: Kriterien des späteren hinten an, ohne Doppelte (der frühere gewinnt)
  function mergeBlocks(a, b) {
    var seen = {}, out = [];
    (a || []).concat(b || []).forEach(function (c) { if (!seen[c.f]) { seen[c.f] = 1; out.push({ f: c.f, d: c.d }); } });
    return out;
  }
  // Gültige Kette: nur gruppierbare Felder, jedes höchstens einmal als Gruppierung; eine verworfene Gruppierung
  // führt ihre Nachbarblöcke zusammen (wie das Entfernen einer Ebene). Liefert immer eine neue Kette.
  function normalizeChain(tab, chain) {
    chain = chain || {};
    var g = chain.g || [], s = chain.s || [];
    var out = { g: [], s: [cleanBlock(tab, s[0])] }, seen = {};
    for (var k = 0; k < g.length; k++) {
      var f = typeof g[k] === "string" ? g[k] : g[k] && g[k].f;
      var next = cleanBlock(tab, s[k + 1]);
      if (!isGroupField(tab, f) || seen[f]) {
        out.s[out.s.length - 1] = mergeBlocks(out.s[out.s.length - 1], next);
        continue;
      }
      seen[f] = 1;
      out.g.push(f);
      out.s.push(next);
    }
    return out;
  }
  // "-cnt.mod..kind.-nv,name" -> Blöcke an geraden, Gruppierungen an ungeraden Stellen
  function parseChain(tab, text) {
    var segs = String(text || "").split("."), raw = { g: [], s: [] };
    for (var k = 0; k < segs.length; k++) {
      var x = segs[k].trim();
      if (k % 2) { raw.g.push(x); continue; }
      raw.s.push(x.split(",").map(function (y) {
        y = y.trim();
        return y.charAt(0) === "-" ? { f: y.slice(1), d: -1 } : { f: y, d: 1 };
      }).filter(function (c) { return c.f; }));
    }
    if (raw.s.length === raw.g.length) raw.s.push([]);
    return normalizeChain(tab, raw);
  }
  function chainText(chain) {
    if (!chain || !chain.s) return "";
    var segs = [];
    for (var k = 0; k < chain.s.length; k++) {
      segs.push(orderListText(chain.s[k]));
      if (k < chain.g.length) segs.push(chain.g[k]);
    }
    while (segs.length > 1 && segs[segs.length - 1] === "" && segs.length % 2) segs.pop();  // leerer letzter Block
    var out = segs.join(".");
    return out === "" ? "" : out;
  }
  // Alte Verweise (g=mod,-kind&s=-nv): die Sortierung wird der letzte Block, die Gruppierungen behalten ihre Folge
  // mit leeren Blöcken dazwischen. Eine absteigende Gruppierung („-kind“) bekommt ihren Block mit genau diesem
  // Kriterium, damit die Gruppenfolge des alten Verweises erhalten bleibt.
  function legacyChain(tab, gText, sText) {
    var G = parseOrderList(tab, gText, "g"), S = parseOrderList(tab, sText, "s");
    var chain = { g: [], s: [] };
    G.forEach(function (o) {
      chain.s.push(o.d < 0 ? [{ f: o.f, d: -1 }] : []);
      chain.g.push(o.f);
    });
    chain.s.push(S);
    return normalizeChain(tab, chain);
  }
  function chainFromParams(tab, u) {
    var P = ORDER_PARAMS[tab], L = ORDER_LEGACY[tab];
    if (u.has(P)) return parseChain(tab, u.get(P));
    if (u.has(L[0]) || u.has(L[1])) return legacyChain(tab, u.get(L[0]), u.get(L[1]));
    return emptyChain();
  }
  // Gespeicherte Wahl je Browser: { o: "…" } oder (alt) { g: "…", s: "…" }
  function chainFromStored(tab, st) {
    if (!st) return emptyChain();
    if (typeof st.o === "string") return parseChain(tab, st.o);
    return legacyChain(tab, st.g, st.s);
  }
  // Ebene k entfernen: der spätere Nachbarblock wird ohne Doppelte an den früheren angehängt
  function chainRemoveGroup(tab, chain, k) {
    var ch = normalizeChain(tab, chain);
    if (ch.g[k] == null) return ch;
    ch.s[k] = mergeBlocks(ch.s[k], ch.s[k + 1]);
    ch.g.splice(k, 1);
    ch.s.splice(k + 1, 1);
    return ch;
  }
  function chainCount(chain) {
    var n = chain ? chain.g.length : 0;
    (chain ? chain.s : []).forEach(function (b) { n += b.length; });
    return n;
  }
  function orderActive(s, tab) { return chainCount(s[tab].o) > 0; }

  // Schlüssel je Feld einmal je Index berechnen
  function fieldKeys(D, tab, f, forGroup) {
    var fd = orderField(tab, f);
    var name = (forGroup && fd.gkeys ? "g:" : "s:") + f;
    D._okeys = D._okeys || {};
    if (!D._okeys[name]) D._okeys[name] = (forGroup && fd.gkeys ? fd.gkeys : fd.keys)(D);
    return D._okeys[name];
  }
  // fehlende Werte immer zuletzt, sonst nach Richtung
  function cmpKey(x, y, d) {
    if (x === y) return 0;
    if (x === MISSING) return 1;
    if (y === MISSING) return -1;
    return (x - y) * d;
  }

  /**
   * Treffer (Indizes) nach der Kette gruppieren und sortieren. Liefert { order: sortierte Indizes, groups: [{level,
   * key, start, end, path, parent, f}] } (start/end in order; Gruppen in Ausgabereihenfolge, Eltern vor Kindern).
   * Gruppen einer Ebene ordnet der Block davor lexikographisch: Kriterium = Gruppierungsfeld -> Gruppenschlüssel,
   * „Anzahl Einträge“ -> Gruppengröße, sonst Minimum (aufsteigend) bzw. Maximum (absteigend) des Felds über die
   * Einträge der Gruppe; Gleichstand -> Gruppenschlüssel aufsteigend. Der letzte Block ordnet die Einträge,
   * danach die Indexreihenfolge. Nimmt die Kette selbst oder den Zustand eines Reiters ({o: Kette}).
   */
  function orderRows(D, tab, matches, spec) {
    var chain = normalizeChain(tab, spec && spec.o ? spec.o : spec);
    var G = chain.g.map(function (f) { return { f: f, k: fieldKeys(D, tab, f, true) }; });
    var B = chain.s.map(function (blk, j) {
      return blk.filter(function (c) { return c.f !== CNT || j < G.length; }).map(function (c) {
        return { f: c.f, d: c.d, k: c.f === CNT ? null : fieldKeys(D, tab, c.f, false) };
      });
    });
    var order = [], groups = [];
    var last = B[G.length];
    function sortItems(items) {
      if (!last.length && !G.length) return items;
      var L = last.length;
      return items.sort(function (a, b) {
        for (var l = 0; l < L; l++) {
          var c = cmpKey(last[l].k[a], last[l].k[b], last[l].d);
          if (c) return c;
        }
        return a - b;
      });
    }
    function build(items, lvl, parent) {
      if (lvl === G.length) {
        var sorted = sortItems(items);
        for (var p = 0; p < sorted.length; p++) order.push(sorted[p]);
        return;
      }
      var K = G[lvl].k, byKey = new Map(), list = [];
      for (var q = 0; q < items.length; q++) {
        var key = K[items[q]], bucket = byKey.get(key);
        if (!bucket) { bucket = { key: key, items: [] }; byKey.set(key, bucket); list.push(bucket); }
        bucket.items.push(items[q]);
      }
      var crit = B[lvl], gf = G[lvl].f;
      list.forEach(function (grp) {
        grp.v = crit.map(function (c) {
          if (c.f === gf) return grp.key;
          if (c.f === CNT) return grp.items.length;
          var best = MISSING, Kc = c.k;
          for (var j = 0; j < grp.items.length; j++) {
            var x = Kc[grp.items[j]];
            if (x === MISSING) continue;
            if (best === MISSING || (c.d < 0 ? x > best : x < best)) best = x;
          }
          return best;
        });
      });
      list.sort(function (a, b) {
        for (var l = 0; l < crit.length; l++) {
          var c = cmpKey(a.v[l], b.v[l], crit[l].d);
          if (c) return c;
        }
        return cmpKey(a.key, b.key, 1);
      });
      list.forEach(function (bk) {
        var grp = { level: lvl, key: bk.key, start: order.length, end: order.length, f: gf,
                    path: (parent ? parent.path + "|" : "") + gf + "=" + bk.key, parent: parent };
        groups.push(grp);
        build(bk.items, lvl + 1, grp);
        grp.end = order.length;
      });
    }
    build(matches.slice(), 0, null);
    return { order: order, groups: groups };
  }

  // Sichtbare Einträge der Liste: Zeilen als Index (>= 0), Gruppenköpfe als -(Nummer + 1); eingeklappte Gruppen
  // (Pfade in collapsed) ohne ihren Inhalt
  function flattenOrder(ordered, collapsed) {
    var order = ordered.order, groups = ordered.groups, out = [];
    if (!groups.length) return order;
    var g = 0, p = 0, n = order.length;
    collapsed = collapsed || {};
    while (p < n || g < groups.length) {
      if (g < groups.length && groups[g].start === p) {
        var grp = groups[g];
        out.push(-(g + 1));
        if (collapsed[grp.path]) {
          // Gruppe samt Untergruppen überspringen
          var end = grp.end;
          g++;
          while (g < groups.length && groups[g].start < end) g++;
          p = end;
          continue;
        }
        g++;
        continue;
      }
      out.push(order[p]);
      p++;
    }
    return out;
  }

  // ------------------------------------------------------------------ Revisions-Zeitachse

  // Inhaltsvergleich ohne Leerraum und Bindestriche (gleiche Regel wie export_explorer.norm_content):
  // Extraktionsvarianten wie „erro r“ oder „develop- ment“ sind kein Änderungspunkt.
  var NORM_DROP = /[\s\u00ad\u2010\u2011-]+/g;
  var ENTITY = /&(?:([A-Za-z]+)|#(\d+)|#x([0-9A-Fa-f]+));/g;
  var NAMED = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'", nbsp: "\u00a0" };
  // HTML-Entitäten genau einmal auflösen (Anzeige von Versionstexten, die als HTML-Text erfasst sind)
  function decodeEntities(text) {
    return String(text == null ? "" : text).replace(ENTITY, function (m, name, dec, hex) {
      if (name) return Object.prototype.hasOwnProperty.call(NAMED, name) ? NAMED[name] : m;
      var code = dec ? parseInt(dec, 10) : parseInt(hex, 16);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    });
  }
  function decodeFully(text) {
    var out = String(text || "");
    for (var k = 0; k < 3; k++) { var next = decodeEntities(out); if (next === out) break; out = next; }
    return out;
  }
  function normContent(text) { return decodeFully(text).replace(NORM_DROP, ""); }
  // Angezeigter Wortlaut einer Fassung: Zeilenend-Trennungen und abgetrennte Plural-„s“ zusammengeführt
  // (export_versions/text_rejoin.py, Vermerk rejoin.e = [Beginn, Länge, Ersatz] in UTF-16-Einheiten über content).
  // Der gespeicherte Wortlaut (content, Rohansicht) bleibt unverändert.
  function shownContent(v) {
    var s = (v && v.content) || "", r = v && v.rejoin;
    if (!r || r.applied || !r.e || !r.e.length) return s;
    var out = "", pos = 0;
    for (var i = 0; i < r.e.length; i++) {
      var e = r.e[i];
      if (e[0] < pos || e[0] + e[1] > s.length) return s;
      out += s.slice(pos, e[0]) + e[2];
      pos = e[0] + e[1];
    }
    return out + s.slice(pos);
  }
  // TPS-Spannen sind halboffene UTF-16-Einheiten über den gespeicherten Wortlaut. shownContent
  // verschiebt sie, sobald davor eine Zusammenführung liegt (Status „DRAFT“ wurde zu „AFT“).
  // Eine Spanne wird auf dem Rohtext geschnitten; Zusammenführungen, die ganz in der Spanne liegen,
  // werden wie spanText der Record-Seite eingesetzt.
  function fieldSpanText(content, edits, sp) {
    var s = content == null ? "" : String(content);
    var a = sp[0], b = sp[1];
    if (!(a >= 0) || b < a) return "";
    if (b > s.length) b = s.length;
    var list = edits || [];
    var out = "", pos = a;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.length < 3) continue;
      if (e[0] < a || e[0] + e[1] > b || e[0] < pos) continue;
      out += s.slice(pos, e[0]) + e[2];
      pos = e[0] + e[1];
    }
    return out + s.slice(pos, b);
  }
  // Schaubild-Snippets tragen denselben Vermerk wie Text-Snippets (Figure 4.8 ist eine Abbildung).
  // A note is trusted only when it is a tps-fields note with fields and every UTF-16 span lies inside the text it is
  // shown with; otherwise the ordinary markdown view is used (empty, stale or damaged notes never blank the text).
  function tpsNoteValid(note, text) {
    try {
      if (!note || typeof note !== 'object' || note.rule !== 'tps-fields@1' || !Array.isArray(note.f)) return false;
      if (!note.f.length && !note.caption && !(Array.isArray(note.blocks) && note.blocks.length)) return false;
      if (typeof text !== 'string' || !text) return false;
      var n = text.length;
      var ok = function (sp) { return Array.isArray(sp) && sp.length === 2 && isFinite(sp[0]) && isFinite(sp[1]) && sp[0] >= 0 && sp[0] <= sp[1] && sp[1] <= n; };
      var list = function (x) { return x == null ? [] : (Array.isArray(x) ? x : null); };
      var fieldsOk = note.f.every(function (f) {
        if (!f || typeof f !== 'object' || typeof f.k !== 'string') return false;
        var v = list(f.v), h = list(f.head), r = list(f.rows);
        if (v === null || h === null || r === null) return false;
        if (f.l && !ok(f.l)) return false;
        return v.every(ok) && h.every(ok) && r.every(function (row) { return Array.isArray(row) && row.every(ok); });
      });
      if (!fieldsOk) return false;
      if (note.caption && !ok(note.caption)) return false;
      if (note.blocks != null && (!Array.isArray(note.blocks) || !note.blocks.every(function (bl) { return bl && ok(bl.span); }))) return false;
      return true;
    } catch (e) {
      return false;
    }
  }
  // Spannen zählen auf info.text. Fehlt text, weil der Wortlaut schon rt[tps_on] ist, gilt diese Zeichenkette.
  function tpsSpanText(info) {
    if (!info || typeof info !== "object") return "";
    if (typeof info.text === "string" && info.text) return info.text;
    var on = info.tps_on;
    var rt = info.rt;
    if (typeof on === "number" && isFinite(on) && on >= 0 && Array.isArray(rt) && on < rt.length && typeof rt[on] === "string") return rt[on];
    return typeof info.text === "string" ? info.text : "";
  }
  function itemUsesTps(info) {
    return !!(info && tpsNoteValid(info.tpsfields, tpsSpanText(info)));
  }

  function splitPartId(id) {
    var m = typeof id === "string" ? /^(.+)\.p([1-9][0-9]*)$/.exec(id) : null;
    return m ? { unitId: m[1], partId: m[0], ordinal: +m[2] } : null;
  }

  function partTableElementHtml(part, escape, idAttr) {
    var cells = Array.isArray(part && part.cells) ? part.cells : (Array.isArray(part && part.rows) ? part.rows : []);
    if (!cells.length) return "";
    var pid = part && typeof part.part_id === "string" ? part.part_id : "";
    var attrs = idAttr != null ? idAttr : (pid ? ' id="' + escape(pid) + '" data-part-id="' + escape(pid) + '"' : "");
    var rawHr = part && typeof part.header_rows === "number" && isFinite(part.header_rows) ? part.header_rows : 1;
    var hr = Math.max(0, Math.min(Math.floor(rawHr), cells.length));
    var caption = part && typeof part.title === "string" && part.title ? "<caption>" + escape(part.title) + "</caption>" : "";
    function normRow(row) {
      if (Array.isArray(row)) return row;
      if (row && typeof row === "object") return Object.keys(row).map(function (k) { return k + ": " + row[k]; });
      return [row];
    }
    var thead = hr > 0 ? "<thead>" + cells.slice(0, hr).map(function (row, rIdx) {
      return "<tr>" + normRow(row).map(function (cell, cIdx) {
        return '<th scope="col" data-row="' + rIdx + '" data-col="' + cIdx + '">' + escape(cell == null ? "" : cell) + "</th>";
      }).join("") + "</tr>";
    }).join("") + "</thead>" : "";
    var tbody = "<tbody>" + cells.slice(hr).map(function (row, off) {
      var rIdx = hr + off;
      return "<tr>" + normRow(row).map(function (cell, cIdx) {
        return '<td data-row="' + rIdx + '" data-col="' + cIdx + '">' + escape(cell == null ? "" : cell) + "</td>";
      }).join("") + "</tr>";
    }).join("") + "</tbody>";
    return '<div class="ve-md-tw"><table' + attrs + ">" + caption + thead + tbody + "</table></div>";
  }

  function partTablesHtml(info, root, render) {
    if (!info || typeof info !== "object") return "";
    var rawParts = Array.isArray(info.parts) ? info.parts : (info.facet && Array.isArray(info.facet.parts) ? info.facet.parts : null);
    if (!rawParts || !rawParts.length) return "";
    var hasTable = rawParts.some(function (p) {
      return p && p.role === "table" && typeof p.part_id === "string" && p.part_id && Array.isArray(p.cells) && p.cells.length > 0;
    });
    if (!hasTable) return "";
    var escape = (render && render.esc) || escHtml;
    var full = String(info.text == null ? "" : info.text);
    var cursor = 0;
    var items = rawParts.map(function (p) {
      return p && typeof p === "object" ? { part: p, text: typeof p.text === "string" ? p.text : null } : null;
    }).filter(Boolean);
    var pending = [];
    items.forEach(function (entry) {
      var p = entry.part;
      if (p.role === "table" && Array.isArray(p.cells) && p.cells.length) {
        var tlines = p.cells.map(function (row) {
          return (Array.isArray(row) ? row : []).map(function (c) { return String(c == null ? "" : c); }).join(" | ");
        });
        var ttext = tlines.join("\n");
        var idx = ttext ? full.indexOf(ttext, cursor) : -1;
        if (idx < 0) {
          var nonEmpty = tlines.filter(function (ln) { return ln.trim() !== ""; }).join("\n");
          if (nonEmpty) {
            idx = full.indexOf(nonEmpty, cursor);
            ttext = nonEmpty;
          }
        }
        var before = (idx >= 0 ? full.slice(cursor, idx) : "").trim();
        if (idx >= 0) cursor = idx + ttext.length;
        for (var i = 0; i < pending.length; i++) {
          if (pending[i].text == null) {
            pending[i].text = before;
            before = "";
          }
        }
        pending = [];
      } else {
        pending.push(entry);
      }
    });
    var tail = full.slice(cursor).trim();
    for (var j = 0; j < pending.length; j++) {
      if (pending[j].text == null) {
        pending[j].text = tail;
        tail = "";
      }
    }
    var usedIds = {};
    var out = [];
    items.forEach(function (entry) {
      var p = entry.part;
      if (p.role === "table" && typeof p.part_id === "string" && p.part_id && Array.isArray(p.cells) && p.cells.length) {
        var pid = p.part_id;
        var domId = usedIds[pid] ? "" : pid;
        usedIds[pid] = 1;
        var idAttr = (domId ? ' id="' + escape(domId) + '"' : "") + ' data-part-id="' + escape(pid) + '"';
        out.push(partTableElementHtml(p, escape, idAttr));
        var cropSegs = [];
        if (typeof p.crop_key === "string" && p.crop_key) {
          var partPage = (typeof p.crop_page === "number" && Number.isInteger(p.crop_page) && p.crop_page > 0)
            ? p.crop_page
            : (typeof p.page === "number" && Number.isInteger(p.page) && p.page > 0
              ? p.page
              : (Array.isArray(p.pages) && typeof p.pages[0] === "number" && Number.isInteger(p.pages[0]) && p.pages[0] > 0
                ? p.pages[0] : null));
          var partRels = p.releases || info.releases;
          var partRel = (typeof p.crop_release === "string" && p.crop_release)
            || (Array.isArray(partRels) && partRels.length ? partRels[partRels.length - 1] : null);
          cropSegs.push({
            crop_key: p.crop_key,
            releases: partRels,
            crop_release: partRel,
            crop_page: partPage,
            page: partPage,
            doc_id: p.doc_id || p.doc || null
          });
        } else if (Array.isArray(p.crops)) {
          cropSegs = p.crops;
        }
        cropSegs.forEach(function (seg) {
          var badge = cropBadgeHtml(seg, info, root, render);
          if (badge && badge.html) out.push(badge.html);
        });
      } else {
        var prose = String(entry.text == null ? "" : entry.text).trim();
        if (prose) {
          var role = typeof p.role === "string" && p.role ? p.role : "text";
          out.push('<div class="ve-part-text" data-part-role="' + escape(role) + '">' + veSpecTextHtml(prose, renderMarkdown, escape) + "</div>");
        }
      }
    });
    return out.join("");
  }

  // The same api-fields@1 spans used by spec/record.html: preserve ordered
  // key/value rows and nested tables, including unknown property labels.
  function structuredRecordHtml(ver) {
    var note = ver && ver.fields, text = ver && ver.content || '';
    if (!note || !Array.isArray(note.f) || !text) return '';
    function span(sp) {
      var start = sp[0], end = sp[1], pos = start, out = '';
      var edits = ((ver.rejoin && ver.rejoin.e) || []).filter(function (e) { return e[0] >= start && e[0] + e[1] <= end; }).sort(function (a, b) { return a[0] - b[0]; });
      edits.forEach(function (e) { if (e[0] >= pos) { out += text.slice(pos, e[0]) + e[2]; pos = e[0] + e[1]; } });
      out += text.slice(pos, end);
      return escHtml(note.ent ? decodeFully(out.trim()) : out.trim()).replace(/\n/g, '<br>');
    }
    var first = text.length;
    var rows = note.f.map(function (f) {
      (f.v || []).concat(f.l ? [f.l] : []).forEach(function (sp) { first = Math.min(first, sp[0]); });
      var head = f.head || [], cells = f.rows || [], body;
      if (head.length || cells.length) {
        var fPid = typeof f.part_id === 'string' && f.part_id ? ' id="' + escHtml(f.part_id) + '" data-part-id="' + escHtml(f.part_id) + '"' : '';
        body = '<table' + fPid + '><thead>' + (head.length ? '<tr>' + head.map(function (sp) { return '<th scope="col">' + span(sp) + '</th>'; }).join('') + '</tr>' : '') + '</thead><tbody>' + cells.map(function (row) { return '<tr>' + row.map(function (sp) { return '<td>' + span(sp) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
      } else body = (f.v || []).map(span).join('<br>');
      return '<tr' + (f.u ? ' data-unknown-label="1"' : '') + '><th scope="row">' + escHtml(f.k || '') + '</th><td>' + body + '</td></tr>';
    }).join('');
    return (first && text.slice(0, first).trim() ? '<p>' + escHtml(decodeFully(text.slice(0, first))) + '</p>' : '') + '<div class="ve-md-tw"><table class="ve-record-fields"><tbody>' + rows + '</tbody></table></div>';
  }

  // Spezifikationskennungen in Belegtexten (gleiche Regel wie export_explorer.CITE_RE)
  var CITE_SRC = "((?:AP_|CP_|FO_)?(?:SWS|SRS|RS|PRS|TPS|ECUC)_[A-Za-z][A-Za-z0-9]*(?:_CONSTR)?_\\d{4,5})(?![A-Za-z0-9])";
  function citedIds(text) {
    var re = new RegExp("(^|[^A-Za-z0-9_])" + CITE_SRC, "g"), out = [], m;
    while ((m = re.exec(String(text || "")))) if (out.indexOf(m[2]) < 0) out.push(m[2]);
    return out;
  }
  // Kennungen in bereits maskiertem HTML-Text durch render(id) ersetzen (render liefert HTML oder null)
  function linkifyIds(escapedHtml, render) {
    var re = new RegExp("(^|[^A-Za-z0-9_])" + CITE_SRC, "g");
    return String(escapedHtml).replace(re, function (all, pre, id) {
      var h = render(id);
      return h == null ? all : pre + h;
    });
  }
  // Vergleichsschlüssel der Zeitachse: text_key aus dem Export (spec_text_key, derselbe Vergleich wie das
  // Release-Dropdown: Seitenkopf und -fuß, Trennungen, Schreibweise zählen nicht). Nur wenn eine Zeile ihn
  // nicht trägt (ältere Exporte), vergleichen alle Zeilen den Wortlaut ohne Leerraum und Bindestriche.
  function contentKeyFn(versions) {
    var all = (versions || []).every(function (v) { return v.text_captured === false || !!v.text_key; });
    return all ? function (v) { return "k:" + v.text_key; } : function (v) { return "n:" + normContent(v.content); };
  }

  // Numeric axis key: ReleaseAxis keeps unknown tags last and supports subtraction-based comparators.
  function releaseKey(rel) {
    var text = String(rel || "").trim();
    var key = ReleaseAxis.releaseKey(text);
    var row = ReleaseAxis.resolve(text);
    var bare = text.charAt(0).toUpperCase() === "R" ? text.slice(1) : text;
    var menu = row && row.labels && row.labels.CP === bare;
    return key + (menu ? 0 : (key < 1000000 ? 1 : 0));
  }

  function sortReleases(list) {
    var seen = {}, out = [];
    list.forEach(function (r) { if (r && !seen[r]) { seen[r] = 1; out.push(r); } });
    return out.sort(function (a, b) { return releaseKey(a) - releaseKey(b) || (a < b ? -1 : a > b ? 1 : 0); });
  }

  // Linie und Vorgänger kommen aus release-axis.js. Mehrere Plattformen ohne Angabe bleiben offen:
  // dann wird kein Vorgänger erfunden.
  var LINE_PLATFORMS = ["CP", "AP", "FO", "TC"];

  function platformsOf(rel) {
    var out = [];
    LINE_PLATFORMS.forEach(function (p) {
      try {
        if (ReleaseAxis.lineOf(rel, p)) out.push(p);
      } catch (e) { /* LINE_PLATFORMS enthält nur bekannte Plattformen */ }
    });
    return out;
  }

  function branchInfo(rel) {
    var plats = platformsOf(rel);
    var i, line, row;
    for (i = 0; i < plats.length; i++) {
      line = ReleaseAxis.lineOf(rel, plats[i]);
      if (line && line !== "main") {
        row = ReleaseAxis.resolve(rel, plats[i]);
        return { platform: plats[i], line: line, fork: row && row.branches_from ? row.branches_from : null };
      }
    }
    return null;
  }

  function predecessorTag(rel, platform) {
    var plats = platform ? [platform] : platformsOf(rel);
    if (!platform && plats.length !== 1) return null;
    if (!plats.length) return null;
    var pred, store;
    try { pred = ReleaseAxis.predecessor(rel, plats[0]); }
    catch (e) { return null; }
    if (!pred) return null;
    try { store = ReleaseAxis.canonicalStoreTag(pred, plats[0]); }
    catch (e2) { store = null; }
    return store || pred;
  }

  function partitionReleaseLines(list) {
    var main = [], branches = [], byLine = {};
    (list || []).forEach(function (rel) {
      var b = branchInfo(rel);
      if (!b) { main.push(rel); return; }
      var g = byLine[b.line];
      if (!g) {
        g = { line: b.line, fork: b.fork, platform: b.platform, releases: [] };
        byLine[b.line] = g;
        branches.push(g);
      }
      g.releases.push(rel);
    });
    return { main: main, branches: branches };
  }

  function releaseListLabel(rel) {
    var nav = branchInfo(rel);
    return nav ? veReleaseShown(rel) + " · " + nav.line : veReleaseShown(rel);
  }

  function sortVersions(versions) {
    return (versions || []).map(function (v, i) { return [v, i]; }).sort(function (a, b) {
      return releaseKey(a[0].release) - releaseKey(b[0].release) || a[1] - b[1];
    }).map(function (x) { return x[0]; });
  }

  function versionHash(v) { return (String((v && v.version_id) || "").split("#")[1] || "").substring(0, 8); }

  /**
   * Segmente der Zeitachse in Release-Reihenfolge:
   *   absent    – Plattform-Releases vor dem ersten Auftreten (nicht vorhanden bis einschließlich …)
   *   content   – aufeinanderfolgende Releases mit gleichem (normalisiertem) Inhalt
   *   presence  – Releases, in denen das Spezifikations-PDF das Element definiert, der Wortlaut
   *               aber nicht erfasst ist (text_captured: false); kein Vergleich möglich
   *   gap       – Plattform-Releases zwischen zwei Auftreten, in denen das Element fehlt
   *   dropped   – Plattform-Releases nach dem letzten Auftreten (entfallen)
   *   unchecked – Releases, deren Spezifikation für das Element nicht ausgewertet wurde
   *               (lifecycle.unchecked); weder „entfallen“ noch „nicht vorhanden“
   * Ein Segment nennt nur die Releases, die es tatsächlich umfasst.
   */
  function buildTimeline(versions, lifecycle) {
    lifecycle = lifecycle || {};
    var byRel = [];
    sortVersions(versions).forEach(function (v) {
      if (!v.release) return;
      if (byRel.length && byRel[byRel.length - 1].release === v.release) byRel[byRel.length - 1] = v;
      else byRel.push(v);
    });
    var branchVersions = [];
    var mainVersions = [];
    byRel.forEach(function (v) {
      if (branchInfo(v.release)) branchVersions.push(v);
      else mainVersions.push(v);
    });
    byRel = mainVersions;
    var recorded = byRel.map(function (v) { return v.release; });
    var unchecked = sortReleases(lifecycle.unchecked || []);
    var dropIn = lifecycle.is_dropped ? sortReleases(lifecycle.dropped_in || []) : [];
    // Eine Wartungslinie ist keine Lücke der Hauptfolge.
    var universe = sortReleases([].concat(lifecycle.platform_releases || [], recorded, lifecycle.absent_before || [],
                                          lifecycle.dropped_in || [], unchecked)).filter(function (r) {
      return !branchInfo(r);
    });
    var segs = [];
    if (!recorded.length) {
      appendBranchSegments(segs, branchVersions, lifecycle);
      return segs;
    }
    function pushRuns(list, type) {
      var run = null;
      list.forEach(function (r) {
        var ty = unchecked.indexOf(r) >= 0 ? "unchecked" : type;
        if (run && run.type === ty) run.releases.push(r);
        else { run = { type: ty, releases: [r] }; segs.push(run); }
        if (ty === "absent") run.until = r;
        if (ty === "dropped" && !run.from) run.from = r;
      });
      return list.length > 0;
    }
    var firstKey = releaseKey(recorded[0]), lastKey = releaseKey(recorded[recorded.length - 1]);
    var before = lifecycle.platform_releases
      ? universe.filter(function (r) { return releaseKey(r) < firstKey && recorded.indexOf(r) < 0; })
      : sortReleases(lifecycle.absent_before || []);
    pushRuns(before, "absent");
    var seen = {}, cur = null, pres = null, prevRel = null, lastContent = null, keyOf = contentKeyFn(byRel);
    byRel.forEach(function (v) {
      if (prevRel && lifecycle.platform_releases) {
        var lo = releaseKey(prevRel), hi = releaseKey(v.release);
        var gap = universe.filter(function (r) { var k = releaseKey(r); return k > lo && k < hi && recorded.indexOf(r) < 0; });
        if (pushRuns(gap, "gap")) { cur = null; pres = null; }
      }
      prevRel = v.release;
      if (v.text_captured === false) {
        if (pres) pres.releases.push(v.release);
        else { pres = { type: "presence", releases: [v.release] }; segs.push(pres); }
        cur = null;
        return;
      }
      pres = null;
      var n = keyOf(v), h = versionHash(v);
      if (cur && cur.norm === n) {
        cur.releases.push(v.release); cur.versions.push(v); cur.lastRelease = v.release;
        if (cur.hashes.indexOf(h) < 0) cur.hashes.push(h);
      } else {
        var differs = !!lastContent && lastContent.norm !== n;
        cur = { type: "content", norm: n, releases: [v.release], versions: [v], hashes: [h], hash8: h,
                firstRelease: v.release, lastRelease: v.release, isInitial: !lastContent,
                isChange: differs && !seen[n], isRevert: differs && !!seen[n] };
        seen[n] = 1;
        segs.push(cur);
        lastContent = cur;
      }
    });
    var after = universe.filter(function (r) {
      return releaseKey(r) > lastKey && recorded.indexOf(r) < 0 && (unchecked.indexOf(r) >= 0 || dropIn.indexOf(r) >= 0);
    });
    pushRuns(after, "dropped");
    appendBranchSegments(segs, branchVersions, lifecycle);
    return segs;
  }

  function appendBranchSegments(segs, branchVersions, lifecycle) {
    var byLine = {};
    function group(rel) {
      var b = branchInfo(rel);
      if (!b) return null;
      if (!byLine[b.line]) byLine[b.line] = { info: b, versions: [] };
      return byLine[b.line];
    }
    (branchVersions || []).forEach(function (v) {
      var g = group(v.release);
      if (g) g.versions.push(v);
    });
    ((lifecycle || {}).platform_releases || []).forEach(function (r) {
      var g = group(r);
      if (!g || g.versions.some(function (v) { return v.release === r; })) return;
      g.extra = g.extra || [];
      if (g.extra.indexOf(r) < 0) g.extra.push(r);
    });
    Object.keys(byLine).forEach(function (line) {
      var g = byLine[line], rels, h;
      if (g.versions.length) {
        rels = g.versions.map(function (v) { return v.release; });
        h = versionHash(g.versions[0]);
        segs.push({
          type: "branch", branch: true, line: g.info.line, fork: g.info.fork,
          releases: rels, versions: g.versions, hashes: g.versions.map(versionHash),
          hash8: h, firstRelease: rels[0], lastRelease: rels[rels.length - 1],
          isInitial: true, isChange: false, isRevert: false
        });
      } else if (g.extra && g.extra.length) {
        segs.push({
          type: "branch", branch: true, line: g.info.line, fork: g.info.fork,
          releases: g.extra.slice(), versions: [], hashes: [], hash8: "",
          firstRelease: g.extra[0], lastRelease: g.extra[g.extra.length - 1],
          isInitial: true, isChange: false, isRevert: false
        });
      }
    });
  }

  /**
   * Zeitachse eines Snippets aus seiner Detaildatei (export_explorer: items/<id>.json):
   *   series – Spannen des kanonischen Snippet-Manifests in Release-Folge (releases, hash, page)
   *   trel   – Release, aus dem der gespeicherte Wortlaut stammt (Snippet-Speicher text_release)
   *   tstat  – Herkunft des Wortlauts (section, page, caption, placeholder)
   *   releases, drop – Releases mit Snippet; erstes Release, in dem es fehlt
   * Der Speicher hält genau einen Wortlaut je Snippet. Abschnitte:
   *   content  – Spannen mit demselben Inhalts-Hash wie die Spanne des gespeicherten Wortlauts (vergleichbar)
   *   other    – Spannen mit anderem Inhalts-Hash: der Wortlaut weicht ab, ist aber nicht erfasst
   *   presence – Releases ohne Spannen-Hash, in denen das Snippet vorkommt (Wortlaut nicht erfasst)
   *   dropped  – Snippet ab diesem Release nicht mehr vorhanden
   * Aufeinanderfolgende Spannen gleichen Inhalts bilden einen Abschnitt (isInitial/isChange/isRevert wie
   * buildTimeline).
   */
  function snippetTimeline(info) {
    info = info || {};
    if (info.rv && info.rv.length) return releaseTextTimeline(info);
    var hasText = !!String(info.text || "").trim() && info.tstat !== "placeholder";
    var trel = info.trel || null;
    var spans = (info.series || []).filter(function (x) { return x && x.releases && x.releases.length; });
    var segs = [];
    if (spans.length && spans.every(function (x) { return !!x.hash; })) {
      var own = null;
      spans.forEach(function (x) { if (trel && x.releases.indexOf(trel) >= 0) own = x; });
      if (!own && hasText && !trel) own = spans[spans.length - 1];   // Beschriftung: neueste Spanne
      var textHash = hasText && own ? own.hash : null;
      var seen = {}, cur = null, last = null;
      spans.forEach(function (x) {
        var xCropRel = x.crop_key ? (x.crop_release || x.releases[x.releases.length - 1] || null) : null;
        var xCropPage = x.crop_key ? (x.crop_page != null ? x.crop_page : (x.page != null ? x.page : null)) : null;
        if (cur && cur.hash === x.hash) {
          x.releases.forEach(function (r) { cur.releases.push(r); });
          if (!cur.crop_key && x.crop_key) {
            cur.crop_key = x.crop_key;
            cur.unit_id = x.unit_id || null;
            cur.crop_release = xCropRel;
            cur.crop_page = xCropPage;
          }
          return;
        }
        var differs = last !== null && last !== x.hash;
        var shot = x.screenshot_path || x.screenshot || null;
        cur = { type: textHash && x.hash === textHash ? "content" : "other", hash: x.hash, releases: x.releases.slice(),
                page: x.page || null, screenshot: shot, unit_id: x.unit_id || null, crop_key: x.crop_key || null,
                crop_release: xCropRel, crop_page: xCropPage,
                isInitial: last === null, isChange: differs && !seen[x.hash], isRevert: differs && !!seen[x.hash] };
        seen[x.hash] = 1; last = x.hash;
        segs.push(cur);
      });
    } else {
      var rels = (info.releases || []).slice();
      if (trel && rels.indexOf(trel) < 0) {
        rels.push(trel);
        if (rels.every(function (r) { return /^R(\d\d-\d\d|\d+\.\d+\.\d+)$/.test(r); })) rels = sortReleases(rels);
      }
      var textRel = hasText ? (trel || rels[rels.length - 1] || null) : null;
      var run = null;
      rels.forEach(function (r) {
        var ty = r === textRel ? "content" : "presence";
        if (run && run.type === ty && ty === "presence") { run.releases.push(r); return; }
        var shot = ty === "content" ? (info.screenshot_path || info.screenshot || null) : null;
        run = { type: ty, releases: [r], page: ty === "content" ? (info.page || null) : null, screenshot: shot,
                isInitial: !segs.some(function (x) { return x.type === "content"; }), isChange: false, isRevert: false };
        segs.push(run);
      });
    }
    if (info.drop) segs.push({ type: "dropped", releases: [info.drop], from: info.drop });
    return segs;
  }

  /**
   * Zeitachse aus dem Wortlaut je Release (export_explorer.release_versions, Quelle snippet_release_texts.py):
   *   rv – Releases in Folge: {r, t (Index in rt), m (section, caption, page_excerpt, none), p, pdf, cut, cl}
   *   rt – bereinigte Texte, rk – Vergleichsschlüssel je Text (spec_text_key, wie bei den Elementen)
   * Abschnitte wie buildTimeline: aufeinanderfolgende Releases mit gleichem Schlüssel bilden einen Abschnitt
   * (content); Releases ohne vergleichbaren Wortlaut (Überschrift nicht gefunden, kein PDF) bilden nocapture.
   */
  var COMPARABLE = { section: 1, caption: 1, page_excerpt: 1 };
  function releaseTextTimeline(info) {
    var segs = [], seen = {}, cur = null, gap = null, lastKey = null, rt = info.rt || [], rk = info.rk || [];
    var spanShots = {}, spanCrops = {};
    (info.series || []).forEach(function (sp) {
      if (sp && sp.releases && (sp.screenshot_path || sp.screenshot)) {
        var s = sp.screenshot_path || sp.screenshot;
        sp.releases.forEach(function (r) { spanShots[r] = s; });
      }
      if (sp && sp.releases && sp.crop_key) {
        var spPage = sp.crop_page != null ? sp.crop_page : (sp.page != null ? sp.page : null);
        sp.releases.forEach(function (r) {
          if (!spanCrops[r]) {
            spanCrops[r] = {
              unit_id: sp.unit_id || null,
              crop_key: sp.crop_key,
              crop_release: sp.crop_release || r,
              crop_page: spPage
            };
          }
        });
      }
    });
    info.rv.forEach(function (v) {
      var vShot = v.screenshot || v.screenshot_path || spanShots[v.r] || null;
      var vCrop = v.crop_key
        ? {
            unit_id: v.unit_id || null,
            crop_key: v.crop_key,
            crop_release: v.crop_release || v.r || null,
            crop_page: v.crop_page != null ? v.crop_page : (v.p != null ? v.p : null)
          }
        : (spanCrops[v.r]
          ? {
              unit_id: spanCrops[v.r].unit_id,
              crop_key: spanCrops[v.r].crop_key,
              crop_release: spanCrops[v.r].crop_release || v.r || null,
              crop_page: spanCrops[v.r].crop_page != null ? spanCrops[v.r].crop_page : (v.p != null ? v.p : null)
            }
          : null);
      if (!COMPARABLE[v.m] || v.t == null || rt[v.t] == null) {
        cur = null;
        gap = veAppendSnippetGap(segs, gap, v, vShot, vCrop);
        return;
      }
      gap = null;
      var k = rk[v.t] || "t" + v.t;
      if (cur && cur.key === k) {
        cur.releases.push(v.r); cur.entries.push(v);
        if (cur.texts.indexOf(v.t) < 0) cur.texts.push(v.t);
        if (vShot && !cur.screenshot) cur.screenshot = vShot;
        if (vCrop && !cur.crop_key) {
          cur.unit_id = vCrop.unit_id;
          cur.crop_key = vCrop.crop_key;
          cur.crop_release = vCrop.crop_release;
          cur.crop_page = vCrop.crop_page;
        }
        return;
      }
      var differs = lastKey !== null && lastKey !== k;
      cur = { type: "content", key: k, releases: [v.r], entries: [v], texts: [v.t], page: v.p || null,
              screenshot: vShot, unit_id: vCrop && vCrop.unit_id || null, crop_key: vCrop && vCrop.crop_key || null,
              crop_release: vCrop && vCrop.crop_release || null,
              crop_page: vCrop && vCrop.crop_page != null ? vCrop.crop_page : null,
              isInitial: lastKey === null, isChange: differs && !seen[k], isRevert: differs && !!seen[k] };
      seen[k] = 1; lastKey = k;
      segs.push(cur);
    });
    if (info.drop) segs.push({ type: "dropped", releases: [info.drop], from: info.drop });
    return segs;
  }

  // ------------------------------------------------------------------ Hilfen

  // Dateistämme (case_safe_names.py): Großschreibungsmaske = eine Hex-Ziffer je vier ASCII-Buchstaben,
  // erster Buchstabe höchstes Bit, 1 = groß (SWS_CanIf_00068 -> "f2", SWS_CANIF_00068 -> "ff").
  function caseMask(id) {
    var out = "", v = 0, k = 0, s = String(id);
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (!/[A-Za-z]/.test(ch)) continue;
      v = v * 2 + (/[A-Z]/.test(ch) ? 1 : 0);
      if (++k === 4) { out += v.toString(16); v = 0; k = 0; }
    }
    if (k) out += (v << (4 - k)).toString(16);
    return out || "0";
  }
  function safeStem(id) { return String(id).replace(/[^A-Za-z0-9_.\-]/g, "_"); }
  function markedStem(id) { return safeStem(id) + "~" + caseMask(id); }
  // stems: abweichende Stämme aus dem Index (Kennung -> Stamm); sonst der schlichte Stamm
  function fileStem(id, stems) {
    return stems && Object.prototype.hasOwnProperty.call(stems, id) ? stems[id] : safeStem(id);
  }

  function figureHref(root, id, stems, lang) {
    var fig = /^FIG-/.test(id);
    if (!lang && typeof document !== 'undefined') lang = document.documentElement.getAttribute('lang');
    if (!/^(de|en|es|pt|fr|ru|ar|hi|ko|zh|nl|id|bn|ja|he)$/.test(lang || '')) lang = 'de';
    return root + (lang || "de") + "/versions.html?tab=" + (fig ? "fig&fid=" : "snip&sid=") + encodeURIComponent(id);
  }

  function mergeItemDetail(info, rec) {
    var out = Object.assign({}, info || {}, rec && rec.rd || {});
    if (rec) ["rv", "rt", "rk"].forEach(function (key) { if (rec[key] != null) out[key] = rec[key]; });
    // Older packs also contain the complete wording; never replace it with an index preview.
    if (!out.text && rec && rec.content) out.text = rec.content;
    if (!(rec && rec.rd && rec.rd.text) && out.rt && out.rv && out.rv.length) {
      var versions = out.rv.filter(function (v) { return typeof out.rt[v.t] === 'string'; });
      var latest = versions[versions.length - 1], full = latest && out.rt[latest.t];
      if (typeof full === "string" && full.length > String(out.text || "").length) out.text = full;
    }
    return out;
  }

  function snapshotEvidence(info, release) {
    if (/^(ambiguous|unbound|canonical)$/.test(info.evidence_status || "")) return [];
    var by = info.evidence_by_release || {}, selected = release && by[release];
    if (release && Object.keys(by).length && !selected) return [];
    var evidence = selected || info.evidence || {};
    if (release && evidence.release && evidence.release !== release) return [];
    var asset = evidence.screenshot_asset || evidence.asset_id || evidence.image_sha256 || evidence.asset || (!selected ? info.screenshot_asset : "");
    var segments = evidence.segments || (!selected ? info.segments : null) || [];
    var rows = segments.length ? segments : [evidence];
    return rows.map(function (seg) {
      var row = Object.assign({}, evidence, seg);
      row.asset = seg.screenshot_asset || seg.asset_id || seg.image_sha256 || seg.asset || asset || (!selected ? info.screenshot_path || info.screenshot : "");
      row.release = row.release || release || info.text_release || info.trel || "";
      var bound = /(?:^|\/)snapshots\/(R[0-9]{2}-[0-9]{2})\/([0-9a-f]{64})\/[0-9a-f]{64}\.webp$/.exec(String(row.asset || ''));
      if (bound && ((row.release && row.release !== bound[1]) || (row.pdf_sha256 && row.pdf_sha256 !== bound[2]))) { row.asset = ''; row.binding_mismatch = true; }
      return row;
    }).filter(function (row) { return row.asset || row.page || row.pdf_sha256 || row.binding_mismatch; });
  }

  function itemFile(id, stems) {
    return fileStem(id, stems) + ".json";
  }

  function recordFile(id, stems) {
    return fileStem(id, stems) + ".json";
  }

  // Eine kshard-Familie je Wurzel und Verzeichnis. Datensätze liegen unter
  // versions/data mit dem Dateistamm als Schlüssel. Die Bau-Eingaben behalten Einzeldateien.
  var shardFamilies = {};
  function shardGap(kind) {
    var err = new Error("Lücke: " + kind);
    err.gap = kind;
    return err;
  }
  function shardFamily(root, dir) {
    var api = typeof globalThis !== "undefined" ? globalThis.KShard : null;
    if (!api || typeof api.open !== "function") return null;
    var base = root + dir;
    if (!shardFamilies[base]) shardFamilies[base] = api.open(base);
    return shardFamilies[base];
  }
  // Ein Netzfehler (KShard-Lücke fetch mit network) wird einmal nach 400 ms wiederholt wie bei loadJson; bleibt er,
  // ist er ein Netzfehler (TypeError, Hinweis „keine Verbindung“ mit Neu-laden), keine fehlende Datei.
  function shardJson(root, dir, key, signal) {
    var family = shardFamily(root, dir);
    if (!family) return Promise.reject(shardGap("kshard.js"));
    function once() {
      return family.getText(key, signal).then(function (text) {
        try { return JSON.parse(text); } catch (e) { throw shardGap("corrupt"); }
      });
    }
    function offline(err) {
      if (!err || !err.network) throw err;
      var net = new TypeError("Lücke: fetch (" + (err.message || "") + ")");
      net.gap = "fetch";
      throw net;
    }
    return once().catch(function (err) {
      if (isAbortError(err) || (signal && signal.aborted)) throw (isAbortError(err) ? err : abortError());
      if (!err || !err.network) throw err;
      return waitFor(400, signal).then(once).catch(offline);
    });
  }
  // Datensatz (Versionen, Lebenszyklus, Belege) aus versions/data.
  function loadRecordShard(root, id, stems, signal) {
    return shardJson(root, "versions/data/", recordFile(id, stems), signal);
  }
  function wordingApi() {
    var wording = globalThis.Wortlaut;
    if (!wording) throw new Error("Daten fehlen: wortlaut.js");
    return wording;
  }

  async function resolveExplorerVersion(root, version) {
    if (!version) return null;
    var wording = wordingApi();
    if (version.w != null && !wording.isRef(version.w)) {
      throw wording.Luecke("Daten fehlen: Verweis " + JSON.stringify(version.w));
    }
    return wording.resolveRecord(version, wording.page(root));
  }

  function versionAt(rec, release) {
    var lc = rec.lifecycle || {};
    if (lc.is_dropped && (lc.dropped_in || []).indexOf(release) >= 0) return null;
    var key = releaseKey(release);
    return (rec.versions || []).findLast(function (v) { return releaseKey(v.release) <= key; }) || null;
  }

  async function loadUnitDetail(root, id, location, signal) {
    var wording = wordingApi();
    var spec = Object.assign({ root: root, id: id }, location);
    function once() {
      return wording.unitDetail(spec);
    }
    function offline(err) {
      if (!err || !err.network) throw err;
      var net = new TypeError("Lücke: fetch (" + (err.message || "") + ")");
      net.gap = "fetch";
      throw net;
    }
    var unit = await once().catch(function (err) {
      if (isAbortError(err) || (signal && signal.aborted)) throw (isAbortError(err) ? err : abortError());
      if (!err || !err.network) throw err;
      return waitFor(400, signal).then(once).catch(offline);
    });
    var info = unit.entry;
    if (typeof info.text !== "string") {
      info.text = wording.unitText(info, unit.key);
    }
    return unit;
  }

  function loadUnitSeries(root, unit) {
    return wordingApi().seriesModel({ root: root, id: unit.entry.id, unit: unit });
  }

  // Record-Stämme (names.records) aus dem rohen elements.json; ohne names.records null (dann safeStem).
  function recordStemsFromElements(raw) {
    var r = raw && raw.names && raw.names.records;
    return r && typeof r === "object" ? r : null;
  }

  function thumbUrl(root, sha) {
    return sha ? root + "assets/figures/" + sha.slice(0, 2) + "/" + sha + ".webp" : "";
  }

  function snippetScreenshotUrl(root, shot) {
    if (!shot) return "";
    if (/^https?:\/\//i.test(shot)) return shot;
    var clean = String(shot).replace(/^\/?(?:_src\/)?/, "");
    return (root || "") + clean;
  }

  // PDF-Pfad aus dem Bildkatalog (R22-11/AUTOSAR/AP/Datei.pdf) -> autosar.org
  function occurrencePdfUrl(pdf, page) {
    var parts = String(pdf || "").split("/");
    if (parts.length < 4) return "";
    var filename = parts[parts.length - 1];
    var plat = /^AUTOSAR_AP_/.test(filename) ? 'AP' : /^AUTOSAR_CP_/.test(filename) ? 'CP' : /^AUTOSAR_TC_/.test(filename) ? 'TC' : parts[2] === "FOUNDATION" ? "FO" : parts[2] === "CLASSIC" ? "CP" : parts[2] === "ADAPTIVE" ? "AP" : (parts[2] === "TC" || parts[2] === "TESTS") ? "TC" : parts[2];
    return "https://www.autosar.org/fileadmin/standards/" + encodeURIComponent(parts[0]) + "/" + plat + "/" +
      encodeURIComponent(parts[parts.length - 1]) + (page ? "#page=" + page : "");
  }

  // Dokumentname + Release über versions/snippets/pdf_catalog.json auflösen; sonst ""
  function catalogPdfUrl(cat, doc, rel, page) {
    if (!cat || !cat[rel] || !doc) return "";
    var clean = String(doc).replace(/\.pdf$/i, "");
    var norm = clean.replace(/^AUTOSAR_(AP_|CP_)?/i, "");
    var m = cat[rel][clean] || cat[rel][norm] || cat[rel][clean.toLowerCase()] || cat[rel][norm.toLowerCase()];
    if (!m) return "";
    return "https://www.autosar.org/fileadmin/standards/" + encodeURIComponent(rel) + "/" + m[1] + "/" +
      encodeURIComponent(m[0]) + (page ? "#page=" + page : "");
  }

  function pdfReleases(rels, selected) {
    var sel = selected && !/^(classic|adaptive|CP|AP|FO|TC|other)$/i.test(selected) ? String(selected).trim() : "";
    var list = sortReleases((rels || []).map(function (r) { return String(r || "").trim(); }).filter(Boolean));
    if (sel) {
      if (!list.length) return [sel];
      if (list.indexOf(sel) >= 0) {
        return list.filter(function (r) { return r !== sel; }).concat([sel]);
      }
    }
    return list;
  }

  function corePdfAnchor(doc, rels, page, selected, label) {
    if (!doc) return "";
    var list = pdfReleases(rels, selected);
    if (!list.length) return "";
    var p = page || "";
    var txt = label != null ? label : ("PDF p. " + (p || "?"));
    return '<a class="ve-linkbtn" hidden target="_blank" rel="noopener noreferrer" data-pdf-doc="' + escHtml(doc) + '" data-pdf-rel="' +
      escHtml(list.join(" ")) + '" data-pdf-page="' + escHtml(p) + '">' + escHtml(txt) + "</a>";
  }

  // ------------------------------------------------------------------ Laden (abbruchsicher)

  // Abbruch (AbortController, überholte Auswahl) ist kein Fehler; Netzfehler sind bei fetch ein TypeError
  // (Safari: „Load failed“, Chrome: „Failed to fetch“, Firefox: „NetworkError …“).
  // Wurzel der Site aus der eigenen Skriptadresse (<wurzel>/static/versions-explorer.js), absolut.
  // Hängt nicht am style.css-Link im Kopf, den ein Inhaltsaustausch aus einem anderen Verzeichnis
  // stehen lassen kann (Wurzel dann ../../ statt ../ und alle Abrufe landen neben der Site).
  function rootFromSrc(src) {
    var m = /^(.*\/)static\/versions-explorer\.js(?:[?#].*)?$/.exec(String(src || ""));
    return m ? m[1] : "";
  }
  // Die lokale API (_src/serve.py) liegt immer unter /api/ der Origin-Wurzel eines lokalen Rechners.
  // Sie kann nur zur Site gehören, wenn die Site auf localhost selbst an der Wurzel liegt; unter
  // GitHub Pages (https://…/autodocs/) gehört /api/ jemand anderem und wird nie abgefragt.
  // root: absolute Wurzel der Site.
  function localApiAllowed(root) {
    var u;
    try { u = new URL(String(root || "")); } catch (e) { return false; }
    return /^https?:$/.test(u.protocol) && u.pathname === "/" &&
      /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
  }
  function isAbortError(err) { return !!err && (err.name === "AbortError" || err.code === 20); }
  function isNetworkError(err) { return !!err && err.name === "TypeError" && !isAbortError(err); }
  function abortError() {
    try { return new DOMException("Aborted", "AbortError"); }
    catch (e) { var x = new Error("Aborted"); x.name = "AbortError"; return x; }
  }
  function waitFor(ms, signal) {
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) { reject(abortError()); return; }
      var timer = setTimeout(resolve, ms);
      if (signal) signal.addEventListener("abort", function () { clearTimeout(timer); reject(abortError()); }, { once: true });
    });
  }
  /**
   * JSON laden: HTTP-Fehler als Error mit .status; ein Netzfehler wird nach opts.waitMs (400 ms) einmal
   * wiederholt; ein Abbruch über opts.signal endet als AbortError, ohne Wiederholung.
   */
  function loadJson(fetchImpl, url, opts) {
    opts = opts || {};
    var signal = opts.signal;
    function once() {
      return fetchImpl(url, signal ? { signal: signal } : undefined).then(function (r) {
        if (!r.ok) { var e = new Error(r.status + " " + url); e.status = r.status; throw e; }
        return r.json();
      });
    }
    return once().catch(function (err) {
      if (isAbortError(err) || (signal && signal.aborted)) throw (isAbortError(err) ? err : abortError());
      if (!isNetworkError(err) || opts.retries === 0) throw err;
      return waitFor(opts.waitMs == null ? 400 : opts.waitMs, signal).then(once);
    });
  }

  function codePrefix(text, n) {
    var chars = Array.from(String(text || ""));
    return chars.length > n ? chars.slice(0, n).join("") : chars.join("");
  }

  async function loadCitation(root, id, signal) {
    var detail = await shardJson(root, "versions/explorer/refs/", id, signal);
    var pending = [];
    ["figures", "snippets", "cited_in"].forEach(function (group) {
      (detail.evidence[group] || []).forEach(function (row) {
        if (row.unit) pending.push({ group: group, row: row });
      });
    });
    var units = {};
    if (pending.length) {
      var family = shardFamily(root, "versions/einheiten/");
      if (!family || typeof family.getMany !== "function") throw shardGap("kshard.js");
      var seen = {};
      var keys = [];
      pending.forEach(function (item) {
        if (!seen[item.row.unit]) { seen[item.row.unit] = true; keys.push(item.row.unit); }
      });
      var packed = await family.getMany(keys, signal);
      keys.forEach(function (key) {
        try { units[key] = JSON.parse(new TextDecoder("utf-8").decode(packed[key])); }
        catch (e) { throw shardGap("corrupt"); }
      });
    }
    pending.forEach(function (item) {
      var row = item.row;
      var unit = units[row.unit];
      if (!unit) throw new Error("Daten fehlen: Einheit " + row.unit);
      if (row.preview) {
        var field = {figures: "cap", snippets: "x", cited_in: "t"}[item.group];
        var candidates = [unit.caption, unit.text].concat(unit.rt || []);
        for (var i = 0; i < candidates.length; i++) {
          if (!candidates[i]) continue;
          var prefix = codePrefix(candidates[i], 79);
          if (prefix === row.preview) { row[field] = prefix; break; }
        }
        if (row[field] == null) throw new Error("Daten fehlen: Wortlaut " + row.unit);
      }
      if (row.why_target) {
        var target = (unit.targets || []).find(function (t) { return t.id === row.why_target; });
        if (!target || !target.why) throw new Error("Daten fehlen: Begründung " + row.unit);
        row.why = target.why;
      }
    });
    return detail;
  }

  // Vergleichsform einer Frage, dieselbe Regel wie export_questions.question_norm
  // (lib_questions.norm_text): NFKC, klein, alles außer Buchstabe, Zahl, Unterstrich und
  // Leerraum wird zum Leerzeichen, Leerraum fällt auf ein einfaches Leerzeichen zusammen.
  // Die Familie speichert norm nicht; der Leser berechnet es aus der Annahme.
  function normText(text) {
    var t = String(text == null ? "" : text).normalize("NFKC").toLowerCase();
    t = t.replace(/[^\p{L}\p{N}_\s]/gu, " ");
    return t.split(/\s+/u).filter(function (part) { return part.length > 0; }).join(" ");
  }

  function isWordingPointer(node) {
    if (!node || typeof node !== "object" || Array.isArray(node) || !Array.isArray(node.$wort)) return false;
    var keys = Object.keys(node);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      if (key !== "$wort" && key !== "$frage" && key !== "a" && key !== "b" && key !== "pre" && key !== "suf") return false;
    }
    if (node.$frage != null && typeof node.$frage !== "string") return false;
    if (node.pre != null && typeof node.pre !== "string") return false;
    if (node.suf != null && typeof node.suf !== "string") return false;
    return true;
  }

  function questionGap(qid) {
    var err = new Error("Daten fehlen: Frage " + qid);
    err.gap = "frage";
    return err;
  }

  function sliceWording(spec, cur) {
    if (typeof cur !== "string") return "";
    if (spec.a != null) cur = Array.from(cur).slice(spec.a, spec.b).join("");
    return (spec.pre || "") + cur + (spec.suf || "");
  }

  // load(qid) liefert die rohe andere Frage. Fehlt sie, ist das die Lücke „Daten fehlen: Frage <qid>“.
  // Ein $frage-Ziel ist ein Träger mit wörtlichem Text, höchstens ein weiteres Paket.
  function resolveWording(info, load) {
    if (!info || typeof info !== "object") return Promise.resolve(info);
    function read(spec, root, depth) {
      var next = Promise.resolve(root);
      if (spec.$frage) {
        if (typeof load !== "function") return Promise.reject(questionGap(spec.$frage));
        next = Promise.resolve().then(function () { return load(spec.$frage); }).then(function (other) {
          if (!other || typeof other !== "object") throw questionGap(spec.$frage);
          return other;
        });
      }
      return next.then(function (base) {
        var cur = base;
        for (var i = 0; i < spec.$wort.length; i++) {
          if (cur == null) return "";
          cur = cur[spec.$wort[i]];
        }
        if (isWordingPointer(cur)) {
          if (depth >= 8) throw questionGap(spec.$frage || "");
          return read(cur, base, depth + 1).then(function (text) { return sliceWording(spec, text); });
        }
        return sliceWording(spec, cur);
      });
    }
    function walk(node) {
      if (isWordingPointer(node)) return read(node, info, 0);
      if (Array.isArray(node)) return Promise.all(node.map(walk));
      if (node && typeof node === "object") {
        var keys = Object.keys(node);
        return Promise.all(keys.map(function (key) { return walk(node[key]); })).then(function (vals) {
          var out = {};
          keys.forEach(function (key, i) { out[key] = vals[i]; });
          return out;
        });
      }
      return Promise.resolve(node);
    }
    return walk(info).then(function (out) {
      if (out && typeof out === "object" && !Array.isArray(out) && typeof out.assumption === "string" && typeof out.norm !== "string") {
        out.norm = normText(out.assumption);
      }
      return out;
    });
  }

  function loadQuestionDetail(root, id, signal) {
    var pending = {};
    function load(qid) {
      if (!pending[qid]) {
        pending[qid] = shardJson(root, "versions/explorer/fragen/", qid, signal).catch(function (err) {
          if (qid !== id && err && (err.gap === "missing" || err.httpStatus === 404)) throw questionGap(qid);
          throw err;
        });
      }
      return pending[qid];
    }
    return load(id).then(function (raw) { return resolveWording(raw, load); });
  }

  // Kopf und angeforderte Spaltenscheiben teilen dieselben Zeilennummern.
  function listStandsDiffer(head, meta) {
    var left = head && head.head ? head.head.stand : undefined;
    var right = meta ? meta.stand : undefined;
    if (left == null && right == null) return false;
    return left !== right;
  }

  // Kopf und Meta tragen denselben Stand. Weicht er ab, lädt reloadHead den Kopf einmal neu.
  // Passt er danach immer noch nicht, ist das eine benannte Lücke und keine gemischte Liste.
  async function prepareList(head, meta, reloadHead) {
    if (!head || !head.head || !meta) throw new Error("Daten fehlen: Listenkopf");
    if (!listStandsDiffer(head, meta)) return { head: head, meta: meta };
    if (typeof reloadHead === "function") {
      var fresh = await reloadHead();
      if (fresh && !listStandsDiffer(fresh, meta)) return { head: fresh, meta: meta };
    }
    throw new Error("Daten fehlen: Listenkopf");
  }

  async function listSlice(head, meta, read, end, start, columns) {
    if (listStandsDiffer(head, meta)) throw new Error("Daten fehlen: Listenkopf");
    start = start || 0;
    end = Math.min(end, head.head.n);
    var raw = Object.assign({}, head, meta);
    delete raw.head;
    delete raw.blocks;
    delete raw.subject_codes;
    raw.n = end - start;
    raw.cols = {};
    var first = head.head.rows, size = head.head.block_rows;
    var lo = Math.max(0, Math.floor((start - first) / size));
    var hi = Math.max(0, Math.ceil((end - first) / size));
    await Promise.all((columns || Object.keys(head.cols)).map(async function (column) {
      var rows = head.cols[column].slice(start, end);
      if (column === "sub" && meta.subject_codes) {
        rows = rows.map(function (codes) { return codes.map(function (c) { return meta.subject_codes[c]; }); });
      }
      var blocks = await Promise.all(meta.blocks[column].slice(lo, hi).map(read));
      blocks.forEach(function (block, i) {
        var at = first + (lo + i) * size;
        rows.push.apply(rows, block.slice(Math.max(0, start - at), end - at));
      });
      if (rows.length !== raw.n) throw new Error("Daten fehlen: " + column);
      raw.cols[column] = rows;
    }));
    return raw;
  }

  function questionSearchText(q) {
    var orig = q.original || {};
    var bits = [q.text, q.rationale, orig.assumption, orig.rationale, q.text_en, q.explanation];
    (q.history || []).forEach(function (h) {
      ["text", "explanation", "reason"].forEach(function (k) { if (typeof h[k] === "string") bits.push(h[k]); });
      if (h.by) bits.push(h.by.name);
      if (h.source) bits.push(h.source.url);
    });
    (q.search_names || []).forEach(function (i) { bits.push(q.anchors[i].name); });
    var text = bits.concat(q.subjects || []).filter(Boolean).map(function (bit) {
      return String(bit).trim().replace(/\s+/gu, " ");
    }).join(" ");
    return Array.from(text).slice(0, 1600).join("");
  }

  async function listView(head, meta, read, tab, question) {
    var text = tab === "el" ? "name" : "title";
    var rowColumns = tab === "el" ? ["name"] : tab === "q" ? ["title", "oc", "rk", "ne", "at"] : ["title", "page", "nt"];
    var extra = tab === "el" ? ["nv"] : tab === "q" ? ["x", "na", "lang", "asr"] : ["rel", "conf", "uni", "docr", "order", "rel0"];
    rowColumns = rowColumns.filter(function (c) { return c in head.cols; });
    var deferred = rowColumns.concat(extra.filter(function (c) { return c in head.cols || c === "x"; }));
    var columns = Object.keys(head.cols).filter(function (c) { return deferred.indexOf(c) < 0; });
    var raw = await listSlice(head, meta, read, head.head.n, 0, columns);
    var first = head.head.rows, size = head.head.block_rows;
    var promises = new Map(), complete = new Set();
    deferred.forEach(function (c) {
      raw.cols[c] = (head.cols[c] || []).slice();
      raw.cols[c].length = head.head.n;
    });
    function block(column, i) {
      var key = meta.blocks[column][i];
      if (!promises.has(key)) {
        promises.set(key, read(key).then(function (values) {
          var at = first + i * size;
          values.forEach(function (value, k) { raw.cols[column][at + k] = value; });
        }).catch(function (err) { promises.delete(key); throw err; }));
      }
      return promises.get(key);
    }
    raw.listColumns = {
      column: text,
      has: function (row) { return rowColumns.every(function (c) { return row in raw.cols[c]; }); },
      visible: function (row) {
        var i = Math.floor((row - first) / size);
        return Promise.all(rowColumns.filter(function (c) { return !(row in raw.cols[c]); }).map(function (c) { return block(c, i); }));
      },
      all: function (columns) {
        var missing = Array.from(new Set(columns)).filter(function (c) { return deferred.includes(c) && !complete.has(c); });
        if (!missing.length) return null;
        return Promise.all(missing.map(async function (c) {
          if (c === "x" && !meta.blocks.x) {
            if (!promises.has(c)) promises.set(c, Promise.all(raw.cols.id.map(async function (id, i) {
              raw.cols.x[i] = questionSearchText(await question(id));
            })).catch(function (err) { promises.delete(c); throw err; }));
            await promises.get(c);
          } else {
            await Promise.all(meta.blocks[c].map(function (_, i) { return block(c, i); }));
          }
          complete.add(c);
        }));
      }
    };
    return raw;
  }

  // ------------------------------------------------------------------ KI-Beschreibung (Markdown, sicher)

  // Einfache LaTeX-Schnipsel der Beschreibungen ($\rightarrow$ …) als Zeichen; Unbekanntes bleibt wörtlich.
  var MATH = { "\\rightarrow": "→", "\\to": "→", "\\leftarrow": "←", "\\gets": "←", "\\leftrightarrow": "↔",
    "\\longrightarrow": "⟶", "\\longleftarrow": "⟵", "\\Rightarrow": "⇒", "\\Leftarrow": "⇐", "\\Leftrightarrow": "⇔",
    "\\dashrightarrow": "⇢", "\\blacklozenge": "◆", "\\lozenge": "◇", "\\diamond": "◇", "\\blacktriangleright": "▶",
    "\\triangleright": "▷", "\\blacktriangleleft": "◀", "\\mu": "μ", "\\times": "×", "\\leq": "≤", "\\le": "≤",
    "\\geq": "≥", "\\ge": "≥", "\\neq": "≠", "\\ne": "≠", "\\cdot": "·", "\\ldots": "…", "\\dots": "…", "\\infty": "∞",
    "\\uparrow": "↑", "\\downarrow": "↓", "\\mapsto": "↦", "\\circ": "∘", "\\bullet": "•", "\\pm": "±", "\\approx": "≈",
    "\\in": "∈", "\\subset": "⊂", "\\cup": "∪", "\\cap": "∩", "\\forall": "∀", "\\exists": "∃", "\\emptyset": "∅" };
  function mathText(s) {
    return s.replace(/\$([^$\n]{1,60})\$/g, function (all, inner) {
      var out = inner.replace(/\\xrightarrow\{([^{}]*)\}/g, "–$1→")
        .replace(/\\(?:text|mathrm|mathit|mathbf|texttt)\{([^{}]*)\}/g, "$1")
        .replace(/\\[A-Za-z]+/g, function (cmd) { return Object.prototype.hasOwnProperty.call(MATH, cmd) ? MATH[cmd] : cmd; })
        .replace(/\\([_{}#%&$])/g, "$1").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
      return /\\[A-Za-z]/.test(out) ? all : out;
    });
  }
  function escHtml(str) {
    return String(str == null ? "" : str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // Badge und Vorgängerlink aus der Achse. tr ist der Übersetzer (im Kern oft der Aufrufer).
  function releaseMarkHtml(rel, tr) {
    tr = tr || function (k) { return k; };
    var nav = branchInfo(rel);
    var pred = predecessorTag(rel, nav && nav.platform);
    var html = escHtml(veReleaseShown(rel));
    if (nav) {
      var tip = nav.fork
        ? tr("rel_branch_tip", { line: nav.line, fork: nav.fork })
        : tr("rel_branch_nofork", { line: nav.line });
      html += ' <span class="ve-branch-badge" title="' + escHtml(tip) + '">' + escHtml(nav.line) + "</span>";
    }
    if (pred) {
      html += ' <a class="ve-pred-link" data-pred-of="' + escHtml(rel) + '" href="#release=' + escHtml(pred) + '">' +
        escHtml(tr("rel_pred", { rel: veReleaseShown(pred) })) + "</a>";
    }
    return html;
  }

  var cropBadgeApi = { href: figureHref, part: splitPartId, escape: escHtml };
  function cropBadgeHtml(seg, info, root, render, epochIndex) {
    return veCropBadgeHtml(cropBadgeApi, seg, info, { root: root, render: render }, epochIndex);
  }
  var snippetSnapshotRelease = veSnippetSnapshotRelease.bind(null, sortReleases);
  var snippetSnapshotHtml = veSnippetSnapshotHtml.bind(null, { badge: cropBadgeHtml, latest: snippetSnapshotRelease });
  // Inline: Code, fett, kursiv. Alles wird zuerst maskiert; Links zeigen nur ihren Text (keine Adresse aus
  // der KI-Ausgabe, z. B. lokale file:-Pfade). Rohes HTML erscheint als Text.
  function mdInline(raw) {
    var codes = [];
    var s = String(raw == null ? "" : raw).replace(/[\u0001\u0002]/g, "");
    s = s.replace(/\[([^\]\n]+)\]\((?:[^()\s]|\([^()\s]*\))+\)/g, "$1");
    s = s.replace(/`([^`\n]+)`/g, function (all, code) { codes.push(code); return "\u0001" + (codes.length - 1) + "\u0002"; });
    s = escHtml(mathText(s));
    s = s.replace(/\*\*(?=\S)([^*\n]*?\S)\*\*/g, "<strong>$1</strong>").replace(/__(?=\S)([^_\n]*?\S)__/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]*?[^\s*])\*(?![*\w])/g, "$1<em>$2</em>");
    return s.replace(/\u0001(\d+)\u0002/g, function (all, k) { return "<code>" + escHtml(codes[+k]) + "</code>"; });
  }
  function mdCells(line) {
    var t = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    return t.split("|").map(function (c) { return c.trim(); });
  }
  /**
   * Markdown der KI-Beschreibungen -> HTML ohne rohes HTML: Überschriften (h4/h5), Absätze, verschachtelte
   * Listen, Codeblöcke, Tabellen, Zitate, Trennlinien. Jeder Text wird maskiert.
   */
  function renderMarkdown(md) {
    var lines = String(md == null ? "" : md).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
    var out = [], para = [], lists = [], fence = null, quote = [];
    function flushPara() { if (para.length) { out.push("<p>" + mdInline(para.join(" ")) + "</p>"); para = []; } }
    function flushQuote() { if (quote.length) { out.push("<blockquote><p>" + mdInline(quote.join(" ")) + "</p></blockquote>"); quote = []; } }
    function closeLists(minIndent) {
      while (lists.length && lists[lists.length - 1].indent >= minIndent) out.push("</li></" + lists.pop().type + ">");
    }
    function closeAll() { flushPara(); flushQuote(); closeLists(0); }
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var fm = /^(\s*)(```|~~~)/.exec(line);
      if (fence) {
        if (fm && fm[2] === fence.mark) { out.push("<pre><code>" + escHtml(fence.body.join("\n")) + "</code></pre>"); fence = null; }
        else fence.body.push(line.slice(Math.min(fence.indent, (/^\s*/.exec(line) || [""])[0].length)));
        continue;
      }
      if (fm) {
        flushPara(); flushQuote();
        closeLists(fm[1].length);   // ein Codeblock gehört zu dem Listenpunkt, unter dem er eingerückt ist
        fence = { mark: fm[2], indent: fm[1].length, body: [] };
        continue;
      }
      if (!line.trim()) { flushPara(); flushQuote(); continue; }
      var h = /^\s*(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
      if (h) { closeAll(); out.push(h[1].length <= 3 ? "<h4>" + mdInline(h[2]) + "</h4>" : "<h5>" + mdInline(h[2]) + "</h5>"); continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { closeAll(); out.push("<hr>"); continue; }
      if (/^\s*\|.*\|\s*$/.test(line)) {
        closeAll();
        var rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++]);
        i--;
        var head = rows.length > 1 && /^\s*\|?\s*:?-{2,}/.test(rows[1]) ? mdCells(rows[0]) : null;
        var body = rows.slice(head ? 2 : 0);
        out.push('<div class="ve-md-tw"><table>' +
          (head ? "<thead><tr>" + head.map(function (c) { return "<th>" + mdInline(c) + "</th>"; }).join("") + "</tr></thead>" : "") +
          "<tbody>" + body.map(function (r) {
            return "<tr>" + mdCells(r).map(function (c) { return "<td>" + mdInline(c) + "</td>"; }).join("") + "</tr>";
          }).join("") + "</tbody></table></div>");
        continue;
      }
      var q = /^\s*>\s?(.*)$/.exec(line);
      if (q) { flushPara(); closeLists(0); quote.push(q[1]); continue; }
      var li = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/.exec(line);
      if (li) {
        flushPara(); flushQuote();
        var indent = li[1].length, type = /^\d/.test(li[2]) ? "ol" : "ul";
        closeLists(indent + 1);
        var top = lists[lists.length - 1];
        if (top && top.indent === indent && top.type !== type) { closeLists(indent); top = lists[lists.length - 1]; }
        if (top && top.indent === indent) out.push("</li><li>" + mdInline(li[3]));
        else { out.push("<" + type + "><li>" + mdInline(li[3])); lists.push({ type: type, indent: indent }); }
        continue;
      }
      var ind = (/^\s*/.exec(line) || [""])[0].length;
      if (lists.length && ind > 0 && !para.length) { out.push(" " + mdInline(line.trim())); continue; }
      if (lists.length && ind === 0) closeLists(0);
      flushQuote();
      para.push(line.trim());
    }
    if (fence) out.push("<pre><code>" + escHtml(fence.body.join("\n")) + "</code></pre>");
    closeAll();
    return out.join("");
  }


  // ------------------------------------------------------------------ Zeitachse und Vergleich (geteilt)
  // Karten der Revisions-Zeitachse und Vergleich zweier Fassungen für Elemente und Snippets (static/text-diff.js,
  // TD.revisions). Gemeinsam genutzt vom Explorer-Viewer, der Record-Seite (<lang>/spec/record.html) und den
  // Belegseiten (static/evidence-sections.js): dieselben Karten, Bedienung und Texte (versions-explorer-i18n.js).
  // o: { t: Übersetzer, esc, TD: window.TextDiff, root: Site-Wurzel für Seitenbilder }
  function revisionKit(o) {
    o = o || {};
    var t = o.t || function (k) { return k; }, esc = o.esc || escHtml, TD = o.TD, ROOT = o.root || "";
    var C = { releaseKey: releaseKey, decodeFully: decodeFully, shownContent: shownContent, versionHash: versionHash, snippetScreenshotUrl: snippetScreenshotUrl };
    function revLabels() {
      return {
        tl_title: t("tl_title"), tl_hint: t("tl_hint"), cmp: t("cmp"), left: t("ep_left"), right: t("ep_right"),
        right_drop: t("ep_right_drop"), swap: t("swap"), swap_title: t("swap_title"), base_side: t("base"), target_side: t("target"),
        mode_side: t("mode_side"), mode_unified: t("mode_unified"), mode_raw: t("mode_raw"), identical: t("identical"),
        no_data: t("no_data"), loading: t("td_loading"), stats: t("td_stats"), err: t("err_diff"), same: t("td_same"),
        single: t("tl_single"), mode_integrated: t("mode_integrated"), int_style: t("int_style"), int_style_a: t("int_style_a"),
        int_style_b: t("int_style_b"), int_legend_a: t("int_legend_a"), int_legend_b: t("int_legend_b"), int_removed: t("int_removed"),
        int_replaced: t("int_replaced")
      };
    }
    // Release-Werte zeigen ihren Anzeigenamen (veReleaseShown: TC-1.1 statt R1.1.0); Schlüssel und Auswahl bleiben
    // die des Stores.
    function spanText(rels) { rels = rels || []; return rels.length > 1 ? veReleaseShown(rels[0]) + " → " + veReleaseShown(rels[rels.length - 1]) : (veReleaseShown(rels[0]) || "–"); }
    function relPillsHtml(rels) {
      return '<div class="ve-epoch-subreleases">' + (rels || []).map(function (r) {
        return '<span class="ve-epoch-rel-pill">' + releaseMarkHtml(r, t) + "</span>";
      }).join(" ") + "</div>";
    }
    function epochStatus(seg, rel) {
      if (seg.isChange) return { text: t("ep_changed", { rel: veReleaseShown(rel) }), cls: "ve-status-changed" };
      if (seg.isRevert) return { text: t("ep_revert", { rel: veReleaseShown(rel) }), cls: "ve-status-revert" };
      if (!seg.isInitial) return { text: t("ep_unchanged"), cls: "ve-status-stable" };
      return { text: t("ep_baseline"), cls: "ve-status-initial" };
    }

    // Abschnitte der Element-Zeitachse (C.buildTimeline) als Karten
    function elementSegments(rec) {
      var lc = rec.lifecycle || {};
      return (rec.timeline || []).map(function (seg) {
        var span = spanText(seg.releases), pills = relPillsHtml(seg.releases);
        if (seg.type === "absent" || seg.type === "gap") {
          var lastRel = seg.releases[seg.releases.length - 1];
          return { span: seg.type === "absent" ? t("ep_absent_until", { rel: veReleaseShown(lastRel) }) : span, cls: "ve-epoch-absent",
                   status: { text: t("ep_absent"), cls: "ve-status-absent" },
                   body: "<div>" + esc(seg.type === "absent" ? t("ep_absent_text", { rel: veReleaseShown(lastRel) }) : t("ep_gap_text", { rels: veReleasesShown(seg.releases) })) +
                     "</div>" + pills };
        }
        if (seg.type === "presence" || seg.type === "unchecked") {
          var isPres = seg.type === "presence";
          return { span: span, cls: "ve-epoch-absent ve-epoch-" + seg.type,
                   status: { text: t(isPres ? "ep_presence" : "ep_unchecked"), cls: isPres ? "ve-status-presence" : "ve-status-unchecked" },
                   body: "<div>" + esc(t(isPres ? "ep_presence_text" : "ep_unchecked_text")) + "</div>" + pills };
        }
        if (seg.type === "dropped") {
          return { key: seg.from, keys: seg.releases, pick: "right", cls: "ve-epoch-dropped", span: t("ep_from", { rel: veReleaseShown(seg.from) }),
                   status: { text: t("st_removed"), cls: "ve-status-dropped" },
                   body: "<div><strong>" + esc(t("ep_dropped_title")) + '</strong></div><div class="ve-epoch-subreleases ve-muted">' +
                     esc(t("ep_dropped_sub", { rels: veReleasesShown(seg.releases), last: veReleaseShown(lc.last_active_release || "") })) + "</div>" };
        }
        if (seg.type === "branch") {
          var tip = seg.fork ? t("rel_branch_tip", { line: seg.line, fork: seg.fork })
            : t("rel_branch_nofork", { line: seg.line });
          return { key: seg.firstRelease, keys: seg.releases, span: span, cls: "ve-epoch-branch",
                   status: { text: seg.line || "", cls: "ve-status-branch", tip: esc(tip) },
                   body: pills };
        }
        var sub = seg.releases.length === 1 ? esc(t("ep_one", { hash: seg.hash8 }))
          : "<strong>" + esc(t("ep_many", { n: seg.releases.length })) + "</strong> · #" + esc(seg.hash8);
        if (seg.hashes.length > 1) sub += '<div class="ve-epoch-variants">' + esc(t("ep_variants", { n: seg.hashes.length })) + "</div>";
        // Wortlaut ohne Seitenkopf und -fuß (export_versions/record_text_cleaning.jsonl): offen benennen, was fehlt
        var cleaned = [];
        seg.versions.forEach(function (v) { ((v.cleaning || {}).removed || []).forEach(function (x) { cleaned.push(x); }); });
        if (cleaned.length) sub += '<div class="ve-epoch-cleaned" title="' + esc(t("ep_cleaned_title", { list: cleaned.join(" · ") })) +
          '">' + esc(t("ep_cleaned", { n: cleaned.length })) + "</div>";
        return { key: seg.firstRelease, keys: seg.releases, span: span, status: epochStatus(seg, seg.firstRelease),
                 body: "<div>" + sub + "</div>" + pills };
      });
    }

    function elementDiff(rec, from, to) {
      var d = performClientDiff(rec, from, to);
      var tomb = d.to.is_dropped
        ? '<div class="ve-block-tombstone"><div class="ve-tombstone-icon">🚫</div><h4>' + esc(t("drop_title", { rel: veReleaseShown(d.to.release) })) +
          "</h4><p>" + esc(t("drop_text", { rel: veReleaseShown(d.to.release) })) + '</p><span class="ve-pill-dropped">' + esc(t("last_state", { rel: veReleaseShown(d.from.release) })) + "</span></div>"
        : null;
      function raw(x) {
        var v = x.version;
        return { head: esc(t("raw_version")) + " " + esc(v ? v.version_id : (x.is_dropped ? t("st_removed") + " (" + veReleaseShown(x.release) + ")" : t("none"))),
                 html: "<pre>" + esc(v ? C.decodeFully(v.content || "") : (x.is_dropped ? t("raw_dropped") : t("raw_empty"))) + "</pre>" };
      }
      return {
        src: d, blocks: d.aligned_blocks, lines: d.diff_lines, tombstoneHtml: tomb,
        left: { label: esc(t("base")) + " <strong>" + esc(veReleaseShown(d.from.release)) + "</strong>", tag: "#" + C.versionHash(d.from.version) },
        right: { label: esc(t("target")) + " <strong>" + esc(veReleaseShown(d.to.release)) + "</strong>",
                 tag: "#" + (d.to.is_dropped ? t("st_removed") : C.versionHash(d.to.version)) },
        raw: { left: raw(d.from), right: raw(d.to) }
      };
    }

    function formatReqLines(text) {
      if (!text) return [];
      var delimiters = ["Definition of callback function", "Definition of", "Upstream requirements:?", "Service [Nn]ame:?", "Syntax:?",
        "Service ID\\s*(?:\\[[^\\]]+\\])?:?", "Sync\\s*/\\s*Async:?", "Reentrancy:?", "Parameters\\s*\\((?:in|out|inout)\\):?", "Parameters:?",
        "\\(in\\)", "\\(inout\\)", "\\(out\\)", "Return value:?", "E_OK:?", "E_ OK:?", "E_NOT_OK:?", "E_ NOT_ OK:?", "Description:?",
        "Available via:?", "Specification of [^\\n:]+:", "Specification of [^\\n]+", "Document ID \\d+ : [^\\n]*", "Document ID \\d+ :", "AUTOSAR_[A-Z0-9_]+"];
      var delimRe = new RegExp("(" + delimiters.join("|") + "|\\([a-z]+\\))", "i");
      var parts = text.split(delimRe), lines = [], curr = "";
      parts.forEach(function (p) {
        if (!p) return;
        var ps = p.trim();
        var isDelim = delimiters.some(function (d) { return new RegExp("^" + d + "$", "i").test(ps); }) || ["(in)", "(out)", "(inout)"].indexOf(ps) >= 0;
        if (isDelim) { if (curr.trim()) lines.push(curr.trim()); curr = ps + " "; } else curr += p;
      });
      if (curr.trim()) lines.push(curr.trim());
      var out = [];
      lines.forEach(function (l) {
        var s = l.trim();
        if (!s) return;
        if (s.length > 100) s.split(/(?<=[.!?])\s+(?=[A-Z])/).forEach(function (x) { if (x.trim()) out.push(x.trim()); });
        else out.push(s);
      });
      return out;
    }

    function performClientDiff(rec, fromRel, toRel) {
      var lc = rec.lifecycle || {};
      var dropA = !!(lc.is_dropped && (lc.dropped_in || []).indexOf(fromRel) >= 0);
      var dropB = !!(lc.is_dropped && (lc.dropped_in || []).indexOf(toRel) >= 0);
      var vA = versionAt(rec, fromRel), vB = versionAt(rec, toRel);
      // Adaptive-Versionstexte sind als HTML-Text erfasst; ältere Store-Zeilen tragen noch doppelt
      // maskierte Kopfzeilen (&amp;lt;, Quelle inzwischen korrigiert). Zur Anzeige bis zum Fixpunkt auflösen.
      var linesA = veSpecLines(vA ? C.decodeFully(C.shownContent(vA)) : "", formatReqLines), linesB = veSpecLines(vB ? C.decodeFully(C.shownContent(vB)) : "", formatReqLines);
      var blocks = [], lines = [], bi = 0;
      if (dropB) {
        linesA.forEach(function (l) {
          blocks.push({ id: "b-" + (++bi), tag: "delete", left_lines: [l], right_lines: [], left_html: esc(l), right_html: "" });
          lines.push({ type: "deleted", text: l });
        });
      } else {
        var al = TD.align(linesA, linesB);
        blocks = al.blocks; lines = al.lines;
      }
      return { from: { release: fromRel, is_dropped: dropA, version: vA }, to: { release: toRel, is_dropped: dropB, version: vB },
               aligned_blocks: blocks, diff_lines: lines };
    }

    function uncapturedSnippetEpoch(seg, span, details, shotBadge, snapshots) {
      return { span: span, cls: "ve-epoch-absent ve-epoch-unchecked", status: { text: t("snip_nf_status"), cls: "ve-status-unchecked" },
               body: "<div>" + esc(t(seg.reason === "page_excerpt" ? "snip_nf_page" : "snip_nf_none")) + "</div>" +
                 details + (snapshots ? shotBadge : "") };
    }

    function snippetSegments(info, segs, snapshots) {
      return segs.map(function (seg, index) {
        var pills = relPillsHtml(seg.releases), span = spanText(seg.releases);
        var page = seg.page ? "<div>" + esc(t("page_n", { p: seg.page })) + "</div>" : "";
        if (seg.type === "dropped") {
          return { key: seg.from, keys: seg.releases, pick: "right", cls: "ve-epoch-dropped", span: t("ep_from", { rel: veReleaseShown(seg.from) }),
                   status: { text: t("st_removed"), cls: "ve-status-dropped" }, body: "<div><strong>" + esc(t("snip_dropped")) + "</strong></div>" };
        }
        if (seg.type === "presence") {
          return { span: span, cls: "ve-epoch-absent ve-epoch-presence", status: { text: t("snip_presence"), cls: "ve-status-presence" },
                   body: "<div>" + esc(t("ep_presence_text")) + "</div>" + pills };
        }
        var shotBadge = cropBadgeHtml(seg, info, ROOT, { esc: esc, t: t }, snapshots ? index : null).html;
        if (seg.type === "nocapture") return uncapturedSnippetEpoch(seg, span, page + pills, shotBadge, snapshots);
        var st = epochStatus(seg, seg.releases[0]);
        if (seg.type === "other") {
          return { span: span, cls: "ve-epoch-absent", status: st, body: "<div>" + esc(t("snip_other")) + "</div>" + page + pills + shotBadge };
        }
        if (seg.entries) {
          // Wortlaut je Release aus dem PDF: Quelle, Varianten, Schnitt, entfernte Seitenköpfe
          var sub = seg.releases.length === 1 ? "" : "<strong>" + esc(t("ep_many", { n: seg.releases.length })) + "</strong>";
          if (seg.texts.length > 1) sub += '<div class="ve-epoch-variants">' + esc(t("ep_variants", { n: seg.texts.length })) + "</div>";
          var ncl = 0, cut = false;
          seg.entries.forEach(function (v) {
            ncl += v.cl || 0;
            cut = cut || !!v.cut;
          });
          if (ncl) sub += '<div class="ve-epoch-cleaned">' + esc(t("ep_cleaned", { n: ncl })) + "</div>";
          if (cut) sub += '<div class="ve-epoch-cleaned">' + esc(t("snip_cut")) + "</div>";
          return { key: seg.releases[0], keys: seg.releases, span: span, status: st,
                   body: (sub ? "<div>" + sub + "</div>" : "") + page + pills + shotBadge };
        }
        var own = info.trel && seg.releases.indexOf(info.trel) >= 0;
        return { key: seg.releases[0], keys: seg.releases, span: span, status: st,
                 body: "<div>" + esc(own ? t("snip_captured_rel", { rel: veReleaseShown(info.trel) }) : t("snip_captured_same")) + "</div>" + page + pills + shotBadge };
      });
    }
    // Fassungen ordnen: Präsenz-Einträge (im PDF vorhanden, Wortlaut nicht erfasst) gehören in die Zeitachse,
    // aber nicht in den Vergleich – rec.versions enthält danach nur erfassten Wortlaut. Wiederholt aufrufbar.
    function prepareRecord(rec) {
      if (!rec.allVersions) {
        rec.allVersions = sortVersions(rec.versions || []);
        rec.versions = rec.allVersions.filter(function (v) { return v.text_captured !== false; });
      }
      rec.timeline = buildTimeline(rec.allVersions, rec.lifecycle || {});
      rec.epochs = rec.timeline.filter(function (x) { return x.type === "content"; });
      return rec;
    }
    // Anfangspaar des Vergleichs: gewünschtes Paar, sonst erste gegen letzte Fassung, sonst letzte gegen Wegfall
    // Gewünschtes Paar der Adresse auch mit dem Anzeigenamen (from=TC-1.1): veStoredPair nennt den Store-Tag der Fassung.
    function initialPair(rec, wantFrom, wantTo) {
      var versions = rec.versions || [], lifecycle = rec.lifecycle || {}, e = rec.epochs || [], ft = veStoredPair(rec, wantFrom, wantTo), from = ft[0], to = ft[1];
      var drop = (rec.timeline || []).filter(function (x) { return x.type === "dropped"; })[0];
      var hasRel = function (r) { return versions.some(function (v) { return v.release === r; }); };
      if (from && to && hasRel(from) && (hasRel(to) || (lifecycle.is_dropped && (lifecycle.dropped_in || []).indexOf(to) >= 0))) return [from, to];
      var focus = to || from;
      if (focus && branchInfo(focus)) {
        var pred = predecessorTag(focus);
        if (pred) return [pred, focus];
      }
      if (e.length > 1) return [e[0].firstRelease, e[e.length - 1].firstRelease];
      if (e.length === 1 && drop) return [e[0].lastRelease, drop.from];
      if (versions.length > 1) return [versions[0].release, versions[versions.length - 1].release];
      if (versions.length === 1) return [versions[0].release, versions[0].release];
      return [null, null];
    }
    async function resolveElementDiff(rec, from, to) {
      var a = versionAt(rec, from), b = versionAt(rec, to);
      var selected = a === b ? [a] : [a, b];
      await Promise.all(selected.filter(Boolean).map(async function (v) {
        Object.assign(v, await resolveExplorerVersion(ROOT, v));
        delete v.w;
      }));
      return elementDiff(rec, from, to);
    }

    // Revisions-Zeitachse eines Elements mit Vergleich in container (Rückgabe: Steuerobjekt von TD.revisions)
    function mountElement(container, rec, m) {
      m = m || {};
      var ctl;
      var pair, result, failure;
      function diff(a, b) {
        if (!m.lazyWording) return elementDiff(rec, a, b);
        if (!pair || pair[0] !== a || pair[1] !== b) {
          var selection = pair = [a, b];
          result = failure = null;
          resolveElementDiff(rec, a, b).then(function (loaded) {
              if (pair === selection) result = loaded;
            }).catch(function (err) {
              if (pair === selection) failure = err;
            }).then(function () {
              if (pair === selection && container.isConnected) ctl.set(a, b);
            });
        }
        if (failure) throw failure;
        return result || { note: t("td_loading") };
      }
      ctl = TD.revisions(container, {
        segments: elementSegments(rec), from: m.from, to: m.to, viewer: m.viewer || "el", tagLabel: veReleaseShown,
        diff: diff, onChange: m.onChange, onRender: m.onRender
      }, { labels: revLabels(), mode: m.mode || "side", onMode: m.onMode });
      return ctl;
    }
    // Snippet-Zeitachse (snippetTimeline) mit Vergleich der Wortlaute je Release
    function mountSnippet(box, info, m) {
      m = m || {};
      var gsegs = snippetSegments(info, snippetTimeline(info), !!m.observeImages);
      if (!gsegs.length) { box.innerHTML = '<p class="ve-muted">' + esc(t("snip_notext")) + "</p>"; return null; }
      var contents = gsegs.filter(function (g) { return g.key != null && g.pick !== "right"; });
      var drop = gsegs.filter(function (g) { return g.pick === "right"; })[0] || null;
      var valid = function (k) { return !!k && gsegs.some(function (g) { return g.key != null && (g.keys || []).indexOf(k) >= 0; }); };
      var from = null, to = null;
      if (valid(m.from) && valid(m.to)) { from = m.from; to = m.to; }
      else if (contents.length > 1) { from = contents[0].key; to = contents[contents.length - 1].key; }
      else if (contents.length === 1) { from = contents[0].key; to = drop ? drop.key : contents[0].key; }
      // Wortlaut je Release (rv/rt) oder – ohne diese Angaben – der eine gespeicherte Wortlaut
      var perRel = !!(info.rv && info.rv.length), byRel = {};
      (info.rv || []).forEach(function (v) { byRel[v.r] = v; });
      function textOf(k) {
        if (!perRel) return C.decodeFully(info.text || "");
        var v = byRel[k];
        var relText = (v && v.t != null && info.rt) ? C.decodeFully(info.rt[v.t] || "") : "";
        return relText || C.decodeFully(info.text || "");
      }
      // PDF-Zeilen sind Layout-Umbrüche: zu Fließtext verbinden, dann an Satzgrenzen teilen
      function linesOf(k) { return veSpecLines(textOf(k), function (p) { return TD.splitLong([p.replace(/\s*\n\s*/g, " ")]); }); }
      var isDrop = function (k) { return !!drop && k === drop.key; };
      function pageTag(k) { var v = byRel[k]; return v && v.p ? t("page_n", { p: v.p }) : ""; }
      function raw(k) {
        return { head: esc(t("raw_version")) + " " + esc(veReleaseShown(k)) + (isDrop(k) ? " (" + esc(t("st_removed")) + ")" : (pageTag(k) ? " · " + esc(pageTag(k)) : "")),
                 html: "<pre>" + esc(isDrop(k) ? t("snip_dropped") : textOf(k)) + "</pre>" };
      }
      return TD.revisions(box, {
        segments: gsegs, from: from, to: to, hint: perRel ? null : t("snip_rev_hint"), viewer: m.viewer || "snip", tagLabel: veReleaseShown,
        emptyText: t("snip_notext"), singleText: !contents.length ? (info.text ? t("snip_rev_single") : t("snip_notext")) : (perRel ? t("tl_single") : t("snip_rev_single")),
        diff: function (a, b) {
          var al = TD.align(isDrop(a) ? [] : linesOf(a), isDrop(b) ? [] : linesOf(b));
          return {
            blocks: al.blocks, lines: al.lines,
            tombstoneHtml: isDrop(b) ? '<div class="ve-block-tombstone"><div class="ve-tombstone-icon">🚫</div><h4>' +
              esc(t("snip_drop_title", { rel: veReleaseShown(b) })) + "</h4></div>" : null,
            left: { label: esc(t("base")) + " <strong>" + esc(veReleaseShown(a)) + "</strong>", tag: isDrop(a) ? "" : pageTag(a) },
            right: { label: esc(t("target")) + " <strong>" + esc(veReleaseShown(b)) + "</strong>", tag: isDrop(b) ? "" : pageTag(b) },
            raw: { left: raw(a), right: raw(b) }
          };
        },
        onChange: m.onChange,
        onRender: m.observeImages && function () { m.observeImages(box); }
      }, { labels: revLabels(), mode: m.mode || "side", onMode: m.onMode });
    }
    return { revLabels: revLabels, spanText: spanText, relPillsHtml: relPillsHtml, epochStatus: epochStatus,
             elementSegments: elementSegments, elementDiff: elementDiff, resolveElementDiff: resolveElementDiff, performClientDiff: performClientDiff,
             formatReqLines: formatReqLines, snippetSegments: snippetSegments, prepareRecord: prepareRecord,
             initialPair: initialPair, mountElement: mountElement, mountSnippet: mountSnippet };
  }

  // Wahrheitsgemäße Provenienz: Dokument, Seite und Release gehören zusammen.
  // Eine Kopf-Seite ohne Beleg je Release wird nicht auf jedes Release kopiert.
  function finitePage(value) {
    if (value == null || value === "") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }
  function provenanceTuples(info) {
    info = info || {};
    var occ = info.occurrences;
    if (occ && occ.length) {
      return occ.map(function (o) {
        return {
          document: String(o.doc || o.document || ""),
          page: finitePage(o.page),
          release: String(o.release || "")
        };
      });
    }
    var versions = info.versions;
    if (versions && versions.length && versions.some(function (v) {
      return v && (v.document || v.source_document || v.page != null || v.source_page != null);
    })) {
      return versions.filter(function (v) { return v && v.release; }).map(function (v) {
        return {
          document: String(v.document || v.source_document || info.doc || info.document || ""),
          page: finitePage(v.page != null ? v.page : v.source_page),
          release: String(v.release)
        };
      });
    }
    var rels = info.releases || [];
    var doc = String(info.doc || info.document || "");
    if (!doc && !rels.length) return [];
    if (rels.length <= 1) {
      return [{ document: doc, page: finitePage(info.page), release: rels[0] || "" }];
    }
    return rels.map(function (r) { return { document: doc, page: null, release: String(r) }; });
  }

  // Inhaltsmodus. Vorgabe ist die Kurzfassung (erste drei Abschnitte), nicht der Volltext.
  function defaultContentMode() { return "kurz"; }
  // Bereiche [von, bis) der Codezäune (dieselbe Zaunerkennung wie renderMarkdown): Trenner innerhalb eines Zauns zählen nicht.
  function fenceRanges(text) {
    var ranges = [], fence = null, pos = 0;
    text.split("\n").forEach(function (line) {
      var fm = /^\s*(```|~~~)/.exec(line);
      if (fence) {
        if (fm && fm[1] === fence.mark) { ranges.push([fence.start, pos + line.length]); fence = null; }
      } else if (fm) {
        fence = { mark: fm[1], start: pos };
      }
      pos += line.length + 1;
    });
    if (fence) ranges.push([fence.start, text.length]);
    return ranges;
  }
  function inFence(ranges, i) {
    for (var k = 0; k < ranges.length; k++) if (i >= ranges[k][0] && i < ranges[k][1]) return true;
    return false;
  }
  function kurzfassungMarkdown(md) {
    var text = String(md || "").replace(/\r\n?/g, "\n").trim();
    if (!text) return "";
    var fences = fenceRanges(text);
    var heads = [], re = /^###\s+/gm, m;
    while ((m = re.exec(text)) !== null) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      if (!inFence(fences, m.index)) heads.push({ at: m.index, end: m.index + m[0].length });
    }
    if (!heads.length) {
      var paras = [], from = 0, sep = /\n{2,}/g;
      while ((m = sep.exec(text)) !== null) {
        if (inFence(fences, m.index)) continue;
        paras.push(text.slice(from, m.index));
        from = m.index + m[0].length;
      }
      paras.push(text.slice(from));
      return paras.filter(function (p) { return p.trim(); }).slice(0, 3).join("\n\n");
    }
    var kept = [], pre = text.slice(0, heads[0].at);
    if (pre.trim()) kept.push(pre.replace(/\s+$/, ""));
    heads.slice(0, 3).forEach(function (h, k) {
      var next = k + 1 < heads.length ? heads[k + 1].at : text.length;
      kept.push("### " + text.slice(h.end, next).replace(/\s+$/, ""));
    });
    return kept.join("\n\n").trim();
  }
  function descriptionForMode(md, mode) {
    var m = mode || defaultContentMode();
    if (m === "voll" || m === "full") return String(md || "");
    return kurzfassungMarkdown(md);
  }

  // Gruppierungsreihenfolge: der Sortierblock, der eine Ebene ordnet, wandert mit ihr.
  // Der letzte Block (Einträge) bleibt am Ende.
  function moveGroup(tab, chain, from, to) {
    var ch = normalizeChain(tab, chain);
    var n = ch.g.length;
    from = +from; to = +to;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= n || to >= n || from === to) return ch;
    var g = ch.g.splice(from, 1)[0];
    var block = ch.s.splice(from, 1)[0];
    ch.g.splice(to, 0, g);
    ch.s.splice(to, 0, block);
    return normalizeChain(tab, ch);
  }
  function setGroupDirection(tab, chain, index, dir) {
    var ch = normalizeChain(tab, chain);
    var f = ch.g[index];
    if (!f) return ch;
    var d = dir < 0 ? -1 : 1;
    var rest = (ch.s[index] || []).filter(function (c) { return c.f !== f; });
    ch.s[index] = [{ f: f, d: d }].concat(rest);
    return normalizeChain(tab, ch);
  }
  function groupDirection(tab, chain, index) {
    var ch = normalizeChain(tab, chain);
    var f = ch.g[index];
    if (!f) return 1;
    var blk = ch.s[index] || [];
    for (var i = 0; i < blk.length; i++) if (blk[i].f === f) return blk[i].d < 0 ? -1 : 1;
    return 1;
  }
  function orderGesture(tab, chain, gesture) {
    gesture = gesture || {};
    var ch = normalizeChain(tab, chain);
    if (gesture.type === "pointer") {
      if (gesture.from == null || gesture.to == null) return ch;
      return moveGroup(tab, ch, gesture.from, gesture.to);
    }
    if (gesture.type === "keyboard") {
      var idx = +gesture.index;
      if (!gesture.altKey) return ch;
      if (gesture.key === "ArrowUp" || gesture.key === "ArrowDown") {
        return moveGroup(tab, ch, idx, idx + (gesture.key === "ArrowUp" ? -1 : 1));
      }
      if (gesture.key === "ArrowLeft" || gesture.key === "ArrowRight") {
        return setGroupDirection(tab, ch, idx, gesture.key === "ArrowLeft" ? -1 : 1);
      }
      return ch;
    }
    return ch;
  }
  function replaceChain(state, tab, chain) {
    var s = parseState(serializeState(state));
    s[tab].o = normalizeChain(tab, chain);
    return s;
  }

  // Release-Spanne bleibt exakt: unbekannte Grenzen werden nicht auf die ganze Liste ausgeweitet.
  function releaseSpanBounds(releases, from, to) {
    var list = (releases || []).slice();
    if (!from && !to) return list;
    if (!from || !to) return [];
    var i = list.indexOf(from), j = list.indexOf(to);
    if (i < 0 || j < 0) return [];
    if (i > j) { var swap = i; i = j; j = swap; }
    return list.slice(i, j + 1);
  }
  function preserveReleaseSpan(state) {
    state = state || {};
    return {
      from: state.from || "", to: state.to || "",
      ffrom: state.ffrom || "", fto: state.fto || "",
      sfrom: state.sfrom || "", sto: state.sto || ""
    };
  }

  // Dieselbe Abbildung bzw. dasselbe Dokument bleibt eine Identität, auch wenn Hash oder Revision wechseln.
  // spec_text_i18n.py schreibt source_lang "en". frozen_text_store.py trägt keine Quellsprache.
  var SPEC_TEXT_SOURCE_LANG = "en";

  function frozenI18nLocation(index, language, snippetId, sourceLanguage) {
    if (!index || typeof language !== "string" || !language || typeof snippetId !== "string" || !snippetId) return null;
    if (typeof sourceLanguage !== "string" || !sourceLanguage || language === sourceLanguage) return null;
    var loc = index.i18n && index.i18n.loc;
    if (!loc || typeof loc !== "object") return null;
    var prefix = language + "|" + snippetId + "|";
    var match = null;
    var count = 0;
    Object.keys(loc).forEach(function (key) {
      if (key.indexOf(prefix) !== 0) return;
      count += 1;
      match = loc[key];
    });
    if (count !== 1 || !Array.isArray(match) || match.length < 3) return null;
    if (typeof match[0] !== "string" || typeof match[1] !== "number" || typeof match[2] !== "number") return null;
    if (!/^[a-z]{2}(?:-[A-Za-z0-9]{2,8})?\/[0-9a-f]{64}\.jsonl$/.test(match[0])) return null;
    if (match[0].indexOf(language + "/") !== 0) return null;
    return { file: match[0], offset: match[1], length: match[2] };
  }

  // Vereinigung der Mitgliedsboxen in Prozent. Keine Box: null, keine erfundene Fläche.
  function seriesHasEntries(span) {
    if (!span || typeof span !== "object") return false;
    var keys = ["releases", "members", "entries", "versions"];
    for (var i = 0; i < keys.length; i++) {
      if (Array.isArray(span[keys[i]]) && span[keys[i]].length) return true;
    }
    return false;
  }

  function emptySeriesGap(series) {
    if (!Array.isArray(series)) return "";
    if (!series.length || !series.some(seriesHasEntries)) return "Daten fehlen: series entries";
    return "";
  }

  function hierarchyGapLine(gap, lang) {
    if (!gap || typeof gap !== "object") return "";
    var rawPolicy = typeof gap.text === "string" && /policy null|Vorgabe Konzept/.test(gap.text);
    if (rawPolicy) return "Daten fehlen: snippet_policy.json";
    if (lang && lang !== "de" && typeof gap.en === "string" && gap.en) return gap.en;
    if (typeof gap.text === "string" && gap.text) return gap.text;
    if (gap.state === "not_measured") {
      var source = typeof gap.source === "string" ? gap.source : "";
      var name = typeof gap.name === "string" ? gap.name : "";
      if (source && name && name.indexOf("Daten fehlen:") !== 0) {
        return "Daten fehlen: " + source + " parameters." + name;
      }
      if (name) return name;
    }
    if (typeof gap.name === "string" && gap.name.indexOf("Daten fehlen:") === 0) return gap.name;
    return "";
  }

  function statementBoxGaps(entry) {
    entry = entry || {};
    var gaps = Array.isArray(entry.gaps) ? entry.gaps : [];
    var out = [];
    function add(text) { if (text && out.indexOf(text) < 0) out.push(text); }
    var contextMissing = gaps.indexOf("Daten fehlen: statement_context") >= 0;
    if (contextMissing) add("Daten fehlen: statement_context");
    var hasUrteil = typeof entry.urteil === "string" && entry.urteil;
    if (!hasUrteil && (contextMissing || gaps.indexOf("Daten fehlen: Urteil") >= 0)) add("Daten fehlen: Urteil");
    var hasOffen = typeof entry.offen === "number";
    if (!hasOffen && (contextMissing || gaps.indexOf("Daten fehlen: offene Widersprüche") >= 0)) {
      add("Daten fehlen: offene Widersprüche");
    }
    gaps.forEach(function (gap) {
      if (gap === "Daten fehlen: statement_context" || gap === "Daten fehlen: Urteil" || gap === "Daten fehlen: offene Widersprüche") return;
      if (typeof gap === "string") add(gap);
    });
    return out;
  }

  function statementRegionRect(rects) {
    if (!Array.isArray(rects) || !rects.length) return null;
    var left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity, n = 0;
    rects.forEach(function (rect) {
      if (!rect) return;
      var l = Number(rect.left), t = Number(rect.top), w = Number(rect.width), h = Number(rect.height);
      if (!isFinite(l) || !isFinite(t) || !isFinite(w) || !isFinite(h)) return;
      left = Math.min(left, l);
      top = Math.min(top, t);
      right = Math.max(right, l + w);
      bottom = Math.max(bottom, t + h);
      n += 1;
    });
    if (!n) return null;
    return { left: left, top: top, width: right - left, height: bottom - top };
  }

  // Änderungssatz-Links stehen an der Site-Wurzel. versions.html bleibt in der Sprachseite.
  function statementHref(root, href) {
    if (typeof href !== "string" || !href) return "";
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.charAt(0) === "/") return href;
    if (href.indexOf("versions/changesets/") === 0) return String(root || "") + href;
    return href;
  }

  function frozenI18nText(slice) {
    var line = String(slice == null ? "" : slice).split("\n")[0];
    if (!line) return "";
    try {
      var row = JSON.parse(line);
      return row && typeof row.text === "string" ? row.text : "";
    } catch (e) { return ""; }
  }

  function canonicalDocName(doc) {
    return String(doc || "").replace(/\.pdf$/i, "")
      .replace(/[-@_](?:R\d{2}-\d{2}|\d+\.\d+\.\d+)$/i, "")
      .replace(/#(?:[0-9a-f]{6,})$/i, "")
      .replace(/@rel:[^@#]+/ig, "")
      .replace(/@rev:[^@#]+/ig, "")
      .toLowerCase();
  }
  function stripVolatileId(id) {
    return String(id || "").replace(/#(?:[0-9a-f]{6,})$/i, "").replace(/@rev:[^@#]+/ig, "").replace(/@rel:[^@#]+/ig, "");
  }
  function stableIdentity(entry) {
    entry = entry || {};
    var kind = entry.kind || "";
    if (!kind && (String(entry.id || "").indexOf("FIG-") === 0 || String(entry.anchor || "").indexOf("FIG-") === 0)) {
      kind = "fig";
    }
    if (kind === "fig" || kind === "figure") {
      return "fig:" + stripVolatileId(entry.anchor || entry.id || entry.figure || entry.doc || "");
    }
    if (kind === "doc" || kind === "document" || (entry.doc && (!entry.id || entry.id === entry.doc))) {
      return "doc:" + canonicalDocName(entry.doc || entry.id);
    }
    if (entry.id) {
      return "id:" + stripVolatileId(entry.id);
    }
    if (entry.doc) {
      return "doc:" + canonicalDocName(entry.doc);
    }
    var sha = String(entry.sha || entry.digest || entry.hash || "").toLowerCase();
    if (/^[0-9a-f]{64}$/.test(sha)) return "sha:" + sha;
    if (sha) return "hash:" + sha;
    return "";
  }
  function coalesceByIdentity(entries) {
    var out = [];
    var byKey = {};
    (entries || []).forEach(function (e) {
      if (!e) return;
      var key = stableIdentity(e);
      if (Object.prototype.hasOwnProperty.call(byKey, key)) {
        var prev = byKey[key];
        (e.releases || []).forEach(function (r) { if (prev.releases.indexOf(r) < 0) prev.releases.push(r); });
        if (e.hash && prev.hashes.indexOf(e.hash) < 0) prev.hashes.push(e.hash);
        if (Array.isArray(e.hashes)) e.hashes.forEach(function (h) { if (prev.hashes.indexOf(h) < 0) prev.hashes.push(h); });
        if (e.revision && prev.revisions.indexOf(e.revision) < 0) prev.revisions.push(e.revision);
        if (Array.isArray(e.revisions)) e.revisions.forEach(function (r) { if (prev.revisions.indexOf(r) < 0) prev.revisions.push(r); });
        if (e.sha) {
          if (!prev.shas) prev.shas = [];
          if (prev.shas.indexOf(e.sha) < 0) prev.shas.push(e.sha);
        }
        if (Array.isArray(e.shas)) {
          if (!prev.shas) prev.shas = [];
          e.shas.forEach(function (s) { if (prev.shas.indexOf(s) < 0) prev.shas.push(s); });
        }
        if (e.digest) {
          if (!prev.digests) prev.digests = [];
          if (prev.digests.indexOf(e.digest) < 0) prev.digests.push(e.digest);
        }
        if (Array.isArray(e.digests)) {
          if (!prev.digests) prev.digests = [];
          e.digests.forEach(function (d) { if (prev.digests.indexOf(d) < 0) prev.digests.push(d); });
        }
        if (Array.isArray(e.evidence)) {
          if (!prev.evidence) prev.evidence = [];
          e.evidence.forEach(function (ev) { if (prev.evidence.indexOf(ev) < 0) prev.evidence.push(ev); });
        }
        return;
      }
      var item = {
        key: key,
        id: e.id || e.doc || "",
        releases: (e.releases || []).slice(),
        hashes: e.hash ? [e.hash] : (Array.isArray(e.hashes) ? e.hashes.slice() : []),
        revisions: e.revision ? [e.revision] : (Array.isArray(e.revisions) ? e.revisions.slice() : [])
      };
      if (e.doc) item.doc = e.doc;
      if (e.sha || Array.isArray(e.shas)) {
        item.shas = e.sha ? [e.sha] : e.shas.slice();
      }
      if (e.digest || Array.isArray(e.digests)) {
        item.digests = e.digest ? [e.digest] : e.digests.slice();
      }
      if (Array.isArray(e.evidence)) {
        item.evidence = e.evidence.slice();
      }
      byKey[key] = item;
      out.push(item);
    });
    return out;
  }

  // Schritt von der gezeigten Fassung zur übergeordneten Anforderung.
  // Quelle ist das Record-Feld upstream_trace (export_versions). Fehlt das Feld
  // oder das Release, ist der Schritt nicht belegt und das Ergebnis null.
  function upstreamStep(trace, release) {
    if (!trace || typeof trace !== "object" || !trace.releases || typeof trace.releases !== "object") return null;
    if (!Object.prototype.hasOwnProperty.call(trace.releases, release)) return null;
    var items = trace.releases[release];
    if (items == null) return { state: "none_given", ids: [], gaps: 0 };
    if (!Array.isArray(items)) return { state: "invalid", ids: [], gaps: 1 };
    var ids = [], gaps = 0;
    items.forEach(function (item) {
      if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id) { gaps += 1; return; }
      if (ids.indexOf(item.id) < 0) ids.push(item.id);
    });
    if (!ids.length) return { state: gaps ? "invalid" : "empty", ids: [], gaps: gaps };
    return { state: "links", ids: ids, gaps: gaps };
  }

  // Verweise nach oben je Release (Aussagenblatt): ein Eintrag je Release der Liste, Schritt über upstreamStep.
  // step null heißt: Feld oder Release fehlt im Record (Daten fehlen).
  function upstreamTargets(trace, releases) {
    var seen = {}, out = [];
    (releases || []).forEach(function (rel) {
      if (typeof rel !== "string" || !rel || seen[rel]) return;
      seen[rel] = true;
      out.push({ release: rel, step: upstreamStep(trace, rel) });
    });
    return out;
  }

  // Verweise nach oben für Anforderungsansicht (ein Release, ohne Release-Zusatz im Kopf) und Aussagenblatt
  // (mehrere Releases, mit Release-Zusatz). textFn(key, vars) liefert req_upstream, req_upstream_none,
  // req_upstream_empty und doc_gap_field; link(id) das Verweis-HTML eines Elements.
  function upstreamLinksHtml(trace, releases, textFn, link) {
    var targets = upstreamTargets(trace, releases);
    var single = targets.length === 1;
    var head = escHtml(textFn("req_upstream"));
    return targets.map(function (x) {
      var tag = head + (single ? "" : " (" + escHtml(veReleaseShown(x.release)) + ")") + ": ", step = x.step;
      if (!step) return '<p class="ve-upstream">' + tag + escHtml(textFn("doc_gap_field", { field: "upstream_trace.releases." + x.release })) + "</p>";
      if (step.state === "none_given") return '<p class="ve-upstream">' + tag + escHtml(textFn("req_upstream_none")) + "</p>";
      if (step.state === "empty") return '<p class="ve-upstream">' + tag + escHtml(textFn("req_upstream_empty")) + "</p>";
      if (step.state !== "links") return '<p class="ve-upstream">' + tag + escHtml(textFn("doc_gap_field", { field: "upstream_trace.releases." + x.release })) + "</p>";
      var gap = step.gaps ? " " + escHtml(textFn("doc_gap_field", { field: "upstream_trace.id" })) : "";
      return '<p class="ve-upstream">' + tag + step.ids.map(link).join(" ") + gap + "</p>";
    }).join("");
  }

  return {
    upstreamTargets: upstreamTargets, upstreamLinksHtml: upstreamLinksHtml, STATUS: STATUS, HAS: HAS, PARAMS: PARAMS, emptyState: emptyState, parseState: parseState,
    serializeState: serializeState, activeCount: activeCount, decodeElements: decodeElements,
    decodeCatalog: decodeCatalog, elementGroups: elementGroups, facetFilter: facetFilter,
    filterElements: filterElements, decodeItems: decodeItems, filterItems: filterItems, haystack: haystack,
    decodeQuestions: decodeQuestions, questionGroups: questionGroups, filterQuestions: filterQuestions,
    parseSubject: parseSubject, TABS: TABS, XTABS: XTABS, XPARAMS: XPARAMS, parseExtra: parseExtra, DOC_STATE: DOC_STATE, changesetViewQuery: veChangesetViewQuery,
    mergeExtra: mergeExtra, shardIndex: shardIndex,
    itemsNeedElements: itemsNeedElements,
    ORDER_MAX: ORDER_MAX, ORDER_FIELDS: ORDER_FIELDS, ORDER_PARAMS: ORDER_PARAMS, ORDER_LEGACY: ORDER_LEGACY, CNT: CNT,
    orderField: orderField, parseOrderList: parseOrderList, orderListText: orderListText, orderActive: orderActive,
    orderRows: orderRows, lowerRank: lowerRank, emptyChain: emptyChain, normalizeChain: normalizeChain, parseChain: parseChain,
    chainText: chainText, legacyChain: legacyChain, chainFromStored: chainFromStored, chainCount: chainCount,
    mergeBlocks: mergeBlocks, chainRemoveGroup: chainRemoveGroup, isGroupField: isGroupField, isSortField: isSortField,
    flattenOrder: flattenOrder,
    figureHref: figureHref, mergeItemDetail: mergeItemDetail, snapshotEvidence: snapshotEvidence, itemFile: itemFile, recordFile: recordFile, shardJson: shardJson, loadCitation: loadCitation, loadRecordShard: loadRecordShard,
    wordingRef: function (value) { return wordingApi().isRef(value); },
    resolveExplorerVersion: resolveExplorerVersion, loadUnitDetail: loadUnitDetail, loadUnitSeries: loadUnitSeries, recordStemsFromElements: recordStemsFromElements, caseMask: caseMask, safeStem: safeStem,
    markedStem: markedStem, fileStem: fileStem, thumbUrl: thumbUrl, occurrencePdfUrl: occurrencePdfUrl,
    snippetScreenshotUrl: snippetScreenshotUrl, structuredRecordHtml: structuredRecordHtml,
    catalogPdfUrl: catalogPdfUrl, pdfReleases: pdfReleases, pdfAnchor: corePdfAnchor,
    textMatcher: textMatcher, normContent: normContent, shownContent: shownContent,
    fieldSpanText: fieldSpanText, itemUsesTps: itemUsesTps, tpsSpanText: tpsSpanText, tpsNoteValid: tpsNoteValid, upstreamStep: upstreamStep, releaseKey: releaseKey, sortReleases: sortReleases,
    branchInfo: branchInfo, predecessorTag: predecessorTag, partitionReleaseLines: partitionReleaseLines,
    releaseMarkHtml: releaseMarkHtml, releaseListLabel: releaseListLabel,
    sortVersions: sortVersions, buildTimeline: buildTimeline, snippetTimeline: snippetTimeline, versionHash: versionHash,
    decodeEntities: decodeEntities, decodeFully: decodeFully, citedIds: citedIds, linkifyIds: linkifyIds, resolveId: resolveId,
    UNIVERSES: UNIVERSES, PLATFORMS: PLATFORMS,
    GAP_PLATFORM: GAP_PLATFORM, TC_GAP_LABEL_DE: TC_GAP_LABEL_DE, PLAT_LABELS_DE: PLAT_LABELS_DE,
    isPlatformGap: isPlatformGap, platformLabel: platformLabel,
    elementPlatformCode: elementPlatformCode, elementPlatformLabel: elementPlatformLabel, rowPlatformLabel: rowPlatformLabel,
    platformFacetItems: platformFacetItems, renderPlatformFacetHtml: renderPlatformFacetHtml,
    isAbortError: isAbortError, isNetworkError: isNetworkError, loadJson: loadJson, listSlice: listSlice, prepareList: prepareList, listView: listView, loadQuestionDetail: loadQuestionDetail, resolveWording: resolveWording, normText: normText, renderMarkdown: renderMarkdown, specTextHtml: function (t) { return veSpecTextHtml(t, renderMarkdown, escHtml); }, specLines: veSpecLines,
    rootFromSrc: rootFromSrc, localApiAllowed: localApiAllowed, revisionKit: revisionKit,
    mdInline: mdInline, catalogCollapsedOnLoad: catalogCollapsedOnLoad,
    searchMatcher: searchMatcher, provenanceTuples: provenanceTuples, defaultContentMode: defaultContentMode,
    kurzfassungMarkdown: kurzfassungMarkdown, descriptionForMode: descriptionForMode,
    moveGroup: moveGroup, setGroupDirection: setGroupDirection, groupDirection: groupDirection,
    orderGesture: orderGesture, replaceChain: replaceChain, releaseSpanBounds: releaseSpanBounds,
    preserveReleaseSpan: preserveReleaseSpan, stableIdentity: stableIdentity, coalesceByIdentity: coalesceByIdentity,
    canonicalDocName: canonicalDocName,
    SPEC_TEXT_SOURCE_LANG: SPEC_TEXT_SOURCE_LANG,
    frozenI18nLocation: frozenI18nLocation, frozenI18nText: frozenI18nText, cropBadgeHtml: cropBadgeHtml,
    snippetSnapshotHtml: snippetSnapshotHtml, snippetSnapshotRelease: snippetSnapshotRelease,
    splitPartId: splitPartId, partTableElementHtml: partTableElementHtml, partTablesHtml: partTablesHtml,
    statementRegionRect: statementRegionRect, statementHref: statementHref,
    seriesHasEntries: seriesHasEntries, emptySeriesGap: emptySeriesGap,
    hierarchyGapLine: hierarchyGapLine, statementBoxGaps: statementBoxGaps,
    snippetEntityHref: figureHref
  };
});

/* ======================================================================== UI */
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  var C = window.VersionsExplorerCore;
  var app = document.getElementById("ve-app");
  if (!app || !C) return;

  var LANGS = ["de", "en", "es", "pt", "fr", "ru", "ar", "hi", "ko", "zh", "nl", "id", "bn", "ja", "he"];
  var LANG = (function () {
    var m = window.location.pathname.match(/\/(de|en|es|pt|fr|ru|ar|hi|ko|zh|nl|id|bn|ja|he)\//);
    if (m) return m[1];
    var h = (document.documentElement.getAttribute("lang") || "de").slice(0, 2);
    return LANGS.indexOf(h) >= 0 ? h : "de";
  })();
  var I18N = window.VE_I18N || {};
  var T = I18N[LANG] || I18N.en || {};
  var DE = Object.assign({
    plat_TC: "Abnahmetests (TC)",
    plat_gap: "ohne belegte Heimat",
    plat_tc_gap: "TC-Daten fehlen im Bestand",
    uni_TC: "Abnahmetests",
    uni_gap: "ohne belegte Heimat"
  }, I18N.de || {});
  var FB = LANG === "de" ? DE : (I18N.en || {});
  function t(key, vars) {
    var s = T[key] != null ? T[key] : (FB[key] != null ? FB[key] : key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  // Nicht-Deutsch ohne eigenen Schlüssel: Englisch, nicht der deutsche Rückfall von t().
  function te(key, vars) {
    var pack = T;
    if (LANG !== "de" && T[key] == null && I18N.en && I18N.en[key] != null) pack = I18N.en;
    var s = pack[key] != null ? pack[key] : key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  function localizeGapText(raw) {
    if (typeof raw !== "string") return "";
    if (LANG === "de") return raw;
    var prefix = "Daten fehlen: ";
    if (raw.indexOf(prefix) === 0) return t("doc_gap_field", { field: raw.slice(prefix.length) });
    if (raw === "Wortlaut nicht zugeordnet") return te("st_gap_wording");
    if (raw === "Zeile nicht lokalisiert") return te("st_gap_row");
    return raw;
  }
  function num(n) { try { return Number(n).toLocaleString(LANG); } catch (e) { return String(n); } }
  function esc(str) {
    return String(str == null ? "" : str).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  var SELF = document.currentScript;
  function getRootPrefix() {
    var fromSrc = C.rootFromSrc(SELF && SELF.src);
    if (fromSrc) return fromSrc;
    var link = document.querySelector('link[href*="style.css"]');
    if (link) return link.getAttribute("href").replace("style.css", "") || "../";
    return "../";
  }
  var ROOT = getRootPrefix();
  var snippetIndexState;
  function ensureSnippetIndex() {
    if (snippetIndexState !== undefined) return Promise.resolve(snippetIndexState);
    if (ensureSnippetIndex.job) return ensureSnippetIndex.job;
    ensureSnippetIndex.job = readList("snippets", null, 0, ["id"]).then(function (raw) {
      snippetIndexState = raw && typeof raw === "object" ? raw : false;
      return snippetIndexState;
    }).catch(function () {
      snippetIndexState = false;
      return false;
    });
    return ensureSnippetIndex.job;
  }
  function withViewerLang(href) {
    var abs = C.statementHref(ROOT, href);
    if (!abs || abs.indexOf("versions/changesets/") < 0) return abs;
    // K-ABLG-17: frühere Paarseite → Änderungsansicht dieses Explorers (zurückgehalten: sweepChangesetLinks macht Text).
    var query = csPagesAbsent() ? "" : C.changesetViewQuery(abs);
    if (query) return window.location.pathname + query;
    var hashAt = abs.indexOf("#");
    var body = hashAt >= 0 ? abs.slice(0, hashAt) : abs;
    var frag = hashAt >= 0 ? abs.slice(hashAt) : "";
    if (/[?&]lang=/.test(body)) return abs;
    var lang = LANGS.indexOf(LANG) >= 0 ? LANG : "de";
    return body + (body.indexOf("?") >= 0 ? "&" : "?") + "lang=" + encodeURIComponent(lang) + frag;
  }
  function seriesIdFromHistory(href) {
    var q = String(href || "").split("#")[0].split("?")[1] || "";
    var sid = "";
    q.split("&").forEach(function (part) {
      var eq = part.indexOf("=");
      var key = eq >= 0 ? part.slice(0, eq) : part;
      if (key !== "sid") return;
      try { sid = decodeURIComponent((eq >= 0 ? part.slice(eq + 1) : "").replace(/\+/g, " ")); }
      catch (e) { sid = ""; }
    });
    return sid;
  }
  function historyDecision(href) {
    var sid = seriesIdFromHistory(href);
    if (!sid) return { gap: "Daten fehlen: sid" };
    if (snippetIndexState === undefined) return { pending: true };
    if (snippetIndexState === false) return { gap: "Daten fehlen: versions/explorer/listen/snippets" };
    var ids = snippetIndexState.id;
    if (!Array.isArray(ids) && snippetIndexState.cols) ids = snippetIndexState.cols.id;
    if (!Array.isArray(ids) || ids.indexOf(sid) < 0) {
      return { gap: "Daten fehlen: versions/explorer/listen/snippets " + sid };
    }
    return { href: href };
  }
  var API = C.localApiAllowed(new URL(ROOT, window.location.href).href);
  // Zeitachse und Vergleich: geteilt mit Record-Seite und Belegseiten (C.revisionKit)
  var K = C.revisionKit({ t: t, esc: esc, TD: window.TextDiff, root: ROOT });
  var revLabels = K.revLabels, spanText = K.spanText, relPillsHtml = K.relPillsHtml, epochStatus = K.epochStatus,
      elementSegments = K.elementSegments, elementDiff = K.elementDiff, snippetSegments = K.snippetSegments,
      formatReqLines = K.formatReqLines;
  var narrowMQ = window.matchMedia ? window.matchMedia("(max-width: 899px)") : { matches: false };
  var wideMQ = window.matchMedia ? window.matchMedia("(min-width: 1180px)") : { matches: true };

  var state = C.parseState(window.location.search);
  if (new URLSearchParams(window.location.search).get("tab") === "doc") state.tab = "doc";
  var TABS = C.TABS;
  var DOC_STATE = C.DOC_STATE;
  // Zusatzreiter (Ontologie, Änderungssätze): eigener Zustand neben state, Modul wird nachgeladen
  var XTABS = C.XTABS;
  var xstate = C.parseExtra(window.location.search);
  if (xstate.tab) state.tab = xstate.tab;

  // Alte Deep-Links der Vorveröffentlichung: versions.html?id=FIG-<sha16> bzw. ?id=SNIP_… öffnen den Schaubild-
  // bzw. Snippet-Reiter; die alte Kennung löst missingDetailId über legacy-routes.json auf.
  function routeLegacyIds(s) {
    if (s.tab !== "el" || !s.id) return;
    var fam = /^FIG-[0-9a-f]{16}$/.test(s.id) ? "fig" : (/^SNIP_/.test(s.id) ? "snip" : "");
    if (!fam) return;
    s.tab = fam; s[fam].id = s.id; s.id = "";
  }

  // K-ABLG-17: Verweise auf die früheren Paarseiten (versions/changesets/<doc>/<von>__<nach>.html aus Explorer-Daten,
  // Aussagenblättern und Hierarchie) führen in die Änderungsansicht dieses Reiters (C.changesetViewQuery, gleiche
  // Einheit über cu, cst oder ci). Nur wenn das Register den Bereich zurückhält (E9, Marke data-ve-changesets=
  // "absent" am Explorer), werden sie zum Hinweis „nicht verfügbar“ (cv_unavailable); Zeilenbeschriftungen bleiben Text.
  var CS_LINK = 'a[href*="versions/changesets/"]';
  function csMarked() {
    var html = document.documentElement;
    return (html && html.getAttribute("data-ve-changesets") === "absent") || app.getAttribute("data-ve-changesets") === "absent";
  }
  function csPagesAbsent() { return csMarked(); }
  function csFollowSpan() {
    var span = document.createElement("span");
    span.className = "ve-cs-follow";
    span.setAttribute("data-gap-kind", "changeset_pages_absent");
    span.textContent = t("cv_unavailable");
    return span;
  }
  function replaceChangesetAnchor(anchor) {
    var parent = anchor.parentNode;
    if (!parent) return;
    if (anchor.classList.contains("ocs-link")) {
      var label = document.createElement("span");
      label.className = anchor.className;
      label.textContent = anchor.textContent;
      parent.replaceChild(label, anchor);
      return;
    }
    if (!parent.querySelector(".ve-cs-follow")) { parent.replaceChild(csFollowSpan(), anchor); return; }
    var before = anchor.previousSibling;
    if (before && before.nodeType === 3 && /^[\s·|,]*$/.test(before.nodeValue)) parent.removeChild(before);
    parent.removeChild(anchor);
  }
  function retargetChangesetAnchor(anchor) {
    var query = C.changesetViewQuery(anchor.getAttribute("href"));
    if (!query) return;
    anchor.setAttribute("href", window.location.pathname + query);
    anchor.setAttribute("data-cs-view", "1");
  }
  function sweepChangesetLinks(root) {
    if (!root || !root.querySelectorAll) return;
    var found = root.matches && root.matches(CS_LINK) ? [root] : [];
    Array.prototype.push.apply(found, root.querySelectorAll(CS_LINK));
    found.forEach(csPagesAbsent() ? replaceChangesetAnchor : retargetChangesetAnchor);
  }
  // Beobachtet nur die Explorer-Panels (#ve-app).
  function watchChangesetLinks() {
    if (typeof MutationObserver !== "function") return;
    var observer = new MutationObserver(function (records) {
      records.forEach(function (rec) { Array.prototype.forEach.call(rec.addedNodes, sweepChangesetLinks); });
    });
    observer.observe(app, { childList: true, subtree: true });
    sweepChangesetLinks(app);
  }

  // Änderungsansicht im Reiter Änderungssätze (K-ABLG-17), über extraHost für static/onto-explorer.js:
  // Paarzeile: Link in die Änderungsansicht (cp=<doc>/<von>__<nach>); hält das Register sie zurück (E9), bleibt die
  // Beschriftung Text.
  function csPairLink(host, row) {
    var esc = host.esc, p = row.pair, key = row.doc_id + "/" + p.from + "__" + p.to;
    var label = esc(p.from) + " → " + esc(p.to);
    if (host.changesetPagesAbsent()) return '<span class="ocs-link">' + label + "</span>";
    return '<a class="ocs-link" href="' + esc(host.href({ cp: key, cu: "", cst: "", ci: "" })) + '" data-cp="' + esc(key) + '">' + label + "</a>";
  }

  // Skripte der Ansicht: Lesesicht-Kern (Seitenzahlen, Satzgrenzen), dann Kern, Satzpaare, Darstellung, Ansicht, Cursor,
  // satzgenaue Gegenstücke und Kontextkarte.
  var CV_SCRIPTS = [["lesesicht-kern.js", "LesesichtKern"], ["changeset-view-kern.js", "ChangesetKern"],
    ["changeset-view-saetze.js", "ChangesetSaetze"], ["changeset-view-dom.js", "ChangesetDom"],
    ["changeset-view.js", "ChangesetViewParts"], ["changeset-view-cursor.js", "ChangesetViewCursor"],
    ["changeset-view-paar.js", "ChangesetViewPaar"], ["changeset-view-karte.js", "ChangesetView"]];
  var CV_STYLES = [["cv-css", "changeset-view.css"], ["cv-stil-css", "changeset-view-stil.css"]];

  function cvStyles(root) {
    CV_STYLES.filter(function (s) { return !document.getElementById(s[0]); }).forEach(function (s) {
      var link = document.createElement("link");
      link.id = s[0];
      link.rel = "stylesheet";
      link.href = root + "static/" + s[1];
      document.head.appendChild(link);
    });
  }

  function cvLoad(host) {
    return CV_SCRIPTS.reduce(function (prev, s) {
      return prev.then(function () { return host.loadScript(s[0], s[1]); });
    }, Promise.resolve());
  }

  function cvContext(host) {
    return {
      root: host.root, t: host.t, lang: host.lang, sortReleases: host.sortReleases,
      get: function () { return host.get(); },
      set: function (patch, push) { host.set(patch, push, true); },
      listHref: function () { return host.href({ cp: "", cu: "", cst: "", ci: "" }); }
    };
  }

  // Linksklick ohne Zusatztaste: in der Seite öffnen; sonst bleibt der Link ein Link (neuer Tab, Kopieren).
  function cvPlainClick(e) {
    return [e.button, e.metaKey, e.ctrlKey, e.shiftKey, e.altKey].every(function (v) { return !v; });
  }

  function cvMessage(host, box, key, gap) {
    box.textContent = "";
    var p = box.appendChild(document.createElement("p"));
    p.className = "ve-muted";
    p.textContent = host.t(key);
    if (!gap) return;
    var tpl = box.appendChild(document.createElement("template"));
    tpl.className = "gap-hidden";
    tpl.setAttribute("data-gap-kind", gap);
  }

  // Paaransicht im Reiter Änderungssätze: bei cp die Ansicht, sonst die Liste (route); ein Klick auf eine Paarzeile
  // öffnet sie ohne Neuladen (Zurück-Taste führt zur Liste).
  function CsPairs(host, panel, ui) {
    this.host = host;
    this.panel = panel;
    this.ui = ui;
    this.view = null;
    this.box = panel.appendChild(document.createElement("div"));
    this.box.className = "ocs-pair";
    this.box.hidden = true;
    ui.list.addEventListener("click", this.onClick.bind(this));
  }

  CsPairs.prototype.onClick = function (e) {
    var link = e.target.closest("a[data-cp]");
    if (!link || !cvPlainClick(e)) return;
    e.preventDefault();
    this.focusTitle = true;
    this.host.set({ cp: link.getAttribute("data-cp"), cu: "", cst: "", ci: "" }, true);
    window.scrollTo(0, 0);
  };

  CsPairs.prototype.show = function () {
    var self = this, box = this.box;
    this.lastCp = this.host.get().cp;
    this.ui.overview.hidden = true;
    box.hidden = false;
    cvStyles(this.host.root);
    if (!box.firstChild) cvMessage(this.host, box, "cv_loading", "");
    return cvLoad(this.host).then(function (api) { self.mounted(api); }, function () {
      cvMessage(self.host, box, "cv_unavailable", "changeset:changeset-view.js");
    });
  };

  // Fokus beim Wechsel ohne Neuladen: aus der Liste auf die Überschrift der Ansicht, zurück auf die Paarzeile.
  CsPairs.prototype.mounted = function (api) {
    if (!this.host.get().cp) return;
    this.view = api.mount(this.box, cvContext(this.host));
    this.panel.setAttribute("data-cs-ready", "1");
    if (this.focusTitle) cvFocus(this.box.querySelector(".cv-title"));
    this.focusTitle = false;
  };

  function cvFocus(el) {
    if (!el) return;
    if (!el.hasAttribute("tabindex")) el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }

  CsPairs.prototype.route = function (list) {
    if (this.host.get().cp) return this.show();
    var self = this, back = this.box.hidden ? "" : this.lastCp;
    this.box.hidden = true;
    this.ui.overview.hidden = false;
    return Promise.resolve(list()).then(function (done) {
      if (back) cvFocus(self.ui.list.querySelector('a[data-cp="' + CSS.escape(back) + '"]'));
      return done;
    });
  };

  CsPairs.prototype.key = function (e) {
    if (!this.view || this.box.hidden) return false;
    return !!this.view.key(e);
  };
  routeLegacyIds(state);

  // Einleitungssatz im Kopf (.ve-hero): Fehlt der Hülle die Übersetzung, steht er deutsch mit der Marke
  // translations_missing. Dann setzt der Explorer den Satz aus seinem Katalog (hero_lead); übersetzte Köpfe bleiben.
  // Die Hülle füllt den Slot unter Umständen erst nach diesem Skript, daher kurz beobachten.
  function localizeHeroLead() {
    // Die Hülle entfernt die Slot-Attribute beim Füllen; der Satz ist der Absatz unter der Überschrift.
    var lead = document.querySelector('.ve-hero [data-i18n-label="rest"]') || document.querySelector(".ve-hero > p");
    if (!lead || !lead.querySelector(".i18n-missing")) return false;
    lead.textContent = t("hero_lead");
    lead.setAttribute("data-i18n-source", "explorer_ui");
    return true;
  }
  function watchHeroLead() {
    var heroBox = document.querySelector(".ve-hero");
    if (LANG === "de" || T.hero_lead == null || !heroBox || localizeHeroLead() || typeof MutationObserver !== "function") return;
    var heroWatch = new MutationObserver(onHeroChange);
    function onHeroChange() { if (localizeHeroLead()) heroWatch.disconnect(); }
    function stopHeroWatch() { heroWatch.disconnect(); }
    heroWatch.observe(heroBox, { childList: true, subtree: true });
    setTimeout(stopHeroWatch, 15000);
  }
  watchHeroLead();
  watchChangesetLinks();
  var xui = {}, xinst = {}, xmodule = null, xcounts = {};
  function isExtraTab(tab) { return XTABS.indexOf(tab) >= 0; }
  var data = { el: null, fig: null, snip: null, q: null, res: { el: null, fig: null, snip: null, q: null }, pdfCat: undefined };
  // Kopf je Index (<name>.head.json): erste Zeilen und Facettenzähler, solange der volle Index lädt
  var heads = { el: null, fig: null, snip: null, q: null };
  // Was die Liste gerade zeigt: voller Index, sonst sein Kopf
  function view(tab) { return data[tab] || heads[tab]; }
  var ui = {};
  var ROW_H = { el: 58, fig: 62, snip: 62, q: 62 };
  var PAGE = { fig: 24, snip: 30 };

  // ------------------------------------------------------------------ Gerüst
  function kindLabel(k) { return t("k_" + String(k).replace(/ /g, "_")); }
  function platLabel(p) { return C.platformLabel(p, t); }
  // Gegenstand einer Frage für Chips und Gruppenköpfe: Kennung bzw. „Modul com“, „Cluster can“ …
  function subjectLabel(key) {
    var sj = C.parseSubject(key);
    if (sj.type === "element" || !sj.type) return sj.name;
    return t("qsub_" + sj.type, { name: sj.name });
  }
  // Elemente ohne Modul tragen im Index die deutsche Sammelbeschriftung von export_explorer.build_elements_index.
  // Sie bleibt Filterwert (URL ?mod=…); angezeigt wird sie über den Katalog (mod_unknown).
  var MODULE_UNKNOWN_DE = "Modul unbekannt";
  function modLabel(v) { return v === MODULE_UNKNOWN_DE ? t("mod_unknown") : v; }
  function valueLabel(tab, key, v) {
    if (key === "plat") return platLabel(v);
    if (key === "mod") return modLabel(v);
    if (tab === "q") {
      if (key === "kind") return t("qk_" + v);
      if (key === "st") return t("qs_" + v);
      if (key === "sub") return subjectLabel(v);
      return v;
    }
    if (key === "kind") return kindLabel(v);
    if (key === "st") return t("st_" + v);
    if (key === "has") return t("has_" + v);
    if (key === "doc") return v === "other" ? t("doc_other") : (v || "–");
    if (key === "role") return t("role_" + v);
    if (key === "multi") return t("f_multi");
    if (key === "first" || key === "last" || key === "chg") {
      var shownRel = C.releaseListLabel(v);
      if (key === "first") return t("rel_first") + " " + shownRel;
      if (key === "last") return t("rel_last") + " " + shownRel;
      return t("rel_chg") + " " + shownRel;
    }
    return v;
  }
  function facetTitle(key, tab) {
    if (tab === "q" && ({ kind: 1, st: 1, sub: 1 })[key]) return t({ kind: "f_qkind", st: "f_qstatus", sub: "f_qsub" }[key]);
    return t({ kind: "f_kind", plat: "f_plat", st: "f_status", has: "f_has", doc: "f_doc", mod: "f_mod",
               cl: "f_cl", first: "f_rel", last: "f_rel", chg: "f_rel", role: "f_role", multi: "f_has" }[key] || key);
  }

  // Schmale Reiterleiste (sieben Reiter, waagerecht rollbar): den aktiven Reiter in Sicht halten
  function revealActiveTab() {
    var b = app.querySelector(".ve-tab.is-active"), bar = b && b.parentNode;
    if (!bar || bar.scrollWidth <= bar.clientWidth) return;
    var left = b.getBoundingClientRect().left - bar.getBoundingClientRect().left + bar.scrollLeft;
    if (left < bar.scrollLeft) bar.scrollLeft = left;
    else if (left + b.offsetWidth > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = left + b.offsetWidth - bar.clientWidth;
  }
  function ensureExplorerCss() {
    if (document.getElementById("ve-explorer-css")) return;
    var link = document.createElement("link");
    link.id = "ve-explorer-css";
    link.rel = "stylesheet";
    link.href = ROOT + "static/versions-explorer.css";
    link.addEventListener("load", revealActiveTab);
    document.head.appendChild(link);
  }
  // Tastenhinweise der Listenkopfzeile: jeder Hinweis („↑↓ wählen“, „Enter öffnet“ …) bricht nur als Ganzes um.
  function kbdHintHtml(tab) {
    var parts = t("kbd_hint").split(" · ").concat(tab === "q" ? t("qa_kbd").split(" · ") : []);
    return parts.map(function (p) { return '<span class="ve-kbd-seg">' + esc(p) + "</span>"; }).join(" · ");
  }
  var panelsBuilt = false;
  var stMode = false;
  var stSlot = null;
  function tabDefs() {
    return [["doc", t("tab_doc")], ["el", t("tab_el")], ["fig", t("tab_fig")], ["snip", t("tab_snip")], ["q", t("tab_q")],
            ["onto", t("tab_onto")], ["cs", t("tab_cs")]];
  }
  // Reiterleiste und Aussagen-Slot zuerst; bei tab=st werden die Explorer-Panels erst beim Reiterwechsel gebaut.
  function buildTabs() {
    ensureExplorerCss();
    var tabs = tabDefs();
    var html = '<div class="ve-tabs" role="tablist" aria-label="' + esc(t("tabs_label")) + '">';
    tabs.forEach(function (x) {
      html += '<button type="button" role="tab" class="ve-tab" id="ve-tab-' + x[0] + '" data-tab="' + x[0] +
        '" aria-controls="ve-panel-' + x[0] + '"><span>' + esc(x[1]) + '</span> <span class="ve-tab-count" data-count="' +
        x[0] + '" hidden></span></button>';
    });
    html += '</div><div class="ve-statement-slot" data-role="st-slot" hidden></div>';
    app.innerHTML = html;
    stSlot = app.querySelector('[data-role="st-slot"]');
    app.querySelectorAll(".ve-tab").forEach(function (b) {
      b.addEventListener("click", function () { switchTab(b.getAttribute("data-tab"), true); });
      b.addEventListener("keydown", function (e) {
        var order = ["doc"].concat(TABS, XTABS), k = order.indexOf(b.getAttribute("data-tab"));
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          var n = order[(k + (e.key === "ArrowRight" ? 1 : order.length - 1)) % order.length];
          switchTab(n, true);
          document.getElementById("ve-tab-" + n).focus();
        }
      });
    });
  }
  function listPanelShell(tab) {
    return '<section class="ve-panel" id="ve-panel-' + tab + '" role="tabpanel" aria-labelledby="ve-tab-' + tab + '" hidden>' +
      '<div class="ve-toolbar">' +
      '<button type="button" class="ve-btn ve-filter-toggle" data-role="ftoggle" aria-expanded="false" aria-controls="ve-facets-' +
      tab + '">' + esc(t("filters_search")) + ' <span class="ve-badge" data-role="fbadge"></span></button>' +
      '<button type="button" class="ve-btn ve-reset" data-role="reset">' + esc(t("reset")) + "</button>" +
      '<button type="button" class="ve-btn ve-collapse" data-role="collapse" aria-pressed="false" aria-controls="ve-panel-' + tab + '">' +
      esc(t("cat_hide")) + "</button>" +
      "</div>" +
      '<div class="ve-notice" data-role="notice" hidden></div>' +
      '<div class="ve-md" data-role="md">' +
      '<aside class="ve-facets" id="ve-facets-' + tab + '" data-role="facets" aria-label="' + esc(t("filters")) + '">' +
      '<div class="ve-facets-head"><strong>' + esc(t("filters_search")) + '</strong><button type="button" class="ve-btn ve-facets-close" data-role="fclose">' +
      esc(t("close")) + '</button></div>' +
      '<div class="ve-search"><span class="ve-search-icon" aria-hidden="true">⌕</span>' +
      '<input type="search" class="ve-input" autocomplete="off" spellcheck="false" data-role="q" aria-label="' +
      esc(t("ph_" + tab)) + '" placeholder="' + esc(t("ph_" + tab)) + '"></div>' +
      '<div class="ve-facets-body" data-role="fbody"></div></aside>' +
      '<div class="ve-chiprow" data-role="chiprow">' +
      '<div class="ve-chips" data-role="chips"></div>' +
      '<span class="ve-busy" data-role="busy" role="status" hidden><span class="ve-busy-spin" aria-hidden="true"></span><span data-role="busytext"></span></span>' +
      '<section class="ve-ocard" data-role="ocard">' +
      '<button type="button" class="ve-ohead" data-role="otoggle" aria-expanded="false" aria-controls="ve-order-' + tab + '" aria-haspopup="dialog" title="' +
      esc(t("order_hint")) + '"><span class="ve-ocaret" aria-hidden="true">▸</span><span class="ve-otitle">' + esc(t("order")) +
      '</span><span class="ve-badge" data-role="obadge"></span></button>' +
      '<div class="ve-obody" id="ve-order-' + tab + '" data-role="opanel" role="dialog" aria-modal="false" aria-label="' + esc(t("order")) + '" hidden></div>' +
      '</section>' +
      '</div>' +
      '<div class="ve-listpane" data-role="listpane"><div class="ve-listhead"><span data-role="count">' +
      esc(t("loading")) + '</span><span class="ve-kbd-hint">' + kbdHintHtml(tab) + '</span></div>' +
      '<div class="ve-vlist" role="listbox" tabindex="0" data-role="list" aria-label="' + esc(t("list_" + tab)) +
      '"><div class="ve-vspace" data-role="space"></div></div></div>' +
      '<section class="ve-viewer" data-role="viewer" tabindex="-1" aria-label="' + esc(t("viewer_" + tab)) + '">' +
      '<div class="ve-viewer-top"><button type="button" class="ve-btn ve-back" data-role="back">' + esc(t("back")) +
      '</button></div><div class="ve-mismatch" data-role="mismatch" role="status" hidden><strong>' + esc(t("mismatch")) +
      "</strong> <span>" + esc(t("mismatch_text")) + '</span><span class="ve-mismatch-acts">' +
      '<button type="button" class="ve-btn" data-role="mmreset">' + esc(t("reset")) + "</button>" +
      '<button type="button" class="ve-btn" data-role="mmclose">' + esc(t("close_viewer")) + "</button></span></div>" +
      '<div class="ve-viewer-body" data-role="vbody"><div class="ve-placeholder">' +
      esc(t("pick_" + tab)) + "</div></div></section>" +
      "</div></section>";
  }
  function tabPanelShell(tab) {
    if (tab === "doc") return docPanelShell();
    if (isExtraTab(tab)) {
      return '<section class="ve-panel ve-xpanel" id="ve-panel-' + tab + '" role="tabpanel" aria-labelledby="ve-tab-' + tab +
        '" hidden><div class="ve-placeholder">' + esc(t("onto_loading")) + "</div></section>";
    }
    return listPanelShell(tab);
  }
  function mountTabPanel(tab) {
    if (tab === "doc") { mountDocPanel(); return; }
    if (isExtraTab(tab)) { xui[tab] = { panel: document.getElementById("ve-panel-" + tab) }; return; }
    var panel = document.getElementById("ve-panel-" + tab);
    var r = { panel: panel };
    panel.querySelectorAll("[data-role]").forEach(function (el) { r[el.getAttribute("data-role")] = el; });
    r.vlist = newList(tab, r.list, r.space);
    r.list.setAttribute("aria-busy", "false");
    ui[tab] = r;
    // Rad am Listen- oder Filterrand bleibt im Bereich und zieht nicht die Seite mit.
    r.list.style.overscrollBehavior = "contain";
    r.facets.style.overscrollBehavior = "contain";
    r.viewer.style.overscrollBehavior = "contain";
    r.viewer.style.overflowAnchor = "none";
    wirePanel(tab, r);
  }
  // D5: Gespeicherte Gruppierung/Sortierung auch beim verzögerten Aufbau aus tab=st anwenden,
  // dabei aber die tab=st-Adresse im Verlauf nicht vor dem Reiterwechsel überschreiben.
  function restorePanelsState() {
    var restored = restoreOrder();
    if (!stMode && restored) {
      try { window.history.replaceState(window.history.state, "", window.location.pathname + C.serializeState(state) + window.location.hash); }
      catch (e) { /* ignore */ }
    }
    if (!stMode) canonicalOrderUrl();
    TABS.forEach(function (tab) {
      renderOrderPanel(tab);
      if (C.catalogCollapsedOnLoad(tab, state)) setCollapsed(tab, true);
      ui[tab].q.value = state[tab].q || "";
    });
  }
  function ensurePanels() {
    if (panelsBuilt) return;
    panelsBuilt = true;
    var tabs = tabDefs();
    app.insertAdjacentHTML("beforeend", tabs.map(function (x) { return tabPanelShell(x[0]); }).join(""));
    tabs.forEach(function (x) { mountTabPanel(x[0]); });
    restorePanelsState();
  }
  function enterStMode() {
    stMode = true;
    app.setAttribute("data-st-mode", "1");
    app.style.minHeight = "65vh";
    if (stSlot) stSlot.hidden = false;
    app.querySelectorAll(".ve-tab").forEach(function (b, idx) {
      b.setAttribute("aria-selected", "false");
      b.tabIndex = idx === 0 ? 0 : -1;
      b.classList.remove("is-active");
    });
    TABS.forEach(function (x) { if (ui[x]) ui[x].panel.hidden = true; });
    if (ui.doc && ui.doc.panel) ui.doc.panel.hidden = true;
    XTABS.forEach(function (x) { if (xui[x]) xui[x].panel.hidden = true; });
  }
  function leaveStMode() {
    if (!stMode) return false;
    stMode = false;
    app.removeAttribute("data-st-mode");
    app.style.minHeight = "";
    if (stSlot) stSlot.hidden = true;
    state.stmt = null;
    updateTabCounts();
    return true;
  }

  // ------------------------------------------------------------------ Virtuelle Liste
  // Zeilenhöhe: rowH für alle Zeilen; ein Reiter mit sizer (Elementliste: elRowSizer) gibt Zeilen, deren Inhalt mehr
  // Platz braucht, eine größere Höhe. Dann hält off die Oberkante jeder Zeile (off[k], off[total] = Gesamthöhe), sonst
  // ist off null und alles rechnet wie bisher mit k * rowH. Gruppenköpfe und Platzhalter haben immer rowH.
  function VList(tab, el, space, rowH) {
    this.tab = tab; this.el = el; this.space = space; this.rowH = rowH;
    this.items = []; this.active = -1; this.openKey = null; this.raf = 0; this.version = 0; this.lastKey = "";
    var self = this;
    el.addEventListener("scroll", function () { self.updateSticky(); self.schedule(); }, { passive: true });
    el.addEventListener("click", function (e) {
      var row = e.target.closest("[data-k]");
      if (!row) return;
      var k = +row.getAttribute("data-k");
      self.setActive(k, false);
      openFromList(self.tab, k, true);
    });
    el.addEventListener("keydown", function (e) {
      var n = self.items.length;
      if (!n) return;
      var page = Math.max(1, Math.floor(el.clientHeight / self.rowH) - 1);
      var k = self.active;
      var cur = k >= 0 ? self.items[k] : null;
      // Gruppenköpfe (Einträge < 0) sind Teil der Liste: ← klappt ein bzw. springt zum übergeordneten Kopf,
      // → klappt aus, Enter schaltet um
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        if (cur == null) return;
        e.preventDefault();
        if (cur < 0) {
          var collapsed = groupCollapsed(self.tab, cur);
          if (e.key === "ArrowRight" && collapsed) toggleGroup(self.tab, k);
          else if (e.key === "ArrowLeft" && !collapsed) toggleGroup(self.tab, k);
          else if (e.key === "ArrowLeft") { var up = parentHeader(self.tab, k); if (up >= 0) self.setActive(up, true); }
        } else if (e.key === "ArrowLeft") {
          var hk = parentHeader(self.tab, k);
          if (hk >= 0) self.setActive(hk, true);
        }
        return;
      }
      if (e.key === "ArrowDown") k = Math.min(n - 1, k + 1);
      else if (e.key === "ArrowUp") k = Math.max(0, k - 1);
      else if (e.key === "PageDown") k = Math.min(n - 1, self.pageMove(k, 1, page));
      else if (e.key === "PageUp") k = Math.max(0, self.pageMove(k, -1, page));
      else if (e.key === "Home") k = 0;
      else if (e.key === "End") k = n - 1;
      else if (e.key === "Enter") {
        e.preventDefault();
        if (self.active >= 0) openFromList(self.tab, self.active, true);
        return;
      } else return;
      e.preventDefault();
      self.setActive(k < 0 ? 0 : k, true);
    });
    el.addEventListener("focus", function () {
      if (self.active < 0 && self.items.length) self.setActive(0, true);
    });
  }
  VList.prototype.schedule = function () {
    var self = this;
    if (this.raf) return;
    this.raf = requestAnimationFrame(function () { self.raf = 0; self.render(); });
  };
  // total: Höhe der Liste in Zeilen, wenn erst ein Teil geladen ist (Kopf); danach Platzhalter
  VList.prototype.setItems = function (items, keyOf, total) {
    this.items = items; this.keyOf = keyOf;
    this.drawnSlots = null;
    this.total = Math.max(items.length, total || 0);
    this.version = (this.version || 0) + 1;
    this.layout(false);
    if (this.active >= items.length) this.active = items.length - 1;
    if (this.openKey != null) {
      var k = this.indexOfKey(this.openKey);
      if (k >= 0) this.active = k;
    }
    if (!items.length) this.active = -1;
    this.render();
  };
  // Oberkanten der Zeilen neu rechnen (sizer); ohne sizer oder bei lauter rowH-Zeilen bleibt off null.
  // sizer gibt undefined zurück, wenn er gerade nicht messen kann (Liste verborgen): dann bleibt off, solange es zur
  // Zeilenzahl passt, und layoutPending holt die Rechnung nach, sobald die Liste wieder eine Breite hat.
  // Gleich lange Liste mit sizer (Kopf wächst blockweise, neu gerechnete Höhen) oder keep: Lage halten
  // (viewState/keepView), auch wenn bisher alle Zeilen rowH hoch waren (off null): Ende springt an das Listenende mit
  // lauter rowH-Zeilen, der nachgeladene Block rechnet höhere Zeilen, und die Liste bleibt am Ende. Listen ohne sizer
  // (gleich hohe Zeilen) rechnen wie bisher.
  VList.prototype.layout = function vlistLayout(keep) {
    var total = Math.max(this.items.length, this.total || 0), same = !!this.sizer && total === this.laidTotal;
    var view = keep || same ? this.viewState() : null;
    var heights = this.sizer ? this.sizer(this) : null;
    this.layoutPending = heights === undefined;
    this.setOffsets(heights === undefined && same ? this.off : rowOffsets(heights, total, this.rowH), total, view);
  };
  VList.prototype.setOffsets = function vlistSetOffsets(off, total, view, anchorOnly) {
    this.off = off;
    this.laidTotal = total;
    this.space.style.height = (off ? off[total] : total * this.rowH) + "px";
    if (view) this.keepView(view, anchorOnly);
  };
  // Beim Nachführen bleiben die gezeichneten Knoten (auch ein fokussierter Link) erhalten.
  VList.prototype.updateSizedRows = function vlistUpdateSizedRows(heights) {
    var total = heights.length, view = this.viewState();
    this.setOffsets(rowOffsets(heights, total, this.rowH), total, view, true);
    var rows = this.space.children, slots = this.drawnSlots;
    for (var j = 0; slots && j < slots.length && j < rows.length; j++) {
      rows[j].style.top = this.topOf(slots[j]) + "px";
      rows[j].style.height = this.hOf(slots[j]) + "px";
    }
    this.updateSticky();
  };
  // Oberkanten aus Höhen (0 = rowH); null ohne Höhen oder wenn alle Zeilen rowH hoch sind
  function rowOffsets(heights, total, rowH) {
    if (!heights) return null;
    return rowOffsetsOf(heights, total, rowH);
  }
  function rowOffsetsOf(heights, total, rowH) {
    var off = new Int32Array(total + 1), y = 0, mixed = false;
    for (var k = 0; k < total; k++) {
      off[k] = y;
      var hk = heights[k] || rowH;
      if (hk !== rowH) mixed = true;
      y += hk;
    }
    off[total] = y;
    return mixed ? off : null;
  }
  // Lage vor einer neuen Rechnung: oberste Zeile und Abstand, Listenende, ganz sichtbare aktive Zeile
  VList.prototype.viewState = function vlistViewState() {
    var el = this.el, sTop = el.scrollTop, k = this.indexAt(sTop), act = this.active, actTop = act >= 0 ? this.topOf(act) : 0;
    return { sTop: sTop, k: k, d: sTop - this.topOf(k), atEnd: sTop > 0 && sTop + el.clientHeight >= el.scrollHeight - 1,
             act: act, actSeen: act >= 0 && actTop >= sTop - 0.5 && actTop + this.hOf(act) <= sTop + el.clientHeight + 0.5 };
  };
  // Danach: am Listenende bleibt die Liste am Ende, sonst bleibt die oberste Zeile an ihrem Platz; eine ganz sichtbare
  // aktive Zeile bleibt ganz sichtbar
  VList.prototype.keepView = function vlistKeepView(v, anchorOnly) {
    var el = this.el;
    var y = !anchorOnly && v.atEnd ? el.scrollHeight - el.clientHeight : this.topOf(v.k) + Math.min(v.d, this.hOf(v.k) - 1);
    if (v.sTop > 0 && Math.abs(y - v.sTop) >= 1) el.scrollTop = y;
    if (!anchorOnly && v.actSeen && v.act === this.active) this.ensureVisible(v.act);
  };
  // Höhen neu rechnen und die Lage halten (neue Breite, Schrift, nachgeladene Namen)
  // Hat die Lage der obersten Zeile die Rollposition verschoben (neue Höhen über dem sichtbaren Teil), zeichnet die
  // Liste noch im selben Bild neu, damit kein Bild mit den Zeilen an der alten Stelle erscheint.
  VList.prototype.relayout = function vlistRelayout() {
    var before = this.el.scrollTop;
    this.layout(true);
    this.lastKey = null;
    if (this.el.scrollTop !== before && !this.relayouting) {
      this.relayouting = true;
      try { this.render(); } finally { this.relayouting = false; }
    } else this.schedule();
  };
  VList.prototype.topOf = function vlistTopOf(k) {
    if (!this.off) return k * this.rowH;
    var last = this.off.length - 1;
    return k <= last ? this.off[k] : this.off[last] + (k - last) * this.rowH;
  };
  VList.prototype.hOf = function vlistHOf(k) {
    return this.off && k + 1 < this.off.length ? this.off[k + 1] - this.off[k] : this.rowH;
  };
  // Listenplatz der Zeile an der Höhe y (y < 0: 0)
  VList.prototype.indexAt = function vlistIndexAt(y) {
    if (!this.off) return Math.max(0, Math.floor(y / this.rowH));
    var off = this.off, lo = 0, hi = off.length - 2;
    if (hi < 0) return 0;
    if (y >= off[hi + 1]) return hi + 1 + Math.floor((y - off[hi + 1]) / this.rowH);
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (off[mid] <= y) lo = mid; else hi = mid - 1;
    }
    return lo;
  };
  // Bild ab/auf von Listenplatz k: gleich hohe Zeilen um page Zeilen, sonst um eine Listenhöhe
  VList.prototype.pageMove = function vlistPageMove(k, dir, page) {
    if (!this.off) return k + dir * page;
    var y = this.topOf(Math.max(0, k)) + dir * (this.el.clientHeight - this.rowH);
    return dir > 0 ? Math.max(k + 1, this.indexAt(y)) : Math.min(k - 1, this.indexAt(y) + 1);
  };
  // Erster und letzter gezeichneter Listenplatz (8 Zeilen Vorrat über und unter dem sichtbaren Teil)
  VList.prototype.drawRange = function vlistDrawRange(total) {
    var el = this.el, h = this.rowH, ch = el.clientHeight || 600;
    if (!this.off) return [Math.max(0, Math.floor(el.scrollTop / h) - 8), Math.min(total, Math.ceil((el.scrollTop + ch) / h) + 8)];
    return [Math.max(0, this.indexAt(el.scrollTop) - 8), Math.min(total, this.indexAt(el.scrollTop + ch) + 9)];
  };
  // Nach dem Zeichnen: gezeichnete Zeile breiter als gerechnet (Schrift, Rundung) → neu rechnen
  VList.prototype.drawn = function vlistDrawn(key) {
    this.lastKey = key;
    if (this.check && this.check(this)) this.relayout();
  };
  // Nachgeladene Zeilen (Namen): mit sizer neu rechnen (eine Zeile kann höher werden), sonst neu zeichnen
  VList.prototype.loaded = function vlistLoaded(key) {
    if (this.sizeState) this.sizeState.cursor = 0;
    if (this.sizer) this.relayout();
    else if (this.lastKey === key) { this.lastKey = null; this.schedule(); }
  };
  VList.prototype.indexOfKey = function (key) {
    for (var k = 0; k < this.items.length; k++) if (this.keyOf(this.items[k]) === key) return k;
    return -1;
  };
  VList.prototype.ensureVisible = function (k) {
    var top = this.topOf(k), hk = this.hOf(k), el = this.el;
    var stickyOffset = (this.depth || 0) * this.rowH;
    if (top < el.scrollTop + stickyOffset) el.scrollTop = Math.max(0, top - stickyOffset);
    else if (top + hk > el.scrollTop + el.clientHeight) el.scrollTop = top + hk - el.clientHeight;
  };
  VList.prototype.setActive = function (k, scroll) {
    this.active = k;
    if (scroll) this.ensureVisible(k);
    this.render(scroll);
  };
  VList.prototype.findActiveHeaders = function () {
    if (!this.depth || !this.items.length) return [];
    var el = this.el, h = this.rowH, n = this.items.length;
    var topRow = Math.min(n - 1, this.indexAt(el.scrollTop));
    var active = [];
    for (var l = 0; l < this.depth; l++) active[l] = -1;
    // Ancestor chain of the row at the scroll position. After a header of
    // level L is chosen, a deeper header further up belongs to the previous
    // sibling and must not stay sticky under the new parent.
    var open = this.depth;
    for (var j = topRow; j >= 0 && open > 0; j--) {
      var it = this.items[j];
      if (!(it < 0)) continue;
      var g = groupOf(this.tab, it);
      if (!g || g.level >= open || g.level >= this.depth) continue;
      active[g.level] = j;
      open = g.level;
    }
    // A child header one or two rows below the top row can already have
    // crossed its sticky slot while the top row is still its parent.
    var sTop = el.scrollTop;
    var limit = Math.min(n - 1, topRow + this.depth);
    for (var j2 = topRow + 1; j2 <= limit; j2++) {
      var it2 = this.items[j2];
      if (!(it2 < 0)) continue;
      var g2 = groupOf(this.tab, it2);
      if (!g2 || g2.level >= this.depth) continue;
      if (active[g2.level] !== -1) break;
      var nested = true;
      for (var p = 0; p < g2.level; p++) if (active[p] < 0) nested = false;
      if (!nested) break;
      if (this.topOf(j2) > sTop + g2.level * h) break;
      active[g2.level] = j2;
    }
    return active;
  };
  VList.prototype.updateSticky = function (active) {
    if (!this.depth || !this.items.length) return;
    active = active || this.findActiveHeaders();
    var el = this.el, h = this.rowH, n = this.items.length, sTop = el.scrollTop;
    var activeMap = {};
    var top = [];
    var natural = [];
    var maxTop = [];
    for (var l = 0; l < active.length; l++) {
      var k = active[l];
      top[l] = null;
      natural[l] = null;
      maxTop[l] = null;
      if (k < 0) continue;
      activeMap[k] = l;
      natural[l] = this.topOf(k);
      var nextK = n;
      for (var m = k + 1; m < n; m++) {
        if (this.items[m] < 0) {
          var mg = groupOf(this.tab, this.items[m]);
          if (mg && mg.level <= l) { nextK = m; break; }
        }
      }
      // Stop this header at the next header that closes its level. Deeper
      // levels reserve their own row; reserving the whole remaining stack
      // here pulls a child up through its parent.
      maxTop[l] = this.topOf(nextK) - h;
      var slot = sTop + l * h;
      top[l] = Math.max(natural[l], Math.min(slot, maxTop[l]));
    }
    // A header the next section has pushed above its parent leaves upward.
    // If its natural place is already clear of the live stack, use that;
    // otherwise park it just above the stack so the boxes do not overlap.
    var floor = sTop;
    var above = sTop;
    for (var i = 0; i < active.length; i++) {
      if (top[i] == null) continue;
      if (top[i] < floor) {
        var parked = natural[i];
        if (parked + h > sTop) {
          above -= h;
          parked = Math.min(above, maxTop[i]);
        }
        top[i] = parked < natural[i] ? natural[i] : parked;
      } else {
        floor = top[i] + h;
      }
    }
    for (var l2 = 0; l2 < active.length; l2++) {
      var k2 = active[l2];
      if (k2 < 0 || top[l2] == null) continue;
      var rowEl = this.space.querySelector('.ve-row[data-k="' + k2 + '"]');
      if (!rowEl) continue;
      rowEl.style.top = top[l2] + "px";
      if (top[l2] > natural[l2] + 0.5) {
        rowEl.classList.add("is-sticky");
        rowEl.style.zIndex = String(10 + (this.depth - l2));
      } else {
        rowEl.classList.remove("is-sticky");
        rowEl.style.zIndex = "";
      }
    }
    var allSticky = this.space.querySelectorAll(".ve-grow.is-sticky");
    for (var i = 0; i < allSticky.length; i++) {
      var sk = +allSticky[i].getAttribute("data-k");
      if (activeMap[sk] == null) {
        allSticky[i].classList.remove("is-sticky");
        allSticky[i].style.zIndex = "";
        allSticky[i].style.top = this.topOf(sk) + "px";
      }
    }
  };
  // Zeichenbereich der Liste; in der Elementliste vorher vermessen (Zeilen darüber verschieben die Lage nicht)
  VList.prototype.sizedRange = function vlistSizedRange(total, keepActive) {
    var range = this.drawRange(total), S = this.sizeState;
    while (S && !this.layoutPending && S.heights && elSizeRange(S, range[0], range[1])) {
      this.updateSizedRows(S.heights);
      if (keepActive) this.ensureVisible(this.active);
      range = this.drawRange(total);
    }
    return range;
  };
  // Listenplätze der gezeichneten Knoten in ihrer Reihenfolge (nur Listen mit Höhenrechnung)
  VList.prototype.slotList = function vlistSlotList(extraK, start, end) {
    if (!this.sizeState) return null;
    var slots = extraK.slice();
    for (var k = start; k < end; k++) if (extraK.indexOf(k) < 0) slots.push(k);
    return slots;
  };
  // Die geöffnete Zeile sichtbar machen und im selben Zug zeichnen (auch in noch unvermessenem Bereich)
  VList.prototype.showActive = function vlistShowActive() {
    this.ensureVisible(this.active);
    this.render(true);
  };
  VList.prototype.render = function (keepActive) {
    var el = this.el, n = this.items.length, h = this.rowH, total = Math.max(n, this.total || 0);
    var range = this.sizedRange(total, keepActive), start = range[0], end = range[1];
    if (start < end && heads[this.tab] && !data[this.tab] &&
        (this.items[start] == null || this.items[end - 1] == null)) growList(this.tab, start, end);
    var active = this.findActiveHeaders();
    var extraK = [];
    for (var a = 0; a < active.length; a++) {
      var ak = active[a];
      if (ak >= 0 && ak < start) extraK.push(ak);
    }
    extraK.sort(function (x, y) { return x - y; });
    var key = start + ":" + end + ":" + this.version + ":" + this.openKey + ":" + extraK.join(",");
    var self = this;
    if (key !== this.lastKey) {
      var out = [], visible = [];
      var renderRow = function (k) {
        var D = data[self.tab], row = self.items[k];
        var missing = row >= 0 && D && D.listColumns && !D.listColumns.has(row);
        if (missing) visible.push(D.listColumns.visible(row));
        if (k >= n || row == null || missing) {
          out.push('<div class="ve-row ve-row-ph" aria-hidden="true" style="top:' + self.topOf(k) + "px;height:" + self.hOf(k) + 'px"></div>');
          return;
        }
        var it = self.items[k];
        if (it < 0) {
          var gc = groupCollapsed(self.tab, it);
          var g = groupOf(self.tab, it);
          var lvl = g ? (g.level + 1) : 1;
          out.push('<div class="ve-row ve-grow ve-grow-lvl-' + lvl + (lvl > 3 ? " ve-grow-deep" : "") + (gc ? " is-collapsed" : "") + '" role="option" id="ve-opt-' + self.tab + "-" + k +
            '" data-k="' + k + '" data-level="' + lvl + '" aria-selected="false" aria-expanded="' + (gc ? "false" : "true") + '" aria-setsize="' + total +
            '" aria-posinset="' + (k + 1) + '" style="top:' + self.topOf(k) + "px;height:" + h + "px" + (lvl > 3 ? ";--ve-gind:" + (lvl - 1) * 12 + "px" : "") + '">' +
            groupHtml(self.tab, it, gc) + "</div>");
          return;
        }
        var open = self.keyOf(it) === self.openKey;
        out.push('<div class="ve-row' + (open ? " is-open" : "") + '" role="option" id="ve-opt-' + self.tab + "-" + k +
          '" data-k="' + k + '" aria-selected="' + (open ? "true" : "false") + '" aria-setsize="' + total + '" aria-posinset="' + (k + 1) +
          '" style="top:' + self.topOf(k) + "px;height:" + self.hOf(k) + "px" + (self.depth ? ";padding-inline-start:" + (0.75 + self.depth * 0.9) + "rem" : "") +
          '">' + rowHtml(self.tab, it, self) + "</div>");
      };
      for (var e = 0; e < extraK.length; e++) renderRow(extraK[e]);
      for (var k = start; k < end; k++) {
        if (extraK.indexOf(k) >= 0) continue;
        renderRow(k);
      }
      this.space.innerHTML = out.join("");
      this.drawnSlots = this.slotList(extraK, start, end);
      this.drawn(key);
      if (visible.length) Promise.all(visible).then(function () {
        self.loaded(key);
      }).catch(function (err) { showNotice(self.tab, t("load_error", {msg: err.message})); });
    }
    this.updateSticky(active);
    var prev = this.space.querySelector(".ve-row.is-active");
    if (prev && +prev.getAttribute("data-k") !== this.active) prev.classList.remove("is-active");
    var cur = this.active >= 0 ? this.space.querySelector('[data-k="' + this.active + '"]') : null;
    if (cur) {
      cur.classList.add("is-active");
      el.setAttribute("aria-activedescendant", cur.id);
    } else el.removeAttribute("aria-activedescendant");
  };

  // ------------------------------------------------------------------ Gruppen in der Liste
  var TR = { t: t, kind: function (k) { return kindLabel(k); }, plat: function (p) { return platLabel(p); },
             sub: function (x) { return subjectLabel(x); }, mod: modLabel };
  function groupOf(tab, entry) {
    var o = ui[tab].ordered;
    return o ? o.groups[-entry - 1] : null;
  }
  function groupCollapsed(tab, entry) {
    var g = groupOf(tab, entry);
    return !!(g && ui[tab].collapsed[g.path]);
  }
  function groupLabel(tab, g) {
    if (g.key === -1) return t("grp_none");
    var fd = C.orderField(tab, g.f), v = fd && fd.label ? fd.label(view(tab), g.key, TR) : String(g.key);
    return v == null || v === "" ? t("grp_none") : v;
  }
  function groupHtml(tab, entry, collapsed) {
    var g = groupOf(tab, entry);
    if (!g) return "";
    var label = groupLabel(tab, g);
    var lvl = (g.level || 0) + 1;
    // Box offset stays on .ve-grow[data-level] (0 / 12 / 24 px, from level 4 on --ve-gind). Header padding
    // is 0 so the two indents do not stack.
    var pad = "0rem";
    return '<div class="ve-ghead ve-ghead-lvl-' + lvl + '" data-level="' + lvl + '" style="padding-inline-start:' + pad + '" title="' + esc(t("grp_toggle")) + '">' +
      '<span class="ve-gcaret" aria-hidden="true">' + (collapsed ? "▸" : "▾") + "</span>" +
      '<span class="ve-gfield">' + esc(t("of_" + g.f)) + ":</span> " +
      '<span class="ve-glabel">' + esc(label) + "</span>" +
      '<span class="ve-gcount">' + num(g.end - g.start) + "</span></div>";
  }
  // Nächster Kopf oberhalb von k mit kleinerer Ebene (bei einer Zeile: ihre innerste Gruppe)
  function parentHeader(tab, k) {
    var items = ui[tab].vlist.items, cur = items[k];
    var lvl = cur < 0 ? groupOf(tab, cur).level : Infinity;
    for (var j = k - 1; j >= 0; j--) {
      if (items[j] < 0 && groupOf(tab, items[j]).level < lvl) return j;
    }
    return -1;
  }
  function toggleGroup(tab, k) {
    var r = ui[tab], g = groupOf(tab, r.vlist.items[k]);
    if (!g) return;
    if (r.collapsed[g.path]) delete r.collapsed[g.path]; else r.collapsed[g.path] = 1;
    relist(tab);
    r.vlist.setActive(k, true);
  }
  function setAllGroups(tab, collapse) {
    var r = ui[tab];
    r.collapsed = {};
    if (collapse && r.ordered) r.ordered.groups.forEach(function (g) { r.collapsed[g.path] = 1; });
    relist(tab);
  }
  // Sichtbare Einträge neu aus der sortierten Ordnung (Ein-/Ausklappen ohne neues Filtern oder Sortieren)
  function relist(tab) {
    var r = ui[tab], D = view(tab);
    if (!r.ordered) return;
    r.vlist.depth = r.ordered.groups.length ? state[tab].o.g.length : 0;
    r.vlist.setItems(C.flattenOrder(r.ordered, r.collapsed), entryKey(D, r));
  }
  function entryKey(D, r) {
    return function (e) { return e >= 0 ? D.ids[e] : "\u0001" + (r.ordered && r.ordered.groups[-e - 1] ? r.ordered.groups[-e - 1].path : e); };
  }

  // ------------------------------------------------------------------ Gruppieren & Sortieren: Bedienung, Speicher
  var ORDER_STORE = "autodocs-ve-order";
  function loadStoredOrder() {
    try { return JSON.parse(window.localStorage.getItem(ORDER_STORE) || "{}") || {}; } catch (e) { return {}; }
  }
  function saveOrder(tab) {
    try {
      var all = loadStoredOrder(), o = C.chainText(state[tab].o);
      if (o) all[tab] = { o: o }; else delete all[tab];
      window.localStorage.setItem(ORDER_STORE, JSON.stringify(all));
    } catch (e) { /* privater Modus u. ä.: nur die URL */ }
  }
  // Ohne Angabe in der URL gilt die gespeicherte Wahl dieses Browsers (auch im alten Format { g, s })
  function restoreOrder() {
    var u = new URLSearchParams(window.location.search), stored = loadStoredOrder(), changed = false;
    TABS.forEach(function (tab) {
      var L = C.ORDER_LEGACY[tab], st = stored[tab];
      if (u.has(C.ORDER_PARAMS[tab]) || u.has(L[0]) || u.has(L[1]) || !st) return;
      state[tab].o = C.chainFromStored(tab, st);
      changed = changed || C.orderActive(state, tab);
    });
    return changed;
  }

  // Alte Verweise (g/s, fg/fs, sg/ss, qg/qs) in der Adresszeile durch den Kettenparameter ersetzen; alle übrigen
  // Parameter (auch fremde wie r=) bleiben unverändert stehen
  function canonicalOrderUrl() {
    var u = new URLSearchParams(window.location.search), legacy = false;
    TABS.forEach(function (tab) {
      var L = C.ORDER_LEGACY[tab];
      if (!u.has(L[0]) && !u.has(L[1])) return;
      legacy = true;
      u.delete(L[0]);
      u.delete(L[1]);
      var o = C.chainText(state[tab].o);
      if (o) u.set(C.ORDER_PARAMS[tab], o); else u.delete(C.ORDER_PARAMS[tab]);
    });
    if (!legacy) return;
    var qs = u.toString().replace(/%2C/g, ",").replace(/%3A/g, ":");
    try { window.history.replaceState(window.history.state, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash); }
    catch (e) { /* file:// u. ä. */ }
  }

  // Group & sort overlay: the action bar (collapse, expand, reset), then one chain
  // Sort₁ → Group₁ → Sort₂ → … → Sortₙ. Frozen sort blocks and group levels sit
  // compact on the left, each with a vertical label and a trash button; the last
  // sort block is the active one (selected criteria, the remaining choices and a
  // vertical "+ group" button). "+ group" freezes the active block and offers the
  // remaining grouping fields; picking one adds the level and a new active block.
  var TRASH_SVG = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false"><path fill="currentColor" ' +
    'd="M6 1h4l.6 1.2H14v1.4H2V2.2h3.4zM3.2 4.6h9.6l-.8 9.6a1.1 1.1 0 0 1-1.1 1H5.1a1.1 1.1 0 0 1-1.1-1zm2.7 1.8v7h1.2v-7zm3 0v7h1.2v-7z"/></svg>';
  function orderFieldsOf(tab, kind) {
    return (C.ORDER_FIELDS[tab] || []).filter(function (fd) { return fd[kind]; }).map(function (fd) { return fd.f; });
  }
  function freeGroupFields(tab) {
    var used = {};
    state[tab].o.g.forEach(function (f) { used[f] = 1; });
    return orderFieldsOf(tab, "g").filter(function (f) { return !used[f]; });
  }
  function critName(f) { return t("of_" + f); }
  function dirText(d) { return t(d < 0 ? "order_desc" : "order_asc"); }
  function blockSel(k) { return '.ve-oblock-s[data-block="' + k + '"]'; }
  function groupSel(k) { return '.ve-oblock-g[data-group="' + k + '"]'; }
  function vcol(label, extra) {
    return '<div class="ve-ovcol"><span class="ve-ovlabel" aria-hidden="true">' + esc(label) + "</span>" + (extra || "") + "</div>";
  }
  function trashBtn(what, k, label) {
    return '<button type="button" class="ve-otrash" data-orm="' + what + '" data-idx="' + k + '" aria-label="' + esc(label) +
      '" title="' + esc(label) + '">' + TRASH_SVG + "</button>";
  }
  function critBadge(k, i, c, inert, vertical) {
    var name = critName(c.f);
    return '<button type="button" class="ve-obadge is-selected ve-ocrit' + (inert ? " is-inert" : "") + (vertical ? " is-vertical" : "") +
      '" data-kind="s" data-block="' + k + '" data-crit="' + i + '" data-field="' + esc(c.f) + '" aria-label="' +
      esc(t("order_sort_block", { n: k + 1 }) + ": " + name + ", " + dirText(c.d)) + '" title="' +
      esc(t("order_toggle_dir") + " (" + dirText(c.d) + ") · " + t("order_remove") + (inert ? " · " + t("order_cnt_inert") : "")) + '">' +
      '<span class="ve-obadge-dir" aria-hidden="true">' + (c.d < 0 ? "↓" : "↑") + "</span>" +
      '<span class="ve-obadge-l">' + esc(name) + "</span>" +
      '<span class="ve-obadge-x" aria-hidden="true">✕</span></button>';
  }
  function renderOrderPanel(tab) {
    var r = ui[tab], ch = state[tab].o, n = ch.g.length, total = C.chainCount(ch);
    var freeG = freeGroupFields(tab), pending = !!r.opending && freeG.length > 0;
    var grouped = n > 0;

    var html = '<div class="ve-oactions ve-oacts">' +
      '<button type="button" class="ve-btn ve-oicon" data-oact="collapse"' + (grouped ? "" : " disabled") +
      ' aria-label="' + esc(t("order_collapse_all")) + '" title="' + esc(t("order_collapse_all")) + '"><span aria-hidden="true">⊟</span></button>' +
      '<button type="button" class="ve-btn ve-oicon" data-oact="expand"' + (grouped ? "" : " disabled") +
      ' aria-label="' + esc(t("order_expand_all")) + '" title="' + esc(t("order_expand_all")) + '"><span aria-hidden="true">⊞</span></button>' +
      '<button type="button" class="ve-btn ve-oreset" data-oact="reset"' + (total || pending ? "" : " disabled") +
      ' aria-label="' + esc(t("order_reset")) + '" title="' + esc(t("order_reset")) + '"><span aria-hidden="true">↺</span> <span>' +
      esc(t("reset")) + "</span></button>" +
      "</div>";

    // Abgeschlossener Sortierblock: so knapp wie möglich (ein Kriterium senkrecht, mehrere untereinander)
    function frozenBlock(k) {
      var blk = ch.s[k];
      if (!blk.length) return "";
      var out = '<div class="ve-oblock ve-oblock-s is-frozen" data-kind="s" data-block="' + k + '" role="group" aria-label="' +
        esc(t("order_sort_block", { n: k + 1 })) + '">' +
        vcol(t("order_sort_label"), trashBtn("block", k, t("order_rm_sort_block", { n: k + 1 }))) + '<div class="ve-ocrits">';
      blk.forEach(function (c, i) { out += critBadge(k, i, c, false, blk.length === 1); });
      return out + "</div></div>";
    }
    function groupBlock(k) {
      var f = ch.g[k], name = critName(f), lab = t("order_group_level", { n: k + 1, f: name });
      var dir = C.groupDirection(tab, ch, k);
      var dirLabel = t("order_toggle_dir") + " (" + dirText(dir) + ")";
      return '<div class="ve-oblock ve-oblock-g" data-kind="g" data-group="' + k + '" role="group" aria-label="' + esc(lab) + '">' +
        vcol(t("order_group_label"), trashBtn("group", k, t("order_rm_group", { n: k + 1, f: name }))) +
        '<span class="ve-odrag" draggable="true" data-gdrag data-idx="' + k + '" title="' + esc(t("order_drag")) +
        '" aria-hidden="true">⋮⋮</span>' +
        '<button type="button" class="ve-gmove" data-gmove="up" data-idx="' + k + '" aria-label="' + esc(t("order_move_up")) +
        '" title="' + esc(t("order_move_up")) + '"' + (k === 0 ? " disabled" : "") + ">↑</button>" +
        '<button type="button" class="ve-gmove" data-gmove="down" data-idx="' + k + '" aria-label="' + esc(t("order_move_down")) +
        '" title="' + esc(t("order_move_down")) + '"' + (k === n - 1 ? " disabled" : "") + ">↓</button>" +
        '<button type="button" class="ve-gdir" data-gdir data-idx="' + k + '" aria-label="' + esc(dirLabel) + '" title="' +
        esc(dirLabel) + '">' + (dir < 0 ? "↓" : "↑") + "</button>" +
        '<button type="button" class="ve-obadge is-selected ve-ogfield is-vertical" data-kind="g" data-group="' + k + '" data-field="' + esc(f) +
        '" aria-label="' + esc(lab) + '" title="' + esc(t("order_remove")) + " · Alt+↑/↓ " + esc(t("order_drag")) +
        '"><span class="ve-obadge-l">' + esc(name) +
        '</span><span class="ve-obadge-x" aria-hidden="true">✕</span></button></div>';
    }
    function pickBlock() {
      var lab = t("order_pick_group", { n: n + 1 });
      var out = '<div class="ve-oblock ve-oblock-g is-picking" data-kind="g" role="group" aria-label="' + esc(lab) + '">' +
        vcol(t("order_group_label")) + '<div class="ve-ochoices">';
      freeG.forEach(function (f) {
        out += '<button type="button" class="ve-obadge" data-kind="g" data-pick="1" data-field="' + esc(f) + '" aria-label="' +
          esc(lab + ": " + critName(f)) + '">' + esc(critName(f)) + "</button>";
      });
      return out + "</div></div>";
    }
    function activeBlock() {
      var blk = ch.s[n], used = {};
      blk.forEach(function (c) { used[c.f] = 1; });
      var avail = orderFieldsOf(tab, "s").filter(function (f) { return !used[f]; });
      if (freeG.length && !used[C.CNT]) avail.push(C.CNT);   // ordnet die Gruppen der nächsten Ebene
      var out = '<div class="ve-oblock ve-oblock-s is-active" data-kind="s" data-block="' + n + '" role="group" aria-label="' +
        esc(t("order_sort_block", { n: n + 1 })) + '">' +
        vcol(t("order_sort_label"), blk.length ? trashBtn("block", n, t("order_rm_sort_block", { n: n + 1 })) : "") +
        '<div class="ve-ochoices">';
      blk.forEach(function (c, i) { out += critBadge(n, i, c, c.f === C.CNT, false); });
      avail.forEach(function (f) {
        out += '<button type="button" class="ve-obadge" data-kind="s" data-add="1" data-block="' + n + '" data-field="' + esc(f) +
          '" aria-label="' + esc(t("order_sort_block", { n: n + 1 }) + " · " + t("order_sort") + ": " + critName(f)) +
          '"' + (f === C.CNT ? ' title="' + esc(t("order_cnt_hint")) + '"' : "") + ">" + esc(critName(f)) + "</button>";
      });
      out += "</div>";
      if (freeG.length) {
        out += '<button type="button" class="ve-oplus" data-oact="freeze" aria-label="' + esc(t("order_add_group")) + '" title="' +
          esc(t("order_add_group")) + '"><span class="ve-oplus-t" aria-hidden="true">+ ' + esc(t("order_group_label")) + "</span></button>";
      }
      return out + "</div>";
    }

    html += '<div class="ve-ochain" data-role="ochain">';
    for (var k = 0; k < n; k++) html += frozenBlock(k) + groupBlock(k);
    html += pending ? frozenBlock(n) + pickBlock() : activeBlock();
    html += "</div>";

    r.opanel.innerHTML = html;
    r.obadge.textContent = total ? String(total) : "";
    fitVertical(r.opanel);
    rovingInit(r.opanel);
  }
  // Senkrechte Namen nur, wenn sie in die Höhe des Widgets passen (sonst waagerecht)
  function fitVertical(panel) {
    if (panel.hidden) return;
    // Höhe des Widgets ohne die senkrechten Namen: Spalten aus Beschriftung und Papierkorb, der aktive Block
    var cap = 0;
    Array.prototype.forEach.call(panel.querySelectorAll(".ve-ovcol"), function (col) {
      var h = 0;
      Array.prototype.forEach.call(col.children, function (c) { h += c.offsetHeight; });
      cap = Math.max(cap, h + 6 * Math.max(0, col.children.length - 1));
    });
    var act = panel.querySelector(".ve-oblock.is-active .ve-ochoices, .ve-oblock.is-picking .ve-ochoices");
    if (act) cap = Math.max(cap, act.offsetHeight);
    Array.prototype.forEach.call(panel.querySelectorAll(".ve-obadge.is-vertical"), function (b) {
      if (b.offsetHeight > cap + 2) b.classList.remove("is-vertical");
    });
  }
  // Je Block ein Tabstopp für die Kriterien (Pfeiltasten wandern darin); Papierkorb und „+ Gruppieren“ eigene Stopps
  function rovingInit(panel) {
    Array.prototype.forEach.call(panel.querySelectorAll(".ve-oblock"), function (blk) {
      var badges = blk.querySelectorAll(".ve-obadge"), pick = blk.querySelector(".ve-obadge.is-selected") || badges[0];
      Array.prototype.forEach.call(badges, function (b) { b.tabIndex = b === pick ? 0 : -1; });
    });
  }
  function setOrderOpen(tab, open) {
    var r = ui[tab];
    if (!open) r.opending = false;
    r.opanel.hidden = !open;
    r.otoggle.setAttribute("aria-expanded", open ? "true" : "false");
    r.ocard.classList.toggle("is-open", open);
    if (open) renderOrderPanel(tab);
  }
  // Nach einer Änderung den ersten vorhandenen Kandidaten fokussieren (sonst die erste Auswahl im Widget)
  function focusOrder(r, sels) {
    if (r.opanel.hidden) return;
    var list = (sels || []).concat([".ve-oblock.is-active .ve-obadge", ".ve-oblock.is-picking .ve-obadge", ".ve-obadge"]);
    for (var k = 0; k < list.length; k++) {
      var f = r.opanel.querySelector(list[k]);
      if (f) { f.focus(); return; }
    }
  }
  function cloneChain(ch) {
    return { g: ch.g.slice(), s: ch.s.map(function (b) { return b.map(function (c) { return { f: c.f, d: c.d }; }); }) };
  }
  function applyOrder(tab, chain, focusSels) {
    var r = ui[tab];
    state[tab].o = C.normalizeChain(tab, chain);
    r.collapsed = {};
    saveOrder(tab);
    refreshInteractive(tab, false, "busy_group");
    commit(true);
    renderOrderPanel(tab);
    focusOrder(r, focusSels);
  }
  // Bausteine der Kette ändern (k = Block bzw. Ebene, i = Kriterium im Block)
  var orderOps = {
    toggle: function (tab, k, i) {
      var ch = cloneChain(state[tab].o);
      if (!ch.s[k] || !ch.s[k][i]) return;
      ch.s[k][i].d = -ch.s[k][i].d;
      applyOrder(tab, ch, [blockSel(k) + ' [data-crit="' + i + '"]']);
    },
    removeCrit: function (tab, k, i) {
      var ch = cloneChain(state[tab].o);
      if (!ch.s[k] || !ch.s[k][i]) return;
      ch.s[k].splice(i, 1);
      applyOrder(tab, ch, [blockSel(k) + ' [data-crit="' + i + '"]', blockSel(k) + ' [data-crit="' + (i - 1) + '"]',
                           blockSel(k) + " .ve-obadge", groupSel(k) + " .ve-obadge"]);
    },
    addCrit: function (tab, k, f) {
      var ch = cloneChain(state[tab].o);
      if (!ch.s[k]) return;
      ch.s[k].push({ f: f, d: 1 });
      applyOrder(tab, ch, [blockSel(k) + ' [data-crit="' + (ch.s[k].length - 1) + '"]']);
    },
    removeBlock: function (tab, k) {
      var ch = cloneChain(state[tab].o);
      if (!ch.s[k]) return;
      ch.s[k] = [];
      applyOrder(tab, ch, [blockSel(k) + " .ve-obadge", groupSel(k) + " .ve-obadge"]);
    },
    removeGroup: function (tab, k) {
      if (state[tab].o.g[k] == null) return;
      var ch = C.chainRemoveGroup(tab, state[tab].o, k);
      applyOrder(tab, ch, [groupSel(k) + " .ve-obadge", blockSel(k) + " .ve-obadge"]);
    },
    addGroup: function (tab, f) {
      var ch = cloneChain(state[tab].o);
      ch.g.push(f);
      ch.s.push([]);
      ui[tab].opending = false;
      applyOrder(tab, ch, [".ve-oblock.is-active .ve-obadge", groupSel(ch.g.length - 1) + " .ve-obadge"]);
    }
  };
  function wireOrder(tab, r) {
    r.collapsed = {};
    r.opending = false;
    r.otoggle.addEventListener("click", function (e) {
      e.stopPropagation();
      setOrderOpen(tab, r.opanel.hidden);
    });
    r.opanel.addEventListener("click", function (e) {
      e.stopPropagation();
      var actBtn = e.target.closest("[data-oact]");
      if (actBtn && !actBtn.disabled) {
        var act = actBtn.getAttribute("data-oact");
        if (act === "collapse" || act === "expand") {
          setAllGroups(tab, act === "collapse");
          return;
        }
        if (act === "reset") {
          r.opending = false;
          applyOrder(tab, C.emptyChain(), [".ve-oblock.is-active .ve-obadge"]);
          return;
        }
        if (act === "freeze") {
          r.opending = true;
          renderOrderPanel(tab);
          focusOrder(r, [".ve-oblock.is-picking .ve-obadge"]);
          return;
        }
      }
      var gmove = e.target.closest("[data-gmove]");
      if (gmove && !gmove.disabled) {
        var mi = +gmove.getAttribute("data-idx");
        var dest = mi + (gmove.getAttribute("data-gmove") === "up" ? -1 : 1);
        applyOrder(tab, C.orderGesture(tab, state[tab].o, { type: "pointer", from: mi, to: dest }),
          [groupSel(dest) + " .ve-ogfield"]);
        return;
      }
      var gdir = e.target.closest("[data-gdir]");
      if (gdir) {
        var di = +gdir.getAttribute("data-idx");
        var curD = C.groupDirection(tab, state[tab].o, di);
        applyOrder(tab, C.setGroupDirection(tab, state[tab].o, di, curD < 0 ? 1 : -1), [groupSel(di) + " .ve-gdir"]);
        return;
      }
      var trash = e.target.closest(".ve-otrash");
      if (trash) {
        var idx = +trash.getAttribute("data-idx");
        if (trash.getAttribute("data-orm") === "group") orderOps.removeGroup(tab, idx); else orderOps.removeBlock(tab, idx);
        return;
      }
      var badge = e.target.closest(".ve-obadge");
      if (!badge || badge.disabled) return;
      var fld = badge.getAttribute("data-field");
      if (badge.getAttribute("data-kind") === "g") {
        if (badge.hasAttribute("data-pick")) orderOps.addGroup(tab, fld);
        else orderOps.removeGroup(tab, +badge.getAttribute("data-group"));
        return;
      }
      var k = +badge.getAttribute("data-block");
      if (badge.hasAttribute("data-add")) { orderOps.addCrit(tab, k, fld); return; }
      var i = +badge.getAttribute("data-crit");
      if (e.target.closest(".ve-obadge-x")) orderOps.removeCrit(tab, k, i); else orderOps.toggle(tab, k, i);
    });
    r.opanel.addEventListener("focusin", function (e) {
      var b = e.target.closest && e.target.closest(".ve-obadge"), blk = b && b.closest(".ve-oblock");
      if (!blk) return;
      Array.prototype.forEach.call(blk.querySelectorAll(".ve-obadge"), function (x) { x.tabIndex = x === b ? 0 : -1; });
    });
    var dragFrom = null;
    r.opanel.addEventListener("dragstart", function (e) {
      var handle = e.target.closest("[data-gdrag]");
      if (!handle) return;
      dragFrom = +handle.getAttribute("data-idx");
      try { e.dataTransfer.setData("text/plain", String(dragFrom)); e.dataTransfer.effectAllowed = "move"; } catch (err) { /* IE */ }
    });
    r.opanel.addEventListener("dragover", function (e) {
      if (dragFrom == null) return;
      var blk = e.target.closest(".ve-oblock-g");
      if (!blk) return;
      e.preventDefault();
      blk.classList.add("is-drop");
    });
    r.opanel.addEventListener("dragleave", function (e) {
      var blk = e.target.closest(".ve-oblock-g");
      if (blk) blk.classList.remove("is-drop");
    });
    r.opanel.addEventListener("drop", function (e) {
      var blk = e.target.closest(".ve-oblock-g");
      if (dragFrom == null || !blk) return;
      e.preventDefault();
      blk.classList.remove("is-drop");
      var to = +blk.getAttribute("data-group");
      var from = dragFrom;
      dragFrom = null;
      applyOrder(tab, C.orderGesture(tab, state[tab].o, { type: "pointer", from: from, to: to }),
        [groupSel(to) + " .ve-ogfield"]);
    });
    r.opanel.addEventListener("keydown", function (e) {
      var a = document.activeElement;
      if (e.key === "Escape") {
        e.preventDefault();
        setOrderOpen(tab, false);
        r.otoggle.focus();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (a && a.classList.contains("ve-otrash")) { e.preventDefault(); a.click(); return; }
        if (!a || !a.classList.contains("ve-obadge") || !a.classList.contains("is-selected")) return;
        e.preventDefault();
        if (a.getAttribute("data-kind") === "g") orderOps.removeGroup(tab, +a.getAttribute("data-group"));
        else orderOps.removeCrit(tab, +a.getAttribute("data-block"), +a.getAttribute("data-crit"));
        return;
      }
      if (a && a.getAttribute("data-kind") === "g" && e.altKey &&
          (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        var gi = +a.getAttribute("data-group");
        var next = C.orderGesture(tab, state[tab].o, { type: "keyboard", key: e.key, altKey: true, index: gi });
        var focusAt = (e.key === "ArrowUp" || e.key === "ArrowDown") ? gi + (e.key === "ArrowUp" ? -1 : 1) : gi;
        if (focusAt < 0) focusAt = 0;
        applyOrder(tab, next, [groupSel(focusAt) + " .ve-ogfield", groupSel(gi) + " .ve-ogfield"]);
        return;
      }
      var keys = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1, Home: 1, End: 1 };
      if (!keys[e.key] || !a) return;
      var row = a.closest(".ve-oblock, .ve-oactions");
      if (!row) return;
      var buttons = Array.from(row.querySelectorAll(row.classList.contains("ve-oblock") ? ".ve-obadge" : "button:not([disabled])"));
      var idx2 = buttons.indexOf(a);
      if (idx2 < 0) return;
      var isRtl = document.documentElement.getAttribute("dir") === "rtl";
      var step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : e.key === "ArrowRight" ? (isRtl ? -1 : 1) :
        e.key === "ArrowLeft" ? (isRtl ? 1 : -1) : 0;
      var next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (idx2 + step + buttons.length) % buttons.length;
      buttons[next].focus();
      e.preventDefault();
    });
    document.addEventListener("click", function (e) {
      if (r.ocard && r.ocard.classList.contains("is-open") && !r.ocard.contains(e.target)) {
        setOrderOpen(tab, false);
        r.otoggle.focus();
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && r.ocard && r.ocard.classList.contains("is-open")) {
        setOrderOpen(tab, false);
        r.otoggle.focus();
      }
    });
  }

  function rowHtml(tab, i, vl) {
    if (tab === "el") {
      var E = view("el");
      if (i === -1) return "";
      var st = E.st[i];
      var badges = "";
      if (st & 2) badges += '<span class="ve-mini ve-mini-chg" title="' + esc(t("st_changed")) + '">' + esc(t("st_changed")) + "</span>";
      if (st & 4) badges += '<span class="ve-mini ve-mini-drop" title="' + esc(t("st_removed")) + '">' + esc(t("st_removed")) + "</span>";
      if (st & 1) badges += '<span class="ve-mini ve-mini-new">' + esc(t("st_new")) + "</span>";
      if (E.ref[i]) badges += '<span class="ve-mini ve-mini-ref" title="' + esc(t("ref_link_title")) + '">' + esc(t("k_cited")) + "</span>";
      var plat = E.dict.plat[E.plat[i]] || C.GAP_PLATFORM;
      var platBadge = C.rowPlatformLabel(E, i, t);
      return '<div class="ve-row-top"><span class="ve-row-id" title="' + esc(E.ids[i]) + '">' + esc(E.ids[i]) +
        '</span><span class="ve-row-badges">' + badges +
        '<span class="ve-mini ve-plat-' + esc(plat) + '">' + esc(platBadge) + "</span></span></div>" +
        elMetaHtml(elRowParts(E, i), vl && vl.sizeState ? elRowLines(vl.sizeState, E, i) : null);
    }
    var D = view(tab);
    if (tab === "q") return questionRowHtml(D, i);
    var title = D.title[i] || D.ids[i];
    var sub = [esc(D.docOf(i)), D.page[i] ? esc(t("page_n", { p: D.page[i] })) : "", targetCountHtml(D, i)];
    if (tab === "fig" && D.nser[i] > 1) sub.push(esc(t("series_n", { n: D.nser[i] })));
    return '<div class="ve-row-top"><span class="ve-row-title">' + esc(title) + '</span></div>' +
      '<div class="ve-row-meta">' + sub.filter(Boolean).join('<span aria-hidden="true">·</span>') + rowGapHtml(D, i) + "</div>";
  }

  // ------------------------------------------------------------------ Elementzeile: Metazeile bei Bedarf in mehreren Zeilen
  // Die Metazeile einer Elementzeile ist »Art · Name · Spanne · Zähler« (Spanne mit Wartungslinie und Vorgänger-Link).
  // Passt sie in eine Zeile und behält der Name dabei ganz oder mindestens ROW_NAME_MIN Zeichen, bleibt die Zeile wie
  // bisher: eine Metazeile, Höhe ROW_H.el, ein langer Name endet mit Auslassungszeichen (Tooltip: ganzer Name). Sonst
  // steht »Art · Name« in der ersten Metazeile und »Spanne · Zähler« darunter (ohne Namen beginnt die Spanne schon
  // neben der Art, wenn sie dort passt); umbrochen wird nur zwischen ganzen Stücken: zwischen Start und »–Ende« der
  // Spanne und vor der Gruppe der Zähler (keiner allein in einer Metazeile). Die Liste rechnet die Höhe jeder Zeile
  // vor dem Zeichnen aus den Breiten der Stücke, die ein verborgenes Messfeld mit denselben Klassen misst. Der Rest
  // folgt im Leerlauf. Was beim Zeichnen trotzdem überläuft, bekommt eine Zeile mehr (elRowCheck).
  var ROW_NAME_MIN = 8;
  // Namen sind in Festbreitenschrift: ein ASCII-Name ist Zeichenzahl mal Zeichenbreite breit, nur andere werden gemessen
  var ROW_ASCII = /^[\x20-\x7e]*$/;
  var ROW_SEP = '<span aria-hidden="true">·</span>';
  var EL_CNT = [["v_fig", "▣"], ["v_snip", "❝"], ["has_cit", "⌕"]];
  var elSpanCache = new Map();
  // Virtuelle Liste eines Reiters; die Elementliste rechnet die Höhe je Zeile
  function newList(tab, el, space) {
    var vl = new VList(tab, el, space, ROW_H[tab]);
    if (tab === "el") elRowSizing(vl);
    return vl;
  }
  // Zähler einer Zeile als [Art, Zahl] (Art: Index in EL_CNT)
  function elCounts(E, i) {
    var out = [];
    if (E.fig[i]) out.push([0, E.fig[i]]);
    if (E.snip[i]) out.push([1, E.snip[i]]);
    if (E.cit[i]) out.push([2, E.cit[i]]);
    return out;
  }
  // Stücke einer Zeile als HTML: kind, name (Text), span (Liste der umbrechbaren Spannenstücke), cnt (Zähler)
  function elRowParts(E, i) {
    return { kind: E.full ? kindLabel(E.dict.kind[E.kind[i]]) : "", name: E.names[i] || "",
             span: E.first[i] >= 0 ? elSpanParts(E.dict.rel[E.first[i]], E.dict.rel[E.last[i]]) : null,
             cnt: elCounts(E, i).map(function elCntPart(c) { return elCntHtml(c[0], c[1]); }) };
  }
  function elCntHtml(type, n) {
    return '<span title="' + esc(t(EL_CNT[type][0])) + '">' + EL_CNT[type][1] + " " + n + "</span>";
  }
  // Spanne als umbrechbare Stücke (Kern: releaseRowSpanParts), je Start und Ende einmal
  function elSpanParts(relA, relB) {
    var key = relA + "\u0001" + relB, hit = elSpanCache.get(key);
    if (hit) return hit;
    var parts = C.releaseRowSpanParts(relA, relB, t);
    elSpanCache.set(key, parts);
    return parts;
  }
  function elNameHtml(name) { return '<span class="ve-row-name" title="' + esc(name) + '">' + esc(name) + "</span>"; }
  // lines null: eine Metazeile wie bisher; sonst Liste der Metazeilen, je Zeile Stücke [html, Trenner davor]
  function elMetaHtml(p, lines) {
    if (!lines) {
      var meta = [p.kind && esc(p.kind), p.name && elNameHtml(p.name), p.span && p.span.join("")].filter(Boolean);
      return '<div class="ve-row-meta">' + meta.concat(p.cnt).join(ROW_SEP) + "</div>";
    }
    return '<div class="ve-row-meta ve-row-meta-ml">' + lines.map(function elLineHtml(line) {
      return '<div class="ve-row-line">' + line.map(function elUnitHtml(u, k) { return (k && u[1] ? ROW_SEP : "") + u[0]; }).join("") + "</div>";
    }).join("") + "</div>";
  }
  // Messfeld der Liste: Breite der Metazeile (W), Höhe je Zahl der Metazeilen, Breiten der Stücke (Cache je HTML).
  // Gilt für eine Breite, Einrückung und Schrift; reset verwirft die Breiten (Schrift gewechselt, Dichte gewechselt).
  function ElRowSize(vl) {
    this.vl = vl; this.host = null; this.w = new Map(); this.deficit = new Map(); this.W = 0; this.indent = "";
    this.generation = 0; this.idle = 0;
  }
  var EL_IDLE_MS = 8, EL_MEASURE_BATCH = 64;
  var elHasIdle = typeof requestIdleCallback === "function" && typeof cancelIdleCallback === "function";
  ElRowSize.prototype.cancel = function elSizeCancel() {
    this.generation++;
    if (this.idle) {
      if (elHasIdle) cancelIdleCallback(this.idle);
      else clearTimeout(this.idle);
    }
    this.idle = 0;
  };
  ElRowSize.prototype.reset = function elSizeReset() {
    this.cancel();
    this.w.clear(); this.deficit.clear(); this.W = 0; this.hs = null; this.req = null; this.heights = null;
  };
  // Messzeile mit den Maßen einer Zeile (Regel .ve-row,.ve-rowm), aber ohne .ve-row: Abfragen nach Zeilen finden sie nicht
  ElRowSize.prototype.mount = function elSizeMount() {
    var h = document.createElement("div");
    h.className = "ve-row-measure";
    h.setAttribute("aria-hidden", "true");
    h.innerHTML = '<div class="ve-rowm"><div class="ve-row-meta ve-row-meta-ml"><div class="ve-row-line">X</div></div></div>' +
      '<div class="ve-row-meta ve-row-mbox"></div>';
    this.vl.el.appendChild(h);
    this.host = h; this.row = h.firstChild; this.meta = this.row.lastChild; this.box = h.lastChild;
    this.W = 0; this.indent = "";
  };
  // Breite W der Metazeile (false: Liste verborgen), bei neuer Breite Zeilenhöhen und Grundbreiten neu
  ElRowSize.prototype.prepare = function elSizePrepare() {
    var vl = this.vl;
    if (!this.host || !this.host.isConnected) this.mount();
    var indent = vl.depth ? (0.75 + vl.depth * 0.9) + "rem" : "";
    if (indent !== this.indent) { this.row.style.paddingInlineStart = indent; this.indent = indent; }
    // Breite mit Bruchteilen (Einrückung in rem, Rasterspalten): clientWidth rundet
    var W = this.meta.getBoundingClientRect().width;
    if (W < 40) return false;
    if (W !== this.W) {
      this.W = W; this.deficit.clear(); this.hs = null; this.heights = null;
      if (this.lines) this.lines.fill(0);
    }
    if (!this.hs) this.base();
    return true;
  };
  // Zeilenhöhe je Zahl der Metazeilen: ROW_H plus die gemessene Höhe jeder weiteren Metazeile (die Messzeile hat keine
  // Kopfzeile; ROW_H.el ist die Höhe mit Kopfzeile und einer Metazeile); Abstand, Trenner und Mindestbreite des Namens
  ElRowSize.prototype.base = function elSizeBase() {
    var rowH = this.vl.rowH;
    this.meta.innerHTML = '<div class="ve-row-line">X</div>';
    var h1 = this.row.getBoundingClientRect().height;
    this.meta.innerHTML = '<div class="ve-row-line">X</div><div class="ve-row-line">X</div>';
    var step = this.row.getBoundingClientRect().height - h1;
    this.hs = [0, rowH];
    for (var n = 2; n <= 6; n++) this.hs[n] = rowH + Math.ceil((n - 1) * step);
    this.gap = parseFloat(getComputedStyle(this.box).columnGap) || 0;
    var zeros = elNameHtml("0000000000".slice(0, ROW_NAME_MIN));
    this.measure([ROW_SEP, zeros]);
    this.sep = this.w.get(ROW_SEP) + 2 * this.gap;
    this.nameMin = this.w.get(zeros);
  };
  // Breiten noch nicht gemessener Stücke in einem Zug (ein Layout)
  ElRowSize.prototype.measure = function elSizeMeasure(htmls) {
    var todo = [], seen = new Set();
    for (var j = 0; j < htmls.length; j++) {
      if (!this.w.has(htmls[j]) && !seen.has(htmls[j])) { seen.add(htmls[j]); todo.push(htmls[j]); }
    }
    if (!todo.length) return;
    this.box.innerHTML = '<span class="ve-row-mp">' + todo.join('</span><span class="ve-row-mp">') + "</span>";
    var kids = this.box.children;
    for (var k = 0; k < todo.length; k++) this.w.set(todo[k], kids[k].getBoundingClientRect().width);
    this.box.innerHTML = "";
  };
  // Breite, die der Name in einer einzeiligen Zeile mindestens braucht, und der Spielraum der Zeile: Ein längerer
  // Name ist ohnehin gekürzt und darf ein Pixel unter dem Mindestmaß bleiben; ohne Namen darf das letzte Stück um ein
  // halbes Pixel (unsichtbar) überstehen; ein Name bis ROW_NAME_MIN Zeichen braucht seine ganze Breite.
  function elNameNeed(S, nm) {
    if (!nm) return [0, 0.5];
    if (nm.length > ROW_NAME_MIN) return [S.nameMin, 1];
    if (nm.length === ROW_NAME_MIN) return [S.nameMin, 0];
    return [ROW_ASCII.test(nm) ? nm.length * S.nameMin / ROW_NAME_MIN : Math.min(S.nameMin, S.w.get(elNameHtml(nm))), 0];
  }
  // Breite der Zeile in einer Metazeile mit dem Namen in Mindestbreite (gemessene Breiten aller Stücke vorausgesetzt)
  function elRowReq(S, E, i) {
    var kw = E.full ? S.kindW[E.kind[i]] : -1, cnt = elCounts(E, i), need = elNameNeed(S, E.names[i]);
    var fixed = (kw >= 0 ? kw : 0) + (E.first[i] >= 0 ? S.spanW.get(E.first[i] * 65536 + E.last[i]) : 0) + need[0];
    var entries = (kw >= 0 ? 1 : 0) + (E.first[i] >= 0 ? 1 : 0) + (E.names[i] ? 1 : 0) + cnt.length;
    for (var c = 0; c < cnt.length; c++) fixed += S.cntW.get(cnt[c][1] * 4 + cnt[c][0]);
    return fixed + Math.max(0, entries - 1) * S.sep - need[1];
  }
  // Metazeilen einer Zeile (null: eine wie bisher), aus den Breiten, die elRowSizer für diese Zeile gemessen hat. Mit
  // Namen steht »Art · Name« allein in der ersten Metazeile; ohne Namen beginnt die Spanne schon dort, wenn sie passt.
  function elRowLines(S, E, i) {
    var W = elRowWidth(S, E, i);
    if (!W) return null;
    var p = elRowParts(E, i), units = [];
    if (p.kind) units.push(elUnit(S, [esc(p.kind)], false));
    (p.span || []).forEach(function elSpanUnit(u, k) { units.push(elUnit(S, [u], !k)); });
    units = units.concat(elCntUnits(S, p.cnt, W));
    if (!p.name) return elOneLine(elFillLines(S, units, W));
    var head = (p.kind ? units.shift().h : []).concat([[elNameHtml(p.name), true]]);
    return elOneLine([head].concat(elFillLines(S, units, W)));
  }
  function elOneLine(lines) {
    return lines.length > 1 || (lines.length && lines[0][0][2]) ? lines : null;
  }
  // Stück der Metazeilen aus HTML-Teilen mit Trennern dazwischen: h Teile [html, Trenner davor], w Breite
  function elUnit(S, htmls, sep) {
    var w = 0;
    for (var k = 0; k < htmls.length; k++) w += S.w.get(htmls[k]) + (k ? S.sep : 0);
    return { h: htmls.map(function elPart(h, k) { return [h, k ? true : sep]; }), w: w };
  }
  // Zähler brechen als eine Gruppe um (keiner allein in einer Metazeile); nur eine Gruppe breiter als eine Metazeile
  // bricht zwischen den Zählern
  function elCntUnits(S, cnt, W) {
    if (!cnt.length) return [];
    var all = elUnit(S, cnt, true);
    return all.w <= W + 0.01 ? [all] : cnt.map(function elCntUnit(c) { return elUnit(S, [c], true); });
  }
  // Breite der Metazeilen einer Zeile, die nicht in eine Metazeile passt (sonst 0: eine Metazeile wie bisher, auch wenn
  // ihre Stücke noch nicht gemessen sind)
  function elRowWidth(S, E, i) {
    var known = S.W && S.E === E && S.req && S.req[i] >= 0;
    var W = known ? S.W - (S.deficit.size ? S.deficit.get(i) || 0 : 0) : 0;
    return known && S.req[i] > W + 0.01 ? W : 0;
  }
  // Stücke (Art ohne Namen, Spanne, Zähler) auf Metazeilen der Breite W verteilen, umbrochen nur zwischen ganzen Stücken
  function elFillLines(S, units, W) {
    var lines = [], cur = [], curW = 0;
    for (var j = 0; j < units.length; j++) {
      var u = units[j], add = cur.length ? (u.h[0][1] ? S.sep : S.gap) + u.w : u.w;
      if (cur.length && curW + add > W + 0.01) { lines.push(cur); cur = []; curW = 0; add = u.w; }
      // Ein überbreites Spannenstück steht allein. Beim Überlauftest zählt seine Außenkante.
      if (u.w > S.W && u.h.length === 1 && u.h[0][0].indexOf('class="ve-pred-link"') >= 0) {
        cur.push(['<span class="ve-row-span-fit">' + u.h[0][0] + '</span>', u.h[0][1], true]);
      } else cur.push.apply(cur, u.h);
      curW += add;
    }
    if (cur.length) lines.push(cur);
    return lines;
  }
  // Erst den Zeichenbereich messen, dann die übrigen Listenplätze in kurzen Leerlaufabschnitten nachführen.
  function elRowSizer(vl) {
    var E = view("el"), S = vl.sizeState, items = vl.items;
    if (!E || !items.length) { S.cancel(); S.heights = null; return null; }
    if (!S.prepare()) { S.cancel(); return undefined; }
    if (S.E !== E || !S.req) {
      S.E = E; S.kindW = []; S.spanW = new Map(); S.cntW = new Map(); S.deficit.clear();
      S.req = new Float32Array(E.n).fill(-1); S.lines = new Uint8Array(E.n); S.heights = null;
    }
    if (!S.heights || S.version !== vl.version) {
      S.cancel();
      S.version = vl.version;
      S.heights = new Uint16Array(vl.total);
      S.cursor = 0;
    }
    var range = vl.drawRange(vl.total);
    elSizeRange(S, range[0], range[1]);
    elQueueSize(S);
    return S.heights;
  }
  function elQueueSize(S) {
    if (S.idle || S.cursor >= S.vl.items.length) return;
    var generation = S.generation;
    function work(deadline) {
      if (generation !== S.generation) return;
      S.idle = 0;
      elSizeIdle(S, deadline);
    }
    S.idle = elHasIdle ? requestIdleCallback(work, { timeout: 100 }) : setTimeout(work, 0);
  }
  function elSizeIdle(S, deadline) {
    var vl = S.vl, n = vl.items.length, changed = false;
    // Liste verborgen (anderer Reiter): nicht messen; die nächste Rechnung (ResizeObserver, relayout) nimmt die Arbeit wieder auf
    if (!S.prepare()) return;
    if (!S.heights) { vl.relayout(); return; }
    var stop = performance.now() + EL_IDLE_MS;
    do {
      var end = Math.min(n, S.cursor + EL_MEASURE_BATCH);
      changed = elSizeRange(S, S.cursor, end) || changed;
      S.cursor = end;
    } while (S.cursor < n && performance.now() < stop &&
             (!deadline || deadline.didTimeout || deadline.timeRemaining() > 1));
    if (changed) {
      vl.updateSizedRows(S.heights);
      vl.schedule();
    }
    elQueueSize(S);
  }
  function elSizeRange(S, start, end) {
    var E = S.E, items = S.vl.items;
    elMeasureNew(S, E, items, start, end);
    return elRowHeights(S, E, items, start, end);
  }
  // Unbekannte Stücke des Abschnitts in einem Layout messen, dann die einzeilige Breite je Element berechnen.
  function elMeasureNew(S, E, items, start, end) {
    var acc = { todo: [], kinds: new Map(), spans: new Map(), cnts: new Map() }, fresh = [];
    var todo = acc.todo, kinds = acc.kinds, spans = acc.spans, cnts = acc.cnts;
    for (var k = start; k < end; k++) {
      var i = items[k];
      if (!(i >= 0) || S.req[i] >= 0 || !(i in E.names)) continue;
      fresh.push(i);
      elCollect(S, E, i, acc);
    }
    if (!fresh.length) return;
    kinds.forEach(function elKindNew(label) { if (label) todo.push(esc(label)); });
    spans.forEach(function elSpanNew(parts) { todo.push.apply(todo, parts); });
    cnts.forEach(function elCntTodo(h) { todo.push(h); });
    S.measure(todo);
    kinds.forEach(function elKindW(label, kc) { S.kindW[kc] = label ? S.w.get(esc(label)) : -1; });
    spans.forEach(function elSpanW(parts, sk) {
      S.spanW.set(sk, parts.reduce(function elSpanSum(a, u, j) { return a + S.w.get(u) + (j ? S.gap : 0); }, 0));
    });
    cnts.forEach(function elCntW(h, ck) { S.cntW.set(ck, S.w.get(h)); });
    for (var j = 0; j < fresh.length; j++) S.req[fresh[j]] = elRowReq(S, E, fresh[j]);
  }
  // Noch nicht gemessene Stücke einer Zeile vormerken: Art, Spannenstücke, Zähler, kurzer Name außer ASCII
  function elCollect(S, E, i, acc) {
    if (E.full && S.kindW[E.kind[i]] == null) acc.kinds.set(E.kind[i], kindLabel(E.dict.kind[E.kind[i]]));
    var sk = E.first[i] * 65536 + E.last[i];
    if (E.first[i] >= 0 && !S.spanW.has(sk)) acc.spans.set(sk, elSpanParts(E.dict.rel[E.first[i]], E.dict.rel[E.last[i]]));
    elCounts(E, i).forEach(function elCntNew(c) { if (!S.cntW.has(c[1] * 4 + c[0])) acc.cnts.set(c[1] * 4 + c[0], elCntHtml(c[0], c[1])); });
    var nm = E.names[i];
    if (nm && nm.length < ROW_NAME_MIN && !ROW_ASCII.test(nm)) acc.todo.push(elNameHtml(nm));
  }
  // Unvermessene Zeilen, Gruppenköpfe und Platzhalter behalten ihre Grundhöhe (0 in S.heights).
  function elRowHeights(S, E, items, start, end) {
    var changed = false;
    for (var k = start; k < end; k++) {
      var i = items[k], h = 0;
      if (i >= 0 && elRowWidth(S, E, i)) {
        if (!S.lines[i]) S.lines[i] = (elRowLines(S, E, i) || [0]).length;
        if (S.lines[i] > 1) h = S.hs[Math.min(S.lines[i], S.hs.length - 1)];
      }
      if (h !== S.heights[k]) { S.heights[k] = h; changed = true; }
    }
    return changed;
  }
  // Nach dem Zeichnen: läuft eine Metazeile über oder bleibt dem Namen der einzeiligen Zeile weniger als sein Mindestmaß,
  // rechnet die Zeile mit entsprechend weniger Breite neu (S.deficit); hat die Schrift nach der Messung gewechselt, misst
  // die Liste neu. true: neu rechnen.
  function elRowCheck(vl) {
    var S = vl.sizeState;
    if (!S || !S.W || vl.el.clientWidth < 40) return false;
    var rows = vl.space.children, grew = false;
    for (var r = 0; r < rows.length; r++) {
      var i = elRowItem(vl, rows[r]);
      if (i < 0 || !(S.req[i] >= 0)) continue;
      var lines = rows[r].querySelectorAll(".ve-row-line"), single = !lines.length;
      if (single) lines = rows[r].querySelectorAll(".ve-row-meta");
      if (elFontDrift(S, lines[0])) { S.reset(); return true; }
      grew = elAddDeficit(S, i, elRowMiss(S, lines, single)) || grew;
    }
    return grew;
  }
  // Element einer gezeichneten Zeile (-1: Gruppenkopf, Platzhalter)
  function elRowItem(vl, row) {
    var i = row.hasAttribute("data-k") && !row.classList.contains("ve-grow") ? vl.items[+row.getAttribute("data-k")] : -1;
    return i >= 0 ? i : -1;
  }
  // Fehlende Breite vormerken (höchstens die halbe Breite); true: die Zeile wird neu gerechnet
  function elAddDeficit(S, i, miss) {
    var d = S.deficit.get(i) || 0;
    if (!(miss > 0) || d >= S.W / 2) return false;
    S.deficit.set(i, d + Math.ceil(miss) + 1);
    if (S.lines) S.lines[i] = 0;
    return true;
  }
  // Schrift nach der Messung gewechselt (Ersatzschrift nachgeladen): die Art in der Zeile ist anders breit als gemessen
  // (höchstens dreimal je Seite)
  function elFontDrift(S, line) {
    var kn = line && line.firstChild;
    if (!kn || kn.nodeType !== 3 || (S.drift || 0) >= 3 || !S.w.has(esc(kn.textContent))) return false;
    var kr = document.createRange();
    kr.selectNodeContents(kn);
    if (Math.abs(kr.getBoundingClientRect().width - S.w.get(esc(kn.textContent))) <= 0.5) return false;
    S.drift = (S.drift || 0) + 1;
    return true;
  }
  // Fehlende Breite einer gezeichneten Zeile: Überlauf einer Metazeile über ein halbes Pixel, in der einzeiligen Zeile
  // auch der Name unter seinem Mindestmaß
  function elRowMiss(S, lines, single) {
    var miss = 0;
    for (var l = 0; l < lines.length; l++) {
      var over = elLineOverflow(lines[l]);
      if (over > 0.5) miss = Math.max(miss, over);
      var nm = single && lines[l].querySelector(".ve-row-name");
      var want = nm ? Math.min(S.nameMin, nm.scrollWidth) : 0, box = nm ? nm.getBoundingClientRect().width : 0;
      if (nm && box < want - 1.5) miss = Math.max(miss, want - box);
    }
    return miss;
  }
  // Überstand des letzten Stücks über die Endkante der Metazeile (px mit Bruchteilen; RTL: links)
  function elLineOverflow(line) {
    var last = line.lastChild;
    if (!last) return 0;
    var r;
    if (last.nodeType === 1) r = last.getBoundingClientRect();
    else { var rg = document.createRange(); rg.selectNodeContents(last); r = rg.getBoundingClientRect(); }
    var lr = line.getBoundingClientRect();
    return getComputedStyle(line).direction === "rtl" ? lr.left - r.left : r.right - lr.right;
  }
  // Elementliste: Zeilenhöhen je Zeile; neu gerechnet bei neuer Listenbreite (auch Rollbalken), geladener Schrift und
  // gewechselter Dichte
  function elRowSizing(vl) {
    vl.sizeState = new ElRowSize(vl);
    vl.sizer = elRowSizer;
    vl.check = elRowCheck;
    var lastW = -1;
    function redo(reset) {
      if (reset) vl.sizeState.reset();
      if (vl.items.length) vl.relayout();
    }
    if (typeof ResizeObserver === "function") new ResizeObserver(function elListResized() {
      var w = vl.el.clientWidth;
      if (w === lastW && !vl.layoutPending) return;
      lastW = w;
      if (w >= 40) redo(false);
      else vl.sizeState.cancel();
    }).observe(vl.el);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function elFontsLoaded() { redo(true); });
    if (typeof MutationObserver === "function") new MutationObserver(function elDensityChanged() { redo(true); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["data-density"] });
  }

  // Zuordnungszahl einer Zeile. Ohne volle Zuordnungsmatrix (matrix_basis "core", E8) ist „0“ keine Aussage:
  // dann steht statt der Zahl eine verborgene, benannte Lücke.
  function targetCountHtml(D, i) {
    if (matrixBasisOf(D) === "core" && !D.nt[i]) return "";
    return esc(t("n_elements", { n: D.nt[i] }));
  }
  function rowGapHtml(D, i) {
    return targetCountHtml(D, i) ? "" : hiddenGapHtml("assignment_matrix_missing");
  }
  // Kopf- und Listenangaben des Schaubild-/Snippet-Index (export_explorer.slim_item_index).
  function matrixBasisOf(D) { return (D && D.raw && D.raw.matrix_basis) || ""; }
  function itemAliases(D) { return (D && D.raw && D.raw.aliases) || {}; }
  // Verborgene Lücke (E7): dieselbe Form wie lib_hidden_gap.hidden_gap_html der Seiten, ohne sichtbaren Satz.
  function hiddenGapHtml(kind) {
    return '<template class="gap-hidden" data-gap-kind="' + esc(kind) + '"></template>';
  }

  // Listenzeile einer Frage (fragen-1203): die Frage selbst in zwei Zeilen, darunter Art, Status und Bezug.
  // Der Listentitel ist im Index auf 79 Zeichen gekürzt (export_explorer.EXCERPT_LIST): dann mit Auslassungszeichen.
  // Lückenfall (Konzept F, F-6): Satz in der Seitensprache aus der Indexspalte cs (question-case.js), Bereiche als
  // LTR-Isolat; sonst der gekürzte Listentitel. Liefert HTML.
  function questionRowTitle(D, i) {
    connectQuestionSelection();
    var cs = D.cs && D.cs[i];
    if (cs && window.VEQuestionCase) return window.VEQuestionCase.rowHtml(cs, t, esc);
    var title = D.title[i] || D.ids[i];
    return esc(title.length >= 79 ? title.replace(/\s+$/, "") + " …" : title);
  }
  function questionRowBadges(D, i) {
    var st = D.dict.st[D.st[i]] || "", kind = D.dict.kind[D.kind[i]] || "";
    return '<span class="ve-row-badges"><span class="ve-mini ve-qk ve-qk-' + esc(kind) + '">' + esc(t("qk_" + kind)) +
      '</span><span class="ve-mini ve-qst ve-qst-' + esc(st) + '">' + esc(t("qs_" + st)) + "</span></span>";
  }
  function questionRowHtml(D, i) {
    var subs = (D.sub[i] || []).map(function (c) { return D.dict.sub[c]; });
    var meta = [];
    if (subs.length) meta.push('<span class="ve-row-name">' + esc(subjectLabel(subs[0])) + "</span>" +
      (subs.length > 1 ? " " + esc(t("q_more_n", { n: subs.length - 1 })) : ""));
    var mods = (D.modBits[i] || []).map(function (c) { return modLabel(D.dict.mod[c]); });
    if (mods.length) meta.push(esc(mods.join(", ")));
    if (D.oc[i] >= 0) meta.push(esc(t("qo_" + D.dict.oc[D.oc[i]])));
    if (D.rk && D.rk[i]) meta.push('<span class="ve-qa-rankn">' + esc(t("qa_rank_n", { n: num(D.rk[i]) })) + "</span>");
    if (D.ne[i]) meta.push('<span title="' + esc(t("q_events")) + '">💬 ' + num(D.ne[i]) + "</span>");
    if (D.at[i]) meta.push(esc(D.at[i]));
    return '<div class="ve-row-qtext" dir="auto">' + questionRowTitle(D, i) + '</div><div class="ve-row-meta">' +
      questionRowBadges(D, i) + meta.join('<span aria-hidden="true">·</span>') + "</div>";
  }

  // ------------------------------------------------------------------ Panel-Verdrahtung
  function wirePanel(tab, r) {
    var timer = 0;
    r.q.addEventListener("input", function () {
      state[tab].q = r.q.value;
      clearTimeout(timer);
      timer = setTimeout(function () { refreshInteractive(tab, false, "busy_filter"); commit(false); }, 120);
    });
    r.q.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); r.list.focus(); }
      if (e.key === "Enter") {
        e.preventDefault();
        var first = -1;
        for (var k = 0; k < r.vlist.items.length && first < 0; k++) if (r.vlist.items[k] >= 0) first = k;
        if (first >= 0) { r.vlist.setActive(first, true); openFromList(tab, first, true); }
      }
    });
    r.ftoggle.addEventListener("click", function () { setFacetsOpen(tab, !r.panel.classList.contains("facets-open")); });
    r.fclose.addEventListener("click", function () { setFacetsOpen(tab, false); r.ftoggle.focus(); });
    r.reset.addEventListener("click", function () {
      var keep = tab === "el" ? null : state[tab].id;
      var fresh = C.emptyState()[tab];
      if (keep) fresh.id = keep;
      fresh.o = state[tab].o;   // Gruppierung/Sortierung ist kein Filter
      state[tab] = fresh;
      r.q.value = "";
      refreshInteractive(tab, false, "busy_filter");
      commit(true);
    });
    r.back.addEventListener("click", function () { closeDetail(tab); });
    wireOrder(tab, r);
    r.mmreset.addEventListener("click", function () { r.reset.click(); });
    r.mmclose.addEventListener("click", function () {
      if (tab === "el") state.id = ""; else state[tab].id = "";
      commit(true);
      setMismatch(tab, false);
      ui[tab].vlist.openKey = null;
      ui[tab].vlist.render();
      syncViewer(tab);
    });
    r.collapse.addEventListener("click", function () { setCollapsed(tab, !r.panel.classList.contains("catalog-collapsed")); });
    r.fbody.addEventListener("click", function (e) {
      var b = e.target.closest("[data-fkey]");
      if (b) {
        toggleValue(tab, b.getAttribute("data-fkey"), b.getAttribute("data-fval"));
        return;
      }
      var more = e.target.closest("[data-more]");
      if (more) {
        r.fbody.classList.toggle("show-all-" + more.getAttribute("data-more"));
        refreshFacets(tab);
      }
    });
    r.fbody.addEventListener("change", function (e) {
      var s = e.target.closest("select[data-fsel]");
      if (!s) return;
      state[tab][s.getAttribute("data-fsel")] = s.value;
      refreshInteractive(tab, false, "busy_filter");
      commit(true);
    });
    r.fbody.addEventListener("input", function (e) {
      var f = e.target.closest("input[data-modfilter]");
      if (!f) return;
      r.modFilter = f.value;
      refreshFacets(tab, true);
    });
    r.chips.addEventListener("click", function (e) {
      var b = e.target.closest("[data-chip]");
      if (!b) return;
      var key = b.getAttribute("data-chip"), val = b.getAttribute("data-val");
      if (key === "*") {
        r.reset.click();
        return;
      }
      if (key === "q") {
        state[tab].q = "";
        r.q.value = "";
        refreshInteractive(tab, false, "busy_filter");
        commit(true);
        r.q.focus();
        return;
      }
      toggleValue(tab, key, val);
    });
    r.vbody.addEventListener("click", function (e) { onViewerClick(tab, e); });
  }

  function setFacetsOpen(tab, open) {
    var r = ui[tab];
    r.panel.classList.toggle("facets-open", open);
    r.ftoggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) {
      var first = r.facets.querySelector("input[data-role=q]") || r.fbody.querySelector("button, input, select");
      if (first && !wideMQ.matches) first.focus();
    }
  }

  // Neuer Eintrag im Viewer: von oben. Ohne eigenen Rollbereich (Katalog eingeklappt, schmal die Detailansicht) rollt
  // die Seite zurück bis zur Oberkante des Viewers, damit die Überschrift ganz zu sehen ist.
  function viewerToTop(r) {
    r.viewer.scrollTop = 0;
    var top = r.viewer.getBoundingClientRect().top;
    if (top < 0 && window.getComputedStyle(r.viewer).overflowY === "visible") window.scrollTo(0, window.scrollY + top - 8);
  }

  // Katalog (Facetten + Liste) jederzeit ein-/ausklappen; der Viewer nimmt dann die volle Breite ein
  function setCollapsed(tab, on) {
    var r = ui[tab];
    r.panel.classList.toggle("catalog-collapsed", on);
    r.collapse.setAttribute("aria-pressed", on ? "true" : "false");
    r.collapse.textContent = t(on ? "cat_show" : "cat_hide");
    if (on) setFacetsOpen(tab, false);
    else r.vlist.render();
    layout();
  }

  function toggleValue(tab, key, val) {
    var cur = state[tab][key];
    if (Array.isArray(cur)) {
      var k = cur.indexOf(val);
      if (k >= 0) cur.splice(k, 1); else cur.push(val);
    } else {
      state[tab][key] = cur === val ? "" : val;
    }
    refreshInteractive(tab, false, "busy_filter");
    commit(true);
  }

  // ------------------------------------------------------------------ Verlauf / URL
  function commit(push, extra) {
    var qs = C.mergeExtra(docMergeQuery(C.serializeState(state)), state.tab, xstate);
    var url = window.location.pathname + qs + window.location.hash;
    if (qs === window.location.search) return;
    var st = { ve: 1, detail: !!(extra && extra.detail), fromList: !!(extra && extra.fromList) };
    try {
      if (push) window.history.pushState(st, "", url);
      else window.history.replaceState(window.history.state || st, "", url);
    } catch (e) { /* file:// u. ä. */ }
  }

  function isRestorableStmt(u) {
    return u.get("tab") === "st" && state.stmt && /^ST-[0-9a-f]{16}$/.test(state.stmt.id) && !!(stSlot && stSlot.firstChild);
  }
  function onPopState() {
    var u = new URLSearchParams(window.location.search);
    state = C.parseState(window.location.search);
    if (u.get("tab") === "doc") state.tab = "doc";
    xstate = C.parseExtra(window.location.search);
    if (xstate.tab) state.tab = xstate.tab;
    readDocQuery();
    if (isRestorableStmt(u)) { enterStMode(); return; }
    ensurePanels();
    leaveStMode();
    applyState();
  }
  window.addEventListener("popstate", onPopState);

  function applyState() {
    ensurePanels();
    TABS.forEach(function (tab) {
      if (ui[tab].q.value !== state[tab].q) ui[tab].q.value = state[tab].q || "";
      renderOrderPanel(tab);
    });
    switchTab(state.tab, false);
    TABS.forEach(function (tab) { if (data[tab]) refresh(tab); });
    if (state.tab !== "doc" && !isExtraTab(state.tab)) syncViewer(state.tab);
  }

  function selectedKey(tab) { return tab === "el" ? state.id : state[tab].id; }

  function markActiveTab(tab) {
    app.querySelectorAll(".ve-tab").forEach(function (b) {
      var on = b.getAttribute("data-tab") === tab;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle("is-active", on);
    });
    revealActiveTab();
    TABS.forEach(function (x) { ui[x].panel.hidden = x !== tab; });
    if (ui.doc && ui.doc.panel) ui.doc.panel.hidden = tab !== "doc";
    XTABS.forEach(function (x) { if (xui[x]) xui[x].panel.hidden = x !== tab; });
  }
  function switchTab(tab, push) {
    ensurePanels();
    var leftSt = leaveStMode();
    if (tab !== "doc" && TABS.indexOf(tab) < 0 && !isExtraTab(tab)) tab = "el";
    var changed = state.tab !== tab;
    state.tab = tab;
    markActiveTab(tab);
    if (push && (changed || leftSt)) commit(true);
    if (isExtraTab(tab)) return showExtra(tab);
    if (tab === "doc") return Promise.all([ensureDoc(), ensureHierarchy()]).then(function () { renderDoc(); });
    var ready = withSelectedItem(tab, headUsable(tab) && !data[tab] ? loadHead(tab) : ensureLoaded(tab));
    return ready.then(function () {
      refresh(tab);
      syncViewer(tab);
      layout();
    });
  }

  // ------------------------------------------------------------------ Zusatzreiter (static/onto-explorer.js)
  function ensureExtraModule() {
    if (window.OntoExplorer) return Promise.resolve(window.OntoExplorer);
    if (xmodule) return xmodule;
    if (!document.getElementById("ve-onto-css")) {
      var link = document.createElement("link");
      link.id = "ve-onto-css";
      link.rel = "stylesheet";
      link.href = ROOT + "static/onto-explorer.css";
      document.head.appendChild(link);
    }
    xmodule = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = ROOT + "static/onto-explorer.js";
      s.async = true;
      s.onload = function () {
        if (window.OntoExplorer) resolve(window.OntoExplorer);
        else { xmodule = null; reject(new Error("static/onto-explorer.js")); }
      };
      s.onerror = function () { xmodule = null; reject(new Error("static/onto-explorer.js")); };
      document.head.appendChild(s);
    }).then(function (mod) {
      return loadScriptOnce("onto-ev-tip.js", "OntoEvTip").catch(function () { return null; }).then(function () { return mod; });
    });
    return xmodule;
  }
  // Kennung eines Belegs im Explorer: Snippet-Index vor Anforderungsindex; ohne Treffer null (keine Vermutung).
  function locateId(id) {
    return ensureLoaded("snip").then(function () {
      if (data.snip && data.snip.byId && data.snip.byId.has(id)) return "snip";
      var sp = C.splitPartId(id);
      if (sp && data.snip && data.snip.byId && data.snip.byId.has(sp.unitId)) return "snip";
      return ensureLoaded("el").then(function () {
        return data.el && data.el.byId && data.el.byId.has(id) ? "el" : null;
      });
    }).catch(function () { return null; });
  }
  // Dokumentknoten des Hierarchie-Index für (doc_id, Release); nur bei genau einem Treffer.
  function resolveDocNode(docId, release) {
    return ensureHierarchy().then(function (payload) {
      var docs = payload && Array.isArray(payload.documents) ? payload.documents : [];
      var hits = docs.filter(function (d) { return d && d.doc_id === docId && d.release === release && d.id; });
      return hits.length === 1 ? { hn: hits[0].id, hr: release } : null;
    }).catch(function () { return null; });
  }
  function extraHost(tab) {
    return {
      root: ROOT, t: t, esc: esc, lang: LANG,
      fetchJson: function (url) { return fetchJson(url); },
      ontoJson: ontoShardJson,
      decodePostings: veOntoPostings,
      // Provenienzzeile zur dichten ID aus dem Shard prov/NNNN (Zeile i hat die ID b + i), sonst null.
      provRow: function (id, pad, shard, meta) {
        return shard("prov", pad(id, 10)).then(function (sh) {
          return sh && sh.r ? veOntoProvRow(sh.r[Number(id) - sh.b], meta) : null;
        });
      },
      changesetPagesAbsent: function () { return csPagesAbsent(); },
      get: function () { return xstate[tab]; },
      // quiet: nur die Adresse nachführen (Cursor der Änderungsansicht), ohne den Reiter neu zu zeichnen.
      set: function (patch, push, quiet) {
        Object.keys(patch || {}).forEach(function (key) {
          if (C.XPARAMS[tab].indexOf(key) < 0) return;
          if (patch[key]) xstate[tab][key] = String(patch[key]); else delete xstate[tab][key];
        });
        commit(!!push);
        if (!quiet && state.tab === tab && xinst[tab]) xinst[tab].render();
      },
      loadScript: loadScriptOnce,
      sortReleases: function (list) { return C.sortReleases(list); },
      changesetPairLink: function (row) { return csPairLink(this, row); },
      changesetPairs: function (panel, ui) { return new CsPairs(this, panel, ui); },
      href: function (patch) {
        var x = {};
        x[tab] = Object.assign({}, xstate[tab], patch || {});
        return window.location.pathname + C.mergeExtra("", tab, x);
      },
      pageHref: function (query) { return window.location.pathname + query; },
      // Zähler am Reiter (Entitäten bzw. Änderungssätze), sobald die Daten ihn nennen
      count: function (n) {
        var el = app.querySelector('.ve-tab-count[data-count="' + tab + '"]');
        if (typeof n !== "number") return;
        xcounts[tab] = n;
        if (el) { el.textContent = n.toLocaleString(LANG); el.hidden = false; }
      },
      locateId: locateId, resolveDoc: resolveDocNode, doclist: ensureDoc, readingHref: veOntoReadingHref, evidence: veOntoEvidence
    };
  }
  function showExtra(tab) {
    var panel = xui[tab].panel;
    return ensureExtraModule().then(function (mod) {
      if (!xinst[tab]) xinst[tab] = mod[tab](panel, extraHost(tab));
      return xinst[tab].render();
    }, function () {
      panel.innerHTML = '<div class="ve-error" role="alert"><p>' + esc(t("onto_gap", { field: "static/onto-explorer.js" })) + "</p></div>";
    });
  }
  function openExtra(tab, params) {
    ensurePanels();
    leaveStMode();
    xstate[tab] = {};
    Object.keys(params || {}).forEach(function (key) { if (params[key] && C.XPARAMS[tab].indexOf(key) >= 0) xstate[tab][key] = String(params[key]); });
    state.tab = tab;
    commit(true);
    switchTab(tab, false);
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  document.addEventListener("keydown", function (e) {
    if (isExtraTab(state.tab) && xinst[state.tab] && xinst[state.tab].key) xinst[state.tab].key(e);
  });
  // Gegenrichtung der Provenienz: „Begriffe in der Ontologie“ zu einer Aussage (st:<ST-…>) oder einem Element bzw.
  // Snippet (el:<Kennung>) aus versions/explorer/ontology/ (Schlüssel backlinks/…). Nicht klappbar: lädt direkt beim
  // Einsetzen der Ansicht über mountOntoTerms.
  function ontoTermsHtml(keys) {
    return '<section class="ve-onto-terms" data-onto-keys="' + esc(keys.join("\n")) + '"><h3 class="ve-onto-terms-head">' +
      esc(t("onto_terms")) + '</h3><div class="ve-onto-terms-body" role="status">' + esc(t("onto_loading")) + "</div></section>";
  }
  var ontoMeta = null;
  function ontoShardJson(key) {
    return C.shardJson(ROOT, "versions/explorer/ontology/", key);
  }
  // Zeilen [EN, Begriff, Klasse] des Verzeichnisses dir zu laufenden Nummern (Shard über meta.files.dir.first).
  function ontoDirRows(meta, numbers) {
    var info = meta.files.dir;
    return Promise.all(numbers.map(function (n) {
      var key = ("0000000" + n).slice(-8), at = C.shardIndex(info.first, key);
      if (at < 0) return null;
      return ontoShardJson("dir/" + ("000" + at).slice(-4)).then(function (shard) {
        var row = shard ? shard[key] : null;
        return row ? [row[0], row[1], row[2]] : null;
      });
    })).then(function (rows) { return rows.filter(Boolean); });
  }
  function decodeOntoBacklink(meta, shard, key) {
    // Format 2: Schlüssel → [Anzahl, [laufende Nummern]]; Begriff und Klasse stehen im Verzeichnis dir.
    var link = shard ? shard[key] : null;
    return link ? ontoDirRows(meta, link[1]).then(function (rows) { return { n: link[0], e: rows }; }) : null;
  }

  function loadOntoTerms(box) {
    if (box.getAttribute("data-loaded")) return;
    box.setAttribute("data-loaded", "1");
    var body = box.querySelector(".ve-onto-terms-body");
    var keys = (box.getAttribute("data-onto-keys") || "").split("\n").filter(Boolean);
    if (!ontoMeta) ontoMeta = ontoShardJson("meta");
    ontoMeta.then(function (meta) {
      var info = meta && meta.schema === "onto-explorer@1" && meta.files ? meta.files.backlinks : null;
      if (!info) throw new Error("meta");
      return Promise.all(keys.map(function (key) {
        var at = C.shardIndex(info.first, key);
        if (at < 0) return null;
        return ontoShardJson("backlinks/" + ("000" + at).slice(-4)).then(function (shard) { return decodeOntoBacklink(meta, shard, key); });
      }));
    }).then(function (found) {
      var seen = {}, rows = [], total = 0;
      found.forEach(function (hit) {
        if (!hit || !Array.isArray(hit.e)) return;
        total += hit.n || 0;
        hit.e.forEach(function (row) { if (!seen[row[0]]) { seen[row[0]] = 1; rows.push(row); } });
      });
      if (!rows.length) { body.textContent = t("onto_terms_none"); box.setAttribute("data-loaded", "2"); return; }
      body.innerHTML = '<ul class="ve-onto-terms-list">' + rows.map(function (row) {
        return '<li><a href="' + esc(window.location.pathname + C.mergeExtra("", "onto", { onto: { en: row[0] } })) + '" data-onto-en="' + esc(row[0]) + '">' +
          esc(row[1] || row[0]) + '</a> <span class="ve-muted">' + esc(row[2] || "") + "</span></li>";
      }).join("") + "</ul>" + (total > rows.length ? '<p class="ve-muted">' + esc(t("onto_capped", { n: rows.length, total: total })) + "</p>" : "");
      box.setAttribute("data-loaded", "2");
    }).catch(function () {
      ontoMeta = null;
      box.removeAttribute("data-loaded");
      body.textContent = t("onto_gap", { field: "versions/explorer/ontology/index.json" });
      box.setAttribute("data-gap", "1");
    });
  }
  function mountOntoTerms(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(".ve-onto-terms[data-onto-keys]").forEach(function (box) { loadOntoTerms(box); });
  }
  function replaceLocationHash(hash) {
    try {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search + (hash || ""));
    } catch (e) { /* ignore */ }
  }
  function samePageUrl(a) {
    if (!a || !app.contains(a)) return null;
    if (a.target || a.hasAttribute("download")) return null;
    var raw = a.getAttribute("href");
    if (!raw) return null;
    try {
      var u = new URL(raw, window.location.href);
      return u.origin === window.location.origin && u.pathname === window.location.pathname ? u : null;
    } catch (err) { return null; }
  }
  function internalItemLink(a) {
    var u = samePageUrl(a);
    if (!u) return null;
    var p = u.searchParams, tab = p.get("tab");
    var key = tab === "fig" ? "fid" : (tab === "snip" ? "sid" : "");
    var id = key ? p.get(key) : "";
    if (!id || Array.from(p.keys()).length !== 2) return null;
    return { tab: tab, id: id, hash: u.hash || "" };
  }
  function openInternalItemLink(hit) {
    ensurePanels();
    leaveStMode();
    if (state.tab === hit.tab && state[hit.tab].id === hit.id) {
      if (hit.hash && window.location.hash !== hit.hash) {
        replaceLocationHash(hit.hash);
        scrollToPartAnchor(ui[hit.tab].vbody, decodeURIComponent(hit.hash.slice(1)));
      }
      return;
    }
    if (state.tab === hit.tab) {
      openItem(hit.tab, hit.id, true);
    } else {
      if (state[hit.tab].id !== hit.id) resetCompare(hit.tab);
      state[hit.tab].id = hit.id;
      state.tab = hit.tab;
      commit(true, { detail: true });
      switchTab(hit.tab, false);
    }
    if (window.location.hash !== hit.hash) replaceLocationHash(hit.hash);
  }
  function isPlainClick(e) {
    return !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.button;
  }
  function handleExtraLinkClick(e) {
    if (!isPlainClick(e)) return false;
    var a = e.target.closest ? e.target.closest("a[data-onto-en]") : null;
    if (a) {
      e.preventDefault();
      openExtra("onto", { en: a.getAttribute("data-onto-en") });
      return true;
    }
    var c = e.target.closest ? e.target.closest("a[data-goto-cs]") : null;
    if (c) {
      e.preventDefault();
      openExtra("cs", { cdoc: c.getAttribute("data-goto-cs") });
      return true;
    }
    return false;
  }
  // Auf app vor dem document-Router von fold.js: verhindert vollständiges Neuladen bei Ontologie-, Änderungssatz-,
  // Snippet- und Schaubild-Links innerhalb des Explorers (einschließlich Aussagen-Slot).
  function onAppClick(e) {
    if (handleExtraLinkClick(e) || !isPlainClick(e)) return;
    var link = e.target.closest ? e.target.closest("a[href]") : null;
    var hit = internalItemLink(link);
    if (hit) {
      e.preventDefault();
      openInternalItemLink(hit);
    }
  }
  app.addEventListener("click", onAppClick);
  document.addEventListener("click", handleExtraLinkClick);
  window.VEOntoTermsHtml = ontoTermsHtml;
  window.VEOntoTermsMount = mountOntoTerms;
  window.VEEvContext = {
    root: ROOT, t: t, esc: esc, C: C, ensureLoaded: ensureLoaded, view: view,
    kindLabel: kindLabel, stems: stems, ensureDoc: ensureDoc, ensureHierarchy: ensureHierarchy,
    ontoStem: veOntoStem
  };
  window.VERecordStems = function () { return ensureLoaded("el").then(function () { return stems("rec"); }); };
  // Dokumentliste für das Aussagenblatt ohne Aussagenfamilie (Titel der Fundstellen); leer, wenn sie fehlt.
  window.VEDocList = function () { return ensureDoc().then(function (payload) { return (payload && payload.documents) || []; }); };

  // Nach dem ersten Zeichnen: Facetten im nächsten Task (die ersten Zeilen erscheinen vorher), Nebenarbeit
  // (übrige Indizes) erst im Leerlauf
  function afterPaint(fn) {
    var done = false;
    function run() { if (!done) { done = true; fn(); } }
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(function () { setTimeout(run, 0); });
    setTimeout(run, 100);   // verborgener Tab: kein requestAnimationFrame
  }
  function whenIdle(fn) {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(function () { fn(); }, { timeout: 2000 });
    else setTimeout(fn, 200);
  }

  // ------------------------------------------------------------------ Laden
  var loading = {};
  // Abweichende Dateistämme aus dem geladenen Index (rec: versions/data, item: items/ und Belegseiten)
  function stems(kind) {
    var E = view("el");
    if (E && E.stems && E.stems[kind] && (data.el || kind !== "item")) return E.stems[kind];
    if (kind !== "item") return null;
    var m = {};
    ["fig", "snip"].forEach(function (x) { var D = view(x); if (D && D.names) Object.assign(m, D.names); });
    if (E && E.stems && E.stems.item) Object.assign(m, E.stems.item);
    return m;
  }
  // Abbruchsicher: überholte Ladevorgänge enden als AbortError (kein Fehlerhinweis), ein Netzfehler wird
  // einmal wiederholt (C.loadJson). Je Bereich gibt es höchstens einen laufenden Detail-Ladevorgang.
  function fetchJson(url, signal, cache) {
    return C.loadJson(function (u, o) {
      var init = {};
      if (o && o.signal) init.signal = o.signal;
      if (cache) init.cache = cache;
      return fetch(u, init);
    }, url, { signal: signal });
  }
  var ctrl = { el: null, fig: null, snip: null, q: null };
  function newSignal(tab) {
    if (ctrl[tab]) { try { ctrl[tab].abort(); } catch (e) { /* ignore */ } }
    ctrl[tab] = typeof AbortController === "function" ? new AbortController() : null;
    return ctrl[tab] ? ctrl[tab].signal : undefined;
  }
  // Beim Verlassen der Seite (Safari bricht laufende Abrufe mit „Load failed“ ab) keinen Fehler zeigen;
  // kommt die Seite aus dem Back-Forward-Cache zurück, unvollständige Details neu laden.
  var pageHidden = false;
  window.addEventListener("pagehide", function () { pageHidden = true; });
  window.addEventListener("pageshow", function (e) {
    pageHidden = false;
    if (!e.persisted) return;
    // Index beim Verlassen abgebrochen (Liste leer, Zähler ohne Fehler): Bereich neu laden
    if (!data[state.tab] || (state.tab !== "el" && state.tab !== "q" && !data.el)) { switchTab(state.tab, false); return; }
    TABS.forEach(function (tab) {
      var key = selectedKey(tab);
      if (!key || (tab !== "el" && !data[tab])) return;
      var done = tab === "el" ? shown.el === key + "|" + state.view : shown[tab] === key;
      if (!done) syncViewer(tab, false);
    });
  });
  function errorHtml(err) {
    var msg = C.isNetworkError(err) ? t("err_net") : t("load_error", { msg: (err && err.message) || "" });
    return '<div class="ve-error" role="alert"><p>' + esc(msg) + '</p><button type="button" class="ve-btn" data-act="retry">' +
      esc(t("retry")) + "</button></div>";
  }
  var figConfigured = false;
  function figObserve(container) {
    var F = window.FigureImages;
    if (!F || !container) return;
    if (!figConfigured) { F.configure({ text: function (k) { return t("fi_" + k); } }); figConfigured = true; }
    F.observe(container);
  }

  // Startabruf: Das Inline-Skript der Seite (versions.json, vor allen übrigen Skripten) holt den Index des
  // aktiven Reiters schon, während die Skripte laden (window.__veBoot = { url, p: Promise<Text> }). Er wird
  // genau einmal übernommen; scheitert er, lädt der Explorer selbst (mit Wiederholung und Rückfall).
  function takeBoot(url) {
    var boot = window.__veBoot || {}, abs;
    try { abs = new URL(url, window.location.href).href; } catch (e) { return null; }
    var hit = null;
    ["head", "full"].forEach(function (k) {
      var b = boot[k];
      if (b && !b.used && b.p && b.url === abs) { b.used = true; hit = b.p; }
    });
    return hit;
  }
  function mark(name) { try { performance.mark(name); } catch (e) { /* ignore */ } }
  function measure(name, from) { try { performance.measure(name, from); } catch (e) { /* ignore */ } }
  // Index laden und parsen; Zeiten als performance.measure("ve:…") (Messung: docs/design/versions-explorer-load.md)
  var listHeads = {};
  function listHead(name, reload) {
    if (reload) delete listHeads[name];
    if (!listHeads[name]) {
      var url = ROOT + "versions/explorer/" + name + ".head.json";
      var boot = reload ? null : takeBoot(url);
      listHeads[name] = (boot ? boot.then(function (body) { return parseTimed(name, body); })
        : fetchJson(url, undefined, reload ? "reload" : undefined)).catch(function (err) { delete listHeads[name]; throw err; });
    }
    return listHeads[name];
  }
  function readList(name, end, start, columns) {
    function read(key) { return C.shardJson(ROOT, "versions/explorer/listen/", key); }
    return listHead(name).then(function (head) {
      return read(head.head.meta).then(function (meta) {
        return C.prepareList(head, meta, function () { return listHead(name, true); }).then(function (aligned) {
          return C.listSlice(aligned.head, aligned.meta, read, end == null ? aligned.head.head.n : end, start, columns);
        });
      });
    });
  }
  // Textspalten tragen die großen Nutzlasten. Facetten und numerische Sortierungen
  // arbeiten auf den übrigen Spalten, die Zeilenansicht fordert sichtbare Titel blockweise an.
  function readView(name, tab) {
    return listHead(name).then(async function (head) {
      function read(key) { return C.shardJson(ROOT, "versions/explorer/listen/", key); }
      var meta = await read(head.head.meta);
      var aligned = await C.prepareList(head, meta, function () { return listHead(name, true); });
      return C.listView(aligned.head, aligned.meta, read, tab, function (id) { return C.loadQuestionDetail(ROOT, id); });
    });
  }

  function bodyOf(r) { return typeof r.text === "function" ? r.text() : r.json(); }
  function parseTimed(tab, body) {
    if (typeof body !== "string") return body;
    var p0 = "ve:" + tab + ":parse0";
    mark(p0);
    var raw = JSON.parse(body);
    measure("ve:" + tab + ":parse", p0);
    return raw;
  }
  function decodeTimed(tab, fn) {
    var d0 = "ve:" + tab + ":decode0";
    mark(d0);
    var out = fn();
    measure("ve:" + tab + ":decode", d0);
    return out;
  }

  // The head lists only the first rows and their facet counts. For figures and snippets, a direct
  // selection (fid, sid) opens its detail via route/units without loading the full index; elements
  // and questions still need the full index for a selection. Skip the head when a filter, query or
  // stored order is active.
  function headUsable(tab) {
    if (selectedKey(tab) && tab !== "fig" && tab !== "snip") return false;
    return !C.activeCount(state, tab) && !String(state[tab].q || "").trim() && !C.orderActive(state, tab);
  }
  var headLoading = {};
  function loadHead(tab) {
    if (headLoading[tab]) return headLoading[tab];
    var name = { el: "elements", fig: "figures", snip: "snippets", q: "questions" }[tab];
    headLoading[tab] = listHead(name).then(function (raw) {
      if (data[tab] || !headUsable(tab)) { delete headLoading[tab]; return; }
      if (!raw || !raw.head || !raw.cols) { delete headLoading[tab]; return ensureLoaded(tab); }
      var D = tab === "el" ? C.decodeElements(raw) : tab === "q" ? C.decodeQuestions(raw) : C.decodeItems(raw, null);
      D.head = raw.head;
      heads[tab] = D;
      updateTabCounts();
      if (tab === state.tab) showHead(tab);
    }).catch(function () {
      delete headLoading[tab];
      return ensureLoaded(tab);
    });
    return headLoading[tab];
  }
  var growing = {};
  function growList(tab, start, end) {
    if (growing[tab] || loading[tab] || !headUsable(tab)) return;
    var name = { el: "elements", fig: "figures", snip: "snippets", q: "questions" }[tab];
    var head = heads[tab].head;
    var first = start < head.rows ? 0 :
      head.rows + Math.floor((start - head.rows) / head.block_rows) * head.block_rows;
    var last = head.rows + Math.max(0, Math.ceil((end - head.rows) / head.block_rows)) * head.block_rows;
    growing[tab] = readList(name, last, first).then(function (raw) {
      delete growing[tab];
      if (data[tab] || !headUsable(tab)) return;
      var decoded = tab === "el" ? C.decodeElements(raw) :
        tab === "q" ? C.decodeQuestions(raw) : C.decodeItems(raw, null);
      decoded.head = head;
      decoded.offset = first;
      heads[tab] = decoded;
      showHead(tab);
    }).catch(function (err) {
      delete growing[tab];
      showNotice(tab, t("load_error", { msg: err.message }));
    });
  }
  function showHead(tab) {
    var D = heads[tab], r = ui[tab];
    if (!D || data[tab] || !headUsable(tab)) return;
    var list = new Array(D.head.n);
    for (var i = 0; i < D.n; i++) list[(D.offset || 0) + i] = i;
    data.res[tab] = { matches: list, counts: D.head.facets, head: true };
    r.ordered = null;
    r.vlist.depth = 0;
    r.vlist.openKey = selectedKey(tab) || null;
    r.vlist.setItems(list, function (k) { return D.ids[k]; }, D.head.n);
    r.count.textContent = t("results", { n: num(D.head.n), total: num(D.head.n) });
    refreshFacets(tab);
    refreshChips(tab);
    layout();
    measure("ve:" + tab + ":head", "ve:" + tab + ":start");
  }

  function setListCount(tab, text) {
    if (ui[tab] && ui[tab].count) ui[tab].count.textContent = text;
  }
  function ensureLoaded(tab) {
    if (data[tab]) {
      if (tab === "el" && state.tab !== "el" && data.el.listColumns)
        return data.el.listColumns.all(["name"]) || Promise.resolve();
      return Promise.resolve();
    }
    if (loading[tab]) return loading[tab];

    if (tab === "el") {
      loading.el = readView("elements", "el")
        .then(function (raw) { data.el = decodeTimed("el", function () { return C.decodeElements(raw); }); heads.el = null;
          data.el.listColumns = raw.listColumns;
          if (state.tab !== "el") return raw.listColumns.all(["name"]); })
        .then(function () { updateTabCounts(); })
        .catch(function (err) {
          loading.el = null;   // späterer Bereichswechsel versucht es erneut
          if (!pageHidden) setListCount("el", C.isNetworkError(err) ? t("err_net") : t("load_error", { msg: err.message }));
        });
      return loading.el;
    }
    if (tab === "q") {
      // Fragen & Diskussionen: eigener Index, unabhängig von elements.json
      loading.q = readView("questions", "q")
        .then(function (raw) {
          data.q = decodeTimed("q", function () { return C.decodeQuestions(raw); });
          data.q.listColumns = raw.listColumns;
          heads.q = null;
          updateTabCounts();
        }).catch(function () {
          data.q = null;
          setListCount("q", t("q_missing"));
          showNotice("q", t("q_missing"));
          loading.q = null;
        });
      return loading.q;
    }
    // Eigener Index zuerst, nie hinter elements.json; nur ein v1-Index wartet danach auf den Elementindex
    loading[tab] = readView(tab === "fig" ? "figures" : "snippets", tab)
      .then(function (raw) {
        var ready = C.itemsNeedElements(raw) ? ensureLoaded("el") : Promise.resolve();
        return ready.then(function () {
          data[tab] = decodeTimed(tab, function () { return C.decodeItems(raw, data.el); });
          data[tab].listColumns = raw.listColumns;
          heads[tab] = null;
          updateTabCounts();
        });
      }).catch(function () {
        data[tab] = null;
        setListCount(tab, t("items_missing"));
        showNotice(tab, t("items_missing"));
        loading[tab] = null;
      });
    return loading[tab];
  }

  function showNotice(tab, msg) {
    if (!ui[tab] || !ui[tab].notice) return;
    var n = ui[tab].notice;
    n.textContent = msg;
    n.hidden = false;
  }

  function paintTabCounts(vals) {
    app.querySelectorAll("[data-count]").forEach(function (s) {
      var v = vals[s.getAttribute("data-count")];
      s.textContent = v != null ? num(v) : "";
      s.hidden = v == null;
    });
  }
  function updateTabCounts() {
    if (stMode) return;
    // Zähler aus dem ersten geladenen Index (alle drei tragen "counts"), sonst je Reiter sein eigener Umfang
    var c = {};
    ["el", "snip", "fig", "q"].forEach(function (x) {
      var D = view(x);
      if (D && D.counts) Object.keys(D.counts).forEach(function (k) { if (c[k] == null) c[k] = D.counts[k]; });
    });
    function size(x, fallback) { return data[x] ? data[x].n : (heads[x] ? heads[x].head.n : fallback); }
    // Dokumente: Zahl der Dokumentliste (Kopf der Anforderungsliste trägt sie als doclist_n), sonst leer.
    var docN = docPayload && docPayload.status !== "gap" ? docSummaryTotal() : null;
    if (docN == null && heads.el && heads.el.head && typeof heads.el.head.doclist_n === "number") docN = heads.el.head.doclist_n;
    if (docN == null && data.el && data.el.head && typeof data.el.head.doclist_n === "number") docN = data.el.head.doclist_n;
    var vals = { doc: docN, el: size("el", c.elements), fig: size("fig", c.figures), snip: size("snip", c.snippets),
                 q: size("q", c.questions), onto: xcounts.onto, cs: xcounts.cs };
    paintTabCounts(vals);
  }

  function ensurePdfCatalog() {
    if (data.pdfCat !== undefined) return Promise.resolve(data.pdfCat);
    data.pdfCat = null;
    return fetchJson(ROOT + "versions/snippets/pdf_catalog.json")
      .then(function (c) { data.pdfCat = c; return c; })
      .catch(function () { data.pdfCat = null; return null; });
  }

  function fillPdfLinks(container) {
    ensurePdfCatalog().then(function (cat) {
      container.querySelectorAll("a[data-pdf-doc]").forEach(function (a) {
        var rels = (a.getAttribute("data-pdf-rel") || "").split(" ").filter(Boolean);
        var url = "";
        for (var k = rels.length - 1; k >= 0 && !url; k--) {
          url = C.catalogPdfUrl(cat, a.getAttribute("data-pdf-doc"), rels[k], a.getAttribute("data-pdf-page"));
        }
        if (url) { a.href = url; a.hidden = false; }
      });
    });
  }

  // ------------------------------------------------------------------ Filtern & Darstellen
  // Shown only after regroup/filter/sort has already run for this long, so fast
  // updates never flash. The list update itself stays synchronous; facets and
  // chips yield once the threshold is crossed so the indicator can paint.
  var LIST_BUSY_MS = 150;
  function setListBusy(tab, on, key) {
    var r = ui[tab];
    if (!r || !r.list) return;
    if (on) {
      if (r.busytext) r.busytext.textContent = key === "busy_filter" ? t("busy_filter") : t("busy_group");
      if (r.busy) r.busy.hidden = false;
      r.list.setAttribute("aria-busy", "true");
    } else {
      r.list.setAttribute("aria-busy", "false");
      if (r.busy) r.busy.hidden = true;
    }
  }
  function refreshInteractive(tab, keepFacetFocus, busyKey) {
    var r = ui[tab];
    if (!r) return;
    var job = (r._ijob = (r._ijob || 0) + 1);
    var now = function () { return (window.performance && performance.now) ? performance.now() : Date.now(); };
    var t0 = now();
    refresh(tab, keepFacetFocus, { skipTail: true });
    if (r._ijob !== job) return;
    function tail() {
      if (r._ijob !== job) return;
      refreshFacets(tab, keepFacetFocus);
      refreshChips(tab);
      if (!r._busyOn) return;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (r._ijob !== job) return;
          setListBusy(tab, false);
          r._busyOn = false;
        });
      });
    }
    if (now() - t0 >= LIST_BUSY_MS) {
      setListBusy(tab, true, busyKey);
      r._busyOn = true;
      setTimeout(tail, 0);
      return;
    }
    if (r._busyOn) { setListBusy(tab, false); r._busyOn = false; }
    tail();
  }

  function refresh(tab, keepFacetFocus, opts) {
    var D = data[tab];
    var r = ui[tab];
    if (!D) {
      // Kopf sichtbar, voller Index lädt noch: Auswahl/Suche greifen, sobald er da ist (switchTab)
      if (heads[tab]) {
        if (headUsable(tab)) showHead(tab);
        else {
          if (!loading[tab]) ensureLoaded(tab).then(function () { if (data[tab]) refresh(tab); });
          data.res[tab] = null;
          r.vlist.setItems([], function () { return ""; });
          r.space.innerHTML = '<div class="ve-empty">' + esc(t("loading")) + "</div>";
          r.count.textContent = t("loading");
          refreshChips(tab);
        }
      }
      return;
    }
    if (D.listColumns) {
      var column = D.listColumns.column, sel = state[tab];
      var query = String(sel.q || "").trim();
      var needsSearch = query && !D.byId.has(query);
      var required = needsSearch && tab === "q" ? [column, "x"] :
        needsSearch ? [column] : [];
      var order = sel.o || {};
      var fields = (order.g || []).concat((order.s || []).flat().map(function (c) { return c.f; }));
      var aliases = tab === "q" ? {qoc: "oc", qna: "na", qat: "at", qrk: "rk"} :
        tab === "snip" ? {first: "rel", last: "rel"} : {};
      fields.forEach(function (f) { required.push(aliases[f] || f); });
      var pending = D.listColumns.all(required);
      if (pending) {
        pending.then(function () { refresh(tab, keepFacetFocus); })
          .catch(function (err) { showNotice(tab, t("load_error", {msg: err.message})); });
        return;
      }
    }
    var first = !r.listShown;
    r.listShown = true;
    mark("ve:" + tab + ":list0");
    var sel = state[tab];
    var res = tab === "el" ? C.filterElements(D, sel) : tab === "q" ? C.filterQuestions(D, sel) : C.filterItems(D, tab, sel);
    var list = res.matches;
    // Die Liste enthält nur Treffer. Passt das geöffnete Element nicht (mehr) zu den Filtern,
    // bleibt der Viewer offen und sagt das (targetId wird nie als Listenzeile eingeschoben).
    var targetId = selectedKey(tab);
    var mismatch = false;
    if (targetId && D.byId.has(targetId)) mismatch = list.indexOf(D.byId.get(targetId)) < 0;
    setMismatch(tab, mismatch);
    data.res[tab] = res;
    var openChanged = r.vlist.openKey !== (targetId || null);
    r.vlist.openKey = targetId || null;
    if (C.orderActive(state, tab)) {
      mark("ve:" + tab + ":order0");
      r.ordered = C.orderRows(D, tab, list, sel.o);
      r.vlist.depth = r.ordered.groups.length ? sel.o.g.length : 0;
      r.vlist.setItems(C.flattenOrder(r.ordered, r.collapsed), entryKey(D, r));
      measure("ve:" + tab + ":order", "ve:" + tab + ":order0");
    } else {
      r.ordered = null;
      r.vlist.depth = 0;
      r.vlist.setItems(list, function (i) { return D.ids[i]; });
    }
    if (targetId && openChanged && !mismatch && r.vlist.active >= 0) r.vlist.showActive();
    var total = D.n;
    r.count.textContent = t("results", { n: num(res.matches.length), total: num(total) });
    var ac = C.activeCount(state, tab);
    r.fbadge.textContent = ac ? String(ac) : "";
    r.reset.disabled = !ac && !sel.q;
    if (!list.length) {
      r.space.innerHTML = '<div class="ve-empty">' + esc(t("no_results")) + "</div>";
    }
    measure("ve:" + tab + ":list", "ve:" + tab + ":list0");
    if (tab === state.tab) layout();
    if (opts && opts.skipTail) return;
    if (first) {
      // Erstes Zeichnen: Zeilen zuerst; Facetten und Chips im nächsten Task, damit die Liste sofort erscheint
      afterPaint(function () {
        if (data.res[tab] !== res) return;   // inzwischen neu gefiltert (dann schon vollständig gezeichnet)
        mark("ve:" + tab + ":facets0");
        refreshFacets(tab, keepFacetFocus);
        refreshChips(tab);
        measure("ve:" + tab + ":facets", "ve:" + tab + ":facets0");
      });
      return;
    }
    refreshFacets(tab, keepFacetFocus);
    refreshChips(tab);
  }

  function setMismatch(tab, on) {
    var r = ui[tab];
    r.panel.classList.toggle("is-mismatch", on);
    r.mismatch.hidden = !on;
  }

  function chipButton(key, k, label, count, on) {
    return '<button type="button" class="ve-fchip' + (on ? " is-on" : "") + '" data-fkey="' + key + '" data-fval="' + esc(k) +
      '" aria-pressed="' + (on ? "true" : "false") + '"' + (!count && !on ? " disabled" : "") + ">" +
      '<span class="ve-fchip-l">' + esc(label) + '</span><span class="ve-fchip-n">' + num(count || 0) + "</span></button>";
  }

  function facetChips(tab, key, values, counts, opts) {
    opts = opts || {};
    var sel = state[tab][key];
    var selArr = Array.isArray(sel) ? sel : (sel ? [sel] : []);
    var order = values.map(function (v, k) { return k; });
    if (opts.sortByCount) order.sort(function (a, b) { return (counts[b] || 0) - (counts[a] || 0) || String(values[a]).localeCompare(String(values[b])); });
    var html = "", shown = 0, hidden = 0;
    var filt = (opts.filter || "").toLowerCase();
    order.forEach(function (k) {
      var v = values[k];
      if (key === "plat" && C.isPlatformGap(v)) {
        var gapText = opts.label ? opts.label(v) : valueLabel(tab, key, v);
        if (filt && String(gapText).toLowerCase().indexOf(filt) < 0) return;
        shown++;
        html += '<span class="ve-fgap" data-fgap="' + esc(key) + '">' + esc(gapText) + "</span>";
        return;
      }
      var on = selArr.indexOf(v) >= 0;
      var c = counts[k] || 0;
      if (filt && String(v).toLowerCase().indexOf(filt) < 0 && !on) return;
      if (!c && !on && opts.hideEmpty) return;
      if (opts.limit && shown >= opts.limit && !on) { hidden++; return; }
      shown++;
      html += chipButton(key, v, opts.label ? opts.label(v) : valueLabel(tab, key, v), c, on);
    });
    if (opts.limit && (hidden || opts.expanded)) {
      html += '<button type="button" class="ve-more" data-more="' + key + '">' +
        esc(opts.expanded ? t("show_less") : t("show_all", { n: num(shown + hidden) })) + "</button>";
    }
    return html;
  }

  function group(title, inner, extraCls) {
    return '<div class="ve-fgroup' + (extraCls ? " " + extraCls : "") + '"><div class="ve-fhead">' + esc(title) +
      '</div><div class="ve-fvals">' + inner + "</div></div>";
  }

  function releaseSelect(tab, key, label, counts) {
    var D = view("el");
    var cur = state[tab][key];
    var html = '<label class="ve-fsel"><span>' + esc(label) + '</span><select data-fsel="' + key + '"><option value="">' +
      esc(t("any")) + "</option>";
    function option(rel, k) {
      var c = counts[k] || 0;
      if (!c && cur !== rel) return "";
      var text = C.releaseListLabel(rel);
      return '<option value="' + esc(rel) + '"' + (cur === rel ? " selected" : "") + ">" + esc(text) + " (" + num(c) + ")</option>";
    }
    D.dict.rel.forEach(function (rel, k) {
      if (C.branchInfo(rel)) return;
      html += option(rel, k);
    });
    C.partitionReleaseLines(D.dict.rel).branches.forEach(function (g) {
      var lab = g.fork ? t("rel_branch_tip", { line: g.line, fork: g.fork }) : t("rel_branch_nofork", { line: g.line });
      var inner = "";
      g.releases.forEach(function (rel) { inner += option(rel, D.dict.rel.indexOf(rel)); });
      if (inner) html += '<optgroup label="' + esc(lab) + '">' + inner + "</optgroup>";
    });
    return html + "</select></label>";
  }

  function docSelect(tab, D, counts) {
    var cur = state[tab].doc;
    var html = '<label class="ve-fsel"><span>' + esc(t("f_docsel")) + '</span><select data-fsel="doc"><option value="">' +
      esc(t("all_docs")) + "</option>";
    D.docOrder.forEach(function (k) {
      var d = D.dict.doc[k], c = counts[k] || 0;
      if (!c && cur !== d) return;
      html += '<option value="' + esc(d) + '"' + (cur === d ? " selected" : "") + ">" + esc(d || "–") + " (" + num(c) + ")</option>";
    });
    return html + "</select></label>";
  }

  // Module nach Universum gruppiert (Classic, Adaptive, Foundation, übergreifend). Ohne Ausklappen:
  // je Gruppe die häufigsten Module mit Treffern; ausgeklappt oder beim Filtern nach Namen auch
  // Module ohne Treffer (deaktiviert, Zähler 0), damit sichtbar bleibt, was Suche und Filter ausschließen.
  var MOD_PER_GROUP = 6;
  function modGroup(tab, values, counts) {
    var r = ui[tab];
    var expanded = r.fbody.classList.contains("show-all-mod");
    var filt = (r.modFilter || "").toLowerCase();
    var sel = state[tab].mod || [];
    var D = view(tab);
    var uni = (D && D.dict.modUni && D.dict.modUni.length ? D.dict.modUni : (data.el && data.el.dict.modUni)) || [];
    var showZero = expanded || !!filt;
    var html = "", hidden = 0, any = false;
    C.UNIVERSES.forEach(function (u) {
      var ks = [];
      values.forEach(function (v, k) {
        if ((uni[k] || "other") !== u) return;
        if (filt && (String(v) + " " + modLabel(v)).toLowerCase().indexOf(filt) < 0 && sel.indexOf(v) < 0) return;
        ks.push(k);
      });
      if (!ks.length) return;
      ks.sort(function (x, y) { return (counts[y] || 0) - (counts[x] || 0) || String(values[x]).localeCompare(String(values[y])); });
      var live = ks.filter(function (k) { return (counts[k] || 0) > 0 || sel.indexOf(values[k]) >= 0; });
      var list = showZero ? ks : live.slice(0, MOD_PER_GROUP);
      hidden += ks.length - list.length;
      var sum = 0;
      ks.forEach(function (k) { sum += counts[k] || 0; });
      any = any || list.length > 0;
      html += '<div class="ve-unigroup"><div class="ve-unihead">' + esc(t("uni_" + u)) + ' <span class="ve-fchip-n">' + num(sum) +
        "</span></div><div class=\"ve-fvals\">" + list.map(function (k) {
          return chipButton("mod", values[k], modLabel(values[k]), counts[k] || 0, sel.indexOf(values[k]) >= 0);
        }).join("") + (!list.length ? '<span class="ve-muted ve-fnone">' + esc(t("mod_none")) + "</span>" : "") + "</div></div>";
    });
    if (!filt && (hidden || expanded)) {
      html += '<button type="button" class="ve-more" data-more="mod">' +
        esc(expanded ? t("show_less") : t("show_all", { n: num(values.length) })) + "</button>";
    }
    if (!any && filt) html += '<p class="ve-muted ve-fnone">' + esc(t("mod_nomatch")) + "</p>";
    var inner = '<input type="search" class="ve-modfilter" data-modfilter="1" placeholder="' + esc(t("mod_ph")) +
      '" aria-label="' + esc(t("mod_ph")) + '" value="' + esc(r.modFilter || "") + '">' +
      '<div class="ve-fvals-scroll ve-unigroups">' + html + "</div>";
    return group(t("f_mod"), inner, "ve-fgroup-mod");
  }

  function refreshFacets(tab, keepFocus) {
    var D = view(tab), res = data.res[tab], r = ui[tab];
    if (!D || !res) return;
    var active = document.activeElement;
    var focusSel = keepFocus && active && active.matches && active.matches("input[data-modfilter]");
    var c = res.counts;
    var q = (state[tab].q || "").trim();
    var html = q ? '<p class="ve-fhint">' + esc(t("counts_hint_q", { q: q })) + "</p>" : "";
    if (tab === "el") {
      if (D.full) {
        html += group(t("f_kind"), facetChips(tab, "kind", D.dict.kind, c.kind, { hideEmpty: true }));
      }
      html += group(t("f_plat"), facetChips(tab, "plat", D.dict.plat, c.plat));
      html += group(t("f_status"), facetChips(tab, "st", D.full ? ["new", "changed", "removed", "unchanged"] : ["removed"],
        D.full ? c.st : { 0: c.st[2] }, {}));
      if (D.full) {
        html += group(t("f_has"), facetChips(tab, "has", C.HAS, c.has));
        html += group(t("f_doc"), facetChips(tab, "doc", D.dict.doc, c.doc, { hideEmpty: true }));
        html += modGroup(tab, D.dict.mod, c.mod);
        if (D.dict.cl.length) html += group(t("f_cl"), facetChips(tab, "cl", D.dict.cl, c.cl, { hideEmpty: true }));
      }
      html += group(t("f_rel"), releaseSelect(tab, "first", t("rel_first"), c.first) +
        releaseSelect(tab, "last", t("rel_last"), c.last) +
        (D.full ? releaseSelect(tab, "chg", t("rel_chg"), c.chg) : ""), "ve-fgroup-rel");
    } else if (tab === "q") {
      html += group(t("f_qstatus"), facetChips(tab, "st", D.dict.st, c.st, { hideEmpty: true }));
      html += group(t("f_qkind"), facetChips(tab, "kind", D.dict.kind, c.kind, { hideEmpty: true }));
      html += group(t("f_plat"), facetChips(tab, "plat", D.dict.plat, c.plat, { hideEmpty: true }));
      // Gegenstand (qsub): nur gewählte, z. B. aus dem Link „Offene Fragen (n)“ einer Element- oder Modulseite
      var subSel = state.q.sub || [];
      if (subSel.length) {
        html += group(t("f_qsub"), subSel.map(function (v) {
          var k = D.dict.sub.indexOf(v);
          return chipButton("sub", v, subjectLabel(v), k >= 0 ? (c.sub || {})[k] || 0 : 0, true);
        }).join(""));
      }
      if (D.dict.mod.length) html += modGroup(tab, D.dict.mod, c.mod);
    } else {
      html += group(t("f_plat"), facetChips(tab, "plat", D.dict.plat, c.plat, { hideEmpty: true }));
      html += group(t("f_role"), facetChips(tab, "role", D.dict.role, c.role));
      if (tab === "fig") html += group(t("f_series"), facetChips(tab, "multi", ["1"], c.multi));
      html += group(t("f_doc"), docSelect(tab, D, c.doc), "ve-fgroup-rel");
      if (D.dict.mod.length) html += modGroup(tab, D.dict.mod, c.mod);
    }
    // Statusänderung der Zähler, ohne den Fokus im Modulfilter zu verlieren
    r.fbody.innerHTML = html;
    if (focusSel) {
      var inp = r.fbody.querySelector("input[data-modfilter]");
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
  }

  // Keine Filterchips: Suchtext (eigener Chip), geöffneter Eintrag und Zeilenauswahl der Fragen (F-11, eigene Leiste).
  var CHIP_SKIP = { q: 1, id: 1, sel: 1 };
  function refreshChips(tab) {
    var r = ui[tab], sel = state[tab], html = "";
    // Der Suchtext ist ein Filter wie die Facetten: als entfernbarer Chip vorn
    if (sel.q && sel.q.trim()) {
      html += '<button type="button" class="ve-chip-on ve-chip-q" data-chip="q" data-val="" title="' + esc(t("remove_filter")) +
        '"><span class="ve-chip-k">' + esc(t("chip_q")) + ":</span> „" + esc(sel.q.trim()) + '“ <span aria-hidden="true">✕</span></button>';
    }
    C.PARAMS[tab].forEach(function (p) {
      var key = p[0];
      if (CHIP_SKIP[key]) return;
      var v = sel[key];
      (Array.isArray(v) ? v : (v ? [v] : [])).forEach(function (val) {
        html += '<button type="button" class="ve-chip-on" data-chip="' + key + '" data-val="' + esc(val) + '" title="' +
          esc(t("remove_filter")) + '"><span class="ve-chip-k">' + esc(facetTitle(key, tab)) + ":</span> " +
          esc(valueLabel(tab, key, val)) + ' <span aria-hidden="true">✕</span></button>';
      });
    });
    if (html) html += '<button type="button" class="ve-chip-clear" data-chip="*">' + esc(t("reset")) + "</button>";
    r.chips.innerHTML = html;
    r.chips.hidden = !html;
  }

  // ------------------------------------------------------------------ Öffnen / Detail
  // Konzept F, F-11/F-12: Zeilenauswahl im Reiter Fragen (question-select.js) und Sammelansicht (question-batch.js).
  function connectQuestionSelection() {
    if (connectQuestionSelection.done || !questionSelectionLoaded()) return;
    connectQuestionSelection.done = true;
    window.VEQuestionSelect.connect({ list: ui.q.list, keyAt: questionKeyAt, filtered: questionFilteredKeys,
      groupKeys: questionGroupKeys, selected: questionSelected(), t: t, onChange: questionSelectionChanged });
  }
  function questionSelectionLoaded() {
    return !!(ui.q && window.VEQuestionSelect && window.SelectionModel);
  }
  function questionSelected() {
    return state.q.sel || [];
  }
  function questionBatchKept(tab) {
    if (tab !== "q" || questionSelected().length < 2) return false;
    if (!ui.q.vbody.querySelector(".ve-qb")) renderQuestionBatch(questionSelected());
    return true;
  }
  function questionKeyAt(k) {
    var i = ui.q.vlist.items[k];
    return i == null || i < 0 ? null : view("q").ids[i];
  }
  function questionFilteredKeys() {
    var r = ui.q, D = view("q"), order = r.ordered ? r.ordered.order : r.vlist.items, out = [];
    for (var j = 0; j < order.length; j++) if (order[j] >= 0) out.push(D.ids[order[j]]);
    return out;
  }
  function questionGroupKeys(k) {
    var r = ui.q, g = groupOf("q", r.vlist.items[k]), D = view("q"), out = [];
    if (!g || !r.ordered) return out;
    for (var j = g.start; j < g.end; j++) out.push(D.ids[r.ordered.order[j]]);
    return out;
  }
  function questionSelectionChanged(keys) {
    state.q.sel = keys;
    commit(false);
    if (keys.length >= 2) renderQuestionBatch(keys);
    else if (renderQuestionBatch.shown) closeQuestionBatch();
  }
  function closeQuestionBatch() {
    renderQuestionBatch.shown = false;
    if (state.q.id) loadQuestion(state.q.id, false);
    else ui.q.vbody.textContent = t("pick_q");
  }
  function openQuestionFromBatch(id) {
    openItem("q", id, true, { fromList: false });
  }
  function renderQuestionBatch(keys) {
    if (!window.VEQuestionBatch) return;
    renderQuestionBatch.shown = true;
    QE = window.VEQuestionEntry || null;
    ++token.q;
    shown.q = null;
    window.VEQuestionBatch.render(ui.q.vbody, keys.slice(), { t: t, lang: LANG, loadDetail: questionDetailOnly,
      open: openQuestionFromBatch, compareDeps: questionCompareDeps(), mountChat: window.VEQuestionEntry.mountChat,
      entryInput: questionEntryInput, role: questionRole(), submit: handOffContribution,
      subject: contributionSubject });
  }
  // Rolle vom Dienst für die Sammelentscheidung (Konzept F, F-18): die zuletzt gemeldete, sonst einmal abgefragt.
  function questionRole() {
    if (mountQuestionDecision.role) return Promise.resolve(mountQuestionDecision.role);
    return qaService().then(questionRoleOf).catch(questionNoRole);
  }
  function questionRoleOf(svc) {
    return svc ? qaFetch(svc, "GET", "/question-answers/role").then(questionRoleFrom) : "";
  }
  function questionRoleFrom(res) {
    var json = res && res.status === 200 ? res.json : null;
    var role = json ? String(json.role || "") : "";
    if (role) mountQuestionDecision.role = role;
    return role;
  }
  function questionNoRole() {
    return "";
  }
  function questionDetailOnly(id) {
    return C.loadQuestionDetail(ROOT, id, null);
  }
  function questionCompareDeps() {
    return { t: t, root: ROOT, stems: stems("rec"), C: C, TD: window.TextDiff, mountElement: K.mountElement,
      changesets: !csPagesAbsent() };
  }
  function openFromList(tab, k, push) {
    var D = view(tab);
    var r = ui[tab];
    var i = r.vlist.items[k];
    if (i == null) return;
    if (i < 0) { toggleGroup(tab, k); return; }
    openItem(tab, D.ids[i], push, { fromList: true });
  }

  function openItem(tab, id, push, opts) {
    if (tab === "el") {
      if (state.id !== id) { state.from = ""; state.to = ""; }
      state.id = id;
      if (opts && opts.view) state.view = opts.view;
    } else {
      if (state[tab].id !== id) resetCompare(tab);
      state[tab].id = id;
    }
    commit(push, { detail: true, fromList: !!(opts && opts.fromList) });
    var r = ui[tab];
    if (opts && opts.fromList) setMismatch(tab, false);
    r.vlist.openKey = id;
    r.vlist.render();
    syncViewer(tab, true);
  }

  function closeDetail(tab) {
    // Aus der Liste geöffnet: ein Schritt zurück stellt die Liste samt Filtern wieder her
    if (window.history.state && window.history.state.fromList) {
      window.history.back();
      return;
    }
    if (tab === "el") state.id = ""; else state[tab].id = "";
    commit(true);
    setMismatch(tab, false);
    ui[tab].vlist.openKey = null;
    ui[tab].vlist.render();
    syncViewer(tab);
  }

  var listScroll = { el: 0, fig: 0, snip: 0, q: 0 };
  function setDetailMode(tab, on) {
    var r = ui[tab];
    var was = r.panel.classList.contains("is-detail");
    if (on && !was) listScroll[tab] = r.list.scrollTop;
    r.panel.classList.toggle("is-detail", on);
    if (on && !was) {
      var top = r.md.getBoundingClientRect().top;
      if (top < 0) window.scrollTo(0, window.scrollY + top - 8);
    }
    r.panel.classList.toggle("has-selection", !!selectedKey(tab));
    if (!on && was) {
      r.list.scrollTop = listScroll[tab];
      r.vlist.render();
    }
  }

  var shown = { el: null, fig: null, snip: null, q: null };
  var token = { el: 0, fig: 0, snip: 0, q: 0 };
  var pendingItem = { fig: null, snip: null };   // Kennung, deren Detail gerade lädt
  // Schaubild und Snippet lesen ihr Detail über Route und Einheiten und warten nicht auf die Liste des Reiters
  // (N1: Kopf und Listenpakete der Snippets sind über 70 MB). Läuft das Laden derselben Kennung schon, bleibt es.
  function itemWaits(tab, key) {
    return (tab in pendingItem && pendingItem[tab] === key) || (!view(tab) && tab === "q");
  }
  function resetShown(tab) {
    shown[tab] = null;
    if (tab in pendingItem) pendingItem[tab] = null;
  }
  // true, wenn ein neueres Laden diesen Lauf überholt hat; sonst ist das Laden dieses Reiters beendet.
  function overtaken(tab, my) {
    if (my !== token[tab]) return true;
    pendingItem[tab] = null;
    return false;
  }
  // Gewähltes Schaubild oder Snippet sofort laden, neben der Liste (N1: die Snippetliste lädt über 70 MB)
  function withSelectedItem(tab, ready) {
    if ((tab === "fig" || tab === "snip") && selectedKey(tab)) syncViewer(tab);
    return ready;
  }

  // Platzhalter ohne geöffneten Eintrag; im Reiter Fragen steht bei einer Auswahl die Sammelansicht (F-12, auch aus qsel).
  function showPlaceholder(tab) {
    if (questionBatchKept(tab)) return;
    ui[tab].vbody.innerHTML = '<div class="ve-placeholder">' + esc(t("pick_" + tab)) + "</div>";
  }
  function syncViewer(tab, userAction) {
    var key = selectedKey(tab);
    var r = ui[tab];
    setDetailMode(tab, !!key && narrowMQ.matches);
    if (!key) {
      // Keine Auswahl mehr (z. B. Zurück zur Liste): laufendes Laden abbrechen und verwerfen
      token[tab]++;
      if (ctrl[tab]) { try { ctrl[tab].abort(); } catch (e) { /* ignore */ } ctrl[tab] = null; }
      resetShown(tab);
      showPlaceholder(tab);
      return;
    }
    if (tab === "el" && shown.el === key + "|" + state.view) return;
    if (tab !== "el" && shown[tab] === key) return;
    if (itemWaits(tab, key)) return;
    if (tab === "el") loadElement(key, userAction);
    else if (tab === "q") loadQuestion(key, userAction);
    else loadItem(tab, key, userAction);
    if (userAction && narrowMQ.matches) {
      r.back.focus({ preventScroll: true });
    }
  }

  // ------------------------------------------------------------------ Element-Viewer
  var EL = { rec: null, from: null, to: null, rev: null, figShown: PAGE.fig, snipShown: PAGE.snip };
  // Darstellungsart des Vergleichs (Nebeneinander, Unified, Volltext): eine Einstellung für alle drei Bereiche
  var cmpMode = "side";
  var contentMode = C.defaultContentMode();

  function loadElement(id, userAction) {
    var r = ui.el;
    var my = ++token.el;
    var signal = newSignal("el");
    shown.el = null;   // bis zum Erfolg zeigt der Viewer nicht mehr das vorige Element
    if (!EL.rec || EL.rec.id !== id) {
      r.vbody.innerHTML = '<div class="ve-placeholder">' + esc(t("loading_detail", { id: id })) + "</div>";
    }
    var D = view("el"), di = D ? (D.byId.get(id) != null ? D.byId.get(id) : C.resolveId(D, id)) : -1;
    var isRef = !!(D && di >= 0 && D.ref && D.ref[di] === 1);
    var p;
    if (EL.rec && EL.rec.id === id) {
      p = Promise.resolve(EL.rec);
    } else if (isRef) {
      p = C.loadCitation(ROOT, id, signal);
    } else {
      p = C.loadRecordShard(ROOT, id, stems("rec"), signal);
    }
    p.then(async function (rec) {
      if (my !== token.el) return;
      if (!rec || (!rec.ok && !rec.versions)) throw new Error(t("not_found", { id: id }));
      rec.id = id;
      if (EL.rec !== rec) {
        // Präsenz-Einträge (im PDF vorhanden, Wortlaut nicht erfasst) gehören in die Zeitachse,
        // aber nicht in den Vergleich: rec.versions enthält nur erfassten Wortlaut.
        if (rec.citation_only && state.view === "ver") state.view = "cit";
        K.prepareRecord(rec);
        var latest = rec.versions[rec.versions.length - 1];
        if (latest) {
          Object.assign(latest, await C.resolveExplorerVersion(ROOT, latest));
          delete latest.w;
        }
        if (my !== token.el) return;
        EL.rec = rec;
        EL.figShown = PAGE.fig; EL.snipShown = PAGE.snip;
        initCompare(rec);
      }
      shown.el = id + "|" + state.view;
      renderElement();
      viewerToTop(r);
      if (userAction && !narrowMQ.matches) r.list.focus({ preventScroll: true });
    }).catch(function (err) {
      if (my !== token.el || C.isAbortError(err) || pageHidden) return;
      shown.el = null;
      r.vbody.innerHTML = errorHtml(err);
    });
  }

  function initCompare(rec) {
    K.prepareRecord(rec);
    var pair = K.initialPair(rec, state.from, state.to);
    EL.from = pair[0]; EL.to = pair[1];
  }

  function statusPill(rec) {
    var lc = rec.lifecycle || {};
    var versions = rec.versions || [];
    var latest = versions[versions.length - 1] || {};
    return lc.is_dropped
      ? '<span class="ve-pill-dropped">' + esc(t("pill_dropped", { rel: C.releaseShown(lc.first_dropped_release || ""), last: C.releaseShown(lc.last_active_release || "") })) + "</span>"
      : '<span class="ve-pill-ok">' + esc(t("pill_active", { rel: C.releaseShown(lc.last_active_release || latest.release || "") })) + "</span>";
  }

  // Namen mit Spezifikations-Platzhaltern (<fwssi-sn>, {<symbol-fw-state>}, <LPDU_CalloutName>)
  function nameHtml(name, cls) {
    if (!name) return "";
    var ph = /<[^<>]+>/.test(name);
    return '<span class="' + cls + '">' + esc(name) + "</span>" +
      (ph ? '<span class="ve-ph" title="' + esc(t("placeholder_hint")) + '">' + esc(t("placeholder")) + "</span>" : "");
  }

  function renderElement() {
    var rec = EL.rec, r = ui.el;
    var el = rec.element || {};
    var ev = rec.evidence || { figures: [], snippets: [] };
    var isRef = !!rec.citation_only;
    var meta = [];
    meta.push([t("lbl_plat"), C.elementPlatformLabel(rec, t)]);
    if (rec.redirect_to) meta.push([t("lbl_redirect"), String(rec.redirect_to)]);
    if (el.universe === "FO") meta.push([t("lbl_universe"), t("uni_FO")]);
    else if (el.universe === "TC") meta.push([t("lbl_universe"), t("uni_" + el.universe)]);
    else if (el.universe === C.GAP_PLATFORM) meta.push([t("lbl_universe"), platLabel(C.GAP_PLATFORM)]);
    if (el.module) meta.push([t("lbl_module"), el.module]);
    if (el.cluster) meta.push([t("lbl_cluster"), el.cluster]);
    if (!isRef) {
      if (el.first) meta.push([t("lbl_releases"), C.releaseShown(el.first) + (el.last && el.last !== el.first ? " – " + C.releaseShown(el.last) : "")]);
      meta.push([t("lbl_versions"), String(el.distinct || (rec.epochs || []).length)]);
      if (el.changed && el.changed.length) meta.push([t("lbl_changed_in"), el.changed.map(C.releaseShown).join(", ")]);
      if (el.ai) meta.push([t("lbl_ai"), t("ai_yes")]);
    }
    var links = "";
    if (!isRef) {
      if (el.page) links += '<a class="ve-linkbtn ve-linkbtn-primary" href="' + esc(el.page + "#" + rec.id) + '">' + esc(t("open_page")) + "</a>";
      links += '<a class="ve-linkbtn" href="spec/record.html?id=' + encodeURIComponent(rec.id) + '">' + esc(t("open_record")) + "</a>";
    }
    links += '<button type="button" class="ve-linkbtn" data-act="copy">' + esc(t("copy_link")) + "</button>";
    if (!el.page && !isRef) links += '<span class="ve-muted ve-nopage">' + esc(t("no_page")) + "</span>";
    var nf = ev.figures.length, ns = ev.snippets.length, nc = ev.cited_total || (ev.cited_in || []).length;
    var view = state.view;
    var sub = (isRef ? [] : [["ver", t("v_ver"), null]]).concat([["cit", t("v_cit"), nc], ["fig", t("v_fig"), nf], ["snip", t("v_snip"), ns]]);
    if (!isRef) sub = [sub[0], sub[2], sub[3], sub[1]];
    var subHtml = '<div class="ve-subtabs" role="tablist" aria-label="' + esc(t("viewer_el")) + '">';
    sub.forEach(function (s) {
      subHtml += '<button type="button" role="tab" class="ve-subtab' + (view === s[0] ? " is-active" : "") + '" data-view="' + s[0] +
        '" aria-selected="' + (view === s[0] ? "true" : "false") + '">' + esc(s[1]) +
        (s[2] != null ? ' <span class="ve-subcount' + (s[2] ? "" : " is-zero") + '">' + num(s[2]) + "</span>" : "") + "</button>";
    });
    subHtml += "</div>";
    var pill = isRef ? '<span class="ve-pill-ref">' + esc(t("ref_badge")) + "</span>" : statusPill(rec);
    veSetDetail(r.vbody,
      '<div class="ve-vh"><div class="ve-vh-top"><h2 class="ve-vh-id">' + esc(rec.id) + "</h2>" + pill + "</div>" +
      '<div class="ve-vh-name">' + (el.kind ? '<span class="ve-kind' + (isRef ? " ve-kind-ref" : "") + '">' + esc(kindLabel(el.kind)) + "</span>" : "") +
      nameHtml(el.name, "ve-vh-elname") +
      (rec.canonical_id ? '<span class="ve-muted ve-cid">' + esc(rec.canonical_id) + "</span>" : "") + "</div>" +
      (isRef ? '<p class="ve-refnote">' + esc(t("ref_note")) + "</p>" : "") +
      '<dl class="ve-meta">' + meta.map(function (m) { return "<div><dt>" + esc(m[0]) + "</dt><dd>" + esc(m[1]) + "</dd></div>"; }).join("") + "</dl>" +
      '<div class="ve-links">' + links + "</div></div>" + reqTextHtml(rec) + subHtml +
      '<div class="ve-subpanel" data-role="subpanel"></div>' + ontoTermsHtml(["el:" + rec.id]));
    renderSubpanel();
  }

  function tpsViewHtml(note, text, edits) {
    if (!note || !note.f || !Array.isArray(note.f)) return "";
    function sl(sp) { return C.fieldSpanText(text == null ? "" : String(text), edits || null, sp); }
    var TPS_KEY = {
      "Caption": "tps_caption", "Note": "tps_note", "Requirement text": "tps_requirement_text",
      "Remark": "tps_remark", "Requirement title": "tps_requirement_title",
      "Requirement ID": "tps_requirement_id", "Class": "tps_class", "Package": "tps_package",
      "Status": "tps_status", "Tags": "tps_tags", "Base": "tps_base", "Subclasses": "tps_subclasses",
      "Aggregated by": "tps_aggregated_by", "Attribute": "tps_attributes",
      "Table caption": "tps_table_caption", "Upstream requirements": "tps_upstream",
      "Remainder": "tps_remainder"
    };
    function lab(k) { var key = TPS_KEY[k]; return key ? t(key) : k; }
    // Glyphs and a broken "Template" header only. Name cells are already
    // normalised in f.d / f.rd by the export. Do not join a capital split here:
    // that glued real prose ("NvM it", "PduR or") on Note and Remainder.
    function tpsShow(s) {
      return String(s || "")
        .replace(/▽[\s\S]{0,500}?△/g, " ")
        .replace(/[▽△]/g, "")
        .replace(/T[ \t]+(emplates?)\b/g, function (_, w) { return "T" + w; })
        .replace(/(?<!T )(?<!\w)emplates?\b/g, "")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/^\s+|\s+$/g, "");
    }
    function joinVal(f) {
      if (typeof f.d === "string") return f.d;
      var spans = f.v || [], out = "", prev = null;
      spans.forEach(function (sp) {
        if (!sp || sp[0] >= sp[1]) return;
        var piece = sl(sp);
        if (prev == null) { out = piece; prev = sp; return; }
        var gap = sl([prev[1], sp[0]]);
        if (gap === "" || /^emplates?$/.test(String(gap).replace(/^\s+|\s+$/g, ""))) out += piece;
        else if (out && piece) out += " " + piece;
        else out += piece;
        prev = sp;
      });
      return tpsShow(out);
    }
    var parts = [], meta = [];
    function flushMeta() {
      if (!meta.length) return;
      parts.push('<table class="snip-table" style="width:100%; border-collapse:collapse; margin-top:10px;"><tbody>' + meta.join("") + '</tbody></table>');
      meta = [];
    }
    if (note.truncated) {
      parts.push('<span class="ve-chip" style="background:var(--bg-subtle); color:var(--color-ink); border:1px solid var(--border-default); font-weight:600;">⚠️ ' + esc(t("tps_truncated")) + '</span>');
    }
    var proseKey = { "Note": 1, "Requirement text": 1, "Remark": 1, "Requirement title": 1, "Caption": 1, "Remainder": 1 };
    note.f.forEach(function (f) {
      var k = f.k;
      if (f.rows || f.head) {
        flushMeta();
        var head = (f.head || []).map(function (sp) { return esc(tpsShow(sl(sp))); });
        var rows = (f.rd && f.rd.length) ? f.rd.map(function (r) {
          return r.map(function (c) { return esc(String(c == null ? "" : c)).replace(/\n/g, "<br>"); });
        }) : (f.rows || []).map(function (r) {
          return r.map(function (sp) { return esc(tpsShow(sl(sp))).replace(/\n/g, "<br>"); });
        });
        var ths = head.map(function (h) { return '<th scope="col" style="text-align:start; padding:4px 8px; background:var(--bg-subtle); border-bottom:1px solid var(--border-default); font-size:12px;">' + h + '</th>'; }).join("");
        var trs = rows.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td style="padding:4px 8px; border-bottom:1px solid var(--border-default); vertical-align:top; font-size:12px; text-align:start;">' + c + '</td>'; }).join("") + '</tr>';
        }).join("");
        parts.push('<div style="margin-top:10px; overflow-x:auto;"><h4 style="margin:0 0 6px; font-size:0.85rem; color:var(--color-ink-muted); text-align:start;">' + esc(lab("Attribute")) + '</h4>' +
          '<table class="rec-subtable" style="width:100%; border-collapse:collapse; font-size:12px;"><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table></div>');
        return;
      }
      var val = joinVal(f);
      if (!val) return;
      if (k === "Class" || k === "Primitive" || k === "Enumeration") {
        flushMeta();
        parts.push('<span class="ve-chip ve-tps-class" style="background:var(--bg-subtle); color:var(--color-ink); border:1px solid var(--border-default); font-weight:600;">' + esc(k === "Class" ? lab("Class") : k) + ': ' + esc(val) + '</span>');
      } else if (k === "Status") {
        flushMeta();
        parts.push('<span class="ve-chip ve-tps-status" style="background:var(--bg-subtle); color:var(--color-teal-700); border:1px solid var(--border-default); font-weight:600;">' + esc(lab("Status")) + ': ' + esc(val) + '</span>');
      } else if (k === "Tags") {
        flushMeta();
        var tags = f.tags || [];
        var prefix = esc(lab("Tags")) + ": ";
        if (tags.length) {
          tags.forEach(function (tg) {
            parts.push('<span class="ve-chip ve-tps-tag" style="background:var(--bg-subtle); color:var(--color-ink); border:1px solid var(--border-default);">' + prefix + esc(tg.k) + '=' + esc(tg.v) + '</span>');
          });
        } else {
          parts.push('<span class="ve-chip ve-tps-tag" style="background:var(--bg-subtle); color:var(--color-ink); border:1px solid var(--border-default);">' + prefix + esc(val) + '</span>');
        }
      } else if (proseKey[k]) {
        flushMeta();
        parts.push('<div class="ve-tps-block" data-tps-key="' + esc(k) + '" style="margin-top:10px; padding:10px 12px; background:var(--bg-subtle); border-inline-start:4px solid var(--color-teal-600); border-radius:4px;">' +
          '<strong style="display:block; margin-bottom:4px; font-size:0.85rem; color:var(--color-ink); text-align:start;">' + esc(lab(k)) + '</strong>' +
          '<div style="font-size:0.9rem; line-height:1.55; white-space:pre-wrap; text-align:start;">' + linkIds(esc(val), null) + '</div></div>');
      } else {
        meta.push('<tr><th scope="row" style="width:180px; text-align:start; padding:4px 8px; color:var(--color-ink-muted); font-size:0.85rem; vertical-align:top;">' + esc(lab(k)) + '</th><td style="padding:4px 8px; font-size:0.85rem; text-align:start;">' + esc(val) + '</td></tr>');
      }
    });
    flushMeta();
    var structured = '<div class="ve-tps-structured">' + parts.join("") + '</div>';
    var flatSource = (edits && edits.length) ? C.shownContent({ content: text || "", rejoin: { e: edits } }) : (text || "");
    var flat = '<div class="ve-tps-flat" style="display:none;"><div class="ve-fulltext">' + linkIds(esc(flatSource), null) + '</div></div>';

    return '<div class="ve-tps-wrap">' +
      '<div style="display:flex; justify-content:flex-end; margin-bottom:8px;">' +
      '<button type="button" class="ve-btn" data-act="tps-toggle" style="font-size:0.8rem; padding:3px 8px; cursor:pointer;">' + esc(t("tps_flat")) + '</button></div>' +
      structured + flat + '</div>';
  }
  if (typeof window !== "undefined" && window.__TPS_TEST) window.__tpsViewHtml = tpsViewHtml;

  // Wortlaut des aktuellen Releases (neueste erfasste Fassung, bereinigt laut export_versions) über den
  // Unterreitern: sichtbar, gleich welcher Reiter aktiv ist; lange Texte eingeklappt.
  function reqTextHtml(rec) {
    if (rec.citation_only) return "";
    var vs = rec.versions || [], v = vs[vs.length - 1], lc = rec.lifecycle || {};
    if (!v) return '<section class="ve-req ve-req-none"><p class="ve-muted">' + esc(t("req_none")) + "</p></section>";
    var structured = C.structuredRecordHtml(v);
    var removed = (v.cleaning || {}).removed || [];
    var head = t(lc.is_dropped ? "req_head_last" : "req_head", { rel: C.releaseShown(v.release) });
    if (v.tpsfields) {
      var raw = v.content || "";
      var edits = (v.rejoin && !v.rejoin.applied && v.rejoin.e) || null;
      return '<section class="ve-req" aria-labelledby="ve-req-h"><h3 id="ve-req-h"><span>' + esc(head) + "</span>" +
        (removed.length ? '<span class="ve-req-clean" title="' + esc(t("ep_cleaned_title", { list: removed.join(" · ") })) + '">' +
          esc(t("req_cleaned")) + "</span>" : "") + "</h3>" +
        tpsViewHtml(v.tpsfields, raw, edits) + "</section>" + upstreamHtml(rec, v.release);
    }
    var lines = veSpecLines(C.decodeFully(C.shownContent(v)), formatReqLines).map(function (l) { return l.replace(/[ \t\u00a0]{2,}/g, " "); });
    var text = lines.join("\n");
    var long = text.length > 700 || lines.length > 9;
    return '<section class="ve-req" aria-labelledby="ve-req-h"><h3 id="ve-req-h"><span>' + esc(head) + "</span>" +
      (removed.length ? '<span class="ve-req-clean" title="' + esc(t("ep_cleaned_title", { list: removed.join(" · ") })) + '">' +
        esc(t("req_cleaned")) + "</span>" : "") + "</h3>" +
      '<div class="ve-req-body' + (long ? "" : " is-open") + '" id="ve-req-b">' + (structured || veSpecTextHtml(text, function (p) { return linkIds(esc(p.replace(/^\n|\n$/g, "")), rec.id); }, esc)) + "</div>" +
      (long ? '<button type="button" class="ve-btn ve-req-toggle" data-act="req-toggle" aria-expanded="false" aria-controls="ve-req-b">' +
        esc(t("req_more")) + "</button>" : "") + "</section>" + upstreamHtml(rec, v.release);
  }

  // Verweise der gezeigten Fassung. Ohne upstream_trace oder ohne dieses Release bleibt der Block weg.
  function upstreamHtml(rec, release) {
    if (!C.upstreamStep(rec.upstream_trace, release)) return "";
    return C.upstreamLinksHtml(
      rec.upstream_trace,
      [release],
      function (key, vars) { return key === "doc_gap_field" ? t(key, vars) : te(key, vars); },
      function (id) { return '<button type="button" class="ve-target" data-open-el="' + esc(id) + '">' + esc(id) + "</button>"; }
    );
  }

  // Belege, deren Text die Kennung zitiert, ohne ihr zugeordnet zu sein
  function citedList(list, total) {
    if (!list.length) return '<p class="ve-placeholder ve-placeholder-small">' + esc(t("cited_empty")) + "</p>";
    var html = '<p class="ve-muted ve-evhead">' + esc(t("cited_head", { n: num(total || list.length) })) + '</p><ul class="ve-citedlist">';
    list.forEach(function (c) {
      var tab = c.kind === "fig" ? "fig" : "snip";
      html += '<li><button type="button" class="ve-target" data-goto="' + tab + '" data-id="' + esc(c.id) + '">' +
        esc(c.t || c.id) + '</button><div class="ve-cardmeta"><span class="ve-mini">' + esc(t(tab === "fig" ? "v_fig" : "v_snip")) +
        "</span> <code>" + esc(c.id) + "</code>" + (c.doc ? " · " + esc(c.doc) + (c.p ? " · " + esc(t("page_n", { p: c.p })) : "") : "") +
        "</div></li>";
    });
    html += "</ul>";
    if (total > list.length) html += '<p class="ve-muted">' + esc(t("cited_more", { n: num(total - list.length) })) + "</p>";
    return html;
  }

  // Kennungen im (maskierten) Text als Sprung in den Element-Viewer
  function linkIds(escaped, selfId) {
    var D = data.el;
    if (!D) return escaped;
    return C.linkifyIds(escaped, function (id) {
      var k = C.resolveId(D, id);
      if (k < 0) return null;
      var target = D.ids[k];
      if (target === selfId) return '<strong class="ve-idself">' + esc(id) + "</strong>";
      var ref = D.ref[k] === 1;
      return '<button type="button" class="ve-idlink' + (ref ? " is-ref" : "") + '" data-open-el="' + esc(target) +
        '" title="' + esc(ref ? t("ref_link_title") : t("cited_link_title")) + (target !== id ? " (" + esc(target) + ")" : "") + '">' + esc(id) + "</button>";
    });
  }

  var subpanelToken = 0;
  function renderSubpanel() {
    var box = ui.el.vbody.querySelector("[data-role=subpanel]");
    if (!box) return;
    var my = ++subpanelToken;
    var rec = EL.rec, ev = rec.evidence || {}, view = state.view;
    if (view === "ver" && !rec.citation_only) {
      mountElementRevisions(box);
      return;
    }
    var rows = view === "fig" ? ev.figures : view === "snip" ? ev.snippets : ev.cited_in;
    rows = rows || [];
    var limit = view === "fig" ? EL.figShown : view === "snip" ? EL.snipShown : rows.length;
    var visible = rows.slice(0, limit);
    function show(items) {
      if (my !== subpanelToken || !box.isConnected) return;
      box.innerHTML = view === "fig" || view === "snip"
        ? evidenceList(view, items.concat(rows.slice(limit)), limit)
        : citedList(items, ev.cited_total || 0);
      fillPdfLinks(box);
      fillCanonLinks(box);
      figObserve(box);
    }
    if (visible.some(function (row) {
      return Object.keys(row).some(function (key) { return Array.isArray(row[key]) && C.wordingRef(row[key]); });
    })) {
      box.textContent = t("td_loading");
      C.resolveExplorerVersion(ROOT, { rows: visible }).then(function (resolved) { show(resolved.rows); })
        .catch(function (err) {
          if (my === subpanelToken && box.isConnected) box.innerHTML = errorHtml(err);
        });
    } else show(visible);
  }

  function relText(rels) { return (rels || []).join(", "); }

  // Kanonische Belegseite (spec/figures/<FIG>.html bzw. spec/snippets/<id>.html). Die Links bleiben
  // verborgen, bis feststeht, dass die Seiten veröffentlicht sind (Index der jeweiligen Seitenfamilie).
  function canonLink(id, cls) {
    var fam = /^FIG-/.test(id) ? "fig" : "snip";
    return '<a class="ve-linkbtn ' + (cls || "") + '" hidden data-canon="' + fam + '" href="' + esc(C.figureHref(ROOT, id, stems("item"), LANG)) + '">' +
      esc(t(fam === "fig" ? "page_fig" : "page_snip")) + "</a>";
  }
  // Einstieg in die Lesesicht des Reiters Dokumente an dieser Einheit (neuestes Release der Einheit).
  function readLinkHtml(info) {
    var B = window.BundleKeys;
    if (!B || !/^SU-[0-9a-f]{16}/.test(info.id || "") || !info.doc) return "";
    var rels = C.sortReleases((info.releases || []).slice());
    var stem;
    try { stem = B.canonicalDoc(info.doc); } catch (e) { return ""; }
    var href = "?tab=doc&rd=" + encodeURIComponent(stem) + "&hn=" + encodeURIComponent(info.id) +
      (rels.length ? "&hr=" + encodeURIComponent(rels[rels.length - 1]) : "");
    return '<a class="ve-linkbtn" href="' + esc(href) + '">' + esc(t("rd_open")) + "</a>";
  }
  var canonProbe = null;
  function ensureCanonPages() {
    if (canonProbe) return canonProbe;
    var probe = function (dir) {
      return fetch(ROOT + "spec/" + dir + "/index.html", { method: "HEAD" })
        .then(function (r) { return r.ok; }).catch(function () { return false; });
    };
    canonProbe = Promise.all([probe("figures"), probe("snippets")]).then(function (r) {
      if (!r[0] && !r[1]) canonProbe = null;   // z. B. abgebrochen: beim nächsten Mal erneut prüfen
      return { fig: r[0], snip: r[1] };
    });
    return canonProbe;
  }
  function fillCanonLinks(container) {
    ensureCanonPages().then(function (avail) {
      container.querySelectorAll("a[data-canon]").forEach(function (a) {
        if (avail[a.getAttribute("data-canon")]) a.hidden = false;
      });
    });
  }

  function selectedRelease(explicit) {
    if (explicit && !/^(classic|adaptive|CP|AP|FO|TC|other)$/i.test(explicit)) return String(explicit).trim();
    var core = window.AutodocsReleaseCore;
    var fromUrl = core && typeof core.releaseOf === "function"
      ? core.releaseOf(window.location.search, window.location.hash)
      : "";
    if (fromUrl) return String(fromUrl).trim();
    if (state.tab === "fig") return state.fto || state.ffrom || "";
    if (state.tab === "snip") return state.sto || state.sfrom || "";
    return state.to || state.from || "";
  }

  function pdfAnchor(doc, rels, page, selected) {
    return C.pdfAnchor(doc, rels, page, selectedRelease(selected), t("pdf_page", { p: page || "?" }));
  }

  function evidenceMeta(e) {
    var bits = [];
    if (e.doc) bits.push(esc(e.doc) + (e.p ? " · " + esc(t("page_n", { p: e.p })) : ""));
    if (e.rel && e.rel.length) bits.push(esc(relText(e.rel)));
    if (e.role) bits.push('<span class="ve-role ve-role-' + esc(e.role) + '">' + esc(t("role_" + e.role)) + "</span>");
    if (e.conf != null) bits.push(esc(t("conf", { p: Math.round(e.conf * 100) })));
    if (e.m) bits.push(esc(t("by", { m: e.m })));
    if (e.via) bits.push(esc(t("via_alias", { id: e.via })));
    return bits.join('<span aria-hidden="true"> · </span>');
  }

  function evidenceList(kind, list, limit) {
    if (!list.length) {
      return '<p class="ve-placeholder ve-placeholder-small">' + esc(t(kind === "fig" ? "figs_empty" : "snips_empty")) + "</p>" +
        '<p class="ve-muted">' + esc(t(kind === "fig" ? "figs_browse" : "snips_browse")) +
        ' <button type="button" class="ve-linkbtn" data-goto-tab="' + kind + '">' + esc(t(kind === "fig" ? "tab_fig" : "tab_snip")) + "</button></p>";
    }
    var html = '<p class="ve-muted ve-evhead">' + esc(t(kind === "fig" ? "figs_head" : "snips_head", { n: num(list.length) })) + "</p>";
    html += '<div class="' + (kind === "fig" ? "ve-figgrid" : "ve-sniplist") + '">';
    list.slice(0, limit).forEach(function (e) {
      var selRel = (e.rel && e.rel.length) ? (EL.to || state.to || EL.from || state.from) : (state.to || state.from);
      var linkRow = '<div class="ve-cardlinks">' + canonLink(e.id, "") +
        pdfAnchor(e.doc, e.rel, e.p, selRel) +
        '<button type="button" class="ve-linkbtn" data-goto="' + kind + '" data-id="' + esc(e.id) + '">' +
        esc(t(kind === "fig" ? "in_fig_browser" : "in_snip_browser")) + "</button></div>";
      if (kind === "fig") {
        html += '<article class="ve-figcard">' + thumbHtml(e.sha, e.cap) +
          '<div class="ve-cardbody"><div class="ve-cardtitle">' + linkIds(esc(C.decodeEntities(e.cap || e.id)), EL.rec && EL.rec.id) + "</div>" +
          '<div class="ve-cardmeta"><code>' + esc(e.id) + "</code>" + (e.nser > 1 ? ' · ' + esc(t("series_n", { n: e.nser })) : "") + "</div>" +
          '<div class="ve-cardmeta">' + evidenceMeta(e) + "</div>" +
          (e.why ? '<div class="ve-why"><span>' + esc(t("why")) + ":</span> " + esc(e.why) + "</div>" : "") + linkRow + "</div></article>";
      } else {
        html += '<article class="ve-snipcard"><blockquote class="ve-excerpt">' + linkIds(esc(C.decodeEntities(e.x || e.id)), EL.rec && EL.rec.id) + "</blockquote>" +
          '<div class="ve-cardmeta"><code>' + esc(e.id) + "</code></div>" +
          '<div class="ve-cardmeta">' + evidenceMeta(e) + "</div>" +
          (e.why ? '<div class="ve-why"><span>' + esc(t("why")) + ":</span> " + esc(e.why) + "</div>" : "") + linkRow + "</article>";
      }
    });
    html += "</div>";
    if (list.length > limit) {
      html += '<button type="button" class="ve-btn ve-showmore" data-showmore="' + kind + '">' +
        esc(t("more_n", { n: num(Math.min(PAGE[kind], list.length - limit)), rest: num(list.length - limit) })) + "</button>";
    }
    return html;
  }

  // Platzhalter für static/figure-images.js: lädt das Bild erst, wenn es sichtbar wird, und nur mit Zugang
  function thumbHtml(sha, alt, size) {
    if (!sha || !/^[0-9a-f]{64}$/.test(sha)) {
      return '<div class="ve-thumb is-missing"><span class="ve-thumb-ph">' + esc(t("thumb_none")) + "</span></div>";
    }
    return '<div class="ve-thumb" data-fig-sha="' + esc(sha) + '" data-fig-alt="' + esc(alt || "") + '" data-fig-size="' +
      esc(size || "thumb") + '"></div>';
  }

  // Nach dem Einklappen den Anfang des Abschnitts zeigen (im scrollenden Viewer bzw. auf der Seite)
  function revealTop(el) {
    if (!el) return;
    var sc = el.parentNode;
    while (sc && sc.nodeType === 1 && sc !== document.body) {
      var oy = window.getComputedStyle(sc).overflowY;
      if ((oy === "auto" || oy === "scroll") && sc.scrollHeight > sc.clientHeight) break;
      sc = sc.parentNode;
    }
    var top = el.getBoundingClientRect().top;
    if (sc && sc.nodeType === 1 && sc !== document.body) {
      var d = top - sc.getBoundingClientRect().top;
      if (d < 0) sc.scrollTop += d - 8;
    } else if (top < 0) window.scrollBy(0, top - 8);
  }

  function onViewerClick(tab, e) {
    var b = e.target.closest("[data-view],[data-goto],[data-goto-tab],[data-open-el],[data-showmore],[data-act]");
    if (!b) return;
    if (b.hasAttribute("data-view") && tab === "el") {
      state.view = b.getAttribute("data-view");
      shown.el = EL.rec.id + "|" + state.view;
      commit(false);
      ui.el.vbody.querySelectorAll(".ve-subtab").forEach(function (s) {
        var on = s.getAttribute("data-view") === state.view;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-selected", on ? "true" : "false");
      });
      renderSubpanel();
      return;
    }
    if (b.hasAttribute("data-goto")) {
      var target = b.getAttribute("data-goto");
      if (state[target].id !== b.getAttribute("data-id")) resetCompare(target);
      state[target].id = b.getAttribute("data-id");
      state.tab = target;
      commit(true, { detail: true });
      switchTab(target, false);
      return;
    }
    if (b.hasAttribute("data-goto-tab")) { switchTab(b.getAttribute("data-goto-tab"), true); return; }
    if (b.hasAttribute("data-open-el")) {
      state.tab = "el";
      var id = b.getAttribute("data-open-el");
      if (state.id !== id) { state.from = ""; state.to = ""; }
      state.id = id;
      state.view = b.getAttribute("data-el-view") || state.view;
      commit(true, { detail: true });
      switchTab("el", false);
      return;
    }
    if (b.hasAttribute("data-showmore")) {
      var k = b.getAttribute("data-showmore");
      if (k === "fig") EL.figShown += PAGE.fig; else EL.snipShown += PAGE.snip;
      if (tab === "el") renderSubpanel();
      return;
    }
    if (b.getAttribute("data-act") === "retry") {
      if (tab === "el") shown.el = null; else shown[tab] = null;
      syncViewer(tab, false);
      return;
    }
    if (b.getAttribute("data-act") === "content-mode") {
      contentMode = contentMode === "kurz" ? "voll" : "kurz";
      var aiBody = ui[tab].vbody.querySelector(".ve-ai-body");
      var src = ui[tab].vbody.querySelector("[data-ai-source]");
      if (aiBody && src) aiBody.innerHTML = C.renderMarkdown(C.descriptionForMode(src.getAttribute("data-ai-source") || "", contentMode));
      b.setAttribute("data-mode", contentMode);
      b.textContent = t(contentMode === "kurz" ? "content_kurz" : "content_full");
      var shortLabel = ui[tab].vbody.querySelector(".ve-ai-short");
      if (shortLabel) shortLabel.textContent = t(contentMode === "kurz" ? "content_kurz" : "content_full");
      b.setAttribute("aria-pressed", contentMode === "kurz" ? "true" : "false");
      return;
    }
    if (b.getAttribute("data-act") === "ai-toggle") {
      var body = ui[tab].vbody.querySelector(".ve-ai-body");
      if (!body) return;
      var open = body.classList.toggle("is-open");
      b.setAttribute("aria-expanded", open ? "true" : "false");
      b.textContent = t(open ? "ai_less" : "ai_more");
      if (!open) revealTop(body.closest(".ve-ai"));
      return;
    }
    if (b.getAttribute("data-act") === "req-toggle") {
      var rb = ui[tab].vbody.querySelector(".ve-req-body");
      if (!rb) return;
      var ropen = rb.classList.toggle("is-open");
      b.setAttribute("aria-expanded", ropen ? "true" : "false");
      b.textContent = t(ropen ? "req_less" : "req_more");
      if (!ropen) revealTop(rb.closest(".ve-req"));
      return;
    }
    if (b.getAttribute("data-act") === "tps-toggle") {
      var wrap = b.closest(".ve-tps-wrap");
      if (!wrap) return;
      var s = wrap.querySelector(".ve-tps-structured");
      var f = wrap.querySelector(".ve-tps-flat");
      if (!s || !f) return;
      var isFlat = s.style.display === "none";
      if (isFlat) {
        s.style.display = "";
        f.style.display = "none";
        b.textContent = t("tps_flat") || "Flachtext";
      } else {
        s.style.display = "none";
        f.style.display = "";
        b.textContent = t("tps_fields") || "Strukturierte Ansicht";
      }
      return;
    }
    if (b.getAttribute("data-act") === "snip-zoom") {
      var wrap = b.closest(".ve-snipbig");
      if (wrap) {
        var exp = wrap.classList.toggle("is-expanded");
        b.setAttribute("aria-expanded", exp ? "true" : "false");
      }
      return;
    }
    if (b.getAttribute("data-act") === "copy") {
      var url = window.location.href;
      var done = function () { b.textContent = t("copied"); setTimeout(function () { b.textContent = t("copy_link"); }, 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, done); else done();
      return;
    }
  }

  // ------------------------------------------------------------------ Versionen & Diff
  // Zeitachse und Vergleich aus static/text-diff.js (TD.revisions): dieselbe Bedienung für Elemente,
  // Fassungen einer Bildreihe und Snippets.
  function mountElementRevisions(box) {
    var rec = EL.rec;
    box.innerHTML = '<div data-role="rev"></div><div class="ve-audit-box"><h3 class="ve-audit-title">' + esc(t("audit_title")) +
      '</h3><div class="ve-audit-grid">' +
      [["a_actor", "ve-audit-actor"], ["a_hash", "ve-audit-hash"], ["a_recorded", "ve-audit-recorded"], ["a_evidence", "ve-audit-evidence"]].map(function (a) {
        return '<div class="ve-audit-card"><span>' + esc(t(a[0])) + '</span><strong id="' + a[1] + '">-</strong></div>';
      }).join("") + "</div></div>";
    EL.rev = K.mountElement(box.querySelector("[data-role=rev]"), rec, {
      from: EL.from, to: EL.to, lazyWording: true, mode: cmpMode, onMode: function (m) { cmpMode = m; },
      onChange: function (a, b) { EL.from = a; EL.to = b; state.from = a || ""; state.to = b || ""; commit(false); },
      onRender: function (a, b, d) { if (d && d.src) updateAuditBox(d.src); }
    });
  }

  // Zeilen-/Wortvergleich, Zeitachse und Darstellung: gemeinsam mit den Schaubild-Seiten in static/text-diff.js
  var TD = window.TextDiff;

  function updateAuditBox(d) {
    var v = d.to && d.to.version, dropped = d.to && d.to.is_dropped;
    var set = function (id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; };
    if (dropped) {
      set("ve-audit-actor", t("a_removed_actor")); set("ve-audit-hash", t("a_removed_hash"));
      set("ve-audit-recorded", t("a_since", { rel: C.releaseShown(d.to.release) })); set("ve-audit-evidence", t("a_not_in", { rel: C.releaseShown(d.to.release) }));
      return;
    }
    if (!v) return;
    var meta = v.meta || {};
    set("ve-audit-actor", meta.source_pdf ? t("a_release_pdf", { pdf: meta.source_pdf }) : (meta.actor || meta.trigger_kind || t("a_ingest")));
    set("ve-audit-hash", (String(v.version_id).split("#")[1] || "").substring(0, 8) || "–");
    set("ve-audit-recorded", v.recorded_at || "–");
    set("ve-audit-evidence", meta.source_pdf ? t("a_pdf", { pdf: meta.source_pdf }) + (meta.source_page ? " · " + t("page_n", { p: meta.source_page }) : "") : t("a_ingest"));
  }

  // ------------------------------------------------------------------ Schaubild-/Snippet-Viewer
  function scrollToPartAnchor(container, partId) {
    if (!container || !partId) return false;
    var found = null;
    container.querySelectorAll("[id],[data-part-id]").forEach(function (el) {
      if (found) return;
      if (el.getAttribute("id") === partId || el.getAttribute("data-part-id") === partId) found = el;
    });
    if (!found) return false;
    try { found.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) { /* ignore */ }
    return true;
  }

  // Eine Teilkennung hat ein eigenes Detail in versions/einheiten. Der Host bleibt
  // der Rückfall bei fehlendem Detail. Gefaltete Schaubilder folgen der Katalog-Zuordnung.
  function itemFetchId(tab, id) {
    if (tab !== "fig" || !/^SU-/.test(id)) return Promise.resolve(id);
    return ensureLoaded("fig").then(function () { return itemAliases(view("fig"))[id] || id; }, function () { return id; });
  }
  // Fehlt das Detail: Teilkennung → Einheit, sonst alte Kennung der Vorveröffentlichung (FIG-<sha16>, SNIP_…)
  // über spec/<familie>/legacy-routes.json (legacy_urls.py, E1/E10); ohne Ziel zeigt der Viewer unknownIdHtml.
  function missingDetailId(err, tab, id, sp, fetchId) {
    if (!err || err.gap !== "missing") return Promise.reject(err);
    if (sp && fetchId !== sp.unitId) return Promise.resolve(sp.unitId);
    return legacyItemId(tab, id).then(function (next) {
      if (!next || next === fetchId) throw err;
      return next;
    });
  }
  var LEGACY_ROUTES = {};
  // Eintrag der alten Kennung: Ziel, "" (bekannt, ohne Ziel) oder null (nicht in legacy-routes.json).
  function legacyRoute(tab, id) {
    var family = tab === "fig" ? "figures" : (tab === "snip" ? "snippets" : "");
    if (!family) return Promise.resolve(null);
    if (!LEGACY_ROUTES[family]) {
      LEGACY_ROUTES[family] = fetchJson(ROOT + "spec/" + family + "/legacy-routes.json").then(function (raw) {
        return raw && raw.schema === "legacy-routes@1" && raw.routes ? raw.routes : {};
      }, function () { return {}; });
    }
    return LEGACY_ROUTES[family].then(function (routes) {
      return Object.prototype.hasOwnProperty.call(routes, id) && typeof routes[id] === "string" ? routes[id] : null;
    });
  }
  function legacyItemId(tab, id) {
    return legacyRoute(tab, id).then(function (target) { return target || ""; });
  }
  // E10: Kennung ohne Detail und ohne Ziel – alte Kennung der Vorveröffentlichung ohne Gegenstück oder eine Kennung,
  // die die volle Liste nicht kennt: Kataloghinweis mit der Kennung (Liste der Familie bleibt daneben) statt des
  // internen Lückentexts. Kennt die Liste die Kennung, fehlt echtes Material: dann bleibt der Fehler.
  function unknownIdHtml(tab, id, sp, err) {
    if (!err || err.gap !== "missing" || (tab !== "fig" && tab !== "snip")) return Promise.resolve("");
    return unknownIdKey(tab, id, sp).then(function (key) {
      if (!key) return "";
      return '<div class="ve-placeholder ve-id-hint" role="status" data-gap-kind="' + key + '"><p>' +
        esc(t(key, { id: id })) + "</p></div>";
    }, function () { return ""; });
  }
  // Katalogschlüssel des Hinweises: alte Kennung ohne Ziel, sonst unbekannt in der vollen Liste; "" = echte Lücke.
  // Die volle Liste wird nur gefragt, wenn legacy-routes.json die Kennung nicht kennt.
  function unknownIdKey(tab, id, sp) {
    return legacyRoute(tab, id).then(function (target) {
      if (target === "") return "legacy_id_none";
      return listedId(tab, id, sp).then(function (known) { return known ? "" : "id_unknown"; });
    });
  }
  function listedId(tab, id, sp) {
    return ensureLoaded(tab).then(function () {
      var D = view(tab);
      if (!D || !D.byId) return true;
      return D.byId.has(id) || !!(sp && D.byId.has(sp.unitId));
    }, function () { return true; });
  }
  // Fehler im Viewer: Kataloghinweis für Kennungen ohne Ziel (E10), sonst der Lückentext.
  function showItemError(tab, id, sp, err, my) {
    shown[tab] = null;
    return unknownIdHtml(tab, id, sp, err).then(function (hint) {
      if (my === token[tab]) ui[tab].vbody.innerHTML = hint || errorHtml(err);
    });
  }

  function loadItem(tab, id, userAction) {
    var r = ui[tab];
    var my = ++token[tab];
    var signal = newSignal(tab);
    var sp = tab === "snip" ? C.splitPartId(id) : null;
    var fetchId = id;
    shown[tab] = null; pendingItem[tab] = id;   // der Viewer zeigt jetzt „Lade …“, nicht mehr das vorige Element
    r.vbody.innerHTML = '<div class="ve-placeholder">' + esc(t("loading_detail", { id: id })) + "</div>";
    var elReady = ensureLoaded("el");
    function fetchDetailFor(targetId) {
      var D = view(tab), index = D && D.byId.get(targetId);
      var doc = index != null ? D.docOf(index) : "";
      var page = index != null ? D.page[index] : null;
      return C.loadUnitDetail(ROOT, targetId, doc && page > 0 ? { doc: doc, page: page } : null, signal);
    }
    itemFetchId(tab, id).then(function (resolved) {
      fetchId = resolved;
      return fetchDetailFor(fetchId);
    }).catch(function (err) {
      return missingDetailId(err, tab, id, sp, fetchId).then(function (next) { fetchId = next; return fetchDetailFor(next); });
    }).then(function (unit) {
      return elReady.then(function () { return unit; });
    }).then(function (unit) {
      if (overtaken(tab, my) || !unit) return;
      var info = unit.entry;
      shown[tab] = id;
      veSetDetail(r.vbody, itemHtml(tab, info) + (tab === "snip" ? ontoTermsHtml(["el:" + (info.id || fetchId)]) : ""));
      viewerToTop(r);
      fillPdfLinks(r.vbody);
      fillCanonLinks(r.vbody);
      figObserve(r.vbody);
      if (tab === "fig") mountFigRevisions(r.vbody, unit, my);
      else mountSnipRevisions(r.vbody, info);
      var hashId = window.location.hash ? decodeURIComponent(window.location.hash.slice(1)) : "";
      if (sp) scrollToPartAnchor(r.vbody, sp.partId);
      else if (hashId) scrollToPartAnchor(r.vbody, hashId);
      if (userAction && !narrowMQ.matches) r.list.focus({ preventScroll: true });
    }).catch(function (err) {
      // Überholt (neue Auswahl, Zurück im Verlauf) oder Seite verlassen: kein Fehlerhinweis
      if (overtaken(tab, my) || C.isAbortError(err) || pageHidden) return;
      return showItemError(tab, id, sp, err, my);
    });
  }

  // Die Reihe lädt ihre Beschreibungen und Übergänge aus den Einheiten ihrer Mitglieder.
  var FR = { ctl: null }, SR = { ctl: null };
  function resetCompare(tab) {
    if (tab === "fig") { state.ffrom = ""; state.fto = ""; }
    else if (tab === "snip") { state.sfrom = ""; state.sto = ""; }
  }
  function figLabels() {
    var L = revLabels();
    L.identical = t("td_identical"); L.base = t("td_base"); L.new_version = t("td_new"); L.current = t("td_current");
    L.delta = t("td_delta"); L.delta_none = t("td_delta_none"); L.delta_note = t("td_delta_note"); L.nodesc = t("td_nodesc");
    L.nodiff = t("td_nodiff"); L.open_page = t("page_fig"); L.summary = t("ai_short"); L.raw_head = t("td_raw_head");
    L.model = t("td_model"); L.mode_deltas = t("td_mode_deltas"); L.deltas_run = t("td_deltas_run");
    L.deltas_each = t("td_deltas_each"); L.deltas_intro = t("td_deltas_intro"); L.deltas_empty = t("td_deltas_empty");
    L.change = { normativ: t("td_ch_normativ"), redaktionell: t("td_ch_redaktionell"), keine: t("td_ch_keine"), offen: t("td_ch_offen") };
    return L;
  }
  function mountFigRevisions(vbody, unit, my) {
    var info = unit.entry;
    var box = vbody.querySelector("[data-role=figrev]");
    FR.ctl = null;
    if (!box) return;
    function mount(S, pending) {
      var prev = FR.ctl ? FR.ctl.state : null;
      FR.ctl = TD.seriesDiff(box, S, {
        current: info.id, labels: figLabels(), renderMarkdown: C.renderMarkdown,
        members: info.series || [], wrapClass: "ve-series",
        thumbHtml: function (m) { return thumbHtml(m.sha, spanText(m.releases), "tiny"); },
        pageHref: function (id) { return /^FIG-/.test(id) ? C.figureHref(ROOT, id, stems("item"), LANG) : null; },
        from: prev ? prev.from : state.ffrom, to: prev ? prev.to : state.fto, mode: cmpMode,
        onMode: function (m) { cmpMode = m; },
        onChange: function (a, b) { state.ffrom = a || ""; state.fto = b || ""; commit(false); },
        pending: pending, missingText: t("td_missing")
      });
      box.querySelectorAll("[data-td-link]").forEach(function (a) {
        a.setAttribute("data-canon", "fig"); a.hidden = true; a.title = a.getAttribute("data-td-link");
      });
      fillCanonLinks(box);
      figObserve(box);
    }
    mount(null, true);
    C.loadUnitSeries(ROOT, unit)
      .then(function (model) { if (my === token.fig && box.isConnected) mount(model, false); })
      .catch(function (err) {
        if (my !== token.fig || C.isAbortError(err) || pageHidden || !box.isConnected) return;
        box.innerHTML = errorHtml(err);
      });
  }

  // Snippet: dieselbe Zeitachse über die Releases (C.snippetTimeline). Der Speicher hält einen Wortlaut je
  // Snippet; Spannen mit anderem Inhalts-Hash (Snippet-Manifest) erscheinen, sind aber nicht vergleichbar.
  function mountSnipRevisions(vbody, info) {
    var box = vbody.querySelector("[data-role=sniprev]");
    var shot = vbody.querySelector("[data-role=snipshot]");
    var snapshot = veSnippetSnapshotUpdater(shot, info, { core: C, root: ROOT, t: t, esc: esc,
      evidence: snapshotHtml, observe: figObserve });
    snapshot(state.sto || state.sfrom);
    SR.ctl = null;
    if (!box) return;
    SR.ctl = K.mountSnippet(box, info, {
      from: state.sfrom, to: state.sto, mode: cmpMode, onMode: function (m) { cmpMode = m; },
      observeImages: figObserve,
      onChange: function (a, b) {
        state.sfrom = a || ""; state.sto = b || ""; commit(false);
        snapshot(b || a);
      }
    });
  }

  // KI-Beschreibung des Schaubilds (Item-Feld "ai", export_explorer.ai_info): oben im Viewer, Markdown sicher
  // gerendert, mit Herkunft (Modell, Rezept, Datum, beschriebene Fassung); lange Texte eingeklappt.
  function fmtDate(iso) {
    var d = new Date(iso + (String(iso).length === 10 ? "T00:00:00Z" : ""));
    if (isNaN(d.getTime())) return String(iso);
    try { return d.toLocaleDateString(LANG, { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC" }); }
    catch (e) { return String(iso).slice(0, 10); }
  }
  // Lücken des Exports (ai.gaps: deutsche Bezeichnungen wie „Englische Beschreibung fehlt“) sind keine Leseinhalte:
  // nur verborgene, benannte Marken (E7). Ohne englische Beschreibung (KI-Bäume fehlen) steht der Kataloghinweis ai_none.
  function aiGapMarks(ai) {
    return (ai && Array.isArray(ai.gaps) ? ai.gaps : []).filter(Boolean).map(function (gap) {
      return hiddenGapHtml("ai:" + gap);
    }).join("");
  }
  function aiHtml(info) {
    var ai = info.ai;
    if (!ai || !ai.description_en) {
      return '<section class="ve-sect ve-ai ve-ai-none"><h3>' + esc(t("ai_head")) + '</h3><p class="ve-muted">' + esc(t("ai_none")) + "</p>" +
        aiGapMarks(ai) + "</section>";
    }
    var prov = [];
    if (ai.model) prov.push(esc(ai.model));
    if (ai.recipe) prov.push(esc(t("ai_recipe", { r: ai.recipe })));
    if (ai.at) prov.push(esc(t("ai_at", { d: fmtDate(ai.at) })));
    var promptHash = ai.description_en_prompt_sha256 || ai.prompt_sha256;
    if (promptHash) prov.push(esc(t("ai_prompt_hash", { h: promptHash })));
    if (ai.description_en_provenance) prov.push(esc(t("ai_provenance", { p: ai.description_en_provenance })));
    var rel = (ai.rel || []).join(", ");
    var of = ai.of && ai.of !== info.id
      ? t("ai_of_other", { rel: rel || "–", id: ai.of })
      : t("ai_of_self", { rel: rel || "–" });
    var fullMd = String(ai.description_en || "");
    var kurz = C.kurzfassungMarkdown(fullMd);
    var canFull = ai.full !== false && kurz !== fullMd.trim();
    var mode = canFull ? contentMode : "kurz";   // die Wahl des Nutzers bleibt für Einträge mit Volltext erhalten
    var shownMd = mode === "voll" ? fullMd : kurz;
    var long = shownMd.length > 900;
    return '<section class="ve-sect ve-ai' + (fullMd ? '' : ' ve-ai-none') + '" aria-labelledby="ve-ai-h-' + esc(info.id) + '"' +
      (fullMd ? ' data-ai-source="' + esc(fullMd) + '"' : '') + '>' +
      '<h3 id="ve-ai-h-' + esc(info.id) + '"><span class="ve-ai-mark" aria-hidden="true">✦</span> ' + esc(t("ai_head")) + "</h3>" +
      '<p class="ve-ai-prov">' + prov.join('<span aria-hidden="true"> · </span>') + "</p>" +
      '<p class="ve-ai-of">' + esc(of) + ' <span class="ve-ai-short">' +
      esc(t(mode === "voll" ? "content_full" : "content_kurz")) + "</span>" +
      (canFull ? ' <button type="button" class="ve-btn ve-content-mode" data-act="content-mode" data-mode="' + esc(mode) +
        '" aria-pressed="' + (mode === "kurz" ? "true" : "false") + '">' +
        esc(t(mode === "kurz" ? "content_kurz" : "content_full")) + "</button>" : "") + "</p>" +
      (fullMd ? '<div class="ve-ai-body' + (long ? "" : " is-open") + '" id="ve-ai-b-' + esc(info.id) + '">' + C.renderMarkdown(shownMd) + "</div>" : '') +
      (long ? '<button type="button" class="ve-btn ve-ai-toggle" data-act="ai-toggle" aria-expanded="false" aria-controls="ve-ai-b-' +
        esc(info.id) + '">' + esc(t("ai_more")) + "</button>" : "") + aiGapMarks(ai) +
      '<p class="ve-ai-note">' + esc(t("ai_note")) + "</p></section>";
  }

  // Bild-Hash eines Details: image_sha256, sha, bei einer Schaubild-Einheit mit gebundenem Katalogbild der Hash
  // im Beleg (evidence.image_sha256) oder screenshot_asset (Vollbau 01.12.: sonst kein Platzhalter, kein Bild).
  function detailSha(info) {
    var ev = info.evidence && typeof info.evidence === "object" ? info.evidence : {};
    return [info.image_sha256, info.sha, ev.image_sha256, info.screenshot_asset].filter(function (v) {
      return /^[0-9a-f]{64}$/i.test(v || "");
    })[0] || "";
  }

  function figureSha(info) {
    var direct = info ? detailSha(info) : "";
    if (direct) return direct;
    // Ältere Indizes (v1) trugen den Hash auch in figures.json
    if (info && info.id && data.fig && data.fig.sha && data.fig.byId.has(info.id)) {
      var hs = data.fig.sha[data.fig.byId.get(info.id)];
      if (hs) return hs;
    }
    return (info && info.sha) || "";
  }

  function itemHtml(tab, info) {
    var isFig = tab === "fig";
    var platform = info.platform || "";
    var rels = info.releases || [];
    var targets = (info.targets || []).map(function (tg) { return Object.assign({}, tg, {id: tg.id || tg.element || tg.semantic_target_id || tg.target_snippet_id}); });
    var firstRequirement = targets.filter(function (tg) { return tg.target_kind !== 'snippet' && !tg.target_snippet_id && !/^Q-/.test(tg.id || ''); })[0];
    var h = '<div class="ve-vh"><div class="ve-vh-top"><h2 class="ve-vh-id ve-vh-title">' + esc(info.caption || info.id) + "</h2></div>" +
      '<div class="ve-vh-name"><code>' + esc(info.id) + '</code><span class="ve-kind">' + esc(t(!isFig && info.src === "manifest" ? "src_section" : "src_" + (info.src || "matrix"))) + "</span></div>" +
      '<dl class="ve-meta">' +
      (function () {
        var tuples = C.provenanceTuples(info);
        if (!tuples.length) {
          return (info.doc ? "<div><dt>" + esc(t("lbl_doc")) + "</dt><dd>" + esc(info.doc) + "</dd></div>" : "");
        }
        return '<div class="ve-prov-wrap"><dt>' + esc(t("lbl_doc")) + "</dt><dd><ul class=\"ve-prov\">" +
          tuples.map(function (p) {
            return '<li data-prov-doc="' + esc(p.document) + '" data-prov-page="' + (p.page == null ? "" : esc(p.page)) +
              '" data-prov-rel="' + esc(p.release) + '">' + esc(p.document) +
              (p.page == null ? "" : " · " + esc(t("page_n", { p: p.page }))) +
              (p.release ? " · " + esc(C.releaseShown(p.release)) : "") + "</li>";
          }).join("") + "</ul></dd></div>";
      })() +
      (platform ? "<div><dt>" + esc(t("lbl_plat")) + "</dt><dd>" + esc(platLabel(platform)) + "</dd></div>" : "") +
      (rels.length ? "<div><dt>" + esc(t("lbl_releases")) + "</dt><dd>" + esc(rels.map(C.releaseShown).join(", ")) + "</dd></div>" : "") +
      "</dl>" +
      '<div class="ve-links">' + canonLink(info.id, "ve-linkbtn-primary") + readLinkHtml(info) +
      (info.doc ? pdfAnchor(info.doc, rels.filter(function (r) { return /^R\d\d-\d\d$/.test(r); }), info.page, isFig ? (state.fto || state.ffrom) : (state.sto || state.sfrom)) : "") +
      (!isFig && firstRequirement ? '<button type="button" class="ve-linkbtn" data-open-el="' + esc(firstRequirement.id) + '" data-el-view="snip">↗ ' + esc(firstRequirement.id) + '</button>' : "") +
      "</div></div>";
    if (isFig) {
      var fsha = figureSha(info);
      if (fsha) h += '<div class="ve-figbig">' + thumbHtml(fsha, info.caption, "big") + "</div>";
      h += aiHtml(info);
      var series = info.series || [];
      if (series.length) {
        h += '<section class="ve-sect ve-revsect" aria-labelledby="ve-fr-h"><h3 id="ve-fr-h">' + esc(t("series_head", { n: series.length })) + "</h3>" +
          (info.series && info.series.length > 1 ? '<p class="ve-muted ve-dd-hint">' + esc(t("td_hint")) + "</p>" : "") + '<div data-role="figrev"></div></section>';
      }
      var occ = info.occurrences || [];
      if (occ.length) {
        h += '<section class="ve-sect"><h3>' + esc(t("occ_head")) + '</h3><ul class="ve-occ">';
        occ.forEach(function (o) {
          var url = C.occurrencePdfUrl(o.pdf, o.page);
          h += "<li><strong>" + esc(o.release || "") + "</strong> · " + esc(o.doc || "") + (o.page ? " · " + esc(t("page_n", { p: o.page })) : "") +
            (o.figure_no || o.figure_number ? ' · ' + esc(o.figure_no || o.figure_number) : '') + (o.caption ? ' · ' + esc(o.caption) : '') +
            (url ? ' · <a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">PDF</a>' : "") + "</li>";
        });
        h += "</ul></section>";
      }
    }
    if (!isFig) {
      h += '<div data-role="snipshot"></div>';
      var seriesGap = C.emptySeriesGap(info.series);
      if (seriesGap) h += '<p class="ve-series-gap">' + esc(localizeGapText(seriesGap)) + "</p>";
    }
    var spanText = C.tpsSpanText(info);
    var partsBody = (!isFig && !C.itemUsesTps(info)) ? C.partTablesHtml(info, ROOT, { esc: esc, t: t }) : "";
    if (partsBody) {
      h += '<section class="ve-sect"><h3>' + esc(t("text_head")) + '</h3><div class="ve-fulltext ve-spec-text">' + partsBody + "</div></section>";
    } else if (spanText) {
      var bodyHtml = C.itemUsesTps(info) ? tpsViewHtml(info.tpsfields, spanText) : ('<div class="ve-fulltext ve-spec-text">' + C.specTextHtml(spanText) + "</div>");
      h += '<section class="ve-sect"><h3>' + esc(t(isFig ? "fig_text_head" : "text_head")) + '</h3>' + bodyHtml + '</section>';
    }
    if (!isFig) {
      h += '<section class="ve-sect ve-revsect" aria-labelledby="ve-sr-h"><h3 id="ve-sr-h">' + esc(t("v_ver")) + '</h3><div data-role="sniprev"></div></section>';
    }
    h += itemContextHtml(info);
    var targetIds = targets.map(function (tg) { return tg.id; });
    // Im Text zitierte Kennungen, die nicht schon zugeordnet sind
    var cited = C.citedIds(C.decodeEntities((info.caption || "") + "\n" + (info.text || "") + '\n' + (info.sws_ids || []).join(' '))).filter(function (id) {
      return targetIds.indexOf(id) < 0;
    });
    if (cited.length) {
      h += '<section class="ve-sect"><h3>' + esc(t("cited_ids_head", { n: num(cited.length) })) + '</h3><div class="ve-idchips">' +
        cited.map(function (id) { return linkIds(esc(id), null); }).join(" ") + "</div></section>";
    }
    return h + targetsSectionHtml(tab, targets);
  }

  // Zugeordnete Anforderungen eines Schaubilds/Snippets. Ohne volle Zuordnungsmatrix (matrix_basis "core", E8)
  // ist eine leere Liste keine Aussage: dann nur die verborgene, benannte Lücke statt „0“.
  function targetsSectionHtml(tab, targets) {
    if (!targets.length && matrixBasisOf(view(tab)) === "core") return hiddenGapHtml("assignment_matrix_missing");
    return '<section class="ve-sect"><h3>' + esc(t("targets_head", { n: num(targets.length) })) + '</h3><ul class="ve-targets">' +
      targets.map(function (tg) { return targetItemHtml(tab, tg); }).join("") + "</ul></section>";
  }
  function targetItemHtml(tab, tg) {
    if (/^Q-[0-9a-f]{16}$/.test(tg.id || '')) {
      return '<li><a href="' + esc(ROOT + LANG + '/versions.html?tab=q&id=' + encodeURIComponent(tg.id)) + '"><code>' + esc(tg.id) + '</code></a></li>';
    }
    if (tg.target_kind === "snippet" || tg.target_snippet_id) return snippetTargetHtml(tg);
    return elementTargetHtml(tab, tg);
  }
  function snippetTargetHtml(tg) {
    var sid = tg.target_snippet_id || tg.id || tg.target_element_id;
    var why = tg.why || tg.relevance_rationale;
    return '<li><a href="' + esc(C.figureHref(ROOT, sid, stems("item"), LANG)) + '"><code>' + esc(sid) + '</code></a>' +
      '<div class="ve-cardmeta">' + evidenceMeta({ role: tg.role, conf: tg.conf, m: tg.m, rel: tg.rel }) + '</div>' +
      (why ? '<p class="ve-why">' + esc(why) + '</p>' : '') + '</li>';
  }
  function elementTargetHtml(tab, tg) {
    var D = data.el, k = C.resolveId(D, tg.id);
    var target = k >= 0 ? D.ids[k] : null;
    var head = target ? elementTargetButtonHtml(tab, tg, D, k) :
      '<code>' + esc(tg.id) + '</code> <span class="ve-muted">' + esc(t("not_in_catalog")) + "</span>";
    return "<li>" + head + '<div class="ve-cardmeta">' + evidenceMeta({ role: tg.role, conf: tg.conf, m: tg.m, rel: tg.rel }) + "</div>" +
      (tg.why ? '<div class="ve-why"><span>' + esc(t("why")) + ":</span> " + esc(tg.why) + "</div>" : "") + "</li>";
  }
  function elementTargetButtonHtml(tab, tg, D, k) {
    var target = D.ids[k], name = D.names[k], ref = D.ref[k] === 1;
    return '<button type="button" class="ve-target" data-open-el="' + esc(target) + '" data-el-view="' + (ref ? "cit" : (tab === "fig" ? "fig" : "snip")) +
      '"><code>' + esc(tg.id) + "</code>" + (name ? " " + esc(name) : "") + (target !== tg.id ? " → <code>" + esc(target) + "</code>" : "") + "</button>" +
      (ref ? ' <span class="ve-mini ve-mini-ref">' + esc(t("k_cited")) + "</span>" : "");
  }

  function snapshotHtml(info, release) {
    var selected = release || info.text_release || info.trel || "";
    var shots = C.snapshotEvidence(info, selected), h = "";
    if (/^(ambiguous|unbound)$/.test(info.evidence_status || "")) return '<p class="ve-muted">' + esc(t("evidence_unbound")) + '</p>';
    if (!shots.length && (info.screenshot_asset || info.evidence_by_release)) return '<p class="ve-muted">' + esc(t("evidence_unbound")) + '</p>';
    shots.forEach(function (shot, n) {
      var asset = String(shot.asset || ""), digest = /^(?:assets\/figures\/[0-9a-f]{2}\/)?([0-9a-f]{64})(?:\.webp)?$/.exec(asset);
      var attrs = digest ? 'data-fig-sha="' + digest[1] + '"' : '';
      var full = 've-snapshot-' + C.safeStem(info.id) + '-' + n;
      var meta = [shot.release, shot.document_id || info.doc, shot.page ? t("page_n", {p: shot.page}) : ""].filter(Boolean).join(" · ");
      h += '<figure class="ve-snipbig" data-release="' + esc(shot.release) + '" data-document-id="' + esc(shot.document_id || '') + '" data-pdf-sha256="' + esc(shot.pdf_sha256 || '') + '" data-page="' + esc(shot.page || '') + '" data-bbox="' + esc((shot.bbox || shot.bbox_pt || []).join(' ')) + '" data-boundaries="' + esc(JSON.stringify(shot.boundaries || info.boundaries || [])) + '" data-separator-height="' + esc(shot.separator_height || info.separator_height || '') + '" data-highlight-reason="' + esc(shot.highlight_reason || info.highlight_reason || '') + '">';
      if (attrs) h += '<div class="ve-snipbig-bar"><button type="button" class="ve-btn ve-snipbig-toggle" data-act="snip-zoom" aria-expanded="false">🔍 Zoom</button><a href="#" hidden target="_blank" rel="noopener noreferrer" class="ve-linkbtn ' + full + '">' + esc(t("open_image")) + '</a></div><div class="ve-snipbig-frame"><div ' + attrs + ' data-full-target=".' + full + '" data-fig-alt="' + esc(info.caption || info.id) + '" data-fig-size="big" data-fig-img-class="ve-snipbig-img"></div></div>';
      h += '<figcaption>' + esc(meta) + (shot.binding_mismatch ? ' · ' + esc(t("evidence_unbound")) : !attrs && asset ? ' · ' + esc(t("evidence_unavailable")) : '') + '</figcaption></figure>';
    });
    return h;
  }

  function itemContextHtml(info) {
    var h = '';
    function valueHtml(value) {
      if (Array.isArray(value)) return '<ul>' + value.map(function (v) { return '<li>' + valueHtml(v) + '</li>'; }).join('') + '</ul>';
      if (value && typeof value === 'object') return '<div class="ve-md-tw"><table><tbody>' + Object.keys(value).map(function (key) { return '<tr><th scope="row">' + esc(key) + '</th><td>' + valueHtml(value[key]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      return C.renderMarkdown(String(value == null ? '' : value));
    }
    var source = info.text_source_pdf || info.source_pdf, page = info.text_page || info.page;
    if (info.canonical_figure) {
      var match = /(?:^|\/)(FIG-[A-Za-z0-9_-]+)(?:\.html)?$/.exec(info.canonical_figure);
      if (match) h += '<p><a href="' + esc(C.figureHref(ROOT, match[1], stems('item'), LANG)) + '">' + esc(t('page_fig')) + '</a></p>';
    }
    if (source) {
      var pdf = /^https:\/\/www\.autosar\.org\/fileadmin\/standards\//.test(info.pdf_url || '') ? info.pdf_url : C.occurrencePdfUrl(source, page);
      h += '<p class="ve-cardmeta">' + esc(t("lbl_doc")) + ': ' + (pdf ? '<a href="' + esc(pdf) + '" target="_blank" rel="noopener noreferrer">' + esc(source) + '</a>' : esc(source)) + (page ? ' · ' + esc(t("page_n", {p:page})) : '') + '</p>';
    }
    if (info.relevance_rationale) h += '<section class="ve-sect"><h3>' + esc(t("why")) + '</h3><div class="ve-fulltext">' + esc(info.relevance_rationale) + '</div></section>';
    var partSubTable = !!(info.part_id || (info.is_table && C.splitPartId(info.id)));
    if ((Array.isArray(info.cells) && info.cells.length) || (partSubTable && Array.isArray(info.rows) && info.rows.length)) {
      var tblPartId = typeof info.part_id === "string" && info.part_id ? info.part_id : (C.splitPartId(info.id) ? info.id : "");
      h += C.partTableElementHtml({
        part_id: tblPartId,
        cells: Array.isArray(info.cells) && info.cells.length ? info.cells : info.rows,
        header_rows: typeof info.header_rows === "number" ? info.header_rows : 1,
        title: info.title
      }, esc);
    } else if (Array.isArray(info.rows) && info.rows.length) {
      h += '<div class="ve-md-tw"><table><tbody>' + info.rows.map(function (row) {
        var cells = Array.isArray(row) ? row : typeof row === 'object' && row ? Object.keys(row).map(function (key) { return key + ': ' + row[key]; }) : [row];
        return '<tr>' + cells.map(function (cell) { return '<td>' + esc(cell) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
    }
    if (info.context) h += '<section class="ve-sect"><h3>' + esc(t("entity_context")) + '</h3>' + valueHtml(info.context) + '</section>';
    if (info.inner_text && info.inner_text !== info.text) h += '<section class="ve-sect"><h3>' + esc(t('fig_text_head')) + '</h3>' + valueHtml(info.inner_text) + '</section>';
    if (info.documents && info.documents.length) h += '<section class="ve-sect"><h3>' + esc(t('lbl_doc')) + '</h3>' + valueHtml(info.documents) + '</section>';
    if (info.figure_no || info.figure_number) h += '<p class="ve-cardmeta">' + esc(info.figure_no || info.figure_number) + '</p>';
    var meta = evidenceMeta({role: info.role, conf: info.confidence, rel: info.releases});
    if (meta) h += '<div class="ve-cardmeta">' + meta + '</div>';
    var mods = info.module_refs || [];
    if (mods.length) h += '<section class="ve-sect"><h3>' + esc(t("f_mod")) + '</h3>' + mods.map(function (m) {
      var platform = m.platform === 'CP' ? 'classic' : m.platform === 'AP' ? 'adaptive' : m.platform;
      if (!/^(classic|adaptive|foundation)$/.test(platform) || !/^[A-Za-z0-9_.-]+$/.test(m.module || '')) return esc(m.module || '');
      var name = m.module.toLowerCase().replace(/[^a-z0-9_-]/g, '');
      var path = m.href && /^(?:classic\/|modules\/)[A-Za-z0-9_./-]+\.html$/.test(m.href) && m.href.indexOf('..') < 0 ? m.href : platform === 'classic' ? 'classic/' + (m.kind === 'clusters' ? '' : 'modules/') + name + '.html' : 'modules/' + name + '.html';
      return '<a href="' + esc(ROOT + LANG + '/' + path) + '">' + esc(m.module) + '</a>';
    }).join(' · ') + '</section>';
    var inbound = info.inbound_source_ids || [];
    if (inbound.length) h += '<section class="ve-sect"><h3>' + esc(t("entity_inbound")) + '</h3>' + inbound.map(function (id) { return '<a href="' + esc(C.figureHref(ROOT, id, stems('item'), LANG)) + '"><code>' + esc(id) + '</code></a>'; }).join(' · ') + '</section>';
    if (info.width || info.height) h += '<p class="ve-muted">' + esc(info.width || '?') + ' × ' + esc(info.height || '?') + ' px</p>';
    if (info.sha || info.image_sha256) h += '<details class="ve-sect"><summary>SHA-256</summary><code class="ve-digest">' + esc(info.sha || info.image_sha256) + '</code></details>';
    return h;
  }

  // ------------------------------------------------------------------ Antworten (Rolle vom Worker, nie aus dem Client)
  var qaArmed = null;
  var qaCatalog = null;
  function ensureQaCss() {
    if (document.getElementById("ve-qa-css")) return;
    var link = document.createElement("link");
    link.id = "ve-qa-css";
    link.rel = "stylesheet";
    link.href = ROOT + "static/versions-explorer.css";
    document.head.appendChild(link);
  }
  function qaOutcomes(kind) {
    if (kind === "assumption") return ["confirmed", "refuted", "partially_confirmed"];
    if (kind === "contradiction") return ["a_valid", "b_valid", "both_valid_difference_explained", "neither_valid"];
    return ["answered", "not_an_issue"];
  }
  function qaShortcutOutcome(kind, which) {
    if (which === "confirm") return qaOutcomes(kind)[0];
    if (kind === "contradiction") return "b_valid";
    if (kind === "assumption") return "refuted";
    return "not_an_issue";
  }
  function qaAssignment(info) {
    return (info.anchors || []).some(function (a) { return a && (a.type === "pair" || a.type === "snippet"); });
  }
  function qaService() {
    try {
      if (!window.AiAccess || !window.AiAccess.service || !window.AiAccess.idToken) return Promise.resolve(null);
      return Promise.all([window.AiAccess.service(), window.AiAccess.idToken()]).then(function (pair) {
        if (!pair[0] || !pair[1]) return null;
        return { base: String(pair[0]).replace(/\/$/, ""), token: pair[1] };
      });
    } catch (e) { return Promise.resolve(null); }
  }
  function qaFetch(svc, method, path, body) {
    return fetch(svc.base + path, {
      method: method, credentials: "omit", mode: "cors",
      headers: Object.assign({ Authorization: "Bearer " + svc.token, Accept: "application/json" },
        body ? { "Content-Type": "application/json" } : {}),
      body: body ? JSON.stringify(body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (json) { return { status: res.status, json: json }; });
    });
  }
  function qaStep(delta) {
    var vl = ui.q && ui.q.vlist;
    if (!vl || !vl.items.length) return;
    var start = vl.active < 0 ? (delta > 0 ? -1 : vl.items.length) : vl.active;
    for (var i = 1; i <= vl.items.length; i++) {
      var n = start + delta * i;
      if (n < 0 || n >= vl.items.length) return;
      if (vl.items[n] >= 0) { vl.setActive(n, true); openFromList("q", n, true); return; }
    }
  }
  function qaArm(which) {
    // c/r apply only to a mounted answer bar. They must not open a question for someone
    // with no bar (signed out, or a role that has no outcome buttons).
    var host = ui.q && ui.q.vbody.querySelector("[data-qa]");
    if (!host || !host.querySelector("[data-qa-outcome]")) return;
    qaArmed = which;
    var outcome = qaShortcutOutcome(host.getAttribute("data-qa-kind"), qaArmed);
    var btn = outcome && host.querySelector('[data-qa-outcome="' + outcome + '"]');
    if (btn) { qaArmed = null; btn.click(); }
  }
  function qaCatalogIds() {
    if (qaCatalog) return Promise.resolve(qaCatalog);
    return readList("elements", null, 0, ["id", "ref"]).then(function (raw) {
      qaCatalog = raw.cols.id.filter(function (_, i) { return !raw.cols.ref[i]; });
      return qaCatalog;
    });
  }
  // Antwortleiste (Rolle vom Dienst) vor dem KI-Dialog des Eintrags; ohne ihn nach den Links, sonst oben.
  function placeAnswerBar(host) {
    var body = ui.q.vbody;
    var chat = body.querySelector("[data-q-chat]");
    if (chat) { chat.parentNode.insertBefore(host, chat); return; }
    var links = body.querySelector(".ve-links");
    if (links && links.parentNode) links.parentNode.insertBefore(host, links.nextSibling);
    else body.insertBefore(host, body.firstChild);
  }
  function mountAnswerBar(info, my) {
    ensureQaCss();
    bindQuestionProposal(info, "");
    qaService().then(function (svc) {
      if (my !== token.q || !svc) return null;
      return qaFetch(svc, "GET", "/question-answers/role").then(function (res) {
        if (my !== token.q || !res || res.status !== 200 || !res.json || !res.json.role) return;
        bindQuestionProposal(info, res.json.role);
        var host = document.createElement("section");
        host.className = "ve-sect ve-qa";
        host.setAttribute("data-qa", "");
        host.setAttribute("data-qa-kind", info.kind || "");
        placeAnswerBar(host);
        renderAnswerBar(host, info, svc, res.json.role, my);
      });
    }).catch(function () { /* kein Dienst: keine zusätzliche Leiste */ });
  }
  function contributionUniverse(info) {
    var anchors = info.anchors || [];
    var scope = info.scope || {};
    var raw = scope.universe || info.universe || info.platform || (anchors[0] && (anchors[0].universe || anchors[0].platform)) || "";
    raw = String(raw).toLowerCase();
    if (raw === "ap") return "adaptive";
    if (raw === "cp" || raw === "tc") return "classic";
    if (raw === "fo") return "foundation";
    return /^(adaptive|classic|foundation)$/.test(raw) ? raw : "adaptive";
  }
  function contributionRelease(info) {
    var active = selectedRelease();
    var scope = info.scope || {};
    var anchors = info.anchors || [];
    var releases = scope.releases || (anchors[0] && anchors[0].releases) || [];
    return active || scope.release || info.release || releases[releases.length - 1] || "";
  }
  function contributionSubject(info) {
    var subject = {
      universe: contributionUniverse(info),
      release: contributionRelease(info),
      question_id: info.id
    };
    var anchors = info.anchors || [];
    var anchor = anchors.filter(function (a) {
      return a && (a.element_id || a.target_element || (a.type === "fragment" && a.subject_type === "element" && a.subject));
    })[0];
    if (anchor) subject.element_id = anchor.element_id || anchor.target_element || anchor.subject;
    return subject;
  }
  function contributionRecord(seed) {
    var record = {
      schema: "contribution@1",
      kind: seed.kind,
      action: seed.action,
      subject: seed.subject,
      body: seed.body,
      created_at: new Date().toISOString(),
      client: "versions-explorer"
    };
    if (seed.seen) record.seen = seed.seen;
    return record;
  }
  // Belege der Antwortleiste (Kennungen und https-Links) als contribution@1 body.evidence [{id}|{url}] wie der Composer.
  function contributionEvidence(chips) {
    return chips.map(function (c) { return /^https?:\/\//i.test(c) ? { url: c } : { id: c }; });
  }
  // contribution@1 verlangt den Bezug (seen) für kuratierung außer confirm/revert und für review proposal,
  // report_error, correct_wording (ContributionsCore.validate, lib_contributions._validate_seen).
  function contributionNeedsSeen(seed) {
    if (seed.kind === "kuratierung") return seed.action !== "confirm" && seed.action !== "revert";
    return seed.kind === "review" && ["proposal", "report_error", "correct_wording"].indexOf(seed.action) >= 0;
  }
  // Bezug der Frage wie bei der Entscheidung im Eintrag (VEQuestionDecision.seen: SHA-256 des kanonischen Fragetexts,
  // ohne Text der Fragen-ID); ohne den Baustein der benannte Fehler seen:required statt eines ungültigen Anstoßes.
  function contributionWithSeen(seed, info) {
    var QD = window.VEQuestionDecision;
    var had = seed.seen || {};
    if (!contributionNeedsSeen(seed) || had.fragment_sha256 || had.text_fp) return Promise.resolve(seed);
    if (!QD || typeof QD.seen !== "function") return Promise.reject(new Error("seen:required"));
    return QD.seen(info).then(function (seen) {
      if (!seen || !seen.fragment_sha256) throw new Error("seen:required");
      return Object.assign({}, seed, { seen: Object.assign({}, had, seen) });
    });
  }
  // Antwortleiste: Bezug nachtragen, wo contribution@1 ihn verlangt, dann wie jeder Anstoß übergeben. questionKind nennt
  // dem Composer die Ergebnisliste der Fragenart (wie qaOutcomes); in den Datensatz geht es nicht.
  function handOffQuestionContribution(seed, note, info) {
    return contributionWithSeen(seed, info).then(function (withSeen) {
      handOffContribution(Object.assign({ questionKind: info.kind }, withSeen), note);
    }, function (err) {
      if (note) note.innerHTML = '<p class="ve-qa-pending" role="alert">' + esc(t("qa_err") + " (" + err.message + ")") + "</p>";
    });
  }
  function handOffContribution(seed, note) {
    try {
      if (window.AutodocsContributions && typeof window.AutodocsContributions.openComposer === "function") {
        window.AutodocsContributions.openComposer(seed);
        if (note) note.innerHTML = '<p class="ve-qa-pending" role="status">' + esc(t("qa_contribution_opened")) + "</p>";
        return;
      }
    } catch (e) { /* Event- und Store-Fallback versuchen. */ }
    if (window.AutodocsContributions) {
      var dispatched = false;
      try {
        window.dispatchEvent(new CustomEvent("autodocs:contribute", { detail: { open: true, seed: seed } }));
        dispatched = true;
        if (note) note.innerHTML = '<p class="ve-qa-pending" role="status">' + esc(t("qa_contribution_opened")) + "</p>";
      } catch (e2) { /* Alte Browser fallen auf den lokalen Entwurf zurück. */ }
      if (dispatched) return;
    }
    try {
      if (window.ContributionsCore && typeof window.ContributionsCore.createStore === "function") {
        window.ContributionsCore.createStore(window.localStorage).add(contributionRecord(seed));
        if (note) note.innerHTML = '<p class="ve-qa-pending" role="status">' + esc(t("qa_contribution_saved")) + "</p>";
      }
    } catch (e3) { /* Einreichungsbedienung darf den Explorer nie unterbrechen. */ }
  }
  function bindQuestionProposal(info, role) {
    mountQuestionDecision(info, role);
    var button = ui.q && ui.q.vbody.querySelector("[data-q-propose]");
    if (!button) return;
    button.setAttribute("data-q-role", role || "user");
    if (button.getAttribute("data-q-bound") === "1") return;
    button.setAttribute("data-q-bound", "1");
    button.addEventListener("click", function () {
      var currentRole = button.getAttribute("data-q-role") || "user";
      var reviewer = currentRole === "reviewer";
      handOffContribution({
        kind: reviewer ? "review" : "feedback",
        action: reviewer ? "question" : "wunsch",
        subject: contributionSubject(info),
        body: { text: "" }
      }, ui.q.vbody.querySelector("[data-q-propose-note]"));
    });
  }
  function pendingHtml(records) {
    return (records || []).map(function (rec) {
      var ev = (rec && rec.event) || {};
      var bits = ['<p class="ve-qa-pending" role="status">' + esc(t("qa_pending")) + "</p>"];
      if (ev.outcome) bits.push("<p><strong>" + esc(t("qo_" + ev.outcome)) + "</strong></p>");
      if (ev.explanation) bits.push("<p>" + esc(ev.explanation) + "</p>");
      if (ev.evidence) bits.push(evidenceLinks(ev.evidence));
      return bits.join("");
    }).join("");
  }
  function renderAnswerBar(host, info, svc, role, my) {
    if (role === "user") {
      host.innerHTML = '<div class="ve-qa-row"><button type="button" class="ve-qa-rank" data-qa-rank>' +
        esc(t("qa_request_review")) + '</button><button type="button" class="ve-linkbtn" data-qa-hint>' +
        esc(t("qa_hint")) + '</button></div><div data-qa-note></div>';
      var btn = host.querySelector("[data-qa-rank]");
      function paint(on) {
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.textContent = on ? t("qa_withdraw_review") : t("qa_request_review");
        btn.title = t("qa_rank_title");
      }
      qaFetch(svc, "GET", "/question-answers/rank/mine?qid=" + encodeURIComponent(info.id)).then(function (res) {
        if (my !== token.q) return;
        paint(res.status === 200 && res.json && res.json.vote);
      }).catch(function () {});
      btn.addEventListener("click", function () {
        var on = btn.getAttribute("aria-pressed") === "true";
        btn.disabled = true;
        var done = on
          ? qaFetch(svc, "DELETE", "/question-answers/rank?qid=" + encodeURIComponent(info.id))
          : qaFetch(svc, "POST", "/question-answers/rank", { qid: info.id, fingerprint: info.fingerprint || "" });
        done.then(function (res) {
          btn.disabled = false;
          if (res.status === 200) paint(!on);
          else host.insertAdjacentHTML("beforeend", '<p class="ve-qa-pending" role="alert">' + esc(t("qa_err")) + "</p>");
        }).catch(function () { btn.disabled = false; });
      });
      host.querySelector("[data-qa-hint]").addEventListener("click", function () {
        handOffContribution({
          kind: "feedback",
          action: "hinweis",
          subject: contributionSubject(info),
          body: { text: "" }
        }, host.querySelector("[data-qa-note]"));
      });
      return;
    }
    var outcomes = qaOutcomes(info.kind);
    var binding = role === "curator" || role === "admin";
    var head = binding ? t("qa_binding_head") : t("qa_review_head");
    var outcomeBtns = outcomes.map(function (o) {
      return '<button type="button" data-qa-outcome="' + esc(o) + '" aria-pressed="false">' + esc(t("qa_oc_" + o)) + "</button>";
    }).join("");
    var dismiss = binding && info.kind === "assumption"
      ? '<button type="button" class="ve-qa-dismiss" data-qa-dismiss aria-pressed="false">' + esc(t("qa_dismiss")) + "</button>" : "";
    var assess = !binding && qaAssignment(info)
      ? '<label>' + esc(t("qa_assessment")) + '<input type="number" data-qa-assess min="0" max="0.95" step="0.05" inputmode="decimal"></label>' : "";
    host.innerHTML = '<h3>' + esc(head) + '</h3><div class="ve-qa-form">' +
      '<div class="ve-qa-outcomes" role="group">' + outcomeBtns + "</div>" +
      '<label>' + esc(t("qa_explain")) + '<textarea data-qa-explain maxlength="4000" placeholder="' + esc(t("qa_explain_ph")) + '"></textarea></label>' +
      '<label>' + esc(t("qa_evidence")) + '<input type="text" data-qa-ev autocomplete="off" placeholder="' + esc(t("qa_evidence_ph")) + '"></label>' +
      '<ul class="ve-qa-suggest" data-qa-suggest hidden></ul><ul class="ve-qa-chips" data-qa-chips></ul>' +
      assess + '<div class="ve-qa-row">' + dismiss +
      '<button type="button" class="ve-qa-send" data-qa-send>' + esc(t("qa_contribution_open")) + "</button></div>" +
      '<div data-qa-note></div></div>';
    var chosen = "";
    var chips = [];
    var explain = host.querySelector("[data-qa-explain]");
    function setOutcome(value, dismissMode) {
      chosen = dismissMode ? "" : value;
      host.querySelectorAll("[data-qa-outcome]").forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-qa-outcome") === value && !dismissMode ? "true" : "false");
      });
      var d = host.querySelector("[data-qa-dismiss]");
      if (d) d.setAttribute("aria-pressed", dismissMode ? "true" : "false");
      host.setAttribute("data-qa-mode", dismissMode ? "dismiss" : "outcome");
    }
    host.addEventListener("click", function (e) {
      var b = e.target.closest("[data-qa-outcome]");
      if (b) { setOutcome(b.getAttribute("data-qa-outcome"), false); explain.focus(); return; }
      if (e.target.closest("[data-qa-dismiss]")) { setOutcome("", true); explain.focus(); return; }
      var sug = e.target.closest("[data-qa-sug]");
      if (sug) { addChip(sug.getAttribute("data-qa-sug")); host.querySelector("[data-qa-ev]").value = ""; paintSug([]); return; }
      var rm = e.target.closest("[data-qa-rm]");
      if (rm) { chips = chips.filter(function (c) { return c !== rm.getAttribute("data-qa-rm"); }); paintChips(); }
    });
    function addChip(id) { if (id && chips.indexOf(id) < 0 && chips.length < 5) { chips.push(id); paintChips(); } }
    function paintChips() {
      host.querySelector("[data-qa-chips]").innerHTML = chips.map(function (c) {
        return '<li><span>' + esc(c) + '</span> <button type="button" data-qa-rm="' + esc(c) + '" aria-label="' + esc(c) + '">×</button></li>';
      }).join("");
    }
    function paintSug(ids) {
      var ul = host.querySelector("[data-qa-suggest]");
      ul.hidden = !ids.length;
      ul.innerHTML = ids.map(function (id) { return '<li><button type="button" data-qa-sug="' + esc(id) + '">' + esc(id) + "</button></li>"; }).join("");
    }
    var evInput = host.querySelector("[data-qa-ev]");
    evInput.addEventListener("input", function () {
      var q = evInput.value.trim().toLowerCase();
      if (q.length < 2) { paintSug([]); return; }
      qaCatalogIds().then(function (ids) {
        if (my !== token.q) return;
        var pref = [], rest = [];
        for (var i = 0; i < ids.length && pref.length + rest.length < 8; i++) {
          var id = ids[i], low = id.toLowerCase();
          if (low.indexOf(q) === 0) pref.push(id);
          else if (low.indexOf(q) > 0) rest.push(id);
        }
        paintSug(pref.concat(rest).slice(0, 8));
      });
    });
    evInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        var first = host.querySelector("[data-qa-sug]");
        var raw = evInput.value.trim();
        addChip(first ? first.getAttribute("data-qa-sug") : raw);
        evInput.value = "";
        paintSug([]);
      }
    });
    function showPending(records) {
      var note = host.querySelector("[data-qa-note]");
      if (note && records && records.length) note.innerHTML = pendingHtml(records);
    }
    qaFetch(svc, "GET", "/question-answers/pending?qid=" + encodeURIComponent(info.id)).then(function (res) {
      if (my !== token.q || !res || res.status !== 200) return;
      showPending((res.json && res.json.records) || []);
    }).catch(function () {});
    host.querySelector("[data-qa-send]").addEventListener("click", function () {
      var text = explain.value.replace(/\s+/g, " ").trim();
      var dismissMode = host.getAttribute("data-qa-mode") === "dismiss";
      if (!text || text.length < 3) { explain.focus(); return; }
      if (!dismissMode && !chosen) return;
      var raw = evInput.value.trim();
      if (raw) addChip(raw);
      var body = { text: text, evidence: contributionEvidence(chips) };
      if (!dismissMode) body.outcome = chosen;
      var assessInput = host.querySelector("[data-qa-assess]");
      if (assessInput && assessInput.value !== "") {
        body.assessment = Number(assessInput.value);
      }
      handOffQuestionContribution({
        kind: binding ? "kuratierung" : "review",
        action: dismissMode ? "dismiss_question" : (binding ? "answer_question" : (qaAssignment(info) ? "assess" : "comment")),
        subject: contributionSubject(info),
        body: body
      }, host.querySelector("[data-qa-note]"), info);
    });
    if (qaArmed) {
      setOutcome(qaShortcutOutcome(info.kind, qaArmed), false);
      qaArmed = null;
      explain.focus();
    }
  }

  // ------------------------------------------------------------------ Fragen-Viewer
  // Konzept F, F-6: alte IDs sind Alias-Schlüssel {alias_of} des Lückenfalls; die URL nennt danach die Fall-ID.
  function questionDetail(id, signal) {
    var QC = window.VEQuestionCase;
    if (!QC) return C.loadQuestionDetail(ROOT, id, signal);
    return QC.detail(C.loadQuestionDetail, ROOT, id, signal).then(QC.followAlias(id, state, C.serializeState));
  }
  // Detail je Frage (versions/explorer/fragen, export_questions.py): Wortlaut in der Quellsprache,
  // englische Normalform als Zweitzeile, Art, Status, Ausgang, Anker mit Seiten-Links (Release bleibt), Verlauf aus
  // Erzeugung (Lauf, Prompt-Hash), abgeleiteten Ereignissen (Aufräumen) und Live-Ereignissen (Issues, Diskussionen).
  function loadQuestion(id, userAction) {
    var r = ui.q;
    var my = ++token.q;
    var signal = newSignal("q");
    shown.q = null;
    r.vbody.innerHTML = '<div class="ve-placeholder">' + esc(t("loading_detail", { id: id })) + "</div>";
    if (!/^Q-[0-9a-f]{16}$/.test(id)) { r.vbody.innerHTML = errorHtml(new Error(t("not_found", { id: id }))); return; }
    questionDetail(id, signal).then(function (info) {
      if (my !== token.q) return;
      if (!info || !info.ok) throw new Error(t("not_found", { id: id }));
      shown.q = id;
      renderQuestion(r.vbody, info);
      mountAnswerBar(info, my);
      viewerToTop(r);
      if (userAction && !narrowMQ.matches) r.list.focus({ preventScroll: true });
    }).catch(function (err) {
      if (my !== token.q || C.isAbortError(err) || pageHidden) return;
      shown.q = null;
      r.vbody.innerHTML = err && err.status === 404 ? '<div class="ve-error" role="alert"><p>' + esc(t("not_found", { id: id })) + "</p></div>"
        : errorHtml(err);
    });
  }

  function shortHash(h) { return String(h || "").slice(0, 12); }
  function srcLink(src) {
    if (!src || !src.url || !/^https:\/\//.test(src.url)) return src && src.type ? esc(t("qsrc_" + src.type)) : "";
    var m = /github\.com\/[^/]+\/[^/]+\/(issues|discussions|pull)\/(\d+)/.exec(src.url);
    var label = m ? (m[1] === "discussions" ? t("q_discussion_n", { n: m[2] }) : t("q_issue_n", { n: m[2] })) : t("qsrc_" + (src.type || "manual"));
    return '<a href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + "</a>";
  }
  function evidenceLinks(list) {
    list = (list || []).filter(function (e) {
      return e && (/^https:\/\//.test(e.url || "") || /^[A-Za-z][A-Za-z0-9_.:-]{0,120}$/.test(e.id || ""));
    });
    if (!list.length) return "";
    return '<ul class="ve-q-evidence">' + list.map(function (e) {
      if (e.url) return '<li><a href="' + esc(e.url) + '" target="_blank" rel="noopener noreferrer">' + esc(e.label || e.url) + "</a></li>";
      return '<li><button type="button" class="ve-linkbtn" data-open-el="' + esc(e.id) + '">' + esc(e.id) + "</button></li>";
    }).join("") + "</ul>";
  }
  function historyHtml(info) {
    var hist = info.history || [];
    if (!hist.length) return '<p class="ve-muted">' + esc(t("q_hist_none")) + "</p>";
    return '<ol class="ve-q-hist">' + hist.map(function (h) {
      var by = h.by || {}, op = h.op || "", body = [];
      if (op === "generated") {
        body.push(esc(t("qh_generated_text", { model: by.name || "–", run: by.run ? String(by.run).slice(0, 8) : "–" })));
        body.push('<span class="ve-muted">' + esc(t("q_prompt")) + " <code>" + esc(shortHash(h.prompt_hash)) + "</code>" +
          (h.recipe ? " · " + esc(h.recipe) : "") + "</span>");
        var o = h.original;
        if (o && (o.assumption || o.text)) {
          body.push('<span class="ve-q-orig"><span class="ve-muted">' + esc(t("qh_original", { lang: o.lang || "" })) + "</span> " +
            '<span lang="' + esc(o.lang || "") + '">' + esc(o.assumption || o.text) +
            (o.rationale ? " — " + esc(o.rationale) : "") + "</span></span>");
        }
      } else if (op === "normalise") {
        var pv = h.provenance || {};
        body.push('<span lang="en">' + esc(h.assumption_en || h.text_en || "") + "</span>");
        if (h.rationale_en) body.push('<span class="ve-muted">' + esc(t("q_ctx_rationale")) + "</span> " + '<span lang="en">' + esc(h.rationale_en) + "</span>");
        body.push('<span class="ve-muted">' + esc(t("qh_normalise_text", { model: pv.model || "–" })) + "</span>");
      } else if (h.origin === "derived") {
        if (op === "resolve") {
          body.push(esc(t("qh_unused_text")));
          (h.last_seen || []).forEach(function (ls, k) {
            var rb = (h.replaced_by || [])[k] || {};
            body.push('<span class="ve-muted">' + esc(t("qh_unused_prompts", { from: shortHash(ls.prompt_hash) || "–",
              to: rb.prompt_hash ? shortHash(rb.prompt_hash) : t("qh_fragment_gone") })) + "</span>");
          });
        } else if (op === "reappear") body.push(esc(t("qh_reappear_text")));
        else if (op === "continue") body.push(esc(t("qh_continue_text")));
        if (h.harvest) body.push('<span class="ve-muted">' + esc(t("qh_harvest", { id: h.harvest })) + "</span>");
      } else {
        if (h.outcome) body.push("<strong>" + esc(t("qo_" + h.outcome)) + "</strong>");
        if (h.explanation) body.push(esc(h.explanation));
        if (typeof h.assessment === "number") body.push('<span class="ve-muted">' + esc(t("qa_assessment")) + " " + esc(String(h.assessment)) + "</span>");
        if (h.text && h.text !== h.explanation) body.push(esc(h.text));
        if (h.reason && h.reason !== h.explanation) body.push('<span class="ve-muted">' + esc(t("q_reason", { r: h.reason })) + "</span>");
        if (h.evidence && h.evidence.length) body.push(evidenceLinks(h.evidence));
      }
      var roleLabel = h.role === "review" ? t("qa_review_head")
        : h.role === "curation" ? t("qby_" + (by.kind === "admin" ? "admin" : "curator")) : "";
      var handle = by.name && by.name !== "—" ? by.name : "";
      var who = roleLabel ? (handle ? t("qa_author", { role: roleLabel, handle: handle }) : roleLabel)
        : op === "generated" ? t("qby_guide") : h.origin === "derived" ? t("qby_harvest") : op === "normalise" ? t("qby_worker")
        : (by.name ? by.name + " (" + t("qby_" + (by.kind || "curator")) + ")" : t("qby_" + (by.kind || "curator")));
      var opLabel = h.role === "review" ? t("qa_review_op") : t("qh_" + op);
      var src = h.source && op !== "normalise" ? srcLink(h.source) : "";
      return '<li class="ve-q-ev ve-q-ev-' + esc(op) + (h.role === "review" ? " ve-q-ev-review" : "") + '"><div class="ve-q-evhead"><span class="ve-q-evop">' + esc(opLabel) +
        "</span>" + (h.at ? ' <time datetime="' + esc(h.at) + '">' + esc(fmtDate(h.at)) + "</time>" : "") +
        ' <span class="ve-muted">' + esc(who) + "</span>" + (src ? " · " + src : "") + "</div>" +
        (body.length ? '<div class="ve-q-evbody">' + body.join("<br>") + "</div>" : "") + "</li>";
    }).join("") + "</ol>";
  }
  function anchorHtml(a) {
    var label, kind;
    if (a.type === "fragment") {
      kind = t("qa_" + (a.subject_type || "fragment"));
      label = a.subject_type === "element" ? a.subject : t("qsub_" + a.subject_type, { name: a.subject });
    } else if (a.type === "element" || a.type === "pair") {
      kind = t("qa_element"); label = a.element_id || a.target_element;
    } else if (a.type === "snippet") {
      kind = t("qa_snippet"); label = a.snippet_id;
    } else { kind = t("qa_" + a.type); label = a.cluster || a.fragment || ""; }
    var links = [];
    if (a.page) links.push('<a class="ve-linkbtn ve-linkbtn-primary" href="' + esc(a.page) + '">' + esc(t("q_open_page")) + "</a>");
    var eid = a.type === "fragment" && a.subject_type === "element" ? a.subject : (a.element_id || a.target_element);
    if (eid) links.push('<button type="button" class="ve-linkbtn" data-open-el="' + esc(eid) + '">' + esc(t("q_in_el_browser")) + "</button>");
    var sid = a.snippet_id;
    if (sid) links.push('<a class="ve-linkbtn" href="' + esc(C.figureHref(ROOT, sid, stems("item"), LANG)) + '">' +
      esc(t(/^FIG-/.test(sid) ? "page_fig" : "page_snip")) + "</a>");
    var meta = [];
    if (a.platform) meta.push(esc(platLabel(a.platform)));
    if (a.module) meta.push(esc(a.module));
    if (a.releases && a.releases.length) meta.push(esc(a.releases.join(", ")));
    if (a.guide_kind) meta.push(esc(t("qgk_" + a.guide_kind)));
    if (a.recipe) meta.push(esc(a.recipe));
    if (a.prompt_hash) meta.push(esc(t("q_prompt")) + " <code>" + esc(shortHash(a.prompt_hash)) + "</code>");
    return '<li class="ve-q-anchor"><div><span class="ve-mini">' + esc(kind) + "</span> <strong>" + esc(label) + "</strong>" +
      (a.name ? ' <span class="ve-muted">' + esc(a.name) + "</span>" : "") + "</div>" +
      (meta.length ? '<div class="ve-cardmeta">' + meta.join('<span aria-hidden="true"> · </span>') + "</div>" : "") +
      (a.fragment ? '<div class="ve-cardmeta"><code>' + esc(a.fragment.replace(/^content\/ai\//, "")) + "</code></div>" : "") +
      (links.length ? '<div class="ve-cardlinks">' + links.join("") + "</div>" : "") + "</li>";
  }
  // Eintrag einer Frage (fragen-1203): Die Frage steht als lesbarer Fließtext oben, darunter worum es geht (Art,
  // Bezug, im Text erwähnte Verweise), ggf. Annahme und bisherige Antwort, dann das Eingabefeld für den KI-Dialog
  // (question-entry.js). Kennungen, Zeitstempel und technische Felder stehen eingeklappt in einer ruhigen Fußzeile.
  function questionReason(info) {
    var reason = info.status_reason;
    var repeated = reason && (info.history || []).some(function (h) {
      return h && (h.explanation === reason || h.reason === reason && h.explanation === h.reason);
    });
    return reason && (reason === info.explanation || repeated) ? "" : (reason || "");
  }
  function questionChips(info, reason) {
    var st = info.status || "";
    return '<span class="ve-mini ve-qk ve-qk-' + esc(info.kind) + '">' + esc(t("qk_" + info.kind)) + "</span>" +
      '<span class="ve-qstat ve-qst-' + esc(st) + '">' + esc(t("qs_" + st)) + "</span>" +
      (info.outcome ? '<span class="ve-mini ve-qoc">' + esc(t("qo_" + info.outcome)) + "</span>" : "") +
      (reason ? '<span class="ve-mini ve-qreason">' + esc(t("qr_" + reason) !== "qr_" + reason ? t("qr_" + reason) : reason) + "</span>" : "");
  }
  function questionMeta(info) {
    var st = info.status || "";
    var meta = [[t("lbl_q_id"), info.id], [t("f_qkind"), t("qk_" + info.kind)], [t("f_qstatus"), t("qs_" + st)]];
    if (info.platform) meta.push([t("lbl_plat"), platLabel(info.platform)]);
    if ((info.modules || []).length) meta.push([t("lbl_module"), info.modules.join(", ")]);
    meta.push([t("lbl_q_lang"), info.lang || "–"]);
    if (info.kind === "assumption") meta.push([t("lbl_q_asserted"), t(info.asserted ? "q_asserted_yes" : "q_asserted_no")]);
    if (info.lang !== "en" && !info.text_en) meta.push([t("q_en_label"), t("q_en_none")]);
    return '<dl class="ve-meta">' + meta.map(function (m) { return "<div><dt>" + esc(m[0]) + "</dt><dd>" + esc(m[1]) + "</dd></div>"; }).join("") + "</dl>";
  }
  function questionLeadHtml(info, reason) {
    var QC = info.case && window.VEQuestionCase;
    var helpKey = QC ? QC.helpKey(info) : "q_kind_help_" + info.kind;
    var help = t(helpKey);
    return '<div class="ve-vh ve-q-lead"><div class="ve-q-eyebrow"><h2 class="ve-q-head">' + esc(t("q_entry_head")) + "</h2>" +
      '<div class="ve-q-chips">' + questionChips(info, reason) + "</div></div>" +
      '<p class="ve-q-title ve-q-text" ' + (QC ? 'data-q-case dir="auto">' + QC.leadHtml(info, t, esc)
        : 'data-q-text dir="auto" lang="' + esc(info.lang || "") + '">' + esc(info.text)) + "</p>" +
      (info.lang !== "en" && info.text_en ? '<p class="ve-q-en" lang="en"><span class="ve-muted">EN:</span> ' + esc(info.text_en) + "</p>" : "") +
      (help !== helpKey ? '<p class="ve-q-kindhelp">' + esc(help) + "</p>" : "") + "</div>";
  }
  function questionAssumptionHtml(info) {
    if (info.kind !== "assumption") return "";
    return '<section class="ve-sect ve-q-assumption"><h3>' + esc(t("q_assumption_head")) + '</h3><p lang="' + esc(info.lang || "") + '">' +
      esc(info.assumption || "") + "</p>" + (info.rationale ? '<p class="ve-q-why" lang="' + esc(info.lang || "") + '"><span>' +
      esc(t("q_ctx_rationale")) + "</span> " + esc(info.rationale) + "</p>" : "") +
      '<p class="ve-muted ve-q-motto">' + esc(t("q_motto")) + "</p></section>";
  }
  function hasResult(info, reason) {
    return !!(info.outcome || info.explanation || (info.evidence || []).length || reason);
  }
  function unusedNoteHtml(info, reason) {
    if (reason !== "assumption_no_longer_used") return "";
    var at = info.resolved_by && info.resolved_by.at;
    return '<p class="ve-muted">' + esc(t("q_unused_note")) + (at ? " " + esc(t("q_since", { d: fmtDate(at) })) : "") + "</p>";
  }
  // Konzept F, F-16/F-17: die gefaltete Deutung des Kurators („Ergebnis: Deutung – Begründung – Rolle“).
  // Konzept F, F-16: „Ergebnis: Deutung – Begründung – Rolle“; Begründung und Ergebnisart folgen in questionResultHtml.
  function interpretationHtml(info) {
    if (!info.interpretation || !window.VEQuestionDecision) return "";
    var role = interpretationRole(info.history || []);
    return '<p class="ve-qi-result"><strong>' + esc(window.VEQuestionDecision.interpretationText(info.interpretation, t)) + "</strong>" +
      (role ? ' <span class="ve-muted">· ' + esc(role) + "</span>" : "") + "</p>";
  }
  // Rolle des letzten bindenden answer-Ereignisses (Kuration oder Verwaltung).
  function interpretationRole(hist) {
    var answers = hist.filter(isCurationAnswer);
    var last = answers[answers.length - 1];
    return last ? t(curationRoleKey(last.by)) : "";
  }
  function isCurationAnswer(h) {
    return h.op === "answer" && h.role === "curation";
  }
  function curationRoleKey(by) {
    return by && by.kind === "admin" ? "qby_admin" : "qby_curator";
  }
  function normNoteHtml(info) {
    if (info.status !== "answered" && info.status !== "resolved") return "";
    return '<p class="ve-q-normnote">' + esc(t("q_not_normative")) + "</p>";
  }
  function questionResultHtml(info, reason) {
    if (!hasResult(info, reason)) return "";
    return '<section class="ve-sect ve-q-result"><h3>' + esc(t("q_result_head")) + "</h3>" + interpretationHtml(info) +
      (info.outcome ? "<p><strong>" + esc(t("qo_" + info.outcome)) + "</strong></p>" : "") +
      (info.explanation ? "<p>" + esc(info.explanation) + "</p>" : "") +
      unusedNoteHtml(info, reason) + evidenceLinks(info.evidence) + normNoteHtml(info) + "</section>";
  }
  // Konzept F, F-17: „Mögliche Deutungen“ vor dem Vergleich (question-decision.js), Entscheidung für Kuratoren.
  function questionInterpHtml(info) {
    return info.case ? '<section class="ve-sect ve-qi" data-q-interp hidden></section>' : "";
  }
  function mountQuestionInterp(box, info) {
    var host = box.querySelector("[data-q-interp]");
    if (host && window.VEQuestionDecision) window.VEQuestionDecision.mountInterpretations(host, info, { t: t, lang: LANG, base: ROOT });
  }
  function mountQuestionDecision(info, role) {
    if (role) mountQuestionDecision.role = role;
    var host = ui.q && ui.q.vbody.querySelector("[data-q-interp]");
    if (!host || !window.VEQuestionDecision || (role !== "curator" && role !== "admin") || host.querySelector(".ve-qd")) return;
    host.hidden = false;
    window.VEQuestionDecision.mountDecision(host, info, { t: t, submit: handOffContribution, subject: contributionSubject });
  }
  function adoptInterpretation(text) {
    return window.VEQuestionDecision ? window.VEQuestionDecision.adopt(text) : false;
  }
  function questionContextHtml(info) {
    return '<section class="ve-sect ve-q-context"><h3>' + esc(t("q_refers_head")) + '</h3><ul class="ve-q-anchors">' +
      (info.anchors || []).map(anchorHtml).join("") + "</ul>" + (info.case ? '<div class="ve-qc-host" data-q-compare></div>' : "") +
      '<p class="ve-q-mentions" data-q-mentions hidden><span class="ve-q-mentions-label">' + esc(t("q_mentions")) + "</span> </p></section>";
  }
  function questionFootHtml(info) {
    var hist = info.history || [];
    return '<details class="ve-q-tech"><summary>' + esc(t("q_meta_head")) + "</summary>" + questionMeta(info) +
      (window.VEQuestionCase ? window.VEQuestionCase.techHtml(info, t, esc) : "") +
      (hist.length ? "" : '<p class="ve-muted ve-q-nohist">' + esc(t("q_hist_line", { x: t("q_hist_none") })) + "</p>") +
      "</details>" +
      '<div class="ve-links ve-q-foot"><button type="button" class="ve-linkbtn" data-act="copy">' + esc(t("copy_link")) + "</button>" +
      '<button type="button" class="ve-linkbtn" data-q-propose>' + esc(t("q_propose")) + '</button><span data-q-propose-note></span></div>';
  }
  function questionHtml(info) {
    var reason = questionReason(info);
    var hist = info.history || [];
    return questionLeadHtml(info, reason) + questionAssumptionHtml(info) + questionResultHtml(info, reason) +
      questionInterpHtml(info) + questionContextHtml(info) +
      '<section class="ve-sect ve-q-chat" data-q-chat></section>' +
      (hist.length ? '<section class="ve-sect ve-q-history"><h3>' + esc(t("q_history_head")) + "</h3>" + historyHtml(info) + "</section>" : "") +
      questionFootHtml(info);
  }
  // Verweise im Fragetext und in den Ankern verlinken, erwähnte Verweise nennen, KI-Dialog einhängen (question-entry.js).
  function anchorTarget(a) { return a.element_id || a.target_element || a.subject || a.snippet_id || ""; }
  function questionAssumed(info) {
    var on = info.kind === "assumption";
    return { assumption: on ? info.assumption || "" : "", rationale: on ? info.rationale || "" : "" };
  }
  function questionEntryInput(info) {
    var anchors = (info.anchors || []).map(anchorTarget).filter(Boolean);
    var assumed = questionAssumed(info);
    return {
      id: info.id, text: info.text || "", kind: t("qk_" + info.kind), status: t("qs_" + info.status),
      platform: info.platform ? platLabel(info.platform) : "", modules: info.modules || [], anchors: anchors,
      assumption: assumed.assumption, rationale: assumed.rationale, explanation: info.explanation || "",
      source: t("q_ctx_source_explorer"), recordId: anchors.map(QE.recordIdOf).filter(Boolean)[0] || "",
      universe: info.platform || "", release: selectedRelease() || ""
    };
  }
  function questionMentions(box, info, opts) {
    var host = box.querySelector("[data-q-mentions]");
    var refs = QE.refsOf(info.text || "");
    if (!host || !refs.length) return;
    refs.forEach(function (r, k) {
      if (k) host.appendChild(document.createTextNode(", "));
      var span = document.createElement("span");
      QE.renderText(span, r.t === "req" ? r.id : r.doc, opts);
      host.appendChild(span.firstChild || span);
    });
    host.hidden = false;
  }
  var QE = null;
  // Konzept F, F-8: Releasevergleich eines Lückenfalls (question-compare.js) im Kasten „Bezieht sich auf“.
  function mountQuestionCompare(box, info) {
    var host = box.querySelector("[data-q-compare]");
    if (!host || !window.VEQuestionCompare) return null;
    return window.VEQuestionCompare.mount(host, info, questionCompareDeps());
  }
  // Konzept F, F-10: Kontext der Frage als Einträge mit Abzeichen (question-context.js), Antwort in der Seitensprache.
  function questionContext(info, compare, block) {
    if (!window.VEQuestionContext || !window.ContextBadges) return null;
    return window.VEQuestionContext.create(info, compare, { t: t, lang: LANG, budget: 12000, block: block });
  }
  function enhanceQuestion(box, info) {
    configureRefWindow();
    QE = window.VEQuestionEntry || null;
    if (!QE) return;
    var opts = { t: t, release: selectedRelease() || "" };
    var text = box.querySelector("[data-q-text]");
    if (text) QE.renderText(text, info.text || "", opts);
    box.querySelectorAll(".ve-q-anchor strong").forEach(function (s) { QE.renderText(s, s.textContent, opts); });
    questionMentions(box, info, opts);
    QE.loadDocIndex(ROOT).then(function (idx) { if (idx && box.isConnected) QE.upgradeDocLinks(box, idx); });
    mountQuestionInterp(box, info);
    var compare = mountQuestionCompare(box, info);
    var host = box.querySelector("[data-q-chat]");
    if (!host) return;
    var q = questionEntryInput(info);
    var block = QE.contextBlock(q, t);
    QE.mountChat(host, { qid: info.id, t: t, block: block, question: q, recordId: q.recordId, release: opts.release,
      context: questionContext(info, compare, block), onAdopt: info.case ? adoptInterpretation : null });
  }
  function renderQuestion(box, info) {
    box.innerHTML = questionHtml(info);
    enhanceQuestion(box, info);
  }
  function configureRefWindow() {
    if (!window.RefWindow || configureRefWindow.done) return;
    configureRefWindow.done = true;
    window.RefWindow.configure({ labels: { undock: t("rw_undock"), close: t("close"), move: t("rw_move"),
                                           dialog: t("rw_dialog"), blocked: t("rw_blocked") } });
  }

  // ------------------------------------------------------------------ Layout
  function layout() {
    var tab = state.tab, r = ui[tab];
    if (!r || tab === "doc") return;
    var md = r.md;
    var top = md.getBoundingClientRect().top + window.scrollY;
    var h = Math.max(420, window.innerHeight - top - 16);
    app.style.setProperty("--ve-md-h", h + "px");
    r.vlist.render();
  }
  window.addEventListener("resize", function () {
    layout();
    [EL.rev, FR.ctl, SR.ctl].forEach(function (c) { if (c) c.redraw(); });
    TABS.forEach(function (tab) { if (ui[tab]) setDetailMode(tab, !!selectedKey(tab) && narrowMQ.matches); });
  });
  document.addEventListener("keydown", function (e) {
    if (state.tab === "q" && (e.key === "j" || e.key === "k" || e.key === "c" || e.key === "r") && !e.metaKey && !e.ctrlKey && !e.altKey) {
      var typing = e.target && e.target.closest && e.target.closest("input, textarea, select, [contenteditable]");
      if (!typing) {
        if (e.key === "j" || e.key === "k") { e.preventDefault(); qaStep(e.key === "j" ? 1 : -1); return; }
        e.preventDefault();
        qaArm(e.key === "c" ? "confirm" : "refute");
        return;
      }
    }
    if (e.key === "Escape") {
      var r = ui[state.tab];
      if (r && r.panel.classList.contains("facets-open")) { setFacetsOpen(state.tab, false); r.ftoggle.focus(); }
    }
  });

  // ------------------------------------------------------------------ Dokumente (elements.json doclist)
  /**
   * Document-tab URL grammar (query string of the explorer URL, versions.html).
   * Other pages deep-link with these parameters; values are raw payload strings.
   *
   *   tab=doc
   *   doc_release=<value>(|<value>)*
   *   doc_platform=<value>(|<value>)*
   *   doc_arch=<value>(|<value>)*
   *   doc_web=<value>(|<value>)*
   *   doc_wg=<value>(|<value>)*
   *   doc_q=<free text matched against title and file_name>
   *   doc_link=<kind>:<id>   kind is module, cluster or universe; id may contain colons; split on the first colon only; keep rows whose links contain that kind and id
 *   doc_sort=<column>.<asc|desc>
 *   doc_group=<facet>
 *   hn=<node-id>     hierarchy node inside the doc tab; not the evidence view parameter
 *   hr=<release>     release of that node
 *   rd=<doc-stem>    reading view of a document (static/lesesicht.js); hn is then a unit SU-…
 *   rc=<chapter>     chapter of the reading view: first part of number_path, "front" without one
 *   hq=<req-id>      requirement highlighted in unit hn
 *   hs=<unit>~<n>    sentence in focus (reading view) or statement ST-… (hierarchy)
 *   hz=<row>~<key>   table row of unit hn to focus once (reading view, links from the ontology evidence): row index
 *                    of the chain (order_key) and FNV-1a 32 key of the row wording (lesesicht-kern.js findRow)
 *
   * column ::= title | file_name | release | platform | doc_type
   *          | architecture_element | web_doc_type | working_group | in_cache | links
   * facet  ::= release | platform | architecture_element | web_doc_type | working_group
   *
   * Multi-value filters join raw facet values with "|". Absent parameters are omitted.
   * doc_group is omitted when the select is "none". doc_sort is omitted until a column
   * header has been chosen. The site value consisting of three hyphens is stored raw
   * and displayed only through the i18n key doc_unassigned.
   */
  var DOC_PAGE_SIZE = 100;
  var DOC_COLS = ["title", "file_name", "release", "platform", "doc_type", "architecture_element", "web_doc_type", "working_group", "in_cache", "links"];
  // Anzeige (Feedback 03.12.: Liste 2.900 px breit): je Spalte ein Feld oder ein Paar übereinander. DOC_COLS bleibt
  // Grammatik der Sortierung (doc_sort); alle zehn Felder und Sortierknöpfe bleiben sichtbar.
  var DOC_VIEW = [["title", "file_name"], ["release", "platform"], ["doc_type", "web_doc_type"], ["working_group", "in_cache"],
    ["architecture_element"], ["links"]];
  var DOC_FACETS = ["release", "platform", "architecture_element", "web_doc_type", "working_group"];
  var DOC_FILTER_PARAM = { release: "doc_release", platform: "doc_platform", architecture_element: "doc_arch", web_doc_type: "doc_web", working_group: "doc_wg" };
  var DOC_UNASSIGNED = "---";
  var docState = { filters: {}, q: "", linkRaw: "", linkKind: "", linkId: "", sortCol: "", sortDir: "", group: "", shown: DOC_PAGE_SIZE, collapsed: {} };
  DOC_FACETS.forEach(function (k) { docState.filters[k] = []; });
  var docPayload = null;
  var docLoad = null;

  function docPanelShell() {
    return '<section class="ve-panel ve-doc-panel" id="ve-panel-doc" role="tabpanel" aria-labelledby="ve-tab-doc" hidden>' +
      '<div class="ve-doc-toolbar" data-doc="toolbar"></div>' +
      '<p class="ve-doc-gap" data-doc="gap" hidden></p>' +
      '<p class="ve-doc-count" data-doc="count"></p>' +
      '<p class="ve-doc-groupnote" data-doc="groupnote" hidden></p>' +
      '<div class="ve-doc-scroll" data-doc="scroll"><table class="ve-doc-table"><thead data-doc="head"></thead><tbody data-doc="body"></tbody></table></div>' +
      '<button type="button" class="ve-btn ve-doc-more" data-doc="more" hidden></button>' +
      '<div id="ve-hierarchy" data-doc="hierarchy"></div>' +
      '<div class="ve-rd-host" data-doc="reading" hidden></div>' +
      "</section>";
  }

  var HIER_LEVELS = ["document", "maxi", "meso", "mini", "micro"];
  var HIER_FRAGMENT = { document: 1, maxi: 1, meso: 1 };
  var HIER_INDEX_PATH = "versions/explorer/hierarchy/index.json";
  var HIER_SHARD_DIR = "versions/explorer/hierarchy/doc/";
  // Fragmente (<id>.html) und Aussagen-Shards (<id>.st.json) liegen gruppiert je Dokument in einer
  // kshard-Familie (explorer_hierarchy.PACK_DIR); die Lage je Name nennt der Dokument-Shard (pack, packs).
  var HIER_PACK_DIR = "versions/explorer/hierarchy/packs/";
  var hierPackFamily = null;
  var hierPayload = null;
  var hierLoad = null;
  var hierSeq = 0;
  var hierShard = null;
  var hierShardKey = "";
  var hierShardLoad = null;
  var hierShardSeq = 0;
  var hierSeekFor = "";
  var hierSeekMiss = {};
  function frozenI18nIndexUrl() {
    var F = window.FigureImages;
    var base = F && typeof F.service === "function" ? String(F.service() || "") : "";
    if (!base) return "";
    return base.replace(/\/+$/, "") + "/snippets/store/i18n/index.json";
  }

  function hierarchyRows() {
    var levels = (hierShard && hierShard.levels) || {};
    var out = [];
    HIER_LEVELS.forEach(function (level) {
      var nodes = levels[level] && levels[level].nodes;
      if (!Array.isArray(nodes)) return;
      nodes.forEach(function (row) { if (row && row.id) out.push(row); });
    });
    return out;
  }

  function hierarchyDocLabel(row) {
    var docs = (hierPayload && hierPayload.documents) || [];
    for (var i = 0; i < docs.length; i++) {
      var doc = docs[i];
      if (doc && doc.id === row.id && doc.release === row.release && doc.doc_id) return String(doc.doc_id);
    }
    return "";
  }

  function hierarchyDocumentName(row) {
    var cur = row;
    var guard = 0;
    while (cur && cur.level !== "document" && guard++ < 6) {
      if (!cur.parent) return "";
      var parentId = cur.parent;
      var release = cur.release;
      var next = hierarchyRows().filter(function (item) { return item.id === parentId && item.release === release; });
      if (next.length !== 1) return "";
      cur = next[0];
    }
    if (!cur || cur.level !== "document") return "";
    return hierarchyDocLabel(cur);
  }

  // Lücken der Hierarchie (Schwellwerte, Größenlimit, Plaketten, Einheitenspeicher …) sind Betriebsangaben,
  // keine Leseinhalte: verborgene, benannte Marken (E7), nie ein sichtbarer „Daten fehlen“-Satz.
  function hierarchyGapsHtml(gaps) {
    if (!Array.isArray(gaps) || !gaps.length) return "";
    var html = "";
    gaps.forEach(function (gap) {
      if (!gap || typeof gap !== "object") return;
      html += hiddenGapHtml("hierarchy:" + String(gap.name || gap.id || "gap"));
    });
    return html;
  }

  // Herkunftszeile einer Hierarchiezeile: vorhandene Angaben sichtbar, fehlende (Dokument, Release, Seite, Snippet)
  // nur als verborgene, benannte Marken (E7) statt „Daten fehlen: page“ in jeder Zeile (Gesamtprobe 02.12.).
  function hierarchyProvenance(row) {
    var page = row.provenance && Object.prototype.hasOwnProperty.call(row.provenance, "page") ? row.provenance.page : null;
    var sid = typeof row.explorer_snippet_id === "string" ? row.explorer_snippet_id : "";
    var fields = [["doc_id", hierarchyDocumentName(row)], ["release", row.release],
      ["page", page == null ? "" : [].concat(page).map(String).join(", ")], ["explorer_snippet_id", sid]];
    var bits = fields.filter(function (f) { return f[1]; }).map(function (f) { return f[1]; });
    var marks = fields.filter(function (f) { return !f[1]; }).map(function (f) { return hiddenGapHtml("hierarchy:" + f[0]); });
    var html = '<p class="ve-cardmeta">' + esc(bits.join(" · ")) + marks.join("");
    if (sid) {
      var stem = C.fileStem(sid, stems("item"));
      var entityHref = C.snippetEntityHref(ROOT, sid, stems("item"), LANG);
      html += ' <a class="ve-linkbtn" href="' + esc(entityHref) + '">' + esc(sid) + "</a>";
      html += ' <a class="ve-linkbtn" href="' + esc(entityHref) + '">' + esc(stem + ".html") + "</a>";
    }
    return html + "</p>";
  }

  // Dokumentliste der Hierarchie: je Dokument eine Zeile mit dem neuesten Release, ältere Fassungen
  // eingeklappt (Vollbau 01.12.: 4.121 Knöpfe, beginnend mit R2.1.20).
  function hierarchyDocListHtml(documents) {
    var docs = Array.isArray(documents) ? documents : [];
    var byId = {}, order = [];
    docs.forEach(function (doc) {
      if (!doc || !doc.id) return;
      if (!byId[doc.id]) { byId[doc.id] = []; order.push(doc.id); }
      byId[doc.id].push(doc.release || "");
    });
    var html = "";
    order.forEach(function (id) {
      var rels = C.sortReleases(byId[id]).reverse();
      if (byId[id].indexOf("") >= 0 && rels.indexOf("") < 0) rels.push("");
      html += '<div class="ve-hier-doc">' + hierarchyOpenButton({ id: id, level: "document", release: rels[0] || "" });
      if (rels.length > 1) {
        html += '<details class="ve-hier-older"><summary>' + esc(t("hier_older_n", { n: rels.length - 1 })) + "</summary>";
        rels.slice(1).forEach(function (rel) { html += hierarchyOpenButton({ id: id, level: "document", release: rel }); });
        html += "</details>";
      }
      html += "</div>";
    });
    return html;
  }

  function hierarchyOpenButton(row) {
    var name = row.level === "document" ? (hierarchyDocLabel(row) || row.id) : row.id;
    var label = name + (row.release ? " · " + row.release : "");
    return '<button type="button" class="ve-btn" data-hn-open="' + esc(row.id) + '" data-hr-open="' + esc(row.release || "") + '">' + esc(label) + "</button>";
  }

  function hierarchyChildRows(row) {
    var ids = Array.isArray(row.children) ? row.children : [];
    var out = [];
    ids.forEach(function (id) {
      var same = hierarchyRows().filter(function (item) { return item.id === id && item.release === row.release; });
      if (!same.length) {
        // Keine Zeile in dieser Fassung. Zeilen anderer Fassungen werden nicht als Kinder gezeigt.
        out.push({
          id: id,
          missing: true,
          release: row.release,
          level: "",
          gap: "children " + id,
          text: "Kind " + id + " fehlt in dieser Fassung"
        });
        return;
      }
      same.forEach(function (hit) { out.push(hit); });
    });
    return out;
  }

  function hierarchyChain(row) {
    var chain = [row];
    var cur = row;
    var guard = 0;
    while (cur && cur.parent && guard++ < 6) {
      var parentId = cur.parent;
      var release = cur.release;
      var hits = hierarchyRows().filter(function (item) { return item.id === parentId && item.release === release; });
      if (hits.length !== 1) break;
      cur = hits[0];
      chain.unshift(cur);
    }
    return chain;
  }

  function hierarchyCrumbHtml(row) {
    var html = '<p class="ve-muted"><button type="button" class="ve-btn" data-hn-open="" data-hr-open="">' + esc(t("tab_doc")) + "</button>";
    if (!row) return html + "</p>";
    hierarchyChain(row).forEach(function (item, index, chain) {
      html += " · ";
      if (index === chain.length - 1) html += esc(item.id);
      else html += '<button type="button" class="ve-btn" data-hn-open="' + esc(item.id) + '" data-hr-open="' + esc(item.release || "") + '">' + esc(item.id) + "</button>";
    });
    return html + "</p>";
  }

  // Verweis der Dokumentansicht in die Kategorie „Änderungssätze“ (Zahl aus dem Dokument-Shard, wenn er sie nennt).
  function docChangesetsLinkHtml() {
    var docId = hierShard && typeof hierShard.doc_id === "string" ? hierShard.doc_id : "";
    if (!docId) return "";
    var n = Array.isArray(hierShard.changesets) ? hierShard.changesets.length : null;
    return '<p class="ve-doc-cs"><a class="ve-btn" data-goto-cs="' + esc(docId) + '" href="' +
      esc(window.location.pathname + C.mergeExtra("", "cs", { cs: { cdoc: docId } })) + '">' +
      esc(n == null ? t("cs_doc_link") : t("cs_doc_link_n", { n: n })) + "</a></p>";
  }

  function hierarchySelection() {
    if (!state.hn) return { kind: "list" };
    if (!hierPayload || hierPayload.status === "gap") return { kind: "gap" };
    if (hierPayload.state === "not_proven") return { kind: "not_proven" };
    var allRows = hierarchyRows();
    var rows = allRows.filter(function (row) { return row.id === state.hn; });
    if (!rows.length) {
      var sp = C.splitPartId(state.hn);
      if (sp) {
        rows = allRows.filter(function (row) {
          return row.id === sp.unitId || row.explorer_snippet_id === sp.unitId;
        });
      }
    }
    if (!rows.length) return { kind: "missing" };
    if (state.hr) {
      var hit = rows.filter(function (row) { return row.release === state.hr; });
      if (hit.length === 1) return { kind: "node", row: hit[0] };
      if (!hit.length) return { kind: "missing" };
      return { kind: "choose", rows: hit };
    }
    if (rows.length === 1) return { kind: "node", row: rows[0] };
    return { kind: "choose", rows: rows };
  }

  function snippetIdForBox(el) {
    var host = el.getAttribute("data-host") || "";
    if (!host && el.classList && el.classList.contains("mini")) host = el.getAttribute("data-id") || "";
    if (!host) return "";
    var plainHost = host.replace(/@[^@#]+(?:#\d+)?$/, "");
    var rows = hierarchyRows().filter(function (row) { return row.id === plainHost && (!state.hr || row.release === state.hr); });
    if (rows.length !== 1) return "";
    return typeof rows[0].explorer_snippet_id === "string" ? rows[0].explorer_snippet_id : "";
  }

  function applyHierarchyTooltips(container, only) {
    if (!container || LANG === C.SPEC_TEXT_SOURCE_LANG) return;
    var boxes = container.querySelectorAll("figure.ve-snipbig[data-host], article.mini");
    if (!boxes.length) return;
    var pending = [];
    Array.prototype.forEach.call(boxes, function (el) {
      if (only && el !== only) return;
      // Aussagen tragen die schwebende Box. Der title-Tooltip bleibt nur ohne Aussage.
      if (!only && el.getAttribute && el.getAttribute("data-st")) return;
      if (el.querySelector && el.querySelector(".ve-st-hit")) return;
      pending.push(el);
    });
    if (!pending.length) return;
    var base = window.FigureImages && typeof window.FigureImages.service === "function" ? window.FigureImages.service() : "";
    if (!base || typeof window.FrozenStore !== "function") return;
    var store = new window.FrozenStore({
      base: base,
      token: function () {
        var A = window.AiAccess;
        if (!A || typeof A.idToken !== "function") return Promise.resolve(null);
        return Promise.resolve(A.idToken(false)).catch(function () { return null; });
      }
    });
    store.index("i18n").then(function (index) {
      if (!index || !index.i18n || !index.i18n.loc) return;
      pending.forEach(function (el) {
        if (el.querySelector && el.querySelector(".ve-st-hit")) return;
        var sid = snippetIdForBox(el);
        if (!sid) return;
        var prefix = LANG + "|" + sid + "|";
        var keys = Object.keys(index.i18n.loc).filter(function (key) { return key.indexOf(prefix) === 0; });
        if (keys.length !== 1) return;
        var fp = keys[0].slice(prefix.length);
        if (!fp) return;
        store.i18nRecord(LANG, sid, fp).then(function (text) {
          if (!text || typeof text !== "string") return;
          if (el.querySelector && el.querySelector(".ve-st-hit")) return;
          var shown = C.frozenI18nText(text);
          if (shown) el.setAttribute("title", shown);
        }).catch(function () { /* missing pack: no tooltip, no error */ });
      });
    }).catch(function () { /* missing index: no tooltip, no error */ });
  }

  var stShardCache = {};
  var stStore = null;
  var stMode = "";
  var stTrigger = null;
  var stIgnoreFocus = false;
  var stTimer = null;
  var stLeaveTimer = null;
  var stSeq = 0;
  var stPointer = "";
  var stPoint = null;

  function statementStore() {
    var base = window.FigureImages && typeof window.FigureImages.service === "function" ? window.FigureImages.service() : "";
    if (!base || typeof window.FrozenStore !== "function") return null;
    if (stStore && stStore.base === base) return stStore;
    stStore = new window.FrozenStore({
      base: base,
      token: function () {
        var A = window.AiAccess;
        if (!A || typeof A.idToken !== "function") return Promise.resolve(null);
        return Promise.resolve(A.idToken(false)).catch(function () { return null; });
      }
    });
    return stStore;
  }

  function hierPacks() {
    var api = typeof window !== "undefined" ? window.KShard : null;
    if (!api || typeof api.open !== "function") return null;
    if (!hierPackFamily) hierPackFamily = api.open(ROOT + HIER_PACK_DIR);
    return hierPackFamily;
  }

  // Text eines Hierarchie-Eintrags: {text} oder {gap: Name}. Mit packs im Dokument-Shard über KShard.atText an der
  // Lage aus pack; ohne Lage, ohne kshard.js oder ohne DecompressionStream (Safari < 16.4) eine benannte Lücke.
  // Ein Dokument-Shard ohne packs ist die frühere Form mit Einzeldateien neben dem Index.
  function fetchHierarchyEntry(name) {
    var shard = hierShard;
    if (shard && Array.isArray(shard.packs)) {
      var pack = shard.pack && Object.prototype.hasOwnProperty.call(shard.pack, name) ? shard.pack[name] : null;
      var file = pack && Array.isArray(pack) ? shard.packs[pack[0]] : null;
      if (!file) return Promise.resolve({ gap: name });
      var family = hierPacks();
      if (!family) return Promise.resolve({ gap: "kshard.js" });
      return family.atText(file, pack[1], pack[2]).then(function (text) {
        return { text: text };
      }, function (err) {
        return { gap: err && err.gap === "decompression_stream" ? "DecompressionStream" : name };
      });
    }
    return fetch(ROOT + "versions/explorer/hierarchy/" + encodeURIComponent(name)).then(function (res) {
      if (!res.ok) return { gap: name };
      return res.text().then(function (text) { return { text: text }; });
    }).catch(function () { return { gap: name }; });
  }

  function fetchStatementShard(name) {
    if (!name) return Promise.resolve({ gap: "data-st" });
    if (stShardCache[name]) return stShardCache[name];
    stShardCache[name] = fetchHierarchyEntry(name).then(function (entry) {
      if (entry.gap) return { gap: entry.gap };
      var data = null;
      try { data = JSON.parse(entry.text); } catch (e) { return { gap: name }; }
      if (!data || data.schema !== "statement-regions@1") return { gap: name };
      return data;
    });
    return stShardCache[name];
  }

  function percentOf(el) {
    function num(value) {
      var match = /^(-?[\d.]+)%$/.exec(String(value || "").trim());
      return match ? parseFloat(match[1]) : NaN;
    }
    return { left: num(el.style.left), top: num(el.style.top), width: num(el.style.width), height: num(el.style.height) };
  }

  function memberBoxes(figure, members) {
    var want = {};
    (members || []).forEach(function (id) { if (id) want[id] = 1; });
    var found = [];
    figure.querySelectorAll(".ve-wordbox[data-node]").forEach(function (el) {
      if (want[el.getAttribute("data-node")]) found.push(el);
    });
    return found;
  }

  function contextValue(raw) {
    if (typeof raw === "string" && raw) return { text: raw, source_fp: "" };
    if (raw && typeof raw === "object" && typeof raw.text === "string" && raw.text) {
      return { text: raw.text, source_fp: typeof raw.source_fp === "string" ? raw.source_fp : "" };
    }
    return null;
  }

  function contextBits(entry) {
    var ctx = entry && entry.context;
    if (!ctx || typeof ctx !== "object") return null;
    var parts = [];
    ["chapter", "table", "row", "column"].forEach(function (key) {
      var item = contextValue(ctx[key]);
      if (item) parts.push({ key: key, text: item.text, source_fp: item.source_fp });
    });
    var byKey = {};
    var head = [];
    var column = "";
    parts.forEach(function (part) {
      byKey[part.key] = part.text;
      if (part.key === "column") column = part.text;
      else head.push(part.text);
    });
    var line = head.join(" › ");
    if (column) line = line ? line + " · " + column : column;
    return {
      line: line,
      table: byKey.table || "",
      row: byKey.row || "",
      chapter: byKey.chapter || "",
      parts: parts
    };
  }

  function shortWording(text) {
    var value = typeof text === "string" ? text : "";
    if (value.length <= 80) return value;
    return value.slice(0, 79) + "…";
  }

  function regionLabel(entry) {
    var bits = contextBits(entry);
    var line = bits && bits.line ? bits.line : "";
    var text = shortWording(entry && entry.text);
    if (line && text) return line + ": " + text;
    return text || line || (entry && entry.id) || "";
  }

  function ensureStBox() {
    var box = document.getElementById("ve-st-box");
    if (box) return box;
    box = document.createElement("section");
    box.id = "ve-st-box";
    box.className = "ve-st-box";
    box.hidden = true;
    box.setAttribute("role", "tooltip");
    var host = document.getElementById("ve-app") || document.body;
    host.appendChild(box);
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "Escape" || box.hidden) return;
      var trigger = stTrigger;
      closeStBox({ restore: false, keepHs: false });
      if (trigger && typeof trigger.focus === "function") {
        stIgnoreFocus = true;
        try { trigger.focus(); } finally { stIgnoreFocus = false; }
      }
    });
    document.addEventListener("pointerdown", function (ev) {
      stPointer = ev.pointerType || "";
      if (box.hidden) return;
      var target = ev.target;
      if (target && (box.contains(target) || (stTrigger && stTrigger.contains && stTrigger.contains(target)))) return;
      closeStBox({ restore: false, keepHs: false });
    }, true);
    box.addEventListener("pointerenter", function () {
      if (stLeaveTimer) { clearTimeout(stLeaveTimer); stLeaveTimer = null; }
    });
    // Tab läuft durch die Links des Tooltips; nach dem letzten (Umschalt+Tab vor dem ersten) zurück zum Rahmen.
    box.addEventListener("keydown", function (ev) {
      if (ev.key !== "Tab" || !stTrigger) return;
      var links = Array.prototype.slice.call(box.querySelectorAll("a[href]"));
      if (!links.length) return;
      var at = links.indexOf(document.activeElement);
      if ((ev.shiftKey && at <= 0) || (!ev.shiftKey && at === links.length - 1)) {
        ev.preventDefault();
        var trigger = stTrigger;
        stIgnoreFocus = true;
        try { trigger.focus(); } finally { stIgnoreFocus = false; }
      }
    });
    box.addEventListener("focusout", function (ev) {
      var next = ev.relatedTarget;
      if (!next || box.contains(next) || stMode === "pin") return;
      if (stTrigger && next === stTrigger) return;
      closeStBox({ keepHs: true });
    });
    box.addEventListener("pointerleave", function () {
      if (stMode !== "hover") return;
      scheduleStLeave();
    });
    window.addEventListener("resize", function () {
      if (!box.hidden && stTrigger) placeStBox(stTrigger);
    });
    return box;
  }

  function closeStBox(opts) {
    opts = opts || {};
    if (stTimer) { clearTimeout(stTimer); stTimer = null; }
    if (stLeaveTimer) { clearTimeout(stLeaveTimer); stLeaveTimer = null; }
    stSeq += 1;
    var box = document.getElementById("ve-st-box");
    if (box) {
      box.hidden = true;
      box.setAttribute("role", "tooltip");
      box.removeAttribute("aria-modal");
    }
    if (stTrigger) {
      stTrigger.setAttribute("aria-expanded", "false");
      stTrigger.removeAttribute("aria-describedby");
    }
    stMode = "";
    stTrigger = null;
    if (!opts.keepHs && state.hs && state.tab === "doc") {
      state.hs = "";
      commit(false);
    }
  }

  function placeStBox(anchor) {
    var box = ensureStBox();
    var width = window.innerWidth || 0;
    box.hidden = false;
    if (width <= 640) {
      box.classList.add("is-docked");
      box.style.left = "0px";
      box.style.top = "auto";
      box.style.right = "0px";
      box.style.bottom = "0px";
      box.style.width = "100%";
      return;
    }
    box.classList.remove("is-docked");
    box.style.right = "auto";
    box.style.bottom = "auto";
    box.style.width = "min(28rem, calc(100vw - 2rem))";
    var rect = anchor.getBoundingClientRect();
    var bounds = box.getBoundingClientRect();
    var viewW = window.innerWidth;
    var viewH = window.innerHeight;
    var left = Math.min(Math.max(8, rect.left), Math.max(8, viewW - bounds.width - 8));
    var top = rect.bottom + 8;
    if (top + bounds.height > viewH - 8) top = rect.top - bounds.height - 8;
    if (top < 8) top = 8;
    box.style.left = left + "px";
    box.style.top = top + "px";
  }

  function scheduleStLeave() {
    if (stLeaveTimer) clearTimeout(stLeaveTimer);
    stLeaveTimer = setTimeout(function () {
      stLeaveTimer = null;
      if (stMode === "hover") closeStBox({ keepHs: true });
    }, 80);
  }

  function textInContext(bits, shown) {
    if (!bits) return "";
    var wording = typeof shown === "string" ? shown : "";
    if (!wording) return "";
    if (!(bits.table || bits.row)) return "";
    if (bits.chapter && bits.row) return bits.chapter + " – " + bits.row + ": " + wording;
    if (bits.row) return bits.row + ": " + wording;
    if (bits.table) return bits.table + ": " + wording;
    return "";
  }

  // Herkunft einer Aussage: Dokument, Release, Seite und Einheit des Ausschnitts, auf dem ihr Rahmen liegt.
  function stProvenanceHtml(button, docId) {
    var figure = button._stFigure || (button.closest ? button.closest("figure.ve-snipbig") : null);
    var bits = [];
    if (docId) bits.push(esc(docId));
    var release = figure ? figure.getAttribute("data-release") || "" : "";
    if (release) bits.push(esc(release));
    var page = figure ? figure.getAttribute("data-page") || "" : "";
    if (page) bits.push(esc(t("st_box_page", { page: page })));
    var unit = figure ? figure.getAttribute("data-unit") || plainHost(figure.getAttribute("data-host")) : "";
    if (unit) bits.push("<code>" + esc(unit) + "</code>");
    if (!bits.length) return "";
    return '<p class="ve-st-prov">' + esc(t("st_box_provenance")) + ": " + bits.join(" · ") + "</p>";
  }

  // Verknüpfte Elemente: das Element, dessen Blatt die Aussage führt (el= im Aussagen-Link).
  function stElementsHtml(entry) {
    var links = entry && entry.links && typeof entry.links === "object" ? entry.links : {};
    var sheet = typeof links.sheet === "string" ? links.sheet : "";
    var query = sheet.indexOf("?") >= 0 ? sheet.slice(sheet.indexOf("?") + 1).split("#")[0] : "";
    var el = "";
    try { el = (new URLSearchParams(query).get("el") || "").trim(); } catch (e) { el = ""; }
    var label = esc(t("st_box_elements"));
    if (!el) return '<p class="ve-st-els">' + label + ": " + esc(t("doc_gap_field", { field: "el" })) + "</p>";
    return '<p class="ve-st-els">' + label + ': <a href="' + esc("versions.html?id=" + encodeURIComponent(el)) + '">' +
      esc(el) + "</a></p>";
  }

  function fillStBox(button, seq) {
    var box = ensureStBox();
    var entry = button._stEntry || {};
    var docId = button._stDoc || "";
    var source = typeof entry.text === "string" ? entry.text : "";
    var sourceLang = typeof entry.lang === "string" && entry.lang ? entry.lang : C.SPEC_TEXT_SOURCE_LANG;
    var bits = contextBits(entry);
    var gaps = [];
    (entry.gaps || []).forEach(function (gap) {
      if (typeof gap === "string" && gap && gaps.indexOf(gap) < 0) gaps.push(gap);
    });
    var placeholder = button.getAttribute("data-st-gap") || "";
    var sameLanguage = LANG === sourceLang || LANG === C.SPEC_TEXT_SOURCE_LANG;
    var ctxParts = (bits && bits.parts) || [];
    var labelShown = ctxParts.map(function (part) { return part.text; });
    var labelMark = ctxParts.map(function () { return !sameLanguage; });
    var wordShown = source;
    var wordMark = !sameLanguage;
    function shownContext() {
      var found = { chapter: "", table: "", row: "", column: "" };
      ctxParts.forEach(function (part, index) { found[part.key] = labelShown[index] || ""; });
      return found;
    }
    function contextLineHtml() {
      if (!ctxParts.length) return "";
      var head = [];
      var column = "";
      ctxParts.forEach(function (part, index) {
        var text = labelShown[index] || "";
        var piece = labelMark[index] ? '<span class="ve-untranslated">' + esc(text) + "</span>" : esc(text);
        if (part.key === "column") column = piece;
        else head.push(piece);
      });
      var line = head.join(" › ");
      if (column) line = line ? line + " · " + column : column;
      return line;
    }
    function draw(shown, untranslated) {
      if (seq !== stSeq) return;
      if (typeof shown === "string") wordShown = shown;
      wordMark = !!untranslated;
      var wordClass = "ve-st-word" + (wordMark ? " ve-untranslated" : "");
      var head = '<code>' + esc(entry.id || "") + "</code>";
      if (typeof entry.kind === "string" && entry.kind) head += " · " + esc(t("st_box_kind", { kind: entry.kind }));
      var region = button.getAttribute("data-region") || "";
      if (region === "whole-snapshot") head += " · " + esc(te("maxi_whole"));
      var html = '<p class="ve-st-head">' + head + "</p>";
      html += '<p class="' + wordClass + '">' + (wordShown ? esc(wordShown) : esc(t("doc_gap_field", { field: "text" }))) + "</p>";
      if (wordMark) html += '<p class="ve-st-mark">' + esc(t("st_box_untranslated")) + "</p>";
      if (!bits) html += '<p class="ve-st-context">' + esc(t("doc_gap_field", { field: "context" })) + "</p>";
      else {
        var lineHtml = contextLineHtml();
        if (lineHtml) html += '<p class="ve-st-context">' + lineHtml + "</p>";
      }
      var tic = textInContext(shownContext(), wordShown || source);
      if (tic) html += '<p class="ve-st-tic">' + esc(tic) + "</p>";
      html += stProvenanceHtml(button, docId);
      html += stElementsHtml(entry);
      if (typeof entry.urteil === "string" && entry.urteil) html += '<p class="ve-st-judge">' + esc(entry.urteil) + "</p>";
      if (typeof entry.offen === "number") html += '<p class="ve-st-open">' + esc(t("st_box_open", { n: String(entry.offen) })) + "</p>";
      C.statementBoxGaps(entry).forEach(function (gap) {
        if (placeholder && gap === placeholder) return;
        html += "<p>" + esc(localizeGapText(gap)) + "</p>";
      });
      if (placeholder) html += '<p class="ve-st-gap">' + esc(t("st_box_gap", { name: localizeGapText(placeholder) })) + "</p>";
      var links = entry.links && typeof entry.links === "object" ? entry.links : {};
      var linkHtml = "";
      if (typeof links.origin === "string" && links.origin) linkHtml += '<a href="' + esc(C.statementHref(ROOT, links.origin)) + '">' + esc(t("st_box_origin")) + "</a>";
      if (typeof links.history === "string" && links.history) {
        var decided = historyDecision(links.history);
        if (decided.pending) {
          ensureSnippetIndex().then(function () { if (seq === stSeq) draw(wordShown, wordMark); });
        } else if (decided.href) {
          linkHtml += '<a href="' + esc(C.statementHref(ROOT, decided.href)) + '">' + esc(t("st_box_history")) + "</a>";
        } else if (decided.gap) {
          html += "<p class=\"ve-st-history-gap\">" + esc(localizeGapText(decided.gap)) + "</p>";
        }
      }
      if (typeof links.sheet === "string" && links.sheet) linkHtml += '<a href="' + esc(C.statementHref(ROOT, links.sheet)) + '">' + esc(t("st_box_sheet")) + "</a>";
      var changes = Array.isArray(links.changesets) ? links.changesets : [];
      changes.forEach(function (item) {
        if (!item || typeof item.href !== "string" || !item.href) return;
        var label = t("st_box_changes");
        if (typeof item.pair === "string" && item.pair) label += " " + item.pair;
        linkHtml += '<a href="' + esc(withViewerLang(item.href)) + '">' + esc(label) + "</a>";
      });
      if (!docId) html += "<p>" + esc(t("doc_gap_field", { field: "doc_id" })) + "</p>";
      if (linkHtml) html += '<p class="ve-st-links">' + linkHtml + "</p>";
      box.innerHTML = html;
      placeStBox(button);
      if (stMode === "pin" && stTrigger === button) {
        var active = document.activeElement;
        if (!active || !box.contains(active)) {
          var firstLink = box.querySelector("a[href]");
          if (firstLink) firstLink.focus();
        }
      }
    }
    draw(source, !sameLanguage);
    if (sameLanguage) return;
    function lookupLabels(store) {
      ctxParts.forEach(function (part, index) {
        if (!/^[0-9a-f]{64}$/.test(part.source_fp)) return;
        // Translation unit id of a context label: LB- plus the first 16 hex digits of source_fp
        // (statement_wordings_translate._label).
        store.i18nByDocument(LANG, docId, "LB-" + part.source_fp.slice(0, 16), part.source_fp).then(function (text) {
          if (seq !== stSeq) return;
          if (typeof text === "string" && text) {
            labelShown[index] = text;
            labelMark[index] = false;
            draw(wordShown, wordMark);
          }
        }).catch(function () {});
      });
    }
    function lookup() {
      var store = statementStore();
      if (!store || typeof store.i18nByDocument !== "function" || !docId) {
        draw(source, true);
        return;
      }
      lookupLabels(store);
      if (typeof entry.source_fp !== "string" || !entry.source_fp) {
        draw(source, true);
        return;
      }
      store.i18nByDocument(LANG, docId, entry.id, entry.source_fp).then(function (text) {
        if (seq !== stSeq) return;
        if (typeof text === "string" && text) draw(text, false);
        else draw(source, true);
      }).catch(function () {
        if (seq === stSeq) draw(source, true);
      });
    }
    lookup();
    if (!statementStore()) {
      var tries = 0;
      var wait = setInterval(function () {
        tries += 1;
        if (seq !== stSeq || tries > 20 || statementStore()) {
          clearInterval(wait);
          if (seq === stSeq && statementStore()) lookup();
        }
      }, 50);
    }
  }

  function openStBox(button, mode) {
    if (!button) return;
    if (stTimer) { clearTimeout(stTimer); stTimer = null; }
    if (stLeaveTimer) { clearTimeout(stLeaveTimer); stLeaveTimer = null; }
    if (stTrigger && stTrigger !== button) {
      stTrigger.setAttribute("aria-expanded", "false");
      stTrigger.removeAttribute("aria-describedby");
    }
    stTrigger = button;
    stMode = mode;
    stSeq += 1;
    var box = ensureStBox();
    button.setAttribute("aria-expanded", "true");
    button.setAttribute("aria-describedby", "ve-st-box");
    if (mode === "pin") {
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "false");
      var id = button.getAttribute("data-st") || "";
      if (state.tab === "doc" && id && state.hs !== id) {
        state.hs = id;
        commit(false);
      }
    } else {
      box.setAttribute("role", "tooltip");
      box.removeAttribute("aria-modal");
    }
    fillStBox(button, stSeq);
    if (mode === "pin") {
      var link = box.querySelector("a[href]");
      if (link) link.focus();
    }
  }

  function pinStBox(button) {
    openStBox(button, "pin");
  }

  function bindStButton(button) {
    button.addEventListener("pointerenter", function (ev) {
      if (stPoint) { stPoint.x = ev.clientX; stPoint.y = ev.clientY; }
      if ((ev.pointerType || "mouse") !== "mouse") return;
      if (stMode === "pin") return;
      if (stTimer) clearTimeout(stTimer);
      stTimer = setTimeout(function () {
        stTimer = null;
        openStBox(button, "hover");
      }, 120);
    });
    button.addEventListener("pointerleave", function (ev) {
      if (stTimer) { clearTimeout(stTimer); stTimer = null; }
      if (stMode !== "hover" || stTrigger !== button) return;
      var next = ev.relatedTarget;
      if (next && document.getElementById("ve-st-box") && document.getElementById("ve-st-box").contains(next)) return;
      scheduleStLeave();
    });
    button.addEventListener("focusin", function () {
      markStCurrent(button);
      if (stIgnoreFocus) return;
      if (stMode === "pin" && stTrigger === button) return;
      openStBox(button, "focus");
    });
    button.addEventListener("focusout", function (ev) {
      if (stMode === "pin") return;
      var next = ev.relatedTarget;
      var box = document.getElementById("ve-st-box");
      if (next && box && box.contains(next)) return;
      if (stMode === "focus" && stTrigger === button) closeStBox({ keepHs: true });
    });
    button.addEventListener("keydown", function (ev) {
      if (ev.key === "Tab" && !ev.shiftKey && !ev.altKey && !ev.metaKey && !ev.ctrlKey) {
        var box = document.getElementById("ve-st-box");
        var first = box && !box.hidden && stTrigger === button ? box.querySelector("a[href]") : null;
        if (first) { ev.preventDefault(); first.focus(); }
        return;
      }
      if (ev.key !== "Enter" && ev.key !== " ") return;
      ev.preventDefault();
      pinStBox(button);
    });
    button.addEventListener("pointerdown", function (ev) {
      stPointer = ev.pointerType || "";
    });
    button.addEventListener("click", function (ev) {
      var kind = ev.pointerType || stPointer;
      if (kind !== "touch") return;
      ev.preventDefault();
      if (stMode === "pin" && stTrigger === button) closeStBox({ keepHs: false });
      else pinStBox(button);
    });
  }

  // Maxi-Ausschnitte: genau ein Aussagenrahmen ist Tab-Stopp (roving tabindex); j/k und n/p wandern weiter.
  var stCurrent = null;
  var stTouched = false;

  function stButtons(container) {
    if (!container) return [];
    return Array.prototype.slice.call(container.querySelectorAll("button.ve-st-hit"));
  }

  function maxiRoving(container) {
    var buttons = Array.prototype.slice.call((container || document).querySelectorAll(".ve-maxi-tile button.ve-st-hit"));
    if (!buttons.length) return;
    if (!stCurrent || buttons.indexOf(stCurrent) < 0 || !stTouched) stCurrent = buttons[0];
    buttons.forEach(function (button) { button.tabIndex = button === stCurrent ? 0 : -1; });
  }

  function markStCurrent(button) {
    if (!button || !button.closest || !button.closest(".ve-maxi-tile")) return;
    if (stCurrent && stCurrent !== button) stCurrent.classList.remove("is-current");
    stCurrent = button;
    button.classList.add("is-current");
    var container = button.closest("#ve-hierarchy-fragment") || document;
    container.querySelectorAll(".ve-maxi-tile button.ve-st-hit").forEach(function (el) {
      el.tabIndex = el === button ? 0 : -1;
    });
  }

  function stUnitOf(button) {
    return (button && button.closest && (button.closest(".ve-maxi-page") || button.closest("figure.ve-snipbig"))) || null;
  }

  // dir 1/-1: nächste/vorige Aussage; 2/-2: erste Aussage des nächsten/vorigen Ausschnitts (Seitenregion).
  function stepStatements(container, dir) {
    var figures = Array.prototype.slice.call(container.querySelectorAll("figure.ve-snipbig[data-st]"));
    return Promise.all(figures.map(function (figure) { return loadFigureShard(figure); })).then(function () {
      var buttons = stButtons(container);
      if (!buttons.length) return null;
      var active = document.activeElement;
      var from = buttons.indexOf(active);
      if (from < 0 && stTrigger) from = buttons.indexOf(stTrigger);
      if (from < 0 && stCurrent && stTouched) from = buttons.indexOf(stCurrent);
      var next;
      if (dir === 1 || dir === -1) {
        next = from < 0 ? (dir > 0 ? 0 : buttons.length - 1) : Math.max(0, Math.min(buttons.length - 1, from + dir));
      } else {
        var units = [];
        buttons.forEach(function (button) { var u = stUnitOf(button); if (units.indexOf(u) < 0) units.push(u); });
        var at = from < 0 ? -1 : units.indexOf(stUnitOf(buttons[from]));
        var goal = at < 0 ? (dir > 0 ? 0 : units.length - 1) : Math.max(0, Math.min(units.length - 1, at + (dir > 0 ? 1 : -1)));
        next = buttons.findIndex(function (button) { return stUnitOf(button) === units[goal]; });
      }
      var target = buttons[next];
      if (!target) return null;
      stTouched = true;
      if (stMode === "pin" && stTrigger !== target) closeStBox({ keepHs: true });
      markStCurrent(target);
      try { target.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) { /* ignore */ }
      target.focus({ preventScroll: true });
      return target;
    });
  }

  function makeStButton(entry, rect) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "ve-st-hit";
    button.setAttribute("data-st", entry.id);
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", regionLabel(entry));
    button._stEntry = entry;
    if (rect) {
      button.setAttribute("data-region", entry.region || "members");
      button.style.left = rect.left + "%";
      button.style.top = rect.top + "%";
      button.style.width = rect.width + "%";
      button.style.height = rect.height + "%";
    }
    bindStButton(button);
    return button;
  }

  // Ohne Zugang zu den Bildern: ein Satz je Seitenregion mit der wirksamen Aktion (Anmelden / Zugang anfragen),
  // dieselben Texte und Aktionen wie figure-images.js. Nach erfolgreichem Laden verschwindet der Satz.
  var MAXI_BLOCKED = { signin: "signin", forbidden: "request", "private": "" };

  function maxiAccessNote(page) {
    var notes = page.querySelector(".ve-maxi-notes");
    if (!notes) return;
    var kind = "";
    page.querySelectorAll(".ve-maxi-crop[data-fig-state]").forEach(function (crop) {
      var state = crop.getAttribute("data-fig-state");
      if (!kind && Object.prototype.hasOwnProperty.call(MAXI_BLOCKED, state)) kind = state;
    });
    var line = notes.querySelector(".ve-maxi-access");
    if (!kind) { if (line) line.remove(); return; }
    if (line && line.getAttribute("data-access") === kind) return;
    var core = window.FigureImagesCore;
    var texts = core && core.TEXTS ? (core.TEXTS[LANG] || core.TEXTS.en || {}) : {};
    var act = MAXI_BLOCKED[kind];
    if (!line) {
      line = document.createElement("p");
      line.className = "ve-maxi-access";
      notes.insertBefore(line, notes.firstChild);
    }
    line.setAttribute("data-access", kind);
    line.textContent = texts[kind + "_t"] || kind;
    if (act) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "ve-btn ve-maxi-access-act";
      button.setAttribute("data-fig-act", act);
      button.textContent = texts[act] || act;
      line.appendChild(document.createTextNode(" "));
      line.appendChild(button);
    }
  }

  function watchMaxiAccess(container) {
    if (!container || !container.querySelector(".ve-maxi-crop") || typeof MutationObserver !== "function") return;
    if (container._maxiAccess) container._maxiAccess.disconnect();
    var pending = null;
    var observer = new MutationObserver(function (records) {
      records.forEach(function (record) {
        var page = record.target.closest ? record.target.closest(".ve-maxi-page") : null;
        if (page) {
          pending = pending || [];
          if (pending.indexOf(page) < 0) pending.push(page);
        }
      });
      if (!pending) return;
      var pages = pending;
      pending = null;
      pages.forEach(maxiAccessNote);
    });
    observer.observe(container, { subtree: true, attributes: true, attributeFilter: ["data-fig-state"] });
    container._maxiAccess = observer;
    container.querySelectorAll(".ve-maxi-page").forEach(maxiAccessNote);
  }

  function memberBoxesOnSiblingTile(figure, members) {
    var name = figure.getAttribute("data-st") || "";
    var root = figure.closest("#ve-hierarchy-fragment") || document;
    var selector = figure.classList.contains("ve-maxi-tile")
      ? ".ve-maxi-tile[data-st]"
      : "figure.ve-snipbig[data-st]";
    var found = false;
    root.querySelectorAll(selector).forEach(function (tile) {
      if (found || tile === figure || tile.getAttribute("data-st") !== name) return;
      if (!figure.classList.contains("ve-maxi-tile") && tile.classList.contains("ve-maxi-tile")) return;
      if (tile.getAttribute("data-release") !== figure.getAttribute("data-release")) return;
      if (memberBoxes(tile, members).length) found = true;
    });
    return found;
  }

  // Maxi-Ausschnitt: Hinweise einer Kachel stehen einmal unter der Seitenregion, nicht in der Kachel.
  function maxiNote(figure, text, cls) {
    var page = figure.closest(".ve-maxi-page");
    var notes = page ? page.querySelector(".ve-maxi-notes") : null;
    if (!notes) return;
    var seen = false;
    notes.querySelectorAll("p").forEach(function (p) { if (p.textContent === text) seen = true; });
    if (seen) return;
    var line = document.createElement("p");
    line.className = cls || "ve-muted";
    line.textContent = text;
    notes.appendChild(line);
  }

  function paintFigureRegions(figure, shard) {
    if (figure._stPainted) return;
    figure._stPainted = true;
    var release = figure.getAttribute("data-release") || "";
    var fileName = figure.getAttribute("data-st") || "releases";
    var maxiTile = figure.classList.contains("ve-maxi-tile");
    if (maxiTile && (!shard || shard.gap)) {
      maxiNote(figure, t("doc_gap_field", { field: (shard && shard.gap) || fileName }));
      return;
    }
    if (!shard || shard.gap) {
      var missing = document.createElement("p");
      missing.className = "ve-muted";
      missing.textContent = t("doc_gap_field", { field: (shard && shard.gap) || fileName });
      figure.appendChild(missing);
      applyHierarchyTooltips(figure.parentNode || figure, figure);
      return;
    }
    var releases = shard.releases && typeof shard.releases === "object" ? shard.releases : {};
    var rows = Array.isArray(releases[release]) ? releases[release] : null;
    if (maxiTile && (!rows || !rows.length)) return;
    if (!rows || !rows.length) {
      var empty = document.createElement("p");
      empty.className = "ve-muted ve-st-empty";
      empty.textContent = te("st_release_empty");
      figure.appendChild(empty);
      return;
    }
    var docId = typeof shard.doc_id === "string" ? shard.doc_id : "";
    var shot = figure.querySelector(".ve-shot");
    var layer = null;
    if (shot) {
      layer = document.createElement("div");
      layer.className = "ve-st-layer";
      shot.appendChild(layer);
    }
    var overlays = [];
    var lists = [];
    rows.forEach(function (entry) {
      if (!entry || typeof entry.id !== "string" || !entry.id) return;
      var whole = entry.region === "whole-snapshot";
      var boxes = whole ? [] : memberBoxes(figure, entry.members);
      if (!whole && boxes.length) {
        var rect = C.statementRegionRect(boxes.map(percentOf));
        if (!rect) {
          lists.push(entry);
          return;
        }
        var orderTop = rect.top;
        var orderLeft = rect.left;
        overlays.push({ entry: entry, rect: rect, top: orderTop, left: orderLeft });
        return;
      }
      if (whole || !boxes.length) {
        // Ein Meso über mehrere Seiten oder mehrere Tabellen-Parts hat je Abschnitt eine Figur mit demselben Shard:
        // liegen die Mitglieder auf einer Geschwister-Figur, gehört der Rahmen dorthin und nicht als Lücke auf diese.
        if (!whole && memberBoxesOnSiblingTile(figure, entry.members)) return;
        lists.push(entry);
      }
    });
    overlays.sort(function (a, b) { return a.top - b.top || a.left - b.left || (a.entry.id < b.entry.id ? -1 : 1); });
    overlays.forEach(function (item) {
      var button = makeStButton(item.entry, item.rect);
      button._stDoc = docId;
      button._stFigure = figure;
      if (layer) layer.appendChild(button);
      else lists.push(item.entry);
    });
    if (maxiTile && layer) {
      // Ohne Mitglieder-Boxen: ein gestrichelter Rahmen um den ganzen Ausschnitt, mit der Lücke im Tooltip.
      lists.forEach(function (entry, index) {
        var whole = makeStButton(entry, null);
        whole.classList.add("ve-st-whole");
        whole._stDoc = docId;
        whole._stFigure = figure;
        var inset = Math.min(index * 4, 12);
        whole.style.left = inset + "px";
        whole.style.top = inset + "px";
        whole.style.width = "calc(100% - " + (2 * inset) + "px)";
        whole.style.height = "calc(100% - " + (2 * inset) + "px)";
        var gapName = typeof entry.placeholder === "string" && entry.placeholder ? entry.placeholder : "";
        if (!gapName && Array.isArray(entry.gaps)) {
          entry.gaps.forEach(function (gap) { if (!gapName && typeof gap === "string") gapName = gap; });
        }
        whole.setAttribute("data-st-gap", gapName || "Daten fehlen: placeholder");
        whole.setAttribute("data-region", "whole-snapshot");
        var tab = document.createElement("span");
        tab.className = "ve-st-whole-tab";
        tab.setAttribute("aria-hidden", "true");
        tab.textContent = te("maxi_whole");
        whole.appendChild(tab);
        layer.appendChild(whole);
      });
      layer.querySelectorAll("button.ve-st-hit").forEach(function (button) {
        if (!button.hasAttribute("data-region")) button.setAttribute("data-region", "members");
      });
      figure.removeAttribute("tabindex");
      maxiRoving(figure.closest("#ve-hierarchy-fragment") || document);
      return;
    }
    var listHost = figure.closest("#ve-hierarchy-fragment") || figure.parentNode || document.body;
    var shardName = figure.getAttribute("data-st") || "";
    var listTaken = false;
    listHost.querySelectorAll(".ve-st-gaplist").forEach(function (list) {
      var host = list.closest("figure");
      if (host && host.getAttribute("data-st") === shardName) listTaken = true;
    });
    if (lists.length && !listTaken) {
      var ul = document.createElement("ul");
      ul.className = "ve-st-gaplist";
      lists.forEach(function (entry) {
        var button = makeStButton(entry, null);
        button.classList.add("ve-st-list");
        button._stDoc = docId;
        button._stFigure = figure;
        var gapName = typeof entry.placeholder === "string" && entry.placeholder ? entry.placeholder : "";
        if (!gapName && Array.isArray(entry.gaps)) {
          entry.gaps.forEach(function (gap) { if (!gapName && typeof gap === "string") gapName = gap; });
        }
        if (!gapName) gapName = "Daten fehlen: placeholder";
        button.setAttribute("data-st-gap", gapName);
        var li = document.createElement("li");
        button.textContent = entry.id + " · " + localizeGapText(gapName);
        li.appendChild(button);
        ul.appendChild(li);
      });
      figure.appendChild(ul);
    }
    if (!overlays.length && !lists.length) applyHierarchyTooltips(figure.parentNode || figure, figure);
    else figure.removeAttribute("tabindex");
    var pointer = stPoint;
    if (pointer && layer && stMode !== "pin") {
      var hit = document.elementFromPoint(pointer.x, pointer.y);
      var button = hit && hit.closest ? hit.closest(".ve-st-hit") : null;
      if (button && figure.contains(button)) {
        if (stTimer) clearTimeout(stTimer);
        stTimer = setTimeout(function () {
          stTimer = null;
          openStBox(button, "hover");
        }, 120);
      }
    }
  }

  function loadFigureShard(figure) {
    var name = figure.getAttribute("data-st") || "";
    if (!name || figure._stLoad) return figure._stLoad || Promise.resolve(null);
    figure._stLoad = fetchStatementShard(name).then(function (shard) {
      paintFigureRegions(figure, shard);
      return shard;
    });
    return figure._stLoad;
  }

  function plainHost(host) {
    return String(host || "").replace(/@[^@#]+(?:#\d+)?$/, "");
  }

  function pinNamedRegion(container, name) {
    if (!name) return;
    var button = null;
    container.querySelectorAll("button.ve-st-hit").forEach(function (el) {
      if (!button && el.getAttribute("data-st") === name) button = el;
    });
    if (!button) {
      container.querySelectorAll("figure.ve-snipbig").forEach(function (figure) {
        if (button) return;
        var host = figure.getAttribute("data-host") || "";
        var partId = figure.getAttribute("data-part-id") || "";
        var figId = figure.getAttribute("id") || "";
        if (host !== name && plainHost(host) !== name && partId !== name && figId !== name && plainHost(figId) !== name) return;
        button = figure.querySelector("button.ve-st-hit");
      });
    }
    if (!button) {
      if (scrollToPartAnchor(container, name) || scrollToPartAnchor(container, plainHost(name))) return;
      var missing = document.createElement("p");
      missing.className = "ve-muted";
      missing.textContent = t("doc_gap_field", { field: "hs" });
      container.appendChild(missing);
      return;
    }
    try { button.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) { /* ignore */ }
    pinStBox(button);
  }

  // Tasten der Hierarchie: j/k Aussage, n/p Ausschnitt; ↑/↓ nur auf einer Aussage-Schaltfläche.
  var HIER_KEYS = { j: 1, k: -1, n: 2, p: -2 };
  var HIER_ARROWS = { ArrowDown: 1, ArrowUp: -1 };
  function hierarchyKeyDir(ev) {
    var t = ev.target;
    var onButton = !!(t && t.classList && t.classList.contains("ve-st-hit"));
    return HIER_KEYS[ev.key] || (onButton && HIER_ARROWS[ev.key]) || 0;
  }

  document.addEventListener("keydown", function (ev) {
    // In der Lesesicht (rd) gehören die Tasten static/lesesicht-fokus.js, auch wenn ein Hierarchie-Ausschnitt verborgen bleibt.
    if (state.tab !== "doc" || state.rd || ev.altKey || ev.metaKey || ev.ctrlKey) return;
    var dir = hierarchyKeyDir(ev);
    if (!dir) return;
    var typing = ev.target && ev.target.closest && ev.target.closest("input, textarea, select, [contenteditable]");
    if (typing) return;
    var container = document.getElementById("ve-hierarchy-fragment");
    if (!container || !container.querySelector("figure.ve-snipbig[data-st]")) return;
    ev.preventDefault();
    stepStatements(container, dir);
  });

  function attachStatementRegions(container) {
    if (!container) return;
    closeStBox({ keepHs: true });
    var figures = container.querySelectorAll("figure.ve-snipbig[data-st]");
    Array.prototype.forEach.call(figures, function (figure) {
      if (figure.getAttribute("data-st-bound") === "1") return;
      figure.setAttribute("data-st-bound", "1");
      if (!figure.hasAttribute("tabindex")) figure.setAttribute("tabindex", "0");
      figure.addEventListener("pointermove", function (ev) {
        stPoint = { x: ev.clientX, y: ev.clientY };
      });
      figure.addEventListener("pointerenter", function (ev) {
        stPoint = { x: ev.clientX, y: ev.clientY };
        if (ev.pointerType && ev.pointerType !== "mouse") return;
        loadFigureShard(figure);
      });
      figure.addEventListener("focusin", function () {
        loadFigureShard(figure).then(function () {
          if (document.activeElement !== figure) return;
          var first = figure.querySelector("button.ve-st-hit");
          if (first) first.focus();
        });
      });
      figure.addEventListener("click", function () { loadFigureShard(figure); });
    });
    if (typeof IntersectionObserver === "function") {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          loadFigureShard(entry.target);
        });
      }, { root: null, rootMargin: "0px", threshold: 0 });
      Array.prototype.forEach.call(figures, function (figure) { observer.observe(figure); });
    } else {
      Array.prototype.forEach.call(figures, function (figure) { loadFigureShard(figure); });
    }
    if (!state.hs || state.tab !== "doc") return;
    var wanted = state.hs;
    var jobs = [];
    Array.prototype.forEach.call(figures, function (figure) { jobs.push(loadFigureShard(figure)); });
    Promise.all(jobs).then(function () {
      if (state.hs !== wanted || state.tab !== "doc") return;
      pinNamedRegion(container, wanted);
    });
  }

  function hierarchyShardGapsFor(row) {
    var nodeGaps = hierShard && hierShard.gaps;
    if (!row || !Array.isArray(nodeGaps)) return [];
    var ids = {};
    ids[row.id] = 1;
    var children = Array.isArray(row.children) ? row.children : [];
    children.forEach(function (id) { if (id) ids[id] = 1; });
    return nodeGaps.filter(function (gap) { return gap && ids[gap.id]; });
  }

  function loadHierarchyFragment(row) {
    var seq = ++hierSeq;
    var name = row.id + ".html";
    var slot = document.getElementById("ve-hierarchy-fragment");
    if (!slot) return;
    var files = hierShard && hierShard.files;
    if (files && !Object.prototype.hasOwnProperty.call(files, name)) {
      slot.innerHTML = '<p class="ve-muted">' + esc(t("doc_gap_field", { field: name })) + "</p>";
      return;
    }
    fetchHierarchyEntry(name).then(function (entry) {
      if (seq !== hierSeq) return;
      var target = document.getElementById("ve-hierarchy-fragment");
      if (!target) return;
      var html = entry.gap ? "" : entry.text;
      if (!html) {
        target.innerHTML = '<p class="ve-muted">' + esc(t("doc_gap_field", { field: entry.gap || name })) + "</p>";
        return;
      }
      target.innerHTML = html;
      var comparePrefix = "Vergleich mit ";
      if (LANG !== "de") {
        var compareLabel = (function () {
          var packed = t("hier_compare");
          if (packed && packed !== "hier_compare" && packed !== comparePrefix.trim()) return packed;
          var labels = {
            en: "Comparison with", es: "Comparación con", pt: "Comparação com", fr: "Comparaison avec",
            ru: "Сравнение с", ar: "مقارنة مع", hi: "तुलना", ko: "비교", zh: "对照", nl: "Vergelijking met",
            id: "Perbandingan dengan", bn: "তুলना", ja: "比較", he: "השוואה"
          };
          return labels[LANG] || labels.en;
        })();
        target.querySelectorAll(".ve-hier-compare").forEach(function (el) {
          Array.prototype.forEach.call(el.childNodes, function (node) {
            if (node.nodeType !== 3) return;
            var text = node.nodeValue || "";
            if (text.indexOf(comparePrefix) === 0) node.nodeValue = compareLabel + " " + text.slice(comparePrefix.length);
          });
        });
      }
      target.querySelectorAll(".ve-hier-compare a").forEach(function (anchor) {
        var href = anchor.getAttribute("href") || "";
        var hashAt = href.indexOf("#");
        var body = hashAt >= 0 ? href.slice(0, hashAt) : href;
        var frag = hashAt >= 0 ? href.slice(hashAt) : "";
        var marker = "versions/changesets/";
        var at = body.indexOf(marker);
        if (at < 0) return;
        anchor.setAttribute("href", withViewerLang(body.slice(at) + frag));
      });
      if (target.querySelector(".ve-maxi-release")) {
        stCurrent = null;
        stTouched = false;
        var keys = document.createElement("p");
        keys.className = "ve-maxi-keys";
        keys.textContent = te("maxi_keys");
        target.insertBefore(keys, target.firstChild);
      }
      if (window.FigureImages && typeof window.FigureImages.observe === "function") window.FigureImages.observe(target);
      watchMaxiAccess(target);
      attachStatementRegions(target);
      applyHierarchyTooltips(target);
      var hnPart = C.splitPartId(state.hn);
      var hashPart = window.location.hash ? decodeURIComponent(window.location.hash.slice(1)) : "";
      if (hnPart) scrollToPartAnchor(target, hnPart.partId);
      else if (hashPart) scrollToPartAnchor(target, hashPart);
    }).catch(function () {
      if (seq !== hierSeq) return;
      var target = document.getElementById("ve-hierarchy-fragment");
      if (target) target.innerHTML = '<p class="ve-muted">' + esc(t("doc_gap_field", { field: name })) + "</p>";
    });
  }

  function hierarchyShardUrl(doc) {
    var shard = doc && typeof doc.shard === "string" ? doc.shard : "";
    var match = /^doc\/([^/\\]+)\.json$/.exec(shard);
    if (!match) return "";
    return ROOT + HIER_SHARD_DIR + encodeURIComponent(match[1]) + ".json";
  }

  function hierarchyDocById(id, release) {
    var docs = (hierPayload && hierPayload.documents) || [];
    var matches = [];
    docs.forEach(function (doc) { if (doc && doc.id === id) matches.push(doc); });
    if (release) {
      var hit = matches.filter(function (doc) { return doc.release === release; });
      if (hit.length) return hit[0];
    }
    return matches[0] || null;
  }

  function hierarchyShardHas(id) {
    if (!hierShard || !hierShard.levels || !id) return false;
    var rows = hierarchyRows();
    if (rows.some(function (row) { return row.id === id; })) return true;
    var sp = C.splitPartId(id);
    return !!(sp && rows.some(function (row) { return row.id === sp.unitId || row.explorer_snippet_id === sp.unitId; }));
  }

  function ensureHierarchyShard(doc) {
    var key = doc && typeof doc.shard === "string" ? doc.shard : "";
    if (!key) {
      hierShardKey = "";
      hierShard = { status: "gap", gapField: "shard" };
      return Promise.resolve(hierShard);
    }
    if (hierShard && hierShardKey === key && hierShard.levels) return Promise.resolve(hierShard);
    if (hierShardLoad && hierShardKey === key) return hierShardLoad;
    var url = hierarchyShardUrl(doc);
    var seq = ++hierShardSeq;
    hierShardKey = key;
    hierShard = null;
    if (!url) {
      hierShard = { status: "gap", gapField: "shard" };
      return Promise.resolve(hierShard);
    }
    hierShardLoad = fetchJson(url).then(function (raw) {
      if (seq !== hierShardSeq) return hierShard;
      hierShardLoad = null;
      if (!raw || typeof raw !== "object" || raw.schema !== "explorer-hierarchy@1" || !raw.levels) {
        hierShard = { status: "gap", gapField: HIER_SHARD_DIR + (doc.doc_id || doc.id || "") };
      } else hierShard = raw;
      return hierShard;
    }).catch(function () {
      if (seq !== hierShardSeq) return hierShard;
      hierShardLoad = null;
      hierShard = { status: "gap", gapField: HIER_SHARD_DIR + (doc.doc_id || doc.id || "") };
      return hierShard;
    });
    return hierShardLoad;
  }

  function hierarchySeekReset() {
    var key = (state.hn || "") + "\n" + (state.hr || "");
    if (hierSeekFor === key) return;
    hierSeekFor = key;
    hierSeekMiss = {};
  }

  // hn kann ein Meso- oder Maxi-Knoten sein. Der Index nennt nur Dokumente; der Shard der passenden Fassung
  // enthält den Knoten. Ein Shard ohne den Knoten wird gemerkt und der nächste geprüft.
  function hierarchyCandidateDocs() {
    var docs = (hierPayload && hierPayload.documents) || [];
    var pool = docs.filter(function (doc) { return doc && doc.shard && doc.id; });
    if (state.hr) {
      var matched = pool.filter(function (doc) { return doc.release === state.hr; });
      if (matched.length) pool = matched;
    }
    return pool.filter(function (doc) { return !hierSeekMiss[doc.shard]; });
  }

  // Der Lückentext des Exports ist intern (fehlende Seitenverweise); sichtbar bleibt der Kataloghinweis,
  // die Lücke steht als verborgene Marke (E7) am Element.
  function showDocGap(el) {
    el.hidden = false;
    el.textContent = t("doc_gap_status");
    el.setAttribute("data-gap-kind", "doclist");
  }

  // Hierarchie fehlt (nicht veröffentlicht, Schema falsch) oder ist nicht gebaut: sichtbar „Dokumenthierarchie
  // folgt“, die Ursache nur als verborgene, benannte Marke (Vollbau 01.12.: Panel leer bzw. „Daten fehlen: …“).
  function hierarchyFollowHtml(kind) {
    return '<p class="ve-muted">' + esc(t("hier_follow")) + "</p>" + hiddenGapHtml(kind);
  }

  function renderHierarchy() {
    var box = ui.doc && ui.doc.hierarchy;
    if (!box) return;
    if (!hierPayload) {
      box.innerHTML = '<p class="ve-muted">' + esc(t("loading")) + "</p>";
      ensureHierarchy().then(function () { if (state.tab === "doc") renderDoc(); });
      return;
    }
    if (hierPayload.status === "gap") return hierarchyGap(box);
    if (hierPayload.state === "not_proven") {
      box.innerHTML = hierarchyCrumbHtml(null) + hierarchyFollowHtml("hierarchy:not_proven") + hierarchyGapsHtml(hierPayload.gaps);
      return;
    }
    if (state.hn) {
      hierarchySeekReset();
      var doc = hierarchyDocById(state.hn, state.hr);
      if (doc) {
        if (!(hierShard && hierShardKey === doc.shard && hierShard.levels)) {
          if (hierShard && hierShardKey === doc.shard && hierShard.status === "gap") {
            box.innerHTML = hierarchyCrumbHtml(null) + '<p class="ve-muted">' + esc(t("doc_gap_field", { field: hierShard.gapField || "shard" })) + "</p>";
            return;
          }
          box.innerHTML = '<p class="ve-muted">' + esc(t("loading")) + "</p>";
          var wantedDoc = state.hn;
          ensureHierarchyShard(doc).then(function () { if (state.tab === "doc" && state.hn === wantedDoc) renderDoc(); });
          return;
        }
      } else if (!hierarchyShardHas(state.hn)) {
        if (hierShard && hierShardKey && (hierShard.levels || hierShard.status === "gap")) hierSeekMiss[hierShardKey] = 1;
        var candidates = hierarchyCandidateDocs();
        if (!candidates.length) {
          box.innerHTML = hierarchyCrumbHtml(null) + '<p class="ve-muted">' + esc(t("doc_gap_field", { field: "shard" })) + "</p>";
          return;
        }
        box.innerHTML = '<p class="ve-muted">' + esc(t("loading")) + "</p>";
        var wantedNode = state.hn;
        ensureHierarchyShard(candidates[0]).then(function () { if (state.tab === "doc" && state.hn === wantedNode) renderDoc(); });
        return;
      }
    }
    var picked = hierarchySelection();
    if (picked.kind === "list") {
      box.innerHTML = hierarchyGapsHtml(hierPayload.gaps) + hierarchyDocListHtml(hierPayload.documents);
      return;
    }
    if (picked.kind === "choose") {
      var choose = hierarchyCrumbHtml(null) + hierarchyGapsHtml(hierPayload.gaps);
      picked.rows.forEach(function (row) { choose += hierarchyOpenButton(row); });
      box.innerHTML = choose;
      return;
    }
    if (picked.kind !== "node") {
      box.innerHTML = hierarchyCrumbHtml(null) + hierarchyGapsHtml(hierPayload.gaps) +
        '<p class="ve-muted">' + esc(t("doc_gap_field", { field: "hn" })) + "</p>";
      return;
    }
    var row = picked.row;
    var nodeHtml = hierarchyCrumbHtml(row) + docChangesetsLinkHtml() + hierarchyGapsHtml(hierPayload.gaps) + hierarchyGapsHtml(hierarchyShardGapsFor(row)) + hierarchyProvenance(row);
    hierarchyChildRows(row).forEach(function (child) {
      if (child.missing) {
        var childGap = child.text || t("doc_gap_field", { field: child.gap || ("children " + child.id) });
        nodeHtml += '<p class="ve-muted">' + esc(childGap) + "</p>";
        return;
      }
      if (child.level !== "mini" && child.level !== "micro") nodeHtml += hierarchyOpenButton(child);
      nodeHtml += hierarchyProvenance(child);
    });
    if (HIER_FRAGMENT[row.level]) nodeHtml += '<div id="ve-hierarchy-fragment"></div>';
    box.innerHTML = nodeHtml;
    if (HIER_FRAGMENT[row.level]) loadHierarchyFragment(row);
  }

  function ensureHierarchy() {
    if (hierPayload) return Promise.resolve(hierPayload);
    if (hierLoad) return hierLoad;
    var url = ROOT + HIER_INDEX_PATH;
    hierLoad = fetchJson(url).then(function (raw) {
      if (!raw || typeof raw !== "object" || raw.schema !== "explorer-hierarchy@1") {
        hierPayload = { status: "gap", gapField: "schema explorer-hierarchy@1" };
      } else hierPayload = raw;
      return hierPayload;
    }).catch(function () {
      hierLoad = null;
      hierPayload = { status: "gap", gapField: HIER_INDEX_PATH };
      return hierPayload;
    });
    return hierLoad;
  }

  function mountDocPanel() {
    var panel = document.getElementById("ve-panel-doc");
    ui.doc = { panel: panel };
    panel.querySelectorAll("[data-doc]").forEach(function (el) { ui.doc[el.getAttribute("data-doc")] = el; });
    if (ui.doc.hierarchy) ui.doc.hierarchy.addEventListener("click", function (e) {
      var button = e.target.closest("[data-hn-open]");
      if (!button) return;
      var id = button.getAttribute("data-hn-open");
      if (id == null) return;
      var release = id ? (button.getAttribute("data-hr-open") || "") : "";
      state.hn = id;
      state.hr = release;
      state.tab = "doc";
      var doc = id ? hierarchyDocById(id, release) : null;
      if (doc && !(hierShard && hierShardKey === doc.shard && hierShard.levels)) {
        ensureHierarchyShard(doc).then(function () {
          if (state.hn !== id || state.hr !== release) return;
          commit(true);
          renderDoc();
        });
        return;
      }
      commit(true);
      renderDoc();
    });
    readDocQuery();
  }

  function readDocQuery() {
    var u = new URLSearchParams(window.location.search);
    DOC_FACETS.forEach(function (k) {
      var raw = u.get(DOC_FILTER_PARAM[k]);
      docState.filters[k] = raw == null || raw === "" ? [] : raw.split("|").filter(function (x) { return x !== ""; });
    });
    docState.q = u.get("doc_q") || "";
    var rawLink = u.get("doc_link");
    if (rawLink != null && rawLink !== "") {
      docState.linkRaw = rawLink;
      var colon = rawLink.indexOf(":");
      docState.linkKind = colon >= 0 ? rawLink.slice(0, colon) : "";
      docState.linkId = colon >= 0 ? rawLink.slice(colon + 1) : "";
    } else {
      docState.linkRaw = "";
      docState.linkKind = "";
      docState.linkId = "";
    }
    var sort = u.get("doc_sort") || "";
    var sm = /^([a-z_]+)\.(asc|desc)$/.exec(sort);
    if (sm && DOC_COLS.indexOf(sm[1]) >= 0) { docState.sortCol = sm[1]; docState.sortDir = sm[2]; }
    else { docState.sortCol = ""; docState.sortDir = ""; }
    var g = u.get("doc_group") || "";
    docState.group = DOC_FACETS.indexOf(g) >= 0 ? g : "";
    docState.shown = DOC_PAGE_SIZE;
    docState.collapsed = {};
    docState.sortGap = sort !== "" && !docState.sortCol;
    docState.groupGap = (u.get("doc_group") || "") !== "" && !docState.group && u.get("doc_group") !== "";
  }

  function docMergeQuery(qs) {
    var u = new URLSearchParams(String(qs || "").replace(/^\?/, ""));
    if (state.tab === "doc") u.set("tab", "doc");
    DOC_FACETS.forEach(function (k) {
      var name = DOC_FILTER_PARAM[k];
      var arr = docState.filters[k] || [];
      if (arr.length) u.set(name, arr.join("|"));
      else u.delete(name);
    });
    if (docState.q) u.set("doc_q", docState.q);
    else u.delete("doc_q");
    if (docState.linkKind && docState.linkId !== "") u.set("doc_link", docState.linkKind + ":" + docState.linkId);
    else if (docState.linkRaw) u.set("doc_link", docState.linkRaw);
    else u.delete("doc_link");
    if (docState.sortCol && (docState.sortDir === "asc" || docState.sortDir === "desc")) u.set("doc_sort", docState.sortCol + "." + docState.sortDir);
    else u.delete("doc_sort");
    if (docState.group) u.set("doc_group", docState.group);
    else u.delete("doc_group");
    var out = u.toString().replace(/%7C/gi, "|").replace(/%2C/g, ",").replace(/%3A/g, ":").replace(/%7E/gi, "~");
    return out ? "?" + out : "";
  }

  function ensureDoc() {
    if (docPayload) return Promise.resolve(docPayload);
    if (docLoad) return docLoad;
    docLoad = listHead("elements").then(function (head) {
      return C.shardJson(ROOT, "versions/explorer/listen/", head.head.doclist);
    }).then(function (doclist) {
      var raw = {doclist: doclist};
      if (!raw || !Object.prototype.hasOwnProperty.call(raw, "doclist")) {
        docPayload = { status: "gap", gap: t("doc_gap_nodoclist"), documents: [], facets: {}, summary: null };
      } else if (raw.doclist == null || typeof raw.doclist !== "object") {
        docPayload = { status: "gap", gap: t("doc_gap_nodoclist"), documents: [], facets: {}, summary: null };
      } else {
        docPayload = raw.doclist;
      }
      updateTabCounts();
      return docPayload;
    }).catch(function (err) {
      docLoad = null;
      docPayload = { status: "gap", gap: t("doc_gap_load", { msg: (err && err.message) || "" }), documents: [], facets: {}, summary: null };
      return docPayload;
    });
    return docLoad;
  }

  function docFacetList(doc, key) {
    var facets = doc && doc.facets;
    if (!facets || !Object.prototype.hasOwnProperty.call(facets, key) || facets[key] == null || facets[key] === "") return [];
    var v = facets[key];
    if (Array.isArray(v)) return v.map(function (x) { return String(x); });
    return [String(v)];
  }

  function docDisplayToken(raw) {
    if (raw === DOC_UNASSIGNED) return t("doc_unassigned");
    return raw;
  }

  function docCell(doc, col) {
    if (col === "title" || col === "file_name" || col === "release" || col === "platform" || col === "doc_type") {
      if (!doc || !Object.prototype.hasOwnProperty.call(doc, col) || doc[col] == null || doc[col] === "") return t("doc_gap_field", { field: col });
      return docDisplayToken(String(doc[col]));
    }
    if (col === "architecture_element" || col === "web_doc_type" || col === "working_group") {
      var list = docFacetList(doc, col);
      if (!list.length) return t("doc_gap_unassigned");
      return list.map(docDisplayToken).join(", ");
    }
    if (col === "in_cache") {
      if (!doc || !Object.prototype.hasOwnProperty.call(doc, "in_cache") || doc.in_cache == null) return t("doc_gap_unassigned");
      if (doc.in_cache === true) return t("doc_yes");
      if (doc.in_cache === false) return t("doc_no");
      return t("doc_gap_field", { field: "in_cache" });
    }
    if (col === "links") {
      var links = doc && doc.links;
      if (!Array.isArray(links) || !links.length) return t("doc_gap_unassigned");
      return links.map(function (lk) {
        if (!lk || typeof lk !== "object") return '<span class="ve-doc-link">' + esc(t("doc_gap_field", { field: "links" })) + "</span>";
        var label = lk.label || lk.id || lk.kind || t("doc_gap_field", { field: "links.label" });
        if (!lk.href) return '<span class="ve-doc-link">' + esc(label) + "</span>";
        return '<a class="ve-doc-link" href="' + esc(lk.href) + '">' + esc(label) + "</a>";
      }).join("");
    }
    return t("doc_gap_field", { field: col });
  }

  function docSortKey(doc, col) {
    if (col === "in_cache") {
      if (!doc || doc.in_cache == null) return null;
      return doc.in_cache === true ? "1" : (doc.in_cache === false ? "0" : null);
    }
    if (col === "links") {
      var links = doc && Array.isArray(doc.links) ? doc.links : [];
      if (!links.length) return null;
      var lk = links[0] || {};
      var s = lk.label || lk.id || lk.href || "";
      return s === "" ? null : String(s);
    }
    if (col === "architecture_element" || col === "web_doc_type" || col === "working_group") {
      var list = docFacetList(doc, col);
      return list.length ? list[0] : null;
    }
    if (!doc || doc[col] == null || doc[col] === "") return null;
    return String(doc[col]);
  }

  function docFiltered() {
    var docs = (docPayload && Array.isArray(docPayload.documents)) ? docPayload.documents : [];
    var q = String(docState.q || "").trim().toLowerCase();
    return docs.filter(function (doc) {
      if (q) {
        var title = String(doc && doc.title || "").toLowerCase();
        var file = String(doc && doc.file_name || "").toLowerCase();
        if (title.indexOf(q) < 0 && file.indexOf(q) < 0) return false;
      }
      if (docState.linkRaw) {
        var okKind = docState.linkKind === "module" || docState.linkKind === "cluster" || docState.linkKind === "universe";
        var links = doc && Array.isArray(doc.links) ? doc.links : [];
        var matched = false;
        if (okKind && docState.linkId !== "") {
          for (var li = 0; li < links.length; li++) {
            var lk = links[li];
            if (lk && lk.kind === docState.linkKind && String(lk.id) === docState.linkId) matched = true;
          }
        }
        if (!matched) return false;
      }
      for (var i = 0; i < DOC_FACETS.length; i++) {
        var key = DOC_FACETS[i];
        var want = docState.filters[key];
        if (!want || !want.length) continue;
        var have = docFacetList(doc, key);
        var hit = false;
        for (var j = 0; j < want.length; j++) if (have.indexOf(want[j]) >= 0) hit = true;
        if (!hit) return false;
      }
      return true;
    });
  }

  function docSorted(rows) {
    if (!docState.sortCol) return rows.slice();
    var col = docState.sortCol;
    var dir = docState.sortDir === "desc" ? -1 : 1;
    return rows.slice().sort(function (a, b) {
      var ka = docSortKey(a, col), kb = docSortKey(b, col);
      if (ka == null && kb == null) return 0;
      if (ka == null) return 1;
      if (kb == null) return -1;
      if (ka < kb) return -1 * dir;
      if (ka > kb) return 1 * dir;
      return 0;
    });
  }

  function docSummaryTotal() {
    var s = docPayload && docPayload.summary;
    if (!s || typeof s.documents !== "number") return null;
    return s.documents;
  }

  function docLinkMatchLabel() {
    if (!docState.linkRaw || !docState.linkKind || docState.linkId === "") return "";
    var docs = (docPayload && Array.isArray(docPayload.documents)) ? docPayload.documents : [];
    for (var i = 0; i < docs.length; i++) {
      var links = docs[i] && Array.isArray(docs[i].links) ? docs[i].links : [];
      for (var j = 0; j < links.length; j++) {
        var lk = links[j];
        if (lk && lk.kind === docState.linkKind && String(lk.id) === docState.linkId && lk.label) return String(lk.label);
      }
    }
    return "";
  }

  function docHasLinkMatch() {
    if (!docState.linkRaw) return false;
    var docs = (docPayload && Array.isArray(docPayload.documents)) ? docPayload.documents : [];
    for (var i = 0; i < docs.length; i++) {
      var links = docs[i] && Array.isArray(docs[i].links) ? docs[i].links : [];
      for (var j = 0; j < links.length; j++) {
        var lk = links[j];
        if (lk && lk.kind === docState.linkKind && String(lk.id) === docState.linkId) return true;
      }
    }
    return false;
  }

  function renderDocToolbar() {
    var facets = (docPayload && docPayload.facets) || {};
    var html = "";
    if (docState.linkRaw) {
      var linkLabel = docLinkMatchLabel();
      html += '<p class="ve-doc-linkchip" data-doc-link-chip="1">' + esc(t("doc_link_filter"));
      if (linkLabel) html += " " + esc(linkLabel);
      html += ' <button type="button" data-doc-link-clear="1">' + esc(t("doc_link_remove")) + "</button></p>";
    }
    DOC_FACETS.forEach(function (key) {
      var spec = facets[key];
      html += '<label class="ve-doc-filter">' + esc(t("doc_filter_" + key));
      if (!spec || !Array.isArray(spec.values)) {
        html += ' <span class="ve-doc-gap-inline">' + esc(t("doc_gap_field", { field: "facets." + key + ".values" })) + "</span></label>";
        return;
      }
      html += '<select multiple data-doc-filter="' + esc(key) + '" aria-label="' + esc(t("doc_filter_" + key)) + '">';
      spec.values.forEach(function (item) {
        if (!item || !Object.prototype.hasOwnProperty.call(item, "value")) return;
        var raw = String(item.value);
        var on = (docState.filters[key] || []).indexOf(raw) >= 0;
        html += '<option value="' + esc(raw) + '"' + (on ? " selected" : "") + ">" + esc(docDisplayToken(raw)) + "</option>";
      });
      html += "</select></label>";
    });
    html += '<label class="ve-doc-filter">' + esc(t("doc_filter_q")) +
      '<input type="search" data-doc-q="1" value="' + esc(docState.q) + '" aria-label="' + esc(t("doc_filter_q")) + '"></label>';
    html += '<label class="ve-doc-filter">' + esc(t("doc_group_label")) +
      '<select data-doc-group="1" aria-label="' + esc(t("doc_group_label")) + '">' +
      '<option value=""' + (docState.group ? "" : " selected") + ">" + esc(t("doc_group_none")) + "</option>";
    DOC_FACETS.forEach(function (key) {
      html += '<option value="' + esc(key) + '"' + (docState.group === key ? " selected" : "") + ">" + esc(t("doc_filter_" + key)) + "</option>";
    });
    html += "</select></label>";
    ui.doc.toolbar.innerHTML = html;
    var clearLink = ui.doc.toolbar.querySelector("[data-doc-link-clear]");
    if (clearLink) clearLink.addEventListener("click", function () {
      docState.linkRaw = "";
      docState.linkKind = "";
      docState.linkId = "";
      docState.shown = DOC_PAGE_SIZE;
      commit(true);
      renderDoc();
    });
    ui.doc.toolbar.querySelectorAll("[data-doc-filter]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        var key = sel.getAttribute("data-doc-filter");
        docState.filters[key] = Array.prototype.map.call(sel.selectedOptions, function (o) { return o.value; });
        docState.shown = DOC_PAGE_SIZE;
        commit(true);
        renderDoc();
      });
    });
    var qEl = ui.doc.toolbar.querySelector("[data-doc-q]");
    if (qEl) qEl.addEventListener("input", function () {
      docState.q = qEl.value;
      docState.shown = DOC_PAGE_SIZE;
      commit(false);
      renderDoc();
    });
    var gEl = ui.doc.toolbar.querySelector("[data-doc-group]");
    if (gEl) gEl.addEventListener("change", function () {
      docState.group = gEl.value && DOC_FACETS.indexOf(gEl.value) >= 0 ? gEl.value : "";
      docState.collapsed = {};
      docState.shown = DOC_PAGE_SIZE;
      commit(true);
      renderDoc();
    });
  }

  // ------------------------------------------------------------------ Lesesicht (static/lesesicht*.js)
  // Titel eines PDF-Dokuments öffnet die Lesesicht dieses Release (rd = Dokumentstamm wie versions/einheiten,
  // hr = release_folder wie die Lesefolge). Andere Dateien (.zip) bleiben Text.
  function docReadHref(doc) {
    var B = window.BundleKeys;
    var file = doc && typeof doc.file_name === "string" ? doc.file_name : "";
    if (!B || !/\.pdf$/i.test(file)) return "";
    var stem;
    try { stem = B.canonicalDoc(file); } catch (e) { return ""; }
    var rel = doc.release_folder || doc.release || "";
    stem += docStemSuffix(stem, doc.platform);
    return "?tab=doc&rd=" + encodeURIComponent(stem) + (rel ? "&hr=" + encodeURIComponent(rel) : "");
  }

  // s1.units hängt »@<Ordner des PDF-Zwischenspeichers>« an, wenn ein Stamm in mehreren Plattformen vorkommt
  // (»SWS_Firewall@AUTOSAR-AP«). Die Lesesicht prüft den Stamm und fällt ohne Lesefolge auf den Stamm ohne Suffix zurück.
  // TC: Abnahmetests liegen im Ordner AUTOSAR/CLASSIC (dokumente-1207: die Dokumentliste nennt sie jetzt TC statt CLASSIC).
  var DOC_PLATFORM_DIRS = { AP: "AUTOSAR-AP", ADAPTIVE: "AUTOSAR-AP", CP: "AUTOSAR-CLASSIC", CLASSIC: "AUTOSAR-CLASSIC",
    TC: "AUTOSAR-CLASSIC", FO: "AUTOSAR-FOUNDATION", FOUNDATION: "AUTOSAR-FOUNDATION" };
  var docStemDirs = { payload: null, dirs: {} };

  function docPlatformDir(platform) {
    var key = String(platform || "").toUpperCase();
    return Object.prototype.hasOwnProperty.call(DOC_PLATFORM_DIRS, key) ? DOC_PLATFORM_DIRS[key] : "";
  }

  function docStemDirMap() {
    if (docStemDirs.payload === docPayload) return docStemDirs.dirs;
    var dirs = {};
    ((docPayload && docPayload.documents) || []).forEach(function (d) {
      var stem;
      try { stem = window.BundleKeys.canonicalDoc(d.file_name); } catch (e) { return; }
      var dir = docPlatformDir(d.platform);
      if (dir) (dirs[stem] = dirs[stem] || {})[dir] = 1;
    });
    docStemDirs = { payload: docPayload, dirs: dirs };
    return dirs;
  }

  function docStemSuffix(stem, platform) {
    var dir = docPlatformDir(platform);
    var seen = docStemDirMap()[stem] || {};
    return dir && Object.keys(seen).length > 1 ? "@" + dir : "";
  }

  function docTitleHtml(doc) {
    var href = docReadHref(doc);
    var text = docFieldHtml(doc, "title");
    if (!href) return text;
    return '<a class="ve-doc-read" href="' + esc(href) + '" title="' + esc(t("rd_open")) + '">' + text + "</a>";
  }

  // Linke Taste ohne Umschalter bleibt im Explorer; sonst öffnet der Browser den Link (neuer Tab u. ä.).
  function plainClick(ev) {
    if (ev.button !== 0) return false;
    return !(ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey);
  }

  function onDocReadClick(ev) {
    var link = ev.target.closest("a.ve-doc-read");
    if (!link || !plainClick(ev)) return;
    ev.preventDefault();
    var u = new URLSearchParams(link.getAttribute("href").replace(/^\?/, ""));
    openReading({ rd: u.get("rd") || "", hr: u.get("hr") || "" });
  }

  var docReadBound = false;
  function bindDocReadLinks() {
    if (docReadBound || !ui.doc.body) return;
    docReadBound = true;
    ui.doc.body.addEventListener("click", onDocReadClick);
  }

  function openReading(patch) {
    DOC_STATE.forEach(function (k) { state[k] = patch[k] || ""; });
    state.tab = "doc";
    commit(true);
    renderDoc();
    if (ui.doc.panel) ui.doc.panel.scrollIntoView({ block: "start" });
  }

  function docListShown() {
    return !state.hn && !state.rd;
  }

  function renderDocDetail() {
    bindDocReadLinks();
    var reading = !!state.rd;
    if (ui.doc.reading) ui.doc.reading.hidden = !reading;
    if (ui.doc.hierarchy) ui.doc.hierarchy.hidden = reading;
    if (reading) renderReading();
    else renderHierarchy();
  }

  var readerLoad = null;
  function loadScriptOnce(name, global) {
    if (window[global]) return Promise.resolve(window[global]);
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = ROOT + "static/" + name;
      s.onload = function () { if (window[global]) resolve(window[global]); else reject(new Error("Lücke: " + name)); };
      s.onerror = function () { reject(new Error("Lücke: " + name)); };
      document.head.appendChild(s);
    });
  }

  function ensureReader() {
    if (!readerLoad) {
      // tip-box.js: Schwebefelder der Schaubilder (lesesicht.js figureTip); fehlt sie, bleibt das title-Attribut.
      readerLoad = loadScriptOnce("tip-box.js", "TipBox").catch(function () { return null; })
        .then(function () { return loadScriptOnce("lesesicht-kern.js", "LesesichtKern"); })
        .then(function () { return loadScriptOnce("lesesicht.js", "Lesesicht"); })
        .then(function () { return loadScriptOnce("lesesicht-fokus.js", "LesesichtFokus"); })
        .then(function () { return loadScriptOnce("lesesicht-kette.js", "LesesichtKette"); })
        .then(function () { return loadScriptOnce("lesesicht-schaubild.js", "LesesichtSchaubild"); })
        .then(function () { return loadScriptOnce("lesesicht-kontext.js", "LesesichtKontext"); })
        .then(function () { return loadScriptOnce("lesesicht-fenster.js", "LesesichtFenster"); })
        .then(function () {
          // Die Pfeile zum Nachbar-Release ergänzen die Lesesicht; fehlt die Datei, bleibt sie ohne Pfeile nutzbar.
          return loadScriptOnce("lesesicht-nachbar.js", "LesesichtNachbar").catch(function () { return null; });
        })
        .then(function () { return window.Lesesicht; });
      readerLoad.catch(function () { readerLoad = null; });
    }
    return readerLoad;
  }

  function readerCtx() {
    return {
      root: ROOT, t: t,
      sortReleases: function (list) { return C.sortReleases(list); },
      docs: function () { return (docPayload && docPayload.documents) || []; },
      get: function () { return { rd: state.rd, hr: state.hr, rc: state.rc, hn: state.hn, hq: state.hq, hs: state.hs, hz: state.hz }; },
      set: function (patch, push) { Object.keys(patch).forEach(function (k) { state[k] = patch[k]; }); commit(push); },
      href: function (patch) {
        var next = Object.assign({}, state, patch);
        return window.location.pathname + C.mergeExtra(docMergeQuery(C.serializeState(next)), next.tab, xstate);
      },
      list: function () { openReading({}); }
    };
  }

  function renderReading() {
    var box = ui.doc.reading;
    if (!box.firstChild) box.innerHTML = '<p class="ve-muted">' + esc(t("rd_loading")) + "</p>";
    ensureReader().then(function (api) {
      if (state.tab === "doc" && state.rd) api.mount(box, readerCtx());
    }).catch(function () {
      box.innerHTML = '<p class="ve-muted">' + esc(t("rd_unavailable")) + "</p>" + hiddenGapHtml("reading:lesesicht.js");
    });
  }

  // Ursprungs-Links (hn=SU-…) ohne veröffentlichte Hierarchie: Lesesicht des Dokuments dieser Einheit (Einheit über
  // versions/route). Ohne Einheit bleibt »Dokumenthierarchie folgt« mit verborgener Marke.
  function hierarchyGap(box) {
    var follow = hierarchyFollowHtml("hierarchy:" + (hierPayload.gapField || HIER_INDEX_PATH));
    if (!window.Wortlaut || !/^SU-[0-9a-f]{16}(?:-\d+)?$/.test(state.hn || "")) { box.innerHTML = follow; return; }
    box.innerHTML = '<p class="ve-muted">' + esc(t("rd_loading")) + "</p>";
    readingFromUnit(state.hn, function () { box.innerHTML = follow; });
  }

  // Dokument der Einheit hn über versions/route; die Aussage hs=ST-… der Hierarchie gilt in der Lesesicht nicht.
  function readingFromUnit(wanted, fail) {
    window.Wortlaut.unitById(ROOT, wanted).then(function (unit) {
      if (state.hn !== wanted || state.tab !== "doc") return;
      var entry = unit.entry || {};
      state.rd = window.BundleKeys.canonicalDoc(entry.source_document || entry.doc);
      if (/^ST-/.test(state.hs)) state.hs = "";
      commit(false);
      renderDoc();
    }).catch(function () { if (state.hn === wanted) fail(); });
  }

  function docSortButton(col) {
    var arrow = docState.sortCol === col ? (docState.sortDir === "desc" ? " ↓" : " ↑") : "";
    return '<button type="button" class="ve-doc-sort" data-doc-sort="' + col + '">' + esc(t("doc_col_" + col)) + arrow + "</button>";
  }

  function docHeadHtml() {
    return "<tr>" + DOC_VIEW.map(function (pair) {
      return '<th scope="col">' + pair.map(docSortButton).join("") + "</th>";
    }).join("") + "</tr>";
  }

  function docFieldHtml(doc, col) {
    var cell = docCell(doc, col);
    var linked = col === "links" && doc && Array.isArray(doc.links) && doc.links.length;
    return linked ? cell : esc(cell);
  }

  // Eine Zeile: das erste Feld als Haupttext, das zweite klein darunter. data-label trägt die Spaltennamen für die
  // gestapelte Ansicht schmaler Fenster.
  function docRowHtml(doc) {
    return "<tr>" + DOC_VIEW.map(function (pair) {
      var label = pair.map(function (col) { return t("doc_col_" + col); }).join(" / ");
      var html = pair[0] === "title" ? docTitleHtml(doc) : docFieldHtml(doc, pair[0]);
      if (pair[1]) html += '<span class="ve-doc-sub' + (pair[1] === "file_name" ? " ve-doc-file" : "") + '">' + docFieldHtml(doc, pair[1]) + "</span>";
      return '<td class="ve-doc-c-' + pair[0] + '" data-label="' + esc(label) + '">' + html + "</td>";
    }).join("") + "</tr>";
  }

  function renderDoc() {
    var r = ui.doc;
    if (!r || !docPayload) return;
    var listOn = docListShown();
    if (r.scroll) r.scroll.hidden = !listOn;
    if (r.toolbar) r.toolbar.hidden = !listOn;
    if (r.count) r.count.hidden = !listOn;
    if (!listOn) {
      if (r.groupnote) r.groupnote.hidden = true;
      if (r.more) r.more.hidden = true;
      if (r.gap) r.gap.hidden = true;
    }
    renderDocDetail();
    if (!listOn) return;
    if (r.scroll) r.scroll.hidden = false;
    if (r.toolbar) r.toolbar.hidden = false;
    if (r.count) r.count.hidden = false;
    if (docPayload.status === "gap") {
      showDocGap(r.gap);
      r.count.textContent = "";
      r.groupnote.hidden = true;
      r.head.innerHTML = "";
      r.body.innerHTML = "";
      r.more.hidden = true;
      r.toolbar.innerHTML = "";
      return;
    }
    r.gap.hidden = true;
    var extra = [];
    if (docState.sortGap) extra.push(t("doc_gap_field", { field: "doc_sort" }));
    if (docState.linkRaw && !docHasLinkMatch()) extra.push(t("doc_gap_link_none"));
    if (!docState.group && new URLSearchParams(window.location.search).get("doc_group") && DOC_FACETS.indexOf(new URLSearchParams(window.location.search).get("doc_group")) < 0) {
      extra.push(t("doc_gap_field", { field: "doc_group" }));
    }
    if (extra.length) { r.gap.hidden = false; r.gap.textContent = extra.join(" "); }
    renderDocToolbar();
    var rows = docSorted(docFiltered());
    var total = docSummaryTotal();
    r.count.textContent = total == null ? t("doc_gap_summary") : t("doc_count", { n: String(rows.length), N: String(total) });
    r.groupnote.hidden = !docState.group;
    r.groupnote.textContent = t("doc_group_note");
    r.head.innerHTML = docHeadHtml();
    r.head.querySelectorAll("[data-doc-sort]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var col = btn.getAttribute("data-doc-sort");
        if (docState.sortCol === col) docState.sortDir = docState.sortDir === "asc" ? "desc" : "asc";
        else { docState.sortCol = col; docState.sortDir = "asc"; }
        docState.sortGap = false;
        commit(true);
        renderDoc();
      });
    });
    var flat = [];
    if (!docState.group) {
      rows.forEach(function (doc) { flat.push({ kind: "row", doc: doc }); });
    } else {
      var groups = {};
      var order = [];
      rows.forEach(function (doc) {
        var vals = docFacetList(doc, docState.group);
        if (!vals.length) vals = [""];
        vals.forEach(function (val) {
          if (!Object.prototype.hasOwnProperty.call(groups, val)) { groups[val] = []; order.push(val); }
          groups[val].push(doc);
        });
      });
      order.forEach(function (val) {
        flat.push({ kind: "group", value: val, n: groups[val].length });
        if (!docState.collapsed[val]) groups[val].forEach(function (doc) { flat.push({ kind: "row", doc: doc }); });
      });
    }
    var limit = docState.shown;
    var html = "";
    var emitted = 0;
    for (var i = 0; i < flat.length; i++) {
      var item = flat[i];
      if (item.kind === "group") {
        var open = !docState.collapsed[item.value];
        var label = item.value === "" ? t("doc_gap_unassigned") : docDisplayToken(item.value);
        html += '<tr class="ve-doc-group"><th colspan="' + DOC_VIEW.length + '"><button type="button" data-doc-collapse="' + esc(item.value) + '" aria-expanded="' + (open ? "true" : "false") + '">' +
          esc(label) + " (" + esc(String(item.n)) + ")</button></th></tr>";
        continue;
      }
      if (emitted >= limit) continue;
      emitted++;
      html += docRowHtml(item.doc);
    }
    r.body.innerHTML = html;
    r.body.querySelectorAll("[data-doc-collapse]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-doc-collapse");
        docState.collapsed[val] = !docState.collapsed[val];
        renderDoc();
      });
    });
    var rowCount = flat.filter(function (item) { return item.kind === "row"; }).length;
    if (rowCount > limit) {
      r.more.hidden = false;
      r.more.textContent = t("doc_more");
      r.more.onclick = function () { docState.shown += DOC_PAGE_SIZE; renderDoc(); };
    } else r.more.hidden = true;
  }

  // ------------------------------------------------------------------ Start
  // Deep-Link auch als Fragment: versions.html#SWS_X oder #id=SWS_X (nur im Reiter Anforderungen,
  // damit Teil-Anker wie ?tab=snip&sid=SU-…#s1-2 erhalten bleiben).
  if (state.tab === "el" && !state.id && !state.stmt && window.location.hash) {
    var hm = /^#(?:id=)?([A-Za-z][\w.\-]*)$/.exec(window.location.hash);
    if (hm) {
      state.id = hm[1];
      try { window.history.replaceState(null, "", window.location.pathname + C.serializeState(state)); } catch (e) { /* ignore */ }
    }
  }
  // Bei Ziel tab=st mit gültiger Aussagenkennung nur die Reiterleiste und den Aussagen-Slot anlegen;
  // die übrigen Explorer-Panels (Suchhierarchie, Facetten, Listen) erst bei Reiterwechsel bauen.
  var initialStmt = !!(state.stmt && /^ST-[0-9a-f]{16}$/.test(state.stmt.id) && !state.id && !xstate.tab &&
    new URLSearchParams(window.location.search).get("tab") === "st");
  buildTabs();
  if (initialStmt) {
    enterStMode();
  } else {
    ensurePanels();
    try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
    switchTab(state.tab, false);
    layout();
  }
})();

/* ======================================================================== Aussage (tab=st) */
// Blatt einer Aussage aus der Familie versions/explorer/statements (lib_statements.write_explorer_family):
// Wortlaut je Release, Urteil, Quelle, Widersprüche mit Auflösung und offene Fragen. Ohne el sucht es die Elementdatei
// über den Schlüssel i/<hh>; ohne Familie oder Schlüssel sagt es, was fehlt.
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  var C = window.VersionsExplorerCore;
  var app = document.getElementById("ve-app");
  if (!app || !C) return;
  var st = C.parseState(window.location.search).stmt;
  if (!st || !/^ST-[0-9a-f]{16}$/.test(st.id)) return;
  var langMatch = window.location.pathname.match(/\/(de|en|es|pt|fr|ru|ar|hi|ko|zh|nl|id|bn|ja|he)\//);
  var lang = langMatch ? langMatch[1] : (document.documentElement.getAttribute("lang") || "de").slice(0, 2);
  if (!/^(de|en|es|pt|fr|ru|ar|hi|ko|zh|nl|id|bn|ja|he)$/.test(lang)) lang = "en";
  var en = lang !== "de";
  var VE = window.VE_I18N || {};
  var pack = VE[lang] || VE.en || {};
  var packFb = lang === "de" ? (VE.de || {}) : (VE.en || {});
  function stTx(key, fallback, vars) {
    var s = pack[key] != null ? pack[key] : (packFb[key] != null ? packFb[key] : fallback);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  var ST_I18N = {
    de: {
      missing: "Daten fehlen: keine Aussagendatei für dieses Element.",
      none: "Aussage nicht in der Elementdatei.",
      unknown: "Daten fehlen: keine Elementdatei nennt diese Aussage.",
      judgement: "Urteil", source: "Quelle", conflicts: "Widersprüche", questions: "Offene Fragen",
      curator: "vom Kurator aufgelöst", asked: "als Frage gestellt", change: "zwischen Releases geändert"
    },
    en: {
      missing: "Data missing: no statement file for this element.",
      none: "Statement not found in the element file.",
      unknown: "Data missing: no element file names this statement.",
      judgement: "Judgement", source: "Source", conflicts: "Contradictions", questions: "Open questions",
      curator: "resolved by curator", asked: "asked as question", change: "changed between releases"
    },
    es: {
      missing: "Faltan datos: no hay archivo de declaraciones para este elemento.",
      none: "Declaración no encontrada en el archivo del elemento.",
      unknown: "Faltan datos: ningún archivo de elemento nombra esta declaración.",
      judgement: "Dictamen", source: "Fuente", conflicts: "Contradicciones", questions: "Preguntas abiertas",
      curator: "resuelto por el curador", asked: "planteado como pregunta", change: "cambiado entre releases"
    },
    pt: {
      missing: "Dados em falta: nenhum ficheiro de declarações para este elemento.",
      none: "Declaração não encontrada no ficheiro do elemento.",
      unknown: "Dados em falta: nenhum ficheiro de elemento indica esta declaração.",
      judgement: "Parecer", source: "Fonte", conflicts: "Contradições", questions: "Questões em aberto",
      curator: "resolvido pelo curador", asked: "colocado como questão", change: "alterado entre releases"
    },
    fr: {
      missing: "Données manquantes : aucun fichier d’énoncés pour cet élément.",
      none: "Énoncé introuvable dans le fichier de l’élément.",
      unknown: "Données manquantes : aucun fichier d’élément ne mentionne cet énoncé.",
      judgement: "Jugement", source: "Source", conflicts: "Contradictions", questions: "Questions ouvertes",
      curator: "résolu par le conservateur", asked: "posé en tant que question", change: "modifié entre les releases"
    },
    ru: {
      missing: "Данные отсутствуют: нет файла утверждений для этого элемента.",
      none: "Утверждение не найдено в файле элемента.",
      unknown: "Данные отсутствуют: ни один файл элемента не указывает это утверждение.",
      judgement: "Оценка", source: "Источник", conflicts: "Противоречия", questions: "Открытые вопросы",
      curator: "разрешено куратором", asked: "оформлено как вопрос", change: "изменено между релизами"
    },
    ar: {
      missing: "بيانات مفقودة: لا يوجد ملف عبارات لهذا العنصر.",
      none: "العبارة غير موجودة في ملف العنصر.",
      unknown: "بيانات مفقودة: لا يذكر أي ملف عنصر هذه العبارة.",
      judgement: "الحكم", source: "المصدر", conflicts: "التناقضات", questions: "أسئلة مفتوحة",
      curator: "تم الحل بواسطة القيّم", asked: "طُرح كسؤال", change: "تغيّر بين الإصدارات"
    },
    hi: {
      missing: "डेटा अनुपलब्ध: इस तत्व के लिए कोई कथन फ़ाइल नहीं है।",
      none: "तत्व फ़ाइल में कथन नहीं मिला।",
      unknown: "डेटा अनुपलब्ध: कोई भी तत्व फ़ाइल इस कथन का नाम नहीं देती।",
      judgement: "निर्णय", source: "स्रोत", conflicts: "विरोधाभास", questions: "खुले प्रश्न",
      curator: "क्यूरेटर द्वारा हल किया गया", asked: "प्रश्न के रूप में पूछा गया", change: "रिलीज़ के बीच बदला गया"
    },
    ko: {
      missing: "데이터 누락: 이 요소에 대한 진술 파일이 없습니다.",
      none: "요소 파일에서 진술을 찾을 수 없습니다.",
      unknown: "데이터 누락: 이 진술을 지정하는 요소 파일이 없습니다.",
      judgement: "판정", source: "출처", conflicts: "모순", questions: "미해결 질문",
      curator: "큐레이터가 해결함", asked: "질문으로 제기됨", change: "릴리스 간 변경됨"
    },
    zh: {
      missing: "数据缺失：此元素没有陈述文件。",
      none: "元素文件中未找到该陈述。",
      unknown: "数据缺失：没有任何元素文件提及此陈述。",
      judgement: "判定", source: "来源", conflicts: "矛盾", questions: "未决问题",
      curator: "由策展人解决", asked: "已作为问题提出", change: "在版本之间已更改"
    },
    nl: {
      missing: "Gegevens ontbreken: geen verklaringsbestand voor dit element.",
      none: "Verklaring niet gevonden in het elementbestand.",
      unknown: "Gegevens ontbreken: geen enkel elementbestand noemt deze verklaring.",
      judgement: "Oordeel", source: "Bron", conflicts: "Tegenstrijdigheden", questions: "Open vragen",
      curator: "opgelost door curator", asked: "als vraag gesteld", change: "gewijzigd tussen releases"
    },
    id: {
      missing: "Data hilang: tidak ada berkas pernyataan untuk elemen ini.",
      none: "Pernyataan tidak ditemukan di berkas elemen.",
      unknown: "Data hilang: tidak ada berkas elemen yang menyebut pernyataan ini.",
      judgement: "Penilaian", source: "Sumber", conflicts: "Kontradiksi", questions: "Pertanyaan terbuka",
      curator: "diselesaikan oleh kurator", asked: "diajukan sebagai pertanyaan", change: "berubah antar rilis"
    },
    bn: {
      missing: "ডেটা অনুপস্থিত: এই উপাদানের জন্য কোনো বিবৃতি ফাইল নেই।",
      none: "উপাদান ফাইলে বিবৃতি পাওয়া যায়নি।",
      unknown: "ডেটা অনুপস্থিত: কোনো উপাদান ফাইল এই বিবৃতির উল্লেখ করে না।",
      judgement: "বিচার", source: "উৎস", conflicts: "বিরোধ", questions: "খোলা প্রশ্ন",
      curator: "কিউরেটর দ্বারা সমাধানকৃত", asked: "প্রশ্ন হিসেবে জিজ্ঞাসিত", change: "রিলিজের মধ্যে পরিবর্তিত"
    },
    ja: {
      missing: "データ不足: この要素のステートメントファイルがありません。",
      none: "要素ファイルにステートメントが見つかりません。",
      unknown: "データ不足: このステートメントを指す要素ファイルがありません。",
      judgement: "判定", source: "出典", conflicts: "矛盾", questions: "未解決の質問",
      curator: "キュレーターにより解決", asked: "質問として提起", change: "リリース間で変更"
    },
    he: {
      missing: "נתונים חסרים: אין קובץ הצהרות עבור רכיב זה.",
      none: "ההצהרה לא נמצאה בקובץ הרכיב.",
      unknown: "נתונים חסרים: אף קובץ רכיב אינו מציין הצהרה זו.",
      judgement: "פסיקה", source: "מקור", conflicts: "סתירות", questions: "שאלות פתוחות",
      curator: "נפתר על ידי אוצר", asked: "נשאל כשאלה", change: "השתנה בין מהדורות"
    }
  };
  var stLoc = ST_I18N[lang] || ST_I18N.en;
  var L = {
    title: stTx("st_box_sheet", en ? "Statement" : "Aussage"),
    missing: stLoc.missing,
    none: stLoc.none,
    unknown: stLoc.unknown,
    release: stTx("rd_release", "Release"),
    judgement: stLoc.judgement,
    source: stLoc.source,
    conflicts: stLoc.conflicts,
    questions: stLoc.questions,
    open: stTx("qs_open", en ? "open" : "offen"),
    curator: stLoc.curator,
    asked: stLoc.asked,
    change: stLoc.change,
    origin: stTx("st_box_origin", en ? "Origin" : "Ursprung"),
    history: stTx("st_box_history", en ? "Version history" : "Versionshistorie"),
    changes: stTx("st_box_changes", en ? "Changesets" : "Änderungssätze"),
    parent: stTx("st_parent_req", en ? "To the parent requirement" : "Zur übergeordneten Anforderung"),
    parentMissing: stTx("doc_gap_field", en ? "Missing data: element_id" : "Daten fehlen: element_id", { field: "element_id" })
  };
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var link = document.querySelector('link[href*="style.css"]');
  var root = C.rootFromSrc((document.currentScript || {}).src) || (link ? link.getAttribute("href").replace("style.css", "") : "../");
  var sheet = document.createElement("section");
  sheet.className = "ve-statement";
  sheet.setAttribute("aria-label", L.title + " " + st.id);
  sheet.innerHTML = "<h2>" + esc(L.title) + " " + esc(st.id) + "</h2><p data-role=\"st-body\">…</p>";
  var stMount = app.querySelector ? app.querySelector('[data-role="st-slot"]') : null;
  if (stMount && stMount.appendChild) stMount.appendChild(sheet);
  else if (app.parentNode && app.parentNode.insertBefore) app.parentNode.insertBefore(sheet, app);
  function resolution(c) {
    if (c.art === "release_change") return L.change;
    var a = String(c.aufloesung || "");
    if (a.indexOf("kurator:") === 0) return L.curator + " (" + esc(a.slice(8)) + ")";
    if (a.indexOf("frage:") === 0) {
      var q = a.slice(6);
      return L.asked + ' <a href="versions.html?tab=q&amp;id=' + esc(q) + '">' + esc(q) + "</a>";
    }
    return L.open;
  }
  function sheetVerweiseHtml(e, q) {
    var v = e && e.verweise;
    if (!v || typeof v !== "object") return "";
    var parts = [];
    if (typeof v.hn === "string" && v.hn && typeof v.hr === "string" && v.hr) {
      parts.push('<a href="versions.html?tab=doc&amp;hn=' + encodeURIComponent(v.hn) + "&amp;hr=" + encodeURIComponent(v.hr) +
        "&amp;hs=" + encodeURIComponent(st.id) + '">' + esc(L.origin) + "</a>");
    }
    if (typeof v.series === "string" && v.series) {
      parts.push('<a href="versions.html?tab=snip&amp;sid=' + encodeURIComponent(v.series) + '">' + esc(L.history) + "</a>");
    }
    var changes = Array.isArray(v.changes) ? v.changes : [];
    var docId = q && typeof q.doc_id === "string" ? q.doc_id : "";
    if (changes.length && !docId) parts.push(esc(stTx("doc_gap_field", en ? "Missing data: doc_id" : "Daten fehlen: doc_id", { field: "doc_id" })));
    changes.forEach(function (ch) {
      if (!ch || typeof ch !== "object") return;
      var from = typeof ch.from === "string" ? ch.from : "";
      var to = typeof ch.to === "string" ? ch.to : "";
      if (!from || !to) {
        parts.push(esc(stTx("doc_gap_field", en ? "Missing data: from/to" : "Daten fehlen: from/to", { field: "from/to" })));
        return;
      }
      if (!docId) return;
      var href = root + "versions/changesets/" + encodeURIComponent(docId) + "/" + encodeURIComponent(from) + "__" + encodeURIComponent(to) + ".html";
      var selected = v.changeset && Array.isArray(v.changeset.selected) ? v.changeset.selected : [];
      var item = typeof ch.item === "string" ? ch.item : "";
      if (item && selected.indexOf(item) >= 0) href += "?statement=" + encodeURIComponent(st.id);
      if (item) href += "#item-" + encodeURIComponent(item);
      parts.push(sheetChangeLink(href, L.changes + " " + from + "__" + to));
    });
    if (!parts.length) return "";
    return '<p class="ve-st-sheet-links">' + parts.join(" · ") + "</p>";
  }
  // K-ABLG-17: Link in die Änderungsansicht dieses Explorers (Aussage als cst, Eintrag als ci). Hält das Register sie
  // zurück (E9, Marke data-ve-changesets="absent"), bleibt die Beschriftung Text.
  function sheetChangeLink(href, label) {
    var withheld = [document.documentElement, app].some(function (el) { return el.getAttribute("data-ve-changesets") === "absent"; });
    var query = withheld ? "" : C.changesetViewQuery(href);
    if (!query) return esc(label);
    return '<a href="' + esc(window.location.pathname + query) + '">' + esc(label) + "</a>";
  }
  function parentHtml() {
    if (!st.el) return '<p class="ve-st-parent">' + esc(L.parentMissing) + "</p>";
    return '<p class="ve-st-parent"><a href="versions.html?tab=el&amp;id=' + encodeURIComponent(st.el) + '">' +
      esc(L.parent) + "</a> <code>" + esc(st.el) + "</code></p>";
  }
  // Verweise nach oben je Release aus dem Record des Elements (upstream_trace); ein Abruf je Blatt.
  var recordP = null;
  function trUp(key, vars) {
    var d = window.VE_I18N || {};
    var tPack = d[lang] || (en ? d.en : d.de) || {};
    var fb = lang === "de" ? (d.de || {}) : (d.en || {});
    var s = tPack[key] != null ? tPack[key] : (fb[key] != null ? fb[key] : key);
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  }
  function upstreamSheetHtml(rec, doc) {
    var names = (doc.releases || []).map(function (r) { return r.release; });
    if (!rec || typeof rec !== "object") {
      return '<p class="ve-upstream">' + esc(trUp("req_upstream")) + ": " + esc(trUp("doc_gap_field", { field: "record" })) + "</p>";
    }
    return C.upstreamLinksHtml(
      rec.upstream_trace,
      names,
      trUp,
      function (id) { return '<a class="ve-target" href="versions.html?tab=el&amp;id=' + encodeURIComponent(id) + '">' + esc(id) + "</a>"; }
    );
  }
  function render(doc, rec) {
    var parts = [];
    (doc.releases || []).forEach(function (rel) {
      var e = (rel.aussagen || []).filter(function (x) { return x.id === st.id; })[0];
      if (!e) return;
      var u = e.urteil || {}, q = e.quelle || {};
      var html = "<h3>" + esc(L.release) + " " + esc(rel.release) + "</h3><blockquote>" + esc(e.wortlaut) + "</blockquote>" +
        "<p><strong>" + esc(L.judgement) + ":</strong> " + esc([u.status, u.decision_class, u.evidence_level, u.assurance].filter(Boolean).join(" · ")) +
        (u.bedingung ? " · " + esc(JSON.stringify(u.bedingung)) : "") + "</p>" +
        "<p><strong>" + esc(L.source) + ":</strong> " + esc([q.doc_id, q.unit, (q.kapitel || []).join(" › ")].filter(Boolean).join(" · ")) + "</p>" +
        sheetVerweiseHtml(e, q);
      var cs = e.konflikte || [];
      if (cs.length) {
        html += "<p><strong>" + esc(L.conflicts) + ":</strong></p><ul>" + cs.map(function (c) {
          return '<li><a href="versions.html?tab=st&amp;id=' + esc(c.mit) + (st.el ? "&amp;el=" + esc(st.el) : "") + '">' + esc(c.mit) +
            "</a> (" + esc(c.mit_release || "") + ", " + esc(c.zustand) + "): " + resolution(c) + (c.grund ? " — " + esc(c.grund) : "") + "</li>";
        }).join("") + "</ul>";
      }
      var qs = rel.offene_fragen || [];
      if (qs.length) {
        html += "<p><strong>" + esc(L.questions) + ":</strong></p><ul>" + qs.map(function (x) {
          return '<li><a href="versions.html?tab=q&amp;id=' + esc(x.question_id) + '">' + esc(x.question_id) + "</a> " + esc(x.text) + "</li>";
        }).join("") + "</ul>";
      }
      parts.push(html);
    });
    sheet.querySelector('[data-role="st-body"]').outerHTML = parentHtml() + upstreamSheetHtml(rec, doc) +
      (parts.length ? parts.join("") : "<p>" + esc(L.none) + "</p>") + stTermsHtml();
    mountStTerms(sheet);
  }
  function stTermsHtml() {
    return typeof window.VEOntoTermsHtml === "function" ? window.VEOntoTermsHtml(["st:" + st.id]) : "";
  }
  function mountStTerms(box) {
    if (typeof window.VEOntoTermsMount === "function") window.VEOntoTermsMount(box);
  }
  function say(text) {
    sheet.querySelector('[data-role="st-body"]').textContent = text;
    if (typeof window.VEOntoTermsHtml === "function" && sheet.querySelector && !sheet.querySelector(".ve-onto-terms") && sheet.insertAdjacentHTML) {
      sheet.insertAdjacentHTML("beforeend", stTermsHtml());
      mountStTerms(sheet);
    }
  }
  var base = root + "versions/explorer/statements/";
  var family = globalThis.KShard && typeof globalThis.KShard.open === "function" ? globalThis.KShard.open(base) : null;
  function familyJson(key) {
    if (!family) return Promise.reject(new Error("kshard.js"));
    return family.getText(key).then(function (text) { return JSON.parse(text); });
  }
  // onto-belege-1207: Fehlt die Aussagenfamilie (nicht gebaut, weil s4.statement_context im Lauf fehlt), führt tab=st
  // in die Lesesicht; ist sie gebaut, bleibt das Aussageblatt. Die Fundstellen stammen aus den Kantenbelegen der Ontologie
  // (backlinks st:<id>, drittes Glied [Anzahl, [[Dokument, Release, Einheit, Satz, Zeile, Element ohne Einheit]],
  // Zeilenschlüssel], jüngstes Release). Genau eine Fundstelle mit Einheit leitet um, mehrere stehen als Liste; eine
  // Fundstelle ohne Einheit der Lesesicht steht ohne Link mit benannter Lücke; ohne Fundstelle bleibt eine benannte Lücke.
  function familyAbsent(err) { return !family || !!(err && err.gap === "fetch" && err.httpStatus === 404); }
  function ontoPlaces() {
    var dir = "versions/explorer/ontology/", key = "st:" + st.id;
    return C.shardJson(root, dir, "meta").then(function (meta) {
      var info = meta && meta.files && meta.files.backlinks, at = info ? C.shardIndex(info.first, key) : -1;
      if (at < 0) return null;
      return C.shardJson(root, dir, "backlinks/" + ("000" + at).slice(-4)).then(function (shard) {
        return veOntoPlacesOf(shard ? shard[key] : null, meta);
      });
    }).catch(function () { return null; });
  }
  // Fundstelle p = [Dokument, Release, Einheit, Satz, Zeile, Element ohne Einheit]; href "" ohne Einheit oder Stamm.
  // Text: Release · Titel des Dokuments aus der Dokumentliste (sonst seine Kennung) · Einheit.
  function placeLink(hit, p, docs) {
    var doc = hit.meta.prov_docs[p[0]] || "", rel = hit.meta.prov_rels[p[1]] || "", unit = veOntoId(p[2], "SU-");
    var row = typeof p[4] === "number" ? p[4] : -1, stem = veOntoStem(doc);
    var query = veOntoReadingQuery(stem, rel, unit, { n: p[3], row: row, key: hit.key });
    return { href: query ? window.location.pathname + query : "", rel: rel, unit: unit,
      text: [rel, veOntoDocTitle(docs, stem, rel) || doc, unit || veOntoId(p[5], "SU-")].join(" · ") };
  }
  // Fundstelle, von der der Aussagen-Link einer Belegzeile kommt (VE_STMT_FROM: rd, hr, hn, hz bzw. hs); null ohne.
  function fromLink(docs) {
    var f = VE_STMT_FROM;
    if (!f) return null;
    var focus = f.hz ? "&hz=" + encodeURIComponent(f.hz) : (f.hs ? "&hs=" + encodeURIComponent(f.hs) : "");
    var query = "?tab=doc&rd=" + encodeURIComponent(f.rd) + "&hr=" + encodeURIComponent(f.hr) + "&hn=" + encodeURIComponent(f.hn);
    return { href: window.location.pathname + query + focus, rel: f.hr, unit: f.hn, from: true,
      text: [f.hr, veOntoDocTitle(docs, f.rd, f.hr) || f.rd, f.hn].join(" · ") };
  }
  // Die Fundstelle, von der man kommt, steht zuerst, auch wenn die Liste bei LOC_CAP endet; kein Doppel darunter.
  function placeList(hit, docs) {
    var from = fromLink(docs), places = hit ? hit.rows.map(function (p) { return placeLink(hit, p, docs); }) : [];
    if (!from) return places;
    return [from].concat(places.filter(function (l) { return l.unit !== from.unit || l.rel !== from.rel; }));
  }
  function placeItem(l) {
    if (!l.href) return '<li class="ve-muted">' + esc(l.text) + "</li>";
    var note = l.from ? ' <span class="ve-muted">– ' + esc(trUp("st_loc_from")) + "</span>" : "";
    return "<li" + (l.from ? ' class="ve-st-from"' : "") + '><a href="' + esc(l.href) + '">' + esc(l.text) + "</a>" + note + "</li>";
  }
  function placesHtml(total, places, linked) {
    var html = "<p>" + esc(trUp("st_loc_list", { n: total })) + '</p><ul class="ve-st-places">' + places.map(placeItem).join("") + "</ul>";
    if (total > places.length) html += "<p>" + esc(trUp("st_loc_more", { n: places.length, total: total })) + "</p>";
    return linked < places.length ? html + "<p>" + esc(trUp("st_gap_nounit", { n: places.length - linked })) + "</p>" : html;
  }
  // Dokumentliste der Explorer-App (window.VEDocList) für die Titel; ohne sie bleiben die Kennungen.
  function docList() {
    if (typeof window.VEDocList !== "function") return Promise.resolve([]);
    return Promise.resolve().then(function () { return window.VEDocList(); }).catch(function () { return []; });
  }
  function showPlaces(hit, places) {
    var linked = places.filter(function (l) { return l.href; }).length, total = Math.max(hit ? hit.total : 0, places.length);
    var html = "<p>" + esc(trUp("st_gap_family")) + "</p>";
    html += places.length ? placesHtml(total, places, linked) : "<p>" + esc(trUp("st_gap_unplaced", { id: st.id })) + "</p>";
    var ontoHtml = typeof window.VEOntoTermsHtml === "function" ? window.VEOntoTermsHtml(["st:" + st.id]) : "";
    sheet.querySelector('[data-role="st-body"]').outerHTML = '<div data-role="st-body" class="ve-st-gap">' + html + "</div>" + ontoHtml;
    if (typeof window.VEOntoTermsMount === "function") window.VEOntoTermsMount(sheet);
  }
  // Nur ohne Aussagenfamilie (benannte Lücke st_gap_family); ist sie gebaut, bleibt das Aussageblatt mit seinen Sätzen.
  // Im Browser (VEOntoTermsHtml vorhanden) lädt ontoPlaces parallel zum Abruf der Aussagenfamilie, weil die
  // Gegenrichtung „Begriffe in der Ontologie“ die Ontologie-Shards ohnehin sofort braucht.
  var prePlaces = typeof window.VEOntoTermsHtml === "function" ? ontoPlaces() : null;
  function fallback(err, gapText) {
    if (!familyAbsent(err)) return say(gapText);
    return (prePlaces || ontoPlaces()).then(function (hit) {
      var places = placeList(hit, []);
      if (places.length === 1 && places[0].href && (!hit || hit.total <= 1)) {
        sheet.querySelector('[data-role="st-body"]').textContent = trUp("st_redirect");
        window.location.replace(places[0].href);
        return;
      }
      return docList().then(function (docs) { showPlaces(hit, placeList(hit, docs)); });
    });
  }
  // Link ohne el: der Schlüssel i/<hh> nennt den Stamm des Element-Schlüssels e/<stamm>.
  var element = st.el ? Promise.resolve(st.el) : familyJson("i/" + st.id.slice(3, 5)).then(function (shard) {
    var el = ((shard && shard.ids) || {})[st.id];
    if (!el) throw new Error("unknown statement");
    st.el = el;
    return el;
  });
  element.then(function (el) {
    return familyJson("e/" + el).then(function (doc) {
      // Record des Elements: Dateiname mit Index-Stämmen über window.VERecordStems() aus der Explorer-App;
      // fehlt die Schnittstelle oder schlägt das Laden fehl, bleibt "Daten fehlen: record" sichtbar (kein stiller Rückfall auf safeStem).
      recordP = (typeof window.VERecordStems === "function" ? Promise.resolve().then(function () { return window.VERecordStems(); }) : Promise.resolve(null))
        .then(function (recStems) {
          if (!recStems || typeof recStems !== "object") return null;
          return C.loadRecordShard(root, el, recStems);
        }).catch(function () { return null; });
      return recordP.then(function (rec) { render(doc, rec); });
    }, function (err) { return fallback(err, L.missing); });
  }, function (err) { return fallback(err, L.unknown); });
})();
