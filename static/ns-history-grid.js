/*
 * ns-history-grid.js — Release-Raster der Historie (ns-index.js, Kompaktansicht): Farben der Release-Spalten, Zustand
 * und Lebenslauf einer Zeile, Zellen mit Versionsspannen und Entfall-Bereichen, Zustandszeile des Vergleichs.
 *
 * Feedback des Eigentümers vom 04.12.2026: (B) die Farbe eines Release ist sein Ordnungsindex auf der Release-Achse der
 * Seite, benachbarte Releases haben benachbarte, unterscheidbare Farben, die Legende nennt die erste und letzte Spalte;
 * (C) der Vergleich ist gerichtet (neueres gegen älteres Release), ein Entfall heißt Entfall, zwei Releases ohne das
 * Element heißen genau so; Entfall-Bereiche sind ein Block wie unveränderte Spannen; (E) Gruppenköpfe (Überschriften)
 * ohne Release-Farbe.
 * Feedback des Eigentümers vom 07.12.2026: nur Balken (keine Markierungen für »neu« und »geändert«), Legende in einer
 * eigenen Zeile über dem Raster, Wartungslinien gemergt (R3.2.3 ist eine gewöhnliche Spalte in Versionsfolge), Spalten
 * nur für Releases, in denen ein Element der Seite vorkommt.
 *
 * ns-index.js lädt die Datei mit static/ns-history.js vor dem ersten Start und übernimmt ihre Funktionen in
 * window.NsxHistory; Node-Tests laden sie über ns-index.js mit. Reine Funktionen, Namen mit Vorsilbe nsxHg, nach außen
 * nur window.NsxHistoryGrid.
 */
"use strict";

/* global module, NsxHistory */

function nsxHgEsc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}
/* Chronologische Ordnung (NsxHistory.releaseOrder = nsxHistCompareRelease aus ns-index.js), sonst Zeichenvergleich */
function nsxHgCmp(a, b) {
  var kit = typeof NsxHistory !== "undefined" ? NsxHistory : null;
  if (kit && kit.releaseOrder) return kit.releaseOrder(a, b);
  return String(a || "") < String(b || "") ? -1 : String(a || "") > String(b || "") ? 1 : 0;
}
function nsxHgFill(tmpl, map) {
  return String(tmpl || "").replace(/\{(\w+)\}/g, function (m, k) { return map[k] == null ? m : map[k]; });
}

/* Release-Farben: Farbkoordinate ist der Ordnungsindex der Spalte auf der Release-Achse der Seite (Classic 2.1.20 …
   R25-11, Adaptive R17-03 … R25-11), nicht die Versionsnummer. Gleich große Schritte auf einem Bogen konstanter
   Helligkeit und Buntheit im OKLCH-Farbraum von Rot (25°) nach Violett (305°): Nachbarn sind benachbart und gleich weit
   voneinander entfernt (gleicher Abstand in OKLab), der dunkle Ring des gewählten Release hat auf jeder Farbe mindestens
   5,8:1 (hell, L 0,66) bzw. 8,4:1 (dunkel, L 0,76). Beide Bögen liegen ganz im sRGB-Farbraum. */
var NSX_HG_PALETTE = { light: [0.66, 0.112], dark: [0.76, 0.12], hue: [25, 305] };
function nsxHgSrgb8(x) {
  x = Math.min(1, Math.max(0, x));
  return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055));
}
function nsxHgOklchRgb(L, C, h) {
  var a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  var l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3),
    s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(nsxHgSrgb8);
}
/* Farbe der Spalte i von n (theme: light|dark) als [r, g, b] */
function nsxHgReleaseRgb(i, n, theme) {
  var lc = NSX_HG_PALETTE[theme] || NSX_HG_PALETTE.light, hue = NSX_HG_PALETTE.hue, t = n > 1 ? i / (n - 1) : 0;
  return nsxHgOklchRgb(lc[0], lc[1], hue[0] + (hue[1] - hue[0]) * t);
}
function nsxHgRgbCss(rgb) { return "rgb(" + rgb.join(", ") + ")"; }
function nsxHgGradient(stops) {
  return "linear-gradient(to right," + (stops.length > 1 ? stops : stops.concat(stops)).join(",") + ")";
}
/* Farbachse des Universums der Seite (Nachbesserung 04.12.: dasselbe Release hat auf allen Seiten eines Universums
   dieselbe Farbe): Hauptlinie der Plattform auf der festen Release-Achse (static/release-axis.js) ohne Menü-Sonderzeilen
   (TC-1.x liegen auf keiner dieser Ketten) und ohne nicht veröffentlichte Releases. Veröffentlicht ist, was das Menü des
   Universums nennt (window.__autodocsRelease.u[...].r), dazu die Jahres-Releases R17-03 …, die die Historie seit der
   gemeinsamen Veröffentlichung aller Plattformen führt (Adaptive-Spalten R17-03 … R19-03 außerhalb des Menüs), und die
   Releases der Classic-Ära (fo_era classic: 2.1, 3.0, 3.1, 3.2; Feedback 04.12. abends, Frage zur 3.x-Reihe: das Raster
   liest die Alt-Fassungen R2.1.20 … R3.2.3, die Farbe eines Release bleibt auf Seiten mit und ohne 3.x gleich).
   Feedback 07.12.: Wartungslinien sind gemergt; die Achse nimmt alle Linien der Plattform in Versionsfolge (3.2 zwischen
   3.1 und 4.0) und gibt jeder ihre eigene Farbe. Foundation 1.0 (nur XSD) fällt heraus. null ohne Achse oder
   Universum. */
var NSX_HG_PLATFORM = { classic: "CP", adaptive: "AP", foundation: "FO" };
var NSX_HG_YEAR_RELEASE = /^R\d{2}-\d{2}$/;
function nsxHgMenu(cfg) {
  var uni = cfg ? cfg.page : "", u = cfg && cfg.u ? cfg.u[uni] : null;
  return u && NSX_HG_PLATFORM[uni] ? u.r || null : null;
}
function nsxHgAlwaysOnAxis(axis, key, plat) {
  var row = NSX_HG_YEAR_RELEASE.test(key) ? null : axis.resolve(key, plat);
  return !row || row.fo_era === "classic";
}
function nsxHgUniverseAxis(axis, cfg) {
  var menu = nsxHgMenu(cfg), plat = menu ? NSX_HG_PLATFORM[cfg.page] : "";
  if (!menu || !axis) return null;
  var listed = {};
  menu.forEach(function (rel) {
    var row = axis.resolve(rel, plat);
    if (row) listed[row.key] = true;
  });
  var keys = axis.chain(plat).filter(function (key) { return listed[key] || nsxHgAlwaysOnAxis(axis, key, plat); });
  return { plat: plat, keys: keys };
}
/* Classic-Achse als Store-Tags (R2.1.20 … R25-11, mit R3.2.3): nur noch für die Abbildung eines gewählten Release
   (resolvePageRelease), keine Spalten mehr (Feedback 07.12.: Spalten nur für Releases mit einem Element der Seite);
   für andere Universen sowie ohne Achse oder Konfiguration []. */
function nsxHgUniverseColumns(axis, cfg) {
  if (!axis || !axis.canonicalStoreTag) return [];
  if (!cfg || cfg.page !== "classic") return [];
  var uni = nsxHgUniverseAxis(axis, cfg);
  if (!uni) return [];
  return uni.keys.map(function (key) { return axis.canonicalStoreTag(key, uni.plat); }).filter(Boolean);
}
/* Gewähltes Release → Kennung der Seite (Paketprüfung 04.12.): Das Release-Menü verlinkt die Schlüssel der Release-Achse
   (#release=4.3, 4.4, TC-1.1), Spalten und Zeilendaten tragen Store-Tags (R4.3.1, R18-10). Ein Zeichenvergleich ließ
   jedes Element »nicht enthalten« erscheinen (Lückenansicht überall). Abbildung über dieselbe Achsenzeile
   (ReleaseAxis.resolve mit der Plattform des Universums): 4.3 → R4.3.1, 4.4 → R18-10, Foundation 4.3 → R1.3.0. "" wenn
   keine Kennung der Seite passt (TC-1.x ohne zugehöriges Release, Classic 2.1/3.x): das Release gilt dann als
   unbekannt. rels: Release-Kennungen der Seite, axis: ReleaseAxis, cfg: window.__autodocsRelease (beide optional) */
function nsxHgAxisRow(axis, rel, plat) { return axis && axis.resolve ? axis.resolve(rel, plat) : null; }
function nsxHgPageRelease(rel, rels, axis, cfg) {
  if (!rel || rels.indexOf(rel) >= 0) return rel || "";
  var plat = cfg ? NSX_HG_PLATFORM[cfg.page] || null : null, row = nsxHgAxisRow(axis, rel, plat);
  var same = row ? rels.filter(function (x) { var r = nsxHgAxisRow(axis, x, plat); return !!r && r.key === row.key; }) : [];
  return same[0] || "";
}
/* Release-Kennungen aller Zeilen einer Seite (rows: Zeilen nach Name, ns-index.js), einmal je Zeilensatz gesammelt */
var NSX_HG_ROW_RELS = { rows: null, list: [] };
var NSX_HG_REL_ATTRS = ["data-releases", "data-changes", "data-dropped", "data-present"];
function nsxHgRowReleases(rows) {
  if (NSX_HG_ROW_RELS.rows === rows) return NSX_HG_ROW_RELS.list;
  var seen = {};
  Object.keys(rows).forEach(function (n) {
    NSX_HG_REL_ATTRS.map(function (k) { return rows[n].getAttribute(k) || ""; }).join(" ").split(" ")
      .forEach(function (x) { seen[x] = 1; });
  });
  delete seen[""];
  NSX_HG_ROW_RELS = { rows: rows, list: Object.keys(seen) };
  return NSX_HG_ROW_RELS.list;
}
/* Stellung jeder Spalte auf der Farbachse: {index: {Spalte: Rang}, n}; ohne Achse oder mit einer Spalte außerhalb der
   Achse die Spalten der Seite selbst (Rückfall) */
function nsxHgColumnRank(rel, uni, axis) {
  var row = axis.resolve(rel, uni.plat);
  return row ? uni.keys.indexOf(row.key) : -1;
}
function nsxHgColumnRanks(cols, axis, cfg) {
  var uni = nsxHgUniverseAxis(axis, cfg), index = {};
  var all = !!uni && cols.every(function (rel) {
    var at = nsxHgColumnRank(rel, uni, axis);
    index[rel] = at;
    return at >= 0;
  });
  if (all) return { index: index, n: uni.keys.length, axis: uni.keys };
  index = {};
  cols.forEach(function (rel, i) { index[rel] = i; });
  return { index: index, n: cols.length, axis: cols.slice() };
}
/* Farben der Spalten cols als CSS-Variablen an root (--nsx-rel-<Rang>, --nsx-rel-<Rang>-dark, Verlauf der Legende über
   die Farben der Spalten dieser Seite). axis: ReleaseAxis, cfg: window.__autodocsRelease (beide optional) */
function nsxHgInstallPalette(root, cols, axis, cfg) {
  var ranks = nsxHgColumnRanks(cols, axis, cfg), light = [], dark = [];
  cols.forEach(function (rel) {
    var i = ranks.index[rel];
    root.style.setProperty("--nsx-rel-" + i, nsxHgRgbCss(nsxHgReleaseRgb(i, ranks.n, "light")));
    root.style.setProperty("--nsx-rel-" + i + "-dark", nsxHgRgbCss(nsxHgReleaseRgb(i, ranks.n, "dark")));
    light.push("var(--nsx-rel-" + i + ")");
    dark.push("var(--nsx-rel-" + i + "-dark)");
  });
  root.dataset.nsxReleaseOrder = JSON.stringify(ranks.axis);
  root.dataset.nsxReleaseRanks = JSON.stringify(ranks.index);
  if (cols.length) {
    root.style.setProperty("--nsx-rainbow-gradient", nsxHgGradient(light));
    root.style.setProperty("--nsx-rainbow-gradient-dark", nsxHgGradient(dark));
  }
  return { rels: cols.slice(), index: ranks.index, n: ranks.n, sig: cols.join(" ") };
}

/* Zustand einer Zelle aus den Listen einer Zeile (row: {releases, changes, dropped, present} = data-releases,
   data-changes, data-dropped, data-present), chronologisch nach cmp. add: erstes Auftreten oder Wiedereinführung nach
   einem Entfall; chg, pre, del, pdf, cap, "" (nicht enthalten) wie bisher */
function nsxHgCellState(row, rel, cmp) {
  if (row.dropped.indexOf(rel) >= 0) return "del";
  var have = row.releases.concat(row.changes).sort(cmp);
  if (have.indexOf(rel) < 0) return row.present.indexOf(rel) >= 0 ? "pdf" : "";
  if (rel === have[0]) return row.present.some(function (x) { return cmp(x, rel) < 0; }) ? "cap" : "add";
  if (nsxHgBack(row, rel, cmp)) return "add";
  return row.changes.indexOf(rel) >= 0 ? "chg" : "pre";
}
function nsxHgLastBefore(list, rel, cmp) {
  return list.filter(function (x) { return cmp(x, rel) < 0; }).sort(cmp).pop() || "";
}
/* Wieder enthalten: der letzte Entfall vor rel liegt nach der letzten Fassung vor rel */
function nsxHgBack(row, rel, cmp) {
  var drop = nsxHgLastBefore(row.dropped, rel, cmp), here = nsxHgLastBefore(row.releases, rel, cmp);
  return !!drop && (!here || cmp(drop, here) > 0);
}

/* Listen einer Zeile (data-…) für den Zustand ihrer Zellen. Feedback 07.12.: Wartungslinien sind gemergt; ein Release
   einer Wartungslinie (R3.2.3) zählt wie jedes andere in Versionsfolge (die Änderungen liefert das Seitenmodell entlang
   derselben Folge, lib_legacy_versions.key_changes). */
function nsxHgRowLists(row) {
  var list = function (a) { return (row.getAttribute(a) || "").split(" ").filter(Boolean); };
  return { releases: list("data-releases"), changes: list("data-changes"), dropped: list("data-dropped"),
    present: list("data-present") };
}
/* Zusatz im Tooltip einer Zelle: »zugeordnet aus ADC054« für eine aus einer Alt-Kennung zugeordnete Fassung der 3.x-Reihe
   (data-hlegacy, lib_legacy_versions), damit sie nicht wie eine extrahierte aussieht; extra: bisheriger Zusatz */
function nsxHgLegacyNote(row, rel, extra, L) {
  var hit = (row.getAttribute("data-hlegacy") || "").split(" ").filter(function (x) { return x.split("=")[0] === rel; })[0];
  var note = hit && L.legacy ? nsxHgFill(L.legacy, { id: hit.split("=")[1].split(",").join(", ") }) : "";
  return [extra, note].filter(Boolean).join(" · ");
}

/* Lebenslauf einer Zeile aus den Zuständen ihrer Spalten: intro (erste Fassung), gone (Entfall; last = letzte Spalte
   davor mit Fassung), back (wieder enthalten nach einem Entfall). Lücken ohne Entfall sind kein Ereignis. */
var NSX_HG_HERE = { add: true, chg: true, pre: true, cap: true, pdf: true };
function nsxHgLife(cols, stts) {
  var out = [], last = "", dropped = false;
  (stts || []).forEach(function (st, i) {
    var open = last && !dropped;
    if (st === "del" && open) {
      out.push({ kind: "gone", rel: cols[i], last: last });
      dropped = true;
    }
    if (!NSX_HG_HERE[st]) return;
    if (!last || dropped) out.push({ kind: last ? "back" : "intro", rel: cols[i] });
    last = cols[i];
    dropped = false;
  });
  return out;
}
function nsxHgAbsent(st) { return !st || st === "del"; }
/* Art der Anzeige eines Paars pr (from älter, to neuer; from null ohne Vergleich) aus dem Zustand je Release:
   ohne Vergleich none (nicht enthalten) bzw. del; mit Vergleich both (in keinem der beiden), add (nur im neueren),
   del (nur im älteren); "" = Fassungen vergleichen */
function nsxHgKindOf(pr, stateAt) {
  var sb = pr.to ? stateAt(pr.to) : "x";
  if (!pr.from) return !sb ? "none" : sb === "del" ? "del" : "";
  var sa = stateAt(pr.from);
  if (nsxHgAbsent(sa)) return nsxHgAbsent(sb) ? "both" : "add";
  return nsxHgAbsent(sb) ? "del" : "";
}
/* Letztes Ereignis der Art kind im Intervall (from, to] (from null: bis to) */
function nsxHgEventIn(life, kind, pr) {
  return life.filter(function (e) {
    return e.kind === kind && (!pr.from || nsxHgCmp(e.rel, pr.from) > 0) && nsxHgCmp(e.rel, pr.to) <= 0;
  }).pop() || null;
}
function nsxHgEventText(e, L) { return ({ intro: L.first, gone: L.gone, back: L.back }[e.kind] || "") + " " + e.rel; }
function nsxHgAddParts(pr, life, L) {
  var back = nsxHgEventIn(life, "back", pr), intro = nsxHgEventIn(life, "intro", pr);
  if (!back) return { cls: "add", line: L.first + " " + (intro ? intro.rel : pr.to), ctx: [] };
  var gone = nsxHgEventIn(life, "gone", { from: null, to: back.rel });
  return { cls: "add", line: L.back + " " + back.rel, ctx: gone ? [nsxHgEventText(gone, L)] : [] };
}
function nsxHgDelParts(pr, life, L) {
  var gone = nsxHgEventIn(life, "gone", pr);
  return { cls: "del", line: L.gone + " " + (gone ? gone.rel : pr.to), ctx: gone ? [L.last + " " + gone.last] : [] };
}
/* Zustandszeile (line) und Kontext (ctx: Einführung, Entfall, Wiedereinführung) für kind aus nsxHgKindOf.
   Feedback 04.12.: Der Vergleich ist gerichtet (neueres gegen älteres Release); ein Entfall heißt Entfall, zwei
   Releases ohne das Element heißen genau so, ohne Wortlaut eines anderen Release. */
function nsxHgStateParts(kind, pr, life, L) {
  life = life || [];
  if (kind === "add") return nsxHgAddParts(pr, life, L);
  if (kind === "del") return nsxHgDelParts(pr, life, L);
  var all = life.map(function (e) { return nsxHgEventText(e, L); });
  if (kind === "both") return { cls: "none", line: nsxHgFill(L.both, { a: pr.from, b: pr.to }), ctx: all };
  if (kind !== "none") return null;
  return { cls: "none", line: L.notin ? nsxHgFill(L.notin, { rel: pr.to }) : L.none + " · " + pr.to, ctx: all };
}
function nsxHgStateNote(kind, pr, life, L) {
  var p = nsxHgStateParts(kind, pr, life, L);
  if (!p) return "";
  return '<p class="nsx-hstate nsx-hk-' + p.cls + '" data-kind="' + nsxHgEsc(kind) + '">' + nsxHgEsc(p.line) + "</p>" +
    (p.ctx.length ? '<p class="nsx-hint nsx-hlife">' + nsxHgEsc(p.ctx.join(" · ")) + "</p>" : "");
}

/* Mitte bei einer Lücke im gewählten Release (Nachbesserung 04.12.): kein Spezifikationstext, sondern der Zustand
   (»In R4.1.3 nicht enthalten · Erstmals in R4.2.2 · Entfallen in R21-11«) und ein Knopf zur nächstgelegenen Fassung
   (gleich weit: die ältere). lf: {stts, life, at} der Zeile, cols: Spalten. "" wenn das Release das Element enthält. */
function nsxHgCloser(i, best, at) { return best < 0 || Math.abs(i - at) < Math.abs(best - at); }
function nsxHgNearest(cols, stts, sel) {
  var at = cols.indexOf(sel), best = -1;
  stts.forEach(function (st, i) {
    if (NSX_HG_HERE[st] && nsxHgCloser(i, best, at)) best = i;
  });
  return best >= 0 ? cols[best] : "";
}
function nsxHgGapView(sel, cols, lf, L) {
  if (!sel || !nsxHgAbsent(lf.at(sel))) return "";
  var p = nsxHgStateParts("none", { from: null, to: sel }, lf.life, L), near = nsxHgNearest(cols, lf.stts, sel);
  return '<div class="nsx-hmark nsx-hgapview" role="status"><p class="nsx-hstate nsx-hk-none">' + nsxHgEsc(p.line) + "</p>" +
    (p.ctx.length ? '<p class="nsx-hint nsx-hlife">' + nsxHgEsc(p.ctx.join(" · ")) + "</p>" : "") +
    (near ? '<p><button type="button" class="nsx-hshowrel" data-rel="' + nsxHgEsc(near) + '">' +
      nsxHgEsc(nsxHgFill(L.showrel, { rel: near })) + "</button></p>" : "") + "</div>";
}

/* Inspektor bei einer Lücke im gewählten Release (Nachbesserung 04.12., zweite Runde): Der Wortlaut des Inspektors
   (Entfall-Hinweis, Beschreibung, Signatur, Angaben, Übersichten der Member) ist der des Datensatzes der Seite, also
   der letzten Fassung mit dem Element (belegt: R20-11 trägt dort »Tags:atp.Status=obsolete«). Er wandert in einen
   eingeklappten Block mit der Zeile »Fassung R20-11 (zuletzt enthalten)« bzw. »Fassung R25-11 (neueste Fassung)«;
   Bezüge (»Verwendet« …) bleiben sichtbar. "" wenn das gewählte Release das Element enthält. */
function nsxHgShownLabel(sel, cols, lf, L) {
  if (!sel || !nsxHgAbsent(lf.at(sel))) return "";
  var last = -1;
  lf.stts.forEach(function (st, i) { if (NSX_HG_HERE[st]) last = i; });
  if (last < 0) return "";
  return nsxHgFill(last + 1 < cols.length ? L.shownlast : L.shownnew, { rel: cols[last] });
}
var NSX_HG_WORDING = ":scope > .nsx-isig, :scope > .nsx-iprops, :scope > ul.nsx-ilist";
function nsxHgIsWording(el) {
  if (el.matches("p.nsx-dropnote, div.nsx-idesc")) return true;
  return el.matches(".nsx-is:not(.nsx-hist-is)") && !!el.querySelector(NSX_HG_WORDING);
}
function nsxHgFoldForeign(box, label) {
  if (!label || box.querySelector(":scope > .nsx-hfassung")) return null;
  var parts = Array.prototype.filter.call(box.children, nsxHgIsWording);
  if (!parts.length) return null;
  var d = box.ownerDocument.createElement("details");
  d.className = "nsx-is nsx-hfassung";
  d.innerHTML = "<summary><h4>" + nsxHgEsc(label) + "</h4></summary>";
  parts[0].insertAdjacentElement("beforebegin", d);
  parts.forEach(function (x) { d.appendChild(x); });
  return d;
}

/* Zellen einer Zeile bzw. eines Gruppenkopfs. Versionsspannen: Farbe des Spannenstarts (palette.index); Gruppenköpfe
   (opts.neutral) ohne Release-Farbe, weil sie mehrere Elemente zusammenfassen (Feedback 04.12.). Entfall-Bereiche ab
   zwei Spalten: ein gemeinsamer schraffierter Block hinter den Zellen, Breite = Zahl der Releases (wie zusammengefasste
   unveränderte Spannen); Klick, Zeigen und Fokus bleiben je Spalte. opts: label(c, i, spanRel, run), picked(c), cls,
   attrs(c, i), neutral */
var NSX_HG_STARTS = { add: true, chg: true, cap: true };
/* Spannenstart je Spalte (Feedback 07.12., nur Balken): die Farbe einer Zelle ist die Wortlaut-Generation, also das
   Release, seit dem der Wortlaut gilt. Eine unveränderte Fassung nach einer Lücke ohne Entfall (Release ohne das Element,
   nur im PDF) gehört zur Generation davor; ihr Balken beginnt neu (Form), trägt aber deren Farbe. Ein Entfall beendet die
   Generation. -1: keine Spanne (Lücke, Entfall, PDF). */
function nsxHgSpanStarts(stts) {
  var starts = [], gen = -1;
  stts.forEach(function (st, i) {
    if (NSX_HG_STARTS[st]) gen = i;
    else if (st === "del") gen = -1;
    starts[i] = NSX_HG_STARTS[st] || st === "pre" ? gen : -1;
  });
  return starts;
}
/* Letztes Release vor Spalte i mit erfasstem Wortlaut (Vergleichsrelease einer geänderten Zelle) */
function nsxHgPrevTextRel(cols, stts, i) {
  for (var k = i - 1; k >= 0; k -= 1) {
    if (/^(add|chg|pre|cap)$/.test(stts[k])) return cols[k];
  }
  return "";
}
/* Entfall-Bereich je Spalte ({s, e} ab zwei aufeinanderfolgenden Entfall-Spalten), sonst null */
function nsxHgDelRuns(stts) {
  var starts = [], s = -1;
  stts.forEach(function (st, i) {
    s = st !== "del" ? -1 : s < 0 ? i : s;
    starts[i] = s;
  });
  return starts.map(function (start, i) {
    var e = i;
    while (start >= 0 && starts[e + 1] === start) e += 1;
    return e > start && start >= 0 ? { s: start, e: e } : null;
  });
}
function nsxHgRunClass(starts, i) {
  var start = starts[i], prev = i > 0 && starts[i - 1] === start, next = starts[i + 1] === start;
  if (start < 0) return "";
  if (prev && next) return " run-m span-m";
  if (prev) return " run-e span-e";
  return next ? " run-s span-s" : " span-one";
}
function nsxHgSpanAttrs(spanRel, rank, neutral) {
  if (!spanRel) return "";
  return ' data-span-start="' + nsxHgEsc(spanRel) + '"' + (neutral ? "" : ' data-release-rank="' + rank +
    '" style="--nsx-span-color:var(--nsx-rel-' + rank + ');--nsx-span-color-dark:var(--nsx-rel-' + rank + '-dark)"');
}
function nsxHgPressAttr(opts, c) {
  return opts.picked ? ' aria-pressed="' + !!opts.picked(c) + '"' : "";
}
function nsxHgCellClass(ctx, c, i) {
  var stt = ctx.stts[i], start = ctx.starts[i], o = ctx.opts;
  return "nsx-hc" + (o.cls ? " " + o.cls : "") + (stt ? " nsx-hc-" + stt : "") +
    (start >= 0 ? " nsx-hc-span" + (i === start ? " span-start" : "") : "") + nsxHgRunClass(ctx.starts, i) +
    (ctx.runs[i] ? " nsx-hc-inrun" : "") + (c === ctx.cur ? " cur" + (nsxHgAbsent(stt) ? " cur-abs" : "") : "") +
    (o.picked && o.picked(c) ? " sel" : "");
}
function nsxHgCell(ctx, c, i) {
  var start = ctx.starts[i], spanRel = start >= 0 ? ctx.cols[start] : "", run = ctx.runs[i], o = ctx.opts;
  var label = o.label(c, i, spanRel, run ? { from: ctx.cols[run.s], to: ctx.cols[run.e] } : null);
  return '<span class="' + nsxHgCellClass(ctx, c, i) + '" role="button" tabindex="-1"' + nsxHgPressAttr(o, c) +
    ' data-rel="' + nsxHgEsc(c) + '"' + nsxHgSpanAttrs(spanRel, ctx.palette.index[spanRel], o.neutral) +
    (o.attrs ? o.attrs(c, i) : "") + ' title="' + nsxHgEsc(label) + '" aria-label="' + nsxHgEsc(label) + '"></span>';
}
function nsxHgDelBlock(run) {
  return '<span class="nsx-hdelrun" aria-hidden="true" style="--nsx-run-s:' + run.s + ";--nsx-run-n:" + (run.e - run.s + 1) + '"></span>';
}
function nsxHgCellsHtml(cols, stts, cur, palette, opts) {
  var ctx = { cols: cols, stts: stts, cur: cur, palette: palette, opts: opts, starts: nsxHgSpanStarts(stts), runs: nsxHgDelRuns(stts) };
  var blocks = ctx.runs.filter(function (r, i) { return r && r.s === i; }).map(nsxHgDelBlock).join("");
  return '<span class="nsx-hcells">' + blocks + cols.map(function (c, i) { return nsxHgCell(ctx, c, i); }).join("") + "</span>";
}
/* Tooltip einer Zelle in einem Entfall-Bereich: „R23-11 · entfallen R21-11 – R25-11“ */
function nsxHgDelRangeLabel(rel, run, L) {
  return rel + " · " + nsxHgFill(L.delrange, { from: run.from, to: run.to });
}

/* Spalten des Rasters (Feedback 07.12.): genau die Releases, in denen ein Element der Seite vorkommt (Fassung, auch
   nachträglich zugeordnete Alt-Fassung, PDF-Beleg oder Entfall; rels aus den Zeilen), in Versionsfolge der Release-Achse.
   Keine feste Achse mehr (die 15 Spalten 2.1 … R25-11 von historie-1205 zeigten leere 3.x-Spalten), keine Sonderspalte
   für Wartungslinien. Ohne Achse: chronologische Ordnung (kit.releaseOrder). */
function nsxHgAddUnique(list, seen, items) {
  (items || []).forEach(function (rel) {
    if (!rel || seen[rel]) return;
    seen[rel] = 1;
    list.push(rel);
  });
}
function nsxHgColumns(rels, axis, kit) {
  var seen = Object.create(null), list = [];
  nsxHgAddUnique(list, seen, rels);
  if (axis && axis.sortReleases) return axis.sortReleases(list);
  return list.sort(kit && kit.releaseOrder ? kit.releaseOrder : nsxHgCmp);
}
/* Gewähltes Release der Seite: Kennungen der Zeilen und der Classic-Achse (#release=3.1 → R3.1.5 auch ohne 3.x-Spalte;
   die Mitte nennt dann »In R3.1.5 nicht enthalten«) */
function nsxHgResolvePageRelease(rel, rows, axis, cfg) {
  var rels = nsxHgRowReleases(rows).slice();
  nsxHgUniverseColumns(axis, cfg).forEach(function (x) {
    if (rels.indexOf(x) < 0) rels.push(x);
  });
  return nsxHgPageRelease(rel, rels, axis, cfg);
}
function nsxHgRowTitle(row, gone, labels, firstDropped, dropFallback) {
  var text = nsxHgDropTitle(row, gone, labels, firstDropped, dropFallback);
  // Eigene Kennung einer Alt-Anforderung (data-own-id, ns-doc.js): vor dem Wegfall genannt, da die Zeile die
  // Alt-Kennung zeigt.
  var own = row.getAttribute("data-own-id");
  return own ? own + (text ? " \u00b7 " + text : "") : text;
}
function nsxHgDropTitle(row, gone, labels, firstDropped, dropFallback) {
  var dropBefore = row.getAttribute("data-dropped-before");
  var tmpl = labels && labels.hdropbefore ? labels.hdropbefore : dropFallback;
  if (dropBefore && tmpl) return nsxHgFill(tmpl, { rel: dropBefore });
  if (!gone) return "";
  return (labels && labels.dropped ? labels.dropped : "") + " " + firstDropped;
}
/* Legende über dem Raster (Feedback 07.12.): eine eigene Zeile, umbrechend; Farbverlauf vom ersten zum letzten Release
   der Seite, dazu Entfall und PDF-Beleg, wenn die Seite sie zeigt (has: {del, pdf}). Keine Markierungen »neu« und
   »geändert« (nur Balken), keine Wartungslinie (gemergt). rainbow: Rückgabe von installPalette, L: Beschriftungen.
   Barrierefreiheit: nur der Farbverlauf ist ein Bild (role="img" mit Beschriftung); die Einträge »entfallen« und
   PDF-Beleg sind gewöhnlicher Text und erreichen so auch Screenreader (vorher role="img" an der ganzen Legende).
   Schmale Raster (Nachbesserung 07.12.): ältestes Release, Farbbalken und neuestes Release stehen gemeinsam in
   span.nsx-hscale-r, damit die Skala nur zwischen Titel und Bereich umbricht, nie mitten im Bereich (style.css). */
function nsxHgLegendItem(cls, text) {
  return '<span class="nsx-hlegend-item"><i class="nsx-hlegend-swatch ' + cls + '" aria-hidden="true"></i>' + nsxHgEsc(text) + "</span>";
}
function nsxHgLegendHtml(rainbow, has, L) {
  var rels = rainbow && rainbow.rels || [];
  if (!rels.length) return "";
  var oldest = rels[0], newest = rels[rels.length - 1];
  var scaleLabel = L.colors + ": " + L.oldest + " " + oldest + ", " + L.newest + " " + newest;
  return '<div class="nsx-hlegend" data-oldest="' + nsxHgEsc(oldest) + '" data-newest="' + nsxHgEsc(newest) +
    '"><span class="nsx-hscale" role="img" aria-label="' + nsxHgEsc(scaleLabel) +
    '" title="' + nsxHgEsc(scaleLabel) + '"><span class="nsx-hscale-t">' +
    nsxHgEsc(L.colors) + '</span><span class="nsx-hscale-r"><span dir="ltr">' + nsxHgEsc(oldest) +
    '</span><i class="nsx-hscale-bar" aria-hidden="true"></i><span dir="ltr">' + nsxHgEsc(newest) + "</span></span></span>" +
    (has && has.del ? nsxHgLegendItem("nsx-hc-del", L.del) : "") +
    (has && has.pdf ? nsxHgLegendItem("nsx-hc-pdf", L.pdf) : "") + "</div>";
}
function nsxHgColHeaderHtml(c, cur, L) {
  var colTitle = L.selrel + ": " + c;
  var shortRel = String(c).replace(/^R/, "");
  return '<span class="nsx-hcol' + (c === cur ? " cur" : "") + '" role="button" tabindex="0" aria-pressed="' + (c === cur) +
    '" data-rel="' + nsxHgEsc(c) + '" title="' + nsxHgEsc(colTitle) + '" aria-label="' + nsxHgEsc(colTitle) + '">' +
    nsxHgEsc(shortRel) + "</span>";
}

var NsxHistoryGrid = {
  releaseRgb: nsxHgReleaseRgb,
  installPalette: nsxHgInstallPalette,
  universeAxis: nsxHgUniverseAxis,
  universeColumns: nsxHgUniverseColumns,
  pageRelease: nsxHgPageRelease,
  resolvePageRelease: nsxHgResolvePageRelease,
  rowReleases: nsxHgRowReleases,
  columnRanks: nsxHgColumnRanks,
  gapView: nsxHgGapView,
  shownLabel: nsxHgShownLabel,
  foldForeign: nsxHgFoldForeign,
  cellState: nsxHgCellState,
  rowLists: nsxHgRowLists,
  legacyNote: nsxHgLegacyNote,
  life: nsxHgLife,
  kindOf: nsxHgKindOf,
  stateParts: nsxHgStateParts,
  stateNote: nsxHgStateNote,
  spanStarts: nsxHgSpanStarts,
  prevTextRel: nsxHgPrevTextRel,
  delRuns: nsxHgDelRuns,
  cellsHtml: nsxHgCellsHtml,
  delRangeLabel: nsxHgDelRangeLabel,
  histColumns: nsxHgColumns,
  rowTitle: nsxHgRowTitle,
  legendHtml: nsxHgLegendHtml,
  colHeaderHtml: nsxHgColHeaderHtml
};
if (typeof globalThis !== "undefined") globalThis.NsxHistoryGrid = NsxHistoryGrid;
if (typeof module === "object" && module.exports) module.exports = NsxHistoryGrid;
