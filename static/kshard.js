/*
 * kshard.js — Browser- und Node-Leser für kshard@1.
 *
 * Dasselbe Format wie _src/tools/kshard.py: FNV-1a 32 Bit, Kopfzeile
 * {"schema":"kshard@1","toc":[[schlüssel, offset, länge], ...]} und danach die
 * Körper. offset/länge sind Bytes nach dem Zeilenumbruch der Kopfzeile.
 * Modus sorted: der Index nennt die Pakete in Schlüsselreihenfolge mit first
 * und last (ASCII). Die Suche ist eine binäre Suche über first, danach das
 * toc des Pakets. Ein Schlüssel außerhalb jedes [first, last] oder ohne
 * toc-Eintrag ist die Lücke missing. Zusätzliche Indexfelder (familie, ablage,
 * zugang, codec, schluessel, erzeuger, zaehler) werden ignoriert.
 *
 * KShard.open(basis, {fetch}) nimmt optional einen Abruf. Ohne ihn gilt fetch.
 * HTTP 401 ist die Lücke sign_in_required, 403 ist no_access. Liefert get() ein
 * Paket 404, wird der Index einmal mit cache "reload" neu geladen und der Abruf
 * wiederholt. at() tut das nicht: der Paketname kommt vom Aufrufer, ein neuer
 * Index ändert ihn nicht. Der gemeinsame Abruf hängt an keinem AbortSignal eines
 * Aufrufers. Bricht der Aufrufer ab, lehnt nur seine Zusage mit AbortError ab,
 * auch während des Neuladens.
 * gzip-Bytes dürfen zwischen Implementierungen abweichen; der Vergleich gilt
 * für die entpackten Bytes (im Index sha256_raw, geprüft vom Python-Leser).
 *
 * Beginnt die Antwort mit 1f 8b, wird mit DecompressionStream("gzip") entpackt.
 * Fehlt DecompressionStream (Safari vor 16.4), ist das die Lücke
 * decompression_stream und kein stiller Ersatz. Liegt kein gzip-Zauber vor,
 * hat der Server schon entpackt; die Bytes werden so gelesen.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.KShard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var SHARD_SCHEMA = "kshard@1";
  var INDEX_SCHEMA = "kshard-index@1";
  var INDEX_NAME = "index.json";
  var SUFFIX = ".ksh";
  // Speicher der entpackten Pakete je Familie: LRU Pakete. Mit open(…, {packBytes: n}) hält die Familie darüber
  // hinaus bis LRU_MAX Pakete, solange die entpackten Bytes unter n bleiben (wortlaut.js für die Einheiten: eine
  // Ansicht mit Reihe und KI-Beschreibung liest so kein Paket zweimal; mit 8 Paketen lud dasselbe bis zu 88-mal).
  var LRU = 8;
  var LRU_MAX = 64;
  var FNV_OFFSET = 0x811c9dc5;
  var FNV_PRIME = 0x01000193;
  var GAPS = {
    missing: 1,
    fetch: 1,
    decompression_stream: 1,
    corrupt: 1,
    grouped_needs_location: 1,
    sign_in_required: 1,
    no_access: 1
  };

  function Gap(kind, fields) {
    var err = new Error("Lücke: " + kind);
    err.gap = kind;
    if (fields && fields.key !== undefined) err.key = fields.key;
    if (fields && fields.name !== undefined) err.name = fields.name;
    return err;
  }

  function isGap(err) {
    return !!(err && typeof err.gap === "string" && GAPS[err.gap] === 1);
  }

  function fnv1a32(str) {
    var bytes = new TextEncoder().encode(String(str));
    var hash = FNV_OFFSET;
    var i;
    for (i = 0; i < bytes.length; i++) {
      hash ^= bytes[i];
      hash = Math.imul(hash, FNV_PRIME) >>> 0;
    }
    return hash >>> 0;
  }

  function shardOf(key, n) {
    return fnv1a32(key) % n;
  }

  function pad(value, width) {
    var text = String(value);
    while (text.length < width) text = "0" + text;
    return text;
  }

  function isInt(value) {
    return typeof value === "number" && isFinite(value) && Math.floor(value) === value;
  }

  function asBytes(input) {
    if (input instanceof Uint8Array) return input;
    return new Uint8Array(input);
  }

  // Strenges UTF-8 mit JSON; sonst die Lücke corrupt.
  function parseJson(bytes, name) {
    try {
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch (err) {
      throw Gap("corrupt", { name: name });
    }
  }

  function parseShard(input) {
    var bytes = asBytes(input);
    var newline = -1;
    var i;
    for (i = 0; i < bytes.length; i++) {
      if (bytes[i] === 10) {
        newline = i;
        break;
      }
    }
    if (newline < 0) throw Gap("corrupt");
    var header = parseJson(bytes.subarray(0, newline));
    if (!header || header.schema !== SHARD_SCHEMA || !Array.isArray(header.toc)) throw Gap("corrupt");
    var body = bytes.subarray(newline + 1);
    var toc = [];
    for (i = 0; i < header.toc.length; i++) {
      var entry = header.toc[i];
      if (!entry || entry.length !== 3 || typeof entry[0] !== "string" || !isInt(entry[1]) || !isInt(entry[2])) {
        throw Gap("corrupt");
      }
      if (entry[1] < 0 || entry[2] < 0 || entry[1] + entry[2] > body.length) throw Gap("corrupt");
      toc.push([entry[0], entry[1], entry[2]]);
    }
    return { toc: toc, body: body };
  }

  function isAbort(err) {
    return !!(err && err.name === "AbortError");
  }

  function abortError() {
    var err;
    try { err = new DOMException("Aborted", "AbortError"); }
    catch (e) { err = new Error("Aborted"); err.name = "AbortError"; }
    return err;
  }

  // Der gemeinsame Abruf (Index oder Shard) hängt an keinem AbortSignal eines Aufrufers: bricht einer ab,
  // lehnt nur seine Zusage mit AbortError ab, die anderen bekommen die Daten. Ein Fehlschlag wird nicht
  // als dauerhafte Absage im Cache gelassen (die Zusage wird vorher verworfen).
  function watch(promise, signal) {
    if (!signal) return promise;
    if (signal.aborted) return Promise.reject(abortError());
    return new Promise(function (resolve, reject) {
      var settled = false;
      function finish(fn, value) {
        if (settled) return;
        settled = true;
        signal.removeEventListener("abort", onAbort);
        fn(value);
      }
      function onAbort() {
        finish(reject, abortError());
      }
      signal.addEventListener("abort", onAbort);
      promise.then(function (value) {
        finish(resolve, value);
      }, function (err) {
        finish(reject, err);
      });
    });
  }

  // Gibt die erfolgreiche Antwort zurück, sonst wirft sie die Lücke. 401 und 403 sind benannte Lücken, 404 trägt httpStatus 404;
  // Serverfehler (5xx, auch 503), 429 und 408 sind vorübergehend wie ein Netzfehler (network = true): Leser versuchen neu
  // und speichern keinen dauerhaften Fehltreffer.
  var STATUS_GAPS = { 401: "sign_in_required", 403: "no_access" }, TRANSIENT_STATUS = { 408: true, 429: true };
  function checkStatus(res, name) {
    if (res && res.ok === true) return res;
    var status = (res || {}).status, gap = Gap(STATUS_GAPS[status] || "fetch", { name: name });
    if (status === 404) gap.httpStatus = 404;
    if (TRANSIENT_STATUS[status] || status >= 500) gap.network = true;
    throw gap;
  }

  // Abgelehnter Abruf (Netzfehler, kein HTTP-Status): Lücke fetch mit network = true, damit Leser einmal neu
  // versuchen und „keine Verbindung“ von „Datei fehlt“ (HTTP-Status) unterscheiden können.
  // Der gemeinsame Abruf bekommt das AbortSignal eines Aufrufers nicht. init (etwa {cache: "reload"}) geht an
  // fetchImpl, ohne Signal. 401 und 403 sind benannte Lücken, 404 trägt httpStatus 404.
  function fetchBytes(url, name, fetchImpl, init) {
    var pending = Promise.resolve().then(function () {
      return fetchImpl(url, init).then(undefined, function (err) {
        if (isAbort(err)) throw err;
        var gap = Gap("fetch", { name: name });
        gap.network = true;
        throw gap;
      });
    }).then(function (res) {
      return checkStatus(res, name).arrayBuffer();
    }).then(function (buf) {
      return new Uint8Array(buf);
    });
    return pending.then(undefined, function (err) {
      if (isGap(err) || isAbort(err)) throw err;
      throw Gap("fetch", { name: name });
    });
  }

  function gunzip(bytes, name) {
    if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) return Promise.resolve(bytes);
    if (typeof globalThis.DecompressionStream !== "function") {
      return Promise.reject(Gap("decompression_stream", { name: name }));
    }
    try {
      var stream = new Blob([bytes]).stream().pipeThrough(new globalThis.DecompressionStream("gzip"));
      return new Response(stream).arrayBuffer().then(function (buf) {
        return new Uint8Array(buf);
      }, function () {
        throw Gap("corrupt", { name: name });
      });
    } catch (err) {
      return Promise.reject(Gap("corrupt", { name: name }));
    }
  }

  function decodeUtf8(bytesPromise) {
    return bytesPromise.then(function (bytes) {
      return new TextDecoder("utf-8").decode(bytes);
    });
  }

  function open(baseUrl, options) {
    var fetchImpl = options && typeof options.fetch === "function" ? options.fetch : fetch;
    var packBytes = (options && options.packBytes) || 0;
    var indexPromise = null;
    var reloadPromise = null;
    var cache = [];
    var cachedBytes = 0;
    var inflight = {};

    function lruTake(name) {
      for (var i = 0; i < cache.length; i++) {
        if (cache[i].name === name) {
          cachedBytes -= cache[i].bytes;
          return cache.splice(i, 1)[0];
        }
      }
      return null;
    }

    function lruGet(name) {
      var hit = lruTake(name);
      if (hit) lruPut(name, hit.value);
      return hit && hit.value;
    }

    // Ohne packBytes (0) bleibt es bei LRU Paketen, wie vorher.
    function lruPut(name, value) {
      lruTake(name);
      cache.push({ name: name, value: value, bytes: value.body.length });
      cachedBytes += value.body.length;
      while (cache.length > LRU_MAX || (cache.length > LRU && cachedBytes >= packBytes)) cachedBytes -= cache.shift().bytes;
    }

    // Zusage, die beim Abschluss ihren Merkplatz räumt (clear prüft, ob er noch auf sie zeigt).
    function settleClears(pending, clear) {
      var published = pending.then(function (value) {
        clear(published);
        return value;
      }, function (err) {
        clear(published);
        throw err;
      });
      return published;
    }

    function parseIndex(bytes) {
      var data = parseJson(bytes, INDEX_NAME);
      if (!data || data.schema !== INDEX_SCHEMA || !Array.isArray(data.files)) {
        throw Gap("corrupt", { name: INDEX_NAME });
      }
      return data;
    }

    function startIndex(init) {
      var pending = fetchBytes(baseUrl + INDEX_NAME, INDEX_NAME, fetchImpl, init).then(parseIndex);
      var published;
      published = pending.then(undefined, function (err) {
        if (indexPromise === published) indexPromise = null;
        if (isGap(err) || isAbort(err)) throw err;
        throw Gap("corrupt", { name: INDEX_NAME });
      });
      indexPromise = published;
      return published;
    }

    function index(signal) {
      if (!indexPromise) startIndex(undefined);
      return watch(indexPromise, signal);
    }

    // Ein Paket-404 lädt den Index genau einmal neu (Pages hält ihn bis zu 10 Minuten). Gleichzeitige
    // Aufrufer teilen sich diesen einen Abruf. Das AbortSignal eines Aufrufers hängt nicht daran.
    function reloadIndex() {
      if (!reloadPromise) {
        reloadPromise = settleClears(startIndex({ cache: "reload" }), function (published) {
          if (reloadPromise === published) reloadPromise = null;
        });
      }
      return reloadPromise;
    }

    function fileKnown(files, name) {
      var i;
      for (i = 0; i < files.length; i++) {
        if (files[i] && files[i].name === name) return true;
      }
      return false;
    }

    function loadShard(name, signal) {
      var cached = lruGet(name);
      if (cached) return watch(Promise.resolve(cached), signal);
      if (!inflight[name]) {
        var pending = fetchBytes(baseUrl + name, name, fetchImpl).then(function (bytes) {
          return gunzip(bytes, name);
        }).then(function (raw) {
          var parsed = parseShard(raw);
          lruPut(name, parsed);
          return parsed;
        });
        inflight[name] = settleClears(pending, function (published) {
          if (inflight[name] === published) delete inflight[name];
        });
      }
      return watch(inflight[name], signal);
    }

    // Lage aus einem Verweis (z. B. Dokument-Shard der Hierarchie): ohne Umweg über index.json, der bei
    // gruppierten Familien Tausende Dateieinträge hat. Eine fehlende Datei ist die Lücke fetch.
    function sliceBody(parsed, name, offset, length, key) {
      if (!isInt(offset) || !isInt(length) || offset < 0 || length < 0 || offset + length > parsed.body.length) {
        throw Gap("corrupt", { name: name, key: key });
      }
      return parsed.body.slice(offset, offset + length);
    }

    function afterPack404(err, again, signal) {
      if (isAbort(err) || !(err && err.httpStatus === 404)) throw err;
      return watch(reloadIndex(), signal).then(again);
    }

    function at(name, offset, length, signal) {
      if (typeof name !== "string" || !name || name.indexOf("/") >= 0) {
        return Promise.reject(Gap("missing", { name: name }));
      }
      return loadShard(name, signal).then(function (parsed) {
        return sliceBody(parsed, name, offset, length);
      });
    }

    function sliceKey(parsed, name, key) {
      for (var i = 0; i < parsed.toc.length; i++) {
        if (parsed.toc[i][0] === key) return sliceBody(parsed, name, parsed.toc[i][1], parsed.toc[i][2], key);
      }
      throw Gap("missing", { key: key, name: name });
    }

    // Rechtes Paket mit first <= key. ASCII-Vergleich, dieselbe Ordnung wie Python.
    function sortedPackName(files, key) {
      var lo = 0;
      var hi = files.length - 1;
      var found = -1;
      while (lo <= hi) {
        var mid = Math.floor((lo + hi) / 2);
        var meta = files[mid];
        var first = meta && meta.first;
        if (typeof first !== "string") throw Gap("corrupt", { name: INDEX_NAME });
        if (first <= key) {
          found = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      if (found < 0) throw Gap("missing", { key: key });
      var hit = files[found];
      if (!hit || typeof hit.last !== "string" || typeof hit.name !== "string") {
        throw Gap("corrupt", { name: INDEX_NAME });
      }
      if (key > hit.last) throw Gap("missing", { key: key });
      return hit.name;
    }

    function packName(idx, key) {
      if (idx.mode === "grouped") throw Gap("grouped_needs_location", { key: key });
      if (idx.mode === "sorted") return sortedPackName(idx.files, key);
      if (idx.mode === "hashed" && isInt(idx.n) && idx.n >= 1) {
        var hashed = "h-" + pad(shardOf(key, idx.n), 5) + SUFFIX;
        if (!fileKnown(idx.files, hashed)) throw Gap("missing", { key: key, name: hashed });
        return hashed;
      }
      throw Gap("corrupt", { name: INDEX_NAME });
    }

    function get(key, signal) {
      return index(signal).then(function (idx) {
        var name = packName(idx, key);
        function read(pack) {
          return loadShard(pack, signal).then(function (parsed) {
            return sliceKey(parsed, pack, key);
          });
        }
        return read(name).then(undefined, function (err) {
          return afterPack404(err, function () {
            return index(signal).then(function (fresh) {
              return read(packName(fresh, key));
            });
          }, signal);
        });
      });
    }

    async function prefixText(prefix, signal) {
      async function scan() {
        var idx = await index(signal);
        if (idx.mode !== "sorted" || !prefix) throw Gap("sorted_prefix");
        var hits = [];
        var decoder = new TextDecoder("utf-8");
        for (var file of idx.files) {
          if (file.last < prefix) continue;
          if (file.first > prefix + "\uffff") break;
          var parsed = await loadShard(file.name, signal);
          for (var row of parsed.toc) {
            if (row[0].startsWith(prefix)) {
              hits.push([row[0], decoder.decode(sliceBody(parsed, file.name, row[1], row[2]))]);
            }
          }
        }
        return hits;
      }
      return scan().catch(function (err) { return afterPack404(err, scan, signal); });
    }

    // Mehrere Schlüssel: jedes Paket genau einmal, dann die Einträge daraus.
    function getMany(keys, signal) {
      if (!Array.isArray(keys)) return Promise.reject(Gap("missing", { key: keys }));
      return index(signal).then(function (idx) {
        var groups = {};
        var order = [];
        for (var i = 0; i < keys.length; i++) {
          var key = keys[i];
          var name = packName(idx, key);
          if (!groups[name]) { groups[name] = []; order.push(name); }
          groups[name].push(key);
        }
        var out = {};
        var chain = Promise.resolve();
        order.forEach(function (name) {
          chain = chain.then(function () {
            return loadShard(name, signal).then(function (parsed) {
              groups[name].forEach(function (key) {
                out[key] = sliceKey(parsed, name, key);
              });
            });
          });
        });
        return chain.then(function () { return out; });
      });
    }

    return {
      prefixText: prefixText,
      index: index,
      get: get,
      getMany: getMany,
      at: at,
      getText: function (key, signal) { return decodeUtf8(get(key, signal)); },
      atText: function (name, offset, length, signal) { return decodeUtf8(at(name, offset, length, signal)); }
    };
  }

  return {
    fnv1a32: fnv1a32,
    shardOf: shardOf,
    parseShard: parseShard,
    open: open,
    Gap: Gap,
    isGap: isGap
  };
});
