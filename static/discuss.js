/**
 * Discuss with AI — dockable panel, context inspector, proposal-only submission.
 *
 * Live mode posts to /api/discuss. Offline mode answers from the page context
 * and does not claim that the curation queue was written.
 */
// Kontext-Einträge (F-9, Konzept F 04.12.): packageContextFromFields(fields, opts) übernimmt fields.items
// ({kind, label, text}, Text geschwärzt wie der Wortlaut), fields.answerLang bzw. opts.answerLang (answer_lang) und
// opts.budget (budget, ai-access.js kappt hart bei 24.000); opts.limit begrenzt requirementText (Vorgabe 6.000).
// Die genannten Felder gehen in token_count und in den genau gesendeten Text ein.
function discussStr(value) { return value == null ? "" : String(value); }

function discussCitedEntry(item) {
  if (!item) return null;
  var entry = { id: discussStr(item.id), document: discussStr(item.document),
    page: typeof item.page === "number" ? item.page : null,
    href: /^https?:\/\//.test(discussStr(item.href)) ? item.href : "" };
  return entry.id || entry.document || entry.href ? entry : null;
}

function discussCited(list) {
  var cited = [], seen = {};
  (list || []).forEach(function (item) {
    var entry = discussCitedEntry(item);
    var key = entry && [entry.id, entry.document, entry.href, entry.page].join("|");
    if (!entry || seen[key]) return;
    seen[key] = true;
    cited.push(entry);
  });
  return cited;
}

function discussExtras(context, fields, opts, redact) {
  var o = opts || {};
  var items = (Array.isArray(fields.items) ? fields.items : []).map(function (raw) {
    var item = raw || {}, clean = redact(item.text);
    context.redaction_count += clean.count;
    return { kind: discussStr(item.kind), label: discussStr(item.label), text: clean.text };
  });
  if (items.length) context.items = items;
  var lang = fields.answerLang || o.answerLang;
  if (lang) context.answer_lang = String(lang);
  if (Number(o.budget) > 0) context.budget = Number(o.budget);
}

// Ohne Einträge leer, damit der gesendete Text und token_count unverändert bleiben.
function discussItemsText(context) {
  var parts = (context.items || []).map(function (item) { return "[" + item.label + "]\n" + item.text; });
  return parts.length ? "\n" + parts.join("\n\n") : "";
}

var DISCUSS_REVIEW_I18N = {
  de: {
    start: "Review starten", propose: "Review vorschlagen", store: "In den Beitrags-Speicher übernehmen",
    rejected: "Review abgelehnt", noRole: "Ohne Reviewer-Rolle zählt dein Review wie Feedback. Rolle anfragen.",
    signIn: "Bitte anmelden, um ein Review zu starten.", requestRole: "Reviewer-Rolle anfragen",
    guideQuestion: "Bitte prüfe diesen Leitfaden für das angesehene Release und bewerte Bezug, Belege und Stringenz.",
    defaultQuestion: "Bitte prüfe meinen Review-Hinweis auf Bezug, Konsistenz, Belege und Stringenz.",
    invalidBlock: "Noch kein plausibler Review-Vorschlag. Diskutiere weiter oder melde den Hinweis als Feedback.",
    invalidStringency: "nein Kein prüfbarer Verdiktblock vorhanden.", evidence: "Belege", saved: "Als Entwurf gespeichert.",
    signInAction: "Anmelden", feedbackSaved: "Als Feedback-Wunsch im Beitrags-Speicher abgelegt.",
    feedbackAction: "Als Feedback melden",
    ratingQuestion: "Warum hast du den Leitfaden {guide} ({lang}, Release {release}) mit {assessment} bewertet? Bitte nenne die Begründung.",
    ratingReleaseMissing: "nicht belegt",
    ratingOffer: "Begründung nennen"
  },
  en: {
    start: "Start review", propose: "Propose review", store: "Add to contribution store",
    rejected: "Review rejected", noRole: "Without a reviewer role, your review counts as feedback. Request a role.",
    signIn: "Please sign in to start a review.", requestRole: "Request reviewer role",
    guideQuestion: "Please review this guide for the viewed release and assess its reference, evidence, and rigor.",
    defaultQuestion: "Please check my review note for reference, consistency, evidence, and rigor.",
    invalidBlock: "There is no plausible review proposal yet. Continue the discussion or report the note as feedback.",
    invalidStringency: "nein No verifiable verdict block was provided.", evidence: "Evidence", saved: "Saved as a draft.",
    signInAction: "Sign in", feedbackSaved: "Saved as a feedback request in the contribution store.",
    feedbackAction: "Report as feedback",
    ratingQuestion: "Why did you rate guide {guide} ({lang}, release {release}) as {assessment}? Please give the reason.",
    ratingReleaseMissing: "not recorded",
    ratingOffer: "Give the reason"
  },
  es: {
    start: "Iniciar revisión", propose: "Proponer revisión", store: "Guardar en el almacén de contribuciones",
    rejected: "Revisión rechazada", noRole: "Sin rol de revisor, tu revisión cuenta como comentario. Solicita un rol.",
    signIn: "Inicia sesión para comenzar una revisión.", requestRole: "Solicitar rol de revisor",
    guideQuestion: "Revisa esta guía para el release visto y evalúa su referencia, evidencias y rigor.",
    defaultQuestion: "Comprueba la referencia, coherencia, evidencias y rigor de mi nota de revisión.",
    invalidBlock: "Aún no hay una propuesta de revisión válida. Sigue debatiendo o envía la nota como comentario.",
    invalidStringency: "nein No se proporcionó ningún bloque de veredicto verificable.", evidence: "Evidencias", saved: "Guardado como borrador.",
    signInAction: "Iniciar sesión", feedbackSaved: "Guardado como solicitud de comentario en el almacén de contribuciones.",
    feedbackAction: "Enviar como comentario",
    ratingQuestion: "¿Por qué valoraste la guía {guide} ({lang}, release {release}) con {assessment}? Indica el motivo.",
    ratingReleaseMissing: "no registrado",
    ratingOffer: "Indicar el motivo"
  },
  pt: {
    start: "Iniciar revisão", propose: "Propor revisão", store: "Guardar no repositório de contribuições",
    rejected: "Revisão rejeitada", noRole: "Sem papel de revisor, a sua revisão conta como feedback. Peça um papel.",
    signIn: "Inicie sessão para iniciar uma revisão.", requestRole: "Pedir papel de revisor",
    guideQuestion: "Reveja este guia para o release visualizado e avalie a referência, as evidências e o rigor.",
    defaultQuestion: "Verifique a referência, consistência, evidências e rigor da minha nota de revisão.",
    invalidBlock: "Ainda não há uma proposta de revisão plausível. Continue a discussão ou envie a nota como feedback.",
    invalidStringency: "nein Não foi fornecido nenhum bloco de veredicto verificável.", evidence: "Evidências", saved: "Guardado como rascunho.",
    signInAction: "Iniciar sessão", feedbackSaved: "Guardado como pedido de feedback no repositório de contribuições.",
    feedbackAction: "Reportar como feedback",
    ratingQuestion: "Porque classificou o guia {guide} ({lang}, release {release}) com {assessment}? Indique o motivo.",
    ratingReleaseMissing: "não registado",
    ratingOffer: "Indicar o motivo"
  },
  fr: {
    start: "Démarrer la relecture", propose: "Proposer une relecture", store: "Enregistrer dans le dépôt de contributions",
    rejected: "Relecture refusée", noRole: "Sans rôle de relecteur, votre relecture compte comme retour. Demandez un rôle.",
    signIn: "Connectez-vous pour démarrer une relecture.", requestRole: "Demander le rôle de relecteur",
    guideQuestion: "Veuillez relire ce guide pour le release consulté et évaluer sa pertinence, ses preuves et sa rigueur.",
    defaultQuestion: "Veuillez vérifier la pertinence, la cohérence, les preuves et la rigueur de ma note de relecture.",
    invalidBlock: "Pas encore de proposition de relecture plausible. Poursuivez la discussion ou signalez la note comme retour.",
    invalidStringency: "nein Aucun bloc de verdict vérifiable n’a été fourni.", evidence: "Preuves", saved: "Enregistré comme brouillon.",
    signInAction: "Se connecter", feedbackSaved: "Enregistré comme demande de retour dans le dépôt de contributions.",
    feedbackAction: "Signaler comme retour",
    ratingQuestion: "Pourquoi avez-vous noté le guide {guide} ({lang}, release {release}) à {assessment} ? Veuillez indiquer la raison.",
    ratingReleaseMissing: "non renseigné",
    ratingOffer: "Donner la raison"
  },
  ru: {
    start: "Начать рецензию", propose: "Предложить рецензию", store: "Сохранить в хранилище вкладов",
    rejected: "Рецензия отклонена", noRole: "Без роли рецензента ваша рецензия учитывается как отзыв. Запросите роль.",
    signIn: "Войдите, чтобы начать рецензию.", requestRole: "Запросить роль рецензента",
    guideQuestion: "Проверьте это руководство для просматриваемого релиза и оцените привязку, доказательства и строгость.",
    defaultQuestion: "Проверьте моё замечание на привязку, согласованность, доказательства и строгость.",
    invalidBlock: "Пока нет правдоподобного предложения рецензии. Продолжите обсуждение или отправьте как отзыв.",
    invalidStringency: "nein Не предоставлен проверяемый блок вердикта.", evidence: "Доказательства", saved: "Сохранено как черновик.",
    signInAction: "Войти", feedbackSaved: "Сохранено как запрос отзыва в хранилище вкладов.",
    feedbackAction: "Отправить как отзыв",
    ratingQuestion: "Почему вы оценили руководство {guide} ({lang}, релиз {release}) на {assessment}? Укажите причину.",
    ratingReleaseMissing: "не зафиксировано",
    ratingOffer: "Указать причину"
  },
  ar: {
    start: "بدء المراجعة", propose: "اقتراح مراجعة", store: "حفظ في مخزن المساهمات",
    rejected: "تم رفض المراجعة", noRole: "بدون دور المراجع، تُحتسب مراجعتك كملاحظة. اطلب دورًا.",
    signIn: "يرجى تسجيل الدخول لبدء المراجعة.", requestRole: "طلب دور مراجع",
    guideQuestion: "يرجى مراجعة هذا الدليل للإصدار المعروض وتقييم المرجعية والأدلة والدقة.",
    defaultQuestion: "يرجى التحقق من ملاحظة المراجعة من حيث المرجعية والاتساق والأدلة والدقة.",
    invalidBlock: "لا يوجد مقترح مراجعة مقنع بعد. واصل النقاش أو أبلغ عن الملاحظة كملاحظة عامة.",
    invalidStringency: "nein لم يتم تقديم كتلة حكم قابلة للتحقق.", evidence: "الأدلة", saved: "تم الحفظ كمسودة.",
    signInAction: "تسجيل الدخول", feedbackSaved: "تم الحفظ كطلب ملاحظة في مخزن المساهمات.",
    feedbackAction: "الإبلاغ كملاحظة",
    ratingQuestion: "لماذا قيّمت الدليل {guide} ({lang}، الإصدار {release}) بـ {assessment}؟ يرجى ذكر السبب.",
    ratingReleaseMissing: "غير مسجل",
    ratingOffer: "اذكر السبب"
  },
  hi: {
    start: "समीक्षा शुरू करें", propose: "समीक्षा प्रस्तावित करें", store: "योगदान संग्रह में जोड़ें",
    rejected: "समीक्षा अस्वीकृत", noRole: "समीक्षक भूमिका के बिना आपकी समीक्षा प्रतिक्रिया मानी जाएगी। भूमिका का अनुरोध करें।",
    signIn: "समीक्षा शुरू करने के लिए कृपया साइन इन करें।", requestRole: "समीक्षक भूमिका का अनुरोध करें",
    guideQuestion: "कृपया देखे गए रिलीज़ के लिए इस मार्गदर्शिका की समीक्षा करें और संदर्भ, साक्ष्य तथा सटीकता का मूल्यांकन करें।",
    defaultQuestion: "कृपया संदर्भ, संगति, साक्ष्य और सटीकता के लिए मेरे समीक्षा नोट की जाँच करें।",
    invalidBlock: "अभी तक कोई विश्वसनीय समीक्षा प्रस्ताव नहीं है। चर्चा जारी रखें या नोट को प्रतिक्रिया के रूप में भेजें।",
    invalidStringency: "nein कोई सत्यापन योग्य निर्णय ब्लॉक नहीं दिया गया।", evidence: "साक्ष्य", saved: "ड्राफ़्ट के रूप में सहेजा गया।",
    signInAction: "साइन इन करें", feedbackSaved: "योगदान संग्रह में प्रतिक्रिया अनुरोध के रूप में सहेजा गया।",
    feedbackAction: "प्रतिक्रिया के रूप में भेजें",
    ratingQuestion: "आपने मार्गदर्शिका {guide} ({lang}, रिलीज़ {release}) को {assessment} रेटिंग क्यों दी? कृपया कारण बताएँ।",
    ratingReleaseMissing: "दर्ज नहीं",
    ratingOffer: "कारण बताएँ"
  },
  ko: {
    start: "검토 시작", propose: "검토 제안", store: "기여 저장소에 추가",
    rejected: "검토 거부됨", noRole: "검토자 역할이 없으면 검토가 피드백으로 처리됩니다. 역할을 요청하세요.",
    signIn: "검토를 시작하려면 로그인하세요.", requestRole: "검토자 역할 요청",
    guideQuestion: "열람 중인 릴리스에 대해 이 가이드를 검토하고 관련성, 근거 및 엄밀성을 평가해 주세요.",
    defaultQuestion: "제 검토 메모의 관련성, 일관성, 근거 및 엄밀성을 확인해 주세요.",
    invalidBlock: "아직 타당한 검토 제안이 없습니다. 논의를 계속하거나 메모를 피드백으로 제출하세요.",
    invalidStringency: "nein 검증 가능한 판정 블록이 제공되지 않았습니다.", evidence: "근거", saved: "초안으로 저장되었습니다.",
    signInAction: "로그인", feedbackSaved: "기여 저장소에 피드백 요청으로 저장되었습니다.",
    feedbackAction: "피드백으로 신고",
    ratingQuestion: "가이드 {guide}({lang}, 릴리스 {release})를 {assessment}(으)로 평가한 이유는 무엇인가요? 사유를 입력해 주세요.",
    ratingReleaseMissing: "기록되지 않음",
    ratingOffer: "사유 입력"
  },
  zh: {
    start: "开始评审", propose: "提议评审", store: "添加到贡献存储",
    rejected: "评审已拒绝", noRole: "没有评审者角色时，您的评审将计为反馈。请申请角色。",
    signIn: "请登录以开始评审。", requestRole: "申请评审者角色",
    guideQuestion: "请针对当前查看的版本评审此指南，并评估其相关性、证据与严谨性。",
    defaultQuestion: "请检查我的评审说明的相关性、一致性、证据与严谨性。",
    invalidBlock: "尚无合理的评审建议。请继续讨论或将该说明作为反馈提交。",
    invalidStringency: "nein 未提供可验证的裁定块。", evidence: "证据", saved: "已保存为草稿。",
    signInAction: "登录", feedbackSaved: "已作为反馈请求保存到贡献存储。",
    feedbackAction: "作为反馈提交",
    ratingQuestion: "您为何将指南 {guide}（{lang}，版本 {release}）评为 {assessment}？请说明原因。",
    ratingReleaseMissing: "未记录",
    ratingOffer: "说明原因"
  },
  nl: {
    start: "Review starten", propose: "Review voorstellen", store: "Opslaan in bijdragenopslag",
    rejected: "Review afgewezen", noRole: "Zonder reviewerrol telt je review als feedback. Vraag een rol aan.",
    signIn: "Meld je aan om een review te starten.", requestRole: "Reviewerrol aanvragen",
    guideQuestion: "Controleer deze gids voor de bekeken release en beoordeel verwijzing, bewijs en nauwkeurigheid.",
    defaultQuestion: "Controleer mijn reviewopmerking op verwijzing, consistentie, bewijs en nauwkeurigheid.",
    invalidBlock: "Nog geen plausibel reviewvoorstel. Ga door met de discussie of meld de opmerking als feedback.",
    invalidStringency: "nein Geen verifieerbaar oordeelblok opgegeven.", evidence: "Bewijs", saved: "Opgeslagen als concept.",
    signInAction: "Aanmelden", feedbackSaved: "Opgeslagen als feedbackverzoek in de bijdragenopslag.",
    feedbackAction: "Als feedback melden",
    ratingQuestion: "Waarom heb je gids {guide} ({lang}, release {release}) beoordeeld met {assessment}? Geef de reden op.",
    ratingReleaseMissing: "niet vastgelegd",
    ratingOffer: "Reden opgeven"
  },
  id: {
    start: "Mulai tinjauan", propose: "Usulkan tinjauan", store: "Simpan ke penyimpanan kontribusi",
    rejected: "Tinjauan ditolak", noRole: "Tanpa peran peninjau, tinjauan Anda dihitung sebagai masukan. Minta peran.",
    signIn: "Silakan masuk untuk memulai tinjauan.", requestRole: "Minta peran peninjau",
    guideQuestion: "Tinjau panduan ini untuk rilis yang dilihat dan nilai rujukan, bukti, serta ketelitiannya.",
    defaultQuestion: "Periksa catatan tinjauan saya terkait rujukan, konsistensi, bukti, dan ketelitian.",
    invalidBlock: "Belum ada usulan tinjauan yang masuk akal. Lanjutkan diskusi atau laporkan catatan sebagai masukan.",
    invalidStringency: "nein Tidak ada blok putusan yang dapat diverifikasi.", evidence: "Bukti", saved: "Disimpan sebagai draf.",
    signInAction: "Masuk", feedbackSaved: "Disimpan sebagai permintaan masukan di penyimpanan kontribusi.",
    feedbackAction: "Laporkan sebagai masukan",
    ratingQuestion: "Mengapa Anda menilai panduan {guide} ({lang}, rilis {release}) sebagai {assessment}? Berikan alasannya.",
    ratingReleaseMissing: "tidak tercatat",
    ratingOffer: "Berikan alasan"
  },
  bn: {
    start: "পর্যালোচনা শুরু করুন", propose: "পর্যালোচনা প্রস্তাব করুন", store: "অবদান ভাণ্ডারে যোগ করুন",
    rejected: "পর্যালোচনা প্রত্যাখ্যাত", noRole: "পর্যালোচক ভূমিকা ছাড়া আপনার পর্যালোচনা মতামত হিসেবে গণ্য হবে। ভূমিকা অনুরোধ করুন।",
    signIn: "পর্যালোচনা শুরু করতে অনুগ্রহ করে সাইন ইন করুন।", requestRole: "পর্যালোচক ভূমিকা অনুরোধ করুন",
    guideQuestion: "দেখা রিলিজের জন্য এই নির্দেশিকাটি পর্যালোচনা করুন এবং প্রাসঙ্গিকতা, প্রমাণ ও দৃঢ়তা মূল্যায়ন করুন।",
    defaultQuestion: "অনুগ্রহ করে প্রাসঙ্গিকতা, সামঞ্জস্য, প্রমাণ এবং দৃঢ়তার জন্য আমার পর্যালোচনা নোট পরীক্ষা করুন।",
    invalidBlock: "এখনো কোনো গ্রহণযোগ্য পর্যালোচনা প্রস্তাব নেই। আলোচনা চালিয়ে যান বা নোটটি মতামত হিসেবে পাঠান।",
    invalidStringency: "nein কোনো যাচাইযোগ্য সিদ্ধান্ত ব্লক দেওয়া হয়নি।", evidence: "প্রমাণ", saved: "খসড়া হিসেবে সংরক্ষিত।",
    signInAction: "সাইন ইন করুন", feedbackSaved: "অবদান ভাণ্ডারে মতামত অনুরোধ হিসেবে সংরক্ষিত।",
    feedbackAction: "মতামত হিসেবে পাঠান",
    ratingQuestion: "আপনি নির্দেশিকা {guide} ({lang}, রিলিজ {release})-কে কেন {assessment} রেটিং দিয়েছেন? কারণ উল্লেখ করুন।",
    ratingReleaseMissing: "নথিভুক্ত নয়",
    ratingOffer: "কারণ উল্লেখ করুন"
  },
  ja: {
    start: "レビューを開始", propose: "レビューを提案", store: "貢献ストアに追加",
    rejected: "レビュー却下", noRole: "レビュアー権限がない場合、レビューはフィードバックとして扱われます。権限を申請してください。",
    signIn: "レビューを開始するにはサインインしてください。", requestRole: "レビュアー権限を申請",
    guideQuestion: "表示中のリリースについてこのガイドをレビューし、根拠・妥当性・厳密性を評価してください。",
    defaultQuestion: "私のレビューメモについて、関連性・一貫性・根拠・厳密性を確認してください。",
    invalidBlock: "妥当なレビュー提案がまだありません。議論を続けるか、フィードバックとして報告してください。",
    invalidStringency: "nein 検証可能な判定ブロックが提供されていません。", evidence: "根拠", saved: "下書きとして保存しました。",
    signInAction: "サインイン", feedbackSaved: "貢献ストアにフィードバック依頼として保存しました。",
    feedbackAction: "フィードバックとして報告",
    ratingQuestion: "ガイド {guide}（{lang}、リリース {release}）を {assessment} と評価した理由を教えてください。",
    ratingReleaseMissing: "記録なし",
    ratingOffer: "理由を記入"
  },
  he: {
    start: "התחל סקירה", propose: "הצע סקירה", store: "הוסף למאגר התרומות",
    rejected: "הסקירה נדחתה", noRole: "ללא תפקיד סוקר, הסקירה שלך נחשבת כמשוב. בקש תפקיד.",
    signIn: "התחבר כדי להתחיל סקירה.", requestRole: "בקש תפקיד סוקר",
    guideQuestion: "סקור מדריך זה עבור המהדורה המוצגת והערך את ההקשר, הראיות והקפדנות.",
    defaultQuestion: "בדוק את הערת הסקירה שלי מבחינת הקשר, עקביות, ראיות וקפדנות.",
    invalidBlock: "עדיין אין הצעת סקירה סבירה. המשך בדיון או דווח על ההערה כמשוב.",
    invalidStringency: "nein לא סופק בלוק הכרעה ניתן לאימות.", evidence: "ראיות", saved: "נשמר כטיוטה.",
    signInAction: "התחבר", feedbackSaved: "נשמר כבקשת משוב במאגר התרומות.",
    feedbackAction: "דווח כמשוב",
    ratingQuestion: "מדוע דירגת את המדריך {guide} ({lang}, מהדורה {release}) כ-{assessment}? ציין את הסיבה.",
    ratingReleaseMissing: "לא מתועד",
    ratingOffer: "ציין סיבה"
  }
};

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.AiDiscuss = api;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", api.init);
    else api.init();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  // Lokaler Dienst: relativ auf localhost, sonst über die geprüfte localhost-Adresse (ai-access.js).
  function localApi(path) { var a = typeof window !== "undefined" && window.AiAccess; return a && a.localUrl ? a.localUrl(path) : path; }

  var PRIVACY_BADGE = "Keine internen Geheimnisse übertragen";
  var CONTEXT_TEXT_LIMIT = 6000;
  var TRUNCATION_MARK = "\n…[Kontext gekürzt]";
  var REDACTION = "[REDACTED]";
  var PROMPT_EXPLAIN = "Erkläre diese Anforderung einfach";
  var PROMPT_DEPS = "Gibt es Abhängigkeiten?";
  var PROMPT_IMPROVE = "Formuliere einen Verbesserungsvorschlag";
  var QUICK_PROMPTS = [PROMPT_EXPLAIN, PROMPT_DEPS, PROMPT_IMPROVE];
  var REVIEW_TRANSCRIPT_LIMIT = 48000;
  var REVIEW_TRUNCATION_TEXT = "[... gekürzt ...]";
  var REVIEW_NO_PROOF_NOTE = "Ohne Nachweis (eigener Schlüssel): wird bis zur Prüfung durch Kuratoren nicht angewandt";
  var REVIEW_I18N = DISCUSS_REVIEW_I18N;
  var PANEL = {
    title: "Discuss with AI",
    sendLabel: "Send",
    inspectorLabel: "Kontext-Inspektor (Was die KI sieht)",
    privacyBadge: PRIVACY_BADGE,
    deriveLabel: "Vorschlag ableiten",
    submitLabel: "In Curation übergeben",
    dockLabel: "Andocken",
    closeLabel: "Schließen",
    composeHint: "Enter sendet · Shift+Enter fügt eine neue Zeile ein",
    authority: "Vorschläge werden nicht selbst freigegeben."
  };
  var SECRET_SOURCES = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    /\b(api[_-]?key|secret|password|passwd|bearer)\b\s*[:=]\s*\S+/gi,
    /\b(ghp_|github_pat_|sk-|xai-|AKIA)[A-Za-z0-9_\-]{8,}/g
  ];
  var REQ_ID = /^[A-Z][A-Z0-9_]{1,63}$/;

  function reviewLangCode() {
    var lang = typeof document !== "undefined" && document.documentElement
      ? String(document.documentElement.lang || "de").toLowerCase().split("-")[0] : "de";
    return REVIEW_I18N[lang] ? lang : (lang === "de" ? "de" : "en");
  }

  function fillReviewTemplate(template, vars) {
    return String(template || "").replace(/\{(\w+)\}/g, function (match, name) {
      return Object.prototype.hasOwnProperty.call(vars || {}, name) ? String(vars[name]) : match;
    });
  }

  // Gesprächsvorgabe nach einer absoluten Bewertung (−2 … +2). Release bleibt leer, wenn die Seite
  // keines belegt; der sichtbare Text nennt dann die Lücke, erfindet aber kein Release.
  function ratingReviewOpening(seed) {
    seed = seed || {};
    if (seed.action !== "rating") return null;
    var assessment = seed.assessment;
    if (typeof assessment !== "number" || [-2, -1, 0, 1, 2].indexOf(assessment) < 0) return null;
    var guide = String(seed.guide || "").trim();
    var lang = String(seed.lang || "").trim();
    if (!guide || !lang) return null;
    var release = String(seed.release || "").trim();
    var missing = reviewPlain("ratingReleaseMissing");
    var assistantText = reviewPlain("ratingQuestion", {
      guide: guide, lang: lang, assessment: String(assessment), release: release || missing
    });
    var fragment = "guide=" + guide + "&lang=" + lang + "&assessment=" + assessment
      + (release ? "&release=" + encodeURIComponent(release) : "");
    // Bezug im Eintrag: subject.fragment als Abbildung (contribution@1: kind/guide/lang/release).
    var fragmentRef = { kind: "guide", guide: guide, lang: lang };
    if (release) fragmentRef.release = release;
    return {
      assistantText: assistantText,
      fragment: fragment,
      fragmentRef: fragmentRef,
      context: {
        review_mode: true,
        review_action: "rating",
        review_subject: fragment,
        rating_assessment: assessment,
        guide: guide,
        lang: lang,
        release: release
      }
    };
  }

  function reviewPlain(key, vars) {
    if (typeof window !== "undefined" && window.ContributionsI18n && typeof window.ContributionsI18n.t === "function") {
      var via = window.ContributionsI18n.t("review." + key, vars || {});
      if (via && via !== "review." + key) return via;
    }
    var table = REVIEW_I18N[reviewLangCode()] || REVIEW_I18N.de;
    return fillReviewTemplate(table[key] || REVIEW_I18N.de[key] || key, vars);
  }

  function reviewText(key) {
    if (typeof window !== "undefined" && window.ContributionsI18n) {
      var v = window.ContributionsI18n.t("review." + key);
      if (v && v !== "review." + key) return v;
    }
    var lang = typeof document !== "undefined" && document.documentElement
      ? String(document.documentElement.lang || "de").toLowerCase().split("-")[0] : "de";
    return (REVIEW_I18N[lang] || REVIEW_I18N.en)[key] || REVIEW_I18N.de[key] || key;
  }

  function reviewUniverse(value) {
    var text = String(value || "").toLowerCase();
    if (text.indexOf("foundation") !== -1 || text === "fo") return "foundation";
    if (text.indexOf("classic") !== -1 || text === "cp") return "classic";
    return "adaptive";
  }

  function reviewId(random) {
    var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
    var out = "cb_", bytes = random;
    if (!bytes) {
      bytes = new Uint8Array(19);
      if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
      else for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    for (var j = 0; j < 19; j++) out += alphabet[bytes[j % bytes.length] % alphabet.length];
    return out;
  }

  function reviewTranscript(messages, limit) {
    limit = limit || REVIEW_TRANSCRIPT_LIMIT;
    var entries = (messages || []).filter(function (item) {
      return item && (item.role === "user" || item.role === "assistant" || item.role === "agent") && item.text;
    }).map(function (item) {
      return { role: item.role === "user" ? "user" : "agent", at: item.at || new Date().toISOString(), text: String(item.text) };
    });
    var total = entries.reduce(function (sum, item) { return sum + Array.from(item.text).length; }, 0);
    if (total <= limit) return entries;
    var mark = { role: "agent", text: REVIEW_TRUNCATION_TEXT };
    var remaining = Math.max(0, limit - Array.from(mark.text).length), kept = [];
    for (var i = entries.length - 1; i >= 0 && remaining > 0; i--) {
      var chars = Array.from(entries[i].text);
      if (chars.length <= remaining) {
        kept.unshift(entries[i]);
        remaining -= chars.length;
      } else {
        kept.unshift({ role: entries[i].role, at: entries[i].at, text: chars.slice(chars.length - remaining).join("") });
        remaining = 0;
      }
    }
    return [mark].concat(kept);
  }

  function reviewSubject(seed) {
    seed = seed || {};
    var base = seed.subject || seed.context || seed;
    var subject = {
      universe: reviewUniverse(base.universe),
      release: String(base.release || base.context_release || base.viewed_release || base.guide_release || ""),
      view: Number.isInteger(base.view) ? base.view : (Number.isInteger(base.view_index) ? base.view_index : 0)
    };
    if (base.element_id || base.record_id) subject.element_id = String(base.element_id || base.record_id);
    else if (base.fragment) subject.fragment = base.fragment;
    else if (base.question_id) subject.question_id = String(base.question_id);
    return subject;
  }

  function reviewSeen(seed) {
    if (seed && seed.seen) return seed.seen;
    var element = seed && seed.element, node = element, raw = "";
    if (node && node.getAttribute) raw = node.getAttribute("data-text-fp") || "";
    if (!raw && node && node.querySelector) {
      node = node.querySelector("[data-text-fp]");
      raw = node && node.getAttribute ? (node.getAttribute("data-text-fp") || "") : "";
    }
    if (!raw) return null;
    try { return { text_fp: JSON.parse(raw) }; } catch (error) { return null; }
  }

  // Absolute Bewertung (−2 … +2) aus einem Bewertungs-Seed; sonst null.
  function reviewAssessment(seed) {
    var base = seed || {};
    if (base.action !== "rating" && base.review_action !== "rating") return null;
    var value = base.assessment !== undefined ? base.assessment : base.rating_assessment;
    return typeof value === "number" && [-2, -1, 0, 1, 2].indexOf(value) >= 0 ? value : null;
  }

  function reviewFeedbackSeed(seed, messages) {
    var text = "";
    for (var i = (messages || []).length - 1; i >= 0; i--) {
      if (messages[i] && messages[i].role === "user") {
        text = String(messages[i].text || "");
        break;
      }
    }
    var body = { text: text };
    var ref = reviewAssessment(seed || {});
    if (ref !== null) body.assessment = ref;
    return { kind: "feedback", action: "hinweis", subject: reviewSubject(seed || {}), body: body };
  }

  function contextQuestionAction(role, offer, context) {
    offer = offer || {};
    var seed = Object.assign({}, context || {}, {
      record_id: offer.record_id,
      element_id: offer.record_id,
      question: offer.question,
      context_question: offer
    });
    if (["reviewer", "curator", "admin"].indexOf(role) !== -1) {
      seed.action = "question";
      return { route: "dialog", seed: seed };
    }
    return { route: "feedback", seed: {
      kind: "feedback", action: "wunsch", subject: reviewSubject(seed), body: { text: String(offer.question || "") }
    } };
  }

  function buildReviewRecord(options) {
    options = options || {};
    var verdict = options.verdict;
    if (!verdict || verdict.verdict !== "plausibel") return null;
    var reviewer = ["reviewer", "curator", "admin"].indexOf(options.role) !== -1;
    var subject = reviewSubject(options.seed || {});
    var record = {
      schema: "contribution@1", id: options.id || reviewId(options.random),
      kind: reviewer ? "review" : "feedback",
      action: reviewer ? verdict.action : (options.feedbackAction || "hinweis"),
      subject: subject,
      body: { text: verdict.reason, proposal: verdict.proposal || "", rationale: verdict.stringency || "",
              evidence: (verdict.evidence || []).map(function (item) {
                return /^https?:\/\//.test(item) ? { url: item } : { id: item };
              }) },
      created_at: options.createdAt || new Date().toISOString(), client: "autodocs-web/review-dialog@2"
    };
    var assessment = reviewAssessment(options.seed || {});
    if (assessment !== null) record.body.assessment = assessment;
    var seen = reviewSeen(options.seed || {});
    if (seen) record.seen = seen;
    if (reviewer) {
      record.dialog = { provider: options.provider || "", model: options.model || "", verdict: verdict.verdict,
        note: verdict.stringency,
        transcript: reviewTranscript(options.messages || []) };
    } else {
      record.body.text = verdict.reason + "\n\n" + reviewText("noRole");
    }
    return record;
  }

  async function storeReviewDraft(options) {
    options = options || {};
    var record = buildReviewRecord(options);
    if (!record) return { stored: false, reason: "not-plausible" };
    var core = options.core || (typeof window !== "undefined" ? window.ContributionsCore : null);
    var contributions = typeof window !== "undefined" ? window.AutodocsContributions : null;
    var prepareDraft = options.prepareDraft || (contributions && contributions.prepareDraft);
    if (typeof prepareDraft === "function") record = prepareDraft(record);
    if (record.kind === "review" && core && typeof core.proofHash === "function") {
      var hash = await core.proofHash(record);
      var proof = options.dialogProof ? await options.dialogProof(hash, record.dialog.verdict, record.dialog.model) : null;
      if (proof) record.dialog.proof = proof;
      else {
        record.dialog.note = REVIEW_NO_PROOF_NOTE;
        record.body.note = REVIEW_NO_PROOF_NOTE;
      }
    }
    if (typeof options.addDraft === "function") options.addDraft(record);
    else if (contributions && typeof contributions.addPreparedDraft === "function") {
      contributions.addPreparedDraft(record);
    } else if (contributions && typeof contributions.addDraft === "function") {
      contributions.addDraft(record);
    } else if (core && typeof core.createStore === "function" && typeof localStorage !== "undefined") {
      core.createStore(localStorage).add(record);
    } else throw new Error("contribution-store-unavailable");
    return { stored: true, record: record, withoutProof: record.kind === "review" && !record.dialog.proof };
  }

  function estimateTokens(text) {
    if (!text) return 0;
    var bytes = typeof TextEncoder !== "undefined"
      ? new TextEncoder().encode(text).length
      : unescape(encodeURIComponent(text)).length;
    return Math.floor((bytes + 3) / 4);
  }

  function redactSecrets(text) {
    var count = 0;
    var value = String(text == null ? "" : text);
    SECRET_SOURCES.forEach(function (source) {
      var pattern = new RegExp(source.source, source.flags);
      value = value.replace(pattern, function () {
        count += 1;
        return REDACTION;
      });
    });
    return { text: value, count: count };
  }

  var QUESTION_TEXT_MIN = 3;
  var QUESTION_TEXT_MAX = 4000;
  var QUESTION_DETAIL_MAX = 1500;
  var QUESTION_PROPOSAL_LEAD = "Kontextfrage (Vorschlag, nicht angenommen, nicht beantwortet).";
  var questionDialogState = {
    opener: null,
    offer: null,
    submitting: false,
    submitGen: 0,
    onSubmitted: null
  };

  function clipChars(text, max) {
    return Array.from(String(text == null ? "" : text)).slice(0, max).join("");
  }

  function questionProposalReceiptMessage(result) {
    var id = result && result.id ? String(result.id) : "";
    return "Vorschlag gespeichert" + (id ? " (Beleg " + id + ")" : "") +
      ". Erst der validierte Ingest kann daraus eine offene Kontextfrage machen. Das ist keine Annahme und keine Antwort.";
  }

  function questionDialogIsOpen(doc) {
    var root = doc || (typeof document !== "undefined" ? document : null);
    var dlg = root && root.getElementById ? root.getElementById("discuss-question-dialog") : null;
    return !!(dlg && (dlg.open || dlg.hasAttribute("open")));
  }

  function questionFeedbackRecord(fields) {
    fields = fields || {};
    var question = redactSecrets(String(fields.question == null ? "" : fields.question).replace(/\r\n?/g, "\n").trim()).text;
    var detail = redactSecrets(String(fields.detail == null ? "" : fields.detail).replace(/\r\n?/g, "\n").trim()).text;
    var assumption = redactSecrets(String(fields.assumption == null ? "" : fields.assumption).replace(/\s+/g, " ").trim()).text;
    var rationale = redactSecrets(String(fields.rationale == null ? "" : fields.rationale).replace(/\s+/g, " ").trim()).text;
    var recordId = clipChars(fields.record_id || "", 256);
    var page = clipChars(fields.page || "", 300);
    var kind = fields.kind === "gap" || fields.kind === "unclear" ? fields.kind : "";
    var questionChars = Array.from(question);
    if (questionChars.length < QUESTION_TEXT_MIN) return { error: "question-short" };
    if (questionChars.length > QUESTION_TEXT_MAX) return { error: "question-long" };
    if (Array.from(detail).length > QUESTION_DETAIL_MAX) return { error: "detail-long" };
    var parts = [QUESTION_PROPOSAL_LEAD, question];
    if (kind) parts.push("Art: " + kind);
    if (recordId) parts.push("Eintrag: " + recordId);
    if (assumption) parts.push("Annahme: " + clipChars(assumption, 1000));
    if (rationale) parts.push("Begründung: " + clipChars(rationale, 1500));
    if (detail) parts.push("Details: " + detail);
    var text = clipChars(parts.join("\n\n"), QUESTION_TEXT_MAX);
    var ctx = {};
    if (page) ctx.page = page;
    if (recordId) ctx.target = recordId;
    ctx.fold = "Discuss with AI: Kontextfrage";
    ctx.title = clipChars("Kontextfrage zu " + (recordId || "Eintrag"), 200);
    var selection = clipChars([assumption, rationale].filter(Boolean).join(" — "), 1000);
    if (selection) ctx.selection = selection;
    if (fields.release) ctx.release = clipChars(fields.release, 40);
    if (fields.lang) ctx.lang = clipChars(fields.lang, 8);
    return { art: "wunsch", text: text, ctx: ctx };
  }

  function ensureQuestionDialog(doc) {
    var root = doc || document;
    var existing = root.getElementById("discuss-question-dialog");
    if (existing) return existing;
    if (!root.getElementById("discuss-question-dialog-style")) {
      var style = root.createElement("style");
      style.id = "discuss-question-dialog-style";
      style.textContent = [
        ".discuss-question-dialog{max-width:min(36rem,calc(100vw - 24px));width:100%;padding:0;border:1px solid #D4D1CA;border-radius:12px;box-shadow:0 16px 40px rgba(28,27,25,.28);background:#F9F8F5;color:#28251D;font:15px/1.45 -apple-system,Segoe UI,sans-serif}",
        ".discuss-question-dialog::backdrop{background:rgba(28,27,25,.42)}",
        ".discuss-question-dialog form{display:flex;flex-direction:column;gap:8px;padding:16px}",
        ".discuss-question-dialog h2{margin:0;font-size:17px}",
        ".discuss-question-dialog p,.discuss-question-dialog dl{margin:0}",
        ".discuss-question-dialog dt{font-weight:650;margin-top:6px}",
        ".discuss-question-dialog dd{margin:0;overflow-wrap:anywhere}",
        ".discuss-question-dialog label{font-weight:650}",
        ".discuss-question-dialog textarea{width:100%;min-height:72px;resize:vertical;border:1px solid #D4D1CA;border-radius:8px;padding:8px;font:inherit;background:#fff;color:#28251D;box-sizing:border-box}",
        ".discuss-question-dialog [data-q-actions]{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}",
        ".discuss-question-dialog button{background:#fff;color:#01696F;border:1px solid #B6B2A8;border-radius:8px;padding:8px 12px;cursor:pointer;font:inherit}",
        ".discuss-question-dialog [data-q-submit]{background:#01696F;color:#fff;border-color:#01696F}",
        ".discuss-question-dialog [data-q-submit][disabled],.discuss-question-dialog textarea[disabled]{opacity:.65;cursor:not-allowed}",
        ".discuss-question-dialog [data-q-status]{min-height:1.35em;color:#7A3418}",
        ".discuss-question-dialog [data-q-status][data-kind='ok']{color:#135C2F}",
        ".discuss-question-dialog button:focus-visible,.discuss-question-dialog textarea:focus-visible{outline:3px solid #01696F;outline-offset:2px}"
      ].join("");
      (root.head || root.documentElement || root.body).appendChild(style);
    }
    var dlg = root.createElement("dialog");
    dlg.id = "discuss-question-dialog";
    dlg.className = "discuss-question-dialog";
    dlg.setAttribute("aria-labelledby", "discuss-question-dialog-title");
    dlg.innerHTML = '<form data-q-form novalidate>' +
      '<h2 id="discuss-question-dialog-title">Kontextfrage vorschlagen</h2>' +
      '<p data-q-authority>Dieser Vorschlag ist nicht angenommen und keine Antwort. Erst der validierte Ingest kann daraus eine offene Kontextfrage machen.</p>' +
      '<dl>' +
      '<dt>Eintrag</dt><dd data-q-record></dd>' +
      '<dt>Seite</dt><dd data-q-page></dd>' +
      '<dt>Annahme</dt><dd data-q-assumption></dd>' +
      '<dt>Begründung</dt><dd data-q-rationale></dd>' +
      '</dl>' +
      '<label for="discuss-question-text">Prüffrage</label>' +
      '<textarea id="discuss-question-text" data-q-question required minlength="3" maxlength="4000"></textarea>' +
      '<label for="discuss-question-detail">Details (optional)</label>' +
      '<textarea id="discuss-question-detail" data-q-detail maxlength="1500"></textarea>' +
      '<p role="status" data-q-status></p>' +
      '<div data-q-actions>' +
      '<button type="submit" data-q-submit>Vorschlag senden</button>' +
      '<button type="button" data-q-cancel>Abbrechen</button>' +
      '</div></form>';
    (root.body || root.documentElement).appendChild(dlg);
    var form = dlg.querySelector("[data-q-form]");
    var cancel = dlg.querySelector("[data-q-cancel]");
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      submitQuestionProposal(dlg);
    });
    cancel.addEventListener("click", function () {
      closeQuestionProposalDialog(dlg);
    });
    dlg.addEventListener("cancel", function (event) {
      event.preventDefault();
      closeQuestionProposalDialog(dlg);
    });
    dlg.addEventListener("close", function () {
      restoreQuestionDialogFocus();
    });
    return dlg;
  }

  function restoreQuestionDialogFocus() {
    var opener = questionDialogState.opener;
    questionDialogState.opener = null;
    questionDialogState.submitting = false;
    if (opener && typeof opener.focus === "function" && (!opener.closest || opener.closest("body") || opener.isConnected !== false)) {
      try { opener.focus(); } catch (error) { /* opener may have been removed */ }
    }
  }

  function closeQuestionProposalDialog(dlg) {
    questionDialogState.submitGen += 1;
    questionDialogState.submitting = false;
    if (!dlg) return;
    if (typeof dlg.close === "function" && (dlg.open || dlg.hasAttribute("open"))) {
      try { dlg.close(); return; } catch (error) { /* fall through */ }
    }
    dlg.removeAttribute("open");
    restoreQuestionDialogFocus();
  }

  function setQuestionDialogBusy(dlg, busy) {
    var submit = dlg.querySelector("[data-q-submit]");
    var question = dlg.querySelector("[data-q-question]");
    var detail = dlg.querySelector("[data-q-detail]");
    questionDialogState.submitting = !!busy;
    if (submit) {
      submit.disabled = !!busy || !!(questionDialogState.offer && questionDialogState.offer.submitted);
      if (busy) submit.setAttribute("aria-busy", "true");
      else submit.removeAttribute("aria-busy");
    }
    if (question) question.disabled = !!busy;
    if (detail) detail.disabled = !!busy;
    if (busy) dlg.setAttribute("aria-busy", "true");
    else dlg.removeAttribute("aria-busy");
  }

  function showQuestionDialogStatus(dlg, kind, text) {
    var status = dlg.querySelector("[data-q-status]");
    if (!status) return;
    status.dataset.kind = kind || "";
    status.textContent = text || "";
  }

  function questionDialogCompletionIsCurrent(dlg, gen, offer) {
    if (gen !== questionDialogState.submitGen) return false;
    if (!offer || questionDialogState.offer !== offer) return false;
    if (!dlg || (!dlg.open && !dlg.hasAttribute("open"))) return false;
    var live = dlg.ownerDocument && dlg.ownerDocument.getElementById
      ? dlg.ownerDocument.getElementById("discuss-question-dialog") : null;
    return !live || live === dlg;
  }

  function submitQuestionProposal(dlg) {
    if (!dlg || questionDialogState.submitting) return;
    var offer = questionDialogState.offer || {};
    if (offer.submitted) return;
    var questionEl = dlg.querySelector("[data-q-question]");
    var detailEl = dlg.querySelector("[data-q-detail]");
    var record = questionFeedbackRecord({
      question: questionEl ? questionEl.value : "",
      detail: detailEl ? detailEl.value : "",
      assumption: offer.assumption,
      rationale: offer.rationale,
      record_id: offer.record_id,
      kind: offer.kind,
      page: questionDialogState.page,
      release: questionDialogState.release,
      lang: questionDialogState.lang
    });
    if (record.error === "question-short") {
      showQuestionDialogStatus(dlg, "err", "Bitte eine Prüffrage mit mindestens drei Zeichen eingeben.");
      if (questionEl && typeof questionEl.focus === "function") questionEl.focus();
      return;
    }
    if (record.error) {
      showQuestionDialogStatus(dlg, "err", "Die Eingabe ist unvollständig oder zu lang.");
      return;
    }
    var access = questionDialogState.access || (typeof window !== "undefined" ? window.AiAccess : null);
    if (!access || !access.feedback || typeof access.feedback.send !== "function") {
      showQuestionDialogStatus(dlg, "err", "Rückkanal nicht verfügbar. Der Vorschlag wurde nicht gespeichert.");
      return;
    }
    var gen = (questionDialogState.submitGen += 1);
    var submittedOffer = offer;
    var onSubmitted = questionDialogState.onSubmitted;
    setQuestionDialogBusy(dlg, true);
    showQuestionDialogStatus(dlg, "", "Vorschlag wird gesendet…");
    Promise.resolve(access.feedback.send(record)).then(function (result) {
      if (!questionDialogCompletionIsCurrent(dlg, gen, submittedOffer)) return;
      submittedOffer.submitted = true;
      if (typeof onSubmitted === "function") onSubmitted(result, record);
      setQuestionDialogBusy(dlg, false);
      var submit = dlg.querySelector("[data-q-submit]");
      if (submit) submit.disabled = true;
      showQuestionDialogStatus(dlg, "ok", questionProposalReceiptMessage(result));
      var cancel = dlg.querySelector("[data-q-cancel]");
      if (cancel) cancel.textContent = "Schließen";
    }).catch(function (error) {
      if (!questionDialogCompletionIsCurrent(dlg, gen, submittedOffer)) return;
      submittedOffer.submitted = false;
      setQuestionDialogBusy(dlg, false);
      showQuestionDialogStatus(dlg, "err",
        "Vorschlag konnte nicht gespeichert werden: " + String((error && error.message) || error) +
        " Du kannst es erneut versuchen.");
    });
  }

  function openQuestionProposalDialog(opts) {
    opts = opts || {};
    var offer = opts.offer || {};
    if (typeof document === "undefined") return { error: "no-document" };
    var dlg = ensureQuestionDialog(opts.document || document);
    if (questionDialogIsOpen(dlg.ownerDocument) && questionDialogState.offer === offer && offer.submitted) {
      return { error: "already-submitted" };
    }
    questionDialogState.submitGen += 1;
    questionDialogState.submitting = false;
    questionDialogState.offer = offer;
    questionDialogState.opener = opts.opener || null;
    questionDialogState.onSubmitted = opts.onSubmitted || null;
    questionDialogState.access = opts.access || (typeof window !== "undefined" ? window.AiAccess : null);
    questionDialogState.page = opts.page || (typeof location !== "undefined" ? String(location.pathname || "") : "");
    questionDialogState.release = opts.release || "";
    questionDialogState.lang = opts.lang || ((dlg.ownerDocument || document).documentElement || {}).lang || "";
    dlg.querySelector("[data-q-record]").textContent = offer.record_id || "—";
    dlg.querySelector("[data-q-page]").textContent = questionDialogState.page || "—";
    dlg.querySelector("[data-q-assumption]").textContent = offer.assumption || "—";
    dlg.querySelector("[data-q-rationale]").textContent = offer.rationale || "—";
    dlg.querySelector("[data-q-question]").value = String(offer.question || "");
    dlg.querySelector("[data-q-detail]").value = "";
    var cancel = dlg.querySelector("[data-q-cancel]");
    if (cancel) cancel.textContent = "Abbrechen";
    setQuestionDialogBusy(dlg, false);
    showQuestionDialogStatus(dlg, "", "");
    if (typeof dlg.showModal === "function") {
      try { dlg.showModal(); }
      catch (error) { dlg.setAttribute("open", ""); }
    } else {
      dlg.setAttribute("open", "");
    }
    var questionEl = dlg.querySelector("[data-q-question]");
    if (questionEl && typeof questionEl.focus === "function") {
      try { questionEl.focus(); } catch (error) { /* ignore */ }
    }
    return { ok: true, dialog: dlg };
  }

  function transmittedText(context) {
    var citations = (context.cited_references || []).map(function (item) {
      return [item.id || "", item.document || "", item.href || ""].join(" ");
    });
    return [
      context.record_id || "",
      context.universe || "",
      context.module || "",
      context.requirement_text || "",
      (context.parent_ids || []).join(" "),
      citations.join(" ")
    ].join("\n") + discussItemsText(context);
  }

  function packageContextFromFields(fields, opts) {
    fields = fields || {};
    var redacted = redactSecrets(fields.requirementText || "");
    var requirement = redacted.text;
    var originalChars = requirement.length;
    var truncated = false;
    var diffBasis = "full-record";
    var limit = opts && opts.limit > 0 ? opts.limit : CONTEXT_TEXT_LIMIT;
    if (requirement.length > limit) {
      requirement = requirement.slice(0, limit).replace(/\s+$/, "") + TRUNCATION_MARK;
      truncated = true;
      diffBasis = "truncated-context";
    }
    var parents = [];
    (fields.parentIds || []).forEach(function (id) {
      if (REQ_ID.test(id) && parents.indexOf(id) === -1 && id !== fields.recordId) parents.push(id);
    });
    var cited = discussCited(fields.citedReferences);
    var context = {
      record_id: fields.recordId || "",
      canonical_id: fields.canonicalId || "",
      universe: fields.universe || "",
      module: fields.module || "",
      requirement_text: requirement,
      parent_ids: parents,
      cited_references: cited,
      found: fields.found !== false && !!fields.recordId,
      truncated: truncated,
      original_chars: originalChars,
      omitted_reason: fields.found === false ? "record-not-found" : "",
      redaction_count: redacted.count,
      privacy_badge: PRIVACY_BADGE,
      diff_basis: diffBasis
    };
    if (fields.viewedRelease) context.viewed_release = String(fields.viewedRelease);
    if (fields.guideRelease) context.guide_release = String(fields.guideRelease);
    if (fields.contextRelease) context.context_release = String(fields.contextRelease);
    if (fields.staleProjection) context.stale_projection = true;
    discussExtras(context, fields, opts, redactSecrets);
    context.token_count = estimateTokens(transmittedText(context));
    return context;
  }

  function textList(rootNode, selector) {
    if (!rootNode || !rootNode.querySelectorAll) return [];
    return Array.prototype.map.call(rootNode.querySelectorAll(selector), function (node) {
      return (node.textContent || "").replace(/\s+/g, " ").trim();
    }).filter(Boolean);
  }

  function packageContextFromArticle(article, page) {
    page = page || {};
    var desc = textList(article, ".desc, .syntax, .recname, .ai p, .ai h3, .ai h4, .ai li, .diagram-note").join("\n");
    var props = [];
    if (article && article.querySelectorAll) {
      Array.prototype.forEach.call(article.querySelectorAll("table.props tr"), function (row) {
        var cells = row.querySelectorAll("th, td");
        if (!cells.length) return;
        var parts = Array.prototype.map.call(cells, function (cell) {
          return (cell.textContent || "").replace(/\s+/g, " ").trim();
        }).filter(Boolean);
        if (parts.length) props.push(parts.join(": "));
      });
    }
    var parents = [];
    var cited = [];
    if (article && article.querySelectorAll) {
      Array.prototype.forEach.call(article.querySelectorAll("a"), function (link) {
        var label = (link.textContent || "").replace(/\s+/g, " ").trim().replace(/^\[|\]$/g, "");
        var href = link.getAttribute("href") || "";
        if (link.closest(".ups") && REQ_ID.test(label)) parents.push(label);
        if (/^https?:\/\//.test(href)) cited.push({ id: REQ_ID.test(label) ? label : "", href: href });
      });
    }
    return packageContextFromFields({
      recordId: (article && article.id) || page.recordId || "",
      universe: page.universe || "",
      module: page.module || "",
      requirementText: [desc, props.join("\n")].filter(Boolean).join("\n"),
      parentIds: parents,
      citedReferences: cited,
      found: !!((article && article.id) || page.recordId),
      viewedRelease: page.viewed_release || "",
      guideRelease: page.guide_release || "",
      contextRelease: page.context_release || "",
      staleProjection: page.stale_projection === true
    });
  }

  function suggestionFor(context) {
    var text = String(context.requirement_text || "").trim();
    if (!text) return null;
    return text + "\n\nPrüfungshinweis: Gültigkeits- und Fehlerbedingungen sind im Anforderungstext nicht ausdrücklich genannt und sollen nur ergänzt werden, wenn die zitierten Verweise sie decken.";
  }

  function rationaleFor(context, source) {
    var basis = context.truncated ? "dem gekürzten Kontext" : "dem vollständigen Kontext";
    return "Abgeleitet aus " + basis + " von " + (context.record_id || "dem Datensatz") + " (" + source + "). Der bestehende Text bleibt erhalten; ergänzt wird nur ein Prüfungshinweis. Keine automatische Freigabe.";
  }

  function contextualReply(message, context) {
    var folded = String(message || "").trim();
    if (!folded) return { error: "empty-message" };
    var recordId = context.record_id || "(kein Datensatz)";
    if (!context.found) {
      return {
        reply: "Für " + recordId + " liegt kein lesbarer Datensatz im Kontext. Es wird kein Anforderungstext ergänzt.",
        suggestion: null,
        rationale: "",
        mode: "offline"
      };
    }
    var text = String(context.requirement_text || "").trim();
    var lower = folded.toLowerCase();
    if (folded === PROMPT_EXPLAIN || lower.indexOf("erklär") !== -1 || lower.indexOf("explain") !== -1) {
      return {
        reply: recordId + " gehört zum Modul " + (context.module || "ohne Modul") + " im Universum " + (context.universe || "") + ". Einfach gesagt steht dort: " + (text || "(kein Anforderungstext im Kontext)"),
        suggestion: null,
        rationale: "",
        mode: "offline"
      };
    }
    if (folded === PROMPT_DEPS || lower.indexOf("abhäng") !== -1 || lower.indexOf("depend") !== -1) {
      var parents = context.parent_ids || [];
      var cites = (context.cited_references || []).map(function (item) {
        return item.id || item.document || item.href;
      }).filter(Boolean);
      return {
        reply: "Für " + recordId + " nennt der Kontext als Eltern-IDs: " + (parents.length ? parents.join(", ") : "keine Eltern-IDs") + ". Zitierte Verweise: " + (cites.length ? cites.join(", ") : "keine zitierten Verweise") + ".",
        suggestion: null,
        rationale: "",
        mode: "offline"
      };
    }
    if (folded === PROMPT_IMPROVE || lower.indexOf("verbesser") !== -1 || lower.indexOf("vorschlag") !== -1) {
      var suggestion = suggestionFor(context);
      if (!suggestion) {
        return {
          reply: "Für " + recordId + " fehlt der Anforderungstext. Ein Änderungsvorschlag wird nicht erfunden.",
          suggestion: null,
          rationale: "",
          mode: "offline"
        };
      }
      var rationale = rationaleFor(context, "Verbesserungsvorschlag");
      return { reply: suggestion + "\n\nBegründung: " + rationale, suggestion: suggestion, rationale: rationale, mode: "offline" };
    }
    if (lower.indexOf("falsch") !== -1 || lower.indexOf("fehler") !== -1 || lower.indexOf("korrektur") !== -1 || lower.indexOf("beanstand") !== -1) {
      var guideSuggestion = "[KORREKTUR für " + recordId + "]\n" + (text ? text.slice(0, 300) : "") + "\n\nBeanstandung: " + folded;
      var guideRationale = "Benutzer-Feedback zur Prüfung vorgemerkt: " + folded;
      return {
        reply: "Deine Beanstandung zu " + recordId + " wurde registriert:\n\n„" + folded + "“\n\nDu kannst über die Schaltfläche „Änderungsvorschlag ableiten“ einen Prüfvorschlag generieren und in die Curation-Queue einreichen oder das Feedback über „Feedback melden“ absenden.",
        suggestion: guideSuggestion,
        rationale: guideRationale,
        mode: "offline"
      };
    }
    return {
      reply: "Zum Datensatz " + recordId + " verwendet die Antwort nur den Inspektor-Kontext: " + (text || "(kein Anforderungstext im Kontext)"),
      suggestion: null,
      rationale: "",
      mode: "offline"
    };
  }

  function makeDiff(recordId, original, suggested) {
    function linesOf(value) {
      var lines = String(value || "").split("\n");
      if (lines.length && lines[lines.length - 1] === "") lines.pop();
      return lines;
    }
    var before = linesOf(original);
    var after = linesOf(suggested);
    var out = ["--- " + recordId + ":current", "+++ " + recordId + ":proposed"];
    var changed = false;
    var max = Math.max(before.length, after.length);
    for (var i = 0; i < max; i += 1) {
      if (before[i] === after[i]) {
        if (before[i] != null) out.push(" " + before[i]);
      } else {
        changed = true;
        if (before[i] != null) out.push("-" + before[i]);
        if (after[i] != null) out.push("+" + after[i]);
      }
    }
    return changed ? out.join("\n") + "\n" : "";
  }

  function newProposalId(recordId) {
    var stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    var tail = Math.random().toString(16).slice(2, 10);
    return "discuss-" + recordId + "-" + stamp + "-" + tail;
  }

  function buildProposal(context, suggestion, rationale, proposalId) {
    if (!context || !context.found) return { error: "record-not-found" };
    var cleanSuggestion = redactSecrets(suggestion || "").text.trim();
    var cleanRationale = redactSecrets(rationale || "").text.trim();
    if (!cleanSuggestion) return { error: "empty-suggestion" };
    if (!cleanRationale) return { error: "empty-rationale" };
    var diff = makeDiff(context.record_id, context.requirement_text || "", cleanSuggestion);
    if (!diff.trim()) return { error: "suggestion-unchanged" };
    return {
      proposal_id: proposalId || newProposalId(context.record_id),
      target_record: context.record_id,
      proposed_diff: diff,
      rationale: cleanRationale,
      suggested_text: cleanSuggestion,
      authority: "proposal-only",
      auto_accepted: false,
      status: "proposed",
      diff_basis: context.diff_basis || "full-record"
    };
  }

  function submissionResult(response, networkError) {
    if (networkError || !response || response.ok !== true || !response.path) {
      return {
        queued: false,
        message: "Die Curation-Queue wurde nicht beschrieben. Der Vorschlag bleibt im Panel."
      };
    }
    return {
      queued: true,
      path: response.path,
      created: response.created !== false,
      message: response.created === false
        ? "Dieser Vorschlag liegt bereits in der Curation-Queue (" + response.path + "). Er wurde nicht überschrieben und nicht freigegeben."
        : "In der Curation-Queue abgelegt (" + response.path + "). Ein Mensch prüft den Vorschlag; er ist nicht freigegeben."
    };
  }

  function threadResetNeeded(previousId, nextId) {
    return !!(previousId && previousId !== nextId);
  }

  function shouldSubmitMessage(event) {
    return !!(event && event.key === "Enter" && !event.shiftKey &&
      !event.isComposing && event.keyCode !== 229);
  }

  function preferredContextRecordId(selectedRecordId, triggerRecordId) {
    return String(selectedRecordId || triggerRecordId || "").trim();
  }

  function panelContract() {
    return {
      title: PANEL.title,
      sendLabel: PANEL.sendLabel,
      inspectorLabel: PANEL.inspectorLabel,
      privacyBadge: PANEL.privacyBadge,
      deriveLabel: PANEL.deriveLabel,
      submitLabel: PANEL.submitLabel,
      composeHint: PANEL.composeHint,
      prompts: QUICK_PROMPTS.slice(),
      authority: PANEL.authority
    };
  }

  function currentArticle() {
    var hash = (location.hash || "").replace(/^#/, "");
    if (hash) {
      var byHash = document.getElementById(hash);
      if (byHash && byHash.classList.contains("rec")) return byHash;
    }
    return document.querySelector("article.rec");
  }

  function releaseFromLocation(search, hash) {
    var core = typeof window !== "undefined" && window.AutodocsReleaseCore;
    if (core && typeof core.releaseOf === "function") {
      var fromCore = core.releaseOf(search || "", hash || "");
      if (fromCore) return String(fromCore);
    }
    var blob = String(search || "") + "&" + String(hash || "").replace(/^#/, "");
    var match = /(?:^|[?&#])release=([^&#]+)/.exec(blob);
    if (!match || !match[1]) return "";
    try { return decodeURIComponent(match[1]); }
    catch (error) { return match[1]; }
  }

  var GUIDE_REFRESH_LANGS = ["de", "en", "id", "bn", "ja", "he"];
  var GUIDE_RELEASE_FAMILIES = ["adaptive", "classic"];
  var RECORD_ID_RX = /^[A-Z][A-Z0-9_]{1,63}$/;
  var GUIDE_ID_RX = /^[A-Za-z0-9][A-Za-z0-9_./-]{0,159}$/;

  function parseReleaseSortKey(rel) {
    var text = String(rel || "").trim();
    if (/^\d+(?:\.\d+)+$/.test(text)) {
      return {
        group: 0,
        parts: text.split(".").map(function (n) { return parseInt(n, 10); }),
        canon: text
      };
    }
    var rMatch = /^R(\d{2})-(\d{2})$/i.exec(text);
    if (rMatch) {
      return {
        group: 1,
        parts: [parseInt(rMatch[1], 10), parseInt(rMatch[2], 10)],
        canon: "R" + rMatch[1] + "-" + rMatch[2]
      };
    }
    return { group: 2, parts: [], canon: text };
  }

  function compareReleaseKeys(a, b) {
    if (a.group !== b.group) return a.group - b.group;
    var len = Math.max(a.parts.length, b.parts.length);
    for (var i = 0; i < len; i += 1) {
      var av = i < a.parts.length ? a.parts[i] : 0;
      var bv = i < b.parts.length ? b.parts[i] : 0;
      if (av !== bv) return av - bv;
    }
    return a.canon < b.canon ? -1 : (a.canon > b.canon ? 1 : 0);
  }

  function normalizeReleaseList(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var keyed = [];
    list.forEach(function (item) {
      if (typeof item !== "string") return;
      var text = item.trim();
      if (!text) return;
      var key = parseReleaseSortKey(text);
      if (seen[key.canon]) return;
      seen[key.canon] = true;
      keyed.push(key);
    });
    keyed.sort(compareReleaseKeys);
    return keyed.map(function (k) { return k.canon; });
  }

  function axisGuideReleases() {
    var axis = typeof window !== "undefined" && window.ReleaseAxis;
    if (!axis && typeof module === "object" && module.exports && typeof require === "function") {
      try { axis = require("./release-axis.js"); }
      catch (error) { axis = null; }
    }
    if (!axis || typeof axis.chain !== "function" || typeof axis.label !== "function") {
      return { classic: [], adaptive: [] };
    }
    var classicKeys = axis.chain("CP");
    var adaptiveKeys = axis.chain("AP");
    return {
      classic: normalizeReleaseList(classicKeys.map(function (key) {
        var label = axis.label(key, "CP");
        return /^\d{2}-\d{2}$/.test(label || "") ? "R" + label : label;
      })),
      adaptive: normalizeReleaseList(adaptiveKeys.filter(function (key) {
        return axis.label(key, "AP") === axis.label(key, "CP");
      }))
    };
  }

  var cachedReleaseEl = undefined;
  var cachedReleaseRaw = undefined;
  var FALLBACK_GUIDE_RELEASES = axisGuideReleases();
  var GUIDE_RELEASES = {
    classic: FALLBACK_GUIDE_RELEASES.classic.slice(),
    adaptive: FALLBACK_GUIDE_RELEASES.adaptive.slice()
  };

  function readUniverseReleasesElement(doc) {
    var root = doc || (typeof document !== "undefined" ? document : null);
    if (!root || typeof root.getElementById !== "function") return null;
    try { return root.getElementById("universe-releases"); }
    catch (error) { return null; }
  }

  function buildUniverseReleases(doc) {
    var fallback = axisGuideReleases();
    var next = {
      classic: fallback.classic.slice(),
      adaptive: fallback.adaptive.slice()
    };
    var el = readUniverseReleasesElement(doc);
    if (!el) return next;
    var raw = String(el.textContent != null ? el.textContent : (el.innerHTML || "")).trim();
    if (!raw) return next;
    var parsed = null;
    try { parsed = JSON.parse(raw); }
    catch (error) { return next; }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return next;
    GUIDE_RELEASE_FAMILIES.forEach(function (fam) {
      if (Array.isArray(parsed[fam])) {
        next[fam] = normalizeReleaseList(fallback[fam].concat(parsed[fam]));
      }
    });
    return next;
  }

  function universeReleases(doc) {
    if (doc) return buildUniverseReleases(doc);
    var el = readUniverseReleasesElement(null);
    var raw = el ? String(el.textContent != null ? el.textContent : (el.innerHTML || "")) : null;
    if (el === cachedReleaseEl && raw === cachedReleaseRaw) return GUIDE_RELEASES;
    cachedReleaseEl = el;
    cachedReleaseRaw = raw;
    var built = buildUniverseReleases(null);
    GUIDE_RELEASES.classic = built.classic;
    GUIDE_RELEASES.adaptive = built.adaptive;
    return GUIDE_RELEASES;
  }

  universeReleases();

  function normalizeUniverseId(value) {
    var text = String(value || "").trim().toLowerCase();
    if (!text) return "";
    if (text === "classic" || text === "cp") return "classic";
    if (text === "adaptive" || text === "ap") return "adaptive";
    var classicPath = text.search(/(?:^|\/)classic(?:\/|$)/);
    var adaptivePath = text.search(/(?:^|\/)adaptive(?:\/|$)/);
    if (classicPath !== -1 || adaptivePath !== -1) {
      return adaptivePath === -1 || (classicPath !== -1 && classicPath < adaptivePath) ? "classic" : "adaptive";
    }
    var classicToken = text.search(/(?:^|[\s/])classic(?:$|[\s/])/);
    var adaptiveToken = text.search(/(?:^|[\s/])adaptive(?:$|[\s/])/);
    if (classicToken !== -1 || adaptiveToken !== -1) {
      return adaptiveToken === -1 || (classicToken !== -1 && classicToken < adaptiveToken) ? "classic" : "adaptive";
    }
    return "";
  }

  function pageUniverse(hint) {
    if (typeof hint === "string") {
      var direct = normalizeUniverseId(hint);
      if (direct) return direct;
    } else if (hint && typeof hint === "object") {
      var fromFields = normalizeUniverseId(hint.universe) ||
        normalizeUniverseId(hint.platform) ||
        normalizeUniverseId(hint.guide_id) ||
        normalizeUniverseId(hint.guideId) ||
        normalizeUniverseId(hint.page);
      if (fromFields) return fromFields;
    }
    var win = typeof window !== "undefined" ? window : null;
    if (win) {
      var relCfg = win.__autodocsRelease || (win.AutodocsRelease && win.AutodocsRelease.config) || null;
      if (relCfg && relCfg.page) {
        var fromCfg = normalizeUniverseId(relCfg.page);
        if (fromCfg) return fromCfg;
      }
      var core = win.AutodocsReleaseCore;
      var locPath = typeof location !== "undefined" && location ? String(location.pathname || "") : "";
      if (core && typeof core.classify === "function" && locPath) {
        var classified = core.classify(locPath, relCfg);
        var fromCore = classified && normalizeUniverseId(classified.uni);
        if (fromCore) return fromCore;
      }
    }
    var path = (typeof location !== "undefined" && location && location.pathname) ? String(location.pathname) : "";
    var fromPath = normalizeUniverseId(path);
    if (fromPath) return fromPath;
    var doc = (hint && hint.document) || (typeof document !== "undefined" ? document : null);
    if (doc) {
      var docEl = doc.documentElement;
      var body = doc.body;
      var attrUni = (body && body.getAttribute && (body.getAttribute("data-universe") || body.getAttribute("data-platform"))) ||
        (docEl && docEl.getAttribute && (docEl.getAttribute("data-universe") || docEl.getAttribute("data-platform"))) ||
        (body && body.dataset && (body.dataset.universe || body.dataset.platform)) ||
        (docEl && docEl.dataset && (docEl.dataset.universe || docEl.dataset.platform)) ||
        (body && body.className) ||
        (docEl && docEl.className) || "";
      var fromAttr = normalizeUniverseId(attrUni);
      if (fromAttr) return fromAttr;
      if (typeof doc.querySelector === "function") {
        var guideNode = doc.querySelector("[data-universe], [data-platform], [data-ai-guide-id]");
        if (guideNode && guideNode.getAttribute) {
          var fromNode = normalizeUniverseId(
            guideNode.getAttribute("data-universe") ||
            guideNode.getAttribute("data-platform") ||
            guideNode.getAttribute("data-ai-guide-id")
          );
          if (fromNode) return fromNode;
        }
        var rel = doc.querySelector("header .rel");
        if (rel && rel.textContent) {
          var fromRel = normalizeUniverseId(rel.textContent);
          if (fromRel) return fromRel;
        }
      }
    }
    return "adaptive";
  }

  function canonicalRelease(raw, universe) {
    var text = String(raw || "").trim();
    if (!text) return "";
    var tables = universeReleases();
    var uni = pageUniverse(universe);
    var upper = text.toUpperCase();
    var order = uni === "classic" ? ["classic", "adaptive"] : ["adaptive", "classic"];
    for (var i = 0; i < order.length; i += 1) {
      var list = tables[order[i]] || [];
      if (list.indexOf(text) >= 0) return text;
      if (list.indexOf(upper) >= 0) return upper;
    }
    return "";
  }

  function releaseFamily(canon, universe) {
    var c = canonicalRelease(canon, universe);
    if (!c) return "";
    var tables = universeReleases();
    var uni = pageUniverse(universe);
    if (uni && tables[uni] && tables[uni].indexOf(c) >= 0) return uni;
    var others = GUIDE_RELEASE_FAMILIES.filter(function (fam) {
      return fam !== uni && tables[fam] && tables[fam].indexOf(c) >= 0;
    });
    return others.length === 1 ? others[0] : "";
  }

  function compareKnownReleases(left, right, universe) {
    var uni = pageUniverse(universe);
    var lCanon = canonicalRelease(left, uni);
    var rCanon = canonicalRelease(right, uni);
    if (!lCanon || !rCanon) return null;
    var family = releaseFamily(lCanon, uni);
    if (!family || family !== releaseFamily(rCanon, uni)) return null;
    var table = universeReleases()[family] || [];
    return table.indexOf(lCanon) - table.indexOf(rCanon);
  }

  function guideRefreshLanguages(languages) {
    var requested = [];
    (languages || []).forEach(function (lang) {
      var code = String(lang || "").trim();
      if (code && requested.indexOf(code) < 0) requested.push(code);
    });
    if (!requested.length || requested.some(function (code) { return GUIDE_REFRESH_LANGS.indexOf(code) < 0; })) {
      return null;
    }
    return GUIDE_REFRESH_LANGS.filter(function (code) { return requested.indexOf(code) >= 0; });
  }

  function guideRefreshPlan(viewedRelease, guideRelease, languages, currentRelease, identity) {
    identity = identity || {};
    var universe = pageUniverse(identity);
    var viewedRaw = String(viewedRelease || "").trim();
    var guideRaw = String(guideRelease || "").trim();
    var currentRaw = String(currentRelease || "").trim();
    var viewed = canonicalRelease(viewedRaw, universe);
    var guide = canonicalRelease(guideRaw, universe);
    var current = canonicalRelease(currentRaw, universe);
    var langs = guideRefreshLanguages(languages);
    var recordId = String(identity.record_id || "").trim();
    var guideId = String(identity.guide_id || "").trim();
    var plan = {
      viewed_release: viewed || viewedRaw,
      guide_release: guide || guideRaw,
      current_release: current || currentRaw,
      context_release: guide || guideRaw,
      source_release: guide || guideRaw,
      promoted_to_current: false,
      completed: false,
      record_id: recordId,
      guide_id: guideId,
      languages: langs || []
    };
    if (!viewedRaw || !guideRaw) return Object.assign({ ok: false, reason: "missing-release" }, plan);
    if (!currentRaw) return Object.assign({ ok: false, reason: "missing-current-release" }, plan, { current_release: "" });
    if (!viewed || !guide || !current) return Object.assign({ ok: false, reason: "unknown-release" }, plan);
    if (releaseFamily(viewed, universe) !== releaseFamily(guide, universe) ||
        releaseFamily(current, universe) !== releaseFamily(guide, universe)) {
      return Object.assign({ ok: false, reason: "release-family" }, plan);
    }
    if (!recordId || !guideId) return Object.assign({ ok: false, reason: "missing-identity" }, plan);
    if (!RECORD_ID_RX.test(recordId) || !GUIDE_ID_RX.test(guideId)) {
      return Object.assign({ ok: false, reason: "invalid-identity" }, plan);
    }
    if (!langs) return Object.assign({ ok: false, reason: "invalid-languages" }, plan);
    if (viewed === guide) {
      return Object.assign({ ok: false, reason: "already-current", stale: false }, plan);
    }
    if (compareKnownReleases(guide, viewed, universe) > 0) {
      return Object.assign({ ok: false, reason: "not-stale", stale: false }, plan);
    }
    return Object.assign({
      ok: true,
      action: "selective-guide-refresh",
      stale: true
    }, plan);
  }

  function guideRefreshContext(refresh) {
    var host = refresh.closest("[data-asof-release]");
    var guideIdNode = refresh.closest("[data-ai-guide-id]");
    var recordNode = refresh.closest("[data-record-id], [data-discuss-record-id]");
    var currentNode = document.querySelector("[data-current-release]");
    var universeNode = refresh.closest("[data-universe], [data-platform]");
    var recordId = "";
    if (recordNode) {
      recordId = recordNode.getAttribute("data-record-id") || recordNode.getAttribute("data-discuss-record-id") || "";
    }
    var guideId = guideIdNode ? (guideIdNode.getAttribute("data-ai-guide-id") || "") : "";
    var attrUni = universeNode
      ? (universeNode.getAttribute("data-universe") || universeNode.getAttribute("data-platform") || "")
      : "";
    return {
      guideRelease: host ? (host.getAttribute("data-asof-release") || "") : "",
      guideId: guideId,
      recordId: recordId,
      currentRelease: currentNode ? (currentNode.getAttribute("data-current-release") || "") : "",
      universe: pageUniverse({ universe: attrUni, guide_id: guideId })
    };
  }

  function pageMeta() {
    // Universum aus dem Pfad (classic/…, adaptive/…), Modul aus der Seitenüberschrift;
    // der erste Brotkrumen ist „Start“ und taugt dafür nicht.
    var path = (typeof location !== "undefined" && location.pathname) || "";
    var rel = document.querySelector("header .rel");
    var h1 = document.querySelector("main h1");
    var universe = /\/classic\//.test(path) ? "AUTOSAR Classic Platform"
      : /\/adaptive\//.test(path) ? "AUTOSAR Adaptive Platform"
      : (rel ? rel.textContent.replace(/\s+/g, " ").trim() : "AUTOSAR Adaptive Platform");
    var search = (typeof location !== "undefined" && location.search) || "";
    var hash = (typeof location !== "undefined" && location.hash) || "";
    var viewed = releaseFromLocation(search, hash);
    var guideNode = document.querySelector("[data-asof-release]");
    var guide = guideNode ? (guideNode.getAttribute("data-asof-release") || "") : "";
    return {
      universe: universe,
      module: h1 ? h1.textContent.replace(/\s+/g, " ").trim() : "",
      viewed_release: viewed,
      guide_release: guide,
      context_release: guide || viewed,
      stale_projection: !!(viewed && guide && viewed !== guide)
    };
  }

  function field(label, value) {
    var row = document.createElement("div");
    row.className = "discuss-field";
    var name = document.createElement("dt");
    name.textContent = label;
    var cell = document.createElement("dd");
    cell.textContent = value || "—";
    row.appendChild(name);
    row.appendChild(cell);
    return row;
  }

  function init() {
    if (!document.body || document.getElementById("discuss-panel")) return;
    var style = document.createElement("style");
    style.textContent = [
      ".discuss-panel button:focus-visible,.discuss-panel textarea:focus-visible,.discuss-panel select:focus-visible{outline:3px solid #01696F;outline-offset:2px}",
      ".discuss-panel{position:fixed;z-index:81;right:16px;bottom:64px;width:min(440px,calc(100vw - 16px));max-height:min(78vh,760px);display:flex;flex-direction:column;background:#F9F8F5;color:#28251D;border:1px solid #D4D1CA;border-radius:14px;box-shadow:0 16px 40px rgba(28,27,25,.2);font:15px/1.45 -apple-system,Segoe UI,sans-serif}",
      ".discuss-panel[hidden]{display:none}",
      ".discuss-panel[data-dock='right'],.discuss-panel[data-dock='left']{top:0;bottom:0;max-height:none;height:100vh;border-radius:0;width:min(440px,100vw)}",
      ".discuss-panel[data-dock='right']{right:0}",
      ".discuss-panel[data-dock='left']{left:0;right:auto}",
      ".discuss-panel[data-dock='inline']{position:static;width:100%;max-height:none;margin:12px 0;box-shadow:0 4px 16px rgba(28,27,25,.08);border:1px solid #D4D1CA;border-radius:10px}",
      ".discuss-panel[data-dock='inline'] .discuss-head{border-radius:10px 10px 0 0}",
      ".discuss-head,.discuss-toolbar,.discuss-compose{display:flex;gap:8px;align-items:center}",
      ".discuss-head{padding:10px 12px;background:#01696F;color:#fff;border-radius:14px 14px 0 0}",
      ".discuss-panel[data-dock='right'] .discuss-head,.discuss-panel[data-dock='left'] .discuss-head{border-radius:0}",
      ".discuss-head h2{margin:0;font-size:16px;flex:1}",
      ".discuss-head button,.discuss-toolbar button,.discuss-compose button,.discuss-quick button{background:#fff;color:#01696F;border:1px solid #D4D1CA;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit}",
      ".discuss-head button{background:transparent;color:#fff;border-color:rgba(255,255,255,.45)}",
      ".discuss-mode{font-size:12px;padding:2px 8px;border-radius:999px;background:#E7F3F4;color:#0C4E54}",
      ".discuss-thread{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;min-height:120px}",
      ".discuss-bubble{max-width:92%;padding:8px 10px;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere}",
      ".discuss-bubble.user{align-self:flex-end;background:#01696F;color:#fff}",
      ".discuss-bubble.assistant{align-self:flex-start;background:#fff;border:1px solid #D4D1CA}",
      ".discuss-bubble.pending{opacity:.65;font-style:italic;background:#f0f8f8;border:1px dashed #01696F}",
      ".discuss-bubble.error{align-self:flex-start;background:#fdecea;color:#7a1f14;border:1px solid #f1b0a7;font-style:normal;opacity:1}",
      ".discuss-question-offer{margin-top:10px;padding:10px;border:1px solid #D8A928;border-radius:8px;background:#FFF8DF;white-space:normal}",
      ".discuss-question-offer h3{margin:0 0 6px;font-size:14px}",
      ".discuss-question-offer dl{margin:0}.discuss-question-offer dt{font-weight:650;margin-top:5px}.discuss-question-offer dd{margin:0;overflow-wrap:anywhere}",
      ".discuss-question-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}.discuss-question-actions button{background:#fff;color:#01696F;border:1px solid #B6B2A8;border-radius:7px;padding:6px 8px;cursor:pointer}.discuss-question-actions button:first-child{background:#01696F;color:#fff;border-color:#01696F}",
      ".discuss-review-start,.discuss-review-card button,.discuss-review-hint button{margin:8px 12px;background:#01696F;color:#fff;border:1px solid #01696F;border-radius:8px;padding:8px 10px;cursor:pointer;font:inherit}",
      ".discuss-review-card{margin:8px 12px;padding:10px;border:1px solid #8BB9BC;border-radius:9px;background:#EFF8F8}.discuss-review-card h3,.discuss-review-card p{margin:0 0 6px}.discuss-review-card button{margin:4px 0 0}",
      ".discuss-review-hint{margin:8px 12px;padding:10px;border-left:3px solid #8BB9BC;background:#F7FAFA}.discuss-review-hint p{margin:0}.discuss-review-hint button{margin:8px 0 0}",
      ".discuss-quick,.discuss-toolbar,.discuss-compose,.discuss-inspector,.discuss-proposal{padding:8px 12px}",
      ".discuss-quick{display:flex;flex-wrap:wrap;gap:6px}",
      ".discuss-compose textarea{flex:1;min-height:64px;resize:vertical;border:1px solid #D4D1CA;border-radius:8px;padding:8px;font:inherit;background:#fff;color:#28251D}",
      ".discuss-compose{flex-wrap:wrap}",
      ".discuss-compose-help{flex-basis:100%;margin:0;color:#5F5D58;font-size:12px}",
      ".discuss-inspector{border-top:1px solid #D4D1CA;background:#FBFBF9}",
      ".discuss-inspector summary{cursor:pointer;font-weight:650}",
      ".discuss-fields{margin:8px 0}",
      ".discuss-field{display:grid;grid-template-columns:9.5rem 1fr;gap:6px;margin:4px 0}",
      ".discuss-field dt{color:#7A7974}",
      ".discuss-field dd{margin:0;overflow-wrap:anywhere}",
      ".discuss-privacy{display:inline-block;margin:4px 0 0;padding:4px 8px;border-radius:999px;background:#E5F4EA;color:#135C2F;font-size:13px}",
      ".discuss-proposal pre{max-height:160px;overflow:auto;background:#1C1B19;color:#F4F1EA;padding:8px;border-radius:8px;white-space:pre-wrap}",
      ".discuss-note{margin:6px 12px 12px;color:#7A7974;font-size:13px}",
      ".discuss-warn{color:#7A3418}",
      "@media (max-width:700px){.discuss-panel{left:0;right:0;width:100vw;bottom:0;border-radius:14px 14px 0 0}.discuss-field{grid-template-columns:1fr}}"
    ].join("");
    document.head.appendChild(style);

    var panel = document.createElement("aside");
    panel.id = "discuss-panel";
    panel.className = "discuss-panel";
    panel.hidden = true;
    var storedDock = "float";
    try { storedDock = sessionStorage.getItem("ai-discuss-dock") || "float"; } catch (error) { storedDock = "float"; }
    panel.dataset.dock = storedDock;
    panel.setAttribute("role", "complementary");
    panel.setAttribute("aria-labelledby", "discuss-title");

    var head = document.createElement("div");
    head.className = "discuss-head";
    var title = document.createElement("h2");
    title.id = "discuss-title";
    title.textContent = PANEL.title;
    var mode = document.createElement("span");
    mode.className = "discuss-mode";
    mode.textContent = "Live";
    var dock = document.createElement("button");
    dock.type = "button";
    dock.textContent = PANEL.dockLabel;
    var close = document.createElement("button");
    close.type = "button";
    close.textContent = PANEL.closeLabel;
    head.appendChild(title);
    head.appendChild(mode);
    head.appendChild(dock);
    head.appendChild(close);

    var thread = document.createElement("div");
    thread.className = "discuss-thread";
    thread.setAttribute("role", "log");
    thread.setAttribute("aria-live", "polite");

    var quick = document.createElement("div");
    quick.className = "discuss-quick";
    QUICK_PROMPTS.forEach(function (prompt) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = prompt;
      button.addEventListener("click", function () { send(prompt); });
      quick.appendChild(button);
    });

    function signedInUser(snapshot) {
      return !!(snapshot && snapshot.user && !snapshot.user.anonymous && !snapshot.user.isAnonymous);
    }

    var reviewStart = document.createElement("button");
    reviewStart.type = "button";
    reviewStart.className = "discuss-review-start";
    reviewStart.textContent = reviewText("start");
    var accessSnapshot = typeof window !== "undefined" && window.AiAccess && window.AiAccess.snapshot
      ? window.AiAccess.snapshot() : null;
    reviewStart.hidden = !signedInUser(accessSnapshot);

    var compose = document.createElement("form");
    compose.className = "discuss-compose";
    var input = document.createElement("textarea");
    input.setAttribute("aria-label", "Nachricht an die KI");
    input.setAttribute("aria-describedby", "discuss-compose-help");
    input.setAttribute("aria-keyshortcuts", "Enter");
    input.maxLength = 4000;
    var sendButton = document.createElement("button");
    sendButton.type = "submit";
    sendButton.textContent = PANEL.sendLabel;
    var composeHelp = document.createElement("p");
    composeHelp.id = "discuss-compose-help";
    composeHelp.className = "discuss-compose-help";
    composeHelp.textContent = PANEL.composeHint;
    compose.appendChild(input);
    compose.appendChild(sendButton);
    compose.appendChild(composeHelp);

    var inspector = document.createElement("details");
    inspector.className = "discuss-inspector";
    inspector.open = true;
    var summary = document.createElement("summary");
    summary.textContent = PANEL.inspectorLabel;
    var picker = document.createElement("select");
    picker.setAttribute("aria-label", "Spezifikationseintrag");
    var fields = document.createElement("dl");
    fields.className = "discuss-fields";
    var badge = document.createElement("p");
    badge.className = "discuss-privacy";
    badge.textContent = PANEL.privacyBadge;
    inspector.appendChild(summary);
    inspector.appendChild(picker);
    inspector.appendChild(fields);
    inspector.appendChild(badge);

    var proposalBox = document.createElement("div");
    proposalBox.className = "discuss-proposal";
    proposalBox.hidden = true;
    var derive = document.createElement("button");
    derive.type = "button";
    derive.textContent = PANEL.deriveLabel;
    var diff = document.createElement("pre");
    diff.hidden = true;
    var submit = document.createElement("button");
    submit.type = "button";
    submit.textContent = PANEL.submitLabel;
    submit.disabled = true;
    var warning = document.createElement("p");
    warning.className = "discuss-warn";
    proposalBox.appendChild(derive);
    proposalBox.appendChild(diff);
    proposalBox.appendChild(submit);
    proposalBox.appendChild(warning);

    var note = document.createElement("p");
    note.className = "discuss-note";
    note.textContent = PANEL.authority;

    panel.appendChild(head);
    if (typeof window !== "undefined" && window.AiAccess && typeof window.AiAccess.chip === "function") {
      var accessRow = document.createElement("div");
      accessRow.className = "discuss-access";
      accessRow.appendChild(window.AiAccess.chip());
      panel.appendChild(accessRow);
    }
    panel.appendChild(thread);
    panel.appendChild(quick);
    panel.appendChild(reviewStart);
    panel.appendChild(compose);
    panel.appendChild(inspector);
    panel.appendChild(proposalBox);
    panel.appendChild(note);
    document.body.appendChild(panel);
    document.body.dataset.discussReady = "true";

    var state = { context: null, element: null, proposal: null, busy: false, messages: [], reviewMode: false, reviewSeed: null };

    function setOpen(open) {
      panel.hidden = !open;
      if (open) input.focus();
    }

    function renderInspector() {
      var context = state.context || packageContextFromFields({ found: false });
      fields.textContent = "";
      [
        ["Current Record ID", context.record_id],
        ["Universe", context.universe],
        ["Module", context.module],
        ["Requirement text", context.requirement_text],
        ["Parent IDs", (context.parent_ids || []).join(", ")],
        ["Cited references", (context.cited_references || []).map(function (item) {
          return item.id || item.document || item.href;
        }).filter(Boolean).join(", ")],
        ["Token count", String(context.token_count || 0)]
      ].forEach(function (pair) {
        fields.appendChild(field(pair[0], pair[1]));
      });
      badge.textContent = context.privacy_badge || PRIVACY_BADGE;
      if (context.redaction_count) badge.textContent += " · " + context.redaction_count + " geschwärzt";
      if (context.truncated) warning.textContent = "Der Diff basiert auf dem gekürzten Kontext, nicht auf dem vollständigen Datensatz.";
    }

    function selectArticle(article) {
      var nextId = (article && article.id) || "";
      if (threadResetNeeded(state.context && state.context.record_id, nextId)) {
        persist();
        thread.textContent = "";
        state.messages = [];
        state.proposal = null;
      }
      state.context = packageContextFromArticle(article, pageMeta());
      state.element = article || null;
      if (!state.proposal) {
        diff.hidden = true;
        submit.disabled = true;
      }
      proposalBox.hidden = false;
      renderInspector();
      if (state.context.record_id && !thread.childNodes.length) {
        try {
          var saved = JSON.parse(sessionStorage.getItem("ai-discuss:" + state.context.record_id) || "null");
          if (saved && saved.messages) restore(saved);
        } catch (error) { /* session storage is optional */ }
      }
    }

    function selectRecordId(recordId, nsxRoot) {
      var article = document.getElementById(recordId);
      if (article && article.matches && article.matches("article.rec")) {
        selectArticle(article);
      } else {
        var previousId = state.context && state.context.record_id;
        if (threadResetNeeded(previousId, recordId)) {
          persist();
          thread.textContent = "";
          state.messages = [];
          state.proposal = null;
        }
        var row = null;
        if (nsxRoot && nsxRoot.querySelectorAll) {
          Array.prototype.some.call(nsxRoot.querySelectorAll("[data-recs], [data-fns]"), function (candidate) {
            var ids = ((candidate.getAttribute("data-recs") || "") + " " +
              (candidate.getAttribute("data-fns") || "")).split(/\s+/);
            if (ids.indexOf(recordId) === -1) return false;
            row = candidate;
            return true;
          });
        }
        var meta = pageMeta();
        state.context = packageContextFromFields({
          recordId: recordId,
          universe: meta.universe,
          module: meta.module,
          requirementText: row ? (row.textContent || "").replace(/\s+/g, " ").trim() : "",
          found: true
        });
        state.element = row || nsxRoot || null;
        proposalBox.hidden = false;
        diff.hidden = true;
        submit.disabled = true;
        renderInspector();
      }
      var option = Array.prototype.find.call(picker.options || [], function (candidate) {
        return candidate.value === recordId;
      });
      if (!option) {
        option = document.createElement("option");
        option.value = recordId;
        option.textContent = recordId;
        picker.appendChild(option);
      }
      picker.value = recordId;
    }

    function fillPicker() {
      picker.textContent = "";
      var articles = document.querySelectorAll("article.rec, details.fold[id^='ai-']");
      if (!articles.length) {
        var option = document.createElement("option");
        option.value = "";
        option.textContent = "Kein Spezifikationseintrag auf dieser Seite";
        picker.appendChild(option);
        selectArticle(null);
        return;
      }
      Array.prototype.forEach.call(articles, function (article) {
        var option = document.createElement("option");
        option.value = article.id;
        var summary = article.querySelector ? article.querySelector("summary") : null;
        var label = (summary ? summary.textContent.replace(/\s+/g, " ").trim() : "") || article.id || "Eintrag";
        option.textContent = label;
        picker.appendChild(option);
      });
      var initial = currentArticle();
      if (initial && initial.id) picker.value = initial.id;
      selectArticle(initial);
    }

    function bubble(role, text) {
      var node = document.createElement("div");
      node.className = "discuss-bubble " + role;
      node.textContent = text;
      thread.appendChild(node);
      thread.scrollTop = thread.scrollHeight;
      return node;
    }

    function startReview(seed) {
      seed = seed || {};
      var opening = ratingReviewOpening(seed);
      if (opening) {
        seed = Object.assign({}, seed, { fragment: seed.fragment || opening.fragmentRef });
      }
      if (!seed.element && state.element) seed.element = state.element;
      state.reviewMode = true;
      state.reviewSeed = Object.assign({}, state.context || {}, seed);
      state.messages = [];
      state.proposal = null;
      thread.textContent = "";
      proposalBox.hidden = true;
      if (state.context) {
        state.context.review_mode = true;
        state.context.review_subject = seed.subject || seed.element_id || seed.fragment || seed.question_id ||
          state.context.record_id || "";
        state.context.review_action = seed.action || "comment";
        if (opening) {
          state.context.review_action = opening.context.review_action;
          state.context.review_subject = opening.fragment;
          state.context.rating_assessment = opening.context.rating_assessment;
          var openingText = opening.assistantText;
          var prev = state.context.requirement_text || "";
          if (prev.indexOf(openingText) < 0) state.context.requirement_text = (prev ? prev + "\n" : "") + openingText;
        }
      }
      mode.textContent = "Review";
      title.textContent = reviewText("start");
      setOpen(true);
      if (opening) {
        bubble("assistant", opening.assistantText);
        state.messages.push({ role: "assistant", at: new Date().toISOString(), text: opening.assistantText });
        input.value = "";
      } else {
        input.value = seed.question || reviewText("defaultQuestion");
      }
      input.focus();
      var access = typeof window !== "undefined" ? window.AiAccess : null;
      if (access && access.role) Promise.resolve(access.role()).then(function (role) {
        note.textContent = ["reviewer", "curator", "admin"].indexOf(role) === -1 ? reviewText("noRole") : PANEL.authority;
      });
    }

    function renderReviewVerdict(bubbleEl, verdict, provider, modelName) {
      if (!verdict || verdict.verdict !== "plausibel") {
        var hint = document.createElement("section");
        hint.className = "discuss-review-hint";
        var hintText = document.createElement("p");
        hintText.textContent = reviewText("invalidBlock");
        var feedback = document.createElement("button");
        feedback.type = "button";
        feedback.textContent = reviewText("feedbackAction");
        feedback.addEventListener("click", function () {
          if (typeof window === "undefined") return;
          window.dispatchEvent(new CustomEvent("autodocs:contribute", { detail: {
            open: true, seed: reviewFeedbackSeed(state.reviewSeed || state.context || {}, state.messages)
          } }));
        });
        hint.appendChild(hintText);
        hint.appendChild(feedback);
        bubbleEl.appendChild(hint);
        return;
      }
      var parsed = verdict;
      var card = document.createElement("section");
      card.className = "discuss-review-card";
      var heading = document.createElement("h3");
      heading.textContent = reviewText("propose") + " · " + parsed.verdict;
      var reason = document.createElement("p");
      reason.textContent = parsed.reason;
      var evidence = document.createElement("p");
      evidence.textContent = reviewText("evidence") + ": " + ((parsed.evidence || []).join(", ") || "—");
      var store = document.createElement("button");
      store.type = "button";
      store.textContent = reviewText("store");
      var status = document.createElement("p");
      status.setAttribute("role", "status");
      store.addEventListener("click", async function () {
        if (store.disabled) return;
        store.disabled = true;
        var access = typeof window !== "undefined" ? window.AiAccess : null;
        var role = access && access.role ? await access.role() : "user";
        var result = await storeReviewDraft({
          verdict: parsed, role: role, seed: state.reviewSeed || state.context || {}, messages: state.messages,
          provider: provider, model: modelName,
          core: typeof window !== "undefined" ? window.ContributionsCore : null,
          dialogProof: access && (access.dialogProof || (access.contributions && access.contributions.dialogProof))
            ? function (hash, value, model) {
              return (access.dialogProof || access.contributions.dialogProof)(hash, value, model);
            } : null
        });
        if (result.withoutProof) status.textContent = REVIEW_NO_PROOF_NOTE;
        else if (result.record && result.record.kind === "feedback") status.textContent = reviewText("noRole");
        else status.textContent = reviewText("saved");
        if (typeof window !== "undefined" && window.AutodocsContributions && window.AutodocsContributions.openDrawer) {
          window.AutodocsContributions.openDrawer("drafts");
        } else if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("autodocs:contribute", { detail: { open: true, seed: result.record } }));
        }
      });
      card.appendChild(heading);
      card.appendChild(reason);
      card.appendChild(evidence);
      card.appendChild(store);
      card.appendChild(status);
      bubbleEl.appendChild(card);
    }

    function persist() {
      if (!state.context || !state.context.record_id) return;
      try {
        sessionStorage.setItem("ai-discuss:" + state.context.record_id, JSON.stringify({
          messages: state.messages.slice(-40),
          proposal: state.proposal
        }));
      } catch (error) { /* keep the visible thread if storage is full */ }
    }

    function restore(saved) {
      state.messages = saved.messages || [];
      state.messages.forEach(function (item) {
        var restoredBubble = bubble(item.role, item.text);
        if (item.question_offer) renderQuestionOffer(restoredBubble, item.question_offer, item.provider, item.model);
      });
      if (saved.proposal) showProposal(saved.proposal);
    }

    function showProposal(proposal) {
      state.proposal = proposal;
      proposalBox.hidden = false;
      diff.hidden = false;
      diff.textContent = proposal.proposed_diff || "";
      submit.disabled = !proposal.proposal_id;
      if (proposal.diff_basis === "truncated-context") {
        warning.textContent = "Der Diff basiert auf dem gekürzten Kontext, nicht auf dem vollständigen Datensatz.";
      }
      persist();
    }

    function applyServerContext(context) {
      if (!context) return;
      state.context = context;
      renderInspector();
    }

    function isNetworkError(error) {
      return error instanceof TypeError || /Failed to fetch|NetworkError|Load failed|Unexpected token|JSON/i.test(String(error && error.message));
    }

    // Kleine Zeile unter der Antwort: welcher Zugang und welches Modell geantwortet haben.
    function addAnswerMeta(bubbleEl, text) {
      if (!text || !bubbleEl) return;
      var meta = document.createElement("div");
      meta.className = "discuss-answer-meta";
      meta.textContent = text;
      bubbleEl.appendChild(meta);
    }

    function renderQuestionOffer(bubbleEl, offer, provider, modelName) {
      if (!bubbleEl || !offer || offer.authority !== "proposal-only" || offer.dismissed) return;
      var card = document.createElement("section");
      card.className = "discuss-question-offer";
      card.setAttribute("aria-label", "Nicht belegte Annahme prüfen");
      var heading = document.createElement("h3");
      heading.textContent = "Nicht belegte Annahme prüfen";
      card.appendChild(heading);
      var facts = document.createElement("dl");
      [["Annahme", offer.assumption], ["Prüffrage", offer.question], ["Begründung", offer.rationale]].forEach(function (pair) {
        var dt = document.createElement("dt");
        var dd = document.createElement("dd");
        dt.textContent = pair[0];
        dd.textContent = pair[1] || "—";
        facts.appendChild(dt);
        facts.appendChild(dd);
      });
      card.appendChild(facts);
      var actions = document.createElement("div");
      actions.className = "discuss-question-actions";
      var propose = document.createElement("button");
      propose.type = "button";
      propose.textContent = "Als Spezifikationslücken-/Kontextfrage vorschlagen";
      var dismiss = document.createElement("button");
      dismiss.type = "button";
      dismiss.textContent = "Nicht jetzt";
      var status = document.createElement("p");
      status.setAttribute("role", "status");
      status.hidden = !offer.submitted;
      if (offer.submitted) {
        propose.disabled = true;
        status.textContent = "Vorschlag wurde bereits vorbereitet; er ist noch keine bestätigte Kontextfrage.";
      }
      propose.addEventListener("click", async function () {
        if (propose.disabled) return;
        var access = typeof window !== "undefined" ? window.AiAccess : null;
        var role = access && access.role ? await access.role() : "user";
        var contextAction = contextQuestionAction(role, offer, Object.assign({}, state.context || {}, {
            release: state.context && (state.context.viewed_release || state.context.guide_release || ""),
            universe: state.context && state.context.universe,
            element: state.element
          }));
        if (contextAction.route === "dialog") {
          startReview(contextAction.seed);
          return;
        }
        var contributions = typeof window !== "undefined" ? window.AutodocsContributions : null;
        if (!contributions || typeof contributions.addDraft !== "function") return;
        contributions.addDraft(contextAction.seed);
        offer.submitted = true;
        propose.disabled = true;
        status.textContent = reviewText("feedbackSaved");
        status.hidden = false;
        if (contributions.openDrawer) {
          contributions.openDrawer("drafts");
        }
        persist();
      });
      dismiss.addEventListener("click", function () {
        offer.dismissed = true;
        persist();
        card.remove();
      });
      actions.appendChild(propose);
      actions.appendChild(dismiss);
      card.appendChild(actions);
      card.appendChild(status);
      bubbleEl.appendChild(card);
    }

    async function postDiscuss(payload) {
      var response = await fetch(localApi("/api/discuss"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      var data = await response.json();
      if (!response.ok || !data.ok) {
        var error = new Error((data && data.error) || "discuss-failed");
        error.payload = data;
        throw error;
      }
      mode.textContent = "Live";
      applyServerContext(data.context);
      return data;
    }

    async function send(message) {
      var text = String(message || input.value || "").trim();
      if (!text || state.busy) return;
      state.busy = true;
      sendButton.disabled = true;
      input.value = "";
      bubble("user", text);
      state.messages.push({ role: "user", at: new Date().toISOString(), text: text });

      var assistantBubble = bubble("assistant pending", "");
      var hzBadge = document.createElement("span");
      hzBadge.className = "discuss-hz-badge";
      hzBadge.style.cssText = "display:inline-block; font-size:0.7em; background:#059669; color:#fff; border-radius:3px; padding:1px 5px; margin-right:6px; font-weight:700; font-variant-numeric:tabular-nums;";
      hzBadge.textContent = "Live";
      var streamTextEl = document.createElement("span");
      streamTextEl.className = "discuss-stream-text";
      streamTextEl.textContent = "Verbinde mit KI-Backend…";
      assistantBubble.appendChild(hzBadge);
      assistantBubble.appendChild(streamTextEl);

      var answer = null;
      var accumulated = "";
      var updateCount = 0;
      var tStart = performance.now();
      var failure = null;

      function showFailure(msg) {
        failure = msg;
        assistantBubble.classList.remove("pending");
        assistantBubble.classList.add("error");
        hzBadge.style.display = "none";
        streamTextEl.textContent = "⚠️ Keine KI-Antwort: " + msg;
      }

      // Route: eigener Schlüssel (BYOK, direkt beim Anbieter), lokale CLI über /api/discuss
      // oder – ohne Anmeldung/Modell – eine Einladungskarte statt eines Fehlers.
      var access = typeof window !== "undefined" ? window.AiAccess : null;
      var aiRoute = access ? await access.route() : { kind: "local" };
      if (aiRoute.kind === "none") {
        assistantBubble.classList.remove("pending");
        assistantBubble.textContent = "";
        assistantBubble.appendChild(access.gate(aiRoute.reason));
        state.messages.pop();
        input.value = text;
        state.busy = false;
        sendButton.disabled = false;
        return;
      }
      if (aiRoute.kind === "byok") {
        hzBadge.textContent = access.routeLabel(aiRoute);
        streamTextEl.textContent = "KI überlegt…";
        try {
          answer = await access.discuss({
            route: aiRoute,
            message: text,
            context: state.context,
            review: state.reviewMode,
            onDelta: function (delta, all) {
              accumulated = all;
              streamTextEl.textContent = all;
              assistantBubble.classList.remove("pending");
            },
            // Gemini-Abo ohne Streaming: „Wartet auf Läufer …“ / „Modell denkt …“ mit Wartezeit.
            onStatus: function (status) { streamTextEl.textContent = status; }
          });
          streamTextEl.textContent = answer.reply;
          assistantBubble.classList.remove("pending");
          hzBadge.style.display = "none";
          mode.textContent = aiRoute.provider === "abo" ? "Gemini-Abo" : aiRoute.provider === "project" ? "Projektkontingent" : "Eigener Schlüssel";
          addAnswerMeta(assistantBubble, access.answerLabel(answer, aiRoute));
        } catch (error) {
          mode.textContent = "Fehler";
          showFailure(String((error && error.message) || error));
          answer = null;
        }
      } else try {
        var response = await fetch(localApi("/api/discuss"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "text/event-stream"
          },
          body: JSON.stringify({
            action: "chat",
            stream: true,
            record_id: state.context && state.context.record_id,
            message: text,
            context: state.context,
            review: state.reviewMode,
            provider: aiRoute.cli || undefined,
            // Ausweich-CLIs aus „Dein KI-Zugang“: nur bei erschöpftem Kontingent oder nicht erreichbarer CLI.
            fallback: aiRoute.fallback || undefined
          })
        });

        if (!response.ok) {
          var errText = "HTTP " + response.status;
          try { var errJson = await response.json(); if (errJson && errJson.error) errText += " – " + errJson.error; } catch (e) { /* not json */ }
          throw new Error(errText);
        }

        var contentType = response.headers.get("Content-Type") || "";
        if (contentType.includes("text/event-stream") && response.body && response.body.getReader) {
          var reader = response.body.getReader();
          var decoder = new TextDecoder("utf-8");
          var buffer = "";

          while (true) {
            var res = await reader.read();
            if (res.done) break;
            buffer += decoder.decode(res.value, { stream: true });
            var lines = buffer.split("\n");
            buffer = lines.pop();

            for (var i = 0; i < lines.length; i++) {
              var line = lines[i].trim();
              if (!line.startsWith("data: ")) continue;
              var jsonStr = line.slice(6).trim();
              if (!jsonStr) continue;
              var ev = null;
              try { ev = JSON.parse(jsonStr); } catch (e) { ev = null; }
              if (!ev) continue;
              updateCount++;
              var elapsedSec = ((performance.now() - tStart) / 1000).toFixed(1);
              var currentHz = (updateCount / Math.max(0.1, (performance.now() - tStart) / 1000)).toFixed(1);
              hzBadge.textContent = "Live " + currentHz + " Hz";

              if (ev.event === "delta") {
                accumulated += (ev.delta || "");
                streamTextEl.textContent = accumulated;
                assistantBubble.classList.remove("pending");
              } else if (ev.event === "fallback" && !accumulated) {
                streamTextEl.textContent = access && access.fallbackText ? access.fallbackText(ev) : (ev.to_name || ev.to || "") + " …";
              } else if (ev.event === "thinking" && !accumulated) {
                streamTextEl.textContent = "Denkvorgang läuft… (" + elapsedSec + " s)";
              } else if ((ev.event === "tick" || ev.event === "start") && !accumulated) {
                streamTextEl.textContent = "KI überlegt… (" + elapsedSec + " s)";
              } else if (ev.event === "complete") {
                if (ev.ok === false) throw new Error(ev.error || "Modell lieferte keine Antwort.");
                answer = ev;
                accumulated = ev.reply || accumulated;
                streamTextEl.textContent = accumulated;
                assistantBubble.classList.remove("pending");
                hzBadge.style.display = "none";
              } else if (ev.event === "error") {
                throw new Error(ev.error || "Der KI-Agent hat einen Fehler gemeldet.");
              }
            }
          }
          if (!answer) throw new Error("Verbindung beendet, bevor das Modell eine Antwort geliefert hat.");
          mode.textContent = "Live";
        } else {
          var data = await response.json();
          if (!data || data.ok === false || !data.reply) throw new Error((data && data.error) || "Leere Antwort vom Server.");
          answer = data;
          streamTextEl.textContent = answer.reply;
          assistantBubble.classList.remove("pending");
          hzBadge.style.display = "none";
          mode.textContent = "Live";
        }
      } catch (error) {
        var isOffline = error instanceof TypeError || /Failed to fetch|NetworkError|Load failed/i.test(String(error && error.message));
        mode.textContent = isOffline ? "Offline" : "Fehler";
        showFailure(isOffline
          ? "Kein lokales KI-Backend erreichbar. Die Diskussion benötigt den lokalen Server (_src/serve.py); auf der statischen Website ist sie nicht verfügbar."
          : String((error && error.message) || error));
        answer = null;
      }

      if (!failure && answer && aiRoute.kind !== "byok" && access) addAnswerMeta(assistantBubble, access.answerLabel(answer, aiRoute));
      if (!failure && answer && answer.question_offer) {
        renderQuestionOffer(assistantBubble, answer.question_offer, answer.provider, answer.model);
      }
      var messageEntry = failure ? {
        role: "assistant error",
        at: new Date().toISOString(),
        text: "⚠️ Keine KI-Antwort: " + failure,
        suggestion: null,
        rationale: ""
      } : {
        role: "assistant",
        at: new Date().toISOString(),
        text: (answer && answer.reply) || accumulated || "",
        suggestion: (answer && answer.suggestion) || null,
        rationale: (answer && answer.rationale) || "",
        question_offer: (answer && answer.question_offer) || null,
        provider: (answer && answer.provider) || "",
        model: (answer && answer.model) || ""
      };
      state.messages.push(messageEntry);
      if (!failure && state.reviewMode) {
        var reviewVerdict = answer && answer.review_verdict;
        if (!reviewVerdict && access && access._extractReviewVerdict) {
          reviewVerdict = access._extractReviewVerdict(messageEntry.text);
        }
        renderReviewVerdict(assistantBubble, reviewVerdict, messageEntry.provider, messageEntry.model);
      }
      persist();
      state.busy = false;
      sendButton.disabled = false;
    }

    close.addEventListener("click", function () { setOpen(false); });
    dock.addEventListener("click", function () {
      if (panel.dataset.dock === "inline") {
        document.body.appendChild(panel);
      }
      var order = ["float", "right", "left"];
      var current = panel.dataset.dock === "inline" ? "float" : panel.dataset.dock;
      var next = order[(order.indexOf(current) + 1) % order.length];
      panel.dataset.dock = next;
      try { sessionStorage.setItem("ai-discuss-dock", next); } catch (error) { /* ignore */ }
    });
    compose.addEventListener("submit", function (event) {
      event.preventDefault();
      send();
    });
    input.addEventListener("keydown", function (event) {
      if (shouldSubmitMessage(event)) {
        event.preventDefault();
        send();
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !panel.hidden && !questionDialogIsOpen(document)) setOpen(false);
    });
    picker.addEventListener("change", function () {
      selectArticle(document.getElementById(picker.value));
    });
    reviewStart.addEventListener("click", function () { startReview({ action: "comment" }); });
    derive.addEventListener("click", function () { startReview({ action: "proposal" }); });
    submit.addEventListener("click", function () { startReview({ action: "proposal" }); });
    window.addEventListener("autodocs:review-dialog", function (event) {
      startReview((event && event.detail && (event.detail.seed || event.detail)) || {});
    });
    window.addEventListener("aiaccess-change", function (event) {
      reviewStart.hidden = !signedInUser(event && event.detail);
    });
    document.addEventListener("click", async function (event) {
      var refresh = event.target && event.target.closest ? event.target.closest("[data-guide-refresh]") : null;
      if (refresh) {
        event.preventDefault();
        var ctx = guideRefreshContext(refresh);
        var note = document.getElementById("guide-refresh-live");
        if (!note) {
          note = document.createElement("p");
          note.id = "guide-refresh-live";
          note.setAttribute("role", "status");
          refresh.insertAdjacentElement("afterend", note);
        }
        var access = window.AiAccess;
        var snap = access && access.snapshot ? access.snapshot() : null;
        note.textContent = "";
        if (!signedInUser(snap)) {
          note.textContent = reviewText("signIn") + " ";
          var signIn = document.createElement("button");
          signIn.type = "button";
          signIn.textContent = reviewText("signInAction");
          signIn.addEventListener("click", function () { if (access && access.open) access.open("signin"); });
          note.appendChild(signIn);
          return;
        }
        var role = access && access.role ? await access.role() : "user";
        if (["reviewer", "curator", "admin"].indexOf(role) === -1) {
          note.textContent = reviewText("requestRole") + " ";
          var requestRole = document.createElement("button");
          requestRole.type = "button";
          requestRole.textContent = reviewText("requestRole");
          requestRole.addEventListener("click", function () {
            window.dispatchEvent(new CustomEvent("autodocs:request-role", { detail: { kind: "reviewer" } }));
          });
          note.appendChild(requestRole);
          return;
        }
        startReview({ action: "guide_refresh", record_id: ctx.recordId, element_id: ctx.recordId,
          universe: ctx.universe, release: releaseFromLocation(location.search, location.hash) || ctx.currentRelease || ctx.guideRelease,
          guide_id: ctx.guideId, question: reviewText("guideQuestion") });
        return;
      }
      var trigger = event.target && event.target.closest ? event.target.closest("[data-open-discuss]") : null;
      if (trigger) {
        event.preventDefault();
        state.reviewMode = false;
        state.reviewSeed = null;
        title.textContent = PANEL.title;
        mode.textContent = "Live";
        note.textContent = PANEL.authority;
        if (state.context) {
          delete state.context.review_mode;
          delete state.context.review_subject;
          delete state.context.review_action;
        }
        var recId = trigger.getAttribute("data-open-discuss");
        var nsxRoot = trigger.closest("section.nsx") || document.querySelector("section.nsx[data-discuss-record-id]");
        var selectedRecordId = nsxRoot && nsxRoot.getAttribute("data-discuss-record-id");
        var contextRecordId = preferredContextRecordId(selectedRecordId, recId);
        // Kopfzeile des Guides (.ai-guide-head): das Panel öffnet direkt darunter, nicht in der Zeile
        var actions = trigger.closest(".ai-guide-head") || trigger.closest(".ai-commentary-actions") || trigger.parentElement;
        var isCurrentInline = (panel.dataset.dock === "inline" && panel.previousElementSibling === actions);
        if (isCurrentInline && !panel.hidden) {
          setOpen(false);
          return;
        }
        if (actions && actions.parentNode) {
          actions.parentNode.insertBefore(panel, actions.nextSibling);
          panel.dataset.dock = "inline";
        }
        if (selectedRecordId) {
          selectRecordId(contextRecordId, nsxRoot);
        } else if (contextRecordId && document.getElementById(contextRecordId)) {
          selectArticle(document.getElementById(contextRecordId));
          picker.value = contextRecordId;
        }
        setOpen(true);
        try { panel.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) { /* ignore */ }
      }
    });
    window.addEventListener("hashchange", fillPicker);
    fillPicker();
    try { sessionStorage.removeItem("guide-refresh-plan"); } catch (error) { /* ignore */ }
  }

  return {
    PRIVACY_BADGE: PRIVACY_BADGE,
    QUICK_PROMPTS: QUICK_PROMPTS,
    PANEL: PANEL,
    GUIDE_RELEASES: GUIDE_RELEASES,
    FALLBACK_GUIDE_RELEASES: FALLBACK_GUIDE_RELEASES,
    estimateTokens: estimateTokens,
    redactSecrets: redactSecrets,
    packageContextFromFields: packageContextFromFields,
    packageContextFromArticle: packageContextFromArticle,
    contextualReply: contextualReply,
    suggestionFor: suggestionFor,
    buildProposal: buildProposal,
    submissionResult: submissionResult,
    panelContract: panelContract,
    threadResetNeeded: threadResetNeeded,
    shouldSubmitMessage: shouldSubmitMessage,
    preferredContextRecordId: preferredContextRecordId,
    releaseFromLocation: releaseFromLocation,
    normalizeReleaseList: normalizeReleaseList,
    universeReleases: universeReleases,
    pageUniverse: pageUniverse,
    canonicalRelease: canonicalRelease,
    releaseFamily: releaseFamily,
    compareKnownReleases: compareKnownReleases,
    guideRefreshPlan: guideRefreshPlan,
    reviewTranscript: reviewTranscript,
    reviewFeedbackSeed: reviewFeedbackSeed,
    contextQuestionAction: contextQuestionAction,
    buildReviewRecord: buildReviewRecord,
    storeReviewDraft: storeReviewDraft,
    reviewText: reviewText,
    ratingReviewOpening: ratingReviewOpening,
    REVIEW_TRANSCRIPT_LIMIT: REVIEW_TRANSCRIPT_LIMIT,
    REVIEW_NO_PROOF_NOTE: REVIEW_NO_PROOF_NOTE,
    questionFeedbackRecord: questionFeedbackRecord,
    questionProposalReceiptMessage: questionProposalReceiptMessage,
    openQuestionProposalDialog: openQuestionProposalDialog,
    closeQuestionProposalDialog: closeQuestionProposalDialog,
    init: init
  };
});
