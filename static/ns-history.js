/*
 * ns-history.js — Historie der Kompaktansicht (ns-index.js): Wortlaut der Fassungen, Zustand eines Records zwischen
 * zwei Releases, Felddiff, Hinweise und Beschriftungen des Vergleichs. Release-Farben, Zellen des Rasters und die
 * Zustandszeile des Vergleichs (Feedback 04.12.) liegen in static/ns-history-grid.js.
 *
 * ns-index.js lädt die Datei vor dem ersten Start (static/ns-history.js) und nutzt sie danach synchron; Node-Tests
 * laden sie über ns-index.js mit. Reine Funktionen, keine Seitenzustände; Namen mit Vorsilbe nsxHk, nach außen nur
 * window.NsxHistory.
 *
 * Feedback des Eigentümers vom 03.12.2026: versions/data trägt seit s7.frozen_packs statt des Texts den Verweis w in die
 * Familie versions/einheiten (K-ABLG-10a). Aufgelöst wird wie im Versions-Explorer und in fold.js über
 * static/wortlaut.js (resolveRecord), und nur für die höchstens zwei Fassungen, die ein Vergleich zeigt. Ob ein Record
 * unverändert ist, entscheidet weiter allein der text_key. Fehlt Wortlaut wirklich, steht eine ruhige Zeile statt einer
 * Marke je Member; ein Ladefehler ist ein eigener Zustand (gap) mit Warnung in der Konsole.
 */
"use strict";

/* global module */

function nsxHkEsc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}
function nsxHkCmpText(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function nsxHkCmpRelease(a, b) { return nsxHkCmpChain(String(a || ""), String(b || "")); }
function nsxHkNatural(x) { return typeof x === "number" && isFinite(x) && Math.floor(x) === x && x >= 0; }

/* Wortlautverweis [Schlüssel mit „/“, Slot, Versatz, Länge, optional Edits], Form wie Wortlaut.isRef. Die Prüfung
   entscheidet nur, ob Wortlaut vorhanden ist; eine fehlerhafte Form wird beim Auflösen zur Lücke. */
var NSX_HK_REF_LENGTHS = { 4: true, 5: true };
function nsxHkNonEmpty(x) { return typeof x === "string" && x !== ""; }
function nsxHkIsRef(w) {
  if (!Array.isArray(w) || !NSX_HK_REF_LENGTHS[w.length]) return false;
  return [nsxHkNonEmpty(w[0]) && w[0].indexOf("/") > 0, nsxHkNatural(w[1]) || nsxHkNonEmpty(w[1]),
          nsxHkNatural(w[2]), nsxHkNatural(w[3]), w.length === 4 || Array.isArray(w[4])].every(Boolean);
}
/* Fassung mit erfasstem Wortlaut: direkt im Feld content oder als Verweis w */
function nsxHkHasText(v) {
  if (!v || v.text_captured === false) return false;
  return (typeof v.content === "string" && v.content !== "") || nsxHkIsRef(v.w);
}
function nsxHkComparisonText(v) {
  return v && (v.comparison_content || v.content) || "";
}
/* Vergleichsfassung einer text_key-Gruppe: die neueste Fassung (neuere PDFs haben in der Regel die sauberste
   Tabellenextraktion und liegen bei einer folgenden echten Änderung am nächsten); ohne Schlüssel die Fassung selbst */
function nsxHkCanonicalVersion(doc, version) {
  var key = version && version.text_key || "";
  if (!key) return version;
  var group = (doc && doc.versions || []).filter(function (v) { return nsxHkHasText(v) && v.text_key === key; });
  return group.sort(nsxHkNewestFirst)[0] || version;
}
function nsxHkNewestFirst(a, b) {
  return nsxHkCmpRelease(b.release, a.release) || nsxHkCmpText(String(a.version_id || ""), String(b.version_id || "")) ||
    nsxHkCmpText(nsxHkComparisonText(a), nsxHkComparisonText(b));
}
function nsxHkVersionAt(doc, rel) {
  if (!rel) return null;
  var vs = (doc && doc.versions || []).filter(function (v) { return v.release === rel; });
  if (!vs.length) return null;
  var withText = vs.filter(nsxHkHasText);
  return withText.length ? withText[withText.length - 1] : false;
}
/* Zustand eines Records zwischen zwei Releases: same (gleicher text_key, ohne Text), raw (Rohvergleich), add, del,
   none, notext (enthalten, aber ohne erfassten Wortlaut; missing nennt die Releases). raw/add/del liefern die
   kanonischen Fassungen va/vb zum Auflösen; a/b tragen den Text nur, wenn er schon im Feld content steht. */
function nsxHkRecordState(d, fromRel, toRel) {
  var va = nsxHkVersionAt(d, fromRel), vb = nsxHkVersionAt(d, toRel);
  if (va === false || vb === false) return { state: "notext", missing: nsxHkMissing(va, vb, fromRel, toRel) };
  if (!va && !vb) return { state: "none" };
  return nsxHkPairState(d, va, vb);
}
function nsxHkMissing(va, vb, fromRel, toRel) {
  var out = va === false ? [fromRel] : [];
  if (vb === false && toRel !== fromRel) out.push(toRel);
  return out;
}
function nsxHkKey(v) { return v ? v.text_key || "" : ""; }
function nsxHkTextOf(v) { return v ? nsxHkComparisonText(v) : null; }
function nsxHkPairState(d, va, vb) {
  var ca = va ? nsxHkCanonicalVersion(d, va) : null, cb = vb ? nsxHkCanonicalVersion(d, vb) : null;
  var ka = nsxHkKey(va), kb = nsxHkKey(vb);
  if (ka && ka === kb) return { state: "same", text_key: ka, a: nsxHkTextOf(ca), b: nsxHkTextOf(ca) };
  var out = { state: !va ? "add" : !vb ? "del" : "raw", a: nsxHkTextOf(ca), b: nsxHkTextOf(cb), va: ca, vb: cb };
  if (out.state === "raw") { out.text_key_a = ka; out.text_key_b = kb; }
  return out;
}

/* Spezifikationstabelle in Angaben zerlegen (Classic-Funktionen und -Typen, Adaptive-API-Tabellen); sonst ein Feld
   mit der Beschriftung textLabel. Beschriftungen gelten mit folgendem Doppelpunkt („Kind:“, Adaptive) oder Leerzeichen
   (Classic) und werden unabhängig von ihrer Reihenfolge gesammelt: Ab R23-11 steht „Header file“ in den
   Adaptive-Tabellen vorn, ab R24-11 fehlt „Symbol“ (Aufnahme 2026-10-19 09:39). */
var NSX_HK_FIELD_SETS = [
  // Anforderungen der RS-Dokumente (Konzept D, D-12): Felder einer Anforderung mit Doppelpunkt
  ["Type", "Description", "Rationale", "Additional Information", "Dependencies", "Use Case", "Supporting Material"],
  ["Service Name", "Syntax", "Service ID [hex]", "Sync/Async", "Reentrancy", "Parameters (in)", "Parameters (inout)",
   "Parameters (out)", "Return value", "Description", "Available via"],
  ["Name", "Kind", "Type", "Derived from", "Elements", "Range", "Description", "Variation", "Available via"],
  ["Kind", "Header file", "Forwarding header file", "Forwarding header", "Scope", "Symbol", "Syntax", "Template param",
   "Parameters (in)", "Parameters (inout)", "Parameters (out)", "Return value", "Exception Safety", "Thread Safety",
   "Errors", "Violations", "Port Interfaces", "Description"]
];
// Erstes Vorkommen ab ``from`` als eigenes Wort, mit Doppelpunkt bevorzugt
function nsxHkFindLabel(t, lab, from) {
  var colon = -1, plain = -1, i = from;
  while (colon < 0 && (i = t.indexOf(lab, i)) >= 0) {
    var kind = nsxHkLabelAt(t, lab, i);
    if (kind === ":") colon = i;
    else if (kind === " " && plain < 0) plain = i;
    i += lab.length;
  }
  if (colon >= 0) return { at: colon, len: lab.length + 1 };
  return plain >= 0 ? { at: plain, len: lab.length } : null;
}
// Art des Vorkommens an Stelle i: „:“ (mit Doppelpunkt), „ “ (eigenes Wort), sonst ""
function nsxHkLabelAt(t, lab, i) {
  if (i > 0 && t.charAt(i - 1) !== " ") return "";
  var after = t.charAt(i + lab.length);
  if (after === ":") return ":";
  return after === " " || after === "" ? " " : "";
}
// Treffer eines Beschriftungssatzes in Tabellenreihenfolge; eine Beschriftung, die erst vor der vorigen steht
// (umgestellte Tabelle), wird vom Anfang an gesucht. Überlappende Treffer entfallen.
function nsxHkLabelHits(t, set) {
  var hits = [], pos = 0;
  set.forEach(function (lab) {
    var h = nsxHkFindLabel(t, lab, pos) || nsxHkFindLabel(t, lab, 0);
    if (!h || nsxHkClashes(hits, h, lab)) return;
    hits.push({ label: lab, at: h.at, len: h.len });
    if (h.at >= pos) pos = h.at + h.len;
  });
  hits.sort(function (a, b) { return a.at - b.at || b.len - a.len; });
  var kept = [];
  hits.forEach(function (h) {
    var prev = kept[kept.length - 1];
    if (!prev || h.at >= prev.at + prev.len) kept.push(h);
  });
  return kept;
}
function nsxHkOverlaps(a, b) { return a.at < b.at + b.len && b.at < a.at + a.len; }
function nsxHkClashes(hits, h, lab) {
  return hits.some(function (x) { return x.label === lab || nsxHkOverlaps(h, x); });
}
function nsxHkParseFields(text, textLabel) {
  var t = String(text || "").replace(/\s+/g, " ").trim(), best = null;
  NSX_HK_FIELD_SETS.forEach(function (set) {
    var kept = nsxHkLabelHits(t, set);
    if (kept.length >= 2 && kept.length > (best ? best.length : 0)) best = kept;
  });
  if (!best) return [{ label: textLabel, value: t }];
  var out = [];
  if (best[0].at > 0) out.push({ label: textLabel, value: t.slice(0, best[0].at).trim() });
  best.forEach(function (h, k) {
    var end = k + 1 < best.length ? best[k + 1].at : t.length;
    out.push({ label: h.label, value: t.slice(h.at + h.len, end).trim() });
  });
  return out;
}

/* Wortgenauer Vergleich in einer Zeile: entfallene Wörter durchgestrichen, neue hinterlegt (Tokenisierung und
   Opcodes wie TextDiff.wordDiff; ohne static/text-diff.js alt durchgestrichen, neu hinterlegt) */
function nsxHkWordDiff(a, b) {
  var td = typeof globalThis !== "undefined" ? globalThis.TextDiff : null;
  a = a || ""; b = b || "";
  if (!td || !td.opcodes) return nsxHkPlainDiff(a, b);
  var re = /[<>\-]|[\wÀ-ɏ]+|[^\s\wÀ-ɏ<>\-]+|\s+/g, A = a.match(re) || [], B = b.match(re) || [];
  return td.opcodes(A, B).map(function (op) { return nsxHkDiffOp(op, A, B); }).join("");
}
function nsxHkPlainDiff(a, b) {
  return (a ? '<del class="ve-word-deleted">' + nsxHkEsc(a) + "</del> " : "") + (b ? '<ins class="ve-word-added">' + nsxHkEsc(b) + "</ins>" : "");
}
function nsxHkDiffOp(op, A, B) {
  var sa = A.slice(op[1], op[2]).join(""), sb = B.slice(op[3], op[4]).join("");
  if (op[0] === "equal") return nsxHkEsc(sb);
  var out = op[0] !== "insert" && sa.trim() ? '<del class="ve-word-deleted">' + nsxHkEsc(sa) + "</del>" : "";
  if (op[0] !== "delete") out += sb.trim() ? '<ins class="ve-word-added">' + nsxHkEsc(sb) + "</ins>" : nsxHkEsc(sb);
  return out;
}
/* Vergleich zweier Fassungen: [{label, kind: same|chg|add|del, a, b, html}] */
function nsxHkFieldDiff(ta, tb, textLabel) {
  var fa = ta ? nsxHkParseFields(ta, textLabel) : [], fb = tb ? nsxHkParseFields(tb, textLabel) : [], ma = {}, mb = {}, order = [];
  fa.forEach(function (f) { ma[f.label] = f.value; if (order.indexOf(f.label) < 0) order.push(f.label); });
  fb.forEach(function (f) { mb[f.label] = f.value; if (order.indexOf(f.label) < 0) order.push(f.label); });
  return order.map(function (l) {
    var a = ma[l], b = mb[l], kind = a === undefined ? "add" : b === undefined ? "del" : a === b ? "same" : "chg";
    return { label: l, kind: kind, a: a, b: b, html: kind === "chg" ? nsxHkWordDiff(a, b) : nsxHkEsc(b !== undefined ? b : a) };
  });
}
/* Felddiff als Liste (Inspektor); neue und entfallene Records nur mit Syntax und Beschreibung. L: Beschriftungen */
function nsxHkDiffDl(x, L) {
  var ch = (x.fields || []).filter(function (f) { return f.kind !== "same"; });
  if (x.state === "add" || x.state === "del") ch = ch.filter(function (f) { return f.label === "Syntax" || f.label === "Description"; });
  return '<dl class="nsx-hdl">' + ch.map(function (f) {
    return '<dt>' + nsxHkEsc(f.label) + ' <span class="nsx-hk nsx-hk-' + f.kind + '">' + nsxHkEsc(L[f.kind] || "") + "</span></dt>" +
      '<dd class="nsx-hd-' + f.kind + '">' + (f.kind === "del" ? "<del>" + nsxHkEsc(f.a) + "</del>" : f.html) + "</dd>";
  }).join("") + "</dl>";
}

/* Wortlaut über static/wortlaut.js (dieselbe Auflösung wie Versions-Explorer und fold.js), je Seitenwurzel einmal.
   loadKShard: Lader von static/kshard.js aus ns-index.js. text(version, id): Vergleichstext oder null (Lücke). */
var nsxHkWordings = {};
function nsxHkLoadScript(src, ready) {
  return new Promise(function (resolve, reject) {
    var sc = document.createElement("script");
    sc.src = src;
    sc.onload = function () { if (ready()) resolve(); else reject(new Error("Lücke: " + src)); };
    sc.onerror = function () { reject(new Error("Lücke: " + src)); };
    document.head.appendChild(sc);
  });
}
function nsxHkWording(siteRoot, loadKShard) {
  if (!nsxHkWordings[siteRoot]) {
    var st = { root: siteRoot, loadKShard: loadKShard, ready: null, cache: typeof WeakMap === "function" ? new WeakMap() : null };
    nsxHkWordings[siteRoot] = {
      version: function (v) { return nsxHkResolved(st, v); },
      text: function (v, id) { return nsxHkResolvedText(st, v, id); }
    };
  }
  return nsxHkWordings[siteRoot];
}
function nsxHkWortlautLib(st) {
  var g = typeof globalThis !== "undefined" ? globalThis : {};
  if (g.Wortlaut && g.KShard) return Promise.resolve(g.Wortlaut);
  if (!st.ready) {
    st.ready = st.loadKShard().then(function () {
      return g.Wortlaut || nsxHkLoadScript(st.root + "static/wortlaut.js", function () { return !!g.Wortlaut; });
    }).then(function () { return g.Wortlaut; });
    st.ready.catch(function () { st.ready = null; });
  }
  return st.ready;
}
// Fassung mit aufgelöstem Wortlaut (Kopie, das geladene Dokument bleibt unverändert); je Fassung einmal
function nsxHkInline(v) { return typeof v.content === "string" && v.w == null; }
function nsxHkResolved(st, v) {
  if (!v || nsxHkInline(v)) return Promise.resolve(v);
  var hit = st.cache && st.cache.get(v);
  if (hit) return hit;
  var p = nsxHkWortlautLib(st).then(function (W) {
    if (v.w != null && !W.isRef(v.w)) throw W.Luecke("Daten fehlen: Verweis " + JSON.stringify(v.w));
    return W.resolveRecord(v, W.page(st.root));
  });
  if (st.cache) {
    st.cache.set(v, p);
    p.catch(function () { st.cache.delete(v); });
  }
  return p;
}
function nsxHkResolvedText(st, v, id) {
  return nsxHkResolved(st, v).then(nsxHkComparisonText, function (err) {
    nsxHkWarn("Wortlaut nicht geladen (" + (id || (v && v.version_id) || "") + "): " + ((err && err.message) || err));
    return null;
  });
}
function nsxHkWarn(msg) {
  if (typeof console !== "undefined" && console.warn) console.warn("ns-index: " + msg);
}

/* Vergleich eines Records o ({id, doc, …}) für das Paar pr; setzt state, fields, first, missing. ctx: {nsxHkWording,
   textLabel, firstRelease(doc, fallback)}. Gibt o oder eine Zusage darauf zurück. */
function nsxHkCompareRecord(o, pr, ctx) {
  if (!o.doc) { o.state = "none"; return o; }
  var cmp = nsxHkRecordState(o.doc, pr.from, pr.to);
  o.first = ctx.firstRelease(o.doc, pr.to);
  o.state = cmp.state;
  o.missing = cmp.missing;
  if (cmp.state === "same") o.fields = [];
  if (!cmp.va && !cmp.vb) return o;     // same, none, notext: kein Wortlaut nötig
  return Promise.all([nsxHkTextIfAny(ctx, cmp.va, o.id), nsxHkTextIfAny(ctx, cmp.vb, o.id)]).then(function (t) {
    return nsxHkApplyTexts(o, cmp.state, t, ctx.textLabel);
  });
}
// Vergleichstext einer Fassung; "" ohne Fassung, null bei einer Lücke
function nsxHkTextIfAny(ctx, v, id) { return v ? ctx.wording.text(v, id) : ""; }
function nsxHkChanged(f) { return f.kind !== "same"; }
/* Fließtext ohne Feldbeschriftungen (SWS-Anforderungen): das einzige Feld ist die Beschreibung, damit die Mitte ihn wie
   Description im Fließtext (.desc) zeigt statt in der Eigenschaftstabelle (Konzept D, D-12). */
function nsxHkProseAsDescription(fields, textLabel) {
  if (fields.length === 1 && fields[0].label === textLabel) fields[0].label = "Description";
  return fields;
}
function nsxHkApplyTexts(o, state, t, textLabel) {
  if (t[0] === null || t[1] === null) { o.state = "gap"; return o; }
  o.fields = nsxHkProseAsDescription(nsxHkFieldDiff(t[0], t[1], textLabel), textLabel);
  if (state === "raw") o.state = o.fields.some(nsxHkChanged) ? "chg" : "same";
  return o;
}

/* Hinweis eines Records ohne Felddiff: keine Daten, Wortlaut nicht erfasst (mit Release), nicht geladen, gleich.
   n/m: Anzahl betroffener bzw. verglichener Records (Zeilen mit mehreren Records) */
function nsxHkGapText(x, n, m, L) {
  var many = n > 1 || m > 1, rel = (x.missing || []).join(", ");
  var key = { none: "nodata", notext: many ? "notextn" : "notextrel", gap: many ? "gapn" : "gap" }[x.state] || "same";
  return String(L[key] || "").replace("{n}", n).replace("{m}", m).replace("{rel}", rel);
}
/* Je Zustand notext/gap eine ruhige Zeile statt einer Marke je Member (Zeilen mit mehreren Records) */
function nsxHkGapLines(list, L) {
  var total = list.filter(function (x) { return x.state !== "none"; }).length + (list.same || 0);
  return ["notext", "gap"].map(function (st) {
    var xs = list.filter(function (x) { return x.state === st; }), missing = [];
    if (!xs.length) return "";
    xs.forEach(function (x) { (x.missing || []).forEach(function (r) { if (missing.indexOf(r) < 0) missing.push(r); }); });
    missing.sort(nsxHkCmpRelease);
    return '<p class="nsx-hint nsx-h' + st + '">' + nsxHkEsc(nsxHkGapText({ state: st, missing: missing }, xs.length, total, L)) + "</p>";
  }).join("");
}
function nsxHkQuiet(x) { return x.state === "notext" || x.state === "gap"; }

/* Herkunft der Vergleichsbasis (Feedback 03.12.: die Seitenleiste nennt die tatsächliche Basis, passend zum Tooltip
   der Zelle): release (gewähltes Release), shift (das gewählte Release enthält das Element nicht, Basis rückt zur
   nächstgelegenen Fassung), cell (angeklickte Zelle), prev (vorige Fassung). Feedback 07.12.: Wartungslinien sind
   gemergt, ein Vergleich über den Wartungszweig (branch) entfällt. */
function nsxHkBaseNote(origin, globalRel, L) {
  if (origin === "shift") return String(L.baseshift || "").replace("{rel}", globalRel || "");
  return { release: L.baserel, cell: L.basecell, prev: L.baseprev }[origin] || "";
}
/* Kopf des Abschnitts „Änderungen“: Überschrift „Änderungen in <neuer> gegenüber <älter>“ (Feedback 04.12.: der
   Vergleich ist gerichtet, das neuere gegen das ältere Release, gleich in welcher Richtung geklickt wurde), Paar
   (chronologisch, auch in RTL von links nach rechts, damit der Pfeil zum neueren Release zeigt), Herkunft der Basis */
function nsxHkPairHead(pr, origin, globalRel, L) {
  var base = pr.base || pr.from;
  var head = L.changespair ? nsxHkFill(L.changespair, { to: pr.to, from: pr.from }) : String(L.changesvs || L.changes || "").replace("{rel}", base);
  return "<h4>" + nsxHkEsc(head) + '</h4><p class="nsx-hpair" data-from="' +
    nsxHkEsc(pr.from || "") + '" data-to="' + nsxHkEsc(pr.to || "") + '" data-base="' + nsxHkEsc(base) + '"><span dir="ltr"><code>' +
    nsxHkEsc(pr.from) + '</code> <span aria-hidden="true">→</span> <code>' + nsxHkEsc(pr.to || "–") + "</code></span></p>" +
    (origin ? '<p class="nsx-hint nsx-hbase" data-origin="' + nsxHkEsc(origin) + '">' + nsxHkEsc(nsxHkBaseNote(origin, globalRel, L)) + "</p>" : "");
}
/* Zusatz im Tooltip einer Zelle: gegen welche Basis Zeigen oder Anklicken vergleicht (Feedback 04.12.: jede Spalte,
   auch ohne Fassung; stt bleibt für bestehende Aufrufer im Kopf) */
function nsxHkCmpSuffix(pr, stt, L) {
  if (!pr.from) return "";
  return " · " + String(L.cmp || "").replace("{rel}", pr.base || pr.from);
}

/* Requirement-Vorschau: Fassung des gewählten Release mit Wortlaut, sonst die letzte davor, sonst die letzte */
function nsxHkPreviewVersion(data, rel) {
  var all = (data && data.versions || []), captured = all.filter(nsxHkHasText);
  if (!captured.length) return null;
  var exact = captured.filter(function (v) { return rel && v.release === rel; })[0];
  if (exact) return exact;
  var at = rel ? all.map(function (v) { return v.release; }).indexOf(rel) : -1;
  var prior = at < 0 ? [] : all.slice(0, at + 1).filter(nsxHkHasText);
  return prior.length ? prior[prior.length - 1] : captured[captured.length - 1];
}

/* ---- Fixierter Vergleich (Feedback 03.12.: Klick auf eine Release-Zelle fokussiert die API und hält Pfeil,
   Zeilenmarkierung und Diff fest, bis ein anderes Element oder eine andere Zelle fokussiert wird; Escape oder ein
   erneuter Klick löst). pin = {name, target, base, kind}: base null folgt dem gewählten Release (mit derselben
   Verschiebung wie beim Zeigen), sonst eine eigens gewählte Basis (Umschalt-Klick: cell, „Mit … vergleichen“: cmp). */
function nsxHkTogglePin(pin, name, rel, globalRel, withBase) {
  if (!name) return null;
  var mine = pin && pin.name === name ? pin : null, current = mine ? mine.target : null;
  if (!rel || rel === current) return null;                   // erneuter Klick löst
  if (withBase && mine) return { name: name, target: mine.target, base: rel, kind: "cell" };
  return rel === globalRel ? null : { name: name, target: rel, base: null, kind: "cell" };
}
/* Vergleichspaar eines fixierten Vergleichs für die Zeile name (pairFn: nsxHistoryPair aus ns-index.js), sonst null */
function nsxHkPinPair(pin, name, releases, globalRel, pairFn) {
  if (!pin || pin.name !== name) return null;
  if (!pin.base) return pairFn(name, releases, globalRel, null, pin.target);
  // chronologisch für den Wortdiff
  var ordered = [pin.base, pin.target].sort(nsxHkCmpRelease);
  return { name: name, from: ordered[0], to: ordered[1], base: pin.base, target: pin.target };
}
/* Herkunft der Basis (nsxHkBaseNote) für ein Paar mit oder ohne fixierten Vergleich. Paketprüfung 04.12.: Die Überschrift
   ist gerichtet (»Änderungen in <neuer> gegenüber <älter>«), die Basis ist also das ältere Release. Ist das gewählte
   Release die neuere Seite, ist die Zielzelle der Bezug: fixiert »Basis ist die angeklickte Zelle« (cell), beim Zeigen
   ohne Herkunftszeile (""); »Basis ist das gewählte Release« nur, wenn es das ältere ist. */
function nsxHkSelectedIsNewer(pr, globalRel) { return !!pr.from && pr.base === globalRel && pr.base === pr.to; }
function nsxHkPinOrigin(pin, pr, globalRel) {
  var explicit = pin && pin.base ? (pin.kind === "cmp" ? "prev" : "cell") : "";
  if (explicit || !nsxHkSelectedIsNewer(pr, globalRel)) return explicit || (pr.base === globalRel ? "release" : "shift");
  return pin ? "cell" : "";
}
/* Fragmentteile eines fixierten Vergleichs: cmp=<Ziel>[&cmpbase=<Basis>] (teilbarer Link) und zurück */
function nsxHkPinParams(pin) {
  if (!pin) return [];
  return ["cmp=" + pin.target].concat(pin.base ? ["cmpbase=" + pin.base] : []);
}
function nsxHkParam(params, key) {
  var hit = (params || []).filter(function (x) { return x.split("=")[0] === key; })[0];
  return hit ? hit.slice(key.length + 1) : "";
}
function nsxHkPinFromParams(name, params) {
  var target = nsxHkParam(params, "cmp"), base = nsxHkParam(params, "cmpbase");
  if (!name || !target) return null;
  return { name: name, target: target, base: base || null, kind: "cell" };
}
function nsxHkSamePin(a, b) {
  if (!a || !b) return a === b;
  return a.name === b.name && a.target === b.target && (a.base || null) === (b.base || null);
}
/* Fragment ohne alte cmp/cmpbase-Teile, mit denen des Vergleichs (ohne Verlaufseintrag) */
function nsxHkWritePinHash(pin) {
  var parts = (location.hash || "").replace(/^#/, "").split("&").filter(function (x) {
    var k = x.split("=")[0];
    return x && k !== "cmp" && k !== "cmpbase";
  });
  var next = parts.concat(nsxHkPinParams(pin)).join("&");
  next = next ? "#" + next : "";
  if (next === (location.hash || "")) return;
  try { history.replaceState(history.state, "", location.pathname + location.search + next); } catch (e) { /* file:// */ }
}
/* Zellen der Gliederung: Markierung und aria-pressed des fixierten Vergleichs */
function nsxHkMarkPin(root, pin) {
  root.querySelectorAll(".nsx-ol .nsx-hc.sel").forEach(function (x) { x.classList.remove("sel"); });
  root.querySelectorAll('.nsx-ol a.nsx-oi .nsx-hc[aria-pressed="true"]').forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
  if (!pin) return;
  var row = '.nsx-ol a.nsx-oi[data-n="' + CSS.escape(pin.name) + '"] ';
  root.querySelectorAll(row + '.nsx-hc[data-rel="' + CSS.escape(pin.target) + '"]').forEach(function (x) {
    x.classList.add("sel");
    x.setAttribute("aria-pressed", "true");
  });
}

/* ---- Tastatur im Release-Raster: Pfeil rechts (RTL: links) vom Zeilenlink in die Zellen, links/rechts und
   Pos1/Ende in der Zeile, auf/ab in dieselbe Spalte der Nachbarzeile, Eingabe/Leertaste wie Klick (mit Umschalt:
   Basis), Escape löst. Zellen bleiben tabindex=-1 (ein Tabstopp je Zeile). Feedback 04.12.: jede Spalte ist ein
   Vergleichsziel, auch ein Release ohne das Element (vor der Einführung, nach dem Entfall). */
function nsxHkOccupied(cell) { return /\bnsx-hc-(add|chg|pre|cap|del)\b/.test(cell.className); }
function nsxHkRowCells(row) {
  return Array.prototype.slice.call(row.querySelectorAll(":scope > .nsx-hcells > .nsx-hc"));
}
function nsxHkEntryCell(row) {
  var cells = nsxHkRowCells(row);
  return cells.filter(function (c) { return c.classList.contains("sel"); })[0] ||
    cells.filter(function (c) { return c.classList.contains("cur"); })[0] || cells.filter(nsxHkOccupied)[0] || cells[0] || null;
}
function nsxHkVisibleRow(x) { return x.matches("a.nsx-oi-h") && !!x.offsetParent; }
function nsxHkNeighborRow(row, dir) {
  var x = row;
  do { x = dir > 0 ? x.nextElementSibling : x.previousElementSibling; }
  while (x && !nsxHkVisibleRow(x));
  return x;
}
function nsxHkCellOf(el) { return el && el.closest ? el.closest("a.nsx-oi .nsx-hc") : null; }
var NSX_HK_KEYS = { ArrowRight: 1, ArrowLeft: -1, Home: "home", End: "end", ArrowDown: "down", ArrowUp: "up" };
function nsxHkNextCell(cell, key, rtl) {
  var row = cell.closest("a.nsx-oi"), cells = nsxHkRowCells(row), i = cells.indexOf(cell), step = NSX_HK_KEYS[key];
  if (step === "home" || step === "end") return cells[step === "home" ? 0 : cells.length - 1] || null;
  if (typeof step === "number") return cells[i + (rtl ? -step : step)] || null;
  var next = nsxHkNeighborRow(row, step === "down" ? 1 : -1);
  return next && next.querySelector(':scope > .nsx-hcells > .nsx-hc[data-rel="' + CSS.escape(cell.getAttribute("data-rel")) + '"]');
}
/* Tastaturbedienung an der Gliederung; on: {activate(cell, shift), escape(cell), preview(cell), leave()} */
function nsxHkInstallCellKeys(outline, on) {
  outline.addEventListener("keydown", function (ev) { nsxHkCellKey(ev, outline, on); });
  outline.addEventListener("focusin", function (ev) {
    var c = nsxHkCellOf(ev.target);
    if (c) on.preview(c);
  });
  outline.addEventListener("focusout", function (ev) { if (!nsxHkCellOf(ev.relatedTarget)) on.leave(); });
}
function nsxHkCellKey(ev, outline, on) {
  var cell = nsxHkCellOf(ev.target), rtl = getComputedStyle(outline).direction === "rtl";
  if (!cell) return nsxHkRowKey(ev, rtl);
  var next = NSX_HK_KEYS[ev.key] !== undefined ? nsxHkNextCell(cell, ev.key, rtl) : null;
  if (next) next.focus();
  else if (ev.key === "Enter" || ev.key === " ") on.activate(cell, ev.shiftKey);
  else if (ev.key === "Escape") on.escape(cell);
  else return;
  ev.preventDefault();
  ev.stopPropagation();
}
function nsxHkRowKey(ev, rtl) {
  var row = ev.target.closest && ev.target.closest("a.nsx-oi-h");
  if (!row || ev.key !== (rtl ? "ArrowLeft" : "ArrowRight")) return;
  var cell = nsxHkEntryCell(row);
  if (!cell) return;
  ev.preventDefault();
  cell.focus();
}

/* Escape löst einen fixierten Vergleich (nicht in Eingabefeldern und Dialogen); erst danach schließt ein weiteres
   Escape etwa das schwebende Elemente-Panel. active(): Vergleich fixiert; release(cell): lösen. */
function nsxHkInField(el) { return !!(el && el.closest && el.closest("input, textarea, select, dialog, [contenteditable]")); }
function nsxHkOnEscape(root, active, release) {
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape" || nsxHkInField(ev.target)) return;
    if (!root.isConnected || !active()) return;
    ev.preventDefault();
    ev.stopPropagation();
    release(nsxHkCellOf(ev.target));
  }, true);
}

/* Konzept D (D-12): Standardvergleich ohne gewählte Zelle. Letzte abweichende Fassung vor rel: das letzte bestehende
   Release vor dem letzten Wechsel (row.changes) bis rel. null, wenn rel nicht besteht (Lücke: gapView) oder die Fassung
   keinen Vorgänger hat. row: {releases, changes} (Releases der Zeile), cmp: Ordnung der Seite. */
function nsxHkPrevWording(row, rel, cmp) {
  if (!rel || row.releases.indexOf(rel) < 0) return null;
  var since = row.changes.filter(function (x) { return cmp(x, rel) <= 0; }).sort(cmp).pop();
  var before = since ? row.releases.filter(function (x) { return cmp(x, since) < 0; }).sort(cmp) : [];
  return before.length ? before[before.length - 1] : null;
}

/* ---- Übergänge eines Records (Konzept D, D-8; die rechte Spalte der Dokumentseiten nutzt sie in D-13, Modul- und
   Clusteransicht können sie übernehmen). Je Wechsel {from, to, state: add|chg|del|notext|same, a, b} in Achsenfolge;
   a/b sind die Fassungen (from null: Einführung oder Wiederaufnahme). L.chain: Releases des Kontexts (Store-Tags):
   ein Release der Kette ohne Fassung nach einer Fassung ist ein Entfall, die nächste Fassung eine Wiederaufnahme;
   ohne Kette zählen nur die Releases der Fassungen und lifecycle.dropped_in. L.same: auch unveränderte Übergänge. */
function nsxHkTransitions(record, L) {
  var opts = L || {}, at = nsxHkLastByRelease(record), out = [], prev = null;
  nsxHkChainOf(record, opts.chain, at).forEach(function (rel) {
    var v = at[rel] || null, step = nsxHkStep(prev, v, rel);
    if (nsxHkShown(step, opts.same)) out.push(step);
    prev = v ? { rel: rel, v: v } : null;
  });
  return out;
}
function nsxHkShown(step, withSame) { return !!step && (withSame || step.state !== "same"); }
// Je Release die Fassung mit Wortlaut, sonst die letzte
function nsxHkTakes(at, v) { return !at[v.release] || nsxHkHasText(v); }
function nsxHkLastByRelease(record) {
  var at = {};
  (record && record.versions || []).forEach(function (v) {
    if (v.release && nsxHkTakes(at, v)) at[v.release] = v;
  });
  return at;
}
function nsxHkChainOf(record, chain, at) {
  var rels = (chain || []).slice(), dropped = ((record && record.lifecycle) || {}).dropped_in || [];
  Object.keys(at).concat(dropped.slice(0, 1)).forEach(function (r) { if (rels.indexOf(r) < 0) rels.push(r); });
  return rels.sort(nsxHkCmpChain);
}
// Reihenfolge: die der Seite (releaseOrder), sonst die Ordinalzahl der Release-Achse, sonst Zeichenvergleich
function nsxHkOrdinal(rel) {
  var A = typeof globalThis !== "undefined" ? globalThis.ReleaseAxis : null, row = A && A.resolve ? A.resolve(rel) : null;
  return row ? row.ordinal : null;
}
function nsxHkCmpChain(a, b) {
  if (NsxHistory.releaseOrder) return NsxHistory.releaseOrder(a, b);
  var x = nsxHkOrdinal(a), y = nsxHkOrdinal(b);
  return x !== null && y !== null && x !== y ? x - y : nsxHkCmpText(a, b);
}
function nsxHkSameText(a, b) {
  var ka = nsxHkKey(a), kb = nsxHkKey(b);
  return ka || kb ? ka === kb : nsxHkComparisonText(a) === nsxHkComparisonText(b);
}
function nsxHkStep(prev, v, rel) {
  if (!v) return prev ? { from: prev.rel, to: rel, state: "del", a: prev.v, b: null } : null;
  if (!prev) return { from: null, to: rel, state: "add", a: null, b: v };
  var state = !nsxHkHasText(prev.v) || !nsxHkHasText(v) ? "notext" : nsxHkSameText(prev.v, v) ? "same" : "chg";
  return { from: prev.rel, to: rel, state: state, a: prev.v, b: v };
}

/* Platzhalter {name} einer Vorlage füllen (Überschrift des Vergleichs) */
function nsxHkFill(tmpl, map) {
  return String(tmpl || "").replace(/\{(\w+)\}/g, function (m, k) { return map[k] == null ? m : map[k]; });
}

var NsxHistory = {
  // Reihenfolge der Releases (ns-index.js setzt nsxHistCompareRelease); ohne sie Zeichenvergleich
  releaseOrder: null,
  isRef: nsxHkIsRef,
  hasText: nsxHkHasText,
  comparisonText: nsxHkComparisonText,
  canonicalVersion: nsxHkCanonicalVersion,
  recordState: nsxHkRecordState,
  parseFields: nsxHkParseFields,
  wordDiff: nsxHkWordDiff,
  fieldDiff: nsxHkFieldDiff,
  diffDl: nsxHkDiffDl,
  wording: nsxHkWording,
  compareRecord: nsxHkCompareRecord,
  gapText: nsxHkGapText,
  gapLines: nsxHkGapLines,
  quiet: nsxHkQuiet,
  baseNote: nsxHkBaseNote,
  pairHead: nsxHkPairHead,
  cmpSuffix: nsxHkCmpSuffix,
  previewVersion: nsxHkPreviewVersion,
  transitions: nsxHkTransitions,
  prevWording: nsxHkPrevWording,
  togglePin: nsxHkTogglePin,
  pinPair: nsxHkPinPair,
  pinOrigin: nsxHkPinOrigin,
  pinParams: nsxHkPinParams,
  pinFromParams: nsxHkPinFromParams,
  samePin: nsxHkSamePin,
  writePinHash: nsxHkWritePinHash,
  markPin: nsxHkMarkPin,
  nextCell: nsxHkNextCell,
  installCellKeys: nsxHkInstallCellKeys,
  onEscape: nsxHkOnEscape
};
if (typeof globalThis !== "undefined") globalThis.NsxHistory = NsxHistory;
if (typeof module === "object" && module.exports) module.exports = NsxHistory;
