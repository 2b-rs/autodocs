/*
 * contributions-core.js — contribution@1 normalisation, validation, store and
 * channel builders (CONCEPT-0065 AP3). JavaScript counterpart of
 * lib_contributions.py and lib_contribution_channels.py. No DOM, no network.
 *
 * UMD: window.ContributionsCore in the browser, require() in Node.
 * SHA-256 is always async (crypto.subtle / node:crypto webcrypto).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ContributionsCore = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SCHEMA_ID = "contribution@1";
  var KINDS = ["kuratierung", "review", "feedback"];
  var ACTIONS_BY_KIND = {
    kuratierung: [
      "invalidate_ai_text", "correct_wording", "resolve_contradiction", "answer_question",
      "dismiss_question", "guide_refresh", "variant_preference", "set_anchor", "pin_topic",
      "unpin_topic", "revert", "confirm"
    ],
    review: ["assess", "comment", "proposal", "question", "guide_refresh", "report_error", "curation_request"],
    feedback: ["thumbs_up", "thumbs_down", "hinweis", "fehler", "wunsch"]
  };
  var UNIVERSES = ["adaptive", "classic", "foundation"];
  var CHANNELS = ["github", "firestore", "email"];
  var STATES = [
    "entwurf", "eingereicht", "empfangen", "angenommen", "veroeffentlicht",
    "zurueckgestellt", "abgelehnt"
  ];
  var LIMITS = {
    text: 4000,
    proposal: 8000,
    rationale: 2000,
    evidence: 5,
    dialog_transcript: 48000,
    record_bytes: 64 * 1024
  };
  var RECORD_KEYS = [
    "schema", "id", "kind", "action", "subject", "seen", "body", "dialog", "author",
    "supersedes", "notify", "receipt", "created_at", "client"
  ];
  var SUBJECT_KEYS = [
    "universe", "release", "view", "element_id", "fragment", "question_id", "snippet_id", "page", "topic", "pair", "question_ids"
  ];
  var SEEN_KEYS = ["text_fp", "fragment_sha256", "content_hash", "version_id", "lang", "at"];
  var BODY_KEYS = [
    "text", "proposal", "rationale", "evidence", "outcome", "assessment", "applicable_releases", "side", "note",
    "contribution_id", "decision"
  ];
  var DIALOG_KEYS = ["provider", "model", "verdict", "note", "transcript", "proof"];
  var AUTHOR_KEYS = ["channel_identity", "role_claimed"];
  var NOTIFY_KEYS = ["email", "email_both"];
  var FRAGMENT_KEYS = ["kind", "slug", "guide", "lang", "release"];
  var PAIR_KEYS = ["direct_sha256", "translated_sha256"];
  var NESTED_KEY_SETS = {
    subject: SUBJECT_KEYS,
    seen: SEEN_KEYS,
    body: BODY_KEYS,
    dialog: DIALOG_KEYS,
    author: AUTHOR_KEYS,
    notify: NOTIFY_KEYS,
    fragment: FRAGMENT_KEYS,
    pair: PAIR_KEYS
  };
  var NESTED_KEY_LOOKUPS = (function () {
    var result = {}, name, i;
    for (name in NESTED_KEY_SETS) {
      if (!hasOwn(NESTED_KEY_SETS, name)) continue;
      result[name] = {};
      for (i = 0; i < NESTED_KEY_SETS[name].length; i++) result[name][NESTED_KEY_SETS[name][i]] = true;
    }
    return result;
  })();
  var OPTIONAL_OBJECTS = { seen: true, body: true, dialog: true, author: true, notify: true };
  var PLATFORM_BY_UNIVERSE = { adaptive: "AP", classic: "CP", foundation: "FO" };
  var ID_RE = /^[A-Za-z0-9_-]{22}$/;
  var RECEIPT_PATTERN_SOURCE = "^rc_[A-Za-z0-9_-]{19,40}$";
  var RECEIPT_RE = new RegExp(RECEIPT_PATTERN_SOURCE);
  var RELEASE_FALLBACK_RE = /^(?:(?:R?\d{2}[-.]\d{2})(?:[-.]\d+)?(?:_R\d+(?:[.-]\d+){1,2})*|R?\d+(?:\.\d+){1,2}|(?:ATS|TC|FO)-\d+(?:\.\d+){1,2})$/i;
  var SHA256_RE = /^[0-9a-f]{64}$/;
  var TEXT_FP_SCHEMA_RE = /^text-fp@1:[0-9a-f]+$/;
  var UTC_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
  var DIALOG_VERDICTS = { plausibel: true };
  var THUMBS = { thumbs_up: true, thumbs_down: true };
  var STATE_TRANSITIONS = {
    "entwurf>eingereicht": true,
    "eingereicht>empfangen": true,
    "empfangen>angenommen": true,
    "empfangen>zurueckgestellt": true,
    "empfangen>abgelehnt": true,
    "angenommen>veroeffentlicht": true
  };
  var KNOWN_ACTIONS = (function () {
    var set = {};
    var kind, i, list;
    for (kind in ACTIONS_BY_KIND) {
      if (!Object.prototype.hasOwnProperty.call(ACTIONS_BY_KIND, kind)) continue;
      list = ACTIONS_BY_KIND[kind];
      for (i = 0; i < list.length; i++) set[list[i]] = true;
    }
    return set;
  })();

  var ISSUE_TITLE_PREFIX = "[autodocs-beitrag]";
  var ISSUE_BODY_MAX_CHARS = 65536;
  var ISSUE_URL_MAX_CHARS = 7500;
  var MAIL_URL_MAX_CHARS = 2000;
  var MAIL_CLIPBOARD_HINT = "Beitrag in die Mail einfügen";
  var DEFAULT_REPO = "2b-rs/autodocs";
  var DEFAULT_TEMPLATE = "beitrag.yml";
  var KIND_LABELS = { kuratierung: "Kuratierung", review: "Review", feedback: "Feedback" };
  var EXCERPT_MAX_CHARS = 300;
  var STORE_KEY = "autodocs-contributions-v1";
  var LEGACY_PACKAGE_KEY = "ara-review-package-v1";
  var LEGACY_REQUEST_KEY = "ara-review-request-package-v1";
  var IDENTITY_KEY = "ara-review-identity";
  var ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
  var GITHUB_ISSUES_URL = "https://api.github.com/repos/2b-rs/autodocs/issues";
  var MIRROR_URL = "/contributions/mirror";

  function hasOwn(obj, key) {
    return obj != null && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function isMapping(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function nfc(value) {
    return typeof value.normalize === "function" ? value.normalize("NFC") : value;
  }

  function cleanString(value) {
    return nfc(value).replace(/^\s+|\s+$/g, "");
  }

  function cloneJson(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function canonicalValue(value) {
    var i, keys, key, out, cleanKey;
    if (typeof value === "string") return nfc(value);
    if (isMapping(value)) {
      out = {};
      keys = Object.keys(value);
      for (i = 0; i < keys.length; i++) {
        key = keys[i];
        cleanKey = typeof key === "string" ? nfc(key) : key;
        out[cleanKey] = canonicalValue(value[key]);
      }
      return out;
    }
    if (Array.isArray(value)) {
      out = [];
      for (i = 0; i < value.length; i++) out.push(canonicalValue(value[i]));
      return out;
    }
    return value;
  }

  function encodeString(str) {
    var out = "\"", i, c, hex;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      if (c === 0x22) out += "\\\"";
      else if (c === 0x5c) out += "\\\\";
      else if (c === 0x08) out += "\\b";
      else if (c === 0x0c) out += "\\f";
      else if (c === 0x0a) out += "\\n";
      else if (c === 0x0d) out += "\\r";
      else if (c === 0x09) out += "\\t";
      else if (c < 0x20) {
        hex = c.toString(16);
        out += "\\u00" + (hex.length === 1 ? "0" + hex : hex);
      } else {
        out += str.charAt(i);
      }
    }
    return out + "\"";
  }

  function encodeNumber(n) {
    if (typeof n !== "number" || !isFinite(n)) {
      throw new TypeError("record:not_serializable");
    }
    if (Object.is(n, -0)) return "0";
    if (typeof Number.isInteger === "function" ? Number.isInteger(n) : n % 1 === 0) {
      return String(n);
    }
    var s = String(n);
    if (s.indexOf("e") !== -1 && s.indexOf("e+") === -1 && s.indexOf("e-") === -1) {
      s = s.replace("e", "e+");
    }
    return s;
  }

  function encodeCanonical(value) {
    var i, keys, key, parts;
    if (value === null) return "null";
    if (value === true) return "true";
    if (value === false) return "false";
    if (typeof value === "number") return encodeNumber(value);
    if (typeof value === "string") return encodeString(value);
    if (Array.isArray(value)) {
      parts = [];
      for (i = 0; i < value.length; i++) parts.push(encodeCanonical(value[i]));
      return "[" + parts.join(",") + "]";
    }
    if (isMapping(value)) {
      keys = Object.keys(value).sort();
      parts = [];
      for (i = 0; i < keys.length; i++) {
        key = keys[i];
        parts.push(encodeString(key) + ":" + encodeCanonical(value[key]));
      }
      return "{" + parts.join(",") + "}";
    }
    throw new TypeError("record:not_serializable");
  }

  function canonicalJson(obj) {
    return encodeCanonical(canonicalValue(obj));
  }

  function normalizeValue(value) {
    var i, keys, key, cleanKey, out, item;
    if (typeof value === "string") return cleanString(value);
    if (isMapping(value)) {
      out = {};
      keys = Object.keys(value);
      for (i = 0; i < keys.length; i++) {
        key = keys[i];
        cleanKey = typeof key === "string" ? cleanString(key) : key;
        if (typeof cleanKey === "string" && cleanKey.toLowerCase() === "contact") continue;
        out[cleanKey] = normalizeValue(value[key]);
      }
      return out;
    }
    if (Array.isArray(value)) {
      out = [];
      for (i = 0; i < value.length; i++) out.push(normalizeValue(value[i]));
      return out;
    }
    return value;
  }

  function normalizeNestedMap(name, value) {
    var out = {}, keys = Object.keys(value), allowed = NESTED_KEY_LOOKUPS[name], i, key, child;
    for (i = 0; i < keys.length; i++) {
      key = keys[i];
      if (allowed[key]) out[key] = value[key];
    }
    if (name === "subject") {
      for (i = 0; i < 2; i++) {
        child = i === 0 ? "fragment" : "pair";
        if (isMapping(out[child])) out[child] = normalizeNestedMap(child, out[child]);
      }
    }
    return out;
  }

  function normalize(raw) {
    var result = {}, i, key, value;
    if (!isMapping(raw)) return {};
    for (i = 0; i < RECORD_KEYS.length; i++) {
      key = RECORD_KEYS[i];
      if (!hasOwn(raw, key)) continue;
      value = normalizeValue(raw[key]);
      if (NESTED_KEY_LOOKUPS[key] && isMapping(value)) value = normalizeNestedMap(key, value);
      if (OPTIONAL_OBJECTS[key] && isMapping(value) && Object.keys(value).length === 0) continue;
      result[key] = value;
    }
    return result;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text);
    var bytes = [], i, c;
    for (i = 0; i < text.length; i++) {
      c = text.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length) {
        c = 0x10000 + ((c & 0x3ff) << 10) + (text.charCodeAt(++i) & 0x3ff);
        bytes.push(
          0xf0 | (c >> 18),
          0x80 | ((c >> 12) & 0x3f),
          0x80 | ((c >> 6) & 0x3f),
          0x80 | (c & 0x3f)
        );
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return new Uint8Array(bytes);
  }

  function utf8ByteLength(text) {
    return utf8Bytes(text).length;
  }

  function hexFromBuffer(buf) {
    var bytes = new Uint8Array(buf), out = "", i, h;
    for (i = 0; i < bytes.length; i++) {
      h = bytes[i].toString(16);
      out += h.length === 1 ? "0" + h : h;
    }
    return out;
  }

  function getSubtle() {
    if (typeof crypto !== "undefined" && crypto.subtle) return crypto.subtle;
    if (typeof require === "function") {
      try {
        var web = require("node:crypto").webcrypto;
        if (web && web.subtle) return web.subtle;
      } catch (err) { /* fall through */ }
    }
    throw new Error("webcrypto unavailable");
  }

  function sha256Hex(text) {
    var digest = getSubtle().digest("SHA-256", utf8Bytes(text));
    return Promise.resolve(digest).then(hexFromBuffer);
  }

  function contentHash(record) {
    return sha256Hex(canonicalJson(normalize(record)));
  }

  /*
   * Hash the stable signed content: the normalized record without
   * dialog.proof, receipt, or notify. Receipt assignment and notification
   * preferences may change after signing; every other normalized field stays
   * proof-bound. An empty dialog left after proof removal is omitted.
   */
  function proofHash(record) {
    var normalized = normalize(record);
    var dialog = normalized.dialog;
    delete normalized.receipt;
    delete normalized.notify;
    if (isMapping(dialog)) {
      dialog = cloneJson(dialog);
      delete dialog.proof;
      if (Object.keys(dialog).length) normalized.dialog = dialog;
      else delete normalized.dialog;
    }
    return sha256Hex(canonicalJson(normalized));
  }

  function containsContact(value) {
    var i, keys, key;
    if (isMapping(value)) {
      keys = Object.keys(value);
      for (i = 0; i < keys.length; i++) {
        key = keys[i];
        if ((typeof key === "string" && cleanString(key).toLowerCase() === "contact") || containsContact(value[key])) return true;
      }
      return false;
    }
    if (Array.isArray(value)) {
      for (i = 0; i < value.length; i++) {
        if (containsContact(value[i])) return true;
      }
    }
    return false;
  }

  function unknownKeyErrors(record) {
    var errors = [], recordAllowed = {}, keys, key, cleanKey, name, value, child, i, j;
    for (i = 0; i < RECORD_KEYS.length; i++) recordAllowed[RECORD_KEYS[i]] = true;
    keys = Object.keys(record);
    for (i = 0; i < keys.length; i++) {
      cleanKey = cleanString(keys[i]);
      if (!recordAllowed[cleanKey]) errors.push(cleanKey + ":unknown_key");
    }
    for (i = 0; i < 6; i++) {
      name = ["subject", "seen", "body", "dialog", "author", "notify"][i];
      value = record[name];
      if (!isMapping(value)) continue;
      keys = Object.keys(value);
      for (j = 0; j < keys.length; j++) {
        cleanKey = cleanString(keys[j]);
        if (!NESTED_KEY_LOOKUPS[name][cleanKey]) errors.push(name + "." + cleanKey + ":unknown_key");
      }
      if (name === "subject") {
        for (j = 0; j < 2; j++) {
          child = j === 0 ? "fragment" : "pair";
          if (!isMapping(value[child])) continue;
          keys = Object.keys(value[child]);
          for (key = 0; key < keys.length; key++) {
            cleanKey = cleanString(keys[key]);
            if (!NESTED_KEY_LOOKUPS[child][cleanKey]) {
              errors.push("subject." + child + "." + cleanKey + ":unknown_key");
            }
          }
        }
      }
    }
    return errors;
  }

  function requiredString(container, key, path, errors) {
    if (!hasOwn(container, key) || container[key] === null || container[key] === "") {
      errors.push(path + ":required");
      return null;
    }
    var value = container[key];
    if (typeof value !== "string") {
      errors.push(path + ":invalid_type");
      return null;
    }
    var cleaned = cleanString(value);
    if (!cleaned) {
      errors.push(path + ":required");
      return null;
    }
    return cleaned;
  }

  function optionalObject(record, name, errors) {
    if (!hasOwn(record, name)) return null;
    var value = record[name];
    if (!isMapping(value)) {
      errors.push(name + ":invalid_type");
      return null;
    }
    return value;
  }

  function validUtc(value) {
    if (!UTC_RE.test(value)) return false;
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?Z$/.exec(value);
    if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5], s = +m[6];
    if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || s > 59) return false;
    var dt = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d &&
      dt.getUTCHours() === h && dt.getUTCMinutes() === mi && dt.getUTCSeconds() === s;
  }

  function validateSeen(seen, required, errors) {
    var hasReference = false, textFp, schema, fp, fragmentHash;
    if (seen == null) {
      if (required) errors.push("seen:required");
      return;
    }
    if (hasOwn(seen, "text_fp")) {
      hasReference = true;
      textFp = seen.text_fp;
      if (!isMapping(textFp)) {
        errors.push("seen.text_fp:invalid_type");
      } else {
        schema = textFp.schema;
        fp = textFp.fp;
        if (typeof schema !== "string") {
          errors.push(schema == null ? "seen.text_fp.schema:required" : "seen.text_fp.schema:invalid_type");
        } else if (!TEXT_FP_SCHEMA_RE.test(cleanString(schema))) {
          errors.push("seen.text_fp.schema:invalid");
        }
        if (typeof fp !== "string") {
          errors.push(fp == null ? "seen.text_fp.fp:required" : "seen.text_fp.fp:invalid_type");
        } else if (!SHA256_RE.test(cleanString(fp))) {
          errors.push("seen.text_fp.fp:invalid");
        }
      }
    }
    if (hasOwn(seen, "fragment_sha256")) {
      hasReference = true;
      fragmentHash = seen.fragment_sha256;
      if (typeof fragmentHash !== "string") {
        errors.push("seen.fragment_sha256:invalid_type");
      } else if (!SHA256_RE.test(cleanString(fragmentHash))) {
        errors.push("seen.fragment_sha256:invalid");
      }
    }
    if (required && !hasReference) errors.push("seen:required");
  }

  function validateEvidence(body, errors) {
    var evidence, i, item, keys, key, value;
    if (!hasOwn(body, "evidence")) return;
    evidence = body.evidence;
    if (!Array.isArray(evidence)) {
      errors.push("body.evidence:invalid_type");
      return;
    }
    if (evidence.length > LIMITS.evidence) errors.push("body.evidence:too_many");
    for (i = 0; i < evidence.length; i++) {
      item = evidence[i];
      if (!isMapping(item) || Object.keys(item).length !== 1) {
        errors.push("body.evidence." + i + ":invalid");
        continue;
      }
      keys = Object.keys(item);
      key = keys[0];
      value = item[key];
      if ((key !== "url" && key !== "id") || typeof value !== "string" || !cleanString(value)) {
        errors.push("body.evidence." + i + ":invalid");
      }
    }
  }

  function validateDialog(dialog, kind, errors) {
    var verdict, transcript, i, entry, text, total, role;
    if (dialog == null) return;
    if (kind !== "review" && kind !== "kuratierung") {
      errors.push("dialog:not_allowed");
      return;
    }
    if (hasOwn(dialog, "verdict")) {
      verdict = dialog.verdict;
      if (typeof verdict !== "string") errors.push("dialog.verdict:invalid_type");
      else if (!DIALOG_VERDICTS[cleanString(verdict)]) errors.push("dialog.verdict:not_plausible");
    }
    if (!hasOwn(dialog, "transcript")) return;
    if (kind !== "review") {
      errors.push("dialog.transcript:not_allowed");
      return;
    }
    transcript = dialog.transcript;
    if (!Array.isArray(transcript)) {
      errors.push("dialog.transcript:invalid_type");
      return;
    }
    total = 0;
    for (i = 0; i < transcript.length; i++) {
      entry = transcript[i];
      if (!isMapping(entry)) {
        errors.push("dialog.transcript." + i + ":invalid_type");
        continue;
      }
      text = entry.text;
      if (text != null) {
        if (typeof text !== "string") errors.push("dialog.transcript." + i + ".text:invalid_type");
        else total += cleanString(text).length;
      }
      if (hasOwn(entry, "role")) {
        role = entry.role;
        if (role !== "user" && role !== "agent") {
          errors.push("dialog.transcript." + i + ".role:unknown");
        }
      }
    }
    if (total > LIMITS.dialog_transcript) errors.push("dialog.transcript:too_long");
  }

  function lookupReleaseAxis() {
    if (typeof ReleaseAxis !== "undefined" && ReleaseAxis) return ReleaseAxis;
    if (typeof require === "function") {
      try {
        return require("./release-axis.js");
      } catch (err) {
        return null;
      }
    }
    return null;
  }

  function releaseKnown(universe, release, opts) {
    var axis, row, chain, platform;
    opts = opts || {};
    if (typeof opts.isRelease === "function") {
      return !!opts.isRelease(universe, release);
    }
    axis = opts.axis || lookupReleaseAxis();
    if (!axis || typeof axis.resolve !== "function" || typeof axis.chain !== "function") {
      return typeof release === "string" && RELEASE_FALLBACK_RE.test(release);
    }
    platform = PLATFORM_BY_UNIVERSE[universe];
    try {
      row = axis.resolve(release);
      chain = axis.chain(platform);
    } catch (err) {
      return false;
    }
    return isMapping(row) && Array.isArray(chain) && chain.indexOf(row.key) !== -1;
  }

  function validate(record, opts) {
    var errors = [];
    var normalized, schema, recordId, kind, action, subjectValue, subject, universe, release, view;
    var pairPresent, pair, pairKey, pairVal, fragment, seen, seenRequired, body, sidePresent, side;
    var notify, supersedes, receipt, createdAt, size, i, pairKeys;
    opts = opts || {};
    if (!isMapping(record)) return ["record:invalid_type"];
    if (opts.strict_keys) errors = errors.concat(unknownKeyErrors(record));
    if (containsContact(record)) errors.push("contact:not_allowed");
    normalized = normalize(record);

    schema = requiredString(normalized, "schema", "schema", errors);
    if (schema != null && schema !== SCHEMA_ID) errors.push("schema:unknown");
    recordId = requiredString(normalized, "id", "id", errors);
    if (recordId != null && !ID_RE.test(recordId)) errors.push("id:invalid");
    kind = requiredString(normalized, "kind", "kind", errors);
    if (kind != null && KINDS.indexOf(kind) === -1) errors.push("kind:unknown");
    action = requiredString(normalized, "action", "action", errors);
    if (action != null) {
      if (!KNOWN_ACTIONS[action]) errors.push("action:unknown");
      else if (kind && ACTIONS_BY_KIND[kind] && ACTIONS_BY_KIND[kind].indexOf(action) === -1) {
        errors.push("action:not_allowed_for_kind");
      }
    }

    subjectValue = normalized.subject;
    if (!hasOwn(normalized, "subject")) {
      errors.push("subject:required");
      subject = null;
    } else if (!isMapping(subjectValue)) {
      errors.push("subject:invalid_type");
      subject = null;
    } else {
      subject = subjectValue;
    }

    if (subject != null) {
      universe = requiredString(subject, "universe", "subject.universe", errors);
      if (universe != null && UNIVERSES.indexOf(universe) === -1) errors.push("subject.universe:unknown");
      release = requiredString(subject, "release", "subject.release", errors);
      view = subject.view;
      if (!hasOwn(subject, "view") || view == null) errors.push("subject.view:required");
      else if (typeof view === "boolean" || typeof view !== "number" ||
          !(typeof Number.isInteger === "function" ? Number.isInteger(view) : view % 1 === 0)) {
        errors.push("subject.view:invalid_type");
      } else if (view < 0) errors.push("subject.view:invalid");

      if (UNIVERSES.indexOf(universe) !== -1 && release != null) {
        if (!releaseKnown(universe, release, opts)) errors.push("subject.release:unknown");
      }

      if (action === "pin_topic" || action === "unpin_topic") {
        requiredString(subject, "topic", "subject.topic", errors);
      } else if (action !== "hinweis" && action !== "wunsch") {
        var targets = [subject.element_id, subject.fragment, subject.question_id];
        var hasTarget = false;
        for (i = 0; i < targets.length; i++) {
          if ((typeof targets[i] === "string" && cleanString(targets[i])) ||
              (isMapping(targets[i]) && Object.keys(targets[i]).length > 0)) {
            hasTarget = true;
            break;
          }
        }
        if (!hasTarget) errors.push("subject.target:required");
      }

      pairPresent = hasOwn(subject, "pair");
      if (pairPresent && !THUMBS[action] && action !== "variant_preference") errors.push("subject.pair:not_allowed");
      else if (pairPresent) {
        pair = subject.pair;
        if (!isMapping(pair)) errors.push("subject.pair:invalid_type");
        else {
          pairKeys = ["direct_sha256", "translated_sha256"];
          for (i = 0; i < pairKeys.length; i++) {
            pairKey = pairKeys[i];
            pairVal = pair[pairKey];
            if (typeof pairVal !== "string") {
              errors.push(pairVal == null ? "subject.pair." + pairKey + ":required" : "subject.pair." + pairKey + ":invalid_type");
            } else if (!SHA256_RE.test(cleanString(pairVal))) {
              errors.push("subject.pair." + pairKey + ":invalid");
            }
          }
        }
      } else if (action === "variant_preference") {
        errors.push("subject.pair:required");
      }

      if (action === "set_anchor") {
        fragment = subject.fragment;
        if (!isMapping(fragment)) errors.push("subject.fragment:required");
        else requiredString(fragment, "release", "subject.fragment.release", errors);
      } else if (action === "variant_preference") {
        fragment = subject.fragment;
        if (!isMapping(fragment)) errors.push("subject.fragment:required");
        else {
          requiredString(fragment, "guide", "subject.fragment.guide", errors);
          requiredString(fragment, "lang", "subject.fragment.lang", errors);
        }
      }
    }

    seen = optionalObject(normalized, "seen", errors);
    seenRequired = (kind === "kuratierung" && action !== "confirm" && action !== "revert") ||
      (kind === "review" && (action === "proposal" || action === "report_error" || action === "correct_wording"));
    validateSeen(seen, seenRequired, errors);

    body = optionalObject(normalized, "body", errors);
    sidePresent = false;
    if (body != null) {
      var fields = ["text", "proposal", "rationale"], field, fieldVal;
      for (i = 0; i < fields.length; i++) {
        field = fields[i];
        if (!hasOwn(body, field)) continue;
        fieldVal = body[field];
        if (typeof fieldVal !== "string") errors.push("body." + field + ":invalid_type");
        else if (cleanString(fieldVal).length > LIMITS[field]) errors.push("body." + field + ":too_long");
      }
      validateEvidence(body, errors);
      sidePresent = hasOwn(body, "side");
      if (sidePresent && !THUMBS[action] && action !== "variant_preference") errors.push("body.side:not_allowed");
      else if (sidePresent) {
        side = body.side;
        if (typeof side !== "string") errors.push("body.side:invalid_type");
        else if (cleanString(side) !== "direct" && cleanString(side) !== "translated") {
          errors.push("body.side:unknown");
        }
      } else if (action === "variant_preference") {
        errors.push("body.side:required");
      }
      if (action === "set_anchor") requiredString(body, "rationale", "body.rationale", errors);
    } else if (action === "set_anchor") {
      errors.push("body.rationale:required");
    } else if (action === "variant_preference") {
      errors.push("body.side:required");
    }

    pairPresent = isMapping(subject) && hasOwn(subject, "pair");
    if (THUMBS[action] && pairPresent !== sidePresent) {
      errors.push(pairPresent ? "body.side:required" : "subject.pair:required");
    }

    if (hasOwn(record, "dialog") && kind !== "review" && kind !== "kuratierung") {
      errors.push("dialog:not_allowed");
    } else {
      validateDialog(optionalObject(normalized, "dialog", errors), kind, errors);
    }

    notify = optionalObject(normalized, "notify", errors);
    if (notify != null && hasOwn(notify, "email") && typeof notify.email !== "boolean") {
      errors.push("notify.email:invalid_type");
    }
    optionalObject(normalized, "author", errors);

    if (hasOwn(normalized, "supersedes")) {
      supersedes = normalized.supersedes;
      if (typeof supersedes !== "string") errors.push("supersedes:invalid_type");
      else if (!ID_RE.test(supersedes)) errors.push("supersedes:invalid");
    }
    if (hasOwn(normalized, "receipt")) {
      receipt = normalized.receipt;
      if (typeof receipt !== "string") errors.push("receipt:invalid_type");
      else if (!RECEIPT_RE.test(receipt)) errors.push("receipt:invalid");
    }

    createdAt = requiredString(normalized, "created_at", "created_at", errors);
    if (createdAt != null && !validUtc(createdAt)) errors.push("created_at:invalid");
    if (hasOwn(normalized, "client") && typeof normalized.client !== "string") {
      errors.push("client:invalid_type");
    }

    try {
      size = utf8ByteLength(canonicalJson(normalized));
      if (size > LIMITS.record_bytes) errors.push("record:too_large");
    } catch (err) {
      errors.push("record:not_serializable");
    }
    return errors;
  }

  function newStateOk(oldState, newState) {
    return !!STATE_TRANSITIONS[String(oldState) + ">" + String(newState)];
  }

  function toFirestoreDoc(record, opts) {
    opts = opts || {};
    var uid = opts.uid, auth = opts.auth, contact = opts.contact, doc, cleanContact;
    if (auth !== "anonym" && auth !== "konto") throw new Error("auth must be 'anonym' or 'konto'");
    if (typeof uid !== "string") throw new TypeError("uid must be a string");
    doc = normalize(record);
    doc.uid = cleanString(uid);
    doc.auth = auth;
    doc.status = "neu";
    if (contact != null) {
      if (typeof contact !== "string") throw new TypeError("contact must be a string or None");
      cleanContact = cleanString(contact);
      if (cleanContact) doc.contact = cleanContact;
    }
    return doc;
  }

  function firestoreDoc(record, opts) {
    return toFirestoreDoc(validatedRecord(record, opts), opts);
  }

  function encodeUriComponentCompat(value) {
    return encodeURIComponent(String(value));
  }

  function sanitizeInline(text) {
    return String(text).replace(/```/g, "'''").replace(/`/g, "'").split(/\s+/).join(" ").replace(/^\s+|\s+$/g, "");
  }

  function subjectSummary(subject) {
    var universe, release, view, viewPart, base, targets, key, val, fragment, fKind, fSlug, fGuide, fLang, fRel, fragDesc, i;
    if (!isMapping(subject)) return "-";
    universe = String(subject.universe || "-");
    release = String(subject.release || "-");
    view = subject.view;
    viewPart = (typeof view === "number" && typeof view !== "boolean" &&
      (typeof Number.isInteger === "function" ? Number.isInteger(view) : view % 1 === 0))
      ? "view " + view : "view -";
    base = universe + " / " + release + " (" + viewPart + ")";
    targets = [];
    key = ["element_id", "question_id", "topic"];
    for (i = 0; i < key.length; i++) {
      val = subject[key[i]];
      if (typeof val === "string" && val) targets.push(val);
    }
    fragment = subject.fragment;
    if (isMapping(fragment) && Object.keys(fragment).length) {
      fKind = fragment.kind || "";
      fSlug = fragment.slug || fragment.id || "";
      fGuide = fragment.guide || "";
      fLang = fragment.lang || "";
      fRel = fragment.release || "";
      fragDesc = [fKind, fSlug, fGuide, fLang].filter(function (p) { return !!p; }).join(":");
      if (fRel) fragDesc = fragDesc ? fragDesc + "@" + fRel : String(fRel);
      if (fragDesc) targets.push(fragDesc);
    }
    return sanitizeInline(targets.length ? base + " · " + targets.join(", ") : base);
  }

  function textExcerpt(body) {
    var raw;
    if (!isMapping(body)) return "-";
    raw = body.text || body.proposal || body.rationale || "";
    if (typeof raw !== "string" || !raw.replace(/^\s+|\s+$/g, "")) return "-";
    return sanitizeInline(raw).slice(0, EXCERPT_MAX_CHARS);
  }

  function issueTitle(record) {
    var norm = normalize(record), recId = norm.id;
    if (typeof recId === "string" && recId) return ISSUE_TITLE_PREFIX + " " + recId;
    if (isMapping(record) && typeof record.id === "string" && record.id.replace(/^\s+|\s+$/g, "")) {
      return ISSUE_TITLE_PREFIX + " " + record.id.replace(/^\s+|\s+$/g, "");
    }
    return ISSUE_TITLE_PREFIX;
  }

  function issueBody(record) {
    var norm = normalize(record);
    var kind = sanitizeInline(String(norm.kind || "-"));
    var action = sanitizeInline(String(norm.action || "-"));
    var subj = subjectSummary(norm.subject);
    var excerpt = textExcerpt(norm.body);
    var jsonPayload = canonicalJson(norm);
    var rendered = [
      "**Autodocs-Beitrag**",
      "- **Art:** " + kind,
      "- **Aktion:** " + action,
      "- **Bezug:** " + subj,
      "- **Auszug:** " + excerpt,
      "",
      "_Hinweis: Dieses GitHub-Issue ist öffentlich sichtbar. Persönliche Kontaktdaten werden nicht übernommen._",
      "",
      "```json",
      jsonPayload,
      "```"
    ].join("\n");
    if (rendered.length > ISSUE_BODY_MAX_CHARS) throw new Error("issue_body_too_long");
    return rendered;
  }

  function queryJoin(params) {
    var i, parts = [];
    for (i = 0; i < params.length; i++) {
      parts.push(params[i][0] + "=" + encodeUriComponentCompat(params[i][1]));
    }
    return parts.join("&");
  }

  function issueFormUrl(record, opts) {
    var norm = normalize(record);
    var jsonText = canonicalJson(norm);
    var title = issueTitle(norm);
    var kindRaw = String(norm.kind || "");
    var art = KIND_LABELS[kindRaw] || kindRaw;
    var bezug = subjectSummary(norm.subject);
    var repo = (opts && opts.repo) || DEFAULT_REPO;
    var template = (opts && opts.template) || DEFAULT_TEMPLATE;
    var base = "https://github.com/" + repo + "/issues/new";
    var fullUrl = base + "?" + queryJoin([
      ["template", template], ["title", title], ["beitrag", jsonText], ["art", art], ["bezug", bezug]
    ]);
    var fullLength = fullUrl.length;
    if (fullLength <= ISSUE_URL_MAX_CHARS) {
      return { url: fullUrl, length: fullLength, clipboardNeeded: false, clipboardText: null };
    }
    return {
      url: base + "?" + queryJoin([["template", template], ["title", title]]),
      length: fullLength,
      clipboardNeeded: true,
      clipboardText: jsonText
    };
  }

  function issueBodyUrl(record, opts) {
    var fullBody = issueBody(record);
    var title = issueTitle(record);
    var repo = (opts && opts.repo) || DEFAULT_REPO;
    var base = "https://github.com/" + repo + "/issues/new";
    var fullUrl = base + "?title=" + encodeUriComponentCompat(title) + "&body=" + encodeUriComponentCompat(fullBody);
    var fullLength = fullUrl.length;
    if (fullLength <= ISSUE_URL_MAX_CHARS) {
      return { url: fullUrl, length: fullLength, clipboardNeeded: false, clipboardText: null };
    }
    return {
      url: base + "?title=" + encodeUriComponentCompat(title),
      length: fullLength,
      clipboardNeeded: true,
      clipboardText: fullBody
    };
  }

  function siteObject() {
    var g = typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : null);
    return g && g.__autodocsSite;
  }

  function mailRecipient(opts) {
    if (opts && typeof opts.to === "string") return cleanString(opts.to);
    var site = siteObject();
    var raw = site && site.beitrag_mail;
    return typeof raw === "string" ? cleanString(raw) : "";
  }

  function mailNotOffered() {
    return {
      offered: false,
      url: null,
      subject: null,
      body: null,
      length: null,
      clipboardNeeded: false,
      clipboardText: null,
      hint: null
    };
  }

  function mailtoUrl(record, opts) {
    var to = mailRecipient(opts);
    if (!to) return mailNotOffered();
    var norm = normalize(record);
    var subject = issueTitle(norm);
    var body = "```json\n" + canonicalJson(norm) + "\n```";
    var fullUrl = "mailto:" + to + "?subject=" + encodeUriComponentCompat(subject) +
      "&body=" + encodeUriComponentCompat(body);
    var fullLength = fullUrl.length;
    if (fullLength <= MAIL_URL_MAX_CHARS) {
      return {
        offered: true,
        url: fullUrl, subject: subject, body: body, length: fullLength,
        clipboardNeeded: false, clipboardText: null, hint: null
      };
    }
    return {
      offered: true,
      url: "mailto:" + to + "?subject=" + encodeUriComponentCompat(subject) +
        "&body=" + encodeUriComponentCompat(MAIL_CLIPBOARD_HINT),
      subject: subject, body: body, length: fullLength,
      clipboardNeeded: true, clipboardText: body, hint: MAIL_CLIPBOARD_HINT
    };
  }

  function tokenIssueRequest(record, token) {
    var title = issueTitle(record);
    var block = "```json\n" + canonicalJson(normalize(record)) + "\n```";
    var payload = JSON.stringify({ title: title, body: block });
    return {
      url: GITHUB_ISSUES_URL,
      init: {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: "Bearer " + String(token),
          "Content-Type": "application/json"
        },
        body: payload
      }
    };
  }

  function mirrorRequest(record) {
    return { url: MIRROR_URL, body: normalize(record) };
  }

  function votePayload(record) {
    var norm = normalize(record);
    var pair = isMapping(norm.subject) ? norm.subject.pair : undefined;
    return {
      record: norm,
      pair: pair && isMapping(pair) ? {
        direct_sha256: pair.direct_sha256,
        translated_sha256: pair.translated_sha256
      } : null
    };
  }

  // Firestore REST commit builders. They deliberately know nothing about auth or fetch;
  // callers inject the already-read quota document and the current client time.
  function commitError(code, errors) {
    var err = new Error(code);
    err.code = code;
    if (errors) err.errors = errors.slice();
    return err;
  }

  function firestoreValue(value) {
    var fields, key;
    if (value === null || value === undefined) return { nullValue: null };
    if (isMapping(value) && typeof value.timestampValue === "string" && Object.keys(value).length === 1) {
      return { timestampValue: value.timestampValue };
    }
    if (Array.isArray(value)) {
      return { arrayValue: value.length ? { values: value.map(firestoreValue) } : {} };
    }
    if (isMapping(value)) {
      fields = {};
      for (key in value) {
        if (hasOwn(value, key)) fields[key] = firestoreValue(value[key]);
      }
      return { mapValue: { fields: fields } };
    }
    if (typeof value === "boolean") return { booleanValue: value };
    if (typeof value === "number") {
      if (!isFinite(value)) throw commitError("invalid_value");
      return (typeof Number.isInteger === "function" ? Number.isInteger(value) : value % 1 === 0)
        ? { integerValue: String(value) } : { doubleValue: value };
    }
    return { stringValue: String(value) };
  }

  function firestoreFields(obj) {
    var fields = {};
    Object.keys(obj || {}).forEach(function (key) { fields[key] = firestoreValue(obj[key]); });
    return fields;
  }

  function valueToPlain(value) {
    var out;
    if (!value || typeof value !== "object") return null;
    if (hasOwn(value, "nullValue")) return null;
    if (hasOwn(value, "stringValue")) return value.stringValue;
    if (hasOwn(value, "integerValue")) return Number(value.integerValue);
    if (hasOwn(value, "doubleValue")) return Number(value.doubleValue);
    if (hasOwn(value, "booleanValue")) return value.booleanValue;
    if (hasOwn(value, "timestampValue")) return value.timestampValue;
    if (hasOwn(value, "arrayValue")) {
      return ((value.arrayValue && value.arrayValue.values) || []).map(valueToPlain);
    }
    if (hasOwn(value, "mapValue")) {
      out = {};
      Object.keys((value.mapValue && value.mapValue.fields) || {}).forEach(function (key) {
        out[key] = valueToPlain(value.mapValue.fields[key]);
      });
      return out;
    }
    return null;
  }

  function docToPlain(doc) {
    var out = {};
    Object.keys((doc && doc.fields) || {}).forEach(function (key) {
      out[key] = valueToPlain(doc.fields[key]);
    });
    return out;
  }

  function documentName(docBase, path) {
    if (typeof docBase !== "string" || !docBase.replace(/^\/+|\/+$/g, "")) throw commitError("doc_base");
    return docBase.replace(/^\/+|\/+$/g, "") + "/" + path;
  }

  function requestTime(fieldPath) {
    return { fieldPath: fieldPath, setToServerValue: "REQUEST_TIME" };
  }

  function timestampMs(value) {
    var raw = value && typeof value === "object" && value.timestampValue ? value.timestampValue : value;
    var parsed = typeof raw === "number" ? raw : Date.parse(String(raw || ""));
    return isFinite(parsed) ? parsed : null;
  }

  function quotaWrite(docBase, collection, uid, ref, quota, nowMs, gapMs, perDay) {
    var fields = { n: 1, ref: ref }, transforms = [requestTime("last")];
    var exists = !!quota, last = exists ? timestampMs(quota.last) : null;
    var day = exists ? timestampMs(quota.day) : null;
    var sameDay = day !== null && nowMs < day + 86400000;
    if (last !== null && nowMs <= last + gapMs) throw commitError("quota_gap");
    if (sameDay) {
      if (Number(quota.n || 0) >= perDay) throw commitError("quota_day");
      fields.day = { timestampValue: typeof quota.day === "object" ? quota.day.timestampValue : quota.day };
      fields.n = Number(quota.n || 0) + 1;
    } else {
      transforms.push(requestTime("day"));
    }
    return {
      update: { name: documentName(docBase, collection + "/" + uid), fields: firestoreFields(fields) },
      currentDocument: { exists: exists },
      updateTransforms: transforms
    };
  }

  function validatedRecord(record, opts) {
    var validateOpts = Object.assign({}, opts || {}, { strict_keys: true });
    var normalized = normalize(record), errors = validate(record, validateOpts);
    if (errors.length) throw commitError("invalid_record", errors);
    return normalized;
  }

  function buildContributionCommit(opts) {
    opts = opts || {};
    var record = validatedRecord(opts.record, opts);
    var uid = cleanString(String(opts.uid || ""));
    var auth = opts.auth;
    var contact = opts.contact == null ? "" : cleanString(String(opts.contact));
    var nowMs = Number(opts.nowMs);
    var main, view;
    if (!uid) throw commitError("uid");
    if (auth !== "anonym" && auth !== "konto") throw commitError("auth");
    if (auth === "anonym" && record.kind !== "feedback") throw commitError("anon_not_allowed");
    if (contact.length > 200) throw commitError("contact");
    if (!isFinite(nowMs)) throw commitError("now");
    main = cloneJson(record);
    main.uid = uid;
    main.auth = auth;
    main.status = "neu";
    if (contact) main.contact = contact;
    view = cloneJson(record);
    view.status = "neu";
    return { writes: [
      { update: { name: documentName(opts.docBase, "contributions/" + record.id), fields: firestoreFields(main) },
        currentDocument: { exists: false }, updateTransforms: [requestTime("created")] },
      { update: { name: documentName(opts.docBase, "contributions_view/" + record.id), fields: firestoreFields(view) },
        currentDocument: { exists: false }, updateTransforms: [requestTime("created")] },
      quotaWrite(opts.docBase, "feedback_quota", uid, record.id, opts.quota, nowMs, 30000, 20)
    ] };
  }

  function voteHashPart(record) {
    var subject = record && record.subject;
    var pair = subject && subject.pair;
    if (isMapping(pair) && pair.direct_sha256 && pair.translated_sha256) {
      return "pair:" + pair.direct_sha256 + ":" + pair.translated_sha256;
    }
    if (record && typeof record.text_hash === "string" && record.text_hash) return record.text_hash;
    var seen = record && record.seen;
    if (seen && seen.text_fp && seen.text_fp.fp) return seen.text_fp.fp;
    if (seen && seen.fragment_sha256) return seen.fragment_sha256;
    if (seen && seen.content_hash) return seen.content_hash;
    return contentHash(record).then(function (hash) { return "record:" + hash; });
  }

  function voteTextHash(record) {
    var pair = record && record.subject && record.subject.pair;
    if (isMapping(pair) && pair.direct_sha256 && pair.translated_sha256) {
      return sha256Hex(canonicalJson({
        direct_sha256: pair.direct_sha256,
        translated_sha256: pair.translated_sha256
      })).then(function (hash) { return "sha256:" + hash; });
    }
    var part = voteHashPart(record);
    return Promise.resolve(part).then(function (value) {
      value = String(value);
      return value.indexOf("record:") === 0 ? "sha256:" + value.slice(7) : value;
    });
  }

  function voteSubjectKey(record) {
    var subject = cloneJson((record && record.subject) || {});
    delete subject.release;
    delete subject.pair;
    return canonicalJson(subject);
  }

  function voteKey(uid, record) {
    var part = voteHashPart(record);
    return Promise.resolve(part).then(function (hashPart) {
      return sha256Hex(String(uid) + "|" + voteSubjectKey(record) + "|" +
        String((record && record.subject && record.subject.release) || "") + "|" + hashPart);
    });
  }

  function buildVoteCommit(opts) {
    opts = opts || {};
    var record = validatedRecord(opts.record, opts);
    var uid = cleanString(String(opts.uid || ""));
    var auth = opts.auth, key = String(opts.voteKey || ""), textHash = String(opts.textHash || "");
    var nowMs = Number(opts.nowMs), doc;
    if (!uid) throw commitError("uid");
    if (auth !== "anonym" && auth !== "konto") throw commitError("auth");
    if (!/^[0-9a-f]{64}$/.test(key)) throw commitError("vote_key");
    if (!textHash || textHash.length > 128) throw commitError("text_hash");
    if (record.kind !== "feedback" || !THUMBS[record.action]) throw commitError("invalid_vote");
    if (!isFinite(nowMs)) throw commitError("now");
    doc = cloneJson(record);
    doc.id = key;
    doc.uid = uid;
    doc.auth = auth;
    doc.text_hash = textHash;
    return { writes: [
      { update: { name: documentName(opts.docBase, "votes/" + key), fields: firestoreFields(doc) },
        updateTransforms: [requestTime("created")] },
      quotaWrite(opts.docBase, "vote_quota", uid, key, opts.quota, nowMs, 2000, 200)
    ] };
  }

  function buildWithdrawCommit(opts) {
    opts = opts || {};
    var id = String(opts.id || "");
    if (!ID_RE.test(id)) throw commitError("invalid_id");
    return { writes: [
      { delete: documentName(opts.docBase, "contributions/" + id) },
      { delete: documentName(opts.docBase, "contributions_view/" + id) }
    ] };
  }

  function buildIndexWrite(opts) {
    opts = opts || {};
    var uid = cleanString(String(opts.uid || "")), receipt = String(opts.receipt || "");
    var channel = opts.channel === "github" ? "issue" : opts.channel;
    var subjectErrors = isMapping(opts.subject) ? unknownKeyErrors({ subject: opts.subject }) : [];
    var subject = isMapping(opts.subject) ? normalizeNestedMap("subject", normalizeValue(opts.subject)) : opts.subject;
    var entry = { receipt: receipt, kind: opts.kind, subject: cloneJson(subject), channel: channel };
    if (!uid) throw commitError("uid");
    if (!isReceipt(receipt)) throw commitError("receipt");
    if (KINDS.indexOf(entry.kind) === -1) throw commitError("kind");
    if (subjectErrors.length) throw commitError("invalid_record", subjectErrors);
    if (!isMapping(entry.subject) || UNIVERSES.indexOf(entry.subject.universe) === -1 ||
        typeof entry.subject.release !== "string" || entry.subject.release.length < 1 || entry.subject.release.length > 16 ||
        typeof entry.subject.view !== "number" || entry.subject.view < 0 ||
        !(typeof Number.isInteger === "function" ? Number.isInteger(entry.subject.view) : entry.subject.view % 1 === 0)) {
      throw commitError("subject");
    }
    if (["firestore", "issue", "email"].indexOf(entry.channel) === -1) throw commitError("channel");
    return { writes: [{
      update: { name: documentName(opts.docBase, "my_contributions/" + uid + "/items/" + receipt), fields: firestoreFields(entry) },
      currentDocument: { exists: false }, updateTransforms: [requestTime("created")]
    }] };
  }

  function buildRevokeNotify(opts) {
    opts = opts || {};
    var uid = cleanString(String(opts.uid || "")), receipt = String(opts.receipt || "");
    if (!uid) throw commitError("uid");
    if (!isReceipt(receipt)) throw commitError("receipt");
    return { writes: [{
      update: {
        name: documentName(opts.docBase, "my_contributions/" + uid + "/items/" + receipt),
        fields: { notify_revoked: { booleanValue: true } }
      },
      updateMask: { fieldPaths: ["notify_revoked"] }
    }] };
  }

  function newId() {
    var s = "cb_", i;
    for (i = 0; i < 19; i++) {
      s += ID_ALPHABET.charAt(Math.floor(Math.random() * ID_ALPHABET.length));
    }
    return s;
  }

  function isReceipt(receipt) {
    return typeof receipt === "string" && RECEIPT_RE.test(receipt);
  }

  function parseJsonSilent(raw) {
    if (raw == null || raw === "") return null;
    try { return JSON.parse(raw); } catch (err) { return null; }
  }

  function authorHint(identity) {
    var author = {}, channel;
    if (!isMapping(identity)) return undefined;
    channel = identity.channel_identity || identity.channel;
    if (typeof channel === "string" && channel) author.channel_identity = channel;
    else if (identity.email) author.channel_identity = "firebase";
    else if (identity.github || identity.login) author.channel_identity = "github";
    if (typeof identity.role_claimed === "string" && identity.role_claimed) {
      author.role_claimed = identity.role_claimed;
    } else if (typeof identity.role === "string" && identity.role) {
      author.role_claimed = identity.role;
    }
    return Object.keys(author).length ? author : undefined;
  }

  function gatherLegacyPackages(value, out) {
    var schema;
    if (value == null) return;
    if (Array.isArray(value)) {
      value.forEach(function (item) { gatherLegacyPackages(item, out); });
      return;
    }
    if (!isMapping(value)) return;
    schema = value.schema;
    if (schema === "review-package@v1" || schema === "review-request-package@v1") {
      out.push(value);
      return;
    }
    if (Array.isArray(value.packages)) gatherLegacyPackages(value.packages, out);
    else if (value.packages) gatherLegacyPackages(value.packages, out);
    if (Array.isArray(value.entries)) gatherLegacyPackages(value.entries, out);
    if (value.package) gatherLegacyPackages(value.package, out);
    if (hasOwn(value, "target_content_hash") || hasOwn(value, "target_version_id")) {
      out.push(value);
    }
  }

  function migrateLegacyPackage(pkg, identity, validateOpts) {
    var srcSchema = pkg && pkg.schema;
    var defaultKind = srcSchema === "review-request-package@v1" ? "review" : "kuratierung";
    var raw = {}, seen = {}, record, errors, entry, cleanedId;
    raw.schema = SCHEMA_ID;
    if (typeof pkg.id === "string" && pkg.id) {
      cleanedId = cleanString(pkg.id);
      raw.id = ID_RE.test(cleanedId) ? cleanedId : newId();
    } else {
      raw.id = newId();
    }
    raw.kind = typeof pkg.kind === "string" && pkg.kind ? pkg.kind : defaultKind;
    raw.action = typeof pkg.action === "string" && pkg.action
      ? pkg.action
      : (raw.kind === "review" ? "comment" : "confirm");
    if (isMapping(pkg.subject)) raw.subject = cloneJson(pkg.subject);
    else raw.subject = {};
    if (isMapping(pkg.body)) raw.body = cloneJson(pkg.body);
    if (isMapping(pkg.dialog)) raw.dialog = cloneJson(pkg.dialog);
    if (isMapping(pkg.author)) raw.author = cloneJson(pkg.author);
    else if (identity) {
      var hint = authorHint(identity);
      if (hint) raw.author = hint;
    }
    if (pkg.notify) raw.notify = cloneJson(pkg.notify);
    if (pkg.supersedes) raw.supersedes = pkg.supersedes;
    if (pkg.receipt) raw.receipt = pkg.receipt;
    if (typeof pkg.created_at === "string" && pkg.created_at) raw.created_at = pkg.created_at;
    else raw.created_at = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    if (typeof pkg.client === "string") raw.client = pkg.client;
    if (isMapping(pkg.seen)) seen = cloneJson(pkg.seen);
    if (typeof pkg.target_content_hash === "string") seen.content_hash = pkg.target_content_hash;
    if (typeof pkg.target_version_id === "string") seen.version_id = pkg.target_version_id;
    if (Object.keys(seen).length) raw.seen = seen;
    record = normalize(raw);
    errors = validate(record, validateOpts);
    entry = { record: record, state: "entwurf", channel_ref: null };
    if (errors.length) {
      entry.needs_completion = true;
      entry.legacy = cloneJson(pkg);
    }
    return entry;
  }

  function createStore(storage, opts) {
    opts = opts || {};
    var mem = { schema: STORE_KEY, entries: [], legacyIngested: false };
    var failed = !storage;
    var validateOpts = { axis: opts.axis, isRelease: opts.isRelease };

    function safeGet(key) {
      if (failed || !storage) return null;
      try { return storage.getItem(key); } catch (err) {
        failed = true;
        return null;
      }
    }

    function safeSet(key, value) {
      if (failed || !storage) return false;
      try {
        storage.setItem(key, value);
        return true;
      } catch (err) {
        failed = true;
        return false;
      }
    }

    function load() {
      var raw = safeGet(STORE_KEY), parsed;
      if (!raw) return { schema: STORE_KEY, entries: mem.entries.slice(), legacyIngested: mem.legacyIngested };
      try {
        parsed = JSON.parse(raw);
      } catch (err) {
        return { schema: STORE_KEY, entries: mem.entries.slice(), legacyIngested: mem.legacyIngested };
      }
      if (Array.isArray(parsed)) {
        return { schema: STORE_KEY, entries: parsed, legacyIngested: false };
      }
      if (isMapping(parsed)) {
        return {
          schema: STORE_KEY,
          entries: Array.isArray(parsed.entries) ? parsed.entries : [],
          legacyIngested: !!parsed.legacyIngested
        };
      }
      return { schema: STORE_KEY, entries: [], legacyIngested: false };
    }

    function persist(state) {
      mem = {
        schema: STORE_KEY,
        entries: state.entries,
        legacyIngested: state.legacyIngested
      };
      return safeSet(STORE_KEY, JSON.stringify({
        schema: STORE_KEY,
        entries: state.entries,
        legacyIngested: state.legacyIngested
      }));
    }

    function findIndex(entries, id) {
      var i;
      for (i = 0; i < entries.length; i++) {
        if (entries[i] && entries[i].record && entries[i].record.id === id) return i;
      }
      return -1;
    }

    var initial = load();
    mem = initial;

    return {
      list: function () {
        return cloneJson(load().entries);
      },
      add: function (record) {
        var state = load();
        var rec = normalize(record);
        if (typeof rec.id !== "string" || !rec.id) rec.id = newId();
        var entry = { record: rec, state: "entwurf", channel_ref: null };
        if (rec.receipt) entry.receipt = rec.receipt;
        state.entries.push(entry);
        persist(state);
        return cloneJson(entry);
      },
      update: function (id, patch) {
        var state = load();
        var idx = findIndex(state.entries, id);
        var merged, entry;
        if (idx === -1) return null;
        merged = {};
        var recKeys = Object.keys(state.entries[idx].record || {});
        var p = patch || {}, pk, j;
        for (j = 0; j < recKeys.length; j++) merged[recKeys[j]] = state.entries[idx].record[recKeys[j]];
        pk = Object.keys(p);
        for (j = 0; j < pk.length; j++) merged[pk[j]] = p[pk[j]];
        merged = normalize(merged);
        merged.id = id;
        state.entries[idx].record = merged;
        if (merged.receipt) state.entries[idx].receipt = merged.receipt;
        persist(state);
        entry = state.entries[idx];
        return cloneJson(entry);
      },
      setState: function (id, next) {
        var state = load();
        var idx = findIndex(state.entries, id);
        var extra, key;
        if (idx === -1) throw new Error("not_found");
        extra = arguments[2];
        if (typeof next === "object" && next && next.state) {
          extra = next;
          next = extra.state;
        }
        if (!newStateOk(state.entries[idx].state, next)) throw new Error("illegal_transition");
        state.entries[idx].state = next;
        if (isMapping(extra)) {
          for (key in extra) {
            if (!hasOwn(extra, key) || key === "state") continue;
            state.entries[idx][key] = extra[key];
          }
        }
        persist(state);
        return cloneJson(state.entries[idx]);
      },
      remove: function (id) {
        var state = load();
        var idx = findIndex(state.entries, id);
        var current;
        if (idx === -1) return false;
        current = state.entries[idx].state;
        if (current !== "entwurf" && current !== "eingereicht") throw new Error("withdraw_not_allowed");
        state.entries.splice(idx, 1);
        persist(state);
        return true;
      },
      ingestLegacy: function () {
        var state = load();
        var packages = [];
        var identity = parseJsonSilent(safeGet(IDENTITY_KEY));
        var existing = {};
        var i, pkg, entry, added;
        if (state.legacyIngested) return { added: 0, entries: cloneJson(state.entries) };
        gatherLegacyPackages(parseJsonSilent(safeGet(LEGACY_PACKAGE_KEY)), packages);
        gatherLegacyPackages(parseJsonSilent(safeGet(LEGACY_REQUEST_KEY)), packages);
        gatherLegacyPackages(parseJsonSilent(safeGet("review-request-package@v1")), packages);
        for (i = 0; i < state.entries.length; i++) {
          if (state.entries[i] && state.entries[i].record) existing[state.entries[i].record.id] = true;
        }
        added = 0;
        for (i = 0; i < packages.length; i++) {
          pkg = packages[i];
          entry = migrateLegacyPackage(pkg, identity, validateOpts);
          if (entry.record && entry.record.id && existing[entry.record.id]) continue;
          state.entries.push(entry);
          if (entry.record && entry.record.id) existing[entry.record.id] = true;
          added += 1;
        }
        state.legacyIngested = true;
        persist(state);
        return { added: added, entries: cloneJson(state.entries) };
      }
    };
  }

  return {
    SCHEMA_ID: SCHEMA_ID,
    KINDS: KINDS,
    ACTIONS_BY_KIND: ACTIONS_BY_KIND,
    UNIVERSES: UNIVERSES,
    CHANNELS: CHANNELS,
    STATES: STATES,
    LIMITS: LIMITS,
    SUBJECT_KEYS: SUBJECT_KEYS,
    SEEN_KEYS: SEEN_KEYS,
    BODY_KEYS: BODY_KEYS,
    DIALOG_KEYS: DIALOG_KEYS,
    AUTHOR_KEYS: AUTHOR_KEYS,
    NOTIFY_KEYS: NOTIFY_KEYS,
    FRAGMENT_KEYS: FRAGMENT_KEYS,
    PAIR_KEYS: PAIR_KEYS,
    NESTED_KEY_SETS: NESTED_KEY_SETS,
    STORE_KEY: STORE_KEY,
    ISSUE_TITLE_PREFIX: ISSUE_TITLE_PREFIX,
    ISSUE_URL_MAX_CHARS: ISSUE_URL_MAX_CHARS,
    MAIL_URL_MAX_CHARS: MAIL_URL_MAX_CHARS,
    MAIL_CLIPBOARD_HINT: MAIL_CLIPBOARD_HINT,
    RECEIPT_PATTERN_SOURCE: RECEIPT_PATTERN_SOURCE,
    canonicalJson: canonicalJson,
    normalize: normalize,
    validate: validate,
    contentHash: contentHash,
    proofHash: proofHash,
    newStateOk: newStateOk,
    toFirestoreDoc: toFirestoreDoc,
    firestoreDoc: firestoreDoc,
    issueTitle: issueTitle,
    issueBody: issueBody,
    issueFormUrl: issueFormUrl,
    issueBodyUrl: issueBodyUrl,
    mailRecipient: mailRecipient,
    mailtoUrl: mailtoUrl,
    tokenIssueRequest: tokenIssueRequest,
    mirrorRequest: mirrorRequest,
    votePayload: votePayload,
    voteKey: voteKey,
    voteTextHash: voteTextHash,
    buildContributionCommit: buildContributionCommit,
    buildVoteCommit: buildVoteCommit,
    buildWithdrawCommit: buildWithdrawCommit,
    buildIndexWrite: buildIndexWrite,
    buildRevokeNotify: buildRevokeNotify,
    isReceipt: isReceipt,
    valueToPlain: valueToPlain,
    docToPlain: docToPlain,
    createStore: createStore
  };
});
