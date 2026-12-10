/*
 * onto-explorer.js — Reiter „Ontologie“ und „Änderungssätze“ des Versions- & Provenienz-Explorers.
 *
 * Wird von versions-explorer.js erst beim Öffnen eines der beiden Reiter nachgeladen (zusammen mit
 * onto-explorer.css). Daten: versions/explorer/ontology/ (onto_explorer_export.py, Schema onto-explorer@1) und
 * versions/explorer/changesets.json (explorer_hierarchy.py, Schema explorer-changesets@1).
 *
 * Ontologie: Schnellsuche (Strg/Cmd-K) über Begriffe, Aliasse und Kennungen (Trigramm-Shards), lokaler Graph um die
 * gewählte Entität (Tiefe 1–3, SVG, eigene Kräfteanordnung mit fester Schrittzahl), Entitätsseite mit
 * Gültigkeitsstrecken und den drei Belegklassen, Belege mit Sprung in die übrigen Reiter. Ohne Auswahl zeigt der
 * Graph die Klassenübersicht (overview.json); der Browser legt nie den ganzen Graphen aus.
 *
 * Der reine Kern (Release-Auswahl, Strecken, Belegklassen, Suche, Anordnung, Gruppierung der Änderungssätze) ist
 * unter Node als module.exports verfügbar (Tests: _src/tests/test_onto_explorer_core.py).
 * Keine fremde Bibliothek, kein Abruf außerhalb der Site.
 */
(function (root, factory) {
  var core = factory();
  if (typeof module === "object" && module.exports) module.exports = core;
  else root.OntoExplorerCore = core;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ------------------------------------------------------------------ Suche
  // Wie onto_sql/build.py norm_term: Kleinschreibung, Leerraum zusammengezogen.
  function norm(s) { return String(s == null ? "" : s).toLowerCase().split(/\s+/).filter(Boolean).join(" "); }
  // Wie onto_explorer_export.trigrams: zwei Leerzeichen Vorlauf, damit Präfixe ab einem Zeichen treffen.
  function trigrams(q) {
    var p = "  " + q, seen = {}, i;
    for (i = 0; i + 3 <= p.length; i++) seen[p.slice(i, i + 3)] = 1;
    return Object.keys(seen).sort();
  }
  // Shard, dessen erster Schlüssel der größte ≤ key ist; -1, wenn key vor dem ersten Shard liegt.
  function shardOf(first, key) {
    var lo = 0, hi = (first || []).length - 1, at = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (first[mid] <= key) { at = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return at;
  }
  function pad(n, width) { var s = String(n); while (s.length < width) s = "0" + s; return s; }
  // Kandidaten aus den Trefferlisten der Trigramme: Anteil getroffener Trigramme, mindestens 40 %.
  function pickCandidates(lists, total, cap) {
    var count = {};
    lists.forEach(function (list) { (list || []).forEach(function (i) { count[i] = (count[i] || 0) + 1; }); });
    var need = Math.max(1, Math.ceil(total * 0.4));
    return Object.keys(count).map(Number).filter(function (i) { return count[i] >= need; })
      .sort(function (a, b) { return count[b] - count[a] || a - b; }).slice(0, cap)
      .map(function (i) { return { index: i, ratio: total ? count[i] / total : 0 }; });
  }
  // Zeile des Verzeichnisses: [EN, Begriff, Klasse, Plattform, Namensraum, Grad, Aliasse].
  function scoreRow(q, row, ratio) {
    var term = norm(row[1]), en = norm(row[0]), aliases = row[6] || [], hit = "";
    function alias(test) { for (var i = 0; i < aliases.length; i++) if (aliases[i] !== term && test(aliases[i])) { hit = aliases[i]; return true; } return false; }
    var score;
    if (term === q) score = 100;
    else if (en === q) score = 95;
    else if (term.indexOf(q) === 0) score = 80;
    else if (alias(function (a) { return a === q; })) score = 75;
    else if (alias(function (a) { return a.indexOf(q) === 0; })) score = 65;
    else if (en.indexOf(q) === 0) score = 60;
    else if (term.indexOf(q) >= 0) score = 50;
    else if (alias(function (a) { return a.indexOf(q) >= 0; }) || en.indexOf(q) >= 0) score = 40;
    else score = Math.round(30 * ratio);
    return { score: score, alias: hit };
  }
  function rankRows(q, cands) {
    return cands.map(function (c) {
      var s = scoreRow(q, c.row, c.ratio);
      return { row: c.row, score: s.score, alias: s.alias };
    }).sort(function (a, b) {
      return b.score - a.score || a.row[1].length - b.row[1].length || (b.row[5] || 0) - (a.row[5] || 0) ||
        (a.row[0] < b.row[0] ? -1 : a.row[0] > b.row[0] ? 1 : 0);
    });
  }

  // ------------------------------------------------------------------ Release-Achse und Auswahl
  function makeAxis(rows) {
    rows = (rows || []).slice().sort(function (a, b) { return a.o - b.o; });
    var byOrd = {}, byName = {};
    rows.forEach(function (r) {
      var names = (r.names || []).slice().sort(function (a, b) { return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0); });
      var labels = r.labels || {};
      var plats = Object.keys(labels).sort();
      // Anzeigename: der kürzeste globale Name der Achse; ohne globale Namen das erste Plattform-Label.
      var primary = names.length ? names[0] : (plats.length ? labels[plats[0]] : "#" + r.o);
      byOrd[r.o] = { primary: primary, labels: labels, names: names };
      names.forEach(function (n) { if (!Object.prototype.hasOwnProperty.call(byName, n)) byName[n] = r.o; });
    });
    rows.forEach(function (r) {
      Object.keys(r.labels || {}).forEach(function (p) {
        var n = r.labels[p];
        if (!Object.prototype.hasOwnProperty.call(byName, n)) byName[n] = r.o;
      });
    });
    var ords = rows.map(function (r) { return r.o; });
    return {
      ords: ords, first: ords[0], last: ords[ords.length - 1],
      label: function (o, plat) { var e = byOrd[o]; if (!e) return "#" + o; return (plat && e.labels[plat]) || e.primary; },
      primary: function (o) { return byOrd[o] ? byOrd[o].primary : "#" + o; },
      names: function (o) { return byOrd[o] ? byOrd[o].names : []; },
      ord: function (name) { return Object.prototype.hasOwnProperty.call(byName, name) ? byName[name] : null; }
    };
  }
  // URL-Form der Auswahl: "" (alle) · "R2" (ein Stand) · "R1,R3" (Menge, einzeln "R1,") · "R1..R3" (Bereich).
  function parseRel(text) {
    text = String(text || "").trim();
    if (!text) return { mode: "all", names: [] };
    var k = text.indexOf("..");
    if (k >= 0) return { mode: "range", names: [text.slice(0, k).trim(), text.slice(k + 2).trim()] };
    var parts = text.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    return { mode: text.indexOf(",") >= 0 ? "set" : "one", names: parts };
  }
  function relText(sel) {
    if (!sel || sel.mode === "all") return "";
    if (sel.mode === "range") return (sel.names[0] || "") + ".." + (sel.names[1] || "");
    if (sel.mode === "set") return sel.names.length === 1 ? sel.names[0] + "," : (sel.names.length ? sel.names.join(",") : ",");
    return sel.names[0] || "";
  }
  // effective: womit gefiltert wird. Ohne auflösbares Release gilt „alle“; unknown nennt die Namen ohne Achsenplatz.
  function resolveRel(sel, axis) {
    var out = { mode: sel.mode, effective: "all", ords: [], from: null, until: null, unknown: [] };
    if (sel.mode === "all") return out;
    if (sel.mode === "range") {
      var a = sel.names[0] ? axis.ord(sel.names[0]) : axis.first, b = sel.names[1] ? axis.ord(sel.names[1]) : axis.last;
      if (a == null) out.unknown.push(sel.names[0]);
      if (b == null) out.unknown.push(sel.names[1]);
      if (a == null || b == null) return out;
      if (a > b) { var x = a; a = b; b = x; }
      out.from = a; out.until = b;
      out.ords = axis.ords.filter(function (o) { return o >= a && o <= b; });
      out.effective = "range";
      return out;
    }
    var seen = {};
    sel.names.forEach(function (n) {
      var o = axis.ord(n);
      if (o == null) out.unknown.push(n);
      else if (!seen[o]) { seen[o] = 1; out.ords.push(o); }
    });
    out.ords.sort(function (p, q) { return p - q; });
    if (out.ords.length) out.effective = sel.mode;
    return out;
  }
  function inSpans(spans, o) {
    for (var i = 0; i < (spans || []).length; i++) if (spans[i][0] <= o && o <= spans[i][1]) return true;
    return false;
  }
  // Belegklasse einer Kante in einem Release: p belegt · a fehlt (Dokumente erfasst, Kante steht nicht) · n nicht belegt.
  function statusAt(edge, o) { return inSpans(edge.s, o) ? "p" : inSpans(edge.a, o) ? "a" : "n"; }
  function clip(spans, a, b) {
    var out = [];
    (spans || []).forEach(function (s) {
      var f = Math.max(s[0], a), u = Math.min(s[1], b);
      if (f <= u) out.push([f, u].concat(s.slice(2)));
    });
    return out;
  }
  // Gilt eine Streckenmenge irgendwo in der Release-Auswahl? (Vererbung, geerbte Merkmale, Werte, Lesarten)
  function spansHit(spans, R) {
    if (R.effective === "all") return true;
    if (R.effective === "range") return clip(spans, R.from, R.until).length > 0;
    return R.ords.some(function (o) { return inSpans(spans, o); });
  }
  // „R19-11–R21-11, R23-11–“: eine Strecke bis zum letzten Achsenstand bleibt nach rechts offen.
  function spansText(spans, axis, plat, withMult) {
    var parts = [], seen = {};
    (spans || []).forEach(function (s) {
      var text = s[1] === axis.last ? axis.label(s[0], plat) + "–"
        : s[0] === s[1] ? axis.label(s[0], plat) : axis.label(s[0], plat) + "–" + axis.label(s[1], plat);
      if (withMult && s[2]) text += " [" + s[2] + "]";
      if (!seen[text]) { seen[text] = 1; parts.push(text); }
    });
    return parts.join(", ");
  }
  // Sicht einer Kante unter der Release-Auswahl. graph: im Graphen gezeichnet (in mindestens einem gewählten Stand
  // belegt); partial: nur in einem Teil der gewählten Stände belegt; per: Klasse je gewähltem Release.
  function edgeSel(edge, R) {
    var res = { graph: false, partial: false, per: null, p: [], a: [], n: [] };
    if (R.effective === "all") {
      res.p = edge.s || []; res.a = edge.a || []; res.n = edge.n || [];
      res.graph = res.p.length > 0;
      return res;
    }
    if (R.effective === "range") {
      res.p = clip(edge.s, R.from, R.until); res.a = clip(edge.a, R.from, R.until); res.n = clip(edge.n, R.from, R.until);
      res.graph = res.p.length > 0;
      return res;
    }
    res.per = R.ords.map(function (o) { return { o: o, st: statusAt(edge, o) }; });
    var hits = res.per.filter(function (x) { return x.st === "p"; }).length;
    res.graph = hits > 0;
    res.partial = hits > 0 && hits < res.per.length;
    return res;
  }

  // ------------------------------------------------------------------ Anordnung (deterministisch, feste Schrittzahl)
  function layoutInit(nodes, links) {
    var rings = {};
    nodes.forEach(function (n) { n.deg = 0; });
    (links || []).forEach(function (l) { if (l.source && l.target) { l.source.deg++; l.target.deg++; } });
    nodes.forEach(function (n) { (rings[n.depth] = rings[n.depth] || []).push(n); });
    Object.keys(rings).forEach(function (d) {
      var ring = rings[d], depth = +d;
      ring.forEach(function (n, i) {
        if (!depth && ring.length === 1) { n.x = 0; n.y = 0; }
        else {
          var angle = 2 * Math.PI * i / ring.length + depth * 0.7, radius = (depth || 1) * (80 + 12 * Math.sqrt(ring.length));
          n.x = Math.cos(angle) * radius; n.y = Math.sin(angle) * radius;
        }
        n.vx = 0; n.vy = 0;
      });
    });
  }
  function layoutTick(nodes, links, alpha) {
    var i, j, a, b, dx, dy, d2, d, f, n = nodes.length;
    for (i = 0; i < n; i++) {
      a = nodes[i];
      for (j = i + 1; j < n; j++) {
        b = nodes[j];
        dx = b.x - a.x; dy = b.y - a.y;
        if (!dx && !dy) { dx = (j - i) * 0.37; dy = (i + j + 1) * 0.11; }
        d2 = dx * dx + dy * dy;
        f = Math.min(1100 / d2, 3) * alpha;
        a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
      }
    }
    links.forEach(function (l) {
      a = l.source; b = l.target;
      dx = b.x - a.x; dy = b.y - a.y;
      d = Math.sqrt(dx * dx + dy * dy) || 1;
      f = (d - 116) / d * (0.7 / Math.max(1, Math.min(a.deg || 1, b.deg || 1))) * alpha;
      a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
    });
    nodes.forEach(function (m) {
      m.vx -= m.x * 0.04 * alpha; m.vy -= m.y * 0.04 * alpha;
      if (m.pinned) { m.vx = 0; m.vy = 0; return; }
      m.vx *= 0.6; m.vy *= 0.6;
      m.x += Math.max(-40, Math.min(40, m.vx)); m.y += Math.max(-40, Math.min(40, m.vy));
    });
  }
  function layoutRun(nodes, links, ticks) {
    for (var k = 0; k < ticks; k++) layoutTick(nodes, links, 1 - k / ticks);
  }

  // ------------------------------------------------------------------ Beschriftungen (deterministisch, überlappungsfrei)
  function boxOverlap(a, b) {
    return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  }
  function boxOverlapArea(a, b) {
    var w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    var h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return w > 0 && h > 0 ? w * h : 0;
  }
  function boxOverflow(c, bounds) {
    if (!bounds) return 0;
    return Math.max(0, bounds.x0 + 4 - c.x0) + Math.max(0, c.x1 - (bounds.x1 - 4)) +
           Math.max(0, bounds.y0 + 4 - c.y0) + Math.max(0, c.y1 - (bounds.y1 - 4));
  }
  function segHitsBox(ax, ay, bx, by, b) {
    var dx = bx - ax, dy = by - ay, t0 = 0, t1 = 1;
    var p = [-dx, dx, -dy, dy], q = [ax - b.x0, b.x1 - ax, ay - b.y0, b.y1 - ay];
    for (var i = 0; i < 4; i++) {
      if (!p[i]) { if (q[i] < 0) return false; }
      else {
        var r = q[i] / p[i];
        if (p[i] < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
        else { if (r < t0) return false; if (r < t1) t1 = r; }
      }
    }
    return t0 <= t1;
  }
  function labelMetrics(text, kind) {
    var s = String(text || ""), w = 0;
    var wide = kind === "center" ? 8.2 : kind === "edge" ? 6.9 : 7.4;
    var narrow = kind === "center" ? 4.3 : kind === "edge" ? 3.6 : 3.9;
    var mid = kind === "center" ? 7.0 : kind === "edge" ? 5.8 : 6.3;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if ("WMQOGDCUAHNRXZ_".indexOf(ch) >= 0) w += wide;
      else if ("ilIjtfr.,:;!|' ·()-".indexOf(ch) >= 0) w += narrow;
      else w += mid;
    }
    if (kind === "center") return { w: w + 5, h: 16.5, asc: 12.8 };
    if (kind === "edge") return { w: w + 5, h: 14.5, asc: 11.2 };
    return { w: w + 4.5, h: 15.5, asc: 12.0 };
  }
  // Acht Kandidatenlagen rund um jeden Knoten; Vorrang: Zentrum, kleinere Tiefe, höherer Grad, Kennung.
  // Passt keine Lage ohne Überschneidung mit Knoten oder bereits gesetzten Beschriftungen, wird das Label
  // im Ruhezustand ausgeblendet (hidden: true) und erscheint erst bei Zeigen oder Fokus.
  function placeLabels(nodes, links, opts) {
    opts = opts || {};
    var fs = opts.fs || 1, bounds = opts.bounds || null, avoid = opts.avoid || null;
    var padX = 4 * fs, padY = 2.5 * fs, padNode = 1.5 * fs;
    var byId = {}, outVec = {}, segs = [], nodeBoxes = [];
    nodes.forEach(function (n) {
      byId[n.id] = n;
      var nr = (n.r || (n.depth === 0 ? 13 : 9)) + 3.5;
      nodeBoxes.push({ id: n.id, x0: n.x - nr, y0: n.y - nr, x1: n.x + nr, y1: n.y + nr });
      var r0 = Math.sqrt(n.x * n.x + n.y * n.y);
      outVec[n.id] = n.depth > 0 && r0 > 1 ? { x: n.x / r0 * 0.35, y: n.y / r0 * 0.35 } : { x: 0, y: 0 };
    });
    (links || []).forEach(function (l) {
      var a = l.source || byId[l.a], b = l.target || byId[l.b];
      if (!a || !b) return;
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / d, uy = dy / d;
      if (outVec[a.id]) { outVec[a.id].x -= ux; outVec[a.id].y -= uy; }
      if (outVec[b.id]) { outVec[b.id].x += ux; outVec[b.id].y += uy; }
      var ra = (a.r || 9) + 3, rb = (b.r || 9) + 5;
      if (d > ra + rb) segs.push({ x1: a.x + ux * ra, y1: a.y + uy * ra, x2: b.x - ux * rb, y2: b.y - uy * rb });
    });
    var order = nodes.slice().sort(function (a, b) {
      return (a.depth === 0 ? 0 : 1) - (b.depth === 0 ? 0 : 1) ||
             (a.depth || 0) - (b.depth || 0) ||
             (b.deg || 0) - (a.deg || 0) ||
             (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    });
    var placed = {}, placedList = [];
    order.forEach(function (n) {
      var m = n.m || labelMetrics(n.shortLabel || n.label || n.id, n.depth === 0 ? "center" : "node");
      var w = m.w * fs, h = m.h * fs, asc = m.asc * fs, desc = h - asc;
      var r = n.r || (n.depth === 0 ? 13 : 9), nx = n.x, ny = n.y;
      var gY = 2.5 * fs, gX = 3 * fs, sY = r > 10 ? 0 : 0.5 * fs;
      var v = outVec[n.id] || { x: 0, y: 0 }, vl = Math.sqrt(v.x * v.x + v.y * v.y);
      var ox = vl > 0.05 ? v.x / vl : 0, oy = vl > 0.05 ? v.y / vl : 1;
      var cands = [
        { slot: "S", anchor: "middle", dx: 0, dy: r + gY + asc, x0: nx - w / 2, x1: nx + w / 2, y0: ny + r + gY, y1: ny + r + gY + h, ux: 0, uy: 1, pref: 0 },
        { slot: "N", anchor: "middle", dx: 0, dy: -r - gY - desc, x0: nx - w / 2, x1: nx + w / 2, y0: ny - r - gY - h, y1: ny - r - gY, ux: 0, uy: -1, pref: 0.16 },
        { slot: "E", anchor: "start", dx: r + gX, dy: -h / 2 + asc, x0: nx + r + gX, x1: nx + r + gX + w, y0: ny - h / 2, y1: ny + h / 2, ux: 1, uy: 0, pref: 0.24 },
        { slot: "W", anchor: "end", dx: -(r + gX), dy: -h / 2 + asc, x0: nx - r - gX - w, x1: nx - r - gX, y0: ny - h / 2, y1: ny + h / 2, ux: -1, uy: 0, pref: 0.26 },
        { slot: "SE", anchor: "start", dx: r + gX, dy: sY + asc, x0: nx + r + gX, x1: nx + r + gX + w, y0: ny + sY, y1: ny + sY + h, ux: 0.707, uy: 0.707, pref: 0.36 },
        { slot: "SW", anchor: "end", dx: -(r + gX), dy: sY + asc, x0: nx - r - gX - w, x1: nx - r - gX, y0: ny + sY, y1: ny + sY + h, ux: -0.707, uy: 0.707, pref: 0.38 },
        { slot: "NE", anchor: "start", dx: r + gX, dy: -sY - desc, x0: nx + r + gX, x1: nx + r + gX + w, y0: ny - sY - h, y1: ny - sY, ux: 0.707, uy: -0.707, pref: 0.42 },
        { slot: "NW", anchor: "end", dx: -(r + gX), dy: -sY - desc, x0: nx - r - gX - w, x1: nx - r - gX, y0: ny - sY - h, y1: ny - sY, ux: -0.707, uy: -0.707, pref: 0.44 }
      ];
      var best = null, bestScore = Infinity, fallback = null, fallbackScore = Infinity;
      cands.forEach(function (c) {
        var nb = { x0: c.x0 - padNode, y0: c.y0 - padNode, x1: c.x1 + padNode, y1: c.y1 + padNode };
        var lb = { x0: c.x0 - padX, y0: c.y0 - padY, x1: c.x1 + padX, y1: c.y1 + padY };
        var blocked = false, area = 0;
        for (var i = 0; i < nodeBoxes.length; i++) {
          if (nodeBoxes[i].id === n.id) continue;
          if (boxOverlap(nb, nodeBoxes[i])) { blocked = true; area += boxOverlapArea(nb, nodeBoxes[i]) * 4 + 80; }
        }
        for (var j = 0; j < placedList.length; j++) {
          if (boxOverlap(lb, placedList[j])) { blocked = true; area += boxOverlapArea(lb, placedList[j]) + 40; }
        }
        var score = c.pref + (1 - (c.ux * ox + c.uy * oy)) * 0.9;
        var over = boxOverflow(c, bounds);
        if (over > 0) score += 12 + over * 0.5;
        if (avoid && boxOverlap(c, avoid)) score += 6;
        var sb = { x0: c.x0 - 1.5, y0: c.y0 - 1.5, x1: c.x1 + 1.5, y1: c.y1 + 1.5 };
        for (var s = 0; s < segs.length; s++) {
          if (segHitsBox(segs[s].x1, segs[s].y1, segs[s].x2, segs[s].y2, sb)) score += 2.1;
        }
        if (!blocked && score < bestScore) { bestScore = score; best = c; }
        var fbScore = area + score * 15;
        if (fbScore < fallbackScore) { fallbackScore = fbScore; fallback = c; }
      });
      var chosen = best || fallback;
      var hidden = !best && n.depth !== 0;
      var entry = { dx: chosen.dx, dy: chosen.dy, anchor: chosen.anchor, slot: chosen.slot,
                    x0: chosen.x0, y0: chosen.y0, x1: chosen.x1, y1: chosen.y1, hidden: hidden };
      placed[n.id] = entry;
      if (!hidden) placedList.push(entry);
    });
    return placed;
  }
  // Kantenbeschriftungen: im Ruhezustand nur in übersichtlichen Graphen mit freiem Platz entlang der Kante;
  // bei aktivem Knoten (hotId) kollisionsfrei zu Knoten, sichtbaren Knotenlabels und anderen aktiven Kantenlabels.
  function placeEdgeLabels(nodes, links, opts) {
    opts = opts || {};
    var fs = opts.fs || 1, placed = opts.placed || {}, bounds = opts.bounds || null, hotId = opts.hotId || "";
    var padX = 3 * fs, padY = 2 * fs, byId = {}, obs = [];
    nodes.forEach(function (n) {
      byId[n.id] = n;
      var nr = (n.r || (n.depth === 0 ? 13 : 9)) + 4;
      obs.push({ x0: n.x - nr, y0: n.y - nr, x1: n.x + nr, y1: n.y + nr });
      var p = placed[n.id];
      if (p && (!p.hidden || (hotId && n.id === hotId))) {
        obs.push({ x0: p.x0 - padX, y0: p.y0 - padY, x1: p.x1 + padX, y1: p.y1 + padY });
      }
    });
    var allowRoom = !hotId && nodes.length <= 12 && links.length <= 16;
    var used = [], ts = [0.5, 0.36, 0.64, 0.25, 0.75], ns = [7.5 * fs, -7.5 * fs, 0, 13 * fs, -13 * fs];
    return links.map(function (l) {
      var a = l.source || byId[l.a], b = l.target || byId[l.b];
      if (!a || !b) return { x: 0, y: 0, x0: 0, y0: 0, x1: 0, y1: 0, room: false, hotHide: false };
      var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / d, uy = dy / d, ra = (a.r || 9) + 3, rb = (b.r || 9) + 5;
      var x1 = a.x + ux * ra, y1 = a.y + uy * ra, x2 = b.x - ux * rb, y2 = b.y - uy * rb;
      var segLen = Math.max(0, d - ra - rb);
      var nx = -uy, ny = ux;
      if (ny > 0) { nx = -nx; ny = -ny; }
      var m = l.m || labelMetrics(l.labelText || l.label || "", "edge");
      var w = m.w * fs, h = m.h * fs, asc = m.asc * fs;
      var isHot = !!(hotId && (l.a === hotId || l.b === hotId));
      var bestFree = null, bestFreeScore = Infinity, bestClose = null, bestCloseScore = Infinity;
      var fallback = null, fallbackScore = Infinity;
      ts.forEach(function (ti, tiIdx) {
        ns.forEach(function (ni, niIdx) {
          var cx = x1 + (x2 - x1) * ti + nx * ni, cy = y1 + (y2 - y1) * ti + ny * ni;
          var c = { x: cx, y: cy - h / 2 + asc, x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
          var cb = { x0: c.x0 - padX, y0: c.y0 - padY, x1: c.x1 + padX, y1: c.y1 + padY };
          var blocked = false, area = 0;
          for (var i = 0; i < obs.length; i++) {
            if (boxOverlap(c, obs[i])) { blocked = true; area += boxOverlapArea(c, obs[i]) + 30; }
          }
          for (var j = 0; j < used.length; j++) {
            if (boxOverlap(cb, used[j])) { blocked = true; area += boxOverlapArea(cb, used[j]) + 30; }
          }
          var over = boxOverflow(c, bounds);
          if (over > 2 * fs) blocked = true;
          var score = tiIdx * 0.35 + niIdx * 0.25 + over * 0.5;
          if (!blocked && score < bestFreeScore) { bestFreeScore = score; bestFree = c; }
          if (!blocked && tiIdx <= 2 && niIdx <= 1 && score < bestCloseScore) { bestCloseScore = score; bestClose = c; }
          var fb = area + score * 10;
          if (fb < fallbackScore) { fallbackScore = fb; fallback = c; }
        });
      });
      if (isHot) {
        if (bestFree) {
          used.push(bestFree);
          return { x: bestFree.x, y: bestFree.y, x0: bestFree.x0, y0: bestFree.y0, x1: bestFree.x1, y1: bestFree.y1, room: false, hotHide: false };
        }
        return { x: fallback.x, y: fallback.y, x0: fallback.x0, y0: fallback.y0, x1: fallback.x1, y1: fallback.y1, room: false, hotHide: true };
      }
      if (allowRoom && segLen >= w + 18 * fs && bestClose) {
        used.push(bestClose);
        return { x: bestClose.x, y: bestClose.y, x0: bestClose.x0, y0: bestClose.y0, x1: bestClose.x1, y1: bestClose.y1, room: true, hotHide: false };
      }
      var pick = bestFree || fallback;
      return { x: pick.x, y: pick.y, x0: pick.x0, y0: pick.y0, x1: pick.x1, y1: pick.y1, room: false, hotHide: false };
    });
  }

  // ------------------------------------------------------------------ Änderungssätze
  var CS_COUNTS = ["added", "removed", "changed", "moved"];
  var CS_SORTS = ["doc", "title", "total", "pairs", "latest"];
  function csTotal(c) { return c ? c.added + c.removed + c.changed + c.moved : null; }
  function fileStem(name) { return String(name || "").replace(/\.pdf$/i, ""); }
  // Originaltitel je doc_id aus der AUTOSAR-Dokumentliste (Dateiname ohne .pdf = doc_id, exakter Vergleich).
  function csTitles(doclist) {
    var out = {};
    ((doclist && doclist.documents) || []).forEach(function (d) {
      if (!d || typeof d.title !== "string" || !d.title || typeof d.file_name !== "string") return;
      var stem = fileStem(d.file_name);
      var list = out[stem] || (out[stem] = []);
      if (list.indexOf(d.title) < 0) list.push(d.title);
    });
    Object.keys(out).forEach(function (k) { out[k].sort(); });
    return out;
  }
  // Gruppen der Liste. Dokumente mit genau einem, gleichem Originaltitel und gleichen Plattformen bilden eine
  // durchgehende Reihe (Umbenennung des Dokuments); ohne Titel bleibt jedes Dokument für sich.
  function csGroups(payload, doclist, f) {
    f = f || {};
    var relIndex = {}, titles = csTitles(doclist), docs = (payload && payload.documents) || [];
    ((payload && payload.releases) || []).forEach(function (r, i) { relIndex[r] = i; });
    function ri(r) { return Object.prototype.hasOwnProperty.call(relIndex, r) ? relIndex[r] : -1; }
    var byKey = {}, order = [];
    docs.forEach(function (d) {
      var tl = titles[d.doc_id] || [];
      var key = tl.length === 1 ? "t\u0001" + (d.platforms || []).join("+") + "\u0001" + tl[0] : "d\u0001" + d.doc_id;
      var g = byKey[key];
      if (!g) { g = byKey[key] = { key: key, title: tl.length ? tl.join(" / ") : "", titled: tl.length > 0, docs: [], platforms: [] }; order.push(g); }
      g.docs.push(d);
      (d.platforms || []).forEach(function (p) { if (g.platforms.indexOf(p) < 0) g.platforms.push(p); });
    });
    var q = norm(f.q), plats = f.plat || [], all = 0, hiddenUnknown = 0, shown = 0;
    var lo = f.from ? ri(f.from) : -1, hi = f.to ? ri(f.to) : -1;
    var groups = [];
    order.forEach(function (g) {
      g.platforms.sort();
      g.docs.sort(function (a, b) {
        var fa = a.pairs.length ? ri(a.pairs[0].from) : -1, fb = b.pairs.length ? ri(b.pairs[0].from) : -1;
        return fa - fb || (a.doc_id < b.doc_id ? -1 : 1);
      });
      g.docs.forEach(function (d) { all += d.pairs.length; });
      if (f.doc && !g.docs.some(function (d) { return d.doc_id === f.doc; })) return;
      if (plats.length && !g.platforms.some(function (p) { return plats.indexOf(p) >= 0; })) return;
      if (q && norm(g.title).indexOf(q) < 0 && !g.docs.some(function (d) { return norm(d.doc_id).indexOf(q) >= 0; })) return;
      var rows = [], total = 0, pairs = 0, latest = -1, prev = null;
      g.docs.forEach(function (d) {
        var kept = d.pairs.filter(function (p) {
          if (lo >= 0 && ri(p.from) < lo) return false;
          if (hi >= 0 && ri(p.to) > hi) return false;
          if (f.chg) {
            if (!p.counts) { hiddenUnknown++; return false; }
            if (!csTotal(p.counts)) return false;
          }
          return true;
        });
        if (prev && d.pairs.length && prev.pairs.length) {
          var last = prev.pairs[prev.pairs.length - 1].to, first = d.pairs[0].from;
          rows.push({ type: "rename", from_doc: prev.doc_id, to_doc: d.doc_id, last: last, first: first, bridged: last === first });
        }
        kept.forEach(function (p) {
          var tt = csTotal(p.counts);
          rows.push({ type: "pair", doc_id: d.doc_id, pair: p, total: tt });
          if (tt) total += tt;
          pairs++;
          latest = Math.max(latest, ri(p.to));
        });
        prev = d;
      });
      if (!pairs) return;
      // Umbenennungszeilen am Rand (ohne sichtbares Paar davor oder danach) entfallen.
      while (rows.length && rows[0].type === "rename") rows.shift();
      while (rows.length && rows[rows.length - 1].type === "rename") rows.pop();
      shown += pairs;
      groups.push({ key: g.key, title: g.title, titled: g.titled, docs: g.docs.map(function (d) { return d.doc_id; }),
                    platforms: g.platforms, rows: rows, total: total, pairs: pairs, latest: latest });
    });
    var sort = CS_SORTS.indexOf(f.sort) >= 0 ? f.sort : "doc";
    function text(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
    groups.sort(function (a, b) {
      if (sort === "total") return b.total - a.total || text(a.docs[0], b.docs[0]);
      if (sort === "pairs") return b.pairs - a.pairs || text(a.docs[0], b.docs[0]);
      if (sort === "latest") return b.latest - a.latest || text(a.docs[0], b.docs[0]);
      if (sort === "title") return (a.titled ? 0 : 1) - (b.titled ? 0 : 1) || text(norm(a.title), norm(b.title)) || text(a.docs[0], b.docs[0]);
      return text(a.docs[0], b.docs[0]);
    });
    var platAll = [];
    docs.forEach(function (d) { (d.platforms || []).forEach(function (p) { if (platAll.indexOf(p) < 0) platAll.push(p); }); });
    return { groups: groups, shown: shown, all: all, hiddenUnknown: hiddenUnknown, sort: sort,
             docs: docs.map(function (d) { return d.doc_id; }).sort(), platforms: platAll.sort() };
  }

  return {
    norm: norm, trigrams: trigrams, shardOf: shardOf, pad: pad, pickCandidates: pickCandidates, scoreRow: scoreRow,
    rankRows: rankRows, makeAxis: makeAxis, parseRel: parseRel, relText: relText, resolveRel: resolveRel,
    statusAt: statusAt, clip: clip, spansText: spansText, spansHit: spansHit, edgeSel: edgeSel,
    layoutInit: layoutInit, layoutTick: layoutTick, layoutRun: layoutRun,
    labelMetrics: labelMetrics, placeLabels: placeLabels, placeEdgeLabels: placeEdgeLabels,
    CS_COUNTS: CS_COUNTS, CS_SORTS: CS_SORTS, csTotal: csTotal, csTitles: csTitles, csGroups: csGroups
  };
});

/* ======================================================================== UI */
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  var X = window.OntoExplorerCore;
  if (!X) return;
  var SVGNS = "http://www.w3.org/2000/svg";
  var COLORS = 4, SHAPES = ["circle", "square", "diamond", "triangle"];
  var NODE_CAP = 150, FETCH_CAP = 60, TICKS = 180, SHARD_KEEP = 48;
  var FOCUSABLE = 'a[href],button:not([disabled]),input,select,[tabindex]:not([tabindex="-1"])';

  function shapePath(shape, r) {
    var s = r * 0.9, d = r * 1.2;
    if (shape === "circle") return "M" + r + ",0A" + r + "," + r + " 0 1,1 " + (-r) + ",0A" + r + "," + r + " 0 1,1 " + r + ",0Z";
    if (shape === "square") return "M" + (-s) + "," + (-s) + "H" + s + "V" + s + "H" + (-s) + "Z";
    if (shape === "diamond") return "M0," + (-d) + "L" + d + ",0L0," + d + "L" + (-d) + ",0Z";
    if (shape === "triangle") return "M0," + (-d) + "L" + (r * 1.15) + "," + (r * 0.85) + "L" + (-r * 1.15) + "," + (r * 0.85) + "Z";
    return "M" + r + ",0L" + (r / 2) + "," + s + "L" + (-r / 2) + "," + s + "L" + (-r) + ",0L" + (-r / 2) + "," + (-s) + "L" + (r / 2) + "," + (-s) + "Z";
  }
  function svgEl(name, attrs) {
    var el = document.createElementNS(SVGNS, name);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  // ====================================================================== Ontologie
  function mountOnto(panel, host) {
    var t = host.t, esc = host.esc, base = host.root + "versions/explorer/ontology/";
    var S = { meta: null, axis: null, overview: null, gap: "", slots: {}, cache: {}, cacheOrder: [], token: 0,
              g: null, raf: 0, view: { k: 1, x: 0, y: 0 }, userView: false, settled: false, hotId: null, placed: null,
              rec: null, cardFor: null, cardTimer: 0, searchToken: 0, hits: [], active: -1, metaLoad: null };

    panel.innerHTML =
      '<div class="ox">' +
      '<div class="ox-bar">' +
      '<button type="button" class="ve-btn ox-find" data-ox="find" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">' +
      '<span aria-hidden="true">⌕</span> ' + esc(t("onto_find")) + ' <kbd>' + esc(t("onto_find_kbd")) + "</kbd></button>" +
      '<button type="button" class="ve-btn" data-ox="home">' + esc(t("onto_overview")) + "</button>" +
      '<div class="ox-depth" role="group" aria-label="' + esc(t("onto_depth")) + '" data-ox="depth"><span class="ox-bar-l">' + esc(t("onto_depth")) + "</span>" +
      [1, 2, 3].map(function (d) { return '<button type="button" class="ve-fchip" data-depth="' + d + '" aria-pressed="false">' + d + "</button>"; }).join("") + "</div>" +
      '<div class="ox-rel" data-ox="rel"></div>' +
      "</div>" +
      '<div class="ox-note" data-ox="notice" role="status" hidden></div>' +
      '<div class="ox-main">' +
      '<section class="ox-graph" aria-label="' + esc(t("onto_graph")) + '">' +
      '<div class="ox-stage" data-ox="stage" role="application" tabindex="0" aria-roledescription="' + esc(t("onto_graph_role")) +
      '" aria-label="' + esc(t("onto_graph")) + '" aria-describedby="ox-alt">' +
      '<svg class="ox-svg" data-ox="svg" focusable="false"><defs><marker id="ox-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">' +
      '<path class="ox-arrow" d="M0,1L10,5L0,9Z"/></marker></defs><g data-ox="vp"><g data-ox="links"></g><g data-ox="nodes"></g></g></svg></div>' +
      '<div class="ox-zoom" role="group" aria-label="' + esc(t("onto_zoom")) + '">' +
      '<button type="button" class="ve-btn" data-zoom="in" aria-label="' + esc(t("onto_zoom_in")) + '">+</button>' +
      '<button type="button" class="ve-btn" data-zoom="out" aria-label="' + esc(t("onto_zoom_out")) + '">−</button>' +
      '<button type="button" class="ve-btn" data-zoom="fit" aria-label="' + esc(t("onto_zoom_fit")) + '">⟲</button></div>' +
      '<p class="ox-alt" id="ox-alt">' + esc(t("onto_graph_alt")) + "</p>" +
      '<p class="ox-gnote" data-ox="gnote" role="status"></p>' +
      '<div class="ox-legend" data-ox="legend" aria-label="' + esc(t("onto_legend")) + '"></div>' +
      "</section>" +
      '<section class="ox-entity" data-ox="entity" tabindex="-1" aria-label="' + esc(t("onto_entity")) + '"></section>' +
      "</div>" +
      '<dialog class="ox-switch" data-ox="switch" aria-label="' + esc(t("onto_find")) + '">' +
      '<input type="search" class="ox-switch-q" data-ox="q" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ox-switch-list" autocomplete="off" spellcheck="false" placeholder="' +
      esc(t("onto_find_ph")) + '" aria-label="' + esc(t("onto_find_ph")) + '">' +
      '<ul class="ox-switch-list" id="ox-switch-list" role="listbox" data-ox="hits" aria-label="' + esc(t("onto_find_hits")) + '"></ul>' +
      '<p class="ox-switch-hint" data-ox="qhint" role="status">' + esc(t("onto_find_hint")) + "</p></dialog>" +
      '<div class="ox-card" data-ox="card" role="dialog" aria-modal="false" aria-label="' + esc(t("onto_preview")) + '" hidden></div><div class="ox-evtip" id="ox-evtip" data-ox="evtip" role="tooltip" hidden></div>' +
      "</div>";
    var ui = {};
    panel.querySelectorAll("[data-ox]").forEach(function (el) { ui[el.getAttribute("data-ox")] = el; });

    // ---------------------------------------------------------------- Laden
    function load(name) {
      if (S.cache[name]) return S.cache[name];
      var p = host.ontoJson(name);
      S.cache[name] = p;
      S.cacheOrder.push(name);
      while (S.cacheOrder.length > SHARD_KEEP) delete S.cache[S.cacheOrder.shift()];
      p.catch(function () { delete S.cache[name]; });
      return p;
    }
    function ensureMeta() {
      if (S.metaLoad) return S.metaLoad;
      S.metaLoad = host.ontoJson("meta").then(function (meta) {
        if (!meta || meta.schema !== "onto-explorer@1" || !meta.files || !Array.isArray(meta.axis)) {
          S.gap = t("onto_gap", { field: "versions/explorer/ontology/index.json (Schema onto-explorer@1)" });
          return;
        }
        S.meta = meta; S.gap = null;  // ein früherer Fehlversuch hinterlässt S.gap; jetzt gilt er nicht mehr
        S.axis = X.makeAxis(meta.axis);
        return host.ontoJson("overview").then(function (ov) {
          S.overview = ov;
          host.count(meta.counts.entity);
          ((ov && ov.classes) || []).forEach(function (c, i) { S.slots[c["class"]] = i; });
        }, function () { S.overview = null; });
      }, function () {
        S.metaLoad = null;
        // Nicht veröffentlicht oder nicht erreichbar: Kataloghinweis statt „Daten fehlen: …/index.json“.
        S.gap = t("ontology_follow");
      });
      return S.metaLoad;
    }
    function shard(kind, key) {
      var info = S.meta.files[kind], at = X.shardOf(info.first, key);
      if (at < 0) return Promise.resolve(null);
      return load(kind + "/" + X.pad(at, 4));
    }
    function loadEntity(en) {
      return shard("entity", en).then(function (sh) { return (sh && sh[en]) || null; }, function () { return null; });
    }
    // Liest eine Entität nur aus bereits im Speicher gehaltenen Shards, ohne zusätzliche Abrufe.
    function cachedEntity(en) {
      var info = S.meta.files.entity, at = X.shardOf(info.first, en);
      if (at < 0) return Promise.resolve(null);
      var p = S.cache["entity/" + X.pad(at, 4)];
      return p ? p.then(function (sh) { return (sh && sh[en]) || null; }, function () { return null; }) : Promise.resolve(null);
    }
    function loadMoreEdges(rec) {
      var page = Math.ceil(rec.edges.length / (rec.ep || S.meta.limits.edge_page));
      if (page >= rec.pages) return Promise.resolve(false);
      var key = rec.en + S.meta.limits.page_sep + X.pad(page, 4);
      return shard("entity", key).then(function (sh) {
        var more = sh && sh[key];
        if (!more) return false;
        rec.edges = rec.edges.concat(more.edges);
        Object.keys(more.nodes).forEach(function (k) { rec.nodes[k] = more.nodes[k]; });
        return true;
      });
    }

    // ---------------------------------------------------------------- Klassen: Farbe und Form
    function slotOf(cls) {
      var i = Object.prototype.hasOwnProperty.call(S.slots, cls) ? S.slots[cls] : -1;
      if (i < 0 || i >= COLORS * SHAPES.length) return { color: "x", shape: "hex" };
      return { color: i % COLORS, shape: SHAPES[Math.floor(i / COLORS)] };
    }
    function glyph(cls) {
      var s = slotOf(cls);
      return '<svg class="ox-glyph" viewBox="-9 -9 18 18" width="14" height="14" aria-hidden="true" focusable="false"><path class="ox-c' +
        s.color + '" d="' + shapePath(s.shape, 6.5) + '"/></svg>';
    }
    function classText(cls) { return cls || t("onto_class_none"); }
    function enHref(en) { return host.href({ en: en, ocl: "" }); }
    function enLink(en, stub) {
      stub = stub || ["", "", ""];
      return '<a class="ox-en" href="' + esc(enHref(en)) + '" data-en="' + esc(en) + '">' + glyph(stub[1]) +
        "<span>" + esc(stub[0] || en) + "</span></a>";
    }

    // ---------------------------------------------------------------- Leiste: Tiefe und Release-Auswahl
    function depthOf(p) { var d = parseInt(p.od, 10); return d === 2 || d === 3 ? d : 1; }
    function renderBar(p) {
      var depth = depthOf(p);
      ui.depth.querySelectorAll("[data-depth]").forEach(function (b) {
        var on = +b.getAttribute("data-depth") === depth;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.classList.toggle("is-on", on);
      });
      var sel = X.parseRel(p.orel), axis = S.axis;
      function options(chosen) {
        return axis.ords.map(function (o) {
          var name = axis.primary(o);
          return '<option value="' + esc(name) + '"' + (chosen === o ? " selected" : "") + ' title="' + esc(axis.names(o).join(" = ")) + '">' + esc(name) + "</option>";
        }).join("");
      }
      var R = X.resolveRel(sel, axis);
      var html = '<label class="ox-bar-l" for="ox-relmode">' + esc(t("onto_rel")) + '</label><select id="ox-relmode" class="ox-select" data-rel="mode">' +
        ["all", "one", "set", "range"].map(function (m) {
          return '<option value="' + m + '"' + (sel.mode === m ? " selected" : "") + ">" + esc(t("onto_rel_" + m)) + "</option>";
        }).join("") + "</select>";
      if (sel.mode === "one") {
        html += '<select class="ox-select" data-rel="one" aria-label="' + esc(t("onto_rel_one")) + '">' + options(R.ords[0]) + "</select>";
      } else if (sel.mode === "range") {
        html += '<select class="ox-select" data-rel="from" aria-label="' + esc(t("onto_rel_from")) + '">' + options(R.from) + "</select>" +
          '<span aria-hidden="true">–</span><select class="ox-select" data-rel="until" aria-label="' + esc(t("onto_rel_until")) + '">' + options(R.until) + "</select>";
      } else if (sel.mode === "set") {
        html += '<span class="ox-relset" role="group" aria-label="' + esc(t("onto_rel_set")) + '">' + axis.ords.map(function (o) {
          var on = R.ords.indexOf(o) >= 0;
          return '<button type="button" class="ve-fchip' + (on ? " is-on" : "") + '" data-rel="chip" data-name="' + esc(axis.primary(o)) +
            '" aria-pressed="' + (on ? "true" : "false") + '">' + esc(axis.primary(o)) + "</button>";
        }).join("") + "</span>";
      }
      ui.rel.innerHTML = html;
      return R;
    }
    ui.rel.addEventListener("change", function (e) {
      var el = e.target.closest("[data-rel]");
      if (!el) return;
      var kind = el.getAttribute("data-rel"), axis = S.axis, sel = X.parseRel(host.get().orel);
      if (kind === "mode") {
        var mode = el.value;
        if (mode === "one") sel = { mode: "one", names: [axis.primary(axis.last)] };
        else if (mode === "set") sel = { mode: "set", names: [] };
        else if (mode === "range") sel = { mode: "range", names: [axis.primary(axis.first), axis.primary(axis.last)] };
        else sel = { mode: "all", names: [] };
      } else if (kind === "one") sel = { mode: "one", names: [el.value] };
      else if (kind === "from") sel = { mode: "range", names: [el.value, sel.names[1] || axis.primary(axis.last)] };
      else if (kind === "until") sel = { mode: "range", names: [sel.names[0] || axis.primary(axis.first), el.value] };
      else return;
      host.set({ orel: X.relText(sel) }, true);
      var again = ui.rel.querySelector('[data-rel="' + kind + '"]');
      if (again) again.focus();
    });
    ui.rel.addEventListener("click", function (e) {
      var chip = e.target.closest('[data-rel="chip"]');
      if (!chip) return;
      var name = chip.getAttribute("data-name"), sel = X.parseRel(host.get().orel);
      var names = sel.mode === "set" ? sel.names.slice() : [];
      var k = names.indexOf(name);
      if (k >= 0) names.splice(k, 1); else names.push(name);
      names.sort(function (a, b) { return S.axis.ord(a) - S.axis.ord(b); });
      host.set({ orel: X.relText({ mode: "set", names: names }) }, true);
      var again = ui.rel.querySelector('[data-rel="chip"][data-name="' + (window.CSS && CSS.escape ? CSS.escape(name) : name) + '"]');
      if (again) again.focus();
    });
    ui.depth.addEventListener("click", function (e) {
      var b = e.target.closest("[data-depth]");
      if (b) host.set({ od: b.getAttribute("data-depth") === "1" ? "" : b.getAttribute("data-depth") }, true);
    });
    ui.home.addEventListener("click", function () { host.set({ en: "", ocl: "" }, true); });

    // ---------------------------------------------------------------- Graph
    function stageSize() {
      var r = ui.stage.getBoundingClientRect();
      return { w: Math.max(200, r.width), h: Math.max(200, r.height) };
    }
    function stageBounds() {
      var size = stageSize(), k = S.view.k || 1;
      return {
        bounds: { x0: -S.view.x / k, y0: -S.view.y / k, x1: (size.w - S.view.x) / k, y1: (size.h - S.view.y) / k },
        avoid: { x0: (size.w - 132 - S.view.x) / k, y0: -S.view.y / k, x1: (size.w - S.view.x) / k, y1: (44 - S.view.y) / k }
      };
    }
    function syncEdgeLabels() {
      var g = S.g;
      if (!g || !S.placed) return;
      var sb = stageBounds(), hotId = S.hotId;
      var hotBox = hotId && S.placed[hotId] ? S.placed[hotId] : null;
      g.nodes.forEach(function (n) {
        if (!n.text) return;
        var p = S.placed[n.id];
        var dim = !!(hotBox && n.id !== hotId && p && !p.hidden &&
                     hotBox.x0 < p.x1 && hotBox.x1 > p.x0 && hotBox.y0 < p.y1 && hotBox.y1 > p.y0);
        if (dim) n.text.setAttribute("data-dim", "1");
        else n.text.removeAttribute("data-dim");
      });
      var edges = X.placeEdgeLabels(g.nodes, g.links, { fs: S.fs || 1, placed: S.placed, bounds: sb.bounds, hotId: hotId });
      g.links.forEach(function (l, i) {
        var p = edges[i];
        if (!p || !l.text) return;
        l.text.setAttribute("x", p.x.toFixed(1));
        l.text.setAttribute("y", p.y.toFixed(1));
        l.el.classList.toggle("has-room", !!p.room);
        if (p.hotHide) l.el.setAttribute("data-hot-hide", "1");
        else l.el.removeAttribute("data-hot-hide");
      });
    }
    function syncLabels() {
      var g = S.g;
      if (!g) return;
      var sb = stageBounds();
      var placed = X.placeLabels(g.nodes, g.links, { fs: S.fs || 1, bounds: sb.bounds, avoid: sb.avoid });
      S.placed = placed;
      g.nodes.forEach(function (n) {
        var p = placed[n.id];
        if (!p || !n.text) return;
        n.text.setAttribute("x", p.dx.toFixed(1));
        n.text.setAttribute("y", p.dy.toFixed(1));
        n.text.setAttribute("text-anchor", p.anchor);
        n.text.classList.toggle("is-hidden", !!p.hidden);
        if (n.lhit) {
          if (p.hidden) {
            n.lhit.setAttribute("display", "none");
          } else {
            var lx0 = p.x0 - n.x, lx1 = p.x1 - n.x, ly0 = p.y0 - n.y, ly1 = p.y1 - n.y, hr = n.r + 4.5;
            var cx = (Math.min(-hr, lx0) + Math.max(hr, lx1)) / 2;
            var cy = (Math.min(-hr, ly0) + Math.max(hr, ly1)) / 2;
            var rx0 = Math.min(lx0, cx - 2), rx1 = Math.max(lx1, cx + 2);
            var ry0 = Math.min(ly0, cy - 2), ry1 = Math.max(ly1, cy + 2);
            n.lhit.removeAttribute("display");
            n.lhit.setAttribute("x", rx0.toFixed(1));
            n.lhit.setAttribute("y", ry0.toFixed(1));
            n.lhit.setAttribute("width", Math.max(1, rx1 - rx0).toFixed(1));
            n.lhit.setAttribute("height", Math.max(1, ry1 - ry0).toFixed(1));
          }
        }
      });
      syncEdgeLabels();
    }
    function applyView() {
      ui.vp.setAttribute("transform", "translate(" + S.view.x.toFixed(2) + "," + S.view.y.toFixed(2) + ") scale(" + S.view.k.toFixed(4) + ")");
      // Beschriftungen bleiben beim Verkleinern lesbar: Schrift wächst gegen den Maßstab, höchstens auf das 1,8-Fache.
      var fs = Math.max(1, Math.min(1.8, 1 / S.view.k));
      if (fs !== S.fs) {
        S.fs = fs;
        ui.vp.style.setProperty("--ox-fs", fs.toFixed(3));
      }
      if (S.g && S.settled) syncLabels();
    }
    function fit() {
      var g = S.g;
      if (!g || !g.nodes.length) return;
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      g.nodes.forEach(function (n) {
        x0 = Math.min(x0, n.x - n.r - 82); x1 = Math.max(x1, n.x + n.r + 82);
        y0 = Math.min(y0, n.y - n.r - 34); y1 = Math.max(y1, n.y + n.r + 34);
      });
      var size = stageSize(), k = Math.min(size.w / (x1 - x0), size.h / (y1 - y0), 1.15);
      S.view.k = k;
      S.view.x = size.w / 2 - k * (x0 + x1) / 2;
      S.view.y = size.h / 2 - k * (y0 + y1) / 2;
      applyView();
    }
    function place() {
      var g = S.g;
      g.nodes.forEach(function (n) { n.el.setAttribute("transform", "translate(" + n.x.toFixed(1) + "," + n.y.toFixed(1) + ")"); });
      g.links.forEach(function (l) {
        var a = l.source, b = l.target, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var ux = dx / d, uy = dy / d, ra = a.r + 3, rb = b.r + 5;
        var x1 = a.x + ux * ra, y1 = a.y + uy * ra, x2 = b.x - ux * rb, y2 = b.y - uy * rb;
        [l.line, l.hit].forEach(function (el) {
          el.setAttribute("x1", x1.toFixed(1)); el.setAttribute("y1", y1.toFixed(1));
          el.setAttribute("x2", x2.toFixed(1)); el.setAttribute("y2", y2.toFixed(1));
        });
        l.text.setAttribute("x", ((x1 + x2) / 2).toFixed(1));
        l.text.setAttribute("y", ((y1 + y2) / 2 - 4).toFixed(1));
      });
    }
    function measureText(el, text, kind) {
      var est = X.labelMetrics(text, kind);
      try {
        var b = el.getBBox();
        if (b && b.width > 0 && b.height > 0) {
          return {
            w: Math.max(b.width + 3.5, est.w * 0.88),
            h: Math.max(b.height + 3, est.h * 0.88),
            asc: Math.max(-b.y + 1.5, est.asc * 0.88)
          };
        }
      } catch (err) { /* Fallback ohne Layout-Engine */ }
      return est;
    }
    // model: { nodes: [{id, label, cls, depth, kind, aria}], links: [{a, b, labels: [{text, from, to, partial, view}]}] }
    function drawGraph(model) {
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
      ui.links.textContent = ""; ui.nodes.textContent = "";
      ui.svg.removeAttribute("data-settled");
      S.settled = false; S.hotId = null; S.placed = null; S.fs = 1;
      ui.vp.style.setProperty("--ox-fs", "1");
      ui.vp.setAttribute("transform", "translate(0,0) scale(1)");
      var size = stageSize();
      ui.svg.setAttribute("viewBox", "0 0 " + size.w + " " + size.h);
      ui.svg.setAttribute("width", size.w); ui.svg.setAttribute("height", size.h);
      var byId = {};
      model.nodes.forEach(function (n) {
        byId[n.id] = n;
        n.r = n.size || (n.depth === 0 ? 13 : 9);
        n.shortLabel = n.label.length > 24 ? n.label.slice(0, 23) + "…" : n.label;
        var s = slotOf(n.cls);
        var g = svgEl("g", { "class": "ox-node" + (n.depth === 0 ? " is-center" : ""), role: "button", tabindex: "0",
                             "data-node": n.id, "aria-label": n.aria });
        if (n.kind === "entity") g.setAttribute("data-en", n.id);
        g.appendChild(svgEl("circle", { "class": "ox-node-hit", r: (n.r + 4.5).toFixed(1) }));
        n.lhit = svgEl("rect", { "class": "ox-node-hit", display: "none" });
        g.appendChild(n.lhit);
        g.appendChild(svgEl("path", { "class": "ox-node-ring", d: shapePath(s.shape, n.r + 4) }));
        g.appendChild(svgEl("path", { "class": "ox-node-mark ox-c" + s.color, d: shapePath(s.shape, n.r) }));
        var label = svgEl("text", { "class": "ox-node-label", x: "0", y: (n.r + 14).toFixed(1), "text-anchor": "middle" });
        label.textContent = n.shortLabel;
        n.text = label;
        g.appendChild(label);
        var title = svgEl("title"); title.textContent = n.aria; g.appendChild(title);
        n.el = g;
        ui.nodes.appendChild(g);
      });
      model.links.forEach(function (l) {
        l.source = byId[l.a]; l.target = byId[l.b];
        var names = l.labels.map(function (x) { return x.text; });
        var text = names.filter(function (x, i) { return names.indexOf(x) === i; }).join(" · ");
        l.labelText = text;
        var oneWay = l.labels.every(function (x) { return x.from === l.labels[0].from; });
        var partial = l.labels.every(function (x) { return x.partial; });
        // Linie immer von a nach b; der Pfeil sitzt am Ziel der Kante.
        var g = svgEl("g", { "class": "ox-link" + (partial ? " is-partial" : ""), "data-a": l.a, "data-b": l.b, "data-label": text });
        l.line = svgEl("line", { "class": "ox-link-line" });
        if (oneWay) l.line.setAttribute(l.labels[0].to === l.b ? "marker-end" : "marker-start", "url(#ox-arrow)");
        l.hit = svgEl("line", { "class": "ox-link-hit" });
        l.text = svgEl("text", { "class": "ox-link-label", "text-anchor": "middle" });
        l.text.textContent = text;
        var title = svgEl("title");
        title.textContent = l.labels.map(function (x) { return x.fromLabel + " → " + x.text + " → " + x.toLabel + (x.partial ? " (" + t("onto_partial") + ")" : ""); }).join("\n");
        g.appendChild(l.line); g.appendChild(l.hit); g.appendChild(l.text); g.appendChild(title);
        l.el = g;
        ui.links.appendChild(g);
      });
      model.links = model.links.filter(function (l) { return l.source && l.target; });
      model.nodes.forEach(function (n) { n.m = measureText(n.text, n.shortLabel, n.depth === 0 ? "center" : "node"); });
      model.links.forEach(function (l) { l.m = measureText(l.text, l.labelText, "edge"); });
      S.g = model;
      S.userView = false;
      X.layoutInit(model.nodes, model.links);
      function done() {
        S.settled = false;
        place();
        if (!S.userView) fit();
        S.settled = true;
        syncLabels();
        ui.svg.setAttribute("data-settled", "1");
      }
      if (reducedMotion() || typeof requestAnimationFrame !== "function") {
        X.layoutRun(model.nodes, model.links, TICKS);
        done();
        return;
      }
      // Bewegung: höchstens TICKS Schritte (drei je Bild), danach steht der Graph.
      var k = 0;
      function frame() {
        if (S.g !== model) return;
        for (var i = 0; i < 3 && k < TICKS; i++, k++) X.layoutTick(model.nodes, model.links, 1 - k / TICKS);
        place();
        if (!S.userView) fit();
        if (k < TICKS) S.raf = requestAnimationFrame(frame);
        else { S.raf = 0; done(); }
      }
      place(); fit(); syncLabels();
      S.raf = requestAnimationFrame(frame);
    }
    function renderLegend(classes) {
      ui.legend.innerHTML = classes.length ? '<span class="ox-bar-l">' + esc(t("onto_legend")) + "</span>" + classes.map(function (c) {
        return '<span class="ox-legend-item">' + glyph(c[0]) + "<span>" + esc(classText(c[0])) + "</span>" +
          (c[1] != null ? ' <span class="ox-n">' + c[1] + "</span>" : "") + "</span>";
      }).join("") + '<span class="ox-legend-item"><svg class="ox-glyph" viewBox="0 0 26 10" width="26" height="10" aria-hidden="true"><line class="ox-link-line" x1="1" y1="5" x2="25" y2="5"/></svg><span>' +
        esc(t("onto_leg_full")) + '</span></span><span class="ox-legend-item"><svg class="ox-glyph" viewBox="0 0 26 10" width="26" height="10" aria-hidden="true"><line class="ox-link-line ox-dash" x1="1" y1="5" x2="25" y2="5"/></svg><span>' +
        esc(t("onto_leg_partial")) + "</span></span>" : "";
    }
    function zoomBy(factor, cx, cy) {
      var size = stageSize();
      if (cx == null) { cx = size.w / 2; cy = size.h / 2; }
      var k = Math.max(0.15, Math.min(4, S.view.k * factor));
      S.view.x = cx - (cx - S.view.x) * (k / S.view.k);
      S.view.y = cy - (cy - S.view.y) * (k / S.view.k);
      S.view.k = k;
      S.userView = true;
      applyView();
    }
    panel.querySelector(".ox-zoom").addEventListener("click", function (e) {
      var b = e.target.closest("[data-zoom]");
      if (!b) return;
      var kind = b.getAttribute("data-zoom");
      if (kind === "fit") { S.userView = false; fit(); } else zoomBy(kind === "in" ? 1.25 : 0.8);
    });
    ui.stage.addEventListener("wheel", function (e) {
      e.preventDefault();
      var r = ui.stage.getBoundingClientRect();
      zoomBy(e.deltaY < 0 ? 1.12 : 0.89, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    var drag = null;
    ui.stage.addEventListener("pointerdown", function (e) {
      if (e.button) return;
      var nodeEl = e.target.closest(".ox-node"), node = null;
      if (nodeEl && S.g) node = S.g.nodes.filter(function (n) { return n.el === nodeEl; })[0] || null;
      drag = { node: node, x: e.clientX, y: e.clientY, moved: false, vx: S.view.x, vy: S.view.y, nx: node ? node.x : 0, ny: node ? node.y : 0 };
      try { ui.stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    ui.stage.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      drag.moved = true;
      hideCard(false);
      if (drag.node) {
        drag.node.x = drag.nx + dx / S.view.k; drag.node.y = drag.ny + dy / S.view.k;
        drag.node.pinned = true;
        place();
        if (S.settled) syncLabels();
      } else {
        S.view.x = drag.vx + dx; S.view.y = drag.vy + dy;
        S.userView = true;
        applyView();
      }
    });
    function endDrag(e) {
      var d = drag;
      drag = null;
      try { ui.stage.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (d && d.node && !d.moved) chooseNode(d.node);
    }
    ui.stage.addEventListener("pointerup", endDrag);
    ui.stage.addEventListener("pointercancel", function () { drag = null; });
    function chooseNode(node) {
      hideCard(false);
      if (node.kind === "entity") host.set({ en: node.id, ocl: "" }, true);
      else host.set({ ocl: node.id, en: "" }, true);
    }
    function hot(nodeEl, on) {
      if (!S.g) return;
      var id = nodeEl.getAttribute("data-node");
      S.hotId = on ? id : (S.hotId === id ? null : S.hotId);
      S.g.links.forEach(function (l) {
        var inc = l.a === id || l.b === id;
        if (inc) l.el.classList.toggle("is-hot", on);
        else if (on) l.el.classList.remove("is-hot");
      });
      if (S.placed) syncEdgeLabels();
    }
    ui.stage.addEventListener("keydown", function (e) {
      var nodeEl = e.target.closest ? e.target.closest(".ox-node") : null;
      if (nodeEl && (e.key === "Enter")) {
        e.preventDefault();
        var node = S.g.nodes.filter(function (n) { return n.el === nodeEl; })[0];
        if (node) chooseNode(node);
        return;
      }
      if (e.target !== ui.stage) return;
      var step = 40;
      if (e.key === "+" || e.key === "=") zoomBy(1.25);
      else if (e.key === "-") zoomBy(0.8);
      else if (e.key === "0") { S.userView = false; fit(); }
      else if (e.key === "ArrowLeft") { S.view.x += step; S.userView = true; applyView(); }
      else if (e.key === "ArrowRight") { S.view.x -= step; S.userView = true; applyView(); }
      else if (e.key === "ArrowUp") { S.view.y += step; S.userView = true; applyView(); }
      else if (e.key === "ArrowDown") { S.view.y -= step; S.userView = true; applyView(); }
      else return;
      e.preventDefault();
    });

    function buildGraph(rec, depth, R, my) {
      var nodes = {}, order = [], links = {}, expanded = {}, truncated = false, fetched = 0, partialPages = false;
      function addNode(en, stub, d) {
        if (nodes[en]) return nodes[en];
        if (order.length >= NODE_CAP) { truncated = true; return null; }
        var n = { id: en, kind: "entity", label: stub[0] || en, cls: stub[1] || "", depth: d,
                  aria: (stub[0] || en) + ", " + t("onto_class") + " " + classText(stub[1]) };
        nodes[en] = n; order.push(n);
        return n;
      }
      function addLink(en, e, sel) {
        var src = e.d === "o" ? en : e.o, dst = e.d === "o" ? e.o : en;
        var a = src < dst ? src : dst, b = src < dst ? dst : src, pair = a + "\n" + b;
        var l = links[pair] || (links[pair] = { a: a, b: b, map: {} });
        var text = e.p + (e.r ? " · " + e.r : "");
        l.map[e.k + "\n" + text + "\n" + src] = { text: text, view: e.k === "v", from: src, to: dst, partial: sel.partial,
                                                  fromLabel: nodes[src].label, toLabel: nodes[dst].label };
      }
      addNode(rec.en, [rec.term, rec["class"], rec.platform], 0);
      function expand(r, d) {
        expanded[r.en] = 1;
        if (r.edges.length < r.edge_total) partialPages = true;
        r.edges.forEach(function (e) {
          var sel = X.edgeSel(e, R);
          if (!sel.graph) return;
          var other = addNode(e.o, r.nodes[e.o] || ["", "", ""], d + 1);
          if (!other) return;
          addLink(r.en, e, sel);
        });
      }
      expand(rec, 0);
      var d = 1;
      function next() {
        if (d >= depth) return Promise.resolve();
        var frontier = order.filter(function (n) { return n.depth === d; });
        d++;
        return frontier.reduce(function (p, n) {
          return p.then(function () {
            if (my !== S.token) return null;
            if (fetched >= FETCH_CAP) { truncated = true; return null; }
            fetched++;
            return loadEntity(n.id).then(function (r) { if (r) expand(r, n.depth); });
          });
        }, Promise.resolve()).then(next);
      }
      return next().then(function () {
        // Gegenseitige Kanten des äußersten Rings ergänzen, sofern ihre Shards bereits im Cache liegen.
        var outer = my === S.token ? order.filter(function (n) { return !expanded[n.id]; }) : [];
        return Promise.all(outer.map(function (n) { return cachedEntity(n.id); })).then(function (recs) {
          recs.forEach(function (r) {
            if (!r) return;
            r.edges.forEach(function (e) {
              if (!nodes[e.o]) return;
              var sel = X.edgeSel(e, R);
              if (sel.graph) addLink(r.en, e, sel);
            });
          });
          return { nodes: order, truncated: truncated, partialPages: partialPages,
                   links: Object.keys(links).sort().map(function (k) {
                     var l = links[k];
                     return { a: l.a, b: l.b, labels: Object.keys(l.map).sort().map(function (m) { return l.map[m]; }) };
                   }) };
        });
      });
    }

    // ---------------------------------------------------------------- Entitätsseite
    var BADGE = { p: ["✓", "onto_b_p"], a: ["✕", "onto_b_a"], n: ["?", "onto_b_n"] };
    function badge(kind, text) {
      return '<span class="ox-badge ox-b-' + kind + '" title="' + esc(t(BADGE[kind][1] + "_x")) + '"><span aria-hidden="true">' + BADGE[kind][0] +
        "</span> " + esc(t(BADGE[kind][1])) + (text ? " " + esc(text) : "") + "</span>";
    }
    function badgesHtml(edge, sel, plat) {
      if (sel.per) {
        return sel.per.map(function (x) { return badge(x.st, S.axis.label(x.o, plat)); }).join("");
      }
      return ["p", "a", "n"].map(function (k) {
        return sel[k].length ? badge(k, X.spansText(sel[k], S.axis, plat, false)) : "";
      }).join("");
    }
    function validText(spans, plat) {
      return spans.length ? t("onto_valid") + " " + X.spansText(spans, S.axis, plat, true) : t("onto_valid_none");
    }
    function edgeGroups(rec, R, dir) {
      var groups = {}, order = [];
      rec.edges.forEach(function (e, index) {
        if (e.d !== dir) return;
        var key = e.k + "\n" + e.p + "\n" + e.r;
        if (!groups[key]) { groups[key] = { k: e.k, p: e.p, r: e.r, rows: [] }; order.push(key); }
        groups[key].rows.push({ e: e, index: index, sel: X.edgeSel(e, R) });
      });
      // Ansichten (HAS_PORT, TYPED_BY …) vor den Rollenkanten, sonst nach Namen.
      order.sort(function (a, b) { return (groups[a].k === "v" ? 0 : 1) - (groups[b].k === "v" ? 0 : 1) || (a < b ? -1 : 1); });
      return order.map(function (k) { return groups[k]; });
    }
    function edgeSection(rec, R, dir) {
      var groups = edgeGroups(rec, R, dir), plat = rec.platform;
      var title = t(dir === "o" ? "onto_out" : "onto_in");
      var count = groups.reduce(function (n, g) { return n + g.rows.length; }, 0);
      var html = '<section class="ox-sec" data-dir="' + dir + '"><h3>' + esc(title) + ' <span class="ox-n">' + count + "</span></h3>";
      if (!groups.length) return html + '<p class="ve-muted">' + esc(t("onto_none")) + "</p></section>";
      groups.forEach(function (g) {
        html += '<div class="ox-group" data-pred="' + esc(g.p) + '" data-kind="' + g.k + '"><h4><span class="ox-pred">' + esc(g.p) + "</span>" +
          (g.k === "v" ? ' <span class="ox-chip">' + esc(t("onto_view")) + "</span>" : "") +
          (g.r ? ' <span class="ox-chip ox-chip-role">' + esc(g.r) + "</span>" : "") +
          ' <span class="ox-n">' + g.rows.length + '</span></h4><ul class="ox-edges">';
        g.rows.forEach(function (row) {
          var e = row.e;
          html += '<li class="ox-edge' + (row.sel.graph ? "" : " is-off") + '" data-other="' + esc(e.o) + '">' +
            '<div class="ox-edge-main">' + enLink(e.o, rec.nodes[e.o]) +
            (e.pol ? ' <span class="ox-chip">' + esc(t("onto_polarity", { p: e.pol })) + "</span>" : "") +
            ' <span class="ox-valid">' + esc(validText(e.s, plat)) + "</span></div>" +
            '<div class="ox-badges">' + badgesHtml(e, row.sel, plat) + "</div>" +
            (e.pvn ? '<details class="ox-prov" data-edge="' + row.index + '"><summary>' +
              esc(e.bg ? t("onto_prov_groups", { n: e.bgn, m: e.pvn }) : t("onto_prov", { n: e.pvn })) +
              '</summary><div class="ox-prov-body" role="status">' + esc(t("onto_loading")) + "</div></details>"
              : '<p class="ox-prov-none">' + esc(t("onto_prov_none")) + "</p>") +
            "</li>";
        });
        html += "</ul></div>";
      });
      return html + "</section>";
    }
    function spanList(items, plat, R, render) {
      return '<ul class="ox-plain">' + items.map(function (it) {
        var on = X.spansHit(it.s || [], R);
        return "<li" + (on ? "" : ' class="is-off"') + ">" + render(it) + ' <span class="ox-valid">' + esc(validText(it.s || [], plat)) + "</span>" +
          (on ? "" : ' <span class="ox-chip">' + esc(t("onto_off")) + "</span>") + "</li>";
      }).join("") + "</ul>";
    }
    function capNote(shown, total) {
      return total > shown ? '<p class="ve-muted">' + esc(t("onto_capped", { n: shown, total: total })) + "</p>" : "";
    }
    function renderEntity(rec, R) {
      var plat = rec.platform, n = rec.nodes;
      var html = '<div class="ox-head"><h2>' + glyph(rec["class"]) + " " + esc(rec.term || rec.en) + "</h2>" +
        '<dl class="ox-meta">' +
        "<div><dt>" + esc(t("onto_class")) + "</dt><dd>" + esc(classText(rec["class"])) + "</dd></div>" +
        "<div><dt>" + esc(t("onto_platform")) + "</dt><dd>" + esc(plat || t("onto_unset")) + "</dd></div>" +
        "<div><dt>" + esc(t("onto_namespace")) + "</dt><dd>" + esc(rec.namespace || t("onto_unset")) + "</dd></div>" +
        "<div><dt>" + esc(t("onto_id")) + "</dt><dd><code>" + esc(rec.en) + "</code></dd></div>" +
        "<div><dt>" + esc(t("onto_evidence")) + "</dt><dd>" + rec.ev + "</dd></div>" +
        (rec.disputed ? "<div><dt>" + esc(t("onto_disputed")) + "</dt><dd>" + esc(t("onto_yes")) + "</dd></div>" : "") +
        "</dl></div>";
      html += '<section class="ox-sec ox-badgehelp" aria-label="' + esc(t("onto_badge_help")) + '"><ul class="ox-plain">' +
        ["p", "a", "n"].map(function (k) { return "<li>" + badge(k, "") + " " + esc(t(BADGE[k][1] + "_x")) + "</li>"; }).join("") + "</ul></section>";
      html += '<section class="ox-sec"><h3>' + esc(t("onto_aliases")) + ' <span class="ox-n">' + rec.alias_total + '</span></h3><p class="ox-chips">' +
        rec.aliases.map(function (a) {
          return '<span class="ox-chip" title="' + esc(a[2]) + '">' + esc(a[0]) + ' <span class="ox-n">' + esc(t("onto_alias_" + a[1])) + "</span></span>";
        }).join(" ") + "</p>" + capNote(rec.aliases.length, rec.alias_total) + "</section>";
      html += '<section class="ox-sec"><h3>' + esc(t("onto_senses")) + ' <span class="ox-n">' + rec.sense_total + "</span></h3>" +
        spanList(rec.senses, plat, R, function (s) {
          return "<code>" + esc(s.sn) + "</code> " + esc(s.term) + (s.qualifier ? " (" + esc(s.qualifier) + ")" : "") +
            ' <span class="ve-muted">' + esc([classText(s["class"]), s.platform, (s.docs || []).join(", ")].filter(Boolean).join(" · ")) + "</span>";
        }) + capNote(rec.senses.length, rec.sense_total) + "</section>";
      html += '<section class="ox-sec" data-sec="isa"><h3>' + esc(t("onto_isa")) + ' <span class="ox-n">' + rec.isa_total + "</span></h3>" +
        (rec.isa.length ? spanList(rec.isa, plat, R, function (a) {
          return '<span class="ox-n">' + esc(t("onto_isa_depth", { n: a.depth })) + "</span> " + enLink(a.o, n[a.o]);
        }) : '<p class="ve-muted">' + esc(t("onto_none")) + "</p>") + capNote(rec.isa.length, rec.isa_total) + "</section>";
      html += '<section class="ox-sec" data-sec="feat"><h3>' + esc(t("onto_feat")) + ' <span class="ox-n">' + rec.feat_total + "</span></h3>" +
        (rec.feat.length ? spanList(rec.feat, plat, R, function (f) {
          return '<span class="ox-pred">' + esc(f.p) + "</span>" + (f.r ? ' <span class="ox-chip ox-chip-role">' + esc(f.r) + "</span>" : "") +
            " " + esc(f.d === "o" ? "→" : "←") + " " + enLink(f.o, n[f.o]) + ' <span class="ve-muted">' + esc(t("onto_via")) + "</span> " + enLink(f.via, n[f.via]);
        }) : '<p class="ve-muted">' + esc(t("onto_none")) + "</p>") + capNote(rec.feat.length, rec.feat_total) + "</section>";
      if (rec.vals.length) {
        html += '<section class="ox-sec"><h3>' + esc(t("onto_vals")) + ' <span class="ox-n">' + rec.val_total + "</span></h3>" +
          spanList(rec.vals, plat, R, function (v) { return "<code>" + esc(v.a) + "</code> = <code>" + esc(JSON.stringify(v.v)) + "</code>"; }) +
          capNote(rec.vals.length, rec.val_total) + "</section>";
      }
      html += edgeSection(rec, R, "o") + edgeSection(rec, R, "i");
      if (rec.edges.length < rec.edge_total) {
        html += '<p class="ox-more"><span>' + esc(t("onto_edges_loaded", { n: rec.edges.length, total: rec.edge_total })) +
          '</span> <button type="button" class="ve-btn" data-ox-more="1">' + esc(t("onto_edges_more")) + "</button></p>";
      }
      ui.entity.innerHTML = html;
    }
    ui.entity.addEventListener("click", function (e) {
      if (!e.target.closest("[data-ox-more]") || !S.rec) return;
      loadMoreEdges(S.rec).then(function () { render(); });
    });
    function resolveProvLinks(body) {
      body.querySelectorAll("[data-el-id]").forEach(function (el) {
        var id = el.getAttribute("data-el-id");
        host.locateId(id).then(function (where) {
          if (!el.isConnected) return;
          if (!where) { el.insertAdjacentHTML("beforeend", ' <span class="ve-muted">(' + esc(t("onto_prov_noindex")) + ")</span>"); el.className = "ox-pl-none"; return; }
          var a = document.createElement("a");
          a.className = "ox-pl"; a.setAttribute("data-pl", where);
          a.href = host.pageHref(where === "snip" ? "?tab=snip&sid=" + encodeURIComponent(id) : "?id=" + encodeURIComponent(id));
          a.textContent = t(where === "snip" ? "onto_prov_snip" : "onto_prov_el") + " " + id;
          el.replaceWith(a);
        });
      });
      body.querySelectorAll("[data-doc-id]").forEach(function (el) {
        host.resolveDoc(el.getAttribute("data-doc-id"), el.getAttribute("data-doc-rel")).then(function (hit) {
          if (!el.isConnected) return;
          if (!hit) { el.insertAdjacentHTML("beforeend", ' <span class="ve-muted">(' + esc(t("onto_prov_nodoc")) + ")</span>"); el.className = "ox-pl-none"; return; }
          var a = document.createElement("a");
          a.className = "ox-pl"; a.setAttribute("data-pl", "doc"); a.setAttribute("data-doc-id", el.getAttribute("data-doc-id"));
          a.href = host.pageHref("?tab=doc&hn=" + encodeURIComponent(hit.hn) + "&hr=" + encodeURIComponent(hit.hr));
          a.textContent = t("onto_prov_doc") + " " + el.textContent;
          el.replaceWith(a);
        });
      });
    }
    panel.addEventListener("toggle", function (e) {
      var d = e.target;
      if (!d.classList || !d.classList.contains("ox-prov") || !d.open || d.getAttribute("data-loaded") || !S.rec) return;
      d.setAttribute("data-loaded", "1");
      var edge = S.rec.edges[+d.getAttribute("data-edge")], body = d.querySelector(".ox-prov-body");
      // Belegzeilen (Format 3) bzw. Provenienzzeilen (Format 2) zeichnet versions-explorer.js (veOntoEvidence).
      host.evidence(edge, host, { shard: shard, pad: X.pad, meta: S.meta }).then(function (html) {
        body.innerHTML = html;
        resolveProvLinks(body);
        d.setAttribute("data-loaded", "2");
      }, function () {
        d.removeAttribute("data-loaded");
        body.textContent = t("onto_gap", { field: "versions/explorer/ontology/" + (edge.bg ? "grp" : "prov") });
      });
    }, true);

    // ---------------------------------------------------------------- Vorschaukarte
    function hideCard(returnFocus) {
      clearTimeout(S.cardTimer);
      var anchor = S.cardFor;
      S.cardFor = null;
      if (!ui.card.hidden) ui.card.hidden = true;
      // Der zurückgegebene Fokus öffnet die Karte nicht sofort wieder.
      if (returnFocus && anchor && anchor.isConnected) { S.cardMute = anchor; anchor.focus(); S.cardMute = null; }
    }
    function placeCard(anchor) {
      var r = anchor.getBoundingClientRect(), w = ui.card.offsetWidth, h = ui.card.offsetHeight;
      var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
      // Rechts neben dem Anker, sonst links; passt beides nicht (schmaler Schirm), darunter bzw. darüber.
      var left = r.right + 10, top = Math.max(8, Math.min(vh - h - 8, r.top - 8));
      if (left + w > vw - 8) left = r.left - w - 10;
      if (left < 8) {
        left = Math.max(8, Math.min(vw - w - 8, r.left));
        top = r.bottom + 8 + h <= vh ? r.bottom + 8 : Math.max(8, r.top - h - 8);
      }
      ui.card.style.left = left + "px"; ui.card.style.top = top + "px";
    }
    function showCard(anchor) {
      var en = anchor.getAttribute("data-en");
      if (!en || !S.meta) return;
      clearTimeout(S.cardTimer);
      if (S.cardFor === anchor && !ui.card.hidden) return;
      S.cardFor = anchor;
      ui.card.hidden = false;
      ui.card.setAttribute("data-en", en);
      ui.card.removeAttribute("data-ready");
      ui.card.innerHTML = '<p class="ve-muted">' + esc(t("onto_loading")) + "</p>";
      placeCard(anchor);
      loadEntity(en).then(function (rec) {
        if (S.cardFor !== anchor) return;
        if (!rec) { ui.card.innerHTML = '<p class="ve-muted">' + esc(t("onto_gap", { field: en })) + "</p>"; return; }
        var counts = {}, order = [];
        rec.edges.forEach(function (e) {
          var key = (e.d === "o" ? "→ " : "← ") + e.p + (e.r ? " · " + e.r : "");
          if (!counts[key]) { counts[key] = 0; order.push(key); }
          counts[key]++;
        });
        order.sort(function (a, b) { return counts[b] - counts[a] || (a < b ? -1 : 1); });
        ui.card.innerHTML = '<h3 class="ox-card-h">' + glyph(rec["class"]) + " " + esc(rec.term || rec.en) + "</h3>" +
          '<p class="ox-card-meta">' + esc(classText(rec["class"])) + (rec.platform ? " · " + esc(rec.platform) : "") + " · <code>" + esc(rec.en) + "</code></p>" +
          '<ul class="ox-plain ox-card-edges">' + order.slice(0, 5).map(function (k) { return "<li>" + esc(k) + ' <span class="ox-n">' + counts[k] + "</span></li>"; }).join("") + "</ul>" +
          (order.length > 5 ? '<p class="ve-muted">' + esc(t("onto_card_more", { n: order.length - 5 })) + "</p>" : "") +
          '<p class="ox-card-ev">' + esc(t("onto_card_ev", { n: rec.ev, edges: rec.edge_total })) + "</p>" +
          '<p class="ox-card-acts"><a class="ve-btn ox-card-open" href="' + esc(enHref(en)) + '" data-open-en="' + esc(en) + '">' + esc(t("onto_card_open")) +
          '</a> <button type="button" class="ve-btn" data-card-close="1">' + esc(t("close")) + "</button></p>" +
          '<p class="ox-card-kbd ve-muted">' + esc(t("onto_card_kbd")) + "</p>";
        ui.card.setAttribute("data-ready", "1");
        placeCard(anchor);
      });
    }
    function anchorOf(target) {
      return target && target.closest ? target.closest(".ox-node[data-en], a.ox-en[data-en]") : null;
    }
    panel.addEventListener("mouseover", function (e) {
      var a = anchorOf(e.target);
      if (a) {
        if (a.classList.contains("ox-node")) hot(a, true);
        if (drag) return;
        clearTimeout(S.cardTimer);
        S.cardTimer = setTimeout(function () { showCard(a); }, 280);
      } else if (e.target.closest && e.target.closest(".ox-card")) clearTimeout(S.cardTimer);
    });
    panel.addEventListener("mouseout", function (e) {
      var a = anchorOf(e.target);
      if (a && a.classList.contains("ox-node") && !a.contains(e.relatedTarget)) hot(a, false);
      if (!a && !(e.target.closest && e.target.closest(".ox-card"))) return;
      var to = e.relatedTarget;
      if (to && to.closest && (to.closest(".ox-card") || anchorOf(to) === S.cardFor)) return;
      clearTimeout(S.cardTimer);
      S.cardTimer = setTimeout(function () {
        if (ui.card.contains(document.activeElement) || document.activeElement === S.cardFor) return;
        hideCard(false);
      }, 220);
    });
    panel.addEventListener("focusin", function (e) {
      var a = anchorOf(e.target);
      if (a) { if (a.classList.contains("ox-node")) hot(a, true); if (a !== S.cardMute) showCard(a); }
    });
    panel.addEventListener("focusout", function (e) {
      var a = anchorOf(e.target);
      if (a && a.classList.contains("ox-node")) hot(a, false);
      if (!a && !ui.card.contains(e.target)) return;
      var to = e.relatedTarget;
      if (to && (ui.card.contains(to) || to === S.cardFor)) return;
      setTimeout(function () {
        var act = document.activeElement;
        if (ui.card.contains(act) || (S.cardFor && act === S.cardFor)) return;
        hideCard(false);
      }, 0);
    });
    panel.addEventListener("keydown", function (e) {
      if (ui.card.hidden) return;
      var inCard = ui.card.contains(e.target), a = anchorOf(e.target);
      if (e.key === "Escape") {
        e.preventDefault(); e.stopPropagation();
        hideCard(inCard);
        return;
      }
      var items = Array.prototype.slice.call(ui.card.querySelectorAll(FOCUSABLE));
      if (a && a === S.cardFor && e.key === "ArrowDown" && items.length) { e.preventDefault(); items[0].focus(); return; }
      if (inCard && e.key === "Tab" && items.length) {
        // Die Karte hält den Fokus, bis Escape sie schließt.
        var k = items.indexOf(document.activeElement);
        e.preventDefault();
        items[(k + (e.shiftKey ? items.length - 1 : 1)) % items.length].focus();
      }
    });
    panel.addEventListener("click", function (e) {
      if (e.target.closest("[data-card-close]")) { hideCard(true); return; }
      var open = e.target.closest("[data-open-en]"), link = e.target.closest("a.ox-en[data-en]");
      var en = open ? open.getAttribute("data-open-en") : link ? link.getAttribute("data-en") : "";
      if (!en || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      hideCard(false);
      host.set({ en: en, ocl: "" }, true);
      ui.entity.focus({ preventScroll: true });
    });

    // ---------------------------------------------------------------- Schnellsuche
    function setActive(k) {
      S.active = k;
      ui.hits.querySelectorAll("[role=option]").forEach(function (li, i) {
        li.setAttribute("aria-selected", i === k ? "true" : "false");
        if (i === k) { ui.q.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); }
      });
      if (k < 0) ui.q.removeAttribute("aria-activedescendant");
    }
    function showHits(q, ranked) {
      S.hits = ranked.slice(0, 12);
      ui.hits.innerHTML = S.hits.map(function (h, i) {
        var row = h.row;
        return '<li role="option" id="ox-hit-' + i + '" class="ox-hit" data-hit="' + i + '" data-en="' + esc(row[0]) + '" aria-selected="false">' +
          glyph(row[2]) + '<span class="ox-hit-term">' + esc(row[1] || row[0]) + "</span>" +
          (h.alias ? '<span class="ox-hit-alias">' + esc(t("onto_hit_alias")) + " " + esc(h.alias) + "</span>" : "") +
          '<span class="ox-hit-meta">' + esc([classText(row[2]), row[3], row[0]].filter(Boolean).join(" · ")) + "</span></li>";
      }).join("");
      ui.q.setAttribute("aria-expanded", S.hits.length ? "true" : "false");
      ui.qhint.textContent = S.hits.length ? t("onto_find_n", { n: S.hits.length }) : t("onto_find_none", { q: q });
      ui.hits.setAttribute("data-q", q);
      setActive(S.hits.length ? 0 : -1);
    }
    function search(raw) {
      var my = ++S.searchToken, q = X.norm(raw);
      if (!q) {
        S.hits = []; ui.hits.innerHTML = ""; ui.hits.removeAttribute("data-q");
        ui.q.setAttribute("aria-expanded", "false");
        ui.qhint.textContent = t("onto_find_hint");
        setActive(-1);
        return Promise.resolve();
      }
      var info = S.meta.files.search, grams = X.trigrams(q);
      var usable = grams.filter(function (g) { return (info.stop || []).indexOf(g) < 0; });
      if (!usable.length) {
        S.hits = []; ui.hits.innerHTML = ""; ui.hits.setAttribute("data-q", q);
        ui.qhint.textContent = t("onto_find_more");
        setActive(-1);
        return Promise.resolve();
      }
      return Promise.all(usable.map(function (g) {
        return shard("search", g).then(function (sh) { return host.decodePostings(sh && sh[g]); }, function () { return []; });
      })).then(function (lists) {
        if (my !== S.searchToken) return null;
        var cands = X.pickCandidates(lists, usable.length, 80);
        return Promise.all(cands.map(function (c) {
          var key = X.pad(c.index, 8);
          return shard("dir", key).then(function (sh) { return sh && sh[key] ? { row: sh[key], ratio: c.ratio } : null; }, function () { return null; });
        }));
      }).then(function (rows) {
        if (my !== S.searchToken || !rows) return;
        showHits(q, X.rankRows(q, rows.filter(Boolean)));
      });
    }
    var searchTimer = 0;
    function openSwitch() {
      if (!S.meta || ui["switch"].open) return;
      ui.q.value = "";
      search("");
      if (typeof ui["switch"].showModal === "function") ui["switch"].showModal();
      else ui["switch"].setAttribute("open", "");
      ui.q.focus();
    }
    function closeSwitch() {
      if (typeof ui["switch"].close === "function") { if (ui["switch"].open) ui["switch"].close(); }
      else ui["switch"].removeAttribute("open");
    }
    function pickHit(k) {
      var h = S.hits[k];
      if (!h) return;
      closeSwitch();
      host.set({ en: h.row[0], ocl: "" }, true);
      ui.entity.focus({ preventScroll: true });
    }
    ui.find.addEventListener("click", openSwitch);
    ui.q.addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { search(ui.q.value); }, 90);
    });
    ui.q.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (S.hits.length) setActive((S.active + (e.key === "ArrowDown" ? 1 : S.hits.length - 1)) % S.hits.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (S.active >= 0) pickHit(S.active);
      } else if (e.key === "Escape") {
        // Ein Suchfeld mit Text würde Escape sonst nur zum Leeren verbrauchen.
        e.preventDefault();
        closeSwitch();
      }
    });
    ui.hits.addEventListener("click", function (e) {
      var li = e.target.closest("[data-hit]");
      if (li) pickHit(+li.getAttribute("data-hit"));
    });
    ui["switch"].addEventListener("click", function (e) { if (e.target === ui["switch"]) closeSwitch(); });

    // ---------------------------------------------------------------- Ansichten
    function notice(parts) {
      ui.notice.hidden = !parts.length;
      ui.notice.textContent = parts.join(" · ");
    }
    function showGap() {
      notice([S.gap]);
      ui.entity.innerHTML = '<div class="ve-placeholder">' + esc(S.gap) + "</div>";
      ui.links.textContent = ""; ui.nodes.textContent = ""; ui.legend.innerHTML = ""; ui.gnote.textContent = "";
      ui.rel.innerHTML = "";
      ui.find.disabled = true;
    }
    function showOverview(p) {
      var ov = S.overview, counts = S.meta.counts;
      S.rec = null;
      ui.depth.hidden = true;
      if (!ov || !Array.isArray(ov.classes)) {
        notice([t("onto_gap", { field: "versions/explorer/ontology/overview" })]);
        ui.entity.innerHTML = '<div class="ve-placeholder">' + esc(t("onto_pick")) + "</div>";
        return;
      }
      var max = ov.classes.reduce(function (m, c) { return Math.max(m, c.count); }, 1);
      var model = {
        nodes: ov.classes.map(function (c) {
          return { id: c["class"], kind: "class", label: classText(c["class"]) + " (" + c.count + ")", cls: c["class"], depth: 1,
                   size: 10 + 16 * Math.sqrt(c.count / max), aria: t("onto_class") + " " + classText(c["class"]) + ", " + t("onto_ov_entities", { n: c.count }) };
        }),
        links: []
      };
      var pairs = {};
      ov.edges.forEach(function (e) {
        if (e[1] === e[2]) return;
        var a = e[1] < e[2] ? e[1] : e[2], b = e[1] < e[2] ? e[2] : e[1], key = a + "\n" + b;
        var l = pairs[key] || (pairs[key] = { a: a, b: b, labels: [] });
        l.labels.push({ text: e[3] + " ×" + e[4], view: e[0] === "v", from: e[1], to: e[2], partial: false,
                        fromLabel: classText(e[1]), toLabel: classText(e[2]) });
      });
      model.links = Object.keys(pairs).sort().map(function (k) { return pairs[k]; });
      drawGraph(model);
      renderLegend(ov.classes.map(function (c) { return [c["class"], c.count]; }));
      ui.gnote.textContent = t("onto_ov_note", { classes: ov.classes.length, total: ov.class_total }) +
        (ov.entities_not_shown ? " " + t("onto_ov_rest", { n: ov.entities_not_shown }) : "");
      var html = '<div class="ox-head"><h2>' + esc(t("onto_overview")) + '</h2><dl class="ox-meta">' +
        [["onto_ov_c_entity", counts.entity], ["onto_ov_c_edge", counts.edge], ["onto_ov_c_view", counts.view_edge],
         ["onto_ov_c_fact", counts.fact], ["onto_ov_c_prov", counts.provenance]].map(function (x) {
          return "<div><dt>" + esc(t(x[0])) + "</dt><dd>" + (x[1] == null ? esc(t("onto_unset")) : x[1]) + "</dd></div>";
        }).join("") + "</dl><p class=\"ve-muted\">" + esc(t("onto_snapshot")) + " <code>" + esc(String(S.meta.snapshot_id || t("onto_unset")).slice(0, 16)) + "</code></p>" +
        '<p class="ve-muted">' + esc(t("onto_pick")) + "</p></div>";
      ov.classes.forEach(function (c) {
        var open = p.ocl === c["class"];
        html += '<details class="ox-class" data-class="' + esc(c["class"]) + '"' + (open ? " open" : "") + "><summary>" + glyph(c["class"]) + " " +
          esc(classText(c["class"])) + ' <span class="ox-n">' + c.count + "</span></summary>" +
          "<h4>" + esc(t("onto_ov_ns")) + ' <span class="ox-n">' + c.namespace_total + '</span></h4><p class="ox-chips">' +
          c.namespaces.map(function (ns) { return '<span class="ox-chip">' + esc(ns[0] || t("onto_unset")) + ' <span class="ox-n">' + ns[1] + "</span></span>"; }).join(" ") + "</p>" +
          capNote(c.namespaces.length, c.namespace_total) +
          "<h4>" + esc(t("onto_ov_top")) + '</h4><ul class="ox-plain">' +
          c.top.map(function (e) { return "<li>" + enLink(e[0], [e[1], c["class"], ""]) + ' <span class="ox-n">' + esc(t("onto_ov_degree", { n: e[2] })) + "</span></li>"; }).join("") +
          "</ul></details>";
      });
      ui.entity.innerHTML = html;
      var opened = ui.entity.querySelector("details[open]");
      if (opened) opened.scrollIntoView({ block: "nearest" });
    }
    function showEntity(p, R, my) {
      ui.depth.hidden = false;
      return loadEntity(p.en).then(function (rec) {
        if (my !== S.token) return;
        if (!rec) {
          S.rec = null;
          notice([t("onto_gap", { field: t("onto_gap_entity", { en: p.en }) })]);
          ui.entity.innerHTML = '<div class="ve-placeholder">' + esc(t("onto_gap", { field: t("onto_gap_entity", { en: p.en }) })) + "</div>";
          ui.links.textContent = ""; ui.nodes.textContent = ""; ui.legend.innerHTML = ""; ui.gnote.textContent = "";
          S.g = null;
          return;
        }
        S.rec = rec;
        renderEntity(rec, R);
        ui.entity.setAttribute("data-en", rec.en);
        return buildGraph(rec, depthOf(p), R, my).then(function (model) {
          if (my !== S.token) return;
          drawGraph(model);
          var seen = {}, classes = [];
          model.nodes.forEach(function (n) { if (!seen[n.cls]) { seen[n.cls] = 1; classes.push([n.cls, null]); } });
          renderLegend(classes);
          var notes = [t("onto_g_count", { nodes: model.nodes.length, links: model.links.length, depth: depthOf(p) })];
          if (model.truncated) notes.push(t("onto_g_trunc", { n: NODE_CAP }));
          if (model.partialPages) notes.push(t("onto_g_pages"));
          ui.gnote.textContent = notes.join(" · ");
          ui.stage.setAttribute("data-nodes", model.nodes.length);
          ui.stage.setAttribute("data-links", model.links.length);
        });
      });
    }
    function render() {
      var p = host.get(), my = ++S.token;
      hideCard(false);
      return ensureMeta().then(function () {
        if (my !== S.token) return;
        if (S.gap) { showGap(); return; }
        ui.find.disabled = false;
        var R = renderBar(p), parts = [];
        if (R.unknown.length) parts.push(t("onto_rel_unknown", { names: R.unknown.join(", ") }));
        notice(parts);
        ui.stage.removeAttribute("data-nodes"); ui.stage.removeAttribute("data-links");
        panel.setAttribute("data-ox-rel", R.effective);
        if (p.en) return showEntity(p, R, my);
        ui.entity.removeAttribute("data-en");
        showOverview(p);
      }).then(function () { if (my === S.token) panel.setAttribute("data-ox-ready", String(my)); });
    }
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        openSwitch();
        return true;
      }
      return false;
    }
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(function () {
        if (!S.g || panel.hidden) return;
        var size = stageSize();
        ui.svg.setAttribute("viewBox", "0 0 " + size.w + " " + size.h);
        ui.svg.setAttribute("width", size.w); ui.svg.setAttribute("height", size.h);
        if (!S.userView) fit();
        else if (S.settled) syncLabels();
      }).observe(ui.stage);
    }
    return { render: render, key: onKey };
  }

  // ====================================================================== Änderungssätze
  function mountChangesets(panel, host) {
    var t = host.t, esc = host.esc;
    var S = { data: null, gap: "", doclist: null, doclistGap: "", load: null };
    var SIGN = { added: "+", removed: "−", changed: "~", moved: "↔" };
    panel.innerHTML = '<div class="ocs" data-cs="overview"><div class="ocs-bar" data-cs="bar"></div>' +
      '<div class="ox-note" data-cs="notice" role="status" hidden></div>' +
      '<p class="ocs-count" data-cs="count" role="status"></p><div class="ocs-list" data-cs="list"></div></div>';
    var ui = {};
    panel.querySelectorAll("[data-cs]").forEach(function (el) { ui[el.getAttribute("data-cs")] = el; });
    var pairs = host.changesetPairs(panel, ui);

    function ensure() {
      if (S.load) return S.load;
      S.load = host.fetchJson(host.root + "versions/explorer/changesets.json").then(function (raw) {
        if (!raw || raw.schema !== "explorer-changesets@1" || !Array.isArray(raw.documents)) {
          S.gap = t("onto_gap", { field: "versions/explorer/changesets.json (Schema explorer-changesets@1)" });
        } else if (raw.status === "gap") { S.gap = raw.gap || t("onto_gap", { field: "doc_changesets" }); S.data = raw; }
        else S.data = raw;
        if (S.data && S.data.status !== "gap") host.count(S.data.count);
      }, function () {
        S.load = null;
        S.gap = t("onto_gap", { field: "versions/explorer/changesets.json" });
      });
      // Titel aus der Dokumentliste kommen nach; die Liste steht schon vorher.
      host.doclist().then(function (dl) {
        if (dl && Array.isArray(dl.documents) && dl.status !== "gap") S.doclist = dl;
        else S.doclistGap = t("cs_title_gap");
        if (S.data && !panel.hidden) draw();
      }, function () { S.doclistGap = t("cs_title_gap"); if (S.data && !panel.hidden) draw(); });
      return S.load;
    }
    function filters() {
      var p = host.get();
      return { doc: p.cdoc || "", plat: p.cplat ? p.cplat.split(",").filter(Boolean) : [], from: p.cfrom || "", to: p.cto || "",
               chg: p.cchg === "1", sort: p.csort || "doc", q: p.cq || "" };
    }
    function bar(f, res) {
      var rels = S.data.releases || [];
      function relOptions(chosen, emptyKey) {
        return '<option value="">' + esc(t(emptyKey)) + "</option>" + rels.map(function (r) {
          return '<option value="' + esc(r) + '"' + (chosen === r ? " selected" : "") + ">" + esc(r) + "</option>";
        }).join("");
      }
      ui.bar.innerHTML =
        '<label class="ocs-f"><span>' + esc(t("cs_search")) + '</span><input type="search" class="ocs-input" data-f="cq" value="' + esc(f.q) + '" autocomplete="off" spellcheck="false" placeholder="' + esc(t("cs_search_ph")) + '"></label>' +
        '<label class="ocs-f"><span>' + esc(t("cs_doc")) + '</span><select class="ox-select" data-f="cdoc"><option value="">' + esc(t("cs_all_docs")) + "</option>" +
        res.docs.map(function (d) { return '<option value="' + esc(d) + '"' + (f.doc === d ? " selected" : "") + ">" + esc(d) + "</option>"; }).join("") + "</select></label>" +
        '<div class="ocs-f" role="group" aria-label="' + esc(t("f_plat")) + '"><span>' + esc(t("f_plat")) + "</span><span class=\"ocs-chips\">" +
        res.platforms.map(function (p) {
          var on = f.plat.indexOf(p) >= 0;
          return '<button type="button" class="ve-fchip' + (on ? " is-on" : "") + '" data-plat="' + esc(p) + '" aria-pressed="' + (on ? "true" : "false") + '">' + esc(p) + "</button>";
        }).join("") + "</span></div>" +
        '<label class="ocs-f"><span>' + esc(t("cs_from")) + '</span><select class="ox-select" data-f="cfrom">' + relOptions(f.from, "cs_rel_any") + "</select></label>" +
        '<label class="ocs-f"><span>' + esc(t("cs_to")) + '</span><select class="ox-select" data-f="cto">' + relOptions(f.to, "cs_rel_any") + "</select></label>" +
        '<label class="ocs-f ocs-check"><input type="checkbox" data-f="cchg"' + (f.chg ? " checked" : "") + "> <span>" + esc(t("cs_only_changes")) + "</span></label>" +
        '<label class="ocs-f"><span>' + esc(t("cs_sort")) + '</span><select class="ox-select" data-f="csort">' +
        X.CS_SORTS.map(function (s) { return '<option value="' + s + '"' + (res.sort === s ? " selected" : "") + ">" + esc(t("cs_sort_" + s)) + "</option>"; }).join("") + "</select></label>" +
        '<button type="button" class="ve-btn" data-f="reset">' + esc(t("reset")) + "</button>";
    }
    function pairRow(row, max) {
      var p = row.pair, c = p.counts;
      var html = '<tr class="ocs-row" data-doc="' + esc(row.doc_id) + '" data-from="' + esc(p.from) + '" data-to="' + esc(p.to) + '">' +
        '<th scope="row">' + host.changesetPairLink(row) + "</th>";
      if (!c) return html + '<td colspan="6" class="ve-muted">' + esc(t("cs_counts_gap")) + "</td></tr>";
      X.CS_COUNTS.forEach(function (k) {
        html += '<td class="ocs-num ocs-' + k + '"><span aria-hidden="true">' + SIGN[k] + "</span>" + c[k] + "</td>";
      });
      html += '<td class="ocs-num ocs-total">' + row.total + "</td><td class=\"ocs-barcell\">";
      if (row.total) {
        html += '<span class="ocs-barwrap" role="img" aria-label="' + esc(X.CS_COUNTS.map(function (k) { return t("cs_" + k) + " " + c[k]; }).join(", ")) +
          '" style="width:' + Math.max(4, Math.round(100 * row.total / max)) + '%">' +
          X.CS_COUNTS.map(function (k) { return c[k] ? '<span class="ocs-seg ocs-seg-' + k + '" style="flex-grow:' + c[k] + '"></span>' : ""; }).join("") + "</span>";
      } else html += '<span class="ve-muted">' + esc(t("cs_no_change")) + "</span>";
      return html + "</td></tr>";
    }
    function draw() {
      if (S.gap && !S.data) {
        ui.notice.hidden = false; ui.notice.textContent = S.gap;
        ui.bar.innerHTML = ""; ui.count.textContent = ""; ui.list.innerHTML = '<div class="ve-placeholder">' + esc(S.gap) + "</div>";
        return;
      }
      // E9: hält das Register die Änderungsansicht zurück, nennt die Notiz das einmal; die Zeilen bleiben Text
      // (changesetPairLink), Verweise anderer Reiter macht versions-explorer.js (sweepChangesetLinks) zur Laufzeit zu Text.
      var f = filters(), res = X.csGroups(S.data, S.doclist, f), notes = [S.gap, host.changesetPagesAbsent() ? t("cv_unavailable") : ""].filter(Boolean);
      var active = document.activeElement && ui.bar.contains(document.activeElement) ? document.activeElement.getAttribute("data-f") : "";
      var caret = active === "cq" ? document.activeElement.selectionStart : null;
      bar(f, res);
      if (active) {
        var again = ui.bar.querySelector('[data-f="' + active + '"]');
        if (again) { again.focus(); if (caret != null) { try { again.setSelectionRange(caret, caret); } catch (e) { /* ignore */ } } }
      }
      // Fehlende Dokumenttitel sind eine verborgene Lücke (E8): die Gruppen zeigen dann „ohne Titel“.
      ui.notice.setAttribute("data-gap-kind", S.doclistGap ? "cs_titles_missing" : "");
      (S.data.gaps || []).slice(0, 5).forEach(function (g) { if (g && g.text && notes.indexOf(g.text) < 0) notes.push(g.text); });
      if (f.chg && res.hiddenUnknown) notes.push(t("cs_hidden_unknown", { n: res.hiddenUnknown }));
      ui.notice.hidden = !notes.length; ui.notice.textContent = notes.join(" · ");
      ui.count.textContent = t("cs_count", { n: res.shown, total: res.all, groups: res.groups.length });
      var max = 1;
      res.groups.forEach(function (g) { g.rows.forEach(function (r) { if (r.type === "pair" && r.total) max = Math.max(max, r.total); }); });
      var html = "";
      res.groups.forEach(function (g) {
        html += '<section class="ocs-group" data-docs="' + esc(g.docs.join(" ")) + '"><div class="ocs-head"><h3>' +
          (g.titled ? esc(g.title) : '<span class="ve-muted">' + esc(t("cs_title_none")) + "</span>") + "</h3>" +
          '<p class="ocs-sub">' + g.docs.map(function (d) { return "<code>" + esc(d) + "</code>"; }).join(" → ") +
          g.platforms.map(function (p) { return ' <span class="ox-chip">' + esc(p) + "</span>"; }).join("") +
          ' <span class="ox-n">' + esc(t("cs_group_n", { n: g.pairs, total: g.total })) + "</span></p></div>" +
          '<div class="ocs-tablewrap"><table class="ocs-table"><thead><tr><th scope="col">' + esc(t("cs_pair")) + "</th>" +
          X.CS_COUNTS.map(function (k) { return '<th scope="col" class="ocs-num"><span class="ocs-key ocs-seg-' + k + '" aria-hidden="true"></span>' + esc(t("cs_" + k)) + "</th>"; }).join("") +
          '<th scope="col" class="ocs-num">' + esc(t("cs_total")) + '</th><th scope="col">' + esc(t("cs_share")) + "</th></tr></thead><tbody>";
        g.rows.forEach(function (r) {
          if (r.type === "rename") {
            html += '<tr class="ocs-rename"><td colspan="7"><span aria-hidden="true">↳</span> ' +
              esc(t("cs_rename", { from: r.from_doc, to: r.to_doc })) + " · " + esc(t("cs_rename_basis")) +
              (r.bridged ? "" : " · " + esc(t("cs_rename_gap", { from: r.last, to: r.first }))) + "</td></tr>";
          } else html += pairRow(r, max);
        });
        html += "</tbody></table></div></section>";
      });
      ui.list.innerHTML = html || '<div class="ve-placeholder">' + esc(t("cs_none")) + "</div>";
    }
    var typing = 0;
    ui.bar.addEventListener("input", function (e) {
      var el = e.target.closest("[data-f]");
      if (!el || el.getAttribute("data-f") !== "cq") return;
      clearTimeout(typing);
      typing = setTimeout(function () { host.set({ cq: el.value.trim() }, false); }, 150);
    });
    ui.bar.addEventListener("change", function (e) {
      var el = e.target.closest("[data-f]");
      if (!el) return;
      var key = el.getAttribute("data-f"), patch = {};
      if (key === "cq") return;
      patch[key] = key === "cchg" ? (el.checked ? "1" : "") : (key === "csort" && el.value === "doc" ? "" : el.value);
      host.set(patch, true);
    });
    ui.bar.addEventListener("click", function (e) {
      var chip = e.target.closest("[data-plat]");
      if (chip) {
        var f = filters(), p = chip.getAttribute("data-plat"), k = f.plat.indexOf(p);
        if (k >= 0) f.plat.splice(k, 1); else f.plat.push(p);
        host.set({ cplat: f.plat.sort().join(",") }, true);
        var again = ui.bar.querySelector('[data-plat="' + p + '"]');
        if (again) again.focus();
        return;
      }
      if (e.target.closest('[data-f="reset"]')) host.set({ cdoc: "", cplat: "", cfrom: "", cto: "", cchg: "", csort: "", cq: "" }, true);
    });
    function render() {
      return pairs.route(function () { return ensure().then(function () { draw(); panel.setAttribute("data-cs-ready", "1"); }); });
    }
    return { render: render, key: function (e) { return pairs.key(e); } };
  }

  window.OntoExplorer = { onto: mountOnto, cs: mountChangesets };
})();
