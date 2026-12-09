/*
 * FrozenStore — Browser-Leser für die gefrorenen Stores am Worker.
 * GET /snippets/store/<store>/<file>, store in {crop, i18n}.
 * Fehlende Nachweise liefern {gap: "<name>"}; es gibt keinen Rückfall auf einen Snippet-Hash.
 */
(function (root) {
  "use strict";
  var STORES = { crop: 1, i18n: 1 };
  var HEX64 = /^[0-9a-f]{64}$/;
  var PACK = /^[0-9a-f]{64}\.pack$/;
  var LANG = /^[a-z]{2}(?:-[A-Za-z0-9]{2,8})?$/;
  var RELEASE = /^[A-Za-z0-9._-]{1,64}$/;
  var I18N_REL = /^[a-z]{2}(?:-[A-Za-z0-9]{2,8})?\/[0-9a-f]{64}\.jsonl$/;
  var I18N_IDX = /^[a-z]{2}(?:-[A-Za-z0-9]{2,8})?\/[0-9a-f]{64}\.idx\.json$/;
  var INDEX_REASON = { 401: "index_401", 403: "index_403", 404: "index_404" };

  function gap(name) { return { gap: name }; }

  function FrozenStore(opts) {
    opts = opts || {};
    this.base = String(opts.base || "").replace(/\/+$/, "");
    this.token = typeof opts.token === "function" ? opts.token : function () { return Promise.resolve(null); };
    this._index = {};
    this._wait = {};
    this._idx = {};
    this._idxWait = {};
    this.reason = {};
  }

  FrozenStore.prototype._headers = function () {
    var token = this.token;
    return Promise.resolve().then(function () { return token(); }).then(function (tok) {
      if (typeof tok !== "string" || !tok) return null;
      return { Authorization: "Bearer " + tok };
    }, function () { return null; });
  };

  FrozenStore.prototype._get = function (file, headers) {
    return fetch(this.base + "/snippets/store/" + file, {
      headers: headers,
      credentials: "omit",
      mode: "cors"
    });
  };

  FrozenStore.prototype.index = function (store) {
    var self = this;
    if (!STORES[store]) return Promise.resolve(null).then(function () {
      self.reason[store] = "store_unbekannt";
      return null;
    });
    if (Object.prototype.hasOwnProperty.call(this._index, store)) return Promise.resolve(this._index[store]);
    if (this._wait[store]) return this._wait[store];
    var pending = this._headers().then(function (headers) {
      if (!headers) {
        self.reason[store] = "token_fehlt";
        self._index[store] = null;
        return null;
      }
      return self._get(store + "/index.json", headers).then(function (res) {
        if (INDEX_REASON[res.status]) {
          self.reason[store] = INDEX_REASON[res.status];
          self._index[store] = null;
          return null;
        }
        if (!res.ok) {
          self.reason[store] = "index_status_" + res.status;
          self._index[store] = null;
          return null;
        }
        return res.json().then(function (data) {
          self._index[store] = data;
          delete self.reason[store];
          return data;
        }, function () {
          self.reason[store] = "index_ungueltig";
          self._index[store] = null;
          return null;
        });
      }, function () {
        self.reason[store] = "index_netz";
        self._index[store] = null;
        return null;
      });
    }).then(function (data) {
      delete self._wait[store];
      return data;
    });
    this._wait[store] = pending;
    return pending;
  };

  function span(entry) {
    if (!Array.isArray(entry) || entry.length < 2) return null;
    var offset = entry[entry.length - 2];
    var length = entry[entry.length - 1];
    if (typeof offset !== "number" || typeof length !== "number") return null;
    if (!Number.isInteger(offset) || !Number.isInteger(length) || offset < 0 || length < 0) return null;
    return { offset: offset, length: length };
  }

  FrozenStore.prototype._rangeText = function (file, offset, length) {
    var self = this;
    return this._headers().then(function (headers) {
      if (!headers) return gap("token_fehlt");
      headers.Range = "bytes=" + offset + "-" + (offset + length - 1);
      return self._get(file, headers).then(function (res) {
        if (res.status !== 200 && res.status !== 206) return gap("range_status_" + res.status);
        return res.arrayBuffer().then(function (raw) {
          var bytes = new Uint8Array(raw);
          if (bytes.byteLength < length) return gap("range_kurz");
          return new TextDecoder("utf-8").decode(bytes.subarray(0, length));
        }, function () { return gap("range_lesefehler"); });
      }, function () { return gap("range_netz"); });
    });
  };

  // Kennungen sind serienweit. Weicht der Ausschnitt einer Release-Fassung ab, liegt er nur unter
  // <unit>@<release>#<segment> (frozen_crop_store.py); <unit>#<segment> gilt für alle Releases gleich.
  FrozenStore.prototype.cropBlob = function (unitId, segment, release) {
    if (typeof unitId !== "string" || unitId === "") return Promise.resolve(gap("einheit_ohne_crop"));
    if (typeof segment !== "number" || !Number.isInteger(segment) || segment < 0) return Promise.resolve(gap("segment_ungueltig"));
    if (release != null && (typeof release !== "string" || !RELEASE.test(release))) return Promise.resolve(gap("release_ungueltig"));
    var self = this;
    var key = unitId + "#" + segment;
    var releaseKey = release ? unitId + "@" + release + "#" + segment : "";
    return this.index("crop").then(function (index) {
      if (!index) return gap(self.reason.crop || "index_fehlt");
      var table = index.loc || {};
      var loc = (releaseKey && Object.prototype.hasOwnProperty.call(table, releaseKey) && table[releaseKey]) ||
        (Object.prototype.hasOwnProperty.call(table, key) && table[key]);
      if (!loc) return gap("crop_loc_fehlt");
      var pack = loc[0];
      var slice = span(loc);
      if (typeof pack !== "string" || !PACK.test(pack) || !slice) return gap("crop_loc_ungueltig");
      return self._headers().then(function (headers) {
        if (!headers) return gap("token_fehlt");
        headers.Range = "bytes=" + slice.offset + "-" + (slice.offset + slice.length - 1);
        return self._get("crop/" + pack, headers).then(function (res) {
          if (res.status !== 200 && res.status !== 206) return gap("range_status_" + res.status);
          return res.arrayBuffer().then(function (raw) {
            var bytes = new Uint8Array(raw);
            if (bytes.byteLength < slice.length) return gap("range_kurz");
            return new Blob([bytes.subarray(0, slice.length)], { type: "image/webp" });
          }, function () { return gap("range_lesefehler"); });
        }, function () { return gap("range_netz"); });
      });
    });
  };

  FrozenStore.prototype.i18nRecord = function (language, recordId, sourceFp) {
    if (typeof language !== "string" || !LANG.test(language)) return Promise.resolve(gap("i18n_sprache_ungueltig"));
    if (typeof recordId !== "string" || recordId === "") return Promise.resolve(gap("i18n_id_ungueltig"));
    if (typeof sourceFp !== "string" || sourceFp === "") return Promise.resolve(gap("i18n_fp_ungueltig"));
    var self = this;
    var key = language + "|" + recordId + "|" + sourceFp;
    return this.index("i18n").then(function (index) {
      if (!index) return gap(self.reason.i18n || "index_fehlt");
      var i18n = index.i18n;
      var loc = i18n && i18n.loc && i18n.loc[key];
      if (!loc) return gap("i18n_loc_fehlt");
      if (!Array.isArray(loc) || loc.length < 3) return gap("i18n_loc_ungueltig");
      var relative = loc[0];
      var slice = span(loc);
      if (typeof relative !== "string" || !slice) return gap("i18n_loc_ungueltig");
      if (relative.indexOf(language + "/") !== 0 || !I18N_REL.test(relative)) return gap("i18n_pfad_ungueltig");
      return self._rangeText("i18n/" + relative, slice.offset, slice.length);
    });
  };

  FrozenStore.prototype._packIdx = function (lang, docId, idxRel) {
    var self = this;
    var cacheKey = lang + "\n" + docId;
    if (Object.prototype.hasOwnProperty.call(this._idx, cacheKey)) return Promise.resolve(this._idx[cacheKey]);
    if (this._idxWait[cacheKey]) return this._idxWait[cacheKey];
    var pending = this._headers().then(function (headers) {
      if (!headers) return gap("token_fehlt");
      return self._get("i18n/" + idxRel, headers).then(function (res) {
        if (res.status === 404) return gap("i18n_idx_fehlt");
        if (!res.ok) return gap("i18n_idx_status_" + res.status);
        return res.json().then(function (idx) {
          self._idx[cacheKey] = idx;
          return idx;
        }, function () { return gap("i18n_idx_ungueltig"); });
      }, function () { return gap("i18n_idx_netz"); });
    }).then(function (data) {
      delete self._idxWait[cacheKey];
      return data;
    });
    this._idxWait[cacheKey] = pending;
    return pending;
  };

  FrozenStore.prototype.i18nByDocument = function (lang, docId, statementId, sourceFp) {
    if (typeof lang !== "string" || !LANG.test(lang)) return Promise.resolve(gap("i18n_sprache_ungueltig"));
    if (typeof docId !== "string" || docId === "") return Promise.resolve(gap("i18n_dokument_ungueltig"));
    if (typeof statementId !== "string" || statementId === "") return Promise.resolve(gap("i18n_id_ungueltig"));
    if (typeof sourceFp !== "string" || !HEX64.test(sourceFp)) return Promise.resolve(gap("i18n_fp_ungueltig"));
    var self = this;
    return this.index("i18n").then(function (index) {
      if (!index) return gap(self.reason.i18n || "index_fehlt");
      var languages = index.i18n && index.i18n.languages;
      var language = languages && languages[lang];
      var documents = language && language.documents;
      var doc = documents && documents[docId];
      if (!doc || typeof doc.idx !== "string" || !I18N_IDX.test(doc.idx)) return gap("i18n_idx_fehlt");
      if (typeof doc.store !== "string" || !I18N_REL.test(doc.store)) return gap("i18n_pfad_ungueltig");
      return self._packIdx(lang, docId, doc.idx).then(function (idx) {
        if (idx && idx.gap) return idx;
        var table = idx && idx.items;
        var entry = table && table[statementId + "|" + sourceFp];
        if (!entry) return null;
        var slice = span(entry);
        if (!slice) return gap("i18n_span_ungueltig");
        return self._rangeText("i18n/" + doc.store, slice.offset, slice.length).then(function (body) {
          if (body && body.gap) return body;
          var row;
          try { row = JSON.parse(body); }
          catch (err) { return gap("i18n_zeile_ungueltig"); }
          return typeof row.text === "string" ? row.text : gap("i18n_text_fehlt");
        });
      });
    });
  };

  root.FrozenStore = FrozenStore;
  if (typeof module === "object" && module.exports) module.exports.FrozenStore = FrozenStore;
})(typeof globalThis !== "undefined" ? globalThis : this);
