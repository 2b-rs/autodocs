/*
 * ns-decl.js — Deklarationszeile und Seitenkopf einer Klassenseite im gewählten Release (ns-index.js).
 *
 * Eigentümerfeedback vom 04.12.2026 abends, Punkt 3: »Die Deklaration von "map" ist angeblich erstmal in R18-10
 * enthalten … dies ist aber nicht belegt.« Die Angabe stimmt (SWS_CORE_01400, AUTOSAR_SWS_CoreTypes.pdf S. 67–68), die
 * Seite belegte sie aber nicht: Die Detailansicht der Deklarationszeile blieb leer, der Seitenkopf zeigte auch in der
 * R18-10-Ansicht still die Fassung R25-11, und dass bis R24-11 nur die Deklaration spezifiziert ist (Mitglieder erst ab
 * R25-11 einzeln), stand nirgends. Generisch für jede Deklarationszeile (data-hdecl, Anker auf der eigenen Seite):
 *   - Detailansicht: Wortlaut der Kopfkennung im gewählten Release mit Herkunftszeile (Release · PDF · Seite ·
 *     Abschnitt) und Link auf die Datensatzansicht spec/record.html?id=…&release=…;
 *   - Seitenkopf: weicht der Wortlaut im gewählten Release von der gezeigten (neuesten) Fassung ab oder fehlt die
 *     Kennung dort, steht die Fassung des gewählten Release mit Herkunft darüber und der bisherige Kopf eingeklappt als
 *     »Fassung R25-11 (neueste Fassung)«, wie die Lückenkennzeichnung der Historie; in der Detailansicht einer
 *     Namespace-Seite bleibt der Kopf offen und nur beschriftet, denn der Vergleich der Historie markiert ihn dort;
 *   - Hinweis (Kopf und Inspektor), wenn im gewählten Release nur die Deklaration belegt ist;
 *   - Ladefehler eines Datensatzes: Lückenhinweis statt »nicht enthalten«, beim nächsten Öffnen neu geladen.
 * Daten sind Daten: Wortlaut, Dateinamen und Abschnitte nur als Text (esc), Links nur aus Kennung und Release.
 * Reine Funktionen und DOM-Helfer, Namen mit Vorsilbe nsxDc, nach außen nur window.NsxDecl.
 */
"use strict";

/* global module */

var NSX_DC_LABELS = {
  de: { declin: "Deklaration in {rel}", pages: "S. {p}", openrec: "Datensatzansicht {id} ({rel}) öffnen",
    declonly: "In {rel} ist nur die Deklaration belegt; die Mitglieder sind in diesem Release nicht einzeln spezifiziert.",
    membersfrom: "Mitglieder einzeln spezifiziert ab {rel}.", notin: "In {rel} nicht enthalten", first: "Erstmals in",
    notext: "Wortlaut in diesem Release nicht erfasst", gap: "Wortlaut konnte nicht geladen werden",
    shownnew: "Fassung {rel} (neueste Fassung)", shownlast: "Fassung {rel} (zuletzt enthalten)", text: "Text" },
  en: { declin: "Declaration in {rel}", pages: "p. {p}", openrec: "Open the record view of {id} ({rel})",
    declonly: "In {rel} only the declaration is specified; the members are not specified individually in this release.",
    membersfrom: "Members specified individually from {rel}.", notin: "Not included in {rel}", first: "First in",
    notext: "Wording not captured for this release", gap: "Wording could not be loaded",
    shownnew: "Version {rel} (latest version)", shownlast: "Version {rel} (last included)", text: "Text" },
  es: { declin: "Declaración en {rel}", pages: "p. {p}", openrec: "Abrir vista de registro {id} ({rel})",
    declonly: "En {rel} solo está especificada la declaración; los miembros no se especifican individualmente en este release.",
    membersfrom: "Miembros especificados individualmente desde {rel}.", notin: "No incluido en {rel}", first: "Primero en",
    notext: "Texto no registrado para este release", gap: "No se pudo cargar el texto",
    shownnew: "Versión {rel} (última versión)", shownlast: "Versión {rel} (última incluida)", text: "Texto" },
  pt: { declin: "Declaração em {rel}", pages: "p. {p}", openrec: "Abrir vista do registo {id} ({rel})",
    declonly: "Em {rel} apenas a declaração está especificada; os membros não são especificados individualmente neste release.",
    membersfrom: "Membros especificados individualmente a partir de {rel}.", notin: "Não incluído em {rel}", first: "Primeiro em",
    notext: "Texto não registado para este release", gap: "Não foi possível carregar o texto",
    shownnew: "Versão {rel} (versão mais recente)", shownlast: "Versão {rel} (última incluída)", text: "Texto" },
  fr: { declin: "Déclaration dans {rel}", pages: "p. {p}", openrec: "Ouvrir la fiche {id} ({rel})",
    declonly: "Dans {rel}, seule la déclaration est spécifiée ; les membres ne sont pas spécifiés individuellement dans ce release.",
    membersfrom: "Membres spécifiés individuellement à partir de {rel}.", notin: "Absent de {rel}", first: "Apparu dans",
    notext: "Texte non enregistré pour ce release", gap: "Impossible de charger le texte",
    shownnew: "Version {rel} (dernière version)", shownlast: "Version {rel} (dernière incluse)", text: "Texte" },
  ru: { declin: "Объявление в {rel}", pages: "с. {p}", openrec: "Открыть запись {id} ({rel})",
    declonly: "В {rel} специфицировано только объявление; отдельные члены в этом релизе не указаны.",
    membersfrom: "Члены специфицированы отдельно начиная с {rel}.", notin: "Нет в {rel}", first: "Впервые в",
    notext: "Текст для этого релиза не зафиксирован", gap: "Не удалось загрузить текст",
    shownnew: "Версия {rel} (новейшая версия)", shownlast: "Версия {rel} (последнее включение)", text: "Текст" },
  ar: { declin: "التصريح في {rel}", pages: "ص {p}", openrec: "فتح عرض السجل {id} ({rel})",
    declonly: "في {rel} تم تحديد التصريح فقط؛ الأعضاء غير محددين بشكل فردي في هذا الإصدار.",
    membersfrom: "تم تحديد الأعضاء بشكل فردي اعتبارًا من {rel}.", notin: "غير مضمّن في {rel}", first: "أول ظهور في",
    notext: "النص غير مسجل لهذا الإصدار", gap: "تعذر تحميل النص",
    shownnew: "الإصدار {rel} (أحدث إصدار)", shownlast: "الإصدار {rel} (آخر تضمين)", text: "النص" },
  hi: { declin: "{rel} में घोषणा", pages: "पृ. {p}", openrec: "{id} ({rel}) का रिकॉर्ड दृश्य खोलें",
    declonly: "{rel} में केवल घोषणा निर्दिष्ट है; इस रिलीज़ में सदस्य अलग-अलग निर्दिष्ट नहीं हैं।",
    membersfrom: "{rel} से सदस्य अलग-अलग निर्दिष्ट हैं।", notin: "{rel} में शामिल नहीं", first: "पहली बार",
    notext: "इस रिलीज़ के लिए पाठ दर्ज नहीं है", gap: "पाठ लोड नहीं हो सका",
    shownnew: "संस्करण {rel} (नवीनतम संस्करण)", shownlast: "संस्करण {rel} (अंतिम बार शामिल)", text: "पाठ" },
  ko: { declin: "{rel}의 선언", pages: "p. {p}", openrec: "{id} ({rel}) 레코드 보기 열기",
    declonly: "{rel}에서는 선언만 명세되어 있으며, 멤버는 이 릴리스에서 개별적으로 명세되지 않았습니다.",
    membersfrom: "{rel}부터 멤버가 개별적으로 명세됩니다.", notin: "{rel}에 포함되지 않음", first: "최초 포함:",
    notext: "이 릴리스의 문구가 기록되지 않음", gap: "문구를 불러올 수 없음",
    shownnew: "버전 {rel} (최신 버전)", shownlast: "버전 {rel} (마지막 포함)", text: "텍스트" },
  zh: { declin: "{rel} 中的声明", pages: "第 {p} 页", openrec: "打开记录视图 {id} ({rel})",
    declonly: "在 {rel} 中仅规定了声明；成员未在此版本中单独规定。",
    membersfrom: "自 {rel} 起单独规定成员。", notin: "未包含在 {rel} 中", first: "首次出现于",
    notext: "此版本未记录正文", gap: "无法加载正文",
    shownnew: "版本 {rel}（最新版本）", shownlast: "版本 {rel}（最后包含）", text: "文本" },
  nl: { declin: "Declaratie in {rel}", pages: "p. {p}", openrec: "Recordweergave {id} ({rel}) openen",
    declonly: "In {rel} is alleen de declaratie gespecificeerd; de leden zijn in deze release niet afzonderlijk gespecificeerd.",
    membersfrom: "Leden afzonderlijk gespecificeerd vanaf {rel}.", notin: "Niet opgenomen in {rel}", first: "Eerst in",
    notext: "Tekst niet vastgelegd voor deze release", gap: "Tekst kon niet worden geladen",
    shownnew: "Versie {rel} (nieuwste versie)", shownlast: "Versie {rel} (laatst opgenomen)", text: "Tekst" },
  id: { declin: "Deklarasi di {rel}", pages: "hlm. {p}", openrec: "Buka tampilan rekaman {id} ({rel})",
    declonly: "Di {rel} hanya deklarasi yang ditentukan; anggota tidak ditentukan secara terpisah dalam rilis ini.",
    membersfrom: "Anggota ditentukan secara terpisah mulai {rel}.", notin: "Tidak termasuk dalam {rel}", first: "Pertama di",
    notext: "Teks tidak tercatat untuk rilis ini", gap: "Teks tidak dapat dimuat",
    shownnew: "Versi {rel} (versi terbaru)", shownlast: "Versi {rel} (terakhir disertakan)", text: "Teks" },
  bn: { declin: "{rel}-এ ঘোষণা", pages: "পৃ. {p}", openrec: "{id} ({rel}) রেকর্ড ভিউ খুলুন",
    declonly: "{rel}-এ শুধুমাত্র ঘোষণা নির্দিষ্ট করা হয়েছে; এই রিলিজে সদস্যরা আলাদাভাবে নির্দিষ্ট নয়।",
    membersfrom: "{rel} থেকে সদস্যরা আলাদাভাবে নির্দিষ্ট।", notin: "{rel}-এ অন্তর্ভুক্ত নয়", first: "প্রথম অন্তর্ভুক্তি",
    notext: "এই রিলিজের জন্য পাঠ্য সংরক্ষিত নেই", gap: "পাঠ্য লোড করা যায়নি",
    shownnew: "সংস্করণ {rel} (সর্বশেষ সংস্করণ)", shownlast: "সংস্করণ {rel} (সর্বশেষ অন্তর্ভুক্ত)", text: "পাঠ্য" },
  ja: { declin: "{rel} での宣言", pages: "p. {p}", openrec: "{id} ({rel}) のレコードビューを開く",
    declonly: "{rel} では宣言のみが規定されており、メンバーはこのリリースでは個別に規定されていません。",
    membersfrom: "{rel} からメンバーが個別に規定されています。", notin: "{rel} には含まれません", first: "初出:",
    notext: "このリリースの文言は記録されていません", gap: "文言を読み込めませんでした",
    shownnew: "版 {rel}（最新版）", shownlast: "版 {rel}（最終収録）", text: "テキスト" },
  he: { declin: "הצהרה ב-{rel}", pages: "עמ׳ {p}", openrec: "פתח תצוגת רשומה {id} ({rel})",
    declonly: "ב-{rel} מצוינת ההצהרה בלבד; החברים אינם מפורטים בנפרד במהדורה זו.",
    membersfrom: "החברים מפורטים בנפרד החל מ-{rel}.", notin: "לא כלול ב-{rel}", first: "לראשונה ב-",
    notext: "הנוסח לא תועד למהדורה זו", gap: "לא ניתן לטעון את הנוסח",
    shownnew: "גרסה {rel} (הגרסה העדכנית)", shownlast: "גרסה {rel} (נכלל לאחרונה)", text: "טקסט" }
};
var NSX_DC_HEAD = ":scope > pre.syntax, :scope > div.desc, :scope > table.props";

function nsxDcEsc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}
function nsxDcFill(tmpl, map) {
  return String(tmpl || "").replace(/\{(\w+)\}/g, function (m, k) { return map[k] == null ? m : map[k]; });
}
function nsxDcWords(el, a) { return (el && el.getAttribute(a) || "").split(" ").filter(Boolean); }
/* Beschriftungen: die übersetzten der Seite (Schlüssel h…, lib_nsindex.HIST_LABELS), sonst Deutsch bzw. Englisch */
function nsxDcLabels(labels, lang) {
  var code = String(lang || "de").slice(0, 2).toLowerCase();
  var base = NSX_DC_LABELS[code] || NSX_DC_LABELS.en, out = {};
  Object.keys(base).forEach(function (k) { out[k] = (labels && labels["h" + k]) || base[k]; });
  return out;
}

/* ---- Zeilen der Seite */
function nsxDcHeadIds(row) { return nsxDcWords(row, "data-hrecs").slice(0, parseInt(row.getAttribute("data-hdecl"), 10) || 0); }
function nsxDcIsDeclRow(row) {
  var href = row ? row.getAttribute("data-href") || "" : "";
  return !!row && nsxDcHeadIds(row).length > 0 && !row.getAttribute("data-recs") && href.charAt(0) === "#";
}
function nsxDcHas(row, rel) { return nsxDcWords(row, "data-releases").indexOf(rel) >= 0; }
function nsxDcRowList(rows) { return Object.keys(rows || {}).map(function (n) { return rows[n]; }); }
/* Nur die Deklaration belegt: eine Deklarationszeile enthält rel, keine andere Zeile. first: erstes Release, in dem
   eine andere Zeile (ein Mitglied) belegt ist, danach; null sonst */
function nsxDcDeclOnly(rows, rel, cmp) {
  var list = nsxDcRowList(rows), decl = list.filter(nsxDcIsDeclRow), has = function (r) { return nsxDcHas(r, rel); };
  var members = list.filter(function (r) { return !nsxDcIsDeclRow(r); });
  if (!rel || !members.length) return null;
  if (!decl.some(has) || members.some(has)) return null;
  var later = [];
  members.forEach(function (r) { later = later.concat(nsxDcWords(r, "data-releases")); });
  later = later.filter(function (x) { return cmp(x, rel) > 0; }).sort(cmp);
  return { rel: rel, first: later[0] || "" };
}
function nsxDcOnlyFor(ctx, rel) { return ctx.rows ? nsxDcDeclOnly(ctx.rows, rel, ctx.cmp) : null; }
function nsxDcOnlyHtml(info, L) {
  if (!info) return "";
  return '<p class="nsx-declnote" role="note">' + nsxDcEsc(nsxDcFill(L.declonly, { rel: info.rel })) +
    (info.first ? " " + nsxDcEsc(nsxDcFill(L.membersfrom, { rel: info.first })) : "") + "</p>";
}
/* Neuestes Release aller Zeilen (die Seite zeigt diese Fassung) */
function nsxDcLatest(rows, cmp) {
  var all = [];
  nsxDcRowList(rows).forEach(function (r) { all = all.concat(nsxDcWords(r, "data-releases")); });
  return all.sort(cmp).pop() || "";
}

/* ---- Fassungen (versions/data) */
function nsxDcWithText(v) { return !!v && v.text_captured !== false && (!!v.w || !!v.content); }
function nsxDcAt(doc, rel) {
  var vs = (doc && doc.versions || []).filter(function (v) { return v.release === rel; });
  var t = vs.filter(nsxDcWithText);
  return t.length ? t[t.length - 1] : vs[vs.length - 1] || null;
}
function nsxDcNewest(doc, cmp) {
  var vs = (doc && doc.versions || []).slice().sort(function (a, b) { return cmp(a.release, b.release); });
  return vs.pop() || null;
}
/* Zustand des Kopfs im Release rel: same (gleicher Inhaltsschlüssel wie die gezeigte neueste Fassung), other, absent */
function nsxDcHeadState(doc, rel, cmp) {
  var sel = nsxDcAt(doc, rel), shown = nsxDcNewest(doc, cmp);
  if (!shown || !rel) return { kind: "none" };
  if (rel === shown.release) return { kind: "none" };
  if (!sel) return { kind: "absent", shown: shown, first: (doc.versions[0] || {}).release || "" };
  var same = !!sel.text_key && sel.text_key === shown.text_key;
  return { kind: same ? "same" : "other", sel: sel, shown: shown };
}

/* ---- Darstellung */
function nsxDcPages(meta, L) {
  var ps = meta && meta.pages && meta.pages.length ? meta.pages : meta && meta.page ? [meta.page] : [];
  if (!ps.length) return "";
  return nsxDcFill(L.pages, { p: ps.length > 1 ? ps[0] + "–" + ps[ps.length - 1] : ps[0] });
}
function nsxDcOrigin(id, v, L, href) {
  var meta = v.meta || {}, parts = [v.release, meta.source_pdf, nsxDcPages(meta, L), meta.section].filter(Boolean);
  var title = nsxDcFill(L.openrec, { id: id, rel: v.release });
  // Jede Angabe isoliert (bdi): in ar/he bleibt »8.9 Map data type« zusammen und die Reihenfolge lesbar
  return '<p class="nsx-declorigin">' + parts.map(function (x) { return "<bdi>" + nsxDcEsc(x) + "</bdi>"; }).join(" · ") +
    ' · <a class="nsx-decllink" href="' + nsxDcEsc(href(id, v.release)) + '" title="' + nsxDcEsc(title) +
    '" aria-label="' + nsxDcEsc(title) + '"><bdi>' + nsxDcEsc(id) + "</bdi></a></p>";
}
function nsxDcFieldRow(f) {
  var val = f.label === "Syntax" ? "<code>" + nsxDcEsc(f.value) + "</code>" : nsxDcEsc(f.value);
  return "<tr><th>" + nsxDcEsc(f.label) + "</th><td>" + val + "</td></tr>";
}
function nsxDcGapHtml(L) { return '<p class="nsx-hint nsx-hgap">' + nsxDcEsc(L.gap) + "</p>"; }
function nsxDcTextHtml(text, ctx, L) {
  if (text === null) return nsxDcGapHtml(L);
  var fields = ctx.parseFields ? ctx.parseFields(text, L.text) : [{ label: L.text, value: text }];
  if (fields.length < 2) return '<p class="nsx-decltext" dir="ltr">' + nsxDcEsc(fields[0] ? fields[0].value : text) + "</p>";
  return '<table class="nsx-declfields" dir="ltr">' + fields.map(nsxDcFieldRow).join("") + "</table>";
}
function nsxDcBlock(id, v, text, ctx, L) {
  var body = nsxDcWithText(v) ? nsxDcTextHtml(text, ctx, L) : '<p class="nsx-hint">' + nsxDcEsc(L.notext) + "</p>";
  return '<h4 class="nsx-declhead-t">' + nsxDcEsc(nsxDcFill(L.declin, { rel: v.release })) + "</h4>" +
    nsxDcOrigin(id, v, L, ctx.href) + body;
}
function nsxDcAbsentHtml(rel, first, L) {
  return '<p class="nsx-hstate nsx-hk-none">' + nsxDcEsc(nsxDcFill(L.notin, { rel: rel })) +
    (first ? " · " + nsxDcEsc(L.first + " " + first) : "") + "</p>";
}
/* Anzeigetext einer Fassung v (aufgelöst über static/wortlaut.js, Zeilenumbrüche des PDFs wie im Versions-Explorer
   zusammengefügt: Wortlaut.shownContent mit text_rejoin); "" ohne Wortlaut, null bei einer Lücke */
function nsxDcShown(rv) {
  var W = typeof globalThis !== "undefined" ? globalThis.Wortlaut : null;
  return W && W.shownContent ? W.shownContent(rv) : (rv && rv.content) || "";
}
function nsxDcText(v, id, ctx) {
  if (!nsxDcWithText(v)) return Promise.resolve("");
  if (!ctx.wording) return Promise.resolve(null);
  return ctx.wording.version(v).then(nsxDcShown, function () { return null; });
}

/* ---- Detailansicht der Deklarationszeile; doc null: Datensatz nicht geladen (Lücke), nicht »in rel nicht enthalten« */
function nsxDcDetailHtml(id, doc, rel, ctx, L) {
  if (!doc) return Promise.resolve(nsxDcGapHtml(L));
  var v = nsxDcAt(doc, rel);
  if (!v) return Promise.resolve(nsxDcAbsentHtml(rel, doc.versions && doc.versions[0] ? doc.versions[0].release : "", L));
  return nsxDcText(v, id, ctx).then(function (text) { return nsxDcBlock(id, v, text, ctx, L); });
}
function nsxDcRenderDetail(box, rel, ctx) {
  var L = nsxDcLabels(ctx.labels, ctx.lang), ids = nsxDcWords(box, "data-ids"), my = String(Math.random());
  box.setAttribute("data-rel", rel);
  box.setAttribute("data-token", my);
  return Promise.all(ids.map(function (id) {
    return ctx.versionsOf(id).then(function (doc) { return nsxDcDetailHtml(id, doc, rel, ctx, L); });
  })).then(function (parts) {
    if (box.getAttribute("data-token") !== my) return;
    var note = nsxDcOnlyHtml(nsxDcOnlyFor(ctx, rel), L);
    box.innerHTML = parts.map(function (h, k) { return '<section class="nsx-declword">' + h + (k ? "" : note) + "</section>"; }).join("");
  });
}
/* Detailansicht: die leere Deklarationszeile der eigenen Seite bekommt den Wortlaut ihrer Kopfkennung; eine Klassenzeile
   (Namespace-Seite, geladene Klassenseite in wrap) bekommt deren Kopf im gewählten Release wie die Klassenseite selbst */
function nsxDcFillDetail(wrap, row, rel, ctx) {
  if (!wrap || !row) return null;
  if (!nsxDcIsDeclRow(row)) return nsxDcPageHead(wrap, nsxDcHeadIds(row), rel, ctx);
  if (wrap.querySelector(".nsx-declwordings")) return null;
  var box = wrap.ownerDocument.createElement("div");
  box.className = "nsx-declwordings";
  box.setAttribute("data-ids", nsxDcHeadIds(row).join(" "));
  wrap.appendChild(box);
  return nsxDcRenderDetail(box, rel || nsxDcLatest(ctx.rows, ctx.cmp), ctx);
}

function nsxDcPageHead(wrap, ids, rel, ctx) {
  if (!ids.length || !wrap.querySelector(NSX_DC_HEAD)) return null;
  wrap.setAttribute("data-declids", ids.join(" "));
  return nsxDcBindHead(wrap, ids, rel, nsxDcPageCtx(ctx));
}
/* Kopf einer Klassenseite in der Detailansicht (Namespace-Seite): ohne Zeilen, Kopf offen (keep, nsxDcMarkShown) */
function nsxDcPageCtx(ctx) { return Object.assign({}, ctx, { rows: null, keep: true }); }

/* ---- Seitenkopf */
function nsxDcUnbindHead(main) {
  main.querySelectorAll(":scope > .nsx-declhead, :scope > .nsx-declshown").forEach(function (x) { x.remove(); });
  var fold = main.querySelector(":scope > details.nsx-declfold");
  if (!fold) return;
  Array.prototype.slice.call(fold.children).forEach(function (x) { if (x.tagName !== "SUMMARY") fold.before(x); });
  fold.remove();
}
function nsxDcFoldHead(main, label) {
  var parts = main.querySelectorAll(NSX_DC_HEAD);
  if (!parts.length) return;
  var d = main.ownerDocument.createElement("details");
  d.className = "nsx-declfold";
  d.innerHTML = '<summary class="nsx-declfold-s">' + nsxDcEsc(label) + "</summary>";
  parts[0].before(d);
  Array.prototype.forEach.call(parts, function (x) { d.appendChild(x); });
}
/* Gezeigte Fassung kennzeichnen: auf der Klassenseite eingeklappt; in der Detailansicht (keep) nur beschriftet, denn
   histDetail (ns-index.js) sucht Syntax, Beschreibung und Angaben dort als direkte Kinder der Hülle (.nsx-canon) und
   setzt den Wortunterschied an ihre Stelle; eingeklappt fände es sie nicht oder verbärge den Unterschied */
function nsxDcLabelHead(main, label) {
  var first = main.querySelector(NSX_DC_HEAD), p = main.ownerDocument.createElement("p");
  if (!first) return;
  p.className = "nsx-declorigin nsx-declshown";
  p.textContent = label;
  first.before(p);
}
function nsxDcMarkShown(main, st, ctx, L) {
  var label = nsxDcShownLabel(st.shown.release, ctx.rows ? nsxDcLatest(ctx.rows, ctx.cmp) : "", L);
  if (ctx.keep) nsxDcLabelHead(main, label);
  else nsxDcFoldHead(main, label);
}
function nsxDcHeadHtml(id, st, rel, ctx, L) {
  if (st.kind === "absent") return Promise.resolve(nsxDcAbsentHtml(rel, st.first, L));
  return nsxDcText(st.sel, id, ctx).then(function (text) { return nsxDcBlock(id, st.sel, text, ctx, L); });
}
function nsxDcPlaceHead(main, html) {
  var sec = main.ownerDocument.createElement("section");
  sec.className = "nsx-declhead";
  sec.setAttribute("role", "note");
  sec.innerHTML = html;
  var meta = main.querySelector(":scope > p.meta"), first = main.querySelector(NSX_DC_HEAD);
  if (meta) meta.after(sec);
  else if (first) first.before(sec);
  else return null;
  return sec;
}
function nsxDcShownLabel(shown, latest, L) {
  return nsxDcFill(!latest || shown === latest ? L.shownnew : L.shownlast, { rel: shown });
}
/* Kopf der Klassenseite an rel binden (ids: Kopfkennungen; die erste bestimmt den Kopf). Ein späterer Aufruf ersetzt
   die Bindung; ohne Abweichung bleibt der Kopf wie gebaut, ein Hinweis »nur die Deklaration« steht trotzdem darüber */
function nsxDcDiffers(st) { return st.kind === "other" || st.kind === "absent"; }
function nsxDcStateOf(doc, rel, ctx) { return doc ? nsxDcHeadState(doc, rel, ctx.cmp) : { kind: "none" }; }
function nsxDcBindHead(main, ids, rel, ctx) {
  var my = String(Math.random()), id = ids[0];
  main.setAttribute("data-declhead", my);
  if (!id || !rel) { nsxDcUnbindHead(main); return Promise.resolve(null); }
  return ctx.versionsOf(id).then(function (doc) {
    var st = nsxDcStateOf(doc, rel, ctx), L = nsxDcLabels(ctx.labels, ctx.lang);
    var html = nsxDcDiffers(st) ? nsxDcHeadHtml(id, st, rel, ctx, L) : Promise.resolve("");
    return html.then(function (h) { return main.getAttribute("data-declhead") === my ? nsxDcShowHead(main, st, h, rel, ctx) : null; });
  });
}
function nsxDcShowHead(main, st, h, rel, ctx) {
  var L = nsxDcLabels(ctx.labels, ctx.lang), note = nsxDcOnlyHtml(nsxDcOnlyFor(ctx, rel), L);
  nsxDcUnbindHead(main);
  if (h) nsxDcMarkShown(main, st, ctx, L);
  return h || note ? nsxDcPlaceHead(main, h + note) : null;
}

/* ---- Inspektor: Hinweis an der Deklarationszeile; an einer Klassenzeile (Namespace-Seite) Beschreibung und Angaben der
   Klassenseite eingeklappt mit Angabe der Fassung, wenn sie im gewählten Release anders lauten (NsxHistory.foldForeign) */
function nsxDcInspector(box, row, rel, ctx) {
  if (!box || !row) return null;
  if (!nsxDcIsDeclRow(row)) return nsxDcForeignInspector(box, row, rel, ctx);
  var html = nsxDcOnlyHtml(nsxDcOnlyFor(ctx, rel || nsxDcLatest(ctx.rows, ctx.cmp)), nsxDcLabels(ctx.labels, ctx.lang));
  if (html) box.insertAdjacentHTML("beforeend", html);
  return null;
}
function nsxDcForeignInspector(box, row, rel, ctx) {
  var ids = nsxDcHeadIds(row), owner = box.getAttribute("data-owner"), H = globalThis.NsxHistory || {};
  if (!ids.length || !rel) return null;
  if (!H.foldForeign) return null;
  return ctx.versionsOf(ids[0]).then(function (doc) {
    var st = nsxDcStateOf(doc, rel, ctx);
    if (!nsxDcDiffers(st)) return;
    if (box.getAttribute("data-owner") === owner) H.foldForeign(box, nsxDcShownLabel(st.shown.release, "", nsxDcLabels(ctx.labels, ctx.lang)));
  });
}

/* ---- Release-Wechsel einer Klassenseite (Kopf, offene Detailansicht); ctx.rows: Zeilen nach Name, rel: Kennung der
   Seite ("" ohne gewähltes Release: Kopf wie gebaut, Detailansicht im neuesten Release) */
function nsxDcApplyRelease(doc, rel, ctx) {
  var decl = nsxDcRowList(ctx.rows).filter(nsxDcIsDeclRow)[0], main = doc.querySelector("main");
  nsxDcRebindPages(doc, rel, ctx);
  if (!decl || !main) return;
  var shown = rel || nsxDcLatest(ctx.rows, ctx.cmp);
  nsxDcBindHead(main, nsxDcHeadIds(decl), rel, ctx);
  doc.querySelectorAll(".nsx-declwordings").forEach(function (box) {
    if (box.getAttribute("data-rel") !== shown) nsxDcRenderDetail(box, shown, ctx);
  });
}
/* Klassenköpfe in der Detailansicht (Klassenzeilen einer Namespace-Seite) beim Release-Wechsel neu binden */
function nsxDcRebindPages(doc, rel, ctx) {
  doc.querySelectorAll("[data-declids]").forEach(function (w) {
    nsxDcBindHead(w, nsxDcWords(w, "data-declids"), rel, nsxDcPageCtx(ctx));
  });
}

/* ---- Haken aus ns-index.js (nsxDeclHook): host = {labels, rows, root, lang, recordJson, recordGap, loadKShard, cmp}.
   Datensätze je Kennung einmal geladen; ein Ladefehler gibt null (Lücke) und bleibt nicht gemerkt: das nächste Öffnen
   lädt neu */
var NSX_DC_DOCS = {};
function nsxDcDoc(host, id) {
  var key = host.root + "\u0000" + id, stem = String(id).replace(/[^A-Za-z0-9_.\-]/g, "_");
  if (NSX_DC_DOCS[key]) return NSX_DC_DOCS[key];
  NSX_DC_DOCS[key] = host.recordJson(stem).catch(function (err) {
    delete NSX_DC_DOCS[key];
    host.recordGap(stem, err);
    return null;
  });
  return NSX_DC_DOCS[key];
}
function nsxDcContext(host) {
  var H = globalThis.NsxHistory || {}, lang = String(host.lang || "de");
  return { labels: host.labels, rows: host.rows, cmp: host.cmp, lang: lang.slice(0, 2), parseFields: H.parseFields,
    wording: H.wording ? H.wording(host.root, host.loadKShard) : null,
    versionsOf: function (id) { return nsxDcDoc(host, id); },
    href: function (id, rel) {
      return host.root + lang + "/spec/record.html?id=" + encodeURIComponent(id) + "&release=" + encodeURIComponent(rel);
    } };
}
var NSX_DC_HOOKS = {
  release: function (ctx, el, x, y, rel) { return nsxDcApplyRelease(globalThis.document, rel, ctx); },
  detail: function (ctx, el, x, y, rel) { return nsxDcFillDetail(x, y, rel, ctx); },
  inspector: function (ctx, el, x, y, rel) { return nsxDcInspector(el, x, rel, ctx); }
};
function nsxDcHook(kind, host, el, x, y, rel) {
  var fn = NSX_DC_HOOKS[kind];
  return fn ? fn(nsxDcContext(host), el, x, y, rel) : null;
}

var NsxDecl = {
  hook: nsxDcHook,
  context: nsxDcContext,
  labels: nsxDcLabels,
  headIds: nsxDcHeadIds,
  isDeclRow: nsxDcIsDeclRow,
  declOnly: nsxDcDeclOnly,
  onlyHtml: nsxDcOnlyHtml,
  headState: nsxDcHeadState,
  origin: nsxDcOrigin,
  textHtml: nsxDcTextHtml,
  fillDetail: nsxDcFillDetail,
  bindHead: nsxDcBindHead,
  inspector: nsxDcInspector,
  applyRelease: nsxDcApplyRelease
};
if (typeof globalThis !== "undefined") globalThis.NsxDecl = NsxDecl;
if (typeof module === "object" && module.exports) module.exports = NsxDecl;
