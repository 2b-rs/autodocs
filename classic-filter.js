/**
 * Classic Cluster Navigation & Live Filtering
 *
 * Provides module pills, kind toggles (Functions / Types), and real-time search
 * for AUTOSAR Classic cluster pages (e.g. classic/diagnostics.html, classic/can.html).
 */
var CLASSIC_FILTER_I18N = {
  de: {
    all: "Alle",
    functions: "Funktionen",
    types: "Typen",
    modulesLabel: "Module",
    searchPlaceholder: "Funktion, Typ oder SWS-ID filtern…",
    searchLabel: "Echtzeit-Suche nach Funktionen, Typen und SWS-IDs",
    clearSearch: "Suche leeren",
    filterModulesLabel: "Nach Modul filtern oder anspringen",
    filterKindLabel: "Nach Element-Art filtern",
    filterRegionLabel: "Modul-Navigation und Filterung",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " Einträge"
        : shown + " von " + total + " Einträgen";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " Einträge in " + mod
        : shown + " von " + total + " Einträgen in " + mod;
    },
    noMatches: "Keine Einträge für die aktuelle Filterung gefunden.",
    resetFilters: "Filter zurücksetzen",
    jumpTo: "Springe zu",
    jumpToModule: function (mod) {
      return "Zu Modul " + mod + " springen";
    },
    filterByModule: function (mod) {
      return "Nur Modul " + mod + " anzeigen";
    },
    filterAllModules: "Alle Module anzeigen"
  },
  en: {
    all: "All",
    functions: "Functions",
    types: "Types",
    modulesLabel: "Modules",
    searchPlaceholder: "Filter function, type or SWS-ID…",
    searchLabel: "Real-time search for functions, types and SWS-IDs",
    clearSearch: "Clear search",
    filterModulesLabel: "Filter by module or jump to section",
    filterKindLabel: "Filter by element kind",
    filterRegionLabel: "Module Navigation and Filtering",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " entries"
        : shown + " of " + total + " entries";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " entries in " + mod
        : shown + " of " + total + " entries in " + mod;
    },
    noMatches: "No entries found matching the current filter.",
    resetFilters: "Reset filters",
    jumpTo: "Jump to",
    jumpToModule: function (mod) {
      return "Jump to module " + mod;
    },
    filterByModule: function (mod) {
      return "Show only module " + mod;
    },
    filterAllModules: "Show all modules"
  },
  es: {
    all: "Todos",
    functions: "Funciones",
    types: "Tipos",
    modulesLabel: "Módulos",
    searchPlaceholder: "Filtrar función, tipo o SWS-ID…",
    searchLabel: "Búsqueda en tiempo real de funciones, tipos y SWS-ID",
    clearSearch: "Borrar búsqueda",
    filterModulesLabel: "Filtrar por módulo o saltar a la sección",
    filterKindLabel: "Filtrar por tipo de elemento",
    filterRegionLabel: "Navegación y filtrado de módulos",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " entradas"
        : shown + " de " + total + " entradas";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " entradas en " + mod
        : shown + " de " + total + " entradas en " + mod;
    },
    noMatches: "No se encontraron entradas para el filtro actual.",
    resetFilters: "Restablecer filtros",
    jumpTo: "Ir a",
    jumpToModule: function (mod) { return "Ir al módulo " + mod; },
    filterByModule: function (mod) { return "Mostrar solo el módulo " + mod; },
    filterAllModules: "Mostrar todos los módulos"
  },
  pt: {
    all: "Todos",
    functions: "Funções",
    types: "Tipos",
    modulesLabel: "Módulos",
    searchPlaceholder: "Filtrar função, tipo ou SWS-ID…",
    searchLabel: "Pesquisa em tempo real de funções, tipos e SWS-ID",
    clearSearch: "Limpar pesquisa",
    filterModulesLabel: "Filtrar por módulo ou saltar para a secção",
    filterKindLabel: "Filtrar por tipo de elemento",
    filterRegionLabel: "Navegação e filtragem de módulos",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " entradas"
        : shown + " de " + total + " entradas";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " entradas em " + mod
        : shown + " de " + total + " entradas em " + mod;
    },
    noMatches: "Nenhuma entrada encontrada para o filtro atual.",
    resetFilters: "Repor filtros",
    jumpTo: "Ir para",
    jumpToModule: function (mod) { return "Ir para o módulo " + mod; },
    filterByModule: function (mod) { return "Mostrar apenas o módulo " + mod; },
    filterAllModules: "Mostrar todos os módulos"
  },
  fr: {
    all: "Tous",
    functions: "Fonctions",
    types: "Types",
    modulesLabel: "Modules",
    searchPlaceholder: "Filtrer fonction, type ou SWS-ID…",
    searchLabel: "Recherche en temps réel de fonctions, types et SWS-ID",
    clearSearch: "Effacer la recherche",
    filterModulesLabel: "Filtrer par module ou aller à la section",
    filterKindLabel: "Filtrer par type d’élément",
    filterRegionLabel: "Navigation et filtrage des modules",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " entrées"
        : shown + " sur " + total + " entrées";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " entrées dans " + mod
        : shown + " sur " + total + " entrées dans " + mod;
    },
    noMatches: "Aucune entrée ne correspond au filtre actuel.",
    resetFilters: "Réinitialiser les filtres",
    jumpTo: "Aller à",
    jumpToModule: function (mod) { return "Aller au module " + mod; },
    filterByModule: function (mod) { return "Afficher uniquement le module " + mod; },
    filterAllModules: "Afficher tous les modules"
  },
  ru: {
    all: "Все",
    functions: "Функции",
    types: "Типы",
    modulesLabel: "Модули",
    searchPlaceholder: "Фильтр по функции, типу или SWS-ID…",
    searchLabel: "Поиск функций, типов и SWS-ID в реальном времени",
    clearSearch: "Очистить поиск",
    filterModulesLabel: "Фильтр по модулю или переход к разделу",
    filterKindLabel: "Фильтр по типу элемента",
    filterRegionLabel: "Навигация и фильтрация модулей",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " записей"
        : shown + " из " + total + " записей";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " записей в " + mod
        : shown + " из " + total + " записей в " + mod;
    },
    noMatches: "По текущему фильтру ничего не найдено.",
    resetFilters: "Сбросить фильтры",
    jumpTo: "Перейти к",
    jumpToModule: function (mod) { return "Перейти к модулю " + mod; },
    filterByModule: function (mod) { return "Показать только модуль " + mod; },
    filterAllModules: "Показать все модули"
  },
  ar: {
    all: "الكل",
    functions: "الدوال",
    types: "الأنواع",
    modulesLabel: "الوحدات",
    searchPlaceholder: "تصفية الدالة أو النوع أو SWS-ID…",
    searchLabel: "بحث فوري عن الدوال والأنواع ومعرفات SWS-ID",
    clearSearch: "مسح البحث",
    filterModulesLabel: "تصفية حسب الوحدة أو الانتقال إلى القسم",
    filterKindLabel: "تصفية حسب نوع العنصر",
    filterRegionLabel: "تنقل وتصفية الوحدات",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " مدخلات"
        : shown + " من " + total + " مدخلات";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " مدخلات في " + mod
        : shown + " من " + total + " مدخلات في " + mod;
    },
    noMatches: "لم يتم العثور على نتائج مطابقة للتصفية الحالية.",
    resetFilters: "إعادة ضبط التصفية",
    jumpTo: "الانتقال إلى",
    jumpToModule: function (mod) { return "الانتقال إلى الوحدة " + mod; },
    filterByModule: function (mod) { return "إظهار الوحدة " + mod + " فقط"; },
    filterAllModules: "إظهار جميع الوحدات"
  },
  hi: {
    all: "सभी",
    functions: "फ़ंक्शन",
    types: "प्रकार",
    modulesLabel: "मॉड्यूल",
    searchPlaceholder: "फ़ंक्शन, प्रकार या SWS-ID फ़िल्टर करें…",
    searchLabel: "फ़ंक्शन, प्रकार और SWS-ID के लिए रीयल-टाइम खोज",
    clearSearch: "खोज साफ़ करें",
    filterModulesLabel: "मॉड्यूल के अनुसार फ़िल्टर करें या अनुभाग पर जाएँ",
    filterKindLabel: "तत्व प्रकार के अनुसार फ़िल्टर करें",
    filterRegionLabel: "मॉड्यूल नेविगेशन और फ़िल्टरिंग",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " प्रविष्टियाँ"
        : total + " में से " + shown + " प्रविष्टियाँ";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? mod + " में " + total + " प्रविष्टियाँ"
        : mod + " में " + total + " में से " + shown + " प्रविष्टियाँ";
    },
    noMatches: "वर्तमान फ़िल्टर से मेल खाने वाली कोई प्रविष्टि नहीं मिली।",
    resetFilters: "फ़िल्टर रीसेट करें",
    jumpTo: "यहाँ जाएँ",
    jumpToModule: function (mod) { return "मॉड्यूल " + mod + " पर जाएँ"; },
    filterByModule: function (mod) { return "केवल मॉड्यूल " + mod + " दिखाएँ"; },
    filterAllModules: "सभी मॉड्यूल दिखाएँ"
  },
  ko: {
    all: "전체",
    functions: "함수",
    types: "타입",
    modulesLabel: "모듈",
    searchPlaceholder: "함수, 타입 또는 SWS-ID 필터…",
    searchLabel: "함수, 타입 및 SWS-ID 실시간 검색",
    clearSearch: "검색 지우기",
    filterModulesLabel: "모듈별 필터 또는 섹션으로 이동",
    filterKindLabel: "요소 종류별 필터",
    filterRegionLabel: "모듈 탐색 및 필터링",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + "개 항목"
        : total + "개 중 " + shown + "개 항목";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? mod + "의 " + total + "개 항목"
        : mod + "의 " + total + "개 중 " + shown + "개 항목";
    },
    noMatches: "현재 필터와 일치하는 항목이 없습니다.",
    resetFilters: "필터 초기화",
    jumpTo: "이동:",
    jumpToModule: function (mod) { return "모듈 " + mod + "(으)로 이동"; },
    filterByModule: function (mod) { return "모듈 " + mod + "만 표시"; },
    filterAllModules: "모든 모듈 표시"
  },
  zh: {
    all: "全部",
    functions: "函数",
    types: "类型",
    modulesLabel: "模块",
    searchPlaceholder: "筛选函数、类型或 SWS-ID…",
    searchLabel: "实时搜索函数、类型和 SWS-ID",
    clearSearch: "清除搜索",
    filterModulesLabel: "按模块筛选或跳转到章节",
    filterKindLabel: "按元素类型筛选",
    filterRegionLabel: "模块导航与筛选",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " 条记录"
        : shown + " / " + total + " 条记录";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? mod + " 中的 " + total + " 条记录"
        : mod + " 中的 " + shown + " / " + total + " 条记录";
    },
    noMatches: "未找到符合当前筛选条件的记录。",
    resetFilters: "重置筛选",
    jumpTo: "跳转到",
    jumpToModule: function (mod) { return "跳转到模块 " + mod; },
    filterByModule: function (mod) { return "仅显示模块 " + mod; },
    filterAllModules: "显示所有模块"
  },
  nl: {
    all: "Alle",
    functions: "Functies",
    types: "Typen",
    modulesLabel: "Modules",
    searchPlaceholder: "Filter functie, type of SWS-ID…",
    searchLabel: "Realtime zoeken naar functies, typen en SWS-ID's",
    clearSearch: "Zoekopdracht wissen",
    filterModulesLabel: "Filter op module of spring naar sectie",
    filterKindLabel: "Filter op elementtype",
    filterRegionLabel: "Modulenavigatie en filtering",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " vermeldingen"
        : shown + " van " + total + " vermeldingen";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " vermeldingen in " + mod
        : shown + " van " + total + " vermeldingen in " + mod;
    },
    noMatches: "Geen vermeldingen gevonden voor het huidige filter.",
    resetFilters: "Filters herstellen",
    jumpTo: "Spring naar",
    jumpToModule: function (mod) { return "Spring naar module " + mod; },
    filterByModule: function (mod) { return "Alleen module " + mod + " tonen"; },
    filterAllModules: "Alle modules tonen"
  },
  id: {
    all: "Semua",
    functions: "Fungsi",
    types: "Tipe",
    modulesLabel: "Modul",
    searchPlaceholder: "Saring fungsi, tipe, atau SWS-ID…",
    searchLabel: "Pencarian waktu nyata untuk fungsi, tipe, dan SWS-ID",
    clearSearch: "Hapus pencarian",
    filterModulesLabel: "Saring menurut modul atau lompat ke bagian",
    filterKindLabel: "Saring menurut jenis elemen",
    filterRegionLabel: "Navigasi dan Penyaringan Modul",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " entri"
        : shown + " dari " + total + " entri";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " entri di " + mod
        : shown + " dari " + total + " entri di " + mod;
    },
    noMatches: "Tidak ada entri yang cocok dengan filter saat ini.",
    resetFilters: "Atur ulang filter",
    jumpTo: "Lompat ke",
    jumpToModule: function (mod) { return "Lompat ke modul " + mod; },
    filterByModule: function (mod) { return "Tampilkan hanya modul " + mod; },
    filterAllModules: "Tampilkan semua modul"
  },
  bn: {
    all: "সব",
    functions: "ফাংশন",
    types: "টাইপ",
    modulesLabel: "মডিউল",
    searchPlaceholder: "ফাংশন, টাইপ বা SWS-ID ফিল্টার করুন…",
    searchLabel: "ফাংশন, টাইপ এবং SWS-ID-এর রিয়েল-টাইম অনুসন্ধান",
    clearSearch: "অনুসন্ধান মুছুন",
    filterModulesLabel: "মডিউল অনুযায়ী ফিল্টার করুন বা বিভাগে যান",
    filterKindLabel: "উপাদানের ধরন অনুযায়ী ফিল্টার করুন",
    filterRegionLabel: "মডিউল নেভিগেশন ও ফিল্টারিং",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + "টি এন্ট্রি"
        : total + "টির মধ্যে " + shown + "টি এন্ট্রি";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? mod + "-এ " + total + "টি এন্ট্রি"
        : mod + "-এ " + total + "টির মধ্যে " + shown + "টি এন্ট্রি";
    },
    noMatches: "বর্তমান ফিল্টারের সাথে মিলে এমন কোনো এন্ট্রি পাওয়া যায়নি।",
    resetFilters: "ফিল্টার রিসেট করুন",
    jumpTo: "যান",
    jumpToModule: function (mod) { return "মডিউল " + mod + "-এ যান"; },
    filterByModule: function (mod) { return "শুধুমাত্র মডিউল " + mod + " দেখান"; },
    filterAllModules: "সব মডিউল দেখান"
  },
  ja: {
    all: "すべて",
    functions: "関数",
    types: "型",
    modulesLabel: "モジュール",
    searchPlaceholder: "関数、型、または SWS-ID を絞り込み…",
    searchLabel: "関数、型、SWS-ID のリアルタイム検索",
    clearSearch: "検索をクリア",
    filterModulesLabel: "モジュールで絞り込むかセクションへ移動",
    filterKindLabel: "要素の種類で絞り込み",
    filterRegionLabel: "モジュールナビゲーションと絞り込み",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " 件"
        : total + " 件中 " + shown + " 件";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? mod + " 内の " + total + " 件"
        : mod + " 内の " + total + " 件中 " + shown + " 件";
    },
    noMatches: "現在のフィルターに一致する項目が見つかりません。",
    resetFilters: "フィルターをリセット",
    jumpTo: "移動:",
    jumpToModule: function (mod) { return "モジュール " + mod + " へ移動"; },
    filterByModule: function (mod) { return "モジュール " + mod + " のみ表示"; },
    filterAllModules: "すべてのモジュールを表示"
  },
  he: {
    all: "הכול",
    functions: "פונקציות",
    types: "טיפוסים",
    modulesLabel: "מודולים",
    searchPlaceholder: "סנן פונקציה, טיפוס או SWS-ID…",
    searchLabel: "חיפוש בזמן אמת אחר פונקציות, טיפוסים ומזהי SWS-ID",
    clearSearch: "נקה חיפוש",
    filterModulesLabel: "סנן לפי מודול או קפוץ למקטע",
    filterKindLabel: "סנן לפי סוג רכיב",
    filterRegionLabel: "ניווט וסינון מודולים",
    showingTotal: function (shown, total) {
      return shown === total
        ? total + " רשומות"
        : shown + " מתוך " + total + " רשומות";
    },
    showingModule: function (shown, total, mod) {
      return shown === total
        ? total + " רשומות ב-" + mod
        : shown + " מתוך " + total + " רשומות ב-" + mod;
    },
    noMatches: "לא נמצאו רשומות התואמות לסינון הנוכחי.",
    resetFilters: "אפס מסננים",
    jumpTo: "קפוץ אל",
    jumpToModule: function (mod) { return "קפוץ אל מודול " + mod; },
    filterByModule: function (mod) { return "הצג רק את מודול " + mod; },
    filterAllModules: "הצג את כל המודולים"
  }
};

function classicFilterLang() {
  if (typeof document === "undefined") return "de";
  var lang = (document.documentElement.getAttribute("lang") || "de").slice(0, 2).toLowerCase();
  return CLASSIC_FILTER_I18N[lang] ? lang : "en";
}

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.ClassicFilter = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", api.init);
    } else {
      api.init();
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var I18N = CLASSIC_FILTER_I18N;
  function getLang() { return classicFilterLang(); }
  function getTexts(lang) { return I18N[lang || getLang()] || I18N.en; }

  function extractModuleAbbreviation(headingText) {
    if (!headingText) return "";
    var trimmed = headingText.trim();
    // 1. Parenthesized abbreviation, e.g. "Diagnostic Event Manager (DEM)" -> "DEM"
    var parenMatch = trimmed.match(/\(([^)]+)\)/);
    if (parenMatch) {
      return parenMatch[1].trim();
    }
    // 2. "AUTOSAR COM" -> "COM", "AUTOSAR OS" -> "OS", "AUTOSAR RTE" -> "RTE"
    if (/^AUTOSAR\s+/i.test(trimmed)) {
      return trimmed.replace(/^AUTOSAR\s+/i, "").trim();
    }
    return trimmed;
  }

  function slugify(text) {
    return "mod-" + text.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function extractItemName(h3El) {
    var clone = h3El.cloneNode(true);
    var kindEl = clone.querySelector(".kind");
    if (kindEl) kindEl.remove();
    var swsEl = clone.querySelector(".sws");
    if (swsEl) swsEl.remove();
    return clone.textContent.trim();
  }

  function isClassicPage() {
    if (typeof window === "undefined" || typeof document === "undefined") return false;
    // Namespace-Seiten haben ihr eigenes einheitliches Layout (ns-index.js); auf
    // Classic-Modul- und Clusterseiten (section.nsx-mod, section.nsx-clu) übernimmt es
    // nur im Kompaktmodus
    var nsx = document.querySelector("section.nsx");
    if (nsx && (!(nsx.classList.contains("nsx-mod") || nsx.classList.contains("nsx-clu")) ||
        document.documentElement.getAttribute("data-density") === "compact")) return false;
    var pathname = window.location.pathname || "";
    if (pathname.indexOf("/classic/") !== -1 || pathname.endsWith("classic") || pathname.endsWith("classic.html")) {
      return true;
    }
    if (document.querySelector('nav.crumbs a[href*="classic/"]')) {
      return true;
    }
    var crumbs = document.querySelector("nav.crumbs");
    if (crumbs && /AUTOSAR Classic/i.test(crumbs.textContent)) {
      return true;
    }
    return false;
  }

  function parseModulesAndItems(recArticle) {
    var children = Array.from(recArticle.children);
    var modules = [];
    var allItems = [];
    var currentModule = null;
    var currentItem = null;

    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      var tag = child.tagName.toLowerCase();

      if (tag === "h2") {
        var headingText = child.textContent.trim();
        var abbrev = extractModuleAbbreviation(headingText);
        var slug = slugify(abbrev);

        currentModule = {
          id: abbrev,
          slug: slug,
          title: headingText,
          h2: child,
          headerElements: [child],
          items: [],
          functionsCount: 0,
          typesCount: 0
        };
        modules.push(currentModule);
        currentItem = null;
      } else if (tag === "p" && child.classList.contains("lead") && currentModule && currentModule.items.length === 0) {
        currentModule.headerElements.push(child);
      } else if ((tag === "h3" && child.classList.contains("recname")) ||
                 (tag === "article" && child.querySelector(":scope > h3.recname"))) {
        // Modulseiten fassen jedes Element in ein eigenes article.rec (Anker = SWS-ID)
        var head = tag === "article" ? child.querySelector(":scope > h3.recname") : child;
        var kindSpan = head.querySelector(".kind");
        // Art aus dem Katalogschlüssel (k.function, k.type): der sichtbare Text ist in jeder Sprache übersetzt.
        var kindKey = kindSpan ? kindSpan.getAttribute("data-i18n-key") || "" : "";
        var kind = /^k\.[a-z-]+$/.test(kindKey) ? kindKey.slice(2)
          : kindSpan ? kindSpan.textContent.trim().toLowerCase() : "function";
        var swsSpan = head.querySelector(".sws");
        var swsText = swsSpan ? swsSpan.textContent.trim().replace(/^\[|\]$/g, "") : "";
        var itemName = extractItemName(head);

        var item = {
          name: itemName,
          sws: swsText,
          kind: kind,
          module: currentModule ? currentModule.id : "default",
          h3: child,
          siblings: [],
          searchIndex: (itemName + " " + swsText + " " + (currentModule ? currentModule.id : "")).toLowerCase()
        };

        if (currentModule) {
          currentModule.items.push(item);
          if (kind === "function") {
            currentModule.functionsCount++;
          } else if (kind === "type") {
            currentModule.typesCount++;
          }
        }
        allItems.push(item);
        currentItem = item;
      } else if (child.classList.contains("review-request-panel")) {
        // End of spec items, boundary
        currentItem = null;
      } else if (currentItem) {
        currentItem.siblings.push(child);
      }
    }

    return {
      modules: modules,
      items: allItems
    };
  }

  function init() {
    if (!isClassicPage()) return null;

    var recArticle = document.querySelector("article.rec");
    if (!recArticle || recArticle.dataset.classicFilterInitialized === "true") {
      return null;
    }

    var parsed = parseModulesAndItems(recArticle);
    var modules = parsed.modules;
    var allItems = parsed.items;

    // Only activate if we have items to navigate
    if (allItems.length === 0) return null;

    recArticle.dataset.classicFilterInitialized = "true";

    var lang = getLang();
    var texts = getTexts(lang);

    // 1. Structure the DOM: Wrap items into .classic-entry and modules into .classic-module-section
    modules.forEach(function (mod) {
      var section = document.createElement("section");
      section.className = "classic-module-section";
      section.id = mod.slug;
      section.setAttribute("data-module", mod.id);

      // Anchor in H2
      if (!mod.h2.querySelector(".classic-heading-anchor")) {
        var anchor = document.createElement("a");
        anchor.href = "#" + mod.slug;
        anchor.className = "classic-heading-anchor";
        anchor.title = texts.jumpToModule(mod.id);
        anchor.setAttribute("aria-label", texts.jumpToModule(mod.id));
        anchor.textContent = "#";
        mod.h2.prepend(anchor);
      }

      // Insert section before H2
      recArticle.insertBefore(section, mod.h2);

      // Move header elements into section
      mod.headerElements.forEach(function (el) {
        section.appendChild(el);
      });

      var itemsContainer = document.createElement("div");
      itemsContainer.className = "classic-module-items";
      section.appendChild(itemsContainer);

      // Wrap each item into .classic-entry and place into itemsContainer
      mod.items.forEach(function (item) {
        var entry = document.createElement("div");
        entry.className = "classic-entry";
        entry.setAttribute("data-kind", item.kind);
        entry.setAttribute("data-module", mod.id);
        entry.setAttribute("data-name", item.name);
        if (item.sws) {
          entry.setAttribute("data-sws", item.sws);
        }

        // Assign ID if missing for deep linking
        if (!entry.id) {
          entry.id = item.name;
        }

        entry.appendChild(item.h3);
        item.siblings.forEach(function (sib) {
          entry.appendChild(sib);
        });

        itemsContainer.appendChild(entry);
        item.entryEl = entry;
      });

      mod.sectionEl = section;
    });

    // 2. Build Filter Bar
    var filterBar = document.createElement("nav");
    filterBar.className = "classic-filter-bar";
    filterBar.setAttribute("role", "region");
    filterBar.setAttribute("aria-label", texts.filterRegionLabel);

    // Compute initial totals
    var totalCount = allItems.length;
    var totalFunctions = 0;
    var totalTypes = 0;
    allItems.forEach(function (item) {
      if (item.kind === "function") totalFunctions++;
      else if (item.kind === "type") totalTypes++;
    });

    // Top Bar (Search + Kind Switch + Status)
    var topRow = document.createElement("div");
    topRow.className = "classic-filter-top";

    // Search Box
    var searchBox = document.createElement("div");
    searchBox.className = "classic-filter-search";
    searchBox.setAttribute("role", "search");

    var searchIcon = document.createElement("span");
    searchIcon.className = "classic-search-icon";
    searchIcon.setAttribute("aria-hidden", "true");
    searchIcon.innerHTML =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
    searchBox.appendChild(searchIcon);

    var searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.className = "classic-search-input";
    searchInput.placeholder = texts.searchPlaceholder;
    searchInput.setAttribute("aria-label", texts.searchLabel);
    searchInput.autocomplete = "off";
    searchInput.spellcheck = false;
    searchBox.appendChild(searchInput);

    var searchClear = document.createElement("button");
    searchClear.type = "button";
    searchClear.className = "classic-search-clear";
    searchClear.title = texts.clearSearch;
    searchClear.setAttribute("aria-label", texts.clearSearch);
    searchClear.hidden = true;
    searchClear.textContent = "✕";
    searchBox.appendChild(searchClear);

    topRow.appendChild(searchBox);

    // Kind Switch (Segmented Button Group)
    var kindSwitch = document.createElement("div");
    kindSwitch.className = "classic-kind-switch";
    kindSwitch.setAttribute("role", "group");
    kindSwitch.setAttribute("aria-label", texts.filterKindLabel);

    var kinds = [
      { id: "all", label: texts.all, count: totalCount },
      { id: "function", label: texts.functions, count: totalFunctions },
      { id: "type", label: texts.types, count: totalTypes }
    ];

    var kindButtons = {};
    kinds.forEach(function (k) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "classic-kind-btn" + (k.id === "all" ? " is-active" : "");
      btn.setAttribute("data-kind", k.id);
      btn.setAttribute("aria-pressed", k.id === "all" ? "true" : "false");

      var labelSpan = document.createElement("span");
      labelSpan.className = "kind-label";
      labelSpan.textContent = k.label;
      btn.appendChild(labelSpan);

      var countBadge = document.createElement("span");
      countBadge.className = "kind-badge";
      countBadge.textContent = String(k.count);
      btn.appendChild(countBadge);

      kindSwitch.appendChild(btn);
      kindButtons[k.id] = btn;
    });

    topRow.appendChild(kindSwitch);

    // Status Count
    var statusBox = document.createElement("div");
    statusBox.className = "classic-filter-status";
    statusBox.setAttribute("aria-live", "polite");

    var statusText = document.createElement("span");
    statusText.className = "classic-count-text";
    statusText.textContent = texts.showingTotal(totalCount, totalCount);
    statusBox.appendChild(statusText);

    topRow.appendChild(statusBox);
    filterBar.appendChild(topRow);

    // Bottom Row: Module Pills
    var modulesRow = document.createElement("div");
    modulesRow.className = "classic-filter-modules";
    modulesRow.setAttribute("role", "toolbar");
    modulesRow.setAttribute("aria-label", texts.filterModulesLabel);

    var pillsLabel = document.createElement("span");
    pillsLabel.className = "classic-pills-label";
    pillsLabel.textContent = texts.modulesLabel + ":";
    modulesRow.appendChild(pillsLabel);

    var pillsScroll = document.createElement("div");
    pillsScroll.className = "classic-pills-scroll";

    var modulePills = {};

    // "Alle" Pill
    var allPill = document.createElement("div");
    allPill.className = "classic-pill is-active";
    allPill.setAttribute("data-module", "all");

    var allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "classic-pill-btn";
    allBtn.setAttribute("aria-pressed", "true");
    allBtn.title = texts.filterAllModules;

    var allName = document.createElement("span");
    allName.className = "pill-name";
    allName.textContent = texts.all;
    allBtn.appendChild(allName);

    var allBadge = document.createElement("span");
    allBadge.className = "pill-badge";
    allBadge.textContent = String(totalCount);
    allBtn.appendChild(allBadge);

    allPill.appendChild(allBtn);
    pillsScroll.appendChild(allPill);
    modulePills["all"] = allPill;

    // Per-Module Pills
    modules.forEach(function (mod) {
      var pill = document.createElement("div");
      pill.className = "classic-pill";
      pill.setAttribute("data-module", mod.id);

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "classic-pill-btn";
      btn.setAttribute("aria-pressed", "false");
      btn.title = mod.title + " – " + texts.filterByModule(mod.id);

      var nameSpan = document.createElement("span");
      nameSpan.className = "pill-name";
      nameSpan.textContent = mod.id;
      btn.appendChild(nameSpan);

      var badge = document.createElement("span");
      badge.className = "pill-badge";
      badge.textContent = String(mod.items.length);
      btn.appendChild(badge);

      pill.appendChild(btn);

      // Jump mark link ↗
      var jumpLink = document.createElement("a");
      jumpLink.href = "#" + mod.slug;
      jumpLink.className = "classic-pill-jump";
      jumpLink.title = texts.jumpToModule(mod.id);
      jumpLink.setAttribute("aria-label", texts.jumpToModule(mod.id));
      jumpLink.textContent = "↗";
      pill.appendChild(jumpLink);

      pillsScroll.appendChild(pill);
      modulePills[mod.id] = pill;
    });

    modulesRow.appendChild(pillsScroll);
    filterBar.appendChild(modulesRow);

    // Empty state container
    var emptyBox = document.createElement("div");
    emptyBox.className = "classic-filter-empty";
    emptyBox.hidden = true;

    var emptyMsg = document.createElement("p");
    emptyMsg.className = "classic-empty-msg";
    emptyMsg.textContent = texts.noMatches;
    emptyBox.appendChild(emptyMsg);

    var resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = "classic-btn-reset";
    resetBtn.textContent = texts.resetFilters;
    emptyBox.appendChild(resetBtn);

    // Insert filterBar & emptyBox below overviews, right before detail section
    var detailStart = recArticle.querySelector("h2.sect") || recArticle.querySelector("h3.recname") || recArticle;
    detailStart.parentNode.insertBefore(filterBar, detailStart);
    detailStart.parentNode.insertBefore(emptyBox, detailStart);

    // 3. State & Filtering Logic
    var state = {
      activeModule: "all",
      activeKind: "all",
      searchQuery: ""
    };

    function applyFilters() {
      var q = state.searchQuery.trim().toLowerCase();
      var totalVisible = 0;
      var currentModVisible = 0;

      modules.forEach(function (mod) {
        var modMatches = state.activeModule === "all" || state.activeModule === mod.id;
        var modVisibleItems = 0;

        mod.items.forEach(function (item) {
          var kindMatch = state.activeKind === "all" || item.kind === state.activeKind;
          var searchMatch = !q || item.searchIndex.indexOf(q) !== -1;
          var isVisible = modMatches && kindMatch && searchMatch;

          item.entryEl.hidden = !isVisible;
          if (isVisible) {
            modVisibleItems++;
            totalVisible++;
          }
        });

        // Hide whole module section if it is filtered out by module pill,
        // or if search query is active and 0 items match in this module
        if (!modMatches || (q && modVisibleItems === 0)) {
          mod.sectionEl.hidden = true;
        } else {
          mod.sectionEl.hidden = false;
        }

        if (state.activeModule === mod.id) {
          currentModVisible = modVisibleItems;
        }
      });

      // Update Kind Buttons
      Object.keys(kindButtons).forEach(function (k) {
        var btn = kindButtons[k];
        var isActive = state.activeKind === k;
        btn.classList.toggle("is-active", isActive);
        btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      });

      // Update Module Pills
      Object.keys(modulePills).forEach(function (modId) {
        var pill = modulePills[modId];
        var isActive = state.activeModule === modId;
        pill.classList.toggle("is-active", isActive);
        var pillBtn = pill.querySelector(".classic-pill-btn");
        if (pillBtn) {
          pillBtn.setAttribute("aria-pressed", isActive ? "true" : "false");
        }
      });

      // Update Status Text
      if (state.activeModule !== "all") {
        statusText.textContent = texts.showingModule(
          currentModVisible,
          modulePills[state.activeModule] ? modules.find(function(m){ return m.id === state.activeModule; }).items.length : totalCount,
          state.activeModule
        );
      } else {
        statusText.textContent = texts.showingTotal(totalVisible, totalCount);
      }

      // Update Empty State
      emptyBox.hidden = totalVisible > 0;

      // Update Search Clear Button
      searchClear.hidden = searchInput.value.length === 0;
    }

    // 4. Event Listeners

    // Search input
    searchInput.addEventListener("input", function () {
      state.searchQuery = searchInput.value;
      applyFilters();
    });

    searchInput.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        searchInput.value = "";
        state.searchQuery = "";
        applyFilters();
        searchInput.blur();
      }
    });

    // Global keyboard shortcut: "/" to focus search
    document.addEventListener("keydown", function (e) {
      if (
        e.key === "/" &&
        document.activeElement !== searchInput &&
        !/^(input|textarea|select)$/i.test(document.activeElement.tagName)
      ) {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
      }
    });

    // Search Clear
    searchClear.addEventListener("click", function () {
      searchInput.value = "";
      state.searchQuery = "";
      applyFilters();
      searchInput.focus();
    });

    // Reset button in empty state
    resetBtn.addEventListener("click", function () {
      searchInput.value = "";
      state.searchQuery = "";
      state.activeModule = "all";
      state.activeKind = "all";
      applyFilters();
      searchInput.focus();
    });

    // Kind button clicks
    kindSwitch.addEventListener("click", function (e) {
      var btn = e.target.closest(".classic-kind-btn");
      if (!btn) return;
      var targetKind = btn.getAttribute("data-kind");
      if (targetKind) {
        state.activeKind = targetKind;
        applyFilters();
      }
    });

    // Module pill clicks
    pillsScroll.addEventListener("click", function (e) {
      var jump = e.target.closest(".classic-pill-jump");
      if (jump) {
        // Jump link clicked: unfilter if another module was active, then smooth scroll
        var parentPill = jump.closest(".classic-pill");
        var modId = parentPill.getAttribute("data-module");
        if (state.activeModule !== "all" && state.activeModule !== modId) {
          state.activeModule = "all";
          applyFilters();
        }
        var targetSection = document.getElementById(jump.getAttribute("href").replace("#", ""));
        if (targetSection) {
          targetSection.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      var pillBtn = e.target.closest(".classic-pill-btn");
      if (!pillBtn) return;

      var pill = pillBtn.closest(".classic-pill");
      var selectedMod = pill.getAttribute("data-module");

      if (selectedMod === "all") {
        state.activeModule = "all";
        applyFilters();
        filterBar.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (state.activeModule === selectedMod) {
        // Toggle back to "all" if clicking the active module
        state.activeModule = "all";
        applyFilters();
      } else {
        state.activeModule = selectedMod;
        applyFilters();
        var modObj = modules.find(function (m) { return m.id === selectedMod; });
        if (modObj && modObj.sectionEl) {
          modObj.sectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });

    // Hash navigation on load and on hashchange
    function handleHash() {
      var hash = window.location.hash ? window.location.hash.substring(1) : "";
      if (!hash) return;

      // Check if hash matches a module slug or ID
      var matchingMod = modules.find(function (m) {
        return m.slug === hash || m.id.toLowerCase() === hash.toLowerCase();
      });

      if (matchingMod) {
        state.activeModule = matchingMod.id;
        applyFilters();
        matchingMod.sectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      // Check if hash matches an item
      var matchingItem = allItems.find(function (item) {
        return item.name === hash || item.sws === hash || (item.entryEl && item.entryEl.id === hash);
      });

      if (matchingItem) {
        // If the item's module was filtered out, switch to all or to that module
        if (state.activeModule !== "all" && state.activeModule !== matchingItem.module) {
          state.activeModule = matchingItem.module;
          applyFilters();
        }
        matchingItem.entryEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    if (window.location.hash) {
      setTimeout(handleHash, 50);
    }
    window.addEventListener("hashchange", handleHash);

    return {
      state: state,
      modules: modules,
      items: allItems,
      applyFilters: applyFilters,
      filterBar: filterBar
    };
  }

  return {
    init: init,
    extractModuleAbbreviation: extractModuleAbbreviation,
    parseModulesAndItems: parseModulesAndItems,
    getTexts: getTexts,
    I18N: I18N
  };
});
