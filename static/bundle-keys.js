/*
 * bundle-keys.js — dieselben Schlüssel wie _src/tools/bundle_keys.py
 * (docs/architektur/ablage-konzept.md §2). Nur ASCII, ohne Steuerzeichen.
 * Der Wert einer Bildlage ([Paket, Versatz, Länge]) wird hier nicht gebaut.
 * Ohne Seite steht 00000, ohne Dokument ~. Das sind Ersatzwerte, keine Verbote.
 * Einheiten- und Lesefolge-Schlüssel nutzen den Dokumentstamm: AUTOSAR_ und ein
 * folgendes oder alleinstehendes CP_/AP_/FO_/TC_ fallen weg (bundle_keys.canonical_doc).
 * Bleibt der Stamm leer, bleibt der geprüfte Ausgangswert. Bildlagen behalten die
 * rohe Dokumentkennung. Restfassungen heißen k:r/<stamm>.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.BundleKeys = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function part(label, value, slash) {
    if (typeof value !== "string" || value === "") throw new Error(label + " fehlt");
    var i;
    for (i = 0; i < value.length; i++) {
      var code = value.charCodeAt(i);
      if (code > 127 || code < 32 || code === 127) {
        throw new Error(label + " muss ASCII ohne Steuerzeichen sein: " + JSON.stringify(value));
      }
    }
    if (slash) {
      var pieces = value.split("/");
      for (i = 0; i < pieces.length; i++) {
        if (pieces[i] === "" || pieces[i] === "." || pieces[i] === "..") {
          throw new Error(label + " ist kein Pfad: " + JSON.stringify(value));
        }
      }
    } else if (value.indexOf("/") >= 0) {
      throw new Error(label + " enthält einen Schrägstrich: " + JSON.stringify(value));
    }
    return value;
  }

  function doc(value) {
    if (value === undefined || value === null || value === "") return "~";
    return part("Dokument", value, false);
  }

  var DOC_STEM = /^(?:AUTOSAR_(?:(?:CP|AP|FO|TC)_)?|(?:CP|AP|FO|TC)_)/;

  function stripExt(raw) {
    var low = raw.toLowerCase();
    if (low.slice(-8) === ".xsd.zip" || low.slice(-8) === ".pdf.pdf") return raw.slice(0, -8);
    var dot = raw.lastIndexOf(".");
    if (dot > 0) {
      var ext = raw.slice(dot + 1);
      if (ext && !/^\d+$/.test(ext)) return raw.slice(0, dot);
    }
    return raw;
  }

  function canonicalDoc(value) {
    if (value === undefined || value === null || value === "") return "~";
    var raw = part("Dokument", value, false);
    if (!/^(?:AUTOSAR_|CP_|AP_|FO_|TC_)/.test(raw)) return raw;
    var stem = stripExt(raw).replace(DOC_STEM, "");
    if (stem === "" || stem === raw) return raw;
    return part("Dokument", stem, false);
  }

  function page(seite) {
    if (seite === undefined || seite === null) return "00000";
    if (typeof seite !== "number" || !isFinite(seite) || Math.floor(seite) !== seite) {
      throw new TypeError("Seite muss int sein, ist " + (seite === null ? "NoneType" : typeof seite));
    }
    if (seite === 0) return "00000";
    if (seite < 1 || seite > 99999) throw new Error("Seite muss zwischen 1 und 99999 liegen, ist " + seite);
    var text = String(seite);
    while (text.length < 5) text = "0" + text;
    return text;
  }

  function listenKey(liste, spalte, block) {
    if (!Number.isInteger(block) || block < 0 || block > 99999999) {
      throw new Error("Block außerhalb des achtstelligen Bereichs");
    }
    return part("Liste", liste, false) + "/" + part("Spalte", spalte, false) + "/" +
      String(block).padStart(8, "0");
  }

  function dataKey(stamm) {
    return part("Stamm", stamm, false) + ".json";
  }

  function restKey(stamm) {
    return "k:r/" + part("Stamm", stamm, false);
  }

  function einheitenKey(document, seite, kennung) {
    return canonicalDoc(document) + "/" + page(seite) + "/" + part("Kennung", kennung, false);
  }

  function lesefolgeKey(document, release) {
    return canonicalDoc(document) + "/~lesefolge/" + part("Release", release, false);
  }

  function routeKey(kennung) { return part("Kennung", kennung, false); }

  function paarKey(document, von, nach) {
    var left = part("Von", von, false);
    var right = part("Nach", nach, false);
    if (left.indexOf("__") >= 0 || right.indexOf("__") >= 0) {
      throw new Error("Von und Nach dürfen __ nicht enthalten");
    }
    return doc(document) + "/" + left + "__" + right;
  }

  function fassungKey(document, release) { return doc(document) + "/~fassung/" + part("Release", release, false); } function stammKey(document) { return "~stamm/" + canonicalDoc(document); }

  function uebersetzungKey(lang, quelle, art, ident, sourceFp) {
    if (art !== "doc" && art !== "modul") throw new Error("Art muss doc oder modul sein, ist " + JSON.stringify(art));
    var name = part("Id", ident, false);
    var fingerprint = part("source_fp", sourceFp, false);
    if (name.indexOf("@") >= 0 || fingerprint.indexOf("@") >= 0) {
      throw new Error("Id und source_fp dürfen @ nicht enthalten");
    }
    return part("Sprache", lang, false) + "/" + part("Quelle", quelle, false) + "/" + art + "/" + name + "@" + fingerprint;
  }

  function leitfadenKey(lang, seitenpfad, leitfadenId, fassung) {
    return part("Sprache", lang, false) + "/" + part("Seitenpfad", seitenpfad, true) + "/" +
      part("Leitfaden", leitfadenId, false) + "/" + part("Fassung", fassung, false);
  }

  function seitenSlotKey(lang, digest) {
    var token = part("Digest", digest, false);
    if (!/^[0-9a-f]{64}$/.test(token)) throw new Error("Digest muss 64 Hex-Zeichen sein");
    return part("Sprache", lang, false) + "/" + token;
  }

  function dossierKey(seitenpfad, dossierId) {
    return part("Seitenpfad", seitenpfad, true) + "/" + part("Dossier", dossierId, false);
  }

  function bildlageKey(document, seite, kennung, seg, release) {
    var name = part("Kennung", kennung, false);
    var segment = part("Segment", seg, false);
    if (name.indexOf("#") >= 0 || segment.indexOf("@") >= 0) {
      throw new Error("Kennung darf # nicht enthalten, Segment kein @");
    }
    var key = doc(document) + "/" + page(seite) + "/" + name + "#" + segment;
    if (release === undefined || release === null) return key;
    return key + "@" + part("Release", release, false);
  }

  function bildlageFigurKey(document, seite, figId) {
    var name = part("Figur", figId, false);
    if (name.indexOf("#") >= 0) throw new Error("Figur darf # nicht enthalten");
    return doc(document) + "/" + page(seite) + "/" + name;
  }

  return {
    listenKey: listenKey,
    dataKey: dataKey,
    restKey: restKey,
    canonicalDoc: canonicalDoc,
    einheitenKey: einheitenKey,
    lesefolgeKey: lesefolgeKey,
    routeKey: routeKey,
    paarKey: paarKey, fassungKey: fassungKey, stammKey: stammKey,
    uebersetzungKey: uebersetzungKey,
    leitfadenKey: leitfadenKey,
    seitenSlotKey: seitenSlotKey, seitenKarteKey: routeKey,
    dossierKey: dossierKey,
    bildlageKey: bildlageKey,
    bildlageFigurKey: bildlageFigurKey
  };
});
