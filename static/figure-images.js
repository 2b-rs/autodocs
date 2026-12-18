/*
 * figure-images.js — geschützte Schaubilder im Browser (Versions-Explorer, Belegseiten spec/figures/*).
 *
 * Die Bilder liegen nicht auf GitHub Pages und nicht im öffentlichen Repository, sondern in einem privaten
 * Repository hinter dem Worker (proxy/figure-access.mjs, GET <dienst>/fig/<sha256>.webp). Wer angemeldet ist
 * und eine aktive Freigabe hat (oder Verwalter ist), bekommt sie mit dem eigenen Firebase-ID-Token
 * (AiAccess.idToken aus ai-access.js); angezeigt werden sie als blob:-URL. Lokal (localhost, _src/serve.py)
 * kommen sie direkt aus dem Asset-Store (<wurzel>assets/figures/<sha[:2]>/<sha>.webp).
 *
 * Platzhalter im HTML: <div data-fig-sha="<64 hex>" data-fig-alt="…" data-fig-size="big|thumb|tiny"
 * [data-fig-img-class="…"]>. Geladen wird erst, wenn der Platzhalter sichtbar wird (IntersectionObserver).
 * Ohne Zugang sagt der Platzhalter, was fehlt, und bietet die wirksame Aktion an derselben Stelle an:
 * „Anmelden“ (AiAccess.open("signin")), „Zugang anfragen“ (AiAccess.open("request"), dieselbe Freigabe wie
 * das Projektkontingent) oder bei Störungen „Erneut laden“. Ohne eingerichtete Anmeldung gibt es keinen Knopf.
 * Links mit data-fig-full="<sha>" (Vollbild) werden erst sichtbar, wenn das Bild geladen ist.
 *
 * Dienst: ai-access.config.json "bilder_dienst", sonst "projekt_dienst". Texte: Deutsch/Englisch eingebaut,
 * der Explorer reicht seine Übersetzungen über FigureImages.configure({ text }) herein.
 * Der reine Kern ist unter Node als module.exports verfügbar (_src/tests/test_figure_access.py).
 */
var FIGURE_IMAGES_TEXTS = {
  de: {
    loading: "Bild wird geladen …",
    signin_t: "Bilder sehen angemeldete Personen mit Freigabe.",
    signin: "Anmelden",
    forbidden_t: "Für Bilder braucht dein Konto eine Freigabe – dieselbe wie für das Projektkontingent.",
    request: "Zugang anfragen",
    private_t: "Bild nicht öffentlich.",
    missing_t: "Bild nicht im Bildarchiv.",
    busy_t: "Zu viele Bildabrufe – bitte kurz warten.",
    down_t: "Bilddienst gerade nicht erreichbar – bitte später erneut laden.",
    unavailable_t: "Für diese Bilder ist der Bildspeicher noch nicht eingerichtet.",
    error_t: "Bild konnte nicht geladen werden.",
    retry: "Erneut laden"
  },
  en: {
    loading: "Loading image …",
    signin_t: "Images are shown to signed-in people with access.",
    signin: "Sign in",
    forbidden_t: "Your account needs access approval for images – the same approval as for the project quota.",
    request: "Request access",
    private_t: "Image not public.",
    missing_t: "Image not in the image archive.",
    busy_t: "Too many image requests – please wait a moment.",
    down_t: "The image service is not reachable right now – please load again later.",
    unavailable_t: "The image store for these images is not set up yet.",
    error_t: "The image could not be loaded.",
    retry: "Load again"
  },
  es: {
    loading: "Cargando imagen …",
    signin_t: "Las imágenes se muestran a usuarios con sesión iniciada y acceso aprobado.",
    signin: "Iniciar sesión",
    forbidden_t: "Tu cuenta necesita aprobación de acceso para las imágenes, la misma que para la cuota del proyecto.",
    request: "Solicitar acceso",
    private_t: "Imagen no pública.",
    missing_t: "Imagen no encontrada en el archivo de imágenes.",
    busy_t: "Demasiadas solicitudes de imágenes; espera un momento.",
    down_t: "El servicio de imágenes no está disponible ahora; vuelve a cargar más tarde.",
    unavailable_t: "El almacén de estas imágenes aún no está configurado.",
    error_t: "No se pudo cargar la imagen.",
    retry: "Cargar de nuevo"
  },
  pt: {
    loading: "A carregar imagem …",
    signin_t: "As imagens são mostradas a utilizadores com sessão iniciada e acesso aprovado.",
    signin: "Iniciar sessão",
    forbidden_t: "A sua conta precisa de aprovação de acesso para imagens – a mesma aprovação que para a quota do projeto.",
    request: "Pedir acesso",
    private_t: "Imagem não pública.",
    missing_t: "Imagem não encontrada no arquivo de imagens.",
    busy_t: "Demasiados pedidos de imagem – aguarde um momento.",
    down_t: "O serviço de imagens está indisponível neste momento – tente carregar mais tarde.",
    unavailable_t: "O armazenamento destas imagens ainda não está configurado.",
    error_t: "Não foi possível carregar a imagem.",
    retry: "Carregar novamente"
  },
  fr: {
    loading: "Chargement de l’image …",
    signin_t: "Les images sont visibles par les personnes connectées disposant d’une autorisation.",
    signin: "Se connecter",
    forbidden_t: "Votre compte nécessite une autorisation d’accès aux images – la même que pour le quota du projet.",
    request: "Demander l’accès",
    private_t: "Image non publique.",
    missing_t: "Image absente de l’archive d’images.",
    busy_t: "Trop de requêtes d’images – veuillez patienter un instant.",
    down_t: "Le service d’images est actuellement indisponible – veuillez réessayer plus tard.",
    unavailable_t: "Le stockage de ces images n’est pas encore configuré.",
    error_t: "Impossible de charger l’image.",
    retry: "Recharger"
  },
  ru: {
    loading: "Загрузка изображения …",
    signin_t: "Изображения доступны авторизованным пользователям с допуском.",
    signin: "Войти",
    forbidden_t: "Вашей учётной записи нужен доступ к изображениям — такой же, как для квоты проекта.",
    request: "Запросить доступ",
    private_t: "Изображение не является публичным.",
    missing_t: "Изображение отсутствует в архиве изображений.",
    busy_t: "Слишком много запросов изображений — подождите немного.",
    down_t: "Служба изображений сейчас недоступна — попробуйте позже.",
    unavailable_t: "Хранилище для этих изображений ещё не настроено.",
    error_t: "Не удалось загрузить изображение.",
    retry: "Загрузить снова"
  },
  ar: {
    loading: "جارٍ تحميل الصورة …",
    signin_t: "تُعرض الصور للمستخدمين المسجّلين ذوي الصلاحية.",
    signin: "تسجيل الدخول",
    forbidden_t: "يحتاج حسابك إلى موافقة للوصول إلى الصور — وهي نفس موافقة حصة المشروع.",
    request: "طلب الوصول",
    private_t: "الصورة غير عامة.",
    missing_t: "الصورة غير موجودة في أرشيف الصور.",
    busy_t: "طلبات صور كثيرة جدًا — يرجى الانتظار قليلًا.",
    down_t: "خدمة الصور غير متاحة حاليًا — يرجى إعادة التحميل لاحقًا.",
    unavailable_t: "مخزن هذه الصور غير مهيأ بعد.",
    error_t: "تعذر تحميل الصورة.",
    retry: "إعادة التحميل"
  },
  hi: {
    loading: "चित्र लोड हो रहा है …",
    signin_t: "चित्र स्वीकृत पहुँच वाले साइन-इन उपयोगकर्ताओं को दिखाए जाते हैं।",
    signin: "साइन इन करें",
    forbidden_t: "आपके खाते को चित्रों के लिए पहुँच स्वीकृति चाहिए — वही स्वीकृति जो प्रोजेक्ट कोटे के लिए है।",
    request: "पहुँच का अनुरोध करें",
    private_t: "चित्र सार्वजनिक नहीं है।",
    missing_t: "चित्र संग्रह में यह चित्र नहीं है।",
    busy_t: "बहुत अधिक चित्र अनुरोध — कृपया थोड़ा प्रतीक्षा करें।",
    down_t: "चित्र सेवा अभी उपलब्ध नहीं है — कृपया बाद में पुनः लोड करें।",
    unavailable_t: "इन चित्रों के लिए चित्र भंडार अभी सेट नहीं है।",
    error_t: "चित्र लोड नहीं किया जा सका।",
    retry: "पुनः लोड करें"
  },
  ko: {
    loading: "이미지 로드 중 …",
    signin_t: "이미지는 접근 승인을 받은 로그인 사용자에게만 표시됩니다.",
    signin: "로그인",
    forbidden_t: "이미지에 접근하려면 계정 승인이 필요합니다(프로젝트 할당량 승인과 동일).",
    request: "접근 요청",
    private_t: "비공개 이미지입니다.",
    missing_t: "이미지 보관소에 해당 이미지가 없습니다.",
    busy_t: "이미지 요청이 너무 많습니다. 잠시 기다려 주세요.",
    down_t: "현재 이미지 서비스에 연결할 수 없습니다. 나중에 다시 시도하세요.",
    unavailable_t: "이 이미지들의 저장소가 아직 설정되지 않았습니다.",
    error_t: "이미지를 불러오지 못했습니다.",
    retry: "다시 불러오기"
  },
  zh: {
    loading: "正在加载图片 …",
    signin_t: "图片仅向已登录并获授权的用户显示。",
    signin: "登录",
    forbidden_t: "您的账户需要图片访问权限批准——与项目配额的批准相同。",
    request: "申请访问",
    private_t: "图片未公开。",
    missing_t: "图片库中未找到该图片。",
    busy_t: "图片请求过多，请稍候。",
    down_t: "图片服务当前不可用，请稍后重试。",
    unavailable_t: "这些图片的存储尚未配置。",
    error_t: "无法加载图片。",
    retry: "重新加载"
  },
  nl: {
    loading: "Afbeelding laden …",
    signin_t: "Afbeeldingen worden getoond aan aangemelde gebruikers met toegang.",
    signin: "Aanmelden",
    forbidden_t: "Je account heeft toegangsgoedkeuring nodig voor afbeeldingen – dezelfde goedkeuring als voor het projectquotum.",
    request: "Toegang aanvragen",
    private_t: "Afbeelding niet openbaar.",
    missing_t: "Afbeelding niet in het afbeeldingenarchief.",
    busy_t: "Te veel afbeeldingsverzoeken – wacht even.",
    down_t: "De afbeeldingsservice is momenteel niet bereikbaar – laad later opnieuw.",
    unavailable_t: "De afbeeldingsopslag voor deze afbeeldingen is nog niet ingesteld.",
    error_t: "De afbeelding kon niet worden geladen.",
    retry: "Opnieuw laden"
  },
  id: {
    loading: "Memuat gambar …",
    signin_t: "Gambar ditampilkan kepada pengguna yang masuk dengan izin akses.",
    signin: "Masuk",
    forbidden_t: "Akun Anda memerlukan persetujuan akses gambar – persetujuan yang sama seperti kuota proyek.",
    request: "Minta akses",
    private_t: "Gambar tidak bersifat publik.",
    missing_t: "Gambar tidak ada di arsip gambar.",
    busy_t: "Terlalu banyak permintaan gambar – harap tunggu sebentar.",
    down_t: "Layanan gambar tidak dapat dijangkau saat ini – silakan muat ulang nanti.",
    unavailable_t: "Penyimpanan gambar untuk gambar ini belum disiapkan.",
    error_t: "Gambar tidak dapat dimuat.",
    retry: "Muat ulang"
  },
  bn: {
    loading: "ছবি লোড হচ্ছে …",
    signin_t: "অনুমোদিত সাইন-ইন করা ব্যবহারকারীদের জন্য ছবি দেখানো হয়।",
    signin: "সাইন ইন করুন",
    forbidden_t: "ছবির জন্য আপনার অ্যাকাউন্টে অ্যাক্সেস অনুমোদন প্রয়োজন – প্রকল্প কোটার মতোই।",
    request: "অ্যাক্সেস অনুরোধ করুন",
    private_t: "ছবিটি সর্বজনীন নয়।",
    missing_t: "ছবির আর্কাইভে ছবিটি নেই।",
    busy_t: "অনেক বেশি ছবির অনুরোধ – অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।",
    down_t: "ছবি পরিষেবা এখন উপলব্ধ নয় – পরে আবার লোড করুন।",
    unavailable_t: "এই ছবিগুলোর জন্য ছবির ভান্ডার এখনো প্রস্তুত নয়।",
    error_t: "ছবিটি লোড করা যায়নি।",
    retry: "আবার লোড করুন"
  },
  ja: {
    loading: "画像を読み込み中 …",
    signin_t: "画像はアクセス許可のあるログイン済みユーザーに表示されます。",
    signin: "サインイン",
    forbidden_t: "画像を表示するにはアカウントのアクセス承認が必要です（プロジェクト枠と同じ承認）。",
    request: "アクセスを申請",
    private_t: "非公開の画像です。",
    missing_t: "画像アーカイブにありません。",
    busy_t: "画像リクエストが多すぎます。しばらくお待ちください。",
    down_t: "画像サービスに現在接続できません。後で再読み込みしてください。",
    unavailable_t: "これらの画像のストレージはまだ設定されていません。",
    error_t: "画像を読み込めませんでした。",
    retry: "再読み込み"
  },
  he: {
    loading: "טוען תמונה …",
    signin_t: "התמונות מוצגות למשתמשים מחוברים בעלי הרשאת גישה.",
    signin: "התחבר",
    forbidden_t: "החשבון שלך זקוק לאישור גישה לתמונות – אותו אישור כמו למכסת הפרויקט.",
    request: "בקש גישה",
    private_t: "התמונה אינה ציבורית.",
    missing_t: "התמונה אינה בארכיון התמונות.",
    busy_t: "יותר מדי בקשות לתמונות – נא להמתין רגע.",
    down_t: "שירות התמונות אינו זמין כרגע – נא לטעון שוב מאוחר יותר.",
    unavailable_t: "אחסון התמונות עבור תמונות אלה טרם הוגדר.",
    error_t: "לא ניתן היה לטעון את התמונה.",
    retry: "טען שוב"
  }
};

(function (root, factory) {
  var core = factory();
  if (typeof module === "object" && module.exports) module.exports = core;
  else root.FigureImagesCore = core;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var SHA_RE = /^[0-9a-f]{64}$/;

  // HTTP-Status (und Fehlercode) des Workers -> Zustand des Platzhalters. Nur 429 heißt „zu viele Abrufe“;
  // ein nicht eingerichteter Speicher ist kein vorübergehender Zustand und bekommt keinen Wiederholen-Knopf.
  function statusKind(status, code) {
    if (status === 200) return "ok";
    if (status === 401) return "signin";
    if (status === 403) return "forbidden";
    if (status === 404) return "missing";
    if (status === 429) return "busy";
    if (status === 503 && code === "store_unconfigured") return "unavailable";
    if (status === 503 || status === 502) return "down";
    return "error";
  }

  function errorCode(res) {
    if (!res || typeof res.json !== "function") return Promise.resolve(null);
    return res.json().then(function (j) { return (j && j.error && j.error.code) || null; }, function () { return null; });
  }

  function hostLocal(hostname) { return /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/.test(String(hostname || "")); }
  function isLocalHost(loc) { loc = loc || {}; return loc.protocol === "file:" || hostLocal(loc.hostname); }

  // Basis-URL des Bilddienstes: https, http nur für localhost; ohne Pfadreste, Abfrage oder Zugangsdaten
  function serviceFrom(cfg) {
    var raw = String((cfg && (cfg.bilder_dienst || cfg.projekt_dienst)) || "").trim();
    if (!raw) return "";
    var u;
    try { u = new URL(raw); } catch (e) { return ""; }
    if (u.username || u.password || u.search || u.hash) return "";
    if (u.protocol !== "https:" && !(u.protocol === "http:" && hostLocal(u.hostname))) return "";
    return (u.origin + u.pathname).replace(/\/+$/, "");
  }

  function figureUrl(service, sha) { return SHA_RE.test(sha) && service ? service + "/fig/" + sha + ".webp" : ""; }
  function localUrl(root, sha) { return SHA_RE.test(sha) ? root + "assets/figures/" + sha.slice(0, 2) + "/" + sha + ".webp" : ""; }

  function asciiPart(label, value) {
    if (typeof value !== "string" || value === "") throw new Error(label + " fehlt");
    for (var i = 0; i < value.length; i++) {
      var code = value.charCodeAt(i);
      if (code > 127 || code < 32 || code === 127) throw new Error(label + " ungültig");
    }
    if (value.indexOf("/") >= 0) throw new Error(label + " enthält Schrägstrich");
    return value;
  }

  // Schlüsselgrammatik wie bundle-keys.js / bundle_keys.py: <doc|~>/<seite:05d|00000>/<kennung>#<seg>[@<release>].
  function bildlageKey(doc, page, unitId, segment, release) {
    var bk = typeof globalThis !== "undefined" && globalThis.BundleKeys;
    if (bk && typeof bk.bildlageKey === "function") {
      return bk.bildlageKey(
        doc == null ? "" : doc,
        page == null ? 0 : page,
        unitId,
        String(segment),
        release == null || release === "" ? undefined : release
      );
    }
    var d = (doc === undefined || doc === null || doc === "") ? "~" : asciiPart("Dokument", doc);
    var p;
    if (page === undefined || page === null || page === 0) {
      p = "00000";
    } else {
      if (typeof page !== "number" || !isFinite(page) || Math.floor(page) !== page || page < 1 || page > 99999) {
        throw new Error("Seite ungültig");
      }
      p = String(page);
      while (p.length < 5) p = "0" + p;
    }
    var name = asciiPart("Kennung", unitId);
    var seg = asciiPart("Segment", String(segment));
    if (name.indexOf("#") >= 0 || seg.indexOf("@") >= 0) throw new Error("Kennung/Segment ungültig");
    var key = d + "/" + p + "/" + name + "#" + seg;
    if (release === undefined || release === null || release === "") return key;
    return key + "@" + asciiPart("Release", release);
  }

  function snippetUrl(service, key) {
    return service && key ? service + "/b/bilder/k/" + encodeURIComponent(key) : "";
  }

  function snippetStatusGap(status, code) {
    if (status === 401) return "sign_in_required";
    if (status === 403) return "no_access";
    if (status === 404) return "image_not_found";
    if (status === 429) return "rate_limited";
    if (status === 503 && code === "store_unconfigured") return "store_unconfigured";
    if (status === 502 || status === 503) return "store_unreachable";
    return "snippet_status_" + status;
  }

  // Lädt einen Ausschnitt über den Worker-Haken /b/bilder/k/<encodeURIComponent(key)> mit AiAccess.authFetch.
  // Kein crop/index.json mehr auf diesem Pfad. Bei 404 mit Release wird einmal ohne @release nachgefragt
  // (geteilte Bytes über Releases stehen unter <doc>/<seite>/<kennung>#<seg>).
  function fetchSnippet(opts) {
    opts = opts || {};
    var service = opts.service || "";
    var authFetch = opts.authFetch;
    if (!service) return Promise.resolve({ kind: "private", gap: "dienst_fehlt" });
    if (typeof authFetch !== "function") return Promise.resolve({ kind: "missing", gap: "auth_fetch_fehlt" });
    if (typeof opts.page !== "number" || !isFinite(opts.page) || Math.floor(opts.page) !== opts.page || opts.page < 1) {
      return Promise.resolve({ kind: "missing", gap: "bildlage_seite_fehlt" });
    }
    var primaryKey, fallbackKey = "";
    try {
      primaryKey = bildlageKey(opts.doc, opts.page, opts.unitId, opts.segment, opts.release || null);
      if (opts.release) {
        fallbackKey = bildlageKey(opts.doc, opts.page, opts.unitId, opts.segment, null);
      }
    } catch (e) {
      return Promise.resolve({ kind: "missing", gap: "bildlage_schluessel_ungueltig" });
    }

    function fetchKey(key) {
      var url = snippetUrl(service, key);
      return Promise.resolve(authFetch(url, { credentials: "omit", mode: "cors" })).then(function (res) {
        return { res: res, key: key, url: url };
      });
    }

    return fetchKey(primaryKey).then(function (first) {
      if (first.res && first.res.status === 404 && fallbackKey && fallbackKey !== primaryKey) {
        return fetchKey(fallbackKey);
      }
      return first;
    }).then(function (hit) {
      var res = hit.res;
      if (!res || typeof res.status !== "number") return { kind: "error", gap: "antwort_ungueltig", key: hit.key, url: hit.url };
      return (res.status === 503 ? errorCode(res) : Promise.resolve(null)).then(function (code) {
        var kind = statusKind(res.status, code);
        if (kind === "ok") {
          return res.blob().then(function (blob) {
            return { kind: "ok", blob: blob, key: hit.key, url: hit.url };
          });
        }
        return { kind: kind, gap: snippetStatusGap(res.status, code), status: res.status, key: hit.key, url: hit.url };
      });
    });
  }

  // Snippet-Bild nur über die vom Export belegte Einheit und Segmentnummer.
  function snippetImagePlan(el) {
    var unitId = el && typeof el.getAttribute === "function" ? el.getAttribute("data-unit-id") : "";
    if (typeof unitId !== "string" || unitId === "") return { gap: "einheit_ohne_crop" };
    var raw = el.getAttribute("data-unit-segment");
    if (!/^(0|[1-9][0-9]*)$/.test(String(raw == null ? "" : raw))) return { gap: "segment_ungueltig" };
    var plan = { unitId: unitId, segment: parseInt(raw, 10) };
    // Release der angezeigten Fassung: Kennungen sind serienweit, die Ausschnitte je Release verschieden.
    var release = el.getAttribute("data-unit-release");
    if (typeof release === "string" && release !== "") {
      if (!/^[A-Za-z0-9._-]{1,64}$/.test(release)) return { gap: "release_ungueltig" };
      plan.release = release;
    }
    var doc = el.getAttribute("data-unit-doc");
    if (typeof doc === "string" && doc !== "") {
      try { asciiPart("Dokument", doc); } catch (e) { return { gap: "doc_ungueltig" }; }
      plan.doc = doc;
    }
    var rawPage = el.getAttribute("data-unit-page");
    if (typeof rawPage === "string" && rawPage !== "") {
      if (!/^(0|[1-9][0-9]{0,4})$/.test(rawPage)) return { gap: "page_ungueltig" };
      plan.page = parseInt(rawPage, 10);
    }
    return plan;
  }
  // Wurzel der Website aus der Adresse dieses Skripts (…/static/figure-images.js)
  function rootFromSrc(src) {
    var m = /^(.*\/)static\/figure-images\.js(?:[?#].*)?$/.exec(String(src || ""));
    return m ? m[1] : "";
  }

  var TEXTS = FIGURE_IMAGES_TEXTS;

  return { SHA_RE: SHA_RE, statusKind: statusKind, errorCode: errorCode, isLocalHost: isLocalHost, serviceFrom: serviceFrom,
           figureUrl: figureUrl, localUrl: localUrl, rootFromSrc: rootFromSrc, snippetImagePlan: snippetImagePlan,
           bildlageKey: bildlageKey, snippetUrl: snippetUrl, snippetStatusGap: snippetStatusGap,
           fetchSnippet: fetchSnippet, TEXTS: TEXTS };
});

/* ======================================================================== Browser */
(function () {
  "use strict";
  if (typeof document === "undefined" || typeof window === "undefined") return;
  var C = window.FigureImagesCore;
  if (!C || window.FigureImages) return;

  var script = document.currentScript;
  var ROOT = (function () {
    var r = C.rootFromSrc(script && script.src);
    if (r) return r;
    var link = document.querySelector('link[href*="style.css"]');
    return link ? link.href.replace(/style\.css(?:[?#].*)?$/, "") : "";
  })();
  var LOCAL = C.isLocalHost(window.location);
  var LANG = (document.documentElement.getAttribute("lang") || "de").slice(0, 2);
  var textFn = null;
  function tx(key) {
    var v = textFn ? textFn(key) : null;
    if (v && v !== "fi_" + key) return v;
    var d = C.TEXTS[LANG] || C.TEXTS.en;
    return d[key] || C.TEXTS.de[key] || key;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // ---------------------------------------------------------------- Zustand
  // legacyCropStore: dokumentierter Rückfallschalter auf den alten crop/index.json-Pfad (FrozenStore)
  // bis K-ABLG-21, falls der Worker-Haken /b/bilder/k/ noch nicht ausgerollt ist. Vorgabe: false (neuer Pfad).
  var S = { service: "", access: "unknown", probeAt: 0, authKey: null, booted: null, legacyCropStore: false };
  var urls = new Map();       // sha -> blob:-URL (zuletzt benutzt am Ende)
  var inflight = new Map();   // sha -> Promise<{kind, url?}>
  var queue = [], running = 0;
  var MAX_URLS = 300;

  function boot() {
    if (S.booted) return S.booted;
    var dom = new Promise(function (res) {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", res, { once: true });
      else res();
    });
    S.booted = dom.then(function () {
      return fetch(ROOT + "ai-access.config.json", { cache: "no-cache", credentials: "same-origin" })
        .then(function (r) { return r.ok ? r.json() : {}; })
        .catch(function () { return {}; });
    }).then(function (cfg) {
      S.service = C.serviceFrom(cfg);
      if (cfg && cfg.crop_legacy === true) S.legacyCropStore = true;
    });
    return S.booted;
  }

  function api() { return window.AiAccess || null; }
  function authOffered() {
    var A = api(), s = A && A.snapshot ? A.snapshot() : null;
    return !!(A && typeof A.open === "function" && s && s.auth !== "unconfigured");
  }
  function token(force) {
    var A = api();
    if (!A || typeof A.idToken !== "function") return Promise.resolve(null);
    return Promise.resolve(A.idToken(force)).catch(function () { return null; });
  }

  function remember(sha, url) {
    urls.delete(sha);
    urls.set(sha, url);
    if (urls.size <= MAX_URLS) return;
    for (var [k, v] of urls) {
      if (urls.size <= MAX_URLS) break;
      if (document.querySelector('img[src="' + v + '"]')) continue;   // noch angezeigt
      urls.delete(k);
      try { URL.revokeObjectURL(v); } catch (e) { /* ignore */ }
    }
  }

  function blocked() {
    if (!S.service) return "private";
    if (S.access === "signin" || S.access === "forbidden" || S.access === "private") return S.access;
    return null;
  }

  // ---------------------------------------------------------------- Darstellung
  var ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
    '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var ICON_IMG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">' +
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>';
  var VIEW = {
    loading: { t: "loading", ico: ICON_IMG },
    signin: { t: "signin_t", act: "signin", label: "signin", ico: ICON },
    forbidden: { t: "forbidden_t", act: "request", label: "request", ico: ICON },
    private: { t: "private_t", ico: ICON },
    missing: { t: "missing_t", ico: ICON_IMG },
    busy: { t: "busy_t", act: "retry", label: "retry", ico: ICON_IMG },
    down: { t: "down_t", act: "retry", label: "retry", ico: ICON_IMG },
    unavailable: { t: "unavailable_t", ico: ICON_IMG },
    error: { t: "error_t", act: "retry", label: "retry", ico: ICON_IMG }
  };

  function sizeOf(el) { return el.getAttribute("data-fig-size") || "thumb"; }

  function placeholder(el, kind) {
    var v = VIEW[kind] || VIEW.error;
    var size = sizeOf(el);
    var text = tx(v.t);
    el.setAttribute("data-fig-state", kind);
    el.classList.remove("fia-loaded");
    var html;
    if (size === "tiny") {
      html = v.act
        ? '<button type="button" class="fia-btn fia-icobtn" data-fig-act="' + v.act + '" title="' + esc(text + " " + tx(v.label)) +
          '" aria-label="' + esc(text + " " + tx(v.label)) + '">' + v.ico + "</button>"
        : '<span class="fia-ico" role="img" title="' + esc(text) + '" aria-label="' + esc(text) + '">' + v.ico + "</span>";
    } else {
      html = '<span class="fia-ico">' + v.ico + '</span><span class="fia-t">' + esc(text) + "</span>" +
        (v.act ? '<button type="button" class="fia-btn" data-fig-act="' + v.act + '">' + esc(tx(v.label)) + "</button>" : "");
    }
    el.innerHTML = '<div class="fia fia-' + kind + " fia-" + size + '"' + (kind === "loading" ? ' aria-busy="true"' : "") + ">" + html + "</div>";
  }

  function show(el, url) {
    var sha = el.getAttribute("data-fig-sha");
    var img = document.createElement("img");
    img.alt = el.getAttribute("data-fig-alt") || "";
    img.decoding = "async";
    var cls = el.getAttribute("data-fig-img-class");
    if (cls) img.className = cls;
    img.src = url;
    el.innerHTML = "";
    el.appendChild(img);
    el.setAttribute("data-fig-state", "ok");
    el.classList.add("fia-loaded");
    if (sha) {
      document.querySelectorAll('[data-fig-full="' + sha + '"]').forEach(function (a) { a.href = url; a.hidden = false; });
    }
    var full = el.getAttribute("data-full-target");
    if (full) {
      document.querySelectorAll(full).forEach(function (a) { a.href = url; a.hidden = false; });
    }
  }

  // ---------------------------------------------------------------- Laden
  function request(sha, tok) {
    return fetch(C.figureUrl(S.service, sha), { headers: { Authorization: "Bearer " + tok }, credentials: "omit", mode: "cors" });
  }

  function getFigure(sha) {
    if (inflight.has(sha)) return inflight.get(sha);
    var p = token(false).then(function (tok) {
      if (!tok) { S.access = authOffered() ? "signin" : "private"; return { kind: S.access }; }
      return request(sha, tok).then(function (res) {
        if (res.status !== 401) return res;
        return token(true).then(function (t2) { return t2 ? request(sha, t2) : res; });
      }).then(function (res) {
        return res.status === 503 ? C.errorCode(res).then(function (code) { return { res: res, code: code }; })
                                  : { res: res, code: null };
      }).then(function (rc) {
        var res = rc.res, kind = C.statusKind(res.status, rc.code);
        if (kind === "ok") {
          return res.blob().then(function (b) {
            var url = URL.createObjectURL(b);
            remember(sha, url);
            S.access = "ok";
            return { kind: "ok", url: url };
          });
        }
        if (kind === "signin" || kind === "forbidden") { S.access = kind; S.probeAt = Date.now(); }
        return { kind: kind };
      });
    }).catch(function () { return { kind: "error" }; }).then(function (r) { inflight.delete(sha); return r; });
    inflight.set(sha, p);
    return p;
  }

  var cropStore = null;
  function cropStoreFor() {
    if (!S.service || typeof window.FrozenStore !== "function") return null;
    if (!cropStore) cropStore = new window.FrozenStore({ base: S.service, token: function () { return token(false); } });
    return cropStore;
  }

  function snippetKey(unitId, segment, release, doc, page) {
    var prefix = (doc ? doc : "") + (page != null ? "/" + page : "");
    return "unit:" + (prefix ? prefix + ":" : "") + unitId + (release ? "@" + release : "") + "#" + segment;
  }

  function getSnippet(unitId, segment, release, opts) {
    opts = opts || {};
    var doc = opts.doc != null ? opts.doc : null;
    var page = opts.page != null ? opts.page : null;
    var key = snippetKey(unitId, segment, release, doc, page);
    if (urls.has(key)) return Promise.resolve({ kind: "ok", url: urls.get(key) });
    if (inflight.has(key)) return inflight.get(key);
    var p = token(false).then(function (tok) {
      if (!tok) { S.access = authOffered() ? "signin" : "private"; return { kind: S.access }; }
      return boot().then(function () {
        if (S.legacyCropStore) {
          var store = cropStoreFor();
          if (!store) return { kind: "missing", gap: "frozen_store_fehlt" };
          return store.cropBlob(unitId, segment, release || null).then(function (blob) {
            if (!blob || blob.gap) return { kind: "missing", gap: (blob && blob.gap) || "crop_loc_fehlt" };
            var url = URL.createObjectURL(blob);
            remember(key, url);
            S.access = "ok";
            return { kind: "ok", url: url };
          });
        }
        var A = api();
        var authFetch = A && typeof A.authFetch === "function" ? A.authFetch : null;
        return C.fetchSnippet({
          service: S.service,
          unitId: unitId,
          segment: segment,
          release: release || null,
          doc: doc,
          page: page,
          authFetch: authFetch
        }).then(function (r) {
          if (r.kind === "ok" && r.blob) {
            var url = URL.createObjectURL(r.blob);
            remember(key, url);
            S.access = "ok";
            return { kind: "ok", url: url };
          }
          if (r.kind === "signin") {
            S.access = authOffered() ? "signin" : "private";
            S.probeAt = Date.now();
            return { kind: S.access, gap: r.gap || "sign_in_required" };
          }
          if (r.kind === "forbidden") {
            S.access = "forbidden";
            S.probeAt = Date.now();
            return { kind: "forbidden", gap: r.gap || "no_access" };
          }
          return { kind: r.kind || "error", gap: r.gap || null };
        });
      });
    }).catch(function () { return { kind: "error", gap: "snippet_fehler" }; }).then(function (r) { inflight.delete(key); return r; });
    inflight.set(key, p);
    return p;
  }

  function isSnippetEl(el) {
    return el.hasAttribute("data-unit-id") || el.hasAttribute("data-unit-segment");
  }

  function loadOne(el) {
    var plan = isSnippetEl(el) ? C.snippetImagePlan(el) : null;
    var key = plan
      ? snippetKey(plan.unitId || "", plan.segment == null ? "" : plan.segment, plan.release, plan.doc, plan.page)
      : el.getAttribute("data-fig-sha");

    if (plan && plan.gap) {
      el.setAttribute("data-fig-gap", plan.gap);
      placeholder(el, "missing");
      return Promise.resolve();
    }
    if (urls.has(key)) { var u = urls.get(key); remember(key, u); show(el, u); return Promise.resolve(); }
    var b = blocked();
    if (b) { placeholder(el, b); return Promise.resolve(); }
    if (el.getAttribute("data-fig-state") !== "loading") placeholder(el, "loading");

    var fetchPromise = plan
      ? getSnippet(plan.unitId, plan.segment, plan.release, { doc: plan.doc, page: plan.page })
      : getFigure(key);
    return fetchPromise.then(function (r) {
      if (!el.isConnected) return;
      if (r.url) {
        el.removeAttribute("data-fig-gap");
        show(el, r.url);
      } else {
        if (r.gap) el.setAttribute("data-fig-gap", r.gap);
        placeholder(el, r.kind);
      }
    });
  }

  function limit() { return S.access === "ok" ? 4 : 1; }
  function pump() {
    boot().then(function () {
      while (queue.length && running < limit()) {
        var el = queue.shift();
        if (!el.isConnected) continue;
        running++;
        loadOne(el).catch(function () { placeholder(el, "error"); }).then(function () { running--; pump(); });
      }
    });
  }
  function enqueue(el) {
    if (queue.indexOf(el) < 0) queue.push(el);
    pump();
  }

  function start(el) {
    if (isSnippetEl(el)) {
      var plan = C.snippetImagePlan(el);
      if (plan.gap) { el.setAttribute("data-fig-gap", plan.gap); placeholder(el, "missing"); return; }
      var unitKey = snippetKey(plan.unitId, plan.segment, plan.release, plan.doc, plan.page);
      if (urls.has(unitKey)) { show(el, urls.get(unitKey)); return; }
      placeholder(el, "loading");
      enqueue(el);
      return;
    }

    var sha = el.getAttribute("data-fig-sha") || "";
    if (!C.SHA_RE.test(sha)) { placeholder(el, "missing"); return; }
    if (urls.has(sha)) { show(el, urls.get(sha)); return; }
    if (LOCAL && !el.__figLocalFailed) {
      // Lokal: direkt aus dem Asset-Store von serve.py; fehlt die Datei, über den Dienst wie öffentlich
      var img = document.createElement("img");
      img.alt = el.getAttribute("data-fig-alt") || "";
      img.decoding = "async";
      var cls = el.getAttribute("data-fig-img-class");
      if (cls) img.className = cls;
      img.onload = function () {
        el.setAttribute("data-fig-state", "ok");
        el.classList.add("fia-loaded");
        document.querySelectorAll('[data-fig-full="' + sha + '"]').forEach(function (a) { a.href = img.src; a.hidden = false; });
      };
      img.onerror = function () { el.__figLocalFailed = true; placeholder(el, "loading"); enqueue(el); };
      img.src = C.localUrl(ROOT, sha);
      el.innerHTML = "";
      el.appendChild(img);
      el.setAttribute("data-fig-state", "local");
      return;
    }
    placeholder(el, "loading");
    enqueue(el);
  }

  var watched = new Set();
  var io = typeof IntersectionObserver === "function" ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      watched.delete(e.target);
      start(e.target);
    });
  }, { rootMargin: "200px 0px" }) : null;

  function observe(container) {
    ensureStyle();
    // Platzhalter, die mit neu gerenderten Ansichten verschwunden sind, nicht weiter beobachten
    watched.forEach(function (el) { if (!el.isConnected) { io.unobserve(el); watched.delete(el); } });
    var scope = container || document;
    var list = scope.querySelectorAll ? scope.querySelectorAll("[data-fig-sha],[data-unit-id],[data-unit-segment]") : [];
    Array.prototype.forEach.call(list, function (el) {
      // Gebunden, aber nicht mehr beobachtet (Spalte wurde aus- und wieder eingehängt, z. B. Gegenstück in einem
      // anderen Dokument): solange noch "loading", erneut beobachten, sonst bleibt "Bild wird geladen …" stehen.
      if (el.__figBound) {
        if (io && el.isConnected && !watched.has(el) && el.getAttribute("data-fig-state") === "loading" && queue.indexOf(el) < 0) {
          io.observe(el);
          watched.add(el);
        }
        return;
      }
      el.__figBound = true;
      if (!el.getAttribute("data-fig-state")) placeholder(el, "loading");
      if (io) { io.observe(el); watched.add(el); } else start(el);
    });
  }

  // Blockierte Platzhalter nach einer Änderung der Anmeldung oder Freigabe erneut versuchen
  function requeueBlocked() {
    document.querySelectorAll('[data-fig-sha][data-fig-state="signin"],[data-fig-sha][data-fig-state="forbidden"],[data-fig-sha][data-fig-state="private"],[data-unit-id][data-fig-state="signin"],[data-unit-id][data-fig-state="forbidden"],[data-unit-id][data-fig-state="private"]')
      .forEach(function (el) { placeholder(el, "loading"); enqueue(el); });
  }
  window.addEventListener("aiaccess-change", function (e) {
    var snap = (e && e.detail) || {};
    var key = String(snap.auth || "") + "|" + String((snap.user && snap.user.uid) || "");
    var uidChanged = S.authKey !== null && S.authKey.split("|")[1] !== key.split("|")[1];
    var changed = key !== S.authKey;
    S.authKey = key;
    if (uidChanged) {
      urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (err) { /* ignore */ } });
      urls.clear();
    }
    if (changed && S.access !== "ok") { S.access = "unknown"; requeueBlocked(); }
    else if (uidChanged) { S.access = "unknown"; requeueBlocked(); }
    else if (S.access === "forbidden" && Date.now() - S.probeAt > 3000) { S.access = "unknown"; requeueBlocked(); }
  });

  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("[data-fig-act]") : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    var act = b.getAttribute("data-fig-act");
    var A = api();
    if (act === "retry") {
      var el = b.closest("[data-fig-sha],[data-unit-id],[data-unit-segment]");
      if (el) { if (S.access !== "ok") S.access = "unknown"; placeholder(el, "loading"); enqueue(el); }
      return;
    }
    if (A && typeof A.open === "function") A.open(act === "request" ? "request" : "signin");
  }, true);

  var styled = false;
  function ensureStyle() {
    if (styled || document.getElementById("fia-style")) { styled = true; return; }
    styled = true;
    var st = document.createElement("style");
    st.id = "fia-style";
    st.textContent =
      ".fia{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.35rem;width:100%;height:100%;min-height:inherit;" +
      "padding:.5rem;text-align:center;color:var(--color-ink-muted,#475569);font-size:.78rem;line-height:1.3;box-sizing:border-box;" +
      "background:repeating-linear-gradient(45deg,var(--bg-subtle,#f1f5f9),var(--bg-subtle,#f1f5f9) 8px,var(--bg-canvas,#fff) 8px,var(--bg-canvas,#fff) 16px)}" +
      ".fia-big{min-height:160px;font-size:.9rem;gap:.5rem;padding:1rem;border-radius:8px}" +
      ".fia-tiny{padding:0;gap:0}" +
      ".fia-loading{background:var(--bg-subtle,#f1f5f9)}" +
      ".fia-ico{display:inline-flex;color:var(--color-ink-muted,#475569)}" +
      ".fia-t{max-width:34ch;overflow-wrap:anywhere}" +
      ".fia-btn{font:inherit;font-size:.78rem;font-weight:600;cursor:pointer;border:1px solid var(--color-teal-600,#0d9488);" +
      "background:var(--bg-canvas,#fff);color:var(--color-teal-700,#0f766e);border-radius:6px;padding:.25rem .65rem;min-height:28px}" +
      ".fia-big .fia-btn{font-size:.88rem;padding:.4rem .9rem;min-height:34px}" +
      ".fia-btn:hover{background:var(--color-teal-600,#0d9488);color:#fff}" +
      ".fia-btn:focus-visible{outline:2px solid var(--color-teal-600,#0d9488);outline-offset:2px}" +
      ".fia-icobtn{padding:.2rem;min-height:0;display:inline-flex;border-radius:50%}" +
      "[data-fig-sha]>img,[data-unit-id]>img{max-width:100%;height:auto}";
    (document.head || document.documentElement).appendChild(st);
  }

  window.FigureImages = {
    observe: observe,
    getFigure: getFigure,
    getSnippet: getSnippet,
    service: function () { return S.service; },
    figureUrl: function (sha) { return C.figureUrl(S.service, sha); },
    configure: function (opts) {
      if (opts && typeof opts.text === "function") textFn = opts.text;
      if (opts && typeof opts.legacyCropStore === "boolean") S.legacyCropStore = opts.legacyCropStore;
    },
    // für Tests
    _state: function () { return { access: S.access, service: S.service, cached: urls.size, local: LOCAL, root: ROOT, legacyCropStore: S.legacyCropStore }; }
  };
  boot().then(function () { observe(document); });
})();
