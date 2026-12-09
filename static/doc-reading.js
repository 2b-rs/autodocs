/*
 * doc-reading.js — Lesesicht und Zahlen auf Dokumentseiten ohne Anforderungen (Eigentümer 07.12.: »sollte es dann
 * nicht trotzdem eine Leseansicht geben? … Anzahl von Snippets und Aussagen könnte hier genannt werden«).
 *
 * Der Block section[data-doc-reading] (lib_document_reading.reading_block) nennt je Release mit Lesefolge einen Link
 * in die Lesesicht (versions.html?tab=doc&rd=…&hr=…). Dieses Skript (geladen von doc-page.js) zeigt nur den Eintrag des
 * gewählten Release (#release=…; sonst den neuesten, dann mit dem Satz »… stammt aus Release X«) und setzt dessen
 * Zahlen ein:
 *   snippets  Zeilen der Lesefolge versions/einheiten <rd>/~lesefolge/<hr>, die die Lesesicht zeigt (SU-/FIG-, ohne trace)
 *   aussagen  Summe des Felds a dieser Zeilen (s7.frozen_packs: Zerlegung wie die Markierung der Lesesicht); fehlt a an
 *             einer Zeile (Bau vor Version 25), bleibt »–«
 *   belege    Ontologie-Familie versions/explorer/ontology, Schlüssel dokumente/<rd>, Feld belege[<hr>] (s7.onto_export);
 *             kein Schlüssel heißt 0, wenn die Marke dokumente/~stand da ist (Bau ab Version 4), sonst »–«
 * Fehlt ein Wert, bleibt »–« mit einer verborgenen, benannten Lücke (E7). Zahlen im Format der Seitensprache. Kein
 * innerHTML. Ein Block statt einer Fabrikfunktion; der reine Teil ist unter Node als module.exports prüfbar.
 */
{
  const drUnitId = /^(?:SU|FIG)-[0-9a-f]{16}(?:-\d+)?$/;

  const drReleaseOf = function (hash) {
    const m = /(?:^|&)release=([^&]*)/.exec(String(hash || "").replace(/^#/, ""));
    if (!m) return "";
    try { return decodeURIComponent(m[1]).trim(); } catch (e) { return m[1]; }
  };

  /** Index des Eintrags zum Release; ohne Treffer der erste (neueste, reading_block ordnet absteigend). */
  const drPick = function (releases, wanted) {
    const at = releases.indexOf(wanted);
    if (at >= 0) return at;
    return releases.length ? 0 : -1;
  };

  /** Steht der gezeigte Eintrag at für ein anderes als das gewählte Release (wanted ohne Lesefolge)? Ohne Wahl nein. */
  const drOther = function (releases, wanted, at) {
    return !!wanted && at >= 0 && releases[at] !== wanted;
  };

  const drShown = function (row) {
    return !!row && typeof row.id === "string" && drUnitId.test(row.id) && row.kind !== "trace";
  };

  /** {snippets, aussagen} einer Lesefolge; ohne Zeilen beide null, ohne Feld a an einer Zeile die Aussagen null. */
  const drReadingCounts = function (lesefolge) {
    const units = lesefolge && Array.isArray(lesefolge.units) ? lesefolge.units : null;
    if (!units) return { snippets: null, aussagen: null };
    const rows = units.filter(drShown);
    const counted = rows.every(function (row) { return typeof row.a === "number"; });
    const sum = rows.reduce(function (total, row) { return total + (row.a || 0); }, 0);
    return { snippets: rows.length, aussagen: counted ? sum : null };
  };

  /** Ontologie-Belege des Release-Ordners; ein Dokument ohne Eintrag für den Ordner hat 0 Belege. */
  const drEvidenceCount = function (entry, folder) {
    const per = entry && entry.belege && typeof entry.belege === "object" ? entry.belege : {};
    return typeof per[folder] === "number" ? per[folder] : 0;
  };

  const drFormat = function (value, lang) {
    if (typeof value !== "number" || !isFinite(value)) return "–";
    try { return value.toLocaleString(lang || undefined); } catch (e) { return String(value); }
  };

  // ------------------------------------------------------------------ DOM
  const drGap = function (doc, kind) {
    const tpl = doc.createElement("template");
    tpl.className = "gap-hidden";
    tpl.setAttribute("data-gap-kind", kind);
    return tpl;
  };

  const drStaticBase = function (doc) {
    const own = doc.querySelector('script[src*="doc-reading.js"]');
    return own ? own.getAttribute("src").replace(/[^/]*$/, "") : "";
  };

  let drKShard = null;
  const drLoadKShard = function (win, base) {
    if (win.KShard) return Promise.resolve(win.KShard);
    if (drKShard) return drKShard;
    drKShard = new Promise(function (resolve, reject) {
      const sc = win.document.createElement("script");
      sc.src = base + "kshard.js";
      sc.onload = function () { return win.KShard ? resolve(win.KShard) : reject(new Error("kshard")); };
      sc.onerror = function () { reject(new Error("kshard")); };
      win.document.head.appendChild(sc);
    });
    return drKShard;
  };

  const drJson = function (family, key) {
    return family.getText(key).then(function (text) { return JSON.parse(text); });
  };

  const drSet = function (item, name, value, gapKind) {
    const dd = item.querySelector('dd[data-count="' + name + '"]');
    if (!dd) return;
    dd.textContent = drFormat(value, item.ownerDocument.documentElement.getAttribute("lang") || "");
    if (value == null && gapKind) dd.appendChild(drGap(item.ownerDocument, gapKind));
  };

  const drFillReading = function (item, families, rd, hr) {
    drJson(families.einheiten, rd + "/~lesefolge/" + hr).then(function (entry) {
      const counts = drReadingCounts(entry);
      drSet(item, "snippets", counts.snippets, "reading:lesefolge units");
      drSet(item, "aussagen", counts.aussagen, "reading:lesefolge a");
    }, function () {
      drSet(item, "snippets", null, "reading:lesefolge " + rd + " " + hr);
      drSet(item, "aussagen", null, "");
    });
  };

  // Kein Schlüssel: mit Marke (Bau ab s7.onto_export 4) keine Belege, ohne Marke unbekannt.
  const drNoEvidenceKey = function (item, families) {
    drJson(families.ontologie, "dokumente/~stand").then(function () {
      drSet(item, "belege", 0, "");
    }, function () {
      drSet(item, "belege", null, "reading:ontology dokumente/~stand");
    });
  };

  const drFillEvidence = function (item, families, rd, hr) {
    drJson(families.ontologie, "dokumente/" + rd).then(function (entry) {
      drSet(item, "belege", drEvidenceCount(entry, hr), "");
    }, function (err) {
      if (err && err.gap === "missing") drNoEvidenceKey(item, families);
      else drSet(item, "belege", null, "reading:ontology dokumente");
    });
  };

  const drFill = function (item, families) {
    if (item.getAttribute("data-filled")) return;
    item.setAttribute("data-filled", "1");
    const rd = item.getAttribute("data-rd") || "";
    const hr = item.getAttribute("data-hr") || "";
    drFillReading(item, families, rd, hr);
    drFillEvidence(item, families, rd, hr);
  };

  const drShow = function (win, section, families) {
    const items = Array.prototype.slice.call(section.querySelectorAll("li[data-release]"));
    const releases = items.map(function (li) { return li.getAttribute("data-release") || ""; });
    const wanted = drReleaseOf(win.location.hash);
    const at = drPick(releases, wanted);
    items.forEach(function (li, i) {
      li.hidden = i !== at;
      // Satz »… stammt aus Release X« (lib_document_reading._other_release_note), nur am gezeigten Ersatzeintrag
      const note = li.querySelector(".document-reading-other");
      if (note) note.hidden = !(i === at && drOther(releases, wanted, at));
    });
    if (at >= 0 && families) drFill(items[at], families);
  };

  const drStart = function (win) {
    const doc = win && win.document;
    const section = doc && doc.querySelector("section[data-doc-reading]");
    if (!section || section.getAttribute("data-reading-bound")) return;
    section.setAttribute("data-reading-bound", "1");
    const base = drStaticBase(doc);
    drShow(win, section, null);
    drLoadKShard(win, base).then(function (KShard) {
      const root = base.replace(/static\/$/, "");
      const families = {
        einheiten: KShard.open(root + "versions/einheiten/"),
        ontologie: KShard.open(root + "versions/explorer/ontology/")
      };
      drShow(win, section, families);
      win.addEventListener("hashchange", function () { drShow(win, section, families); });
    }, function () {
      section.appendChild(drGap(doc, "reading:kshard.js"));
    });
  };

  const drApi = {
    releaseOf: drReleaseOf, pick: drPick, otherRelease: drOther, readingCounts: drReadingCounts,
    evidenceCount: drEvidenceCount,
    formatCount: drFormat, start: drStart
  };
  if (typeof module === "object" && module && module.exports) module.exports = drApi;
  if (typeof globalThis !== "undefined") globalThis.DocReading = drApi;
  if (typeof window !== "undefined" && window.document) {
    if (window.document.readyState === "loading") {
      window.document.addEventListener("DOMContentLoaded", function () { drStart(window); });
    } else {
      drStart(window);
    }
  }
}
