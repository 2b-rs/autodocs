/*
 * changeset-view-saetze.js — Satzgenaue Gegenstücke der Änderungsansicht (K-ABLG-17); window.ChangesetSaetze.
 *
 * Die Ansicht rechnet keine eigene Zuordnung: Satzpaare kommen aus den Aussagenreihen der Kette (s2.statement_series →
 * s2.changesets → s7.changeset_pages, Feld sp des Paareintrags in versions/changesets). Kern ohne DOM, Zwilling von
 * changeset_family_sentences.decode_sentence_pairs und _unit_candidates; unter Node als module.exports geprüft
 * (_src/tests/test_changeset_view_saetze.py).
 *
 * sp = {p, i, f, t}: p fünf flache Spalten (Art/Form mit Lauflänge, Trägerlage von/nach als Deltas, erstes Satzordinal
 * von/nach; -1 die fehlende Seite), i ableitbare Kandidaten (ganze entfernte/eingefügte Träger, wortgleiche Paare
 * gleicher Satzzahl), f/t die Satzenden der Pipeline in Buchstaben/Ziffern je Träger mit Paaren oder als Kandidat, wo
 * die Anzeigezerlegung der Lesesicht abweicht (Anzahl 0: Spanne unbestimmt). Die Enden ortet die Kette
 * (changeset_sentence_spans): jede Aussage eindeutig im Anzeigetext, Rückverfolgung, Anforderungskopf und Überschrift
 * gehören zum Nachbarsatz; so gilt auch »alle Sätze gleich« bei abweichender Lesesicht als ableitbarer Kandidat. Trägerlage ist die Lage in der Fassung (version.ids), das
 * Satzordinal zählt die Aussagen des Trägers in order_key-Reihenfolge, in der Ansicht data-c="<Einheit>~<Ordinal+1>".
 *
 * Satzgrenzen der Anzeige (static/changeset-view-paar.js): Enden aus f/t, sonst für Träger mit Satzpaaren die Zerlegung
 * der Lesesicht (gleich der Pipeline, sonst stünden Enden in f/t), sonst die Regel der Pipeline
 * (LesesichtKern.sentenceRanges). rangesFromEnds schneidet den Wortlaut an den Enden in Buchstaben/Ziffern.
 *
 * Zeilenpaare zp = {p, w} (Zwilling von changeset_family_rows.decode_row_pairs/decode_same_carriers): p dieselben
 * Spalten wie sp.p aus den Aussagenreihen der Tabellenzeilen (s3.statement_series_rows; entfernt/eingefügt nur, wo die
 * Reihen es sagen; Zeilen ohne Verknüpfung auf beiden Seiten paart s7.changeset_pages in inhaltsgleichen Trägern Zeile
 * für Zeile, sonst über die eindeutige Schlüsselzelle; Zeilen ohne Angabe fallen auf die Einheit zurück, zpg nennt
 * row_unsaid), statt des Satzordinals die Zeile
 * im Träger (alle Zeilen seiner Tabelle in Lesereihenfolge, Kopfzeilen eingeschlossen); w Trägerpaare, deren Zeilen alle
 * wortgleich Zeile für Zeile verknüpft sind (Lagen als Abstände); of/ot je Seite Träger mit vollständigen Zeilen, deren
 * Zeilen ohne Paar entfernt bzw. eingefügt sind. buildRows liefert die Form von build, rowPeers die Gegenstücke einer
 * Zeile.
 */
{
  const csKinds = ["wortgleich", "umformuliert", "gewandert", "eingefuegt", "geloescht"];
  const csShapes = ["1:1", "1:n", "n:1"];
  const csPairCodes = csKinds.length * csShapes.length;
  const csMaxRun = 64;
  const csKeys = { p: 1, i: 1, f: 1, t: 1 };
  const csAlnum = /[\p{L}\p{N}]/u;
  const csWs = new RegExp("[\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]");

  const csGap = function (message) {
    const err = new Error(message);
    err.gap = "changeset_sp";
    return err;
  };

  const csInts = function (sp, key) {
    const values = sp[key] === undefined ? [] : sp[key];
    if (!Array.isArray(values) || !values.every(Number.isInteger)) throw csGap("Daten fehlen: sp." + key + " ungültig");
    return values;
  };

  const csAccumulate = function (list) {
    let sum = 0;
    return list.map(function (v) { sum += v; return sum; });
  };

  const csNext = function (value, offset) { return value >= 0 ? value + offset : -1; };

  // Gültig ist (-1, -1) für die fehlende Seite oder eine Lage der Fassung mit Ordinal ab 0.
  const csValidAddress = function (pos, ordinal, count) {
    if (pos === -1) return ordinal === -1;
    if (pos < 0 || pos >= count) return false;
    return ordinal >= 0;
  };

  const csCheckAddress = function (pos, ordinal, count) {
    if (!csValidAddress(pos, ordinal, count)) throw csGap("Daten fehlen: Trägerlage/Satzordinal in sp.p ungültig");
  };

  const csCheckSides = function (kind, fu, tu) {
    if ((fu >= 0) !== (kind !== "eingefuegt") || (tu >= 0) !== (kind !== "geloescht")) {
      throw csGap("Daten fehlen: Satzpaarseiten für " + kind);
    }
  };

  // Ein Lauf: [Art, Form, Träger von, Träger nach, Ordinal von, Ordinal nach] je Satz.
  const csDecodeRun = function (row, nFrom, nTo) {
    const code = row[0];
    if (!(code >= 0 && code < csPairCodes * csMaxRun)) throw csGap("Daten fehlen: Art/Form/Lauflänge in sp.p ungültig");
    const length = Math.floor(code / csPairCodes), rest = code % csPairCodes;
    const kind = csKinds[Math.floor(rest / csShapes.length)], shape = csShapes[rest % csShapes.length];
    csCheckAddress(row[1], row[3], nFrom);
    csCheckAddress(row[2], row[4], nTo);
    csCheckSides(kind, row[1], row[2]);
    const out = [];
    for (let i = 0; i <= length; i++) out.push([kind, shape, row[1], row[2], csNext(row[3], i), csNext(row[4], i)]);
    return out;
  };

  const csDecodeRows = function (flat, nFrom, nTo) {
    if (flat.length % 5) throw csGap("Daten fehlen: Länge von sp.p");
    const n = flat.length / 5;
    const col = function (k) { return flat.slice(k * n, (k + 1) * n); };
    const fu = csAccumulate(col(1)), tu = csAccumulate(col(2)), fo = col(3), to = col(4);
    const out = [];
    col(0).forEach(function (code, i) { csDecodeRun([code, fu[i], tu[i], fo[i], to[i]], nFrom, nTo).forEach(function (r) { out.push(r); }); });
    return out;
  };

  const csLastOrdinals = function (rows, unitCol, ordCol) {
    const last = {};
    rows.forEach(function (row) {
      if (row[unitCol] >= 0) last[row[unitCol]] = Math.max(last[row[unitCol]] === undefined ? -1 : last[row[unitCol]], row[ordCol]);
    });
    return last;
  };

  // Ohne ausdrückliche Paare (lastOrdinal undefined) nur ein ableitbarer Träger (sp.i): Enden vorhanden, Lage der Fassung;
  // ob die Lage ein Kandidat ist, prüft csCheckEnds mit der Paarabbildung.
  const csPositive = function (values) { return values.length > 0 && Math.min.apply(null, values) > 0; };

  const csValidEnds = function (gap, values, lastOrdinal, inVersion) {
    if (gap < 0) return false;
    if (lastOrdinal === undefined) return inVersion && csPositive(values);
    if (!values.length) return true;
    return lastOrdinal < values.length && Math.min.apply(null, values) >= 0;
  };

  // Satzenden je Träger: Lage → [Enden] (aufsummiert) oder null (Spanne unbestimmt).
  const csDecodeEnds = function (flat, rows, cols, label, size) {
    const last = csLastOrdinals(rows, cols[0], cols[1]);
    const out = {};
    let cursor = 0, pos = -1;
    while (cursor < flat.length) {
      if (cursor + 2 > flat.length) throw csGap("Daten fehlen: sp." + label + " unvollständige Satzgrenzen");
      const gap = flat[cursor], count = flat[cursor + 1];
      const values = flat.slice(cursor + 2, cursor + 2 + count);
      pos += gap + 1;
      if (values.length !== count || !csValidEnds(gap, values, last[pos], pos < size)) throw csGap("Daten fehlen: sp." + label + " ungültige Satzgrenzen");
      out[pos] = count ? csAccumulate(values) : null;
      cursor += 2 + count;
    }
    return out;
  };

  const csRowsOf = function (flat) {
    let prev = -1;
    return flat.map(function (gap) { prev = prev + 1 + gap; return prev; });
  };

  const csIsRecord = function (sp) {
    if (!sp || typeof sp !== "object") return false;
    return !Array.isArray(sp) && Object.keys(sp).every(function (k) { return !!csKeys[k]; });
  };

  /** Zwilling von decode_sentence_pairs ohne Kandidatenprüfung: {pairs, implicit, fromEnds, toEnds}. */
  const csDecode = function (sp, nFrom, nTo) {
    if (!csIsRecord(sp)) throw csGap("Daten fehlen: sp ungültig");
    const pairs = csDecodeRows(csInts(sp, "p"), nFrom, nTo);
    const implicit = csInts(sp, "i");
    const sum = implicit.reduce(function (a, b) { return a + b; }, 0);
    if (implicit.some(function (g) { return g < 0; }) || sum + implicit.length > nFrom + nTo) {
      throw csGap("Daten fehlen: sp.i ungültige Kandidatenlage");
    }
    return {
      pairs: pairs, implicit: csRowsOf(implicit),
      fromEnds: csDecodeEnds(csInts(sp, "f"), pairs, [2, 4], "f", nFrom), toEnds: csDecodeEnds(csInts(sp, "t"), pairs, [3, 5], "t", nTo)
    };
  };

  const csPositions = function (ids) {
    const out = {};
    ids.forEach(function (uid, i) { out[uid] = i; });
    return out;
  };

  const csByNumber = function (a, b) { return a - b; };

  // Lagen der Einheiten einer Art ohne Fremdgegenstück und ohne Paar, aufsteigend (Zwilling von _unmatched).
  const csUnmatched = function (pair, side, change, positions, linked) {
    const cross = (pair.cross || {})[side] || {};
    const kinds = pair.kinds[side] || {};
    const found = {};
    Object.keys(kinds).forEach(function (uid) {
      if (kinds[uid] !== change || Object.prototype.hasOwnProperty.call(cross, uid)) return;
      if (positions[uid] !== undefined) found[positions[uid]] = 1;
    });
    return Object.keys(found).map(Number).filter(function (pos) { return !linked[pos]; }).sort(csByNumber);
  };

  /** Zwilling von _unit_candidates: entfernte, eingefügte, dann gepaarte Träger in fester Reihenfolge. */
  const csCandidates = function (pair, idsFrom, idsTo) {
    const left = csPositions(idsFrom), right = csPositions(idsTo);
    const links = pair.links.map(function (l) { return [left[l[0]], right[l[1]]]; })
      .filter(function (l) { return l[0] !== undefined && l[1] !== undefined; });
    const linkedFrom = {}, linkedTo = {};
    links.forEach(function (l) { linkedFrom[l[0]] = 1; linkedTo[l[1]] = 1; });
    links.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return csUnmatched(pair, "from", "removed", left, linkedFrom).map(function (fu) { return ["geloescht", fu, -1]; })
      .concat(csUnmatched(pair, "to", "added", right, linkedTo).map(function (tu) { return ["eingefuegt", -1, tu]; }))
      .concat(links.map(function (l) { return ["wortgleich", l[0], l[1]]; }));
  };

  const csPush = function (index, pos, ordinal, i) {
    const unit = index[pos] = index[pos] || {};
    (unit[ordinal] = unit[ordinal] || []).push(i);
  };

  // Ausdrückliche Paare je Seite: Lage → Ordinal → Zeilen.
  const csIndexRows = function (pairs) {
    const index = { from: {}, to: {} };
    pairs.forEach(function (row, i) {
      if (row[2] >= 0) csPush(index.from, row[2], row[4], i);
      if (row[3] >= 0) csPush(index.to, row[3], row[5], i);
    });
    return index;
  };

  // Ableitbare Kandidaten (sp.i), geprüft wie _implicit_candidates: Lage → Kandidat je Seite.
  const csWhole = function (decoded, candidates, index) {
    const whole = { from: {}, to: {} };
    const seen = {};
    decoded.implicit.forEach(function (i) {
      if (seen[i] || !candidates[i]) throw csGap("Daten fehlen: sp.i Kandidatenlage " + i);
      seen[i] = 1;
      const c = candidates[i];
      if (index.from[c[1]] || index.to[c[2]]) throw csGap("Daten fehlen: sp.i überlappt explizite Satzpaare");
      if (c[1] >= 0) whole.from[c[1]] = c;
      if (c[2] >= 0) whole.to[c[2]] = c;
    });
    return whole;
  };

  // Zwilling von _check_end_positions: Enden nur an Trägern mit Paaren oder als Kandidat, wortgleich mit gleicher Satzzahl.
  const csNamed = function (index, whole, side, pos) { return !!(index[side][pos] || whole[side][pos]); };

  const csUnequal = function (a, b) { return !!(a && b) && a.length !== b.length; };

  const csCheckEnds = function (ends, index, whole) {
    ["from", "to"].forEach(function (side) {
      Object.keys(ends[side]).forEach(function (pos) {
        if (!csNamed(index, whole, side, pos)) throw csGap("Daten fehlen: sp." + side.charAt(0) + " Satzgrenzen ohne Satzpaar");
      });
    });
    Object.keys(whole.from).forEach(function (pos) {
      const c = whole.from[pos];
      if (c[0] === "wortgleich" && csUnequal(ends.from[c[1]], ends.to[c[2]])) {
        throw csGap("Daten fehlen: sp.f/t ungleiche Satzzahl eines wortgleichen Kandidaten");
      }
    });
  };

  const csEmpty = function (gap) {
    return { ok: false, gap: gap, pairs: [], index: { from: {}, to: {} }, whole: { from: {}, to: {} }, ends: { from: {}, to: {} } };
  };

  /** Satzpaare eines Paars: sp aus dem Paareintrag, pair aus ChangesetKern.decodePair, ids der beiden Fassungen. */
  const csBuild = function (sp, pair, idsFrom, idsTo) {
    if (sp === undefined || sp === null) return csEmpty("");
    try {
      const decoded = csDecode(sp, idsFrom.length, idsTo.length);
      const index = csIndexRows(decoded.pairs);
      const whole = csWhole(decoded, decoded.implicit.length ? csCandidates(pair, idsFrom, idsTo) : [], index);
      const ends = { from: decoded.fromEnds, to: decoded.toEnds };
      csCheckEnds(ends, index, whole);
      return { ok: true, gap: "", pairs: decoded.pairs, index: index, whole: whole, ends: ends };
    } catch (err) {
      return csEmpty((err && err.message) || "Daten fehlen: sp");
    }
  };

  const csRowKeys = { p: 1, w: 1, of: 1, ot: 1 };

  const csIsRows = function (zp) {
    if (!zp || typeof zp !== "object") return false;
    return !Array.isArray(zp) && Object.keys(zp).every(function (k) { return !!csRowKeys[k]; });
  };

  // zp.w: Trägerpaare als Abstände (von, nach) → {from: {von: nach}, to: {nach: von}}.
  const csSame = function (flat, nFrom, nTo) {
    if (flat.length % 2) throw csGap("Daten fehlen: Länge von zp.w");
    const same = { from: {}, to: {} };
    let fu = -1, tu = -1;
    for (let i = 0; i < flat.length; i += 2) {
      fu += 1 + flat[i];
      tu += 1 + flat[i + 1];
      if (!csValidAddress(fu, 0, nFrom) || !csValidAddress(tu, 0, nTo)) throw csGap("Daten fehlen: Trägerlage in zp.w ungültig");
      same.from[fu] = tu;
      same.to[tu] = fu;
    }
    return same;
  };

  // zp.of/ot: Trägerlagen als Abstände → {Lage: 1}.
  const csOpen = function (flat, size, label) {
    const out = {};
    let pos = -1;
    flat.forEach(function (gap) {
      pos += gap + 1;
      if (gap < 0 || pos >= size) throw csGap("Daten fehlen: Trägerlage in zp." + label + " ungültig");
      out[pos] = 1;
    });
    return out;
  };

  /** Zeilenpaare eines Paars: zp aus dem Paareintrag, Zahl der Lagen beider Fassungen; Form wie build, dazu same, open. */
  const csBuildRows = function (zp, nFrom, nTo) {
    if (zp === undefined || zp === null) return csEmpty("");
    try {
      if (!csIsRows(zp)) throw csGap("Daten fehlen: zp ungültig");
      const pairs = csDecodeRows(csInts(zp, "p"), nFrom, nTo);
      const out = csEmpty("");
      const open = { from: csOpen(csInts(zp, "of"), nFrom, "of"), to: csOpen(csInts(zp, "ot"), nTo, "ot") };
      return Object.assign(out, { ok: true, pairs: pairs, index: csIndexRows(pairs), same: csSame(csInts(zp, "w"), nFrom, nTo), open: open });
    } catch (err) {
      return csEmpty((err && err.message) || "Daten fehlen: zp");
    }
  };

  const csOpenKinds = { from: "geloescht", to: "eingefuegt" };

  // Ohne ausdrückliches Paar: dieselbe Zeile im wortgleichen Gegenträger (zp.w) oder offen in einem vollständigen Träger.
  const csImplied = function (map, side, pos, row) {
    const partner = map.same[side][pos];
    if (partner !== undefined) return { kind: "wortgleich", shape: "1:1", implicit: true, peers: [[partner, row]] };
    return map.open[side][pos] ? { kind: csOpenKinds[side], shape: "1:1", implicit: true, peers: [] } : null;
  };

  /** Gegenstücke einer Tabellenzeile: ausdrücklich aus zp.p, sonst aus zp.w bzw. zp.of/ot. */
  const csRowPeers = function (map, side, pos, row) {
    const q = csPeers(map, side, pos, row);
    if (q) return q;
    return map && map.same ? csImplied(map, side, pos, row) : null;
  };

  const csOther = { from: "to", to: "from" };
  const csCols = { from: [2, 4], to: [3, 5] };

  /** Trägt die Seite für diese Lage Satzpaare (ausdrücklich, ableitbar oder mit Satzenden)? */
  const csCovers = function (map, side, pos) {
    return !!(map && (map.index[side][pos] || map.whole[side][pos] || Object.prototype.hasOwnProperty.call(map.ends[side], pos)));
  };

  /** Satzenden der Pipeline: Array, null (Spanne unbestimmt) oder undefined (gleich der Lesesicht bzw. keine Angabe). */
  const csEnds = function (map, side, pos) {
    if (!map || !Object.prototype.hasOwnProperty.call(map.ends[side], pos)) return undefined;
    return map.ends[side][pos];
  };

  const csFromWhole = function (c, side, ordinal) {
    if (c[0] !== "wortgleich") return { kind: c[0], shape: "1:1", peers: [], implicit: true };
    return { kind: "wortgleich", shape: "1:1", peers: [[side === "from" ? c[2] : c[1], ordinal]], implicit: true };
  };

  /** Gegenstücke eines Satzes: {kind, shape, peers: [[Lage, Ordinal] der Gegenseite]} oder null ohne Angabe. */
  const csPeers = function (map, side, pos, ordinal) {
    if (!map || !map.ok) return null;
    const rows = (map.index[side][pos] || {})[ordinal];
    if (rows) {
      const cols = csCols[csOther[side]];
      const list = rows.map(function (i) { return map.pairs[i]; });
      return {
        kind: list[0][0], shape: list[0][1], implicit: false,
        peers: list.filter(function (r) { return r[cols[0]] >= 0; }).map(function (r) { return [r[cols[0]], r[cols[1]]]; })
      };
    }
    const c = map.whole[side][pos];
    return c ? csFromWhole(c, side, ordinal) : null;
  };

  // ------------------------------------------------------------------ Satzgrenzen aus Enden in Buchstaben/Ziffern
  const csAlnumSpots = function (text) {
    const spots = [];
    let i = 0;
    for (const ch of text) {
      if (csAlnum.test(ch)) spots.push([i, i + ch.length]);
      i += ch.length;
    }
    return spots;
  };

  const csIsWs = function (text, at) { return csWs.test(text.charAt(at)); };

  const csTrim = function (text, start, end) {
    while (start < end && csIsWs(text, start)) start++;
    while (end > start && csIsWs(text, end - 1)) end--;
    return [start, end];
  };

  const csIncreasing = function (ends, total) {
    if (!ends.length || ends[ends.length - 1] !== total) return false;
    return ends.every(function (e, k) { return e > (k ? ends[k - 1] : 0); });
  };

  const csClosing = function (text, at) {
    return !csIsWs(text, at) && !csAlnum.test(text.charAt(at));
  };

  // Ende eines Satzes: hinter seinem letzten Buchstaben samt anschließender Satzzeichen (».«, »)«, »⌋«) bis zum Leerraum.
  const csSentenceEnd = function (text, spot) {
    let end = spot[1];
    while (end < text.length && csClosing(text, end)) end++;
    return end;
  };

  /** Satzspannen [Anfang, Ende) aus den Enden der Pipeline; null, wenn die Buchstaben/Ziffern nicht passen. */
  const csRangesFromEnds = function (text, ends) {
    const raw = String(text == null ? "" : text);
    const spots = csAlnumSpots(raw);
    if (!Array.isArray(ends) || !csIncreasing(ends, spots.length)) return null;
    const out = [];
    let start = 0;
    ends.forEach(function (e, k) {
      const end = k === ends.length - 1 ? raw.length : csSentenceEnd(raw, spots[e - 1]);
      out.push(csTrim(raw, start, end));
      start = end;
    });
    return out;
  };

  const csApi = {
    KINDS: csKinds, SHAPES: csShapes, decode: csDecode, candidates: csCandidates, build: csBuild, buildRows: csBuildRows, rowPeers: csRowPeers, covers: csCovers,
    ends: csEnds, peers: csPeers, positions: csPositions, rangesFromEnds: csRangesFromEnds
  };
  if (typeof module === "object" && module && module.exports) module.exports = csApi;
  if (typeof globalThis !== "undefined") globalThis.ChangesetSaetze = csApi;
}
