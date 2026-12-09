/*
 * route-unit.js — Kleiner Kennungs-Router für spec/snippets/index.html und spec/figures/index.html.
 *
 * Liest versions/route über KShard.open (static/kshard.js) und leitet auf die
 * Zielseite im Sprachbaum weiter (<root><lang>/versions.html?tab=...&sid=...&k=...),
 * ohne bestehende URL-Formen (?sid=, ?fid=, #Fragment) zu brechen.
 *
 * Benannte Lücken statt leerer Seite:
 *   - missing              → »nicht gefunden«
 *   - decompression_stream → »Browser zu alt«
 *   - fetch / corrupt      → »nicht verfügbar«
 *
 * Der reine Kern (parseRequest, buildTargetUrl, resolveRoute, gapMessage) ist unter
 * Node als module.exports verfügbar.
 */
var ROUTE_UNIT_I18N = {
  de: {
    missingId: "Kennung „{id}“ nicht gefunden.",
    missing: "nicht gefunden",
    decomp: "Browser zu alt: DecompressionStream fehlt.",
    unavail: "Routing-Daten nicht verfügbar ({gap}).",
    errDefault: "Fehler",
    resolving: "Löse Kennung „{id}“ auf …",
    forward: "Weiter zu {id} ({unit})"
  },
  en: {
    missingId: "Identifier “{id}” not found.",
    missing: "not found",
    decomp: "Browser too old: DecompressionStream missing.",
    unavail: "Routing data unavailable ({gap}).",
    errDefault: "error",
    resolving: "Resolving identifier “{id}” …",
    forward: "Continue to {id} ({unit})"
  },
  es: {
    missingId: "Identificador «{id}» no encontrado.",
    missing: "no encontrado",
    decomp: "Navegador demasiado antiguo: falta DecompressionStream.",
    unavail: "Datos de enrutamiento no disponibles ({gap}).",
    errDefault: "error",
    resolving: "Resolviendo identificador «{id}» …",
    forward: "Continuar a {id} ({unit})"
  },
  pt: {
    missingId: "Identificador «{id}» não encontrado.",
    missing: "não encontrado",
    decomp: "Navegador demasiado antigo: falta DecompressionStream.",
    unavail: "Dados de encaminhamento indisponíveis ({gap}).",
    errDefault: "erro",
    resolving: "A resolver identificador «{id}» …",
    forward: "Continuar para {id} ({unit})"
  },
  fr: {
    missingId: "Identifiant « {id} » introuvable.",
    missing: "introuvable",
    decomp: "Navigateur trop ancien : DecompressionStream manquant.",
    unavail: "Données de routage indisponibles ({gap}).",
    errDefault: "erreur",
    resolving: "Résolution de l’identifiant « {id} » …",
    forward: "Continuer vers {id} ({unit})"
  },
  ru: {
    missingId: "Идентификатор «{id}» не найден.",
    missing: "не найдено",
    decomp: "Браузер устарел: отсутствует DecompressionStream.",
    unavail: "Данные маршрутизации недоступны ({gap}).",
    errDefault: "ошибка",
    resolving: "Поиск идентификатора «{id}» …",
    forward: "Перейти к {id} ({unit})"
  },
  ar: {
    missingId: "المعرّف «{id}» غير موجود.",
    missing: "غير موجود",
    decomp: "المتصفح قديم جدًا: DecompressionStream غير متوفر.",
    unavail: "بيانات التوجيه غير متاحة ({gap}).",
    errDefault: "خطأ",
    resolving: "جارٍ حل المعرّف «{id}» …",
    forward: "المتابعة إلى {id} ({unit})"
  },
  hi: {
    missingId: "पहचानकर्ता “{id}” नहीं मिला।",
    missing: "नहीं मिला",
    decomp: "ब्राउज़र बहुत पुराना है: DecompressionStream अनुपलब्ध है।",
    unavail: "रूटिंग डेटा उपलब्ध नहीं है ({gap})।",
    errDefault: "त्रुटि",
    resolving: "पहचानकर्ता “{id}” हल किया जा रहा है …",
    forward: "{id} ({unit}) पर आगे बढ़ें"
  },
  ko: {
    missingId: "식별자 “{id}”을(를) 찾을 수 없습니다.",
    missing: "찾을 수 없음",
    decomp: "브라우저가 너무 오래되었습니다: DecompressionStream이 없습니다.",
    unavail: "라우팅 데이터를 사용할 수 없습니다 ({gap}).",
    errDefault: "오류",
    resolving: "식별자 “{id}” 확인 중 …",
    forward: "{id} ({unit})(으)로 이동"
  },
  zh: {
    missingId: "未找到标识符“{id}”。",
    missing: "未找到",
    decomp: "浏览器过旧：缺少 DecompressionStream。",
    unavail: "路由数据不可用（{gap}）。",
    errDefault: "错误",
    resolving: "正在解析标识符“{id}” …",
    forward: "前往 {id} ({unit})"
  },
  nl: {
    missingId: "Identificatie “{id}” niet gevonden.",
    missing: "niet gevonden",
    decomp: "Browser te oud: DecompressionStream ontbreekt.",
    unavail: "Routeringsgegevens niet beschikbaar ({gap}).",
    errDefault: "fout",
    resolving: "Identificatie “{id}” oplossen …",
    forward: "Verder naar {id} ({unit})"
  },
  id: {
    missingId: "Pengenal “{id}” tidak ditemukan.",
    missing: "tidak ditemukan",
    decomp: "Peramban terlalu lama: DecompressionStream tidak ada.",
    unavail: "Data perutean tidak tersedia ({gap}).",
    errDefault: "kesalahan",
    resolving: "Menguraikan pengenal “{id}” …",
    forward: "Lanjut ke {id} ({unit})"
  },
  bn: {
    missingId: "শনাক্তকারী “{id}” পাওয়া যায়নি।",
    missing: "পাওয়া যায়নি",
    decomp: "ব্রাউজারটি অতি পুরোনো: DecompressionStream অনুপস্থিত।",
    unavail: "রাউটিং ডেটা উপলব্ধ নয় ({gap})।",
    errDefault: "ত্রুটি",
    resolving: "শনাক্তকারী “{id}” সমাধান করা হচ্ছে …",
    forward: "{id} ({unit})-এ যান"
  },
  ja: {
    missingId: "識別子「{id}」が見つかりません。",
    missing: "見つかりません",
    decomp: "ブラウザーが古すぎます: DecompressionStream がありません。",
    unavail: "ルーティングデータを利用できません（{gap}）。",
    errDefault: "エラー",
    resolving: "識別子「{id}」を解決しています …",
    forward: "{id} ({unit}) へ進む"
  },
  he: {
    missingId: "המזהה “{id}” לא נמצא.",
    missing: "לא נמצא",
    decomp: "הדפדפן ישן מדי: DecompressionStream חסר.",
    unavail: "נתוני הניתוב אינם זמינים ({gap}).",
    errDefault: "שגיאה",
    resolving: "מפענח מזהה “{id}” …",
    forward: "המשך אל {id} ({unit})"
  }
};

function routeUnitFmt(tmpl, vars) {
  var s = String(tmpl || "");
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, function (m, k) {
    return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
  });
}

function routeUnitGapMessage(gap, id, lang) {
  var dl = typeof document !== "undefined" && document.documentElement ? document.documentElement.getAttribute("lang") : "de";
  var l = String(lang || dl || "de").slice(0, 2).toLowerCase();
  var t = ROUTE_UNIT_I18N[l] || ROUTE_UNIT_I18N.en;
  if (gap === "missing") return id ? routeUnitFmt(t.missingId, { id: id }) : t.missing;
  if (gap === "decompression_stream") return t.decomp;
  return routeUnitFmt(t.unavail, { gap: gap || t.errDefault });
}

function routeUnitBootMsg(RU, lang, key, fallback, vars) {
  var lt = RU.I18N ? (RU.I18N[lang] || RU.I18N.en) : null;
  return routeUnitFmt((lt && lt[key]) || fallback, vars);
}

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.RouteUnit = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var LANGS = ["de", "en", "es", "pt", "fr", "ru", "ar", "hi", "ko", "zh", "nl", "id", "bn", "ja", "he"];

  function matchLang(raw) {
    var code = String(raw || "").toLowerCase().split("-")[0];
    return LANGS.indexOf(code) >= 0 ? code : "";
  }

  // Gleiche Sprachwahlregel wie static/root-lang-links.js und ROOT_PICK_LANG_JS
  // (alle 15 Sprachen), unabhängig von der Skript-Ladereihenfolge, ergänzt um ?lang=.
  function pickLang(o) {
    var opts = o || {};
    var ov = matchLang(opts.override);
    if (ov) return ov;
    try {
      var r = new URL(opts.referrer || "");
      if (r.origin === opts.origin && r.pathname.indexOf(opts.base) === 0) {
        var seg = r.pathname.slice(opts.base.length).split("/")[0];
        if (LANGS.indexOf(seg) >= 0) return seg;
      }
    } catch (e) { /* kein oder fremder Referrer */ }
    var saved = matchLang(opts.saved);
    if (saved) return saved;
    var nav = opts.languages || [];
    for (var i = 0; i < nav.length; i++) {
      var code = matchLang(nav[i]);
      if (code) return code;
    }
    return matchLang(opts.dflt) || "de";
  }

  function parseQuery(search) {
    var raw = String(search || "");
    if (raw.charAt(0) === "?") raw = raw.slice(1);
    var out = [];
    if (!raw) return out;
    var parts = raw.split("&");
    var i;
    for (i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      var eq = parts[i].indexOf("=");
      var k = eq >= 0 ? parts[i].slice(0, eq) : parts[i];
      var v = eq >= 0 ? parts[i].slice(eq + 1) : "";
      try { k = decodeURIComponent(k.replace(/\+/g, " ")); } catch (e) { /* keep raw */ }
      try { v = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e2) { /* keep raw */ }
      out.push([k, v]);
    }
    return out;
  }

  function findParam(pairs, name) {
    var i;
    for (i = 0; i < pairs.length; i++) {
      if (pairs[i][0] === name && pairs[i][1]) return pairs[i][1];
    }
    return "";
  }

  function parseRequest(search, hash, kind) {
    var pairs = parseQuery(search);
    var isFig = kind === "figures";
    var fid = findParam(pairs, "fid");
    var sid = findParam(pairs, "sid");
    var genericId = findParam(pairs, "id");
    var rawHash = String(hash || "");
    var hashValue = rawHash.charAt(0) === "#" ? rawHash.slice(1) : rawHash;
    try { hashValue = decodeURIComponent(hashValue); } catch (e) { /* keep raw */ }

    var id = "";
    var paramName = isFig ? "fid" : "sid";
    var fragment = rawHash;

    if (isFig) {
      if (fid) { id = fid; paramName = "fid"; }
      else if (sid) { id = sid; paramName = "sid"; }
      else if (genericId) { id = genericId; paramName = "fid"; }
    } else {
      if (sid) { id = sid; paramName = "sid"; }
      else if (fid) { id = fid; paramName = "fid"; }
      else if (genericId) { id = genericId; paramName = "sid"; }
    }

    if (!id && hashValue) {
      id = hashValue;
      fragment = "";
    }

    var langParam = findParam(pairs, "lang");
    if (LANGS.indexOf(langParam) < 0) langParam = "";

    var extraParams = [];
    var i;
    for (i = 0; i < pairs.length; i++) {
      var key = pairs[i][0];
      if (key === "sid" || key === "fid" || key === "id" || key === "tab" || key === "k" || key === "lang") {
        continue;
      }
      extraParams.push(pairs[i]);
    }

    var tab = (isFig || paramName === "fid") ? "fig" : "snip";
    return {
      id: id,
      paramName: paramName,
      tab: tab,
      fragment: fragment,
      lang: langParam,
      extraParams: extraParams
    };
  }

  function buildTargetUrl(opts) {
    var rootPrefix = String(opts.rootPrefix || "../../");
    var lang = LANGS.indexOf(opts.lang) >= 0 ? opts.lang : "de";
    var tab = opts.tab || "snip";
    var paramName = opts.paramName || (tab === "fig" ? "fid" : "sid");
    var parts = [
      "tab=" + encodeURIComponent(tab),
      encodeURIComponent(paramName) + "=" + encodeURIComponent(String(opts.id || ""))
    ];
    if (opts.unitKey) {
      parts.push("k=" + encodeURIComponent(String(opts.unitKey)));
    }
    var extra = opts.extraParams || [];
    var i;
    for (i = 0; i < extra.length; i++) {
      parts.push(encodeURIComponent(extra[i][0]) + "=" + encodeURIComponent(extra[i][1]));
    }
    var fragment = String(opts.fragment || "");
    if (fragment && fragment.charAt(0) !== "#") fragment = "#" + fragment;
    return rootPrefix + lang + "/versions.html?" + parts.join("&") + fragment;
  }

  var RU_I18N = ROUTE_UNIT_I18N;
  function gapMessage(gap, id, lang) { return routeUnitGapMessage(gap, id, lang); }

  function expandRouteTarget(id, raw) {
    if (typeof raw !== "string" || !raw) return "";
    var parts = raw.split("/");
    if (parts.length === 2 && parts[0] && parts[1]) return raw + "/" + id;
    if (parts.length === 3 && parts[0] && parts[1] && parts[2]) return raw;
    return "";
  }

  function resolveRoute(id, options) {
    var opts = options || {};
    var ks = opts.kshard || (typeof globalThis !== "undefined" ? globalThis.KShard : null);
    if (!ks || typeof ks.open !== "function") {
      return Promise.resolve({ ok: false, id: id, gap: "missing_kshard", message: gapMessage("missing_kshard", id, opts.lang) });
    }
    if (!id || typeof id !== "string") {
      return Promise.resolve({ ok: false, id: "", gap: "missing", message: gapMessage("missing", "", opts.lang) });
    }
    var base = String(opts.routeBase || "../../versions/route/");
    if (base.charAt(base.length - 1) !== "/") base += "/";
    var family = ks.open(base, opts.fetch ? { fetch: opts.fetch } : undefined);
    return family.getText(id, opts.signal).then(function (rawTarget) {
      var unitKey = expandRouteTarget(id, rawTarget);
      if (!unitKey) {
        return { ok: false, id: id, gap: "corrupt", message: gapMessage("corrupt", id, opts.lang) };
      }
      return { ok: true, id: id, unitKey: unitKey };
    }, function (err) {
      var gap = (err && typeof err.gap === "string") ? err.gap : "fetch";
      return { ok: false, id: id, gap: gap, message: gapMessage(gap, id, opts.lang) };
    });
  }

  return {
    LANGS: LANGS,
    I18N: RU_I18N,
    pickLang: pickLang,
    parseRequest: parseRequest,
    buildTargetUrl: buildTargetUrl,
    gapMessage: gapMessage,
    resolveRoute: resolveRoute
  };
});

(function () {
  "use strict";
  if (typeof document === "undefined" || typeof window === "undefined") return;
  if (typeof module === "object" && module.exports) return;
  var RU = window.RouteUnit;
  if (!RU) return;

  function boot() {
    var box = document.querySelector("[data-route-unit]");
    if (!box) return;
    var kind = box.getAttribute("data-kind") || "snippets";
    var routeBase = box.getAttribute("data-route-base") || "../../versions/route/";
    var rootPrefix = box.getAttribute("data-root") || "../../";
    var dflt = box.getAttribute("data-lang") || "de";
    var statusEl = box.querySelector("[data-route-status]");
    var formEl = box.querySelector("[data-route-form]");
    var inputEl = box.querySelector("[data-route-input]");

    function chooseLang(override) {
      if (override && RU.LANGS.indexOf(override) >= 0) return override;
      var saved = null;
      try { saved = window.localStorage.getItem("autodocs_user_lang"); } catch (e) { /* gesperrt */ }
      var base = "/";
      try { base = new URL(rootPrefix || "./", window.location.href).pathname; } catch (e2) { /* ignore */ }
      var ctx = {
        override: override,
        saved: saved,
        referrer: document.referrer,
        origin: window.location.origin,
        base: base,
        languages: navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""],
        dflt: dflt
      };
      if (window.RootLangLinks && typeof window.RootLangLinks.pickLang === "function") {
        return window.RootLangLinks.pickLang(ctx);
      }
      return RU.pickLang(ctx);
    }

    if (formEl && inputEl) {
      formEl.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var val = String(inputEl.value || "").trim();
        if (!val) return;
        var param = kind === "figures" ? "fid" : "sid";
        window.location.search = "?" + param + "=" + encodeURIComponent(val);
      });
    }

    var req = RU.parseRequest(window.location.search, window.location.hash, kind);
    if (!req.id) return;
    if (inputEl) inputEl.value = req.id;

    var lang = chooseLang(req.lang);
    if (statusEl) {
      statusEl.textContent = routeUnitBootMsg(RU, lang, "resolving", "Resolving identifier “{id}” …", { id: req.id });
      statusEl.removeAttribute("data-gap-kind");
    }

    RU.resolveRoute(req.id, { routeBase: routeBase, lang: lang }).then(function (res) {
      if (res.ok) {
        var target = RU.buildTargetUrl({
          rootPrefix: rootPrefix,
          lang: lang,
          tab: req.tab,
          paramName: req.paramName,
          id: req.id,
          unitKey: res.unitKey,
          fragment: req.fragment,
          extraParams: req.extraParams
        });
        if (statusEl) {
          statusEl.textContent = "";
          var link = document.createElement("a");
          link.href = target;
          link.textContent = routeUnitBootMsg(RU, lang, "forward", "Continue to {id} ({unit})", { id: req.id, unit: res.unitKey });
          statusEl.appendChild(link);
        }
        window.location.replace(target);
      } else if (statusEl) {
        statusEl.setAttribute("data-gap-kind", "route_" + res.gap);
        statusEl.textContent = res.message;
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
