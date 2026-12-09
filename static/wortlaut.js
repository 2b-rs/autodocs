/*
 * wortlaut.js — Auflösung von Wortlaut-Verweisen (K-ABLG-10b).
 *
 * Dieselbe Semantik wie _src/tools/wortlaut.py (resolve, resolve_unit):
 * Versatz und Länge zählen Unicode-Codepunkte, nicht UTF-16-Einheiten.
 * Ein fehlender Schlüssel, ein Zyklus, ein zu kurzes Ziel und ein ungültiger
 * Edit sind eine benannte Lücke (WortlautLuecke), nie eine leere Zeichenkette.
 * Stücklisten, überlappende Vorwärtskopie, Leerraumedits, JSON-Zeiger und
 * TPS-Basen, die selbst Verweise sind, werden wie in Python aufgelöst.
 *
 * Eine Seite öffnet jede Familie höchstens einmal (KShard.open). Gleichzeitige
 * Abrufe desselben Pakets teilt kshard.js. Aufgelöst wird nur, was der Aufrufer
 * verlangt (resolveVersion je gezeigter Fassung, resolveUnit je gezeigter Einheit).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.Wortlaut = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var NAMED = { text: 1, caption: 1, inner_text: 1, context: 1 };
  // Exakt dieselbe Leerraumklasse wie Python \s / str.isspace / str.strip
  // (U+0085 und U+001C-U+001F einbegriffen, U+FEFF ausgenommen).
  var WS_CHAR = "[\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
  var SOFT = new RegExp("\\u00ad" + WS_CHAR + "*", "g");
  var HYPHEN = /(?<=[\p{L}\p{N}_])-[ \t]*\n[ \t]*(?=[\p{L}\p{N}_])/gu;
  var WS = new RegExp(WS_CHAR + "+", "g");
  var WS_TRIM = new RegExp("^" + WS_CHAR + "+|" + WS_CHAR + "+$", "g");
  var NL = /\r\n|\r/g;
  var pages = Object.create(null);

  function Luecke(message, gap) {
    var err = new Error(message);
    err.gap = gap || "wortlaut";
    err.luecke = true;
    return err;
  }

  function isLuecke(err) {
    return !!(err && err.luecke);
  }

  function wrapGet(err, key) {
    if (err && err.name === "AbortError") return err;
    if (isLuecke(err)) return err;
    var gap = err && typeof err.gap === "string" ? err.gap : "wortlaut";
    var suffix = err && err.gap ? " (" + err.gap + ")" : "";
    var wrapped = Luecke("Daten fehlen: Wortlaut " + key + suffix, gap);
    if (err && err.network) wrapped.network = true;
    return wrapped;
  }

  function isInt(value) {
    return typeof value === "number" && isFinite(value) && Math.floor(value) === value;
  }

  function isDigits(text) {
    return typeof text === "string" && text !== "" && /^\d+$/.test(text);
  }

  function hasSurrogate(text) {
    var i, code;
    for (i = 0; i < text.length; i++) {
      code = text.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDFFF) return true;
    }
    return false;
  }

  function cpLen(text) {
    if (typeof text !== "string" || text === "") return 0;
    if (!hasSurrogate(text)) return text.length;
    return Array.from(text).length;
  }

  function cpSlice(text, start, end) {
    if (typeof text !== "string") return "";
    if (end === undefined) end = cpLen(text);
    if (!hasSurrogate(text)) return text.slice(start, end);
    return Array.from(text).slice(start, end).join("");
  }

  function isAscii(text) {
    var i;
    for (i = 0; i < text.length; i++) if (text.charCodeAt(i) > 127) return false;
    return true;
  }

  function pyStrip(text) {
    return text.replace(WS_TRIM, "");
  }

  // Dieselbe Normalform wie redundancy_check.normalize (NFC, weiche Trennung,
  // Trennstrich am Zeilenende, Leerraumfaltung).
  function normalize(text) {
    if (!text) return "";
    if (
      isAscii(text) &&
      text.indexOf("\n") < 0 &&
      text.indexOf("\r") < 0 &&
      text.indexOf("\t") < 0 &&
      text.indexOf("\f") < 0 &&
      text.indexOf("\v") < 0 &&
      text.indexOf("  ") < 0
    ) {
      if (text.charAt(0) === " " || text.charAt(text.length - 1) === " ") return pyStrip(text);
      return text;
    }
    text = text.normalize("NFC");
    if (text.indexOf("\u00ad") >= 0) text = text.replace(SOFT, "");
    if (text.indexOf("\r") >= 0 || text.indexOf("\n") >= 0) {
      text = text.replace(NL, "\n").replace(HYPHEN, "");
    }
    return pyStrip(text.replace(WS, " "));
  }

  function isPointer(slot) {
    if (typeof slot !== "string" || slot.charAt(0) !== "/" || slot === "/") return false;
    var parts = slot.split("/").slice(1);
    var i;
    for (i = 0; i < parts.length; i++) if (parts[i] === "") return false;
    return true;
  }

  function isSlotAddr(slot) {
    if (isInt(slot) && slot >= 0) return true;
    if (typeof slot === "string" && NAMED[slot] === 1) return true;
    if (slot === "ai.description_en") return true;
    if (typeof slot === "string" && slot.indexOf("deltas.") === 0) {
      var parts = slot.split(".");
      return parts.length === 3 && isDigits(parts[1]) && parts[2] !== "";
    }
    return isPointer(slot);
  }

  function isEdit(value) {
    if (!Array.isArray(value) || value.length !== 3) return false;
    if (!isInt(value[0]) || value[0] < 0) return false;
    if (!isInt(value[1]) || value[1] < 0) return false;
    return typeof value[2] === "string";
  }

  function isRef(value) {
    if (!Array.isArray(value) || (value.length !== 4 && value.length !== 5)) return false;
    var key = value[0], slot = value[1], start = value[2], length = value[3];
    if (typeof key !== "string" || key.indexOf("/") < 0) return false;
    if (!isSlotAddr(slot)) return false;
    if (!isInt(start) || start < 0 || !isInt(length) || length < 0) return false;
    if (value.length === 5) {
      var edits = value[4];
      if (!Array.isArray(edits)) return false;
      var i;
      for (i = 0; i < edits.length; i++) if (!isEdit(edits[i])) return false;
    }
    return true;
  }

  function isPieces(value) {
    if (!Array.isArray(value) || isRef(value)) return false;
    var i, piece;
    for (i = 0; i < value.length; i++) {
      piece = value[i];
      if (typeof piece !== "string" && !isRef(piece)) return false;
    }
    return true;
  }

  function pointerTokens(slot) {
    var raw = slot.split("/").slice(1);
    var out = [];
    var i;
    for (i = 0; i < raw.length; i++) out.push(raw[i].replace(/~1/g, "/").replace(/~0/g, "~"));
    return out;
  }

  function pointerSlot(parts) {
    var out = "";
    var i, token;
    for (i = 0; i < parts.length; i++) {
      token = parts[i].replace(/~/g, "~0").replace(/\//g, "~1");
      out += "/" + token;
    }
    return out;
  }

  function canonicalSlot(parts) {
    if (parts.length === 2 && parts[0] === "rt" && isDigits(parts[1])) return Number(parts[1]);
    if (parts.length === 1 && NAMED[parts[0]] === 1) return parts[0];
    if (parts.length === 2 && parts[0] === "ai" && parts[1] === "description_en") return "ai.description_en";
    if (parts.length === 3 && parts[0] === "deltas" && isDigits(parts[1]) && parts[2].indexOf(".") < 0) {
      return "deltas." + parts[1] + "." + parts[2];
    }
    return null;
  }

  function dig(node, parts) {
    var i, token, index;
    for (i = 0; i < parts.length; i++) {
      token = parts[i];
      if (node && typeof node === "object" && !Array.isArray(node) && Object.prototype.hasOwnProperty.call(node, token)) {
        node = node[token];
        continue;
      }
      if (Array.isArray(node) && token !== "" && String(Number(token)) === token) {
        index = Number(token);
        if (index >= 0 && index < node.length) {
          node = node[index];
          continue;
        }
      }
      return undefined;
    }
    return node;
  }

  function rawSlot(entry, slot) {
    if (isInt(slot)) {
      var rt = entry.rt;
      if (!Array.isArray(rt) || slot < 0 || slot >= rt.length) throw Luecke("Daten fehlen: Slot " + slot);
      return rt[slot];
    }
    if (typeof slot === "string" && NAMED[slot] === 1) {
      if (!Object.prototype.hasOwnProperty.call(entry, slot)) throw Luecke("Daten fehlen: Slot " + slot);
      return entry[slot];
    }
    if (slot === "ai.description_en") {
      var ai = entry.ai;
      if (!ai || typeof ai !== "object" || !Object.prototype.hasOwnProperty.call(ai, "description_en")) {
        throw Luecke("Daten fehlen: Slot ai.description_en");
      }
      return ai.description_en;
    }
    if (typeof slot === "string" && slot.indexOf("deltas.") === 0) {
      var bits = slot.split(".");
      var deltas = entry.deltas;
      var index = Number(bits[1]);
      if (!Array.isArray(deltas) || index < 0 || index >= deltas.length) throw Luecke("Daten fehlen: Slot " + slot);
      var row = deltas[index];
      if (!row || typeof row !== "object" || !Object.prototype.hasOwnProperty.call(row, bits[2])) {
        throw Luecke("Daten fehlen: Slot " + slot);
      }
      return row[bits[2]];
    }
    if (isPointer(slot)) {
      var found = dig(entry, pointerTokens(slot));
      if (found === undefined) throw Luecke("Daten fehlen: Slot " + slot);
      return found;
    }
    throw Luecke("Daten fehlen: Slot " + JSON.stringify(slot));
  }

  function setSlot(entry, slot, value) {
    if (isInt(slot)) {
      entry.rt[slot] = value;
      return;
    }
    if (typeof slot === "string" && NAMED[slot] === 1) {
      entry[slot] = value;
      return;
    }
    if (slot === "ai.description_en") {
      entry.ai.description_en = value;
      return;
    }
    if (typeof slot === "string" && slot.indexOf("deltas.") === 0) {
      var bits = slot.split(".");
      entry.deltas[Number(bits[1])][bits[2]] = value;
      return;
    }
    if (isPointer(slot)) {
      var parts = pointerTokens(slot);
      var parent = dig(entry, parts.slice(0, -1));
      var token = parts[parts.length - 1];
      if (!parent) throw Luecke("Daten fehlen: Slot " + slot);
      if (!Array.isArray(parent) && Object.prototype.hasOwnProperty.call(parent, token)) {
        parent[token] = value;
        return;
      }
      if (Array.isArray(parent) && token !== "" && String(Number(token)) === token) {
        var index = Number(token);
        if (index >= 0 && index < parent.length) {
          parent[index] = value;
          return;
        }
      }
      throw Luecke("Daten fehlen: Slot " + slot);
    }
    throw Luecke("Daten fehlen: Slot " + JSON.stringify(slot));
  }

  function isSlotValue(value) {
    return typeof value === "string" || isPieces(value) || isRef(value);
  }

  function slotAddresses(entry) {
    var found = [];
    var rt = entry.rt;
    var i, name, value, ai, deltas, row, field, extras;
    if (Array.isArray(rt)) {
      for (i = 0; i < rt.length; i++) found.push(i);
    }
    for (name in NAMED) {
      if (!Object.prototype.hasOwnProperty.call(entry, name)) continue;
      value = entry[name];
      if (isSlotValue(value)) found.push(name);
    }
    ai = entry.ai;
    if (ai && typeof ai === "object") {
      value = ai.description_en;
      if (isSlotValue(value)) found.push("ai.description_en");
    }
    deltas = entry.deltas;
    if (Array.isArray(deltas)) {
      for (i = 0; i < deltas.length; i++) {
        row = deltas[i];
        if (!row || typeof row !== "object" || Array.isArray(row)) continue;
        for (field in row) {
          if (!Object.prototype.hasOwnProperty.call(row, field) || field.indexOf(".") >= 0) continue;
          value = row[field];
          if (isSlotValue(value)) found.push("deltas." + i + "." + field);
        }
      }
    }
    extras = [];
    function consider(parts) {
      if (!parts.length || canonicalSlot(parts) !== null) return;
      extras.push(pointerSlot(parts));
    }
    function walk(node, parts) {
      var key, index;
      if (node && typeof node === "object" && !Array.isArray(node)) {
        for (key in node) {
          if (Object.prototype.hasOwnProperty.call(node, key)) walk(node[key], parts.concat([key]));
        }
        return;
      }
      if (Array.isArray(node)) {
        if (isRef(node) || (isPieces(node) && node.some(isRef))) {
          consider(parts);
          return;
        }
        for (index = 0; index < node.length; index++) walk(node[index], parts.concat([String(index)]));
        return;
      }
      if (typeof node === "string") consider(parts);
    }
    walk(entry, []);
    extras.sort();
    return found.concat(extras);
  }

  function applyWsEdits(text, edits) {
    if (!edits || !edits.length) return text;
    var parts = [];
    var srcAt = 0;
    var outAt = 0;
    var i, edit, pos, length, repl, gap, old;
    for (i = 0; i < edits.length; i++) {
      edit = edits[i];
      if (!isEdit(edit)) throw Luecke("Daten fehlen: Leerraumedit " + JSON.stringify(edit));
      pos = edit[0];
      length = edit[1];
      repl = edit[2];
      if (pos < outAt) throw Luecke("Daten fehlen: Leerraumedit ausserhalb");
      gap = pos - outAt;
      if (srcAt + gap + length > cpLen(text)) throw Luecke("Daten fehlen: Leerraumedit ausserhalb");
      old = cpSlice(text, srcAt + gap, srcAt + gap + length);
      if (normalize(old) !== normalize(repl)) throw Luecke("Daten fehlen: Edit ist keine reine Kodierung");
      parts.push(cpSlice(text, srcAt, srcAt + gap));
      parts.push(repl);
      srcAt += gap + length;
      outAt = pos + cpLen(repl);
    }
    parts.push(cpSlice(text, srcAt));
    return parts.join("");
  }

  function copySpan(text, start, length, end) {
    if (end === undefined || end === null) end = cpLen(text);
    if (start < 0 || length < 0 || start > end) throw Luecke("Daten fehlen: Verweis ausserhalb");
    if (start + length <= end) return cpSlice(text, start, start + length);
    if (start === end) throw Luecke("Daten fehlen: Verweis ausserhalb");
    var period = cpSlice(text, start, end);
    var plen = cpLen(period);
    var copies = Math.floor(length / plen);
    var tail = length % plen;
    return period.repeat(copies) + cpSlice(period, 0, tail);
  }

  function markerOf(key, slot) {
    return key + "\0" + JSON.stringify(slot);
  }

  function FamilyView(family, key, entry) {
    this.family = family;
    this.key = key;
    this.entry = entry;
  }
  FamilyView.prototype.get = function (key) {
    return this.key != null && key === this.key ? this.entry : lookup(this.family, key);
  };

  // Eine Auflösung merkt sich je Schlüssel den gelesenen Eintrag (als Zusage, also auch während des Abrufs) und
  // je Adresse den vollen Text. Einträge werden nur gelesen, nie verändert.
  function Resolution(family) {
    this.family = family;
    this.texts = Object.create(null);
    this.entries = Object.create(null);
  }
  Resolution.prototype.entry = function (key) {
    if (!Object.prototype.hasOwnProperty.call(this.entries, key)) this.entries[key] = readEntry(this.family, key);
    return this.entries[key];
  };

  function resolutionOf(family) {
    return family instanceof Resolution ? family : new Resolution(family);
  }

  // Eintrag einer Familie: ein Objekt mit get(key) (Wert oder Zusage) oder ein Wörterbuch.
  function lookup(family, key) {
    if (family && typeof family.get === "function") return family.get(key);
    if (family && Object.prototype.hasOwnProperty.call(family, key)) return family[key];
    return undefined;
  }

  function parseEntry(text, key) {
    var parsed;
    try { parsed = JSON.parse(text); } catch (err) {
      throw Luecke("Daten fehlen: Wortlaut " + key + " ist kein JSON");
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw Luecke("Daten fehlen: Wortlaut " + key + " ist kein Objekt");
    }
    return parsed;
  }

  // Ein Eintrag ist ein Objekt, JSON-Text oder UTF-8-Bytes mit JSON.
  async function readEntry(family, key) {
    var value;
    try { value = await lookup(family, key); } catch (err) { throw wrapGet(err, key); }
    var bytes = typeof Uint8Array !== "undefined" && value instanceof Uint8Array;
    if (value && typeof value === "object" && !Array.isArray(value) && !bytes) return value;
    if (typeof value === "string") return parseEntry(value, key);
    if (!bytes) throw Luecke("Daten fehlen: Wortlaut " + key);
    var text;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(value); } catch (err) {
      throw Luecke("Daten fehlen: Wortlaut " + key + " ist kein JSON");
    }
    return parseEntry(text, key);
  }

  // Pfad der gerade aufgelösten Adressen (Zyklusprüfung). Unveränderlich, damit parallel aufgelöste Stücke
  // je ihren eigenen Pfad tragen.
  function onPath(path, marker) {
    for (var at = path; at; at = at.up) if (at.marker === marker) return true;
    return false;
  }

  // Länge, die ein Verweis liefert, ohne ihn aufzulösen: Länge plus Längenänderung seiner Leerraumedits.
  function refLen(ref) {
    var n = ref[3];
    var i;
    if (ref.length === 5) for (i = 0; i < ref[4].length; i++) n += cpLen(ref[4][i][2]) - ref[4][i][1];
    return n;
  }

  function pieceLen(piece) {
    if (typeof piece === "string") return cpLen(piece);
    if (!isRef(piece)) throw Luecke("Daten fehlen: Stueck " + JSON.stringify(piece));
    return refLen(piece);
  }

  // Alle Zusagen abwarten; die erste Lücke in Stückreihenfolge gewinnt (wie bei der Auflösung nacheinander).
  async function inOrder(jobs) {
    return (await Promise.allSettled(jobs)).map(function (one) {
      if (one.status === "rejected") throw one.reason;
      return one.value;
    });
  }

  // Stück für Stück nur der Bereich [a, b) (Codepunkte) einer Stückliste. Stücke außerhalb werden nicht gelesen,
  // ein Verweis liest von seinem Ziel nur den Ausschnitt, den er liefert. Dasselbe Ergebnis wie die volle
  // Auflösung, aber ohne die transitive Hülle aller Ziele (N1: eine KI-Beschreibung mit 5 Verweisen las sonst
  // 3.216 Adressen in 138 Paketen). Unabhängige Stücke laufen parallel.
  function piecesRange(pieces, key, slot, a, b, res, path) {
    var jobs = [];
    var off = 0;
    var i, piece, n, lo, hi;
    for (i = 0; i < pieces.length && off < b; i++) {
      piece = pieces[i];
      n = pieceLen(piece);
      lo = Math.max(a, off);
      hi = Math.min(b, off + n);
      if (lo < hi) {
        if (typeof piece === "string") jobs.push(cpSlice(piece, lo - off, hi - off));
        else if (piece[0] === key && JSON.stringify(piece[1]) === JSON.stringify(slot)) {
          jobs.push(selfRange(pieces, piece, off, lo - off, hi - off, key, slot, res, path));
        } else jobs.push(refRange(piece, lo - off, hi - off, res, path));
      }
      off += n;
    }
    return inOrder(jobs).then(function (parts) { return parts.join(""); });
  }

  // Vorwärtskopie aus dem eigenen Präfix (Stück an Versatz size): Quelle [start, min(size, start + length)),
  // bei Überlappung periodisch fortgesetzt, dann die Leerraumedits; davon [lo, hi).
  async function selfRange(pieces, piece, size, lo, hi, key, slot, res, path) {
    var start = piece[2];
    var length = piece[3];
    if (start > size || (start === size && length)) throw Luecke("Daten fehlen: Verweis ausserhalb " + piece[0]);
    var stop = Math.min(size, start + length);
    var plain = piece.length !== 5 || !piece[4].length;
    if (plain && stop === start + length) return piecesRange(pieces, key, slot, start + lo, start + hi, res, path);
    var sliced = start === stop ? "" : await piecesRange(pieces, key, slot, start, stop, res, path);
    if (start !== stop && stop < start + length) sliced = copySpan(sliced, 0, length);
    if (piece.length === 5) sliced = applyWsEdits(sliced, piece[4]);
    return cpSlice(sliced, lo, hi);
  }

  // [lo, hi) dessen, was der Verweis liefert. Mit Leerraumedits wird sein ganzer Ausschnitt gebraucht.
  async function refRange(ref, lo, hi, res, path) {
    if (ref.length === 5 && ref[4].length) return cpSlice(await sliceRef(ref, res, path), lo, hi);
    var got = await addressSpan(ref[0], ref[1], ref[2] + lo, ref[2] + hi, res, path);
    if (ref[2] + ref[3] > got.len) throw Luecke("Daten fehlen: Verweis ausserhalb " + ref[0]);
    return got.text;
  }

  function textSpan(text, a, b) {
    var len = cpLen(text);
    return { text: cpSlice(text, Math.min(a, len), Math.min(b, len)), len: len };
  }

  // Bereich [a, b) einer Adresse und ihre volle Länge. Der volle Text wird gemerkt.
  async function addressSpan(key, slot, a, b, res, path) {
    var marker = markerOf(key, slot);
    if (onPath(path, marker)) throw Luecke("Daten fehlen: Zyklus " + key + " Slot " + JSON.stringify(slot));
    if (Object.prototype.hasOwnProperty.call(res.texts, marker)) return textSpan(res.texts[marker], a, b);
    var value = rawSlot(await res.entry(key), slot);
    if (typeof value === "string") return textSpan(value, a, b);
    if (!Array.isArray(value)) throw Luecke("Daten fehlen: Slot " + JSON.stringify(slot));
    var len = isRef(value) ? refLen(value) : value.reduce(function (sum, piece) { return sum + pieceLen(piece); }, 0);
    var end = Math.min(b, len);
    if (a >= end) return { text: "", len: len };
    var inner = { marker: marker, up: path };
    var text = isRef(value) ? await refRange(value, a, end, res, inner) : await piecesRange(value, key, slot, a, end, res, inner);
    if (a === 0 && end === len) res.texts[marker] = text;
    return { text: text, len: len };
  }

  async function resolveAddress(key, slot, family, path) {
    var res = resolutionOf(family);
    return (await addressSpan(key, slot, 0, Infinity, res, path || null)).text;
  }

  async function sliceRef(ref, family, path) {
    var res = resolutionOf(family);
    var got = await addressSpan(ref[0], ref[1], ref[2], ref[2] + ref[3], res, path || null);
    if (ref[2] + ref[3] > got.len) throw Luecke("Daten fehlen: Verweis ausserhalb " + ref[0]);
    var sliced = got.text;
    if (ref.length === 5) sliced = applyWsEdits(sliced, ref[4]);
    return sliced;
  }

  // Gespeicherte Verweise eines Baums auflösen, Feld für Feld in Reihenfolge. In einem Datensatz (record) wird ein
  // Verweis im Feld w zu content; in einer Einheit ersetzt jeder Verweis sich selbst.
  async function expandNode(value, family, path, record) {
    if (isRef(value)) return sliceRef(value, family, path);
    var i;
    if (Array.isArray(value)) {
      var out = [];
      for (i = 0; i < value.length; i++) out.push(await expandNode(value[i], family, path, record));
      return out;
    }
    if (!value || typeof value !== "object") return value;
    var keys = Object.keys(value);
    for (i = 0; i < keys.length; i++) {
      if (record && keys[i] === "w" && isRef(value.w)) {
        value.content = await sliceRef(value.w, family, path);
        delete value.w;
      } else value[keys[i]] = await expandNode(value[keys[i]], family, path, record);
    }
    return value;
  }

  function keyOf(entry, family) {
    if (!family || typeof family.get === "function" || typeof family !== "object") return null;
    var key, ident, suffix, hits;
    for (key in family) {
      if (Object.prototype.hasOwnProperty.call(family, key) && family[key] === entry) return key;
    }
    ident = entry.id;
    if (typeof ident !== "string" || !ident) return null;
    suffix = "/" + ident;
    hits = [];
    for (key in family) {
      if (!Object.prototype.hasOwnProperty.call(family, key)) continue;
      if (typeof key === "string" && key.slice(-suffix.length) === suffix && family[key] && family[key].id === ident) hits.push(key);
    }
    return hits.length === 1 ? hits[0] : null;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  // Alle Slots der Einheit parallel; eine Lücke meldet der erste betroffene Slot in Slotreihenfolge.
  async function resolveUnit(entry, family, key) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw Luecke("Daten fehlen: Einheit ist kein Objekt");
    var out = clone(entry);
    if (key === undefined) key = null;
    if (key === null) key = keyOf(entry, family);
    var view = new FamilyView(family, key, out);
    var resolution = new Resolution(view);
    // Plan wie die Auflösung nacheinander (wortlaut.py): ein Slot gilt nach dem Ersetzen der vorigen. Eine
    // Lücke im Plan (etwa ein Zeiger in einen schon ersetzten Slot) kommt nach den Lücken der Slots davor.
    var sim = clone(out);
    var slots = slotAddresses(out);
    var plan = [];
    var stop = null;
    var i, slot, value;
    for (i = 0; i < slots.length; i++) {
      slot = slots[i];
      try { value = rawSlot(sim, slot); } catch (err) { stop = err; break; }
      if (typeof value === "string") continue;
      if (key === null) {
        stop = Luecke("Daten fehlen: Schlüssel der Einheit (Slot " + JSON.stringify(slot) + ")");
        break;
      }
      plan.push(slot);
      setSlot(sim, slot, "");
    }
    var texts = await inOrder(plan.map(function (one) { return resolveAddress(key, one, resolution, null); }));
    if (stop) throw stop;
    plan.forEach(function (one, n) { setSlot(out, one, texts[n]); });
    await expandNode(out, resolution, null, false);
    return out;
  }

  async function resolve(record, family) {
    if (!record || typeof record !== "object" || Array.isArray(record)) throw Luecke("Daten fehlen: Datensatz ist kein Objekt");
    var out = clone(record);
    await expandNode(out, resolutionOf(family), null, true);
    return out;
  }

  function joinRoot(root) {
    var base = String(root || "");
    if (base && base.charAt(base.length - 1) !== "/") base += "/";
    return base;
  }

  function page(root, options) {
    var opts = options || {};
    if (opts.page) return opts.page;
    var base = joinRoot(root);
    var id = base + "\0" + (opts.fetch ? "fetch" : "");
    if (!pages[id] || (opts.fetch && pages[id].fetch !== opts.fetch)) {
      pages[id] = { root: base, fetch: opts.fetch || null, families: Object.create(null), signal: opts.signal };
    }
    return pages[id];
  }

  function resetPages() {
    pages = Object.create(null);
  }

  function kshardApi(ctx) {
    var ks = ctx.kshard || (typeof globalThis !== "undefined" ? globalThis.KShard : null);
    if (!ks || typeof ks.open !== "function") throw Luecke("Daten fehlen: kshard.js", "kshard.js");
    return ks;
  }

  // Nur die Einheiten-Familie hält viele entpackte Pakete (bis UNIT_PACK_BYTES, kshard.js packBytes): eine Ansicht
  // (Schaubild mit Reihe und KI-Beschreibung) liest dort bis zu 30 Pakete und keines zweimal (N1). Datensätze und
  // Route bleiben bei 8 Paketen (Speicher auf Mobilgeräten).
  var UNIT_PACK_BYTES = 96 * 1024 * 1024;
  function family(ctx, name) {
    if (ctx.families[name]) return ctx.families[name];
    var rel = name === "data" ? "versions/data/" : name === "route" ? "versions/route/" : "versions/einheiten/";
    var options = rel === "versions/einheiten/" ? { packBytes: UNIT_PACK_BYTES } : {};
    if (ctx.fetch) options.fetch = ctx.fetch;
    var opened = kshardApi(ctx).open(ctx.root + rel, options);
    ctx.families[name] = opened;
    return opened;
  }

  function dictFamily(opened) {
    if (!opened || typeof opened.getText !== "function") return opened;
    return {
      get: function (key) {
        return opened.getText(key).then(function (text) { return parseEntry(text, key); });
      }
    };
  }

  // Gelesene Einträge der Einheiten-Familie je Seite, geteilt von allen Auflösungen dieser Seite (Einheit,
  // Mitglieder ihrer Reihe, Fassungen eines Datensatzes). Höchstens ENTRY_CACHE Einträge, der älteste weicht
  // zuerst; eine Lücke bleibt nicht im Speicher. Die Einträge werden nur gelesen (resolveUnit klont).
  var ENTRY_CACHE = 2048;
  function unitsFamily(ctx) {
    if (ctx.units) return ctx.units;
    var plain = dictFamily(family(ctx, "einheiten"));
    var memo = new Map();
    ctx.units = {
      get: function (key) {
        var pending = memo.get(key) || Promise.resolve().then(function () { return plain.get(key); });
        memo.delete(key);
        memo.set(key, pending);
        pending.then(undefined, function () { if (memo.get(key) === pending) memo.delete(key); });
        while (memo.size > ENTRY_CACHE) memo.delete(memo.keys().next().value);
        return pending;
      }
    };
    return ctx.units;
  }

  async function resolveVersion(version, ctx) {
    if (!version || typeof version !== "object" || Array.isArray(version)) throw Luecke("Daten fehlen: Fassung ist kein Objekt");
    if (typeof version.content === "string" && !isRef(version.w)) return version;
    if (!isRef(version.w)) {
      if (version.w != null) throw Luecke("Daten fehlen: Verweis " + JSON.stringify(version.w));
      return version;
    }
    var units = unitsFamily(ctx);
    try {
      version.content = await sliceRef(version.w, new Resolution(units), null);
      delete version.w;
      if (Object.prototype.hasOwnProperty.call(version, "wortlautGap")) delete version.wortlautGap;
      return version;
    } catch (err) {
      if (Object.prototype.hasOwnProperty.call(version, "content")) delete version.content;
      version.wortlautGap = err && err.message ? err.message : "Daten fehlen: Wortlaut";
      throw isLuecke(err) ? err : Luecke(version.wortlautGap);
    }
  }

  async function resolveRecord(record, ctx) {
    if (!record || typeof record !== "object" || Array.isArray(record)) throw Luecke("Daten fehlen: Datensatz ist kein Objekt");
    return resolve(record, unitsFamily(ctx));
  }

  async function loadUnit(ctx, key) {
    var units = unitsFamily(ctx);
    var entry;
    try { entry = await units.get(key); } catch (err) { throw wrapGet(err, key); }
    return { key: key, entry: await resolveUnit(entry, units, key) };
  }

  function expandRouteKey(id, target) {
    if (typeof target !== "string" || !target) return "";
    var parts = target.split("/");
    if (parts.length === 2 && parts[0] && parts[1]) return target + "/" + id;
    if (parts.length === 3 && parts[0] && parts[1] && parts[2]) return target;
    return "";
  }

  async function unitById(root, id, ctx) {
    if (typeof id !== "string" || !id) throw Luecke("Daten fehlen: Kennung", "missing");
    ctx = ctx || page(root);
    var route = family(ctx, "route");
    var rawKey;
    try { rawKey = await route.getText(id); } catch (err) {
      throw wrapGet(err, id);
    }
    var key = expandRouteKey(id, rawKey);
    if (!key) throw Luecke("Daten fehlen: Route " + id, "missing");
    var loaded = await loadUnit(ctx, key);
    return { id: id, key: loaded.key, entry: loaded.entry };
  }

  function keysApi() {
    var keys = typeof globalThis !== "undefined" ? globalThis.BundleKeys : null;
    if (!keys || typeof keys.einheitenKey !== "function") throw Luecke("Daten fehlen: bundle-keys.js", "bundle-keys.js");
    return keys;
  }

  function pageNumber(value) {
    if (typeof value === "number" && isInt(value)) return value;
    if (typeof value === "string" && value !== "" && String(Number(value)) === value) return Number(value);
    return null;
  }

  function memberKey(item) {
    if (!item || typeof item !== "object") return null;
    if (typeof item.key === "string" && item.key) return item.key;
    var pageNo = pageNumber(item.page != null ? item.page : item.source_page);
    var doc = item.doc || item.source_document || item._inventory_doc;
    if (pageNo === null || typeof item.id !== "string" || !item.id) return null;
    if (typeof doc !== "string") return null;
    return keysApi().einheitenKey(doc, pageNo, item.id);
  }

  async function unitDetail(spec, ctx) {
    ctx = ctx || page(spec.root || "");
    var key = memberKey(spec);
    var unit = key ? await loadUnit(ctx, key) : await unitById(ctx.root, spec.id, ctx);
    if (key && unit.entry.id !== spec.id) throw Luecke("Daten fehlen: Einheit " + spec.id, "missing");
    return { key: unit.key, entry: unit.entry };
  }

  var VIA_PROFILE_RE = /\(via ([A-Za-z0-9_.-]+)\/[^)]*\)/g;

  function shortModel(model) {
    if (typeof model !== "string" || !model) return "";
    return model.replace(VIA_PROFILE_RE, "(via $1)").trim();
  }

  function tpsSpanText(info) {
    if (!info || typeof info !== "object") return "";
    if (typeof info.text === "string" && info.text) return info.text;
    var on = info.tps_on;
    var rt = info.rt;
    if (typeof on === "number" && isFinite(on) && on >= 0 && Array.isArray(rt) && on < rt.length && typeof rt[on] === "string") return rt[on];
    return typeof info.text === "string" ? info.text : "";
  }

  function unitText(info, key) {
    if (!info || typeof info !== "object") return "";
    if (typeof info.text === "string") return info.text;
    var texts = Array.isArray(info.rt) ? info.rt : [];
    if (info.text_on != null) {
      var target = info.text_on === "caption" ? info.caption : texts[info.text_on];
      if (typeof target !== "string") throw Luecke("Daten fehlen: Textträger " + (key || info.id || ""));
      return target;
    }
    var span = tpsSpanText(info);
    if (span) return span;
    var last = null;
    if (Array.isArray(info.rv)) {
      for (var i = info.rv.length - 1; i >= 0; i--) {
        var row = info.rv[i];
        if (row && typeof texts[row.t] === "string") { last = texts[row.t]; break; }
      }
    }
    if (last !== null) return last;
    if (texts.length === 1 && typeof texts[0] === "string") return texts[0];
    return typeof info.caption === "string" ? info.caption : "";
  }

  function descriptionOf(entry) {
    var ai = entry && entry.ai;
    if (!ai || typeof ai !== "object") return null;
    if (typeof ai.description_en === "string") return ai.description_en;
    return null;
  }

  async function seriesModel(spec, ctx) {
    var options = spec || {};
    ctx = ctx || page(options.root || "");
    var id = options.id;
    if (typeof id !== "string" || !id) throw Luecke("Daten fehlen: Kennung", "missing");
    var current = options.unit || await unitDetail(options, ctx);
    id = current.entry.id;
    var byId = new Map();
    var chain = Array.isArray(current.entry.series) ? current.entry.series : [];
    chain.forEach(function (item) {
      if (!item || typeof item.id !== "string" || !item.id) return;
      var existing = byId.get(item.id);
      if (!existing) byId.set(item.id, Object.assign({}, item));
      else existing.releases = Array.from(new Set((existing.releases || []).concat(item.releases || [])));
    });
    if (!byId.has(id)) byId.set(id, { id: id, releases: current.entry.releases || [], key: current.key });
    var series = Array.from(byId.values());
    var members = await Promise.all(series.map(function (item) {
      if (item.id === id) return current;
      var key = memberKey(item);
      return key ? loadUnit(ctx, key) : unitById(ctx.root, item.id, ctx);
    }));
    var smallest = series.reduce(function (a, b) { return a.id < b.id ? a : b; });
    var deltas = members[series.indexOf(smallest)].entry.deltas || [];
    var versions = members.map(function (member, index) {
      var ai = member.entry.ai || {};
      var row = { id: series[index].id, releases: series[index].releases || member.entry.releases || [],
        md: descriptionOf(member.entry) };
      var model = shortModel(ai.model);
      if (model) row.model = model;
      return row;
    });
    var trans = deltas.map(function (row) {
      var step = {
        from: row.from,
        to: row.to,
        fr: row.fr,
        tr: row.tr,
        change: row.change || "offen",
        md: typeof row.markdown === "string" ? row.markdown : ""
      };
      var model = shortModel(row.model);
      if (model) step.model = model;
      if (typeof row.luecke === "string") step.luecke = row.luecke;
      return step;
    });
    return { id: id, key: current.key, versions: versions, trans: trans };
  }

  function versionText(version) {
    if (!version) return "";
    if (typeof version.content === "string") return version.content;
    if (typeof version.wortlautGap === "string" && version.wortlautGap) return version.wortlautGap;
    if (version.w != null) return "Daten fehlen: Wortlaut nicht aufgelöst";
    return "";
  }

  function shownContent(version) {
    if (!version || typeof version.content !== "string") return versionText(version);
    var text = version.content;
    var rejoin = version.rejoin;
    if (!rejoin || rejoin.applied || !rejoin.e || !rejoin.e.length) return text;
    var out = "";
    var pos = 0;
    var i, edit;
    for (i = 0; i < rejoin.e.length; i++) {
      edit = rejoin.e[i];
      if (edit[0] < pos || edit[0] + edit[1] > text.length) return text;
      out += text.slice(pos, edit[0]) + edit[2];
      pos = edit[0] + edit[1];
    }
    return out + text.slice(pos);
  }

  function esc(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  async function mountFigureSeries(box) {
    if (!box || typeof box.getAttribute !== "function") return null;
    var id = box.getAttribute("data-current") || box.getAttribute("data-id") || "";
    var doc = box.getAttribute("data-doc");
    var pageAttr = box.getAttribute("data-page");
    var root = box.getAttribute("data-root") || "../../";
    var spec = { id: id, root: root };
    if (doc !== null && pageAttr !== null && pageAttr !== "") {
      spec.doc = doc;
      spec.page = pageAttr;
    }
    var host = box.querySelector(".fx-diff");
    try {
      var model = await seriesModel(spec, page(root));
      if (host && typeof globalThis !== "undefined" && globalThis.TextDiff && typeof globalThis.TextDiff.seriesDiff === "function") {
        host.hidden = false;
        globalThis.TextDiff.seriesDiff(host, model, {
          current: id,
          viewer: "fig-page",
          pageHref: function (fig) { return fig && fig !== id ? fig + ".html" : null; }
        });
      }
      return model;
    } catch (err) {
      var message = err && err.message ? err.message : "Daten fehlen: Wortlaut";
      var note = box.ownerDocument.createElement("p");
      note.className = "ev-muted";
      note.setAttribute("data-gap", err && err.gap ? err.gap : "wortlaut");
      note.textContent = message;
      box.appendChild(note);
      return { id: id, gap: message };
    }
  }

  return {
    Luecke: Luecke,
    normalize: normalize,
    cpLen: cpLen,
    cpSlice: cpSlice,
    isRef: isRef,
    resolveUnit: resolveUnit,
    resolve: resolve,
    resolveVersion: resolveVersion,
    resolveRecord: resolveRecord,
    unitById: unitById,
    unitDetail: unitDetail,
    unitText: unitText,
    tpsSpanText: tpsSpanText,
    shortModel: shortModel,
    seriesModel: seriesModel,
    mountFigureSeries: mountFigureSeries,
    versionText: versionText,
    shownContent: shownContent,
    page: page,
    family: family,
    resetPages: resetPages,
    esc: esc
  };
});
