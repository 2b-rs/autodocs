/*
 * changeset-view-kern.js — Kern der Änderungsansicht (K-ABLG-17) ohne DOM: Familie versions/changesets lesen, Wortlaut
 * schneiden, Wortunterschiede rechnen. Unter Node als module.exports geprüft (_src/tests/test_changeset_family.py,
 * test_changeset_view_browser.py); im Browser window.ChangesetKern. Ein Block statt einer Fabrikfunktion.
 *
 * Kodierung: _src/tools/changeset_family.py (Zwilling). Paar <doc>/<von>__<nach> und Fassung <doc>/~fassung/<release>
 * tragen nur Lagen in der Lesefolge <stamm>/~lesefolge/<release> von versions/einheiten; unveränderte Paare gleicher
 * Kennung, Anker und Wortoperationen rechnet der Betrachter. Zerlegte Einheiten (<id>#s<a>-<b>) und Tabellenzeilen
 * sind Spannen in Buchstaben/Ziffern des Wortlauts (zusammengeführte Silbentrennung ändert sie nicht).
 * Wortoperationen: Zwilling von difflib.SequenceMatcher(autojunk=False).get_opcodes (changeset_view.word_ops).
 */
{
  const ckKinds = ["changed", "added", "removed", "moved", "unchanged", "unpaired"];
  const ckUnitKinds = ["text", "table", "figure", "trace", "footnote"];
  const ckFigureChanges = ["image", "caption", "none", "unknown"];
  const ckPairSchema = "changeset-paar@1";
  const ckVersionSchema = "changeset-fassung@1";
  // Python \s / str.isspace (wortlaut.js WS_CHAR): Grenzen wie str.split() im Erzeuger.
  const ckWsClass = "\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
  const ckSpace = new RegExp("[" + ckWsClass + "]");
  const ckAlnum = /[\p{L}\p{N}]/u;
  const ckPieceRe = /^(.+)#s(\d+)-(\d+)$/;
  const ckReqRe = /(\[[A-Z][A-Za-z0-9]*_[A-Za-z0-9_]+\])/;

  const ckGap = function (message, kind) {
    const err = new Error(message);
    err.gap = kind || "changeset";
    return err;
  };

  // ------------------------------------------------------------------ Kodierung
  const ckFnv = function (ids) {
    const bytes = new TextEncoder().encode(ids.join("\n"));
    let h = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193) >>> 0;
    return ("0000000" + h.toString(16)).slice(-8);
  };

  const ckChunks = function (flat, width) {
    const list = Array.isArray(flat) ? flat : [];
    if (list.length % width) throw ckGap("Daten fehlen: Länge einer Zahlenliste", "changeset_encoding");
    const out = [];
    for (let i = 0; i < list.length; i += width) out.push(list.slice(i, i + width));
    return out;
  };

  // Zeilen mit Lage als Abstand zum Vorgänger (erstes Feld) → absolute Lage.
  const ckRows = function (flat, width) {
    let prev = -1;
    return ckChunks(flat, width).map(function (row) {
      prev = prev + 1 + row[0];
      return [prev].concat(row.slice(1));
    });
  };

  const ckAt = function (list, index, label) {
    if (index < 0 || index >= list.length) throw ckGap("Daten fehlen: Lage " + index + " in " + label, "changeset_position");
    return list[index];
  };

  const ckBaseOf = function (uid) {
    const m = ckPieceRe.exec(String(uid || ""));
    return m ? m[1] : uid;
  };

  const ckToken = function (token, lfIds, prev) {
    const isPiece = Array.isArray(token);
    const pos = prev + 1 + Number(isPiece ? token[0] : token);
    const base = ckAt(lfIds, pos, "Lesefolge");
    if (!isPiece) return { pos: pos, uid: base, piece: null };
    return { pos: pos, uid: base + "#s" + token[1] + "-" + token[2], piece: [Number(token[3]), Number(token[4]), Number(token[5] || 0)] };
  };

  const ckExpand = function (entry, lfIds) {
    const ids = [];
    const pieces = {};
    let prev = -1;
    (entry.u || []).forEach(function (token) {
      const one = ckToken(token, lfIds, prev);
      prev = one.pos;
      if (one.piece) pieces[one.uid] = one.piece;
      ids.push(one.uid);
    });
    return { ids: ids, pieces: pieces };
  };

  // Folgestück derselben Einheit (sein lead begrenzt das Ende des Stücks davor).
  const ckSameUnit = function (pieces, uid, next) {
    if (!pieces[uid] || !pieces[next]) return false;
    return ckBaseOf(next) === ckBaseOf(uid);
  };

  const ckNextPieces = function (ids, pieces) {
    const out = {};
    ids.forEach(function (uid, i) { if (ckSameUnit(pieces, uid, ids[i + 1])) out[uid] = ids[i + 1]; });
    return out;
  };

  const ckByPos = function (ids, list, fn) {
    const out = {};
    list.forEach(function (row) { out[ckAt(ids, row[0], "Fassung")] = fn(row); });
    return out;
  };

  // "<Einheit>\u0000<Block>" → Wert (Block -1: freie Tabelle).
  const ckByBlock = function (ids, list, fn) {
    const out = {};
    (list || []).forEach(function (row) { out[ckAt(ids, row[0], "Fassung") + "\u0000" + row[1]] = fn(row); });
    return out;
  };

  // tc: [Lage, Block, Zeile, Buchstaben/Ziffern je Zelle …] → "<Einheit>\u0000<Block>" → {Zeile: [...]}.
  const ckCellCounts = function (ids, list) {
    const out = {};
    (list || []).forEach(function (row) {
      const key = ckAt(ids, row[0], "Fassung") + "\u0000" + row[1];
      (out[key] = out[key] || {})[row[2]] = row.slice(3).map(Number);
    });
    return out;
  };

  // hd: [Lage, Ebene, Nummer, Text] bzw. [Lage] → Einheit → [{level, np, text}]: Kapitelköpfe der alten Ansicht, wo
  // die Herleitung aus der Lesefolge abweicht (übergeordnete Kapitel ohne eigene Einheit); [] heißt kein Kopf.
  const ckHeadings = function (ids, list) {
    const out = {};
    (list || []).forEach(function (row) {
      const heads = out[ckAt(ids, row[0], "Fassung")] = out[ckAt(ids, row[0], "Fassung")] || [];
      if (row.length === 4) heads.push({ level: Number(row[1]), np: String(row[2] || ""), text: String(row[3] || "") });
    });
    return out;
  };

  const ckKindsOf = function (entry, ids, rowOf) {
    const kinds = {};
    ids.forEach(function (uid) { kinds[uid] = (rowOf[ckBaseOf(uid)] || {}).kind || "text"; });
    ckRows(entry.ko, 2).forEach(function (row) { kinds[ckAt(ids, row[0], "Fassung")] = ckUnitKinds[row[1]] || "text"; });
    return kinds;
  };

  const ckRowIndex = function (lfRows) {
    const rowOf = {};
    lfRows.forEach(function (row) { rowOf[row.id] = row; });
    return rowOf;
  };

  const ckCheckVersion = function (entry, lfIds) {
    if (!entry || entry.s !== ckVersionSchema) throw ckGap("Daten fehlen: Schema " + ckVersionSchema, "changeset_version");
    if (entry.n !== lfIds.length || entry.h !== ckFnv(lfIds)) {
      throw ckGap("Daten fehlen: Lesefolge " + entry.d + " " + entry.r + " passt nicht zur Fassung", "changeset_lesefolge");
    }
  };

  const ckLayout = function (entry, ids) {
    return {
      tables: ckByPos(ids, ckRows(entry.tb, 2), function (r) { return r[1]; }),
      traces: ckByPos(ids, ckRows(entry.tr, 4), function (r) { return { table: ckAt(ids, r[1], "Fassung"), block: r[2], row: r[3] }; }),
      parts: ckByPos(ids, entry.pt || [], function (r) { return ckChunks(r[1], 5); }),
      figures: ckByPos(ids, entry.fg || [], function (r) { return { fi: r[1], fs: r[2] }; }),
      titles: ckByBlock(ids, entry.tt, function (r) { return String(r[2] || ""); }),
      shapes: ckByBlock(ids, entry.ts, function (r) { return r.slice(2).map(Number); }),
      leads: ckByBlock(ids, entry.tl, function (r) { return r.slice(2).map(Number); }),
      cells: ckCellCounts(ids, entry.tc),
      headings: ckHeadings(ids, entry.hd)
    };
  };

  // Fassung aus der Lesefolge: lfRows sind die Zeilen von <stamm>/~lesefolge/<release> ({id, kind, p, …}).
  const ckDecodeVersion = function (entry, lfRows) {
    const lfIds = lfRows.map(function (row) { return row.id; });
    ckCheckVersion(entry, lfIds);
    const rowOf = ckRowIndex(lfRows);
    const units = ckExpand(entry, lfIds);
    return Object.assign({
      doc: entry.d, release: entry.r, ids: units.ids, pieces: units.pieces, nextPiece: ckNextPieces(units.ids, units.pieces),
      kinds: ckKindsOf(entry, units.ids, rowOf), rowOf: rowOf, style: entry.y || "", measured: !!entry.ym,
      pdf: entry.pdf || "", pdfSha: entry.ps || ""
    }, ckLayout(entry, units.ids));
  };

  // ------------------------------------------------------------------ Paar
  const ckDecodeLinks = function (entry, idsFrom, idsTo) {
    const links = [];
    let a = -1, b = -1;
    ckChunks(entry.l, 3).forEach(function (row) {
      a = a + 1 + row[0];
      b = b + 1 + row[1];
      links.push([ckAt(idsFrom, a, "from"), ckAt(idsTo, b, "to"), ckKinds[row[2]]]);
    });
    return links;
  };

  const ckDecodeKinds = function (flat, ids, label) {
    const out = {};
    ckRows(flat, 2).forEach(function (row) { out[ckAt(ids, row[0], label)] = ckKinds[row[1]]; });
    return out;
  };

  const ckBusy = function (links, kinds) {
    const busy = {};
    links.forEach(function (row) { busy[row[0]] = 1; busy[row[1]] = 1; });
    Object.keys(kinds.from).concat(Object.keys(kinds.to)).forEach(function (uid) { busy[uid] = 1; });
    return busy;
  };

  const ckIdentity = function (idsFrom, idsTo, busy) {
    const inTo = {};
    idsTo.forEach(function (uid) { inTo[uid] = 1; });
    return idsFrom.filter(function (uid) { return inTo[uid] && !busy[uid]; }).map(function (uid) { return [uid, uid, "unchanged"]; });
  };

  const ckPeers = function (links, kinds) {
    const peers = { from: {}, to: {} };
    links.forEach(function (row) {
      peers.from[row[0]] = row[1];
      peers.to[row[1]] = row[0];
      if (row[2] !== "unchanged") { kinds.from[row[0]] = row[2]; kinds.to[row[1]] = row[2]; }
    });
    return peers;
  };

  const ckFillUnpaired = function (kinds, peers, ids) {
    ids.forEach(function (uid) { if (!peers[uid] && !kinds[uid]) kinds[uid] = "unpaired"; });
  };

  const ckDecodeCross = function (entry, side, ids) {
    const versions = entry.v || [];
    const out = {};
    ckRows(side === "from" ? entry.xa : entry.xb, 3).forEach(function (row) {
      const v = versions[row[1]] || [];
      out[ckAt(ids, row[0], side)] = { doc: v[0], release: v[1], pos: row[2] };
    });
    return out;
  };

  const ckDecodeFigure = function (flat, idsFrom, peersFrom) {
    const out = {};
    ckRows(flat, 2).forEach(function (row) {
      const uid = ckAt(idsFrom, row[0], "from");
      out[uid + "\t" + peersFrom[uid]] = ckFigureChanges[row[1]];
    });
    return out;
  };

  const ckDecodeStatements = function (su, idsFrom, idsTo) {
    const out = {};
    Object.keys(su || {}).forEach(function (st) {
      out[st] = ckChunks(su[st], 2).map(function (row) {
        return row[0] === 0 ? ["from", ckAt(idsFrom, row[1], "from")] : ["to", ckAt(idsTo, row[1], "to")];
      });
    });
    return out;
  };

  // Anker: Gegenstück der nächsten vorangehenden gepaarten Einheit, sonst "" (Dokumentanfang).
  const ckAnchors = function (order, peers) {
    const out = {};
    let last = "";
    order.forEach(function (uid) {
      if (peers[uid]) last = peers[uid];
      else out[uid] = last;
    });
    return out;
  };

  const ckLinksAndKinds = function (entry, idsFrom, idsTo) {
    let links = ckDecodeLinks(entry, idsFrom, idsTo);
    const kinds = { from: ckDecodeKinds(entry.ka, idsFrom, "from"), to: ckDecodeKinds(entry.kb, idsTo, "to") };
    if (!entry.a) links = links.concat(ckIdentity(idsFrom, idsTo, ckBusy(links, kinds)));
    const peers = ckPeers(links, kinds);
    ckFillUnpaired(kinds.from, peers.from, idsFrom);
    ckFillUnpaired(kinds.to, peers.to, idsTo);
    return { links: links, kinds: kinds, peers: peers };
  };

  // Paar: links [[von, nach, art]], kinds je Seite (ohne unchanged), peers, cross (Lage in der Fremdfassung), …
  const ckDecodePair = function (entry, idsFrom, idsTo) {
    if (!entry || entry.s !== ckPairSchema) throw ckGap("Daten fehlen: Schema " + ckPairSchema, "changeset_pair");
    const m = ckLinksAndKinds(entry, idsFrom, idsTo);
    return {
      from: { doc: entry.f[0], release: entry.f[1] }, to: { doc: entry.t[0], release: entry.t[1] },
      links: m.links, kinds: m.kinds, peers: m.peers,
      cross: { from: ckDecodeCross(entry, "from", idsFrom), to: ckDecodeCross(entry, "to", idsTo) },
      anchors: { from: ckAnchors(idsFrom, m.peers.from), to: ckAnchors(idsTo, m.peers.to) },
      figureChange: ckDecodeFigure(entry.fc, idsFrom, m.peers.from),
      statementUnits: ckDecodeStatements(entry.su, idsFrom, idsTo),
      counts: entry.n || {}, gaps: entry.g || [], changeset: entry.cs || ""
    };
  };

  // ------------------------------------------------------------------ Wortlaut
  const ckAlnumTotal = function (raw) {
    let n = 0;
    for (const ch of String(raw || "")) if (ckAlnum.test(ch)) n++;
    return n;
  };

  // Stelle (UTF-16) je gesuchter Buchstaben/Ziffern-Nummer.
  const ckAlnumPositions = function (raw, wanted) {
    const want = {};
    wanted.forEach(function (c) { want[c] = -1; });
    let n = 0, i = 0;
    for (const ch of raw) {
      if (ckAlnum.test(ch)) {
        if (n in want) want[n] = i;
        n++;
      }
      i += ch.length;
    }
    return { total: n, want: want };
  };

  const ckWordBefore = function (raw, pos) {
    return pos > 0 && !ckSpace.test(raw.charAt(pos - 1));
  };

  const ckBackOverWord = function (raw, pos) {
    while (ckWordBefore(raw, pos)) pos--;
    return pos;
  };

  // lead sichtbare Zeichen zurück; Leerraum dazwischen zählt nicht (changeset_family.lead_count).
  const ckBackOverLead = function (raw, pos, lead) {
    for (let left = lead; left > 0 && pos > 0; pos--) {
      if (!ckSpace.test(raw.charAt(pos - 1))) left--;
    }
    return pos;
  };

  // Schnittstellen: at(c) zieht auf den Wortanfang vor Buchstabe/Ziffer Nummer c, at(c, n) nimmt genau n sichtbare
  // Zeichen davor dazu (Stückanfang wie »(« oder »⌋ («). Eine Grenze am Ende (c = Gesamtzahl) ist die Textlänge.
  const ckCuts = function (raw, wanted) {
    const found = ckAlnumPositions(raw, wanted);
    const at = function (c, lead) {
      if (c >= found.total) return lead ? ckBackOverLead(raw, raw.length, lead) : raw.length;
      return lead == null ? ckBackOverWord(raw, found.want[c]) : ckBackOverLead(raw, found.want[c], lead);
    };
    return { total: found.total, at: at };
  };

  // Stück einer zerlegten Einheit: Buchstaben/Ziffern c0 … c1-1 mit lead Zeichen davor; es endet, wo das nächste Stück
  // mit seinem lead (nextLead) beginnt.
  const ckPieceSlice = function (text, span, nextLead) {
    const raw = String(text || "");
    const cuts = ckCuts(raw, [span[0], span[1]]);
    if (span[1] > cuts.total || span[0] > span[1]) throw ckGap("Daten fehlen: Spanne " + span[0] + "-" + span[1], "changeset_piece");
    const start = span[0] ? cuts.at(span[0], span[2] || 0) : 0;
    return raw.slice(start, cuts.at(span[1], nextLead || 0)).trim();
  };

  const ckReleaseRow = function (entry, release) {
    const list = entry && Array.isArray(entry.rv) ? entry.rv : [];
    return list.filter(function (row) { return row && row.r === release; })[0] || null;
  };

  // Wortlaut im Release (rv/rt), sonst wie Wortlaut.unitText (Beschriftung, Textträger).
  const ckReleaseText = function (entry, release, unitText) {
    const row = ckReleaseRow(entry, release);
    const texts = entry && Array.isArray(entry.rt) ? entry.rt : [];
    if (row && typeof texts[row.t] === "string") return texts[row.t];
    return unitText ? unitText(entry) : "";
  };

  // Zellen einer Zeile: Trenner ist ein »|« zwischen Leerraum (»a | | b« hat eine leere Mitte, » | x« eine leere
  // erste Zelle; wie changeset_family_build.cell_counts). Ein »|« im Wort (»a|b«) bleibt Text.
  const ckCellSep = /(?:^|\s)\|(?=\s|$)/;

  const ckTrim = function (text) { return text.trim(); };

  // Mit counts (Buchstaben/Ziffern je Zelle, tc; Zeilen mit leerer Zelle oder »|« im Zelltext): eine Zelle mit 0 nimmt
  // einen Teil ohne Buchstaben/Ziffern (leer oder »–«), sonst bleibt sie leer (der Träger lässt leere Zellen am
  // Zeilenende weg); eine Zelle mit Zahl überspringt leere Teile und nimmt Teile, bis die Zahl erreicht ist (»|« im
  // Zelltext). Übrige nichtleere Teile gehören zur letzten Zelle, übrige leere sind Trenner an der Zeilengrenze.
  const ckAlignCells = function (parts, counts) {
    const out = [];
    let i = 0;
    counts.forEach(function (want) {
      if (!want) { out.push(i < parts.length && !ckAlnumTotal(parts[i]) ? parts[i++] : ""); return; }
      while (i < parts.length && parts[i] === "") i++;
      const take = [];
      for (let have = 0; i < parts.length && have < want; i++) { have += ckAlnumTotal(parts[i]); take.push(parts[i]); }
      out.push(take.join(" | "));
    });
    const rest = parts.slice(i).filter(Boolean);
    if (rest.length && out.length) out[out.length - 1] = [out[out.length - 1]].concat(rest).filter(Boolean).join(" | ");
    return out;
  };

  // Ohne counts: in einer nach Zeilenlängen geschnittenen Zeile (cut) sind leere Teile Trenner an der Zeilengrenze
  // (die Zeile hat keine leere Zelle, sonst stünde sie in tc); sonst bleiben die Teile, wie sie sind.
  const ckCells = function (line, counts, cut) {
    const parts = line.trim().split(ckCellSep).map(ckTrim);
    if (counts) return ckAlignCells(parts, counts);
    const kept = cut ? parts.filter(Boolean) : parts;
    return kept.length ? kept : parts.slice(0, 1);
  };

  // Anfang von Zeile r: lead sichtbare Zeichen vor ihrem ersten Buchstaben; Zeilen ohne Buchstaben/Ziffern liegen mit
  // ihrem ganzen sichtbaren Text davor (ihr Vorlauf zählt zur nächsten Zeile mit Buchstaben, sonst zum Textende).
  const ckRowStart = function (cuts, spec, r) {
    let k = r, need = 0;
    for (; k < spec.shape.length && spec.shape[k] === 0; k++) need += spec.lead(k);
    if (k < spec.shape.length) need += spec.lead(k);
    return cuts.at(spec.bounds[k] == null ? cuts.total : spec.bounds[k], need);
  };

  const ckShapeRows = function (raw, shape, leads) {
    const bounds = [];
    let c = 0;
    shape.forEach(function (n) { bounds.push(c); c += n; });
    const cuts = ckCuts(raw, bounds.concat([c]));
    const spec = { shape: shape, bounds: bounds, lead: function (r) { return (leads && leads[r]) || 0; } };
    const starts = shape.map(function (_n, r) { return r ? ckRowStart(cuts, spec, r) : 0; });
    return shape.map(function (_n, r) { return raw.slice(starts[r], r + 1 < shape.length ? starts[r + 1] : raw.length).trim(); });
  };

  const ckSum = function (list) { return list.reduce(function (a, b) { return a + b; }, 0); };

  const ckShapeFits = function (raw, shape) {
    if (!shape || !shape.length) return false;
    return ckAlnumTotal(raw) === ckSum(shape);
  };

  // Trägt der Wortlaut Zeilenumbrüche und jede Zeile genau ihre Buchstaben/Ziffern, sind das die Zeilen.
  const ckLinesFit = function (lines, shape) {
    if (!shape || lines.length !== shape.length) return false;
    return lines.every(function (line, r) { return ckAlnumTotal(line) === shape[r]; });
  };

  // Zeilentexte und ob sie nach Zeilenlängen geschnitten sind (cut).
  const ckRowTexts = function (raw, shape, leads) {
    const lines = raw.split("\n");
    if (ckLinesFit(lines, shape)) return { rows: lines.map(ckTrim), cut: false };
    if (ckShapeFits(raw, shape)) return { rows: ckShapeRows(raw, shape, leads), cut: true };
    return { rows: lines.filter(function (line) { return line.trim() !== ""; }).map(ckTrim), cut: false };
  };

  // Tabellenzeilen: am Zeilenumbruch, wenn er zu den Zeilenlängen (shape) passt; sonst mit Zeilenlängen und Vorlauf je
  // Zeile (leads) aus dem Wortlaut geschnitten; passt die Summe nicht, je Zeilenumbruch (nie ein geratener Schnitt).
  // cells: {Zeile: Buchstaben/Ziffern je Zelle} für Zeilen mit leerer Zelle oder »|« im Zelltext.
  const ckTableRows = function (text, shape, leads, cells) {
    const found = ckRowTexts(String(text || ""), shape, leads);
    return found.rows.map(function (line, r) { return ckCells(line, cells && cells[r], found.cut); });
  };

  // ------------------------------------------------------------------ difflib.SequenceMatcher (autojunk=False)
  const ckChainB = function (b) {
    const b2j = new Map();
    b.forEach(function (word, i) {
      if (!b2j.has(word)) b2j.set(word, []);
      b2j.get(word).push(i);
    });
    return b2j;
  };

  const ckStep = function (js, box, j2len, best) {
    const next = new Map();
    for (const j of js) {
      if (j >= box[3]) break;
      if (j < box[2]) continue;
      const k = (j2len.get(j - 1) || 0) + 1;
      next.set(j, k);
      if (k > best.k) { best.k = k; best.j = j; }
    }
    return next;
  };

  const ckScanLongest = function (a, b2j, box) {
    const best = [box[0], box[2], 0];
    let j2len = new Map();
    for (let i = box[0]; i < box[1]; i++) {
      const hit = { k: best[2], j: -1 };
      j2len = ckStep(b2j.get(a[i]) || [], box, j2len, hit);
      if (hit.j >= 0) { best[0] = i - hit.k + 1; best[1] = hit.j - hit.k + 1; best[2] = hit.k; }
    }
    return best;
  };

  const ckSameLeft = function (a, b, m, box) {
    return m[0] > box[0] && m[1] > box[2] && a[m[0] - 1] === b[m[1] - 1];
  };

  const ckSameRight = function (a, b, m, box) {
    return m[0] + m[2] < box[1] && m[1] + m[2] < box[3] && a[m[0] + m[2]] === b[m[1] + m[2]];
  };

  const ckLongest = function (a, b, b2j, box) {
    const m = ckScanLongest(a, b2j, box);
    while (ckSameLeft(a, b, m, box)) { m[0]--; m[1]--; m[2]++; }
    while (ckSameRight(a, b, m, box)) m[2]++;
    return m;
  };

  const ckCollapse = function (found, la, lb) {
    found.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
    const out = [];
    let cur = [0, 0, 0];
    found.forEach(function (m) {
      if (cur[0] + cur[2] === m[0] && cur[1] + cur[2] === m[1]) { cur[2] += m[2]; return; }
      if (cur[2]) out.push(cur);
      cur = m.slice();
    });
    if (cur[2]) out.push(cur);
    out.push([la, lb, 0]);
    return out;
  };

  const ckSplit = function (queue, box, m) {
    if (box[0] < m[0] && box[2] < m[1]) queue.push([box[0], m[0], box[2], m[1]]);
    if (m[0] + m[2] < box[1] && m[1] + m[2] < box[3]) queue.push([m[0] + m[2], box[1], m[1] + m[2], box[3]]);
  };

  const ckMatchingBlocks = function (a, b) {
    const b2j = ckChainB(b);
    const queue = [[0, a.length, 0, b.length]];
    const found = [];
    while (queue.length) {
      const box = queue.pop();
      const m = ckLongest(a, b, b2j, box);
      if (!m[2]) continue;
      found.push(m);
      ckSplit(queue, box, m);
    }
    return ckCollapse(found, a.length, b.length);
  };

  const ckTag = function (i, j, m) {
    if (i < m[0]) return j < m[1] ? "replace" : "delete";
    return j < m[1] ? "insert" : "";
  };

  // Nicht-gleiche Opcodes [tag, a0, a1, b0, b1] wie changeset_view.word_ops.
  const ckWordOps = function (a, b) {
    let i = 0, j = 0;
    const ops = [];
    ckMatchingBlocks(a, b).forEach(function (m) {
      const tag = ckTag(i, j, m);
      if (tag) ops.push([tag, i, m[0], j, m[1]]);
      i = m[0] + m[2];
      j = m[1] + m[2];
    });
    return ops;
  };

  // ------------------------------------------------------------------ Anforderungsfilter cr (Konzept D, D-10)
  // Art → Seite der Zielstellen und Arten der Einheiten; changed umfasst moved mit Gegenstück und Wortoperationen.
  const ckReqSides = { added: "to", removed: "from", changed: "from" };
  const ckReqKinds = { added: { added: 1 }, removed: { removed: 1 }, changed: { changed: 1, moved: 1 } };
  const ckSpaces = new RegExp("[" + ckWsClass + "]+");

  // Wörter wie str.split() im Python-Zwilling (changeset_view.req_targets).
  const ckWords = function (text) {
    return String(text || "").split(ckSpaces).filter(Boolean);
  };

  const ckReqWanted = function (kinds, peers, uid, want) {
    const kind = kinds[uid];
    return !!want[kind] && (kind !== "moved" || !!peers[uid]);
  };

  // Kandidaten der Art kind in Lesereihenfolge ihrer Seite: [{side, uid, peer, kind}] (ohne Wortlaut).
  const ckReqCandidates = function (pair, kind, ids) {
    const side = ckReqSides[kind];
    if (!side) return [];
    const kinds = pair.kinds[side] || {}, peers = pair.peers[side] || {};
    return (ids[side] || []).filter(function (uid) { return ckReqWanted(kinds, peers, uid, ckReqKinds[kind]); })
      .map(function (uid) { return { side: side, uid: uid, peer: peers[uid] || "", kind: kinds[uid] }; });
  };

  // Geänderte Einheit: Kennung im alten oder neuen Wortlaut; verschobene nur mit Wortoperationen.
  const ckReqChanged = function (cand, textOf) {
    const own = String(textOf(cand.side, cand.uid) || ""), peer = String(textOf("to", cand.peer) || "");
    if (cand.kind === "moved" && !ckWordOps(ckWords(own), ckWords(peer)).length) return false;
    return ckReqRe.test(own) || ckReqRe.test(peer);
  };

  // Zielstellen: Kandidaten, deren Wortlaut eine Anforderungskennung trägt. textOf(side, uid) liefert den Wortlaut;
  // gefragt werden nur Kandidaten und ihre Gegenstücke.
  const ckReqTargets = function (pair, kind, ids, textOf) {
    return ckReqCandidates(pair, kind, ids).filter(function (cand) {
      return kind === "changed" ? ckReqChanged(cand, textOf) : ckReqRe.test(String(textOf(cand.side, cand.uid) || ""));
    });
  };

  const ckRoles = {
    from: { own: [1, 2], gone: "delete", mark: "insert", cls: "removed" },
    to: { own: [3, 4], gone: "insert", mark: "delete", cls: "added" }
  };

  const ckMarkRange = function (cls, op, role, name) {
    for (let i = op[role.own[0]]; i < op[role.own[1]]; i++) cls[i] = name;
  };

  // Klassen je Wortindex und Marken (changeset_view.word_classes).
  const ckClassesFor = function (ops, side, size) {
    const role = ckRoles[side];
    const cls = {};
    const bars = [];
    ops.forEach(function (op) {
      if (op[0] === role.gone) ckMarkRange(cls, op, role, role.cls);
      else if (op[0] === "replace") ckMarkRange(cls, op, role, "changed");
      else if (op[0] === role.mark) bars.push(Math.min(op[role.own[0]], size));
    });
    return { cls: cls, bars: bars };
  };

  const ckApi = {
    KINDS: ckKinds, Gap: ckGap, fnv1a32Hex: ckFnv, baseOf: ckBaseOf, decodeVersion: ckDecodeVersion, decodePair: ckDecodePair,
    anchorsFor: ckAnchors, pieceSlice: ckPieceSlice, alnumTotal: ckAlnumTotal, releaseText: ckReleaseText,
    tableRows: ckTableRows, wordOps: ckWordOps, classesFor: ckClassesFor,
    reqSplit: function (text) { return String(text || "").split(ckReqRe); },
    REQ_SIDES: ckReqSides, words: ckWords, reqCandidates: ckReqCandidates, reqTargets: ckReqTargets
  };
  if (typeof module === "object" && module && module.exports) module.exports = ckApi;
  if (typeof globalThis !== "undefined") globalThis.ChangesetKern = ckApi;
}
