/*
 * release-axis.js — pinned release axis for pages and explorer (CONCEPT-0064 section 7.6, D12).
 *
 * JavaScript counterpart of _src/lib_release_axis.py: same functions, same semantics, same unknown-tag policy,
 * same table. One order for every release comparison: the fixed ordinal of an axis row, never the date.
 * The table _src/spec/graph/release_axis.json is not published, so it is embedded between the AXIS-DATA markers
 * below; _src/tools/release_axis_js_sync.py rewrites the block (write) and detects drift (check).
 * Do not edit the data block by hand.
 *
 * Differences to the Python API (names camelCase):
 *   releaseKey(tag, unknown) returns a number so that "a - b" sorts: ordinal * 1000 for known tags (the tie-break
 *     slot below 1000 stays 0), +1000000 for unknown tags with unknown "last" (default), -1000000 with "first".
 *     Unknown tags tie on the key; sortReleases() breaks that tie by string like the Python tuple does.
 *   sortReleases(tags, platform, unknown, keepOffChain) returns a new array of the original items; unknown is
 *     "last" or "first". With keepOffChain true, tags that are not on the platform chain stay, ordered by global
 *     axis position. resolve/ordinal/releaseKey/bits/bitOf/canonicalStoreTag take an optional platform (CP/TC/AP/FO).
 *   eraInfo(tag) returns {era, classic_label, key} for classic-era rows, else null. key is the German source text
 *     (ERA_KEY) and the translation key; UI code must translate it through the catalog.
 *   eraLabel(tag) is the compatibility wrapper classic_label + " · " + ERA_KEY.
 *   init(axisObject) replaces the embedded data (tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ReleaseAxis = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var AXIS_DATA = /* AXIS-DATA-BEGIN */{"legend":{"alias_bits":"Frozen bit of each string that is a key of the old mask tables (RELEASE_TO_BIT, live_method._REL_ALIASES); equals the old table value.","aliases":"Every other string that resolves to the row (old release tables, cache folders, dotted forms). The R prefix is optional on lookup. Strings that exist in several old tables with different meaning are listed in the note of the row; the bit of the old table decides.","bits":"Frozen bit positions of the persisted release mask (D21), exactly as in the concept table; the first entry is the primary bit of the row.","branches_from":"For a maintenance-line row, the key of its main-line fork point; null for main-line rows.","cache_folders":"Folder names in the PDF cache that belong to the row.","date":"Display value only (YYYY-MM-DD) or null; not used for ordering.","fo_era":"classic: Classic-era row (1-7), none: row belongs to no Foundation menu (8-9), foundation: from row 10.","key":"Fixed axis key; used in URLs and localStorage, never renamed.","labels":"Label of the row per platform CP/TC/AP/FO; null where the platform has no row (parenthesised entries of the concept table are not rows).","line":"Release line: main by default; a named maintenance line is separate from the main platform chain.","lineage_note":"Source note citing the Release Overview document/page evidence for a maintenance-line assignment.","note":"Ambiguity or origin remarks.","ordinal":"Fixed running number 1..23; the only ordering criterion across all release lines.","purpose":"Pinned release axis (CONCEPT-0064 section 7.6, D12). Row order is the fixed ordinal, never the date.","schema":"release-axis/v1","store_tags":"Tags written into the record store; the first one is the canonical one for aliases without an own store tag.","suppressed_aliases":"Aliases that resolve to the row but are suppressed (no own row, not shown).","suppressed_bits":"Bits that belong to a suppressed alias and are not part of bits."},"rows":[{"alias_bits":{"2.1":6,"2.1.20":6,"R2.1":6,"R2.1.20":6},"aliases":["R2.1.20","2.1.20","2.1","R2.1"],"bits":[6],"branches_from":null,"cache_folders":["R2.1.20"],"date":null,"fo_era":"classic","key":"2.1","labels":{"AP":null,"CP":"2.1","FO":null,"TC":null},"line":"main","ordinal":1,"store_tags":["R2.1.20"]},{"alias_bits":{"3.0":7,"3.0.7":7,"R3.0":7,"R3.0.7":7},"aliases":["R3.0.7","3.0.7","3.0","R3.0"],"bits":[7],"branches_from":null,"cache_folders":["R3.0.7"],"date":null,"fo_era":"classic","key":"3.0","labels":{"AP":null,"CP":"3.0","FO":null,"TC":null},"line":"main","ordinal":2,"store_tags":["R3.0.7"]},{"alias_bits":{"3.1":8,"3.1.5":8,"R3.1":8,"R3.1.5":8},"aliases":["R3.1.5","3.1.5","3.1","R3.1"],"bits":[8],"branches_from":null,"cache_folders":["R3.1.5"],"date":null,"fo_era":"classic","key":"3.1","labels":{"AP":null,"CP":"3.1","FO":null,"TC":null},"line":"main","ordinal":3,"store_tags":["R3.1.5"]},{"alias_bits":{"3.2":9,"3.2.3":9,"R3.2":9,"R3.2.3":9},"aliases":["R3.2.3","3.2.3","3.2","R3.2"],"bits":[9],"branches_from":"3.1","cache_folders":["R3.2.3"],"date":null,"fo_era":"classic","key":"3.2","labels":{"AP":null,"CP":"3.2","FO":null,"TC":null},"line":"CP-3.x","lineage_note":"Derived from Release Overview history: R3.2.3/AUTOSAR/CLASSIC/AUTOSAR_Release3.2_Overview_RevHistory.pdf p. 1, 3 (2014-02-28, preceding Release 3.1) and R4.0.3/AUTOSAR/CLASSIC/AUTOSAR_Release4.0_Overview_RevHistory.pdf p. 1, 3 (2013-03-15, preceding Release 3.1); see docs/CONCEPT-AUSSAGEN-UEBER-SNIPPETS.md, D18.","ordinal":4,"store_tags":["R3.2.3"]},{"alias_bits":{"4.0":10,"4.0.3":10,"R4.0":10,"R4.0.3":10},"aliases":["R4.0.3","4.0.3","4.0","R4.0"],"bits":[10],"branches_from":null,"cache_folders":["R4.0.3"],"date":null,"fo_era":"classic","key":"4.0","labels":{"AP":null,"CP":"4.0","FO":null,"TC":null},"line":"main","ordinal":5,"store_tags":["R4.0.3"]},{"alias_bits":{"4.1":11,"4.1.3":11,"R4.1":11,"R4.1.3":11},"aliases":["R4.1.3","4.1.3","4.1","R4.1"],"bits":[11],"branches_from":null,"cache_folders":["R4.1.3"],"date":null,"fo_era":"classic","key":"4.1","labels":{"AP":null,"CP":"4.1","FO":null,"TC":null},"line":"main","ordinal":6,"store_tags":["R4.1.3"]},{"alias_bits":{"4.2":12,"4.2.2":12,"R4.2":12,"R4.2.2":12},"aliases":["R4.2.2","4.2.2","4.2","R4.2"],"bits":[12],"branches_from":null,"cache_folders":["R4.2.2"],"date":null,"fo_era":"classic","key":"4.2","labels":{"AP":null,"CP":"4.2","FO":null,"TC":null},"line":"main","ordinal":7,"store_tags":["R4.2.2"]},{"alias_bits":{"1.1":1,"1.1.0":1,"R1.1.0":1},"aliases":["ATS-1.1","R1.1.0","1.1.0","1.1"],"bits":[1],"branches_from":null,"cache_folders":["R1.1.0"],"date":null,"fo_era":"none","key":"TC-1.1","labels":{"AP":null,"CP":null,"FO":null,"TC":"1.1.0"},"line":"main","note":"R1.1.0, 1.1.0 and 1.1 are Foundation numbering in the Foundation folders (R17-xx_R1.1.0) but the cache folder R1.1.0 is the Test Case (TC) row; the bit of the old tables (1) decides.","ordinal":8,"store_tags":["R1.1.0"]},{"alias_bits":{"1.2":2,"1.2.0":2,"R1.2.0":2},"aliases":["ATS-1.2","R1.2.0","1.2.0","1.2"],"bits":[2],"branches_from":null,"cache_folders":["R1.2.0"],"date":"2016-12-15","fo_era":"none","key":"TC-1.2","labels":{"AP":null,"CP":null,"FO":null,"TC":"1.2.0"},"line":"main","note":"R1.2.0, 1.2.0 and 1.2 are Foundation numbering in the Foundation folders (R17-xx_R1.2.0) but the cache folder R1.2.0 is the Test Case (TC) row; the bit of the old tables (2) decides.","ordinal":9,"store_tags":["R1.2.0"]},{"alias_bits":{"1.0":0,"1.0.0":0,"R1.0.0":0},"aliases":["R1.0.0","1.0.0","1.0","4.3.0","R4.3.0"],"bits":[0],"branches_from":null,"cache_folders":["R4.3.0"],"date":"2016-11-30","fo_era":"foundation","key":"FO-1.0","labels":{"AP":null,"CP":null,"FO":"1.0.0","TC":null},"line":"main","note":"Only artefact: the XSD of R4.3.0/AUTOSAR/FOUNDATION. Classic 4.3.0 is not a PDF release and is not a CP row.","ordinal":10,"store_tags":["R4.3.0"]},{"alias_bits":{"17-03":15,"17.03":15,"R17-03":15},"aliases":["R17-03","17-03","17.03","R17-03_R1.1.0"],"bits":[15],"branches_from":null,"cache_folders":["R17-03_R1.1.0"],"date":"2017-03-31","fo_era":"foundation","key":"R17-03","labels":{"AP":"17-03","CP":null,"FO":"1.1.0","TC":null},"line":"main","note":"FO 1.1.0 of this row is never written as R1.1.0 in the cache; the string R1.1.0 is the TC row (bit 1).","ordinal":11,"store_tags":["R17-03"]},{"alias_bits":{"17-10":16,"17.10":16,"R17-10":16},"aliases":["R17-10","17-10","17.10","R17-10_R1.2.0"],"bits":[16],"branches_from":null,"cache_folders":["R17-10_R1.2.0"],"date":"2017-10-27","fo_era":"foundation","key":"R17-10","labels":{"AP":"17-10","CP":null,"FO":"1.2.0","TC":null},"line":"main","note":"FO 1.2.0 of this row is never written as R1.2.0 in the cache; the string R1.2.0 is the TC row (bit 2).","ordinal":12,"store_tags":["R17-10"]},{"alias_bits":{"1.3":3,"1.3.0":3,"4.3":13,"4.3.1":13,"R1.3.0":3,"R4.3":13,"R4.3.1":13},"aliases":["R4.3.1","4.3.1","4.3","R4.3","R1.3.0","1.3.0","1.3"],"bits":[13,3],"branches_from":null,"cache_folders":["R4.3.1","R1.3.0"],"date":"2017-12-08","fo_era":"foundation","key":"4.3","labels":{"AP":null,"CP":"4.3","FO":"1.3.0","TC":null},"line":"main","note":"Merges Classic 4.3.1 (bit 13) and Foundation 1.3.0 (bit 3); store tags stay per platform, nothing is merged.","ordinal":13,"store_tags":["R4.3.1","R1.3.0"]},{"alias_bits":{"1.4":4,"1.4.0":4,"18-03":17,"18.03":17,"R1.4.0":4,"R18-03":17},"aliases":["R18-03","18-03","18.03","R18-03_R1.4.0","R1.4.0","1.4.0","1.4"],"bits":[17,4],"branches_from":null,"cache_folders":["R18-03_R1.4.0"],"date":"2018-03-29","fo_era":"foundation","key":"R18-03","labels":{"AP":"18-03","CP":null,"FO":"1.4.0","TC":null},"line":"main","ordinal":14,"store_tags":["R18-03"]},{"alias_bits":{"1.5":5,"1.5.0":5,"18-10":18,"18-10-1":19,"18.10":18,"18.10.1":19,"4.4":14,"4.4.0":14,"R1.5.0":5,"R18-10":18,"R18-10-1":19,"R18.10.1":19,"R4.4":14,"R4.4.0":14},"aliases":["R18-10","18-10","18.10","R4.4.0","4.4.0","4.4","R4.4","R1.5.0","1.5.0","1.5","R18-10_R4.4.0_R1.5.0","R18-10_R1.5.0","R18-10-1","18-10-1","R18.10.1","18.10.1"],"bits":[18,14,5],"branches_from":null,"cache_folders":["R18-10_R4.4.0_R1.5.0"],"date":"2018-10-31","fo_era":"foundation","key":"R18-10","labels":{"AP":"18-10","CP":"4.4","FO":"1.5.0","TC":null},"line":"main","note":"The bare string 1.5 is bit 5 in the old tables and ambiguous between rows 15 and 16; it is assigned to this row (1.5.0). R18-10-1 / R18.10.1 are the suppressed alias (bit 19, no own row).","ordinal":15,"store_tags":["R18-10"],"suppressed_aliases":["R18-10-1","18-10-1","R18.10.1","18.10.1"],"suppressed_bits":[19]},{"alias_bits":{"1.5.1":5,"19-03":20,"19.03":20,"R1.5.1":5,"R19-03":20},"aliases":["R19-03","19-03","19.03","R1.5.1","1.5.1"],"bits":[20,5],"branches_from":null,"cache_folders":["R19-03","R1.5.1"],"date":"2019-03-29","fo_era":"foundation","key":"R19-03","labels":{"AP":"19-03","CP":null,"FO":"1.5.1","TC":null},"line":"main","note":"R1.5.1 is not an own row (D11); it maps to this row for store tags and display while its mask bit stays 5 (D21).","ordinal":16,"store_tags":["R19-03"]},{"alias_bits":{"19-11":21,"19.11":21,"R19-11":21},"aliases":["R19-11","19-11","19.11"],"bits":[21],"branches_from":null,"cache_folders":["R19-11"],"date":"2019-11-28","fo_era":"foundation","key":"R19-11","labels":{"AP":"19-11","CP":"19-11","FO":"19-11","TC":null},"line":"main","ordinal":17,"store_tags":["R19-11"]},{"alias_bits":{"20-11":22,"20.11":22,"R20-11":22},"aliases":["R20-11","20-11","20.11"],"bits":[22],"branches_from":null,"cache_folders":["R20-11"],"date":null,"fo_era":"foundation","key":"R20-11","labels":{"AP":"20-11","CP":"20-11","FO":"20-11","TC":null},"line":"main","ordinal":18,"store_tags":["R20-11"]},{"alias_bits":{"21-11":23,"21.11":23,"R21-11":23},"aliases":["R21-11","21-11","21.11"],"bits":[23],"branches_from":null,"cache_folders":["R21-11"],"date":null,"fo_era":"foundation","key":"R21-11","labels":{"AP":"21-11","CP":"21-11","FO":"21-11","TC":null},"line":"main","ordinal":19,"store_tags":["R21-11"]},{"alias_bits":{"22-11":24,"22.11":24,"R22-11":24},"aliases":["R22-11","22-11","22.11"],"bits":[24],"branches_from":null,"cache_folders":["R22-11"],"date":null,"fo_era":"foundation","key":"R22-11","labels":{"AP":"22-11","CP":"22-11","FO":"22-11","TC":null},"line":"main","ordinal":20,"store_tags":["R22-11"]},{"alias_bits":{"23-11":25,"23.11":25,"R23-11":25},"aliases":["R23-11","23-11","23.11"],"bits":[25],"branches_from":null,"cache_folders":["R23-11"],"date":null,"fo_era":"foundation","key":"R23-11","labels":{"AP":"23-11","CP":"23-11","FO":"23-11","TC":null},"line":"main","ordinal":21,"store_tags":["R23-11"]},{"alias_bits":{"24-11":26,"24.11":26,"R24-11":26},"aliases":["R24-11","24-11","24.11"],"bits":[26],"branches_from":null,"cache_folders":["R24-11"],"date":null,"fo_era":"foundation","key":"R24-11","labels":{"AP":"24-11","CP":"24-11","FO":"24-11","TC":null},"line":"main","ordinal":22,"store_tags":["R24-11"]},{"alias_bits":{"25-11":27,"25.11":27,"R25-11":27},"aliases":["R25-11","25-11","25.11"],"bits":[27],"branches_from":null,"cache_folders":["R25-11"],"date":null,"fo_era":"foundation","key":"R25-11","labels":{"AP":"25-11","CP":"25-11","FO":"25-11","TC":null},"line":"main","ordinal":23,"store_tags":["R25-11"]},{"alias_bits":{"26-11":28,"26.11":28,"R26-11":28},"aliases":["R26-11","26-11","26.11"],"bits":[28],"branches_from":null,"cache_folders":["R26-11"],"date":null,"fo_era":"foundation","key":"R26-11","labels":{"AP":"26-11","CP":"26-11","FO":"26-11","TC":null},"line":"main","ordinal":24,"store_tags":["R26-11"]}]}/* AXIS-DATA-END */;

  var PLATFORMS = ["CP", "TC", "AP", "FO"];
  var ERA_KEY = "Classic-Ära";
  var UNKNOWN_SPAN = 1000000;
  var hasOwn = Object.prototype.hasOwnProperty;

  var rows = [];
  var byName = Object.create(null);

  function candidates(tag) {
    var s = String(tag === null || tag === undefined ? "" : tag).trim();
    if (!s) { return []; }
    var out = [s];
    if (s.charAt(0) === "R") { out.push(s.slice(1)); }
    else if (s.charAt(0) === "r") { out.push(s.slice(1)); out.push("R" + s.slice(1)); }
    else { out.push("R" + s); }
    return out;
  }

  function bare(s) {
    return (s.charAt(0) === "R" || s.charAt(0) === "r") ? s.slice(1) : s;
  }

  // Mirror of _DEFAULT_LINEAGE in _src/lib_release_axis.py (D18): defaults for axis files without line fields.
  var DEFAULT_LINEAGE = {
    "3.2": {
      line: "CP-3.x",
      branches_from: "3.1",
      lineage_note: "Derived from Release Overview history: " +
        "R3.2.3/AUTOSAR/CLASSIC/AUTOSAR_Release3.2_Overview_RevHistory.pdf p. 1, 3 " +
        "(2014-02-28, preceding Release 3.1) and " +
        "R4.0.3/AUTOSAR/CLASSIC/AUTOSAR_Release4.0_Overview_RevHistory.pdf p. 1, 3 " +
        "(2013-03-15, preceding Release 3.1); see docs/CONCEPT-AUSSAGEN-UEBER-SNIPPETS.md, D18."
    }
  };

  function init(axis) {
    AXIS_DATA = axis;
    rows = axis.rows.slice().sort(function (a, b) { return a.ordinal - b.ordinal; });
    byName = Object.create(null);
    rows.forEach(function (row) {
      var lineage = DEFAULT_LINEAGE[row.key] || {};
      if (!("line" in row)) { row.line = lineage.line || "main"; }
      if (!("branches_from" in row)) { row.branches_from = lineage.branches_from === undefined ? null : lineage.branches_from; }
      if ("lineage_note" in lineage && !("lineage_note" in row)) { row.lineage_note = lineage.lineage_note; }
      var names = [row.key].concat(row.aliases || [], row.cache_folders || [], row.store_tags || []);
      names.forEach(function (name) {
        if (!(name in byName)) { byName[name] = row; }
      });
    });
  }

  function hit(tag, platform) {
    if (platform !== undefined && platform !== null) {
      if (PLATFORMS.indexOf(platform) < 0) {
        throw new Error("unknown platform: " + JSON.stringify(platform));
      }
      var c0 = candidates(tag);
      var norms = Object.create(null);
      for (var i = 0; i < c0.length; i++) { norms[bare(c0[i])] = true; }
      if (c0.length) {
        for (var ri = 0; ri < rows.length; ri++) {
          var lab = rows[ri].labels[platform];
          if (lab === null || lab === undefined) { continue; }
          if (norms[bare(String(lab))]) { return rows[ri]; }
        }
      }
    }
    var c = candidates(tag);
    for (var j = 0; j < c.length; j++) {
      if (c[j] in byName) { return byName[c[j]]; }
    }
    return null;
  }

  function resolve(tag, platform) { return hit(tag, platform); }

  function isReleaseTag(s) { return typeof s === "string" && hit(s) !== null; }

  function ordinal(tag, platform) {
    var row = hit(tag, platform);
    return row ? row.ordinal : null;
  }

  function releaseKey(tag, unknown, platform) {
    unknown = unknown === undefined ? "last" : unknown;
    if (unknown !== "first" && unknown !== "last") { throw new Error("unknown must be 'first' or 'last'"); }
    var row = hit(tag, platform);
    if (row) { return row.ordinal * 1000; }
    return unknown === "first" ? -UNKNOWN_SPAN : UNKNOWN_SPAN;
  }

  function label(tag, platform) {
    var plat = PLATFORMS.indexOf(platform) >= 0 ? platform : null;
    var row = hit(tag, plat);
    if (!row) { return null; }
    var v = hasOwn.call(row.labels, platform) ? row.labels[platform] : null;
    return v === undefined ? null : v;
  }

  function onPlatform(r, platform) { return r.labels[platform] !== null && r.labels[platform] !== undefined; }

  // Without line: all lines of the platform in ordinal order; with line: only that line (D18).
  function chain(platform, line) {
    if (PLATFORMS.indexOf(platform) < 0) { throw new Error("unknown platform: " + JSON.stringify(platform)); }
    var own = rows.filter(function (r) { return onPlatform(r, platform); });
    if (line === undefined || line === null) { return own.map(function (r) { return r.key; }); }
    if (!own.some(function (r) { return (r.line || "main") === line; })) {
      throw new Error("unknown line for " + platform + ": " + JSON.stringify(line));
    }
    return own.filter(function (r) { return (r.line || "main") === line; }).map(function (r) { return r.key; });
  }

  function lineOf(tag, platform) {
    if (PLATFORMS.indexOf(platform) < 0) { throw new Error("unknown platform: " + JSON.stringify(platform)); }
    var row = hit(tag, platform);
    if (!row || !onPlatform(row, platform)) { return null; }
    return row.line || "main";
  }

  function sortReleases(tags, platform, unknown, keepOffChain) {
    var items = Array.prototype.slice.call(tags);
    if (platform !== undefined && platform !== null) {
      var onChain = chain(platform);
      if (!keepOffChain) {
        items = items.filter(function (t) {
          var row = hit(t, platform);
          return row !== null && onChain.indexOf(row.key) >= 0;
        });
      }
    }
    unknown = unknown === undefined ? "last" : unknown;
    if (unknown !== "first" && unknown !== "last") { throw new Error("unknown must be 'first' or 'last'"); }
    var decorated = items.map(function (t) {
      return { tag: t, key: releaseKey(t, unknown, platform), text: hit(t, platform) ? "" : String(t) };
    });
    decorated.sort(function (a, b) {
      if (a.key !== b.key) { return a.key - b.key; }
      return a.text < b.text ? -1 : (a.text > b.text ? 1 : 0);
    });
    return decorated.map(function (d) { return d.tag; });
  }

  // Neighbours follow the row's own line; a branch's first row points back to its fork point.
  function neighbour(tag, platform, step) {
    var row = hit(tag, platform);
    var line = lineOf(tag, platform);
    if (line === null) { return null; }
    var keys = chain(platform, line);
    if (!row || keys.indexOf(row.key) < 0) { return null; }
    var idx = keys.indexOf(row.key);
    var i = idx + step;
    if (i >= 0 && i < keys.length) { return keys[i]; }
    if (step === -1 && idx === 0) { return row.branches_from === undefined ? null : row.branches_from; }
    return null;
  }

  function predecessor(tag, platform) { return neighbour(tag, platform, -1); }
  function successor(tag, platform) { return neighbour(tag, platform, 1); }

  function foEra(tag) {
    var row = hit(tag);
    return row ? row.fo_era : null;
  }

  function eraInfo(tag) {
    var row = hit(tag);
    if (!row || row.fo_era !== "classic") { return null; }
    return { era: "classic", classic_label: row.labels.CP, key: ERA_KEY };
  }

  function eraLabel(tag) {
    var info = eraInfo(tag);
    if (!info) { return null; }
    return info.classic_label + " · " + ERA_KEY;
  }

  function bits(tag, platform) {
    var row = hit(tag, platform);
    return row ? row.bits.slice() : [];
  }

  function bitOf(tag, platform) {
    /* D21: bits are frozen and alias-specific; they never follow a platform-redirected row. */
    var row = hit(tag, platform);
    if (!row) { return null; }
    var ab = row.alias_bits || {};
    var c = candidates(tag);
    var i;
    for (i = 0; i < c.length; i++) {
      if (hasOwn.call(ab, c[i])) { return ab[c[i]]; }
    }
    if (platform !== undefined && platform !== null) {
      var base = hit(tag);
      if (base) {
        var ab2 = base.alias_bits || {};
        for (i = 0; i < c.length; i++) {
          if (hasOwn.call(ab2, c[i])) { return ab2[c[i]]; }
        }
      }
      var lab = row.labels[platform];
      if (lab) {
        var lc = candidates(lab);
        for (i = 0; i < lc.length; i++) {
          if (hasOwn.call(ab, lc[i])) { return ab[lc[i]]; }
        }
      }
    }
    return row.bits[0];
  }

  function rowsForBit(bit) {
    return rows.filter(function (r) {
      return r.bits.indexOf(bit) >= 0 || (r.suppressed_bits || []).indexOf(bit) >= 0;
    });
  }

  function canonicalStoreTag(tag, platform) {
    var row = hit(tag, platform);
    if (!row || !row.store_tags || !row.store_tags.length) { return null; }
    if (platform !== undefined && platform !== null) {
      var lab = row.labels[platform];
      if (lab) {
        var fromLabel = "R" + lab;
        if (row.store_tags.indexOf(fromLabel) >= 0) { return fromLabel; }
      }
    }
    var c = candidates(tag);
    for (var i = 0; i < c.length; i++) {
      if (row.store_tags.indexOf(c[i]) >= 0) { return c[i]; }
    }
    return row.store_tags[0];
  }

  function isSuppressed(tag) {
    var row = hit(tag);
    if (!row) { return false; }
    var sup = row.suppressed_aliases || [];
    return candidates(tag).some(function (c) { return sup.indexOf(c) >= 0; });
  }

  if (AXIS_DATA) { init(AXIS_DATA); }

  return {
    PLATFORMS: PLATFORMS,
    init: init,
    resolve: resolve,
    ordinal: ordinal,
    releaseKey: releaseKey,
    sortReleases: sortReleases,
    label: label,
    chain: chain,
    lineOf: lineOf,
    predecessor: predecessor,
    successor: successor,
    foEra: foEra,
    eraInfo: eraInfo,
    eraLabel: eraLabel,
    bits: bits,
    bitOf: bitOf,
    rowsForBit: rowsForBit,
    canonicalStoreTag: canonicalStoreTag,
    isSuppressed: isSuppressed,
    isReleaseTag: isReleaseTag
  };
});
