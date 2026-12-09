/*
 * evidence-sections.js — Abschnitte des Versions-Explorers auf den kanonischen Belegseiten
 * (spec/snippets/<stamm>.html, spec/figures/FIG-*.html).
 *
 * Das Detail kommt aus versions/route (Kennung → Einheiten-Schlüssel) und versions/einheiten
 * (Wortlaut über static/wortlaut.js). Eine fehlende Einheit oder ein fehlendes Paket ist eine
 * benannte Lücke, nie eine leere Zeichenkette. Ohne Skript bleibt der Hinweis mit dem Explorer-Link.
 */
var EVIDENCE_SERIES_NOTE = {
  de: "Zuordnungen der Bildreihe (Basis {id}), wie im Versions-Explorer.",
  en: "Mappings of the figure series (base {id}), as in the Versions Explorer.",
  es: "Asignaciones de la serie de figuras (base {id}), como en el Explorador de versiones.",
  pt: "Associações da série de figuras (base {id}), tal como no Explorador de versões.",
  fr: "Correspondances de la série de figures (base {id}), comme dans l’Explorateur des versions.",
  ru: "Сопоставления серии рисунков (база {id}), как в обозревателе версий.",
  ar: "ارتباطات سلسلة الأشكال (الأساس {id})، كما في مستكشف الإصدارات.",
  hi: "चित्र श्रृंखला (आधार {id}) के मिलान, जैसा संस्करण एक्सप्लोरर में है।",
  ko: "그림 시리즈(기준 {id})의 매핑(버전 탐색기와 동일).",
  zh: "图系列（基准 {id}）的映射，与版本浏览器中一致。",
  nl: "Koppelingen van de figurenreeks (basis {id}), zoals in de Versieverkenner.",
  id: "Pemetaan seri gambar (basis {id}), seperti di Penjelajah Versi.",
  bn: "চিত্র সিরিজের (ভিত্তি {id}) ম্যাপিং, সংস্করণ অনুসন্ধানের মতো।",
  ja: "図シリーズ（基準 {id}）の対応付け（バージョンエクスプローラーと同様）。",
  he: "מיפויי סדרת האיורים (בסיס {id}), כמו בסייר הגרסאות."
};

function evidencePageLang() {
  if (typeof document !== "undefined" && document.documentElement) {
    return String(document.documentElement.getAttribute("lang") || "de").slice(0, 2).toLowerCase();
  }
  return "de";
}

function evidenceTargetLabel(lang, key, vars) {
  var all = (typeof window !== "undefined" && window.VE_I18N) || {};
  var local = all[lang] || all.en || {};
  var fallback = (lang === "de" ? all.de : all.en) || {};
  var text = local[key] != null ? local[key] : (fallback[key] != null ? fallback[key] : key);
  if (vars) Object.keys(vars).forEach(function (name) { text = text.split("{" + name + "}").join(vars[name]); });
  return text;
}

function evidenceSeriesNote(lang, info, esc) {
  var template = EVIDENCE_SERIES_NOTE[lang] || EVIDENCE_SERIES_NOTE.en;
  var parts = template.split("{id}");
  var note = parts.length > 1
    ? esc(parts[0]) + "<code>" + esc(info.id) + "</code>" + esc(parts.slice(1).join("{id}"))
    : esc(template);
  return '<p class="ev-muted">' + note + "</p>";
}

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.EvidenceSections = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function spanText(rels) {
    rels = rels || [];
    return rels.length > 1 ? rels[0] + " → " + rels[rels.length - 1] : (rels[0] || "–");
  }

  function recordHref(root, id) {
    return root + "spec/record.html?id=" + encodeURIComponent(id);
  }

  function targetsHtml(info, series, root, labels) {
    var lang = evidencePageLang(), t = labels || evidenceTargetLabel.bind(null, lang);
    var targets = info.targets || [];
    var h = "<h3>" + esc(t("targets_head", { n: targets.length })) + "</h3>";
    if (series) h += evidenceSeriesNote(lang, info, esc);
    if (!targets.length) return h + '<p class="ev-muted">' + esc(t("no_data")) + "</p>";
    h += '<ul class="ev-targets">';
    targets.forEach(function (tg) {
      var bits = [];
      if (tg.rel && tg.rel.length) bits.push(esc(spanText(tg.rel)));
      if (tg.role) bits.push('<span class="ev-role ev-role-' + esc(tg.role) + '">' + esc(t("role_" + tg.role)) + "</span>");
      if (tg.conf != null) bits.push(esc(t("conf", { p: Math.round(tg.conf * 100) })));
      if (tg.m) bits.push(esc(t("by", { m: tg.m })));
      h += '<li><a class="swsref" href="' + esc(recordHref(root, tg.id)) + '"><code>' + esc(tg.id) + "</code></a>" +
        (bits.length ? '<div class="ev-meta">' + bits.join('<span aria-hidden="true"> · </span>') + "</div>" : "") +
        (tg.why ? '<div class="ev-why"><span>' + esc(t("why")) + ":</span> " + esc(tg.why) + "</div>" : "") + "</li>";
    });
    return h + "</ul>";
  }

  function gapHtml(err) {
    var message = err && err.message ? err.message : "Daten fehlen: Wortlaut";
    var kind = err && err.gap ? err.gap : "wortlaut";
    return '<section class="ev-card" data-gap="' + esc(kind) + '"><p class="ev-muted">' + esc(message) + "</p></section>";
  }

  function loadDetail(id, ctx) {
    var Wortlaut = (ctx && ctx.Wortlaut) || (typeof globalThis !== "undefined" ? globalThis.Wortlaut : null);
    if (!Wortlaut || typeof Wortlaut.unitById !== "function") {
      return Promise.reject(Wortlaut && Wortlaut.Luecke ? Wortlaut.Luecke("Daten fehlen: wortlaut.js", "wortlaut.js") : new Error("Daten fehlen: wortlaut.js"));
    }
    var root = (ctx && ctx.root) || "";
    return Wortlaut.unitById(root, id, ctx).then(function (got) {
      return { id: id, key: got.key, info: got.entry };
    });
  }

  return {
    esc: esc,
    targetsHtml: targetsHtml,
    gapHtml: gapHtml,
    loadDetail: loadDetail
  };
});

(function () {
  "use strict";
  if (typeof document === "undefined") return;
  var script = document.currentScript;
  var m = /^(.*\/)static\/evidence-sections\.js(?:[?#].*)?$/.exec((script && script.src) || "");
  var ROOT = m ? m[1] : "../../";
  var api = window.EvidenceSections;
  if (!api) return;

  function labels() {
    var I = (window.VE_I18N && window.VE_I18N.de) || {};
    return function (key, vars) {
      var s = I[key] != null ? I[key] : key;
      if (vars) Object.keys(vars).forEach(function (k) { s = s.split("{" + k + "}").join(vars[k]); });
      return s;
    };
  }

  function run() {
    var host = document.querySelector("[data-evidence-sections]");
    if (!host) return;
    var t = labels();
    if (!window.Wortlaut) {
      host.innerHTML = api.gapHtml({ message: "Daten fehlen: wortlaut.js", gap: "wortlaut.js" });
      return;
    }
    var id = host.getAttribute("data-id");
    var kind = host.getAttribute("data-kind");
    var ctx = window.Wortlaut.page(ROOT);
    api.loadDetail(id, ctx).then(function (got) {
      var info = got.info;
      if (!info) return null;
      var html = "";
      if (kind === "snip") html += '<section class="ev-card" data-role="versions"><h3>' + api.esc(t("v_ver")) + '</h3><div class="ev-rev"></div></section>';
      html += '<section class="ev-card" data-role="targets">' + api.targetsHtml(info, kind === "fig" && host.getAttribute("data-series") === "1", ROOT, t) + "</section>";
      host.innerHTML = html;
      var rev = host.querySelector(".ev-rev");
      var C = window.VersionsExplorerCore;
      var TD = window.TextDiff;
      if (rev && TD && C && C.revisionKit) C.revisionKit({ t: t, esc: api.esc, TD: TD, root: ROOT }).mountSnippet(rev, info, { mode: "side", viewer: "snip-page" });
      return info;
    }).catch(function (err) {
      host.innerHTML = api.gapHtml(err);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
