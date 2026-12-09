/*
 * lesesicht-kern.js — reiner Kern der Dokument-Lesesicht (Reiter Dokumente des Versions-Explorers) und des
 * Verweises »Fundstelle im Dokument« der Datensatzansicht (spec/record.html). Ohne DOM; unter Node als
 * module.exports geprüft (_src/tests/test_lesesicht_kern.py). Ein Block statt einer Fabrikfunktion: jede Funktion
 * steht für sich, nichts landet außer window.LesesichtKern im globalen Raum.
 *
 * Satzgrenzen: exakte Portierung von snippet_hierarchy._sentence_ranges/_plain_ranges/_trimmed (dieselbe
 * deterministische Zerlegung wie die Aussagen der ersten Stufe). Ein Anforderungsblock »[ID] ⌈ … ⌋« bleibt ein
 * Satz. Leerraum ist Python \s bzw. str.isspace (dieselbe Klasse wie wortlaut.js). Die Versätze zählen in
 * UTF-16-Einheiten des Browsers; der Zwillingstest vergleicht deshalb die Satztexte, nicht die Zahlen.
 *
 * Lesefolge: versions/einheiten <stamm>/~lesefolge/<release> (s7.frozen_packs). Eine Zeile mit p ergibt den
 * Einheitenschlüssel <stamm>/<p:05d>/<id> (bundle-keys.js); ohne p sucht die Ansicht den Schlüssel über das
 * Präfix des Dokuments. Zeilen der Art trace gehören nicht in die Lesesicht (Fachkonzept E1).
 *
 * URL der Lesesicht (Reiter Dokumente): versions.html?tab=doc&rd=<Dokumentstamm>&hr=<Release>[&rc=<Kapitel>]
 * [&hn=<Einheit>][&hq=<Anforderung>][&hs=<Einheit>~<Satz>][&hz=<Zeile>~<Schlüssel>]. rc ist die erste Stelle von
 * number_path, ohne Nummer »front«; hn wählt das Kapitel seiner Einheit und rollt sie in den Blick; hq hebt die
 * Anforderung darin hervor; hs ist der Satz im Fokus (ab 1 gezählt); hz nennt einmalig die Tabellenzeile in hn, deren
 * erste Aussage den Fokus erhält (findRow), danach steht der Fokus als hs im Link.
 */
{
  // Python \s / str.isspace (wortlaut.js WS_CHAR).
  const lkWs = "[\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
  const lkWsOne = new RegExp("^" + lkWs + "$");
  // snippet_hierarchy._BLOCK und _SENTENCE
  const lkBlock = new RegExp("\\[[^\\]]+\\]" + lkWs + "*⌈[\\s\\S]*?⌋", "g");
  const lkSentence = new RegExp("(?<=[.!?])" + lkWs + "+(?=[A-Z0-9\\[\"“])", "g");
  const lkUnitId = /^(?:SU|FIG)-[0-9a-f]{16}(?:-\d+)?$/;
  const lkReqId = /^[A-Za-z][A-Za-z0-9_.\-]*$/;
  const lkRef = /^((?:SU|FIG)-[0-9a-f]{16}(?:-\d+)?)~(\d{1,4})$/;
  const lkFront = "front";
  const lkOpen = "⌈";
  const lkClose = "⌋";
  // Ziel des Verweises »Fundstelle im Dokument«: "unit" = vorhandene Einheitenansicht im Reiter Snippets,
  // "read" = Lesesicht im Reiter Dokumente mit hervorgehobener Anforderung.
  const lkDocLinkMode = "read";

  const lkStr = function (value) {
    return typeof value === "string" ? value : "";
  };

  const lkIsUnitId = function (id) {
    return typeof id === "string" && lkUnitId.test(id);
  };

  const lkIsReqId = function (id) {
    return typeof id === "string" && lkReqId.test(id);
  };

  const lkPage = function (value) {
    if (typeof value !== "number" || !isFinite(value)) return null;
    return value > 0 && Math.floor(value) === value ? value : null;
  };

  const lkSpace = function (text, at) {
    return lkWsOne.test(text.charAt(at));
  };

  const lkTrimmed = function (text, start, end) {
    while (start < end && lkSpace(text, start)) start++;
    while (end > start && lkSpace(text, end - 1)) end--;
    return [start, end];
  };

  const lkPush = function (out, offset, range) {
    if (range[0] < range[1]) out.push([offset + range[0], offset + range[1]]);
  };

  const lkPlainRanges = function (text, start, end, out) {
    const chunk = text.slice(start, end);
    let prev = 0;
    let match;
    lkSentence.lastIndex = 0;
    while ((match = lkSentence.exec(chunk)) !== null) {
      lkPush(out, start, lkTrimmed(chunk, prev, match.index));
      prev = match.index + match[0].length;
    }
    lkPush(out, start, lkTrimmed(chunk, prev, chunk.length));
  };

  /** Satzspannen [Anfang, Ende) wie snippet_hierarchy._sentence_ranges. */
  const lkSentenceRanges = function (text) {
    const raw = String(text == null ? "" : text);
    const out = [];
    let cursor = 0;
    let match;
    lkBlock.lastIndex = 0;
    while ((match = lkBlock.exec(raw)) !== null) {
      lkPlainRanges(raw, cursor, match.index, out);
      lkPush(out, 0, lkTrimmed(raw, match.index, match.index + match[0].length));
      cursor = match.index + match[0].length;
    }
    lkPlainRanges(raw, cursor, raw.length, out);
    return out;
  };

  const lkSentences = function (text) {
    const raw = String(text == null ? "" : text);
    return lkSentenceRanges(raw).map(function (r) { return raw.slice(r[0], r[1]); });
  };

  // ------------------------------------------------------------------ Aussagen der Anzeige (Feedback 04.12., H)
  // Nur die Lesesicht: Zwilling von lesesicht_saetze.display_ranges, nicht die Satzzerlegung der Pipeline. Ein
  // Anforderungsblock bleibt nach außen abgegrenzt, wird innen aber wie Fließtext zerlegt. Grenzen zusätzlich zur
  // Pipeline: Satzende vor einem kleingeschriebenen Wort (kSecOc…), außer nach einer Abkürzung; Aufzählungszeichen;
  // Spiegelstrich oder Nummer am Zeilenanfang; Leerzeile; Zeilenwechsel an einer Tabellenzeile (» | «). Weniger Grenzen:
  // kein Satzende nach »e.g.«, »Fig.«, »cf.« u. ä. vor Großbuchstabe oder Ziffer.
  const lkWsRun = new RegExp(lkWs + "+", "g");
  const lkUpperStart = /^[A-Z0-9\["“]/;
  const lkLowerStart = /^[a-z]/;
  // Aufzählungszeichen, auch die Symbolschrift-Glyphen der AUTOSAR-PDFs (U+F0B7, U+F0D8, U+F0A7, U+F06E, U+F076).
  const lkBullets = "•\uf0b7\uf0d8\uf0a7\uf06e\uf076▪◦●■□➢►";
  const lkLineItem = /^(?:[–—\-*]\s|\(?\d{1,3}[.)]\s|\(?[a-z][.)]\s|\(?[ivxIVX]{1,4}[.)]\s)/;
  const lkAbbrev = ["etc", "vs", "cf", "approx", "resp", "incl", "excl", "esp", "viz", "al", "ca", "min", "max", "no",
    "nr", "nos", "fig", "figs", "tab", "sec", "sect", "ch", "chap", "ref", "refs", "ed", "eds", "vol", "pp", "para",
    "eq", "eqs", "std", "corr", "rev", "ver", "ex", "dept", "abbr"];

  // Vor einem Großbuchstaben oder einer Ziffer endet nach diesen Kürzeln kein Satz (»e.g. DLT«, »Fig. 3«, »cf. Chapter«).
  const lkStrongAbbrev = ["cf", "vs", "approx", "no", "nr", "nos", "fig", "figs", "tab", "sec", "sect", "ch", "chap", "ref",
    "refs", "eq", "eqs", "vol", "pp", "para"];

  const lkWordChar = function (c) {
    return (c >= "A" && c <= "Z") || (c >= "a" && c <= "z") || c === ".";
  };

  const lkWordBefore = function (chunk, at) {
    let start = at;
    while (start > 0 && lkWordChar(chunk.charAt(start - 1))) start--;
    return chunk.slice(start, at);
  };

  // Wort vor dem Satzzeichen bei at: Abkürzung, Initiale oder Kürzel mit Punkt im Inneren (e.g, i.e, U.S).
  const lkAbbrevBefore = function (chunk, at) {
    const word = lkWordBefore(chunk, at);
    return word.length < 2 || word.indexOf(".") >= 0 || lkAbbrev.indexOf(word.toLowerCase()) >= 0;
  };

  const lkStrongBefore = function (chunk, at) {
    const word = lkWordBefore(chunk, at);
    return word.indexOf(".") >= 0 || lkStrongAbbrev.indexOf(word.toLowerCase()) >= 0;
  };

  const lkSentenceEnd = function (chunk, a, after) {
    const mark = chunk.charAt(a - 1);
    if (".!?".indexOf(mark) < 0) return false;
    if (lkUpperStart.test(after)) return mark !== "." || !lkStrongBefore(chunk, a - 1);
    return lkLowerStart.test(after) && !lkAbbrevBefore(chunk, a - 1);
  };

  const lkLineOf = function (chunk, a, b) {
    const end = chunk.indexOf("\n", b);
    return [chunk.slice(chunk.lastIndexOf("\n", a - 1) + 1, a), chunk.slice(b, end < 0 ? chunk.length : end)];
  };

  // Eine Zeile, die mit »⌋« beginnt, schließt die Anforderung davor und bleibt bei ihr.
  const lkLineCut = function (chunk, a, b, run) {
    if (run.indexOf("\n") < 0 || chunk.charAt(b) === lkClose) return false;
    if (run.indexOf("\n") !== run.lastIndexOf("\n")) return true;
    const after = chunk.slice(b);
    if (lkLineItem.test(after)) return true;
    const lines = lkLineOf(chunk, a, b);
    return lines[0].indexOf(" | ") >= 0 || lines[1].indexOf(" | ") >= 0;
  };

  const lkDisplayCut = function (chunk, a, b) {
    if (a === 0 || b >= chunk.length) return false;
    const after = chunk.slice(b, b + 1);
    if (lkSentenceEnd(chunk, a, after)) return true;
    if (lkBullets.indexOf(after) >= 0) return true;
    return lkLineCut(chunk, a, b, chunk.slice(a, b));
  };

  const lkDisplayPlain = function (text, start, end, out) {
    const chunk = text.slice(start, end);
    let prev = 0;
    let match;
    lkWsRun.lastIndex = 0;
    while ((match = lkWsRun.exec(chunk)) !== null) {
      const b = match.index + match[0].length;
      if (!lkDisplayCut(chunk, match.index, b)) continue;
      lkPush(out, start, lkTrimmed(chunk, prev, match.index));
      prev = b;
    }
    lkPush(out, start, lkTrimmed(chunk, prev, chunk.length));
  };

  /** Aussagen der Anzeige [Anfang, Ende) wie lesesicht_saetze.display_ranges (nur Lesesicht). */
  const lkDisplayRanges = function (text) {
    const raw = String(text == null ? "" : text);
    const out = [];
    let cursor = 0;
    let match;
    lkBlock.lastIndex = 0;
    while ((match = lkBlock.exec(raw)) !== null) {
      const end = match.index + match[0].length;
      lkDisplayPlain(raw, cursor, match.index, out);
      lkDisplayPlain(raw, match.index, end, out);
      cursor = end;
    }
    lkDisplayPlain(raw, cursor, raw.length, out);
    return out;
  };

  const lkDisplaySentences = function (text) {
    const raw = String(text == null ? "" : text);
    return lkDisplayRanges(raw).map(function (r) { return raw.slice(r[0], r[1]); });
  };

  // ------------------------------------------------------------------ Tabellenzeilen (Feedback 04.12., I)
  // rb (s7.frozen_packs): je Wortlaut rt[i] die UTF-16-Stellen, an denen text_rejoin einen Zeilenwechsel einer
  // Tabellenzeile zu einem Leerzeichen gemacht hat. Die Anzeige setzt dort wieder einen Zeilenwechsel (gleiche Länge,
  // die Versätze der Aussagen bleiben gültig).
  const lkRowBreaksFor = function (entry, text) {
    const rt = entry && Array.isArray(entry.rt) ? entry.rt : [];
    const rb = entry && Array.isArray(entry.rb) ? entry.rb : [];
    const slot = rt.indexOf(text);
    return slot >= 0 && Array.isArray(rb[slot]) ? rb[slot] : [];
  };

  const lkWithRowBreaks = function (text, offsets) {
    const raw = String(text == null ? "" : text);
    const chars = raw.split("");
    (offsets || []).forEach(function (at) {
      if (typeof at === "number" && chars[at] === " ") chars[at] = "\n";
    });
    return chars.join("");
  };

  /** Tabellenzeilen und Zellen einer Zeichenkette: Zeilen an »\n«, Zellen an » | «; leere Zeilen entfallen. */
  const lkTableCells = function (text) {
    return String(text == null ? "" : text).split("\n").filter(function (line) {
      return /\S/.test(line.replace(/\|/g, ""));
    }).map(function (line) { return line.split(" | "); });
  };

  // ------------------------------------------------------------------ Gleichlautende Aussage im Nachbar-Release
  const lkSameKey = function (text) {
    return String(text == null ? "" : text).replace(lkWsRun, " ").trim();
  };

  const lkLeadingReq = /^\[([A-Za-z][A-Za-z0-9_.\-]*)\]/;

  /** Kennung einer Anforderung am Anfang der Aussage (»[SWS_CM_01020]…«), sonst "". */
  const lkLeadingRequirement = function (text) {
    const m = lkLeadingReq.exec(String(text == null ? "" : text).trim());
    return m ? m[1] : "";
  };

  // ------------------------------------------------------------------ Tabellenzeile einer Aussage (onto-belege-1207)
  // Link aus den Ontologie-Belegen: hz=<Zeile>~<Schlüssel>. Zeile ist order_key der Kette (Datenzeile nach den
  // Kopfzeilen), Schlüssel FNV-1a 32 (UTF-8, 8 Hex-Ziffern) über den im Leerraum gefalteten Wortlaut der Aussage
  // (onto_export_series.row_key). Den Wortlaut einer Tabellenzeile bildet die Kette als »; «-Folge der nicht leeren
  // Zellen, mit Kopfzeile als »Kopf: Wert« (structured_statements._build_units, _table_headers, _header_value). Die
  // Ansicht kennt weder Kopfzeilen noch die Lage der Tabelle in der Einheit (Anforderung mit Tabelle); sie vergleicht
  // darum die Schlüssel von Kandidaten: zuerst ganze Zeilen ohne Kopf und mit einer oder zwei Kopfzeilen an beliebiger
  // Stelle darüber, sonst zusammenhängende Folgen nicht leerer Zellen (zusammengelegte Parameterzeilen der API-Tabellen,
  // ohne Kopf). Unter mehreren Treffern gilt der nächste zur Zeile der Kette, bei gleichem Abstand die obere Zeile.
  // Gleicher Schlüssel heißt gleicher Wortlaut; geraten wird nichts. Ergebnis ist die erste Aussage der Anzeige ab dem
  // Anfang des Treffers, ohne Treffer 0 (eine zusammengelegte Zeile mit Kopf, etwa importierte Typen, bleibt ohne Fokus).
  //
  // Laufzeit (Befund 1207b, Long Task 2,85 s bei 262 Zellen): Die Suche geht die Kandidaten nach steigendem Abstand
  // durch, je Abstand von oben nach unten, und endet beim ersten Treffer; das ergibt dieselbe Zeile wie »kleinster
  // Abstand, dann die obere«. Den Schlüssel rechnet sie fortlaufend über die UTF-8-Bytes der Zellen, ohne den Wortlaut
  // als Zeichenkette zu bilden; eine Zellfolge wächst Zelle um Zelle aus demselben Zwischenstand. Jede der beiden Stufen
  // hat einen festen Höchstaufwand (lkRowBudget, gezählt in Bytes der Zeilen; im Browser einige 10 ms); eine Tabelle mit
  // rund 150 Zeilen zu je 150 Bytes durchsucht die erste Stufe ganz. Endet sie am Höchstaufwand, folgt die zweite; endet
  // auch diese, bleibt die Zeile ohne Fokus (nichts geraten).
  const lkRowRef = /^(\d{1,5})~([0-9a-f]{8})$/;
  const lkUtf8 = new TextEncoder(), lkRowBudget = 1 << 23;
  const lkSep = { cell: lkUtf8.encode("; "), head: lkUtf8.encode(": "), word: lkUtf8.encode(" ") };
  // Zahl der Kopfzeilen je Datenbeginn f (erste Zeile nach den Kopfzeilen): ohne Kopf nur bei f = 0, eine Kopfzeile bei
  // f = 1, sonst eine oder zwei (Index min(f, 2)).
  const lkHeadCounts = [[0], [1], [1, 2]];

  // FNV-1a 32 ab Stand h über die Byte-Folgen parts (null zählt nicht; Stand als int32, vorzeichenlos erst am Ende);
  // Anfangsstand 0x811c9dc5.
  const lkFnv = function (h, ...parts) {
    for (const bytes of parts) for (let k = 0; bytes && k < bytes.length; k++) h = Math.imul(h ^ bytes[k], 0x01000193);
    return h;
  };

  const lkRowKey = function (text) {
    const bytes = lkUtf8.encode(lkSameKey(text));
    return bytes.length ? ("0000000" + (lkFnv(0x811c9dc5, bytes) >>> 0).toString(16)).slice(-8) : "";
  };

  // Suchzeilen: je Zeile die nicht leeren Zellen (Spalte, Anfang in UTF-16, UTF-8-Bytes), dazu byCol: je Spalte die
  // Bytes des Werts als Kopfwert (ein Wert nur aus »_« und »-« zählt nicht).
  const lkSearchRows = function (text) {
    let at = 0;
    return String(text == null ? "" : text).split("\n").map(function (line) {
      const cells = Object.assign([], { byCol: [] });
      line.split(" | ").reduce(function (pos, part, col) {
        const value = lkSameKey(part), bytes = lkUtf8.encode(value);
        if (value) cells.push({ col: col, at: pos + part.search(/\S/), bytes: bytes });
        cells.byCol[col] = /[^_-]/.test(value) ? bytes : null;
        return pos + part.length + 3;
      }, at);
      at += line.length + 1;
      return cells;
    });
  };

  // Schlüssel (wie lkRowKey, als Zahl) der ganzen Zeile i je Kopf aus k Zeilen vor dem Datenbeginn f (lkHeadCounts; keiner
  // außer für 0 ≤ f ≤ i in einer Zeile mit Zellen). Je Zelle »Kopf: Wert«, die Kopfwerte a (Zeile f-2) und b (Zeile f-1)
  // der Spalte mit » « verbunden; Zellen mit »; « getrennt. work.left zählt den Aufwand herunter: die Bytes der Zeile,
  // für jede Kopfzeile noch einmal.
  const lkHeadKeys = function (rows, i, f, work) {
    const ks = Math.min(f, i - f, rows[i].length - 1) < 0 ? [] : lkHeadCounts[Math.min(f, 2)];
    return ks.map(function (k) {
      return rows[i].reduce(function (state, c, x) {
        const a = k > 1 ? rows[f - 2].byCol[c.col] : null, b = k ? rows[f - 1].byCol[c.col] : null;
        work.left -= (c.bytes.length + 2) * (k + 1);
        return lkFnv(state, x ? lkSep.cell : null, a, a && b ? lkSep.word : null, b, a || b ? lkSep.head : null, c.bytes);
      }, 0x811c9dc5) >>> 0;
    });
  };

  // Erste Stufe, ganze Zeilen: Abstand g = |i - f - row| steigend, je Abstand Zeilen i von oben (f = i - row ± g);
  // erste Zelle des Treffers, sonst null.
  const lkWholeRow = function (rows, row, want) {
    const last = rows.length - 1, work = { left: lkRowBudget };
    for (let g = Math.max(0, row - last); g <= Math.max(row, last - row); g++) {
      for (let i = g <= row ? row - g : row + g; i <= last && work.left > 0; i++) {
        const starts = g ? [i - row + g, i - row - g] : [i - row];
        if (starts.some(function (f) { return lkHeadKeys(rows, i, f, work).indexOf(want) >= 0; })) return rows[i][0];
      }
    }
    return null;
  };

  // Zweite Stufe, Zellfolgen ohne Kopf in den Zellen einer Zeile: je Startzelle a wächst die Folge Zelle um Zelle aus
  // demselben Zwischenstand; erste Startzelle mit Treffer, sonst null.
  const lkRunStart = function (cells, want, work) {
    for (let a = 0; a < cells.length && work.left > 0; a++) {
      for (let x = a, h = 0x811c9dc5; x < cells.length; work.left -= cells[x].bytes.length + 2, x++) {
        h = lkFnv(h, x > a ? lkSep.cell : null, cells[x].bytes);
        if ((h >>> 0) === want) return cells[a];
      }
    }
    return null;
  };

  /** Nummer (ab 1) der ersten Aussage der Anzeige in der Tabellenzeile hz = »<Zeile>~<Schlüssel>«, sonst 0. Ohne
   *  Treffer ganzer Zeilen folgen die Zellfolgen, Zeilen nach Abstand |i - row|, bei Gleichstand die obere. */
  const lkFindRow = function (text, hz) {
    const m = lkRowRef.exec(String(hz || ""));
    if (!m) return 0;
    const rows = lkSearchRows(text), row = Number(m[1]), want = parseInt(m[2], 16), last = rows.length - 1;
    let hit = lkWholeRow(rows, row, want);
    for (let d = Math.max(0, row - last), work = { left: lkRowBudget }; !hit && d <= Math.max(row, last - row); d++) {
      hit = lkRunStart(rows[row - d] || [], want, work) || (d ? lkRunStart(rows[row + d] || [], want, work) : null);
    }
    return hit ? lkDisplayRanges(text).findIndex(function (r) { return r[1] > hit.at; }) + 1 : 0;
  };

  // Derselbe Abschnittstitel zählt nur im selben Kapitel (umnummerierter Abschnitt); allgemeine Titel wie »Overview«
  // kommen in einem Dokument hundertfach vor.
  const lkSameSection = function (row, other) {
    if (other.id === row.id) return 3;
    if (row.np && other.np === row.np) return 2;
    return row.title && other.title === row.title && other.chapter === row.chapter ? 1 : 0;
  };

  // Je Rang zuerst die Einheiten an ähnlicher Stelle ihres Abschnitts (Anteil share von 0 bis 1).
  const lkByNearness = function (list, share) {
    const last = Math.max(1, list.length - 1);
    return list.map(function (row, i) { return [Math.abs(i / last - share), i, row]; })
      .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
  };

  /** Kandidaten im Nachbar-Release: dieselbe Einheit, derselbe Abschnitt (number_path), derselbe Abschnittstitel im
   *  selben Kapitel;
   *  in dieser Rangfolge, je Rang nach Nähe zur Stelle der Einheit in ihrem Abschnitt (share), höchstens limit. */
  const lkReleaseCandidates = function (rows, row, limit, share) {
    const ranked = [[], [], [], []];
    const at = typeof share === "number" ? share : 0;
    (rows || []).forEach(function (other) { ranked[lkSameSection(row, other)].push(other); });
    return ranked[3].concat(lkByNearness(ranked[2], at), lkByNearness(ranked[1], at)).slice(0, limit || 40);
  };

  const lkFindIn = function (text, test) {
    const raw = String(text == null ? "" : text);
    return lkDisplayRanges(raw).findIndex(function (r) { return test(raw.slice(r[0], r[1])); }) + 1;
  };

  /** Nummer (ab 1) der Aussage in text mit demselben Wortlaut wie sentence (Leerraum gefaltet), sonst 0. */
  const lkFindSentence = function (text, sentence) {
    const want = lkSameKey(sentence);
    return want ? lkFindIn(text, function (s) { return lkSameKey(s) === want; }) : 0;
  };

  /** Nummer (ab 1) der Aussage in text, die mit der Anforderung id beginnt, sonst 0. */
  const lkFindRequirement = function (text, id) {
    return id ? lkFindIn(text, function (s) { return lkLeadingRequirement(s) === id; }) : 0;
  };

  // Ein Vorkommen ist die Definition, wenn nach ihm ein »⌈« vor dem nächsten »⌋« steht (ein Zitat innerhalb eines
  // anderen Blocks endet zuerst an dessen »⌋«).
  const lkOpensBlock = function (raw, at) {
    const open = raw.indexOf(lkOpen, at);
    if (open < 0) return false;
    const close = raw.indexOf(lkClose, at);
    return close < 0 || open < close;
  };

  const lkDefinitionAt = function (raw, mark) {
    const first = raw.indexOf(mark);
    for (let at = first; at >= 0; at = raw.indexOf(mark, at + mark.length)) {
      if (lkOpensBlock(raw, at)) return at;
    }
    return first;
  };

  /** Spanne der Anforderung id: von »[id]« bis einschließlich des nächsten »⌋«, sonst bis zum Textende. */
  const lkRequirementSpan = function (text, id) {
    if (!lkIsReqId(id)) return null;
    const raw = String(text == null ? "" : text);
    const start = lkDefinitionAt(raw, "[" + id + "]");
    if (start < 0) return null;
    const close = raw.indexOf(lkClose, start);
    return [start, close < 0 ? raw.length : close + 1];
  };

  const lkCuts = function (length, ranges, req) {
    const cuts = [0, length];
    ranges.concat(req ? [req] : []).forEach(function (r) { cuts.push(r[0], r[1]); });
    return cuts.filter(function (x, i, all) { return all.indexOf(x) === i; }).sort(function (a, b) { return a - b; });
  };

  const lkInRange = function (range, a, b) {
    return !!range && range[0] <= a && b <= range[1];
  };

  const lkAdvance = function (ranges, k, at) {
    while (k < ranges.length && ranges[k][1] <= at) k++;
    return k;
  };

  const lkAddPiece = function (out, piece) {
    const last = out[out.length - 1];
    const same = !!last && last.s === piece.s;
    if (same && last.req === piece.req) last.text += piece.text;
    else out.push(piece);
  };

  // Stücke für die Anzeige: Grenzen aus Sätzen und Anforderungsspanne. s ist die Satznummer ab 0 (-1 zwischen
  // Sätzen), req markiert die Anforderung.
  const lkPieces = function (text, ranges, req) {
    const raw = String(text == null ? "" : text);
    const cuts = lkCuts(raw.length, ranges, req);
    const out = [];
    let k = 0;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], b = cuts[i + 1];
      k = lkAdvance(ranges, k, a);
      lkAddPiece(out, { text: raw.slice(a, b), s: lkInRange(ranges[k], a, b) ? k : -1, req: lkInRange(req, a, b) });
    }
    return out;
  };

  const lkChapterKey = function (numberPath) {
    return lkStr(numberPath).split(".")[0].trim() || lkFront;
  };

  // Seite im Einheitenschlüssel: 0 steht für 00000 (ohne Seite).
  const lkRowPage = function (value) {
    return value === 0 ? 0 : lkPage(value);
  };

  const lkRow = function (row) {
    return {
      id: row.id,
      seq: typeof row.seq === "number" ? row.seq : null,
      kind: lkStr(row.kind) || "text",
      np: lkStr(row.number_path),
      title: lkStr(row.chapter_title),
      tp: lkStr(row.title_path),
      p: lkRowPage(row.p),
      chapter: lkChapterKey(row.number_path)
    };
  };

  /** Zeilen der Lesesicht: ohne trace, in seq-Folge, mit Kapitel. */
  const lkReadingRows = function (lesefolge) {
    const units = lesefolge && Array.isArray(lesefolge.units) ? lesefolge.units : [];
    return units.filter(function (row) {
      return !!row && lkIsUnitId(row.id) && row.kind !== "trace";
    }).map(lkRow);
  };

  // Schreibweise der Wörter aus den Abschnittstiteln des Kapitels (»api« → »API«).
  const lkKnownWords = function (rows) {
    const known = {};
    rows.forEach(function (row) {
      row.title.split(/\s+/).forEach(function (word) {
        const low = word.toLowerCase();
        if (word && !known[low]) known[low] = word;
      });
    });
    return known;
  };

  // Abschnitt depth (ab 1) von title_path, in der Schreibweise der bekannten Titelwörter, erster Buchstabe groß.
  const lkPathPart = function (row, depth, known) {
    const head = (row.tp.split("/")[depth - 1] || "").trim();
    if (!head || head === lkFront) return "";
    const text = head.split(/\s+/).map(function (word) { return known[word.toLowerCase()] || word; }).join(" ");
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  // Titel eines Abschnitts ohne eigene Zeile (z. B. »7« mit erster Zeile 7.1, »4.2« vor 4.2.1): aus title_path der
  // ersten Zeile darunter. known: Schreibweise aus allen Titeln des Dokuments (»api« → »API«).
  const lkSectionTitle = function (rows, np, known) {
    const exact = rows.filter(function (row) { return row.np === np && row.title; })[0];
    if (exact) return exact.title;
    const below = rows.filter(function (row) { return row.np.indexOf(np + ".") === 0; })[0];
    return below ? lkPathPart(below, np.split(".").length, known || lkKnownWords(rows)) : "";
  };

  /** Kapitel in Leseordnung: {key, title, rows, known}; known ist die Schreibweise aus allen Titeln. */
  const lkChapters = function (rows) {
    const known = lkKnownWords(rows);
    const out = [];
    const byKey = {};
    rows.forEach(function (row) {
      if (!byKey[row.chapter]) {
        byKey[row.chapter] = { key: row.chapter, title: "", rows: [] };
        out.push(byKey[row.chapter]);
      }
      byKey[row.chapter].rows.push(row);
    });
    out.forEach(function (ch) {
      ch.known = known;
      ch.title = ch.key === lkFront ? "" : lkSectionTitle(ch.rows, ch.key, known);
    });
    return out;
  };

  const lkChapterIndex = function (list, key) {
    return list.findIndex(function (ch) { return ch.key === key; });
  };

  /** Einstieg ohne rc: erstes nummeriertes Kapitel, sonst das erste außer der Titelei, sonst das erste. */
  const lkContentChapter = function (list) {
    const numbered = list.findIndex(function (ch) { return /^\d+$/.test(ch.key); });
    if (numbered >= 0) return numbered;
    return Math.max(0, list.findIndex(function (ch) { return ch.key !== lkFront; }));
  };

  // Stämme mit Plattform-Suffix (s1.units: »SWS_Firewall@AUTOSAR-AP«, Ordner des PDF-Zwischenspeichers, wenn eine
  // Kennung in mehreren Plattformen mit verschiedenen Bytes vorkommt). Die Dokumentliste nennt die Plattform.
  // TC: Abnahmetests liegen im Ordner AUTOSAR/CLASSIC (dokumente-1207: die Dokumentliste nennt sie jetzt TC statt CLASSIC).
  const lkPlatformDirs = { AP: "AUTOSAR-AP", ADAPTIVE: "AUTOSAR-AP", CP: "AUTOSAR-CLASSIC", CLASSIC: "AUTOSAR-CLASSIC",
    TC: "AUTOSAR-CLASSIC", FO: "AUTOSAR-FOUNDATION", FOUNDATION: "AUTOSAR-FOUNDATION" };

  const lkPlatformDir = function (platform) {
    const key = lkStr(platform).toUpperCase();
    return Object.prototype.hasOwnProperty.call(lkPlatformDirs, key) ? lkPlatformDirs[key] : "";
  };

  /** Gehört eine Zeile der Dokumentliste (Stamm rowStem, Plattform) zum Lesefolge-Stamm stem (ggf. mit Suffix)? */
  const lkStemMatches = function (rowStem, platform, stem) {
    const at = lkStr(stem).indexOf("@");
    if (at < 0) return rowStem === stem;
    return rowStem === stem.slice(0, at) && lkPlatformDir(platform) === stem.slice(at + 1);
  };

  /** Kapitel und Lage der Einheit id; null, wenn sie in der Lesefolge fehlt. */
  const lkLocate = function (list, id) {
    for (let c = 0; c < list.length; c++) {
      const index = list[c].rows.findIndex(function (row) { return row.id === id; });
      if (index >= 0) return { chapter: c, index: index };
    }
    return null;
  };

  // number_path und seine Vorfahren: »4.2.1« → ["4", "4.2", "4.2.1"].
  const lkAncestors = function (np) {
    const parts = np.split(".");
    return parts.map(function (part, i) { return parts.slice(0, i + 1).join("."); });
  };

  /** Überschriften im Kapitel: an jedem Wechsel von number_path eine, fehlende Vorfahren (z. B. 4.2 vor 4.2.1)
   *  aus title_path ergänzt; Tiefe 1 … 4. */
  const lkHeadings = function (rows, key, known) {
    const out = [];
    const seen = {};
    const words = known || lkKnownWords(rows);
    rows.forEach(function (row, i) {
      if (!row.np) return;
      lkAncestors(row.np).forEach(function (np) {
        if (seen[np]) return;
        seen[np] = 1;
        out.push({ index: i, np: np, title: lkSectionTitle(rows, np, words), depth: Math.min(4, np.split(".").length) });
      });
    });
    return key === lkFront ? out : out.filter(function (h) { return h.np === key || h.np.indexOf(key + ".") === 0; });
  };

  const lkUnitKey = function (keys, stem, row) {
    if (!keys || row.p === null) return null;
    try { return keys.einheitenKey(stem, row.p, row.id); } catch (e) { return null; }
  };

  const lkReleaseRow = function (entry, release) {
    const rows = entry && Array.isArray(entry.rv) ? entry.rv : [];
    return rows.filter(function (row) { return !!row && row.r === release; })[0] || null;
  };

  /** Wortlaut der Einheit in diesem Release (rv/rt), sonst der allgemeine Text (Wortlaut.unitText). */
  const lkTextFor = function (entry, release, unitText) {
    const row = lkReleaseRow(entry, release);
    const texts = entry && Array.isArray(entry.rt) ? entry.rt : [];
    if (row && typeof texts[row.t] === "string") return texts[row.t];
    return unitText ? unitText(entry) : "";
  };

  const lkDescribes = function (entry, release) {
    if (entry.release === release) return true;
    return Array.isArray(entry.releases) && entry.releases.length === 1 && entry.releases[0] === release;
  };

  /** Seite im Release: aus rv, sonst aus der Einheit, wenn sie genau dieses Release beschreibt; sonst null. */
  const lkUnitPage = function (entry, release) {
    const row = lkReleaseRow(entry, release);
    if (row && lkPage(row.p)) return row.p;
    if (!entry || !lkDescribes(entry, release)) return null;
    return lkPage(entry.source_page) || lkPage(entry.page);
  };

  const lkTargetIn = function (target, release) {
    if (!target || !lkIsReqId(target.id)) return false;
    const rel = Array.isArray(target.rel) ? target.rel : [];
    return !rel.length || rel.indexOf(release) >= 0;
  };

  /** Geprüfte Anforderungskennungen der Einheit in diesem Release (targets). */
  const lkRequirementsOf = function (entry, release) {
    const out = [];
    (entry && Array.isArray(entry.targets) ? entry.targets : []).forEach(function (target) {
      if (lkTargetIn(target, release) && out.indexOf(target.id) < 0) out.push(target.id);
    });
    return out;
  };

  const lkParseSentenceRef = function (ref) {
    const m = lkRef.exec(String(ref || ""));
    return m ? { unit: m[1], n: Number(m[2]) } : null;
  };

  const lkDocMatches = function (doc, value, available) {
    if (!doc || available.indexOf(doc.release_folder) < 0) return false;
    return doc.release === value || doc.release_axis === value || doc.release_folder === value;
  };

  // Releasename der Lesefolge zu einem Wert aus URL, Datensatz oder Dokumentliste: exakt, sonst über
  // release_folder/release/release_axis der Dokumentliste desselben Stamms.
  const lkResolveRelease = function (value, available, docs) {
    if (!value) return "";
    if (available.indexOf(value) >= 0) return value;
    const hit = docs.filter(function (doc) { return lkDocMatches(doc, value, available); })[0];
    return hit ? hit.release_folder : "";
  };

  const lkHasRelease = function (s, release) {
    return Array.isArray(s.rel) && s.rel.indexOf(release) >= 0;
  };

  const lkConstitutive = function (s, release) {
    if (!s || s.role !== "constitutive") return false;
    if (!lkIsUnitId(s.id) || !lkStr(s.doc)) return false;
    return lkHasRelease(s, release);
  };

  const lkByPage = function (a, b) {
    const pa = lkPage(a.p) || 1e9, pb = lkPage(b.p) || 1e9;
    if (pa !== pb) return pa - pb;
    return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
  };

  const lkVersionMeta = function (record, release) {
    const hit = (record.versions || []).filter(function (v) { return !!v && v.release === release; }).pop();
    return (hit && hit.meta) || {};
  };

  const lkStem = function (keys, doc) {
    try { return keys.canonicalDoc(doc); } catch (e) { return ""; }
  };

  /** Fundstelle einer Anforderung im Release: konstitutive Einheit, kein Ausweichen auf ein anderes Release. */
  const lkDocumentPlace = function (record, release, keys) {
    const evidence = (record && record.evidence) || {};
    const snippets = Array.isArray(evidence.snippets) ? evidence.snippets : [];
    const hits = snippets.filter(function (s) { return lkConstitutive(s, release); }).sort(lkByPage);
    if (!hits.length) return { gap: "doc_unit" };
    const stem = lkStem(keys, hits[0].doc);
    if (!stem) return { gap: "doc_stem" };
    const meta = lkVersionMeta(record, release);
    return {
      unit: hits[0].id,
      doc: hits[0].doc,
      stem: stem,
      release: release,
      page: lkPage(meta.page) || lkPage(meta.source_page) || lkPage(hits[0].p),
      section: lkStr(meta.section)
    };
  };

  const lkPlaceComplete = function (place) {
    return !!place && lkIsUnitId(place.unit) && !!place.stem && !!place.release;
  };

  /** Link in die Lesesicht (relativ zum Sprachverzeichnis, wie versions.html). */
  const lkReadingHref = function (place, reqId) {
    if (!lkPlaceComplete(place)) return "";
    const href = "versions.html?tab=doc&rd=" + encodeURIComponent(place.stem) + "&hr=" + encodeURIComponent(place.release) +
      "&hn=" + encodeURIComponent(place.unit);
    return lkIsReqId(reqId) ? href + "&hq=" + encodeURIComponent(reqId) : href;
  };

  const lkUnitHref = function (place) {
    return place && lkIsUnitId(place.unit) ? "versions.html?tab=snip&sid=" + encodeURIComponent(place.unit) : "";
  };

  const lkDocumentHref = function (place, reqId) {
    return lkDocLinkMode === "read" ? lkReadingHref(place, reqId) : lkUnitHref(place);
  };

  const lkApi = {
    FRONT: lkFront,
    DOC_LINK_MODE: lkDocLinkMode,
    sentenceRanges: lkSentenceRanges,
    sentences: lkSentences,
    displayRanges: lkDisplayRanges,
    displaySentences: lkDisplaySentences,
    rowBreaksFor: lkRowBreaksFor,
    withRowBreaks: lkWithRowBreaks,
    tableCells: lkTableCells,
    sameKey: lkSameKey,
    leadingRequirement: lkLeadingRequirement,
    releaseCandidates: lkReleaseCandidates,
    findSentence: lkFindSentence,
    findRequirement: lkFindRequirement,
    rowKey: lkRowKey,
    findRow: lkFindRow,
    requirementSpan: lkRequirementSpan,
    pieces: lkPieces,
    chapterKey: lkChapterKey,
    readingRows: lkReadingRows,
    chapters: lkChapters,
    chapterIndex: lkChapterIndex,
    contentChapter: lkContentChapter,
    platformDir: lkPlatformDir,
    stemMatches: lkStemMatches,
    chapterTitle: lkSectionTitle,
    locate: lkLocate,
    headings: lkHeadings,
    unitKey: lkUnitKey,
    textFor: lkTextFor,
    unitPage: lkUnitPage,
    requirementsOf: lkRequirementsOf,
    parseSentenceRef: lkParseSentenceRef,
    resolveRelease: lkResolveRelease,
    documentPlace: lkDocumentPlace,
    readingHref: lkReadingHref,
    unitHref: lkUnitHref,
    documentHref: lkDocumentHref,
    isUnitId: lkIsUnitId,
    isRequirementId: lkIsReqId
  };
  if (typeof module === "object" && module && module.exports) module.exports = lkApi;
  if (typeof globalThis !== "undefined") globalThis.LesesichtKern = lkApi;
}
