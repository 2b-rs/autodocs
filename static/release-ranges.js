/*
 * release-ranges.js — release ranges with an explicit reference sequence (F-1, concept F 04.12.).
 *
 * JavaScript twin of lib_release_axis.ranges / Axis.ranges (same results, checked by test_release_axis_ranges.py
 * through release_axis_parity.mjs --ranges). Pure, no wall clock. Load after release-axis.js.
 *   rangesIn(tags, sequence)  maximal runs of tags that are contiguous in sequence, [{from, to, n, tags}] in sequence
 *                             order; a tag outside sequence is its own run with off_sequence true (after the runs,
 *                             input order). Duplicates count once.
 *   rangeSequence(platform, line, present)  store tags of the platform chain (one line, or all lines without line),
 *                             restricted to present (the releases with data, like req_gaps._line_tags).
 *   ranges(tags, platform, line, present)   rangesIn over rangeSequence; tags map to their canonical store tag.
 * The result is parts only; bidi isolation (<bdi dir=ltr>) is the caller's job. Outside: window.ReleaseRanges and
 * ReleaseAxis.rangesIn / rangeSequence / ranges; in Node module.exports. Names carry the prefix relRng.
 */
"use strict";

/* global module, require, ReleaseAxis */

var relRngHasOwn = Object.prototype.hasOwnProperty;

function relRngAxis() {
  if (typeof ReleaseAxis !== "undefined" && ReleaseAxis) return ReleaseAxis;
  if (typeof require === "function") return require("./release-axis.js");
  return null;
}

function relRngRow(sequence, start, end) {
  var members = sequence.slice(start, end + 1);
  return { from: members[0], to: members[members.length - 1], n: members.length, tags: members };
}

function relRngPositions(sequence) {
  var order = Object.create(null);
  sequence.forEach(function (tag, index) { if (!relRngHasOwn.call(order, tag)) order[tag] = index; });
  return order;
}

function relRngHits(tags, order) {
  var hit = [];
  var seen = Object.create(null);
  var off = [];
  Array.prototype.forEach.call(tags, function (tag) {
    if (!relRngHasOwn.call(order, tag)) {
      if (off.indexOf(tag) < 0) off.push(tag);
      return;
    }
    if (!seen[order[tag]]) {
      seen[order[tag]] = true;
      hit.push(order[tag]);
    }
  });
  hit.sort(function (a, b) { return a - b; });
  return { hit: hit, off: off };
}

function relRngRuns(seq, hit) {
  var out = [];
  var start = 0;
  for (var at = 1; at <= hit.length; at++) {
    if (at === hit.length || hit[at] !== hit[at - 1] + 1) {
      out.push(relRngRow(seq, hit[start], hit[at - 1]));
      start = at;
    }
  }
  return out;
}

function relRngIn(tags, sequence) {
  var seq = Array.prototype.slice.call(sequence);
  var found = relRngHits(tags, relRngPositions(seq));
  var out = relRngRuns(seq, found.hit);
  found.off.forEach(function (tag) {
    out.push({ from: tag, to: tag, n: 1, tags: [tag], off_sequence: true });
  });
  return out;
}

function relRngStoreTag(tag, platform) {
  var t = relRngAxis().canonicalStoreTag(tag, platform);
  return t ? t : String(tag);
}

function relRngSequence(platform, line, present) {
  var RA = relRngAxis();
  var seq = [];
  RA.chain(platform, line).forEach(function (key) {
    var t = RA.canonicalStoreTag(key, platform);
    if (t && seq.indexOf(t) < 0) seq.push(t);
  });
  if (present === undefined || present === null) return seq;
  var have = Object.create(null);
  Array.prototype.forEach.call(present, function (t) { have[relRngStoreTag(t, platform)] = true; });
  return seq.filter(function (t) { return have[t] === true; });
}

function relRngRanges(tags, platform, line, present) {
  var mapped = Array.prototype.map.call(tags, function (t) { return relRngStoreTag(t, platform); });
  return relRngIn(mapped, relRngSequence(platform, line, present));
}

var ReleaseRanges = { rangesIn: relRngIn, rangeSequence: relRngSequence, ranges: relRngRanges };
if (typeof ReleaseAxis !== "undefined" && ReleaseAxis) {
  ReleaseAxis.rangesIn = relRngIn;
  ReleaseAxis.rangeSequence = relRngSequence;
  ReleaseAxis.ranges = relRngRanges;
}
if (typeof globalThis !== "undefined") globalThis.ReleaseRanges = ReleaseRanges;
if (typeof module === "object" && module.exports) module.exports = ReleaseRanges;
