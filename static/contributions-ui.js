/* contributions-ui.js — drawer and draft composer for contribution@1 (CONCEPT-0065 AP3). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      typeof globalThis !== "undefined" ? globalThis : root,
      require("./contributions-core.js"),
      require("./contributions-i18n.js")
    );
  } else {
    root.AutodocsContributions = factory(root, root.ContributionsCore, root.ContributionsI18n);
  }
})(typeof self !== "undefined" ? self : this, function (root, core, i18n) {
  "use strict";

  var DRAFT = "entwurf";
  var FEEDBACK_ACTIONS = ["hinweis", "fehler", "wunsch"];
  var GUIDE_ACTIONS = ["invalidate_ai_text", "guide_refresh", "set_anchor", "variant_preference"];
  var REQUIREMENT_ACTIONS = ["correct_wording"];
  var QUESTION_ACTIONS = ["answer_question", "dismiss_question"];
  // Ergebnisse einer Antwort je Fragenart wie die Antwortleiste (versions-explorer.js qaOutcomes) und
  // lib_questions.OUTCOMES ohne rejected (Review-Ergebnis); Lücke und Unklar teilen sich eine Liste.
  var QUESTION_OUTCOMES = {
    assumption: ["confirmed", "refuted", "partially_confirmed"],
    contradiction: ["a_valid", "b_valid", "both_valid_difference_explained", "neither_valid"],
    gap: ["answered", "not_an_issue"]
  };
  var RECORD_KEYS = ["schema", "id", "kind", "action", "subject", "seen", "body", "dialog", "author", "supersedes", "notify", "receipt", "created_at", "client"];
  // contribution@1 subject keys; display-only values belong to the store entry.
  var SUBJECT_KEYS = ["universe", "release", "view", "element_id", "fragment", "question_id", "snippet_id", "page", "topic", "pair", "question_ids"];
  var store = core ? core.createStore(
    typeof window !== "undefined" && window.localStorage ? window.localStorage : null,
    { isRelease: pageKnownRelease }
  ) : null;
  var drawer = null;
  var activeTab = "contributions";
  var lastFocus = null;
  var composerState = null;
  var currentRole = "anonymous";
  var ready = false;

  function t(key, vars) {
    return i18n && typeof i18n.t === "function" ? i18n.t(key, vars) : key;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function own(obj, key) {
    return obj != null && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function merge(target, source) {
    var key;
    target = target || {};
    source = source || {};
    for (key in source) if (own(source, key)) target[key] = clone(source[key]);
    return target;
  }

  // Ein Feld, das schon einen Wert trägt, bleibt; sonst übernimmt es value, sofern value gesetzt ist.
  function fillMissing(target, key, value) {
    if (!target[key] && value) target[key] = value;
  }

  function attr(element, name) {
    if (!element || typeof element.getAttribute !== "function") return "";
    var value = element.getAttribute(name);
    return value == null ? "" : String(value);
  }

  function parseObject(value) {
    if (!value || typeof value === "object") return value && typeof value === "object" ? clone(value) : null;
    try {
      var parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function isoNow(value) {
    if (typeof value === "string" && value) return value;
    if (value && typeof value.toISOString === "function") return value.toISOString();
    return new Date().toISOString();
  }

  function newContributionId() {
    if (core && typeof core.newId === "function") return core.newId();
    var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
    var value = "cb_", i;
    for (i = 0; i < 19; i++) value += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    return value;
  }

  function kindsForRole(role) {
    if (role === "curator" || role === "admin") return ["feedback", "kuratierung"];
    return ["feedback"];
  }

  function subjectType(seed) {
    seed = seed || {};
    var element = seed.element;
    var value = seed.subjectType || attr(element, "data-subject-type");
    if (value) return String(value).toLowerCase();
    if (seed.subject && (seed.subject.fragment || seed.subject.pair)) return "guide";
    if (seed.variant && (seed.variant.guide || seed.variant.guide_id || seed.variant.direct_sha256 || seed.variant.hashes)) return "guide";
    if (seed.subject && seed.subject.question_id) return "question";
    if (seed.subject && seed.subject.element_id) return "requirement";
    return "entry";
  }

  function actionsFor(kind, seed) {
    var type;
    if (kind === "feedback") return FEEDBACK_ACTIONS.slice();
    if (kind !== "kuratierung") return [];
    if (seed.action === "confirm" || seed.action === "revert") return [seed.action];
    type = subjectType(seed);
    if (type === "guide" || type === "fragment" || type === "section") return GUIDE_ACTIONS.slice();
    if (type === "requirement" || type === "record") return REQUIREMENT_ACTIONS.slice();
    if (type === "question") return QUESTION_ACTIONS.slice();
    if (type === "deferred" || seed.action === "confirm") return ["confirm"];
    return [];
  }

  function universeName(value) {
    if (value === "adaptive" || value === "classic" || value === "foundation") return t("universe." + value);
    return String(value || "");
  }

  function chipText(subject) {
    subject = subject || {};
    return universeName(subject.universe) + " · " + String(subject.release || "") + " · " + t("chip.view") + " " + String(subject.view == null ? 0 : subject.view);
  }

  function pathUniverse(pathname, configured) {
    var path = String(pathname || "").toLowerCase();
    if (configured === "adaptive" || configured === "classic" || configured === "foundation") return configured;
    if (/(^|\/)classic(\/|$)/.test(path)) return "classic";
    if (/(^|\/)foundation(\/|$)/.test(path)) return "foundation";
    return "adaptive";
  }

  function newestRelease(universe, cfg) {
    var node, releases;
    if (typeof document !== "undefined") {
      node = document.querySelector("#nav-release [data-release][aria-current], #nav-release [data-release].is-active");
      if (!node) node = document.querySelector("#nav-release [data-release], [data-release-menu] [data-release]");
      if (node) return attr(node, "data-release") || String(node.textContent || "").replace(/^\s+|\s+$/g, "");
    }
    releases = cfg && cfg.u && cfg.u[universe] && cfg.u[universe].r;
    return releases && releases.length ? String(releases[0]) : "";
  }

  function revisionValue() {
    var meta;
    if (root.__autodocsRevision) return String(root.__autodocsRevision);
    if (typeof document !== "undefined") {
      meta = document.querySelector('meta[name="site-revision"], meta[name="autodocs-revision"]');
      if (meta) return attr(meta, "content");
      if (document.documentElement) return attr(document.documentElement, "data-site-revision");
    }
    return "unknown";
  }

  function identityContext() {
    var access = root.AiAccess;
    var snapshot = access && typeof access.snapshot === "function" ? access.snapshot() : {};
    var user = snapshot && snapshot.user;
    var provider = "", i, data;
    if (user) {
      provider = String(user.providerId || user.provider || "").toLowerCase();
      data = user.providerData;
      if (!provider && data && typeof data.length === "number") {
        for (i = 0; i < data.length; i++) provider += " " + String((data[i] && data[i].providerId) || "").toLowerCase();
      }
    }
    var github = provider.indexOf("github") !== -1;
    return {
      signedIn: !!user,
      channel_identity: user ? (github ? "github" : "firebase") : "anonymous",
      provider: provider,
      email: user && user.email ? String(user.email) : "",
      emailVerified: !!(user && user.emailVerified === true),
      notify: !!(user && user.email && user.emailVerified === true && !github)
    };
  }

  function releaseChecker(universe, release, cfg) {
    return function (candidateUniverse, candidateRelease) {
      var list;
      if (root.ReleaseAxis && typeof root.ReleaseAxis.resolve === "function" && typeof root.ReleaseAxis.chain === "function") {
        try {
          var platform = { adaptive: "AP", classic: "CP", foundation: "FO" }[candidateUniverse];
          var row = root.ReleaseAxis.resolve(candidateRelease);
          return !!row && root.ReleaseAxis.chain(platform).indexOf(row.key) !== -1;
        } catch (err) { return false; }
      }
      list = cfg && cfg.u && cfg.u[candidateUniverse] && cfg.u[candidateUniverse].r;
      if (list && list.length) return list.indexOf(candidateRelease) !== -1;
      return candidateUniverse === universe && candidateRelease === release;
    };
  }

  function pageKnownRelease(candidateUniverse, candidateRelease) {
    var cfg = root.__autodocsRelease || {};
    var loc = root.location || { pathname: "" };
    var universe = pathUniverse(loc.pathname, cfg.page);
    return releaseChecker(universe, newestRelease(universe, cfg), cfg)(candidateUniverse, candidateRelease);
  }

  function pageContext(seed) {
    var cfg = root.__autodocsRelease || {};
    var loc = root.location || { pathname: "", search: "", hash: "" };
    var releaseCore = root.AutodocsReleaseCore;
    var universe = pathUniverse(loc.pathname, cfg.page);
    var release = releaseCore && typeof releaseCore.releaseOf === "function"
      ? releaseCore.releaseOf(loc.search, loc.hash) : "";
    if (!release) release = newestRelease(universe, cfg);
    var view = releaseCore && typeof releaseCore.viewOf === "function"
      ? releaseCore.viewOf(loc.search, loc.hash) : null;
    if (view == null && root.AutodocsViews && typeof root.AutodocsViews.view === "number") view = root.AutodocsViews.view;
    if (view == null) view = 0;
    var identity = identityContext();
    var page = String(loc.pathname || "").replace(/^\/+/, "");
    var selection = "";
    try { selection = root.getSelection ? String(root.getSelection() || "").replace(/^\s+|\s+$/g, "") : ""; } catch (err) { selection = ""; }
    return {
      universe: universe,
      release: release,
      view: view,
      page: page,
      title: typeof document !== "undefined" ? document.title : "",
      selection: selection,
      lang: typeof document !== "undefined" && document.documentElement ? (document.documentElement.lang || "de") : "de",
      role: currentRole,
      channel_identity: identity.channel_identity,
      identity: identity,
      notify: identity.notify,
      contact: identity.notify ? identity.email : "",
      revision: revisionValue(),
      isRelease: pageKnownRelease,
      seed: seed || {}
    };
  }

  function textFingerprint(element) {
    var node = element, raw, container;
    if (!node) return null;
    raw = attr(node, "data-text-fp");
    if (!raw && typeof node.closest === "function") {
      node = node.closest(".reqtext[data-text-fp]") || node.closest("[data-text-fp]");
      raw = attr(node, "data-text-fp");
    }
    if (!raw && element && typeof element.querySelector === "function") {
      node = element.querySelector(".reqtext[data-text-fp], [data-text-fp]");
      raw = attr(node, "data-text-fp");
    }
    if (!raw && element && typeof element.closest === "function") {
      container = element.closest("article, section, .rec, [data-requirement]");
      if (container && typeof container.querySelector === "function") {
        node = container.querySelector(".reqtext[data-text-fp], [data-text-fp]");
        raw = attr(node, "data-text-fp");
      }
    }
    return parseObject(raw);
  }

  function elementFragment(element, context) {
    var owner = element && typeof element.closest === "function"
      ? element.closest("[data-fragment-id], [data-fragment-stand]") : null;
    var raw = attr(element, "data-fragment-id") || attr(element, "data-fragment-stand") ||
      attr(owner, "data-fragment-id") || attr(owner, "data-fragment-stand");
    var parsed = parseObject(raw);
    if (parsed) return parsed;
    if (!raw) return null;
    var match = /^([^/]+)\/([^/]+)\/([^/.]+)\.([^@]+)@(.+)$/.exec(raw);
    if (match) return { kind: match[1], slug: match[2], guide: match[3], lang: match[4], release: match[5] };
    return { id: raw, lang: context.lang, release: context.release };
  }

  function variantInfo(seed, context) {
    seed = seed || {};
    context = context || {};
    var element = seed.element || context.element;
    var rawContext = attr(element, "data-ai-variant-context");
    var parsedContext = parseObject(rawContext);
    var variant = merge({}, parsedContext);
    variant = merge(variant, parseObject(seed.variant));
    var box = element && typeof element.closest === "function"
      ? (element.closest(".ai-variants") || element.closest("[data-ai-guide-id]")) : null;
    var pane = element && typeof element.closest === "function" ? element.closest(".ai-variant") : null;
    var badge = (element && typeof element.closest === "function" && element.closest("[data-hash-direct]")) ||
      (pane && typeof pane.querySelector === "function" && pane.querySelector("[data-hash-direct]")) ||
      (box && typeof box.querySelector === "function" && box.querySelector("[data-hash-direct]")) || null;
    var subject = seed.subject || {};
    var pair = subject.pair || {};
    var fragment = subject.fragment || elementFragment(element, context) || {};
    var body = seed.body || {};
    var hashes = variant.hashes || {};
    var direct = variant.direct_sha256 || hashes.direct_sha256 || hashes.direct || variant.direct ||
      pair.direct_sha256 || attr(element, "data-hash-direct") || attr(badge, "data-hash-direct") ||
      attr(box, "data-hash-direct") || "";
    var translated = variant.translated_sha256 || hashes.translated_sha256 || hashes.translated || variant.translated ||
      pair.translated_sha256 || attr(element, "data-hash-translated") || attr(badge, "data-hash-translated") ||
      attr(box, "data-hash-translated") || "";
    var guide = variant.guide || variant.guide_id || attr(element, "data-ai-guide-id") ||
      attr(badge, "data-ai-guide-id") || attr(box, "data-ai-guide-id") || "";
    if (!guide && fragment && typeof fragment === "object") {
      if (fragment.guide && fragment.guide !== "user" && fragment.guide !== "impl") guide = fragment.guide;
      else if (fragment.kind && fragment.slug) guide = fragment.kind + "/" + fragment.slug;
      else guide = fragment.guide || fragment.slug || "";
    }
    var lang = variant.lang || attr(element, "data-ai-lang") || attr(badge, "data-ai-lang") ||
      attr(box, "data-ai-lang") || (fragment && fragment.lang) || attr(element, "lang") ||
      attr(element, "data-lang") || (seed.seen && seed.seen.lang) || context.lang || "";
    var side = body.side || body.preferred || variant.side || variant.preferred ||
      (rawContext === "direct" || rawContext === "translated" ? rawContext : "") ||
      attr(badge, "data-ai-variant-default") || attr(box, "data-ai-variant-default") || "";
    var hasHashes = /^[0-9a-f]{64}$/.test(String(direct)) && /^[0-9a-f]{64}$/.test(String(translated));
    return {
      guide: String(guide || ""),
      lang: String(lang || ""),
      direct_sha256: String(direct || ""),
      translated_sha256: String(translated || ""),
      side: side === "direct" || side === "translated" ? side : "",
      available: !!(hasHashes && guide && lang)
    };
  }

  function semanticErrors(record) {
    var body = record.body || {}, errors = [];
    if (record.kind === "feedback" && FEEDBACK_ACTIONS.indexOf(record.action) !== -1 && !body.text) {
      errors.push("body.text:required");
    }
    if (record.action === "correct_wording") {
      if (!body.proposal) errors.push("body.proposal:required");
      if (!body.rationale) errors.push("body.rationale:required");
    }
    if (record.action === "invalidate_ai_text" && !body.rationale) errors.push("body.rationale:required");
    if (record.action === "answer_question" && !body.outcome) errors.push("body.outcome:required");
    return errors;
  }

  // Sicht und Bezug des Gegenstands aus Seite und Element, soweit der Anstoß sie nicht schon trägt
  // (recordFromSeed und reviewSeed).
  function fillSubject(subject, element, context) {
    subject.universe = subject.universe || context.universe;
    subject.release = subject.release || context.release;
    if (subject.view == null) subject.view = context.view == null ? 0 : context.view;
    fillMissing(subject, "page", context.page);
    fillMissing(subject, "element_id", attr(element, "data-target-id"));
    fillMissing(subject, "question_id", attr(element, "data-question-id"));
    fillMissing(subject, "snippet_id", attr(element, "data-snippet-id"));
    fillMissing(subject, "fragment", elementFragment(element, context));
  }

  function recordFromSeed(seed, context) {
    if (!core) throw new Error("ContributionsCore unavailable");
    seed = seed || {};
    context = context || {};
    var element = seed.element || context.element;
    var rawSubject = merge({}, seed.subject);
    var subject = {};
    var seen = merge({}, seed.seen);
    var subjectKey;

    for (subjectKey in rawSubject) {
      if (own(rawSubject, subjectKey) && SUBJECT_KEYS.indexOf(subjectKey) !== -1) {
        subject[subjectKey] = clone(rawSubject[subjectKey]);
      }
    }

    fillSubject(subject, element, context);

    fillMissing(seen, "text_fp", textFingerprint(element));
    fillMissing(seen, "fragment_sha256", attr(element, "data-fragment-sha"));
    fillMissing(seen, "content_hash", attr(element, "data-content-hash"));
    fillMissing(seen, "version_id", attr(element, "data-version-id"));
    fillMissing(seen, "lang", attr(element, "lang") || attr(element, "data-lang") || context.lang);
    fillMissing(seen, "variant_context", attr(element, "data-ai-variant-context"));
    fillMissing(seen, "variant_context_label", attr(element, "data-ai-variant-context-label"));
    fillMissing(seen, "selection", context.selection);
    if (!seen.at) seen.at = isoNow(context.now);

    var body = merge({}, seed.body);
    var action = seed.action || "hinweis";
    if (action === "variant_preference") {
      var vInfo = variantInfo(seed, context);
      if (vInfo.guide || vInfo.lang || subject.fragment) {
        var frag = subject.fragment && typeof subject.fragment === "object" ? clone(subject.fragment) : {};
        frag.kind = "guide";
        if (vInfo.guide) frag.guide = vInfo.guide;
        fillMissing(frag, "lang", vInfo.lang);
        fillMissing(frag, "release", subject.release);
        subject.fragment = frag;
      }
      if (!subject.pair && (vInfo.direct_sha256 || vInfo.translated_sha256)) {
        subject.pair = { direct_sha256: vInfo.direct_sha256, translated_sha256: vInfo.translated_sha256 };
      }
      fillMissing(body, "side", vInfo.side);
      if (!seen.fragment_sha256 && !seen.text_fp && subject.pair) {
        seen.fragment_sha256 = (body.side === "translated"
          ? subject.pair.translated_sha256 : subject.pair.direct_sha256) || subject.pair.direct_sha256;
      }
    }
    var author = merge({}, seed.author);
    if (!author.channel_identity) author.channel_identity = context.channel_identity || "anonymous";
    fillMissing(author, "role_claimed", context.role);
    var record = {
      schema: "contribution@1",
      id: seed.id || newContributionId(),
      kind: seed.kind || "feedback",
      action: seed.action || "hinweis",
      subject: subject,
      seen: seen,
      body: body,
      author: author,
      notify: own(seed, "notify") ? clone(seed.notify) : { email: !!context.notify },
      created_at: seed.created_at || isoNow(context.now),
      client: seed.client || "autodocs-web/" + String(context.revision || "unknown")
    };
    if (seed.dialog) record.dialog = clone(seed.dialog);
    if (seed.supersedes) record.supersedes = seed.supersedes;
    if (seed.receipt) record.receipt = seed.receipt;
    record = core.normalize(record);
    var errors = semanticErrors(record).concat(core.validate(record, {
      axis: context.axis || root.ReleaseAxis,
      isRelease: context.isRelease
    }));
    if (errors.length) {
      var err = new Error("invalid_record");
      err.code = "invalid_record";
      err.errors = errors.filter(function (code, index, all) { return all.indexOf(code) === index; });
      throw err;
    }
    return record;
  }

  function reviewSeed(seed) {
    var out = cloneSeed(seed || {}), context = pageContext(out), element = out.element;
    var subject = merge({}, out.subject);
    fillSubject(subject, element, context);
    out.subject = subject;
    return out;
  }

  function event(name, detail) {
    var ev;
    if (!root || typeof root.dispatchEvent !== "function") return;
    try { ev = new CustomEvent(name, { detail: detail }); }
    catch (err) {
      if (typeof document === "undefined" || !document.createEvent) return;
      ev = document.createEvent("CustomEvent");
      ev.initCustomEvent(name, false, false, detail);
    }
    root.dispatchEvent(ev);
  }

  function counts() {
    var entries = store ? store.list() : [];
    var drafts = 0, submitted = 0, i;
    for (i = 0; i < entries.length; i++) {
      if (entries[i].state === DRAFT) drafts += 1;
      else if (entries[i].state === "eingereicht") submitted += 1;
    }
    return { draftCount: drafts, submittedCount: submitted };
  }

  function update() {
    var result = counts();
    if (root.ContributionsMine && typeof root.ContributionsMine.updateCounts === "function") {
      result = root.ContributionsMine.updateCounts(result, store) || result;
    }
    if (typeof document !== "undefined") {
      var nodes = document.querySelectorAll("[data-review-count]");
      var total = result.reviewCount == null ? result.draftCount + result.submittedCount : result.reviewCount;
      var i;
      for (i = 0; i < nodes.length; i++) nodes[i].textContent = String(total);
      // Submission owns the list host until its asynchronous transport has
      // rendered the final status.  Role/count refreshes must not replace the
      // panel between the Firestore commit and finishSuccess().
      if (drawer && !drawer.hidden && !drawer.querySelector("[data-contribution-submit-panel]")) renderList();
    }
    return result;
  }

  function changed() {
    var detail = update();
    event("autodocs:contributions-changed", detail);
    event("ara-package-changed", detail);
  }

  // Ändert den gespeicherten Eintrag des Beitrags id über change(entry) und schreibt den Speicher zurück; ohne lesbaren
  // Speicherstand gilt unreadable, ohne Eintrag oder bei einem Fehler false.
  function changeStoredEntry(id, unreadable, change) {
    var raw, state, entries, i;
    try {
      raw = localStorage.getItem(core.STORE_KEY);
      state = raw ? JSON.parse(raw) : null;
      if (Array.isArray(state)) state = { schema: core.STORE_KEY, entries: state, legacyIngested: false };
      if (!state || !Array.isArray(state.entries)) return unreadable;
      entries = state.entries;
      for (i = 0; i < entries.length; i++) {
        if (entries[i] && entries[i].record && entries[i].record.id === id) {
          change(entries[i]);
          localStorage.setItem(core.STORE_KEY, JSON.stringify(state));
          return true;
        }
      }
    } catch (err) { return false; }
    return false;
  }

  function setEntryContact(id, contact) {
    if (typeof localStorage === "undefined") return !contact;
    return changeStoredEntry(id, !contact, function (entry) {
      if (contact) entry.contact = String(contact).replace(/^\s+|\s+$/g, "").slice(0, 120);
      else delete entry.contact;
    });
  }

  function setEntryMeta(id, meta) {
    if (typeof localStorage === "undefined" || !meta || !meta.title) return true;
    return changeStoredEntry(id, false, function (entry) {
      entry.meta = merge(entry.meta || {}, { title: String(meta.title).slice(0, 200) });
    });
  }

  function prepareDraft(seed) {
    return recordFromSeed(seed, pageContext(seed));
  }

  function addPreparedDraft(record, contact, meta) {
    var entry = store.add(record);
    if (contact && !setEntryContact(record.id, contact)) throw new Error("contact_store_failed");
    if (meta && meta.title && !setEntryMeta(record.id, meta)) throw new Error("meta_store_failed");
    if (!store.list().some(function (item) { return item.record && item.record.id === record.id; })) {
      throw new Error("draft_store_failed");
    }
    changed();
    return entry;
  }

  function addDraft(seed) {
    var context = pageContext(seed);
    var title = seed && seed.meta && seed.meta.title || seed && seed.title || context.title;
    return addPreparedDraft(recordFromSeed(seed, context), seed && seed.contact, { title: title });
  }

  function drawerMarkup() {
    return '<aside id="contributions-drawer" class="contributions-drawer" data-contributions-drawer role="dialog" aria-modal="true" aria-labelledby="contributions-drawer-title" hidden>' +
      '<div class="contributions-scrim" data-contributions-close></div>' +
      '<div class="contributions-panel" tabindex="-1">' +
        '<header class="contributions-head"><div><h2 id="contributions-drawer-title">' + esc(t("drawer.title")) + '</h2><p>' + esc(t("drawer.subtitle")) + '</p></div>' +
          '<button type="button" class="contributions-close" data-contributions-close aria-label="' + esc(t("drawer.close")) + '"><span aria-hidden="true">×</span></button></header>' +
        '<nav class="contributions-tabs" role="tablist">' +
          '<button type="button" role="tab" data-contributions-tab="contributions">' + esc(t("tab.contributions")) + '</button>' +
          '<button type="button" role="tab" data-contributions-tab="composer">' + esc(t("tab.new")) + '</button>' +
        '</nav>' +
        '<div class="contributions-body">' +
          '<section data-drawer-tab="contributions" role="tabpanel"><div data-contributions-list></div></section>' +
          '<section data-drawer-tab="composer" role="tabpanel" hidden><div data-contributions-composer></div></section>' +
          '<section data-drawer-tab="mine" role="tabpanel" hidden></section>' +
          '<section data-drawer-tab="steward" role="tabpanel" hidden></section>' +
        '</div><div class="contributions-live" data-contributions-live aria-live="polite"></div>' +
      '</div></aside>';
  }

  function buildDrawer() {
    if (drawer || typeof document === "undefined") return drawer;
    var holder = document.createElement("div");
    holder.innerHTML = drawerMarkup();
    drawer = holder.firstChild;
    document.body.appendChild(drawer);
    if (root.ContributionsMine && typeof root.ContributionsMine.mount === "function") root.ContributionsMine.mount(drawer, api);
    drawer.addEventListener("click", drawerClick);
    drawer.addEventListener("change", drawerChange);
    return drawer;
  }

  function setTab(tab) {
    if (tab === "package" || tab === "drafts" || tab === "feedback") tab = "contributions";
    if (tab !== "composer" && tab !== "mine" && tab !== "steward") tab = "contributions";
    activeTab = tab;
    if (!drawer) return;
    var panels = drawer.querySelectorAll("[data-drawer-tab]");
    var buttons = drawer.querySelectorAll("[data-contributions-tab]");
    var i, selected;
    for (i = 0; i < panels.length; i++) panels[i].hidden = panels[i].getAttribute("data-drawer-tab") !== tab;
    for (i = 0; i < buttons.length; i++) {
      selected = buttons[i].getAttribute("data-contributions-tab") === tab;
      buttons[i].setAttribute("aria-selected", selected ? "true" : "false");
      buttons[i].tabIndex = selected ? 0 : -1;
    }
    if (tab === "contributions") renderList();
    if (tab === "composer") renderComposer();
    if (root.ContributionsMine && typeof root.ContributionsMine.onTab === "function") root.ContributionsMine.onTab(tab);
  }

  function openDrawer(tab) {
    buildDrawer();
    if (!drawer) return;
    lastFocus = typeof document !== "undefined" ? document.activeElement : null;
    drawer.hidden = false;
    drawer.classList.add("is-open");
    var toggles = document.querySelectorAll("[data-contributions-open], [data-review-open]");
    var i;
    for (i = 0; i < toggles.length; i++) toggles[i].setAttribute("aria-expanded", "true");
    setTab(tab || activeTab);
    var panel = drawer.querySelector(".contributions-panel");
    if (panel) panel.focus();
  }

  function closeDrawer() {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove("is-open");
    drawer.hidden = true;
    var toggles = document.querySelectorAll("[data-contributions-open], [data-review-open]");
    var i;
    for (i = 0; i < toggles.length; i++) toggles[i].setAttribute("aria-expanded", "false");
    if (lastFocus && document.contains(lastFocus) && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function entrySummary(record, meta) {
    var subject = record.subject || {}, body = record.body || {};
    return (meta && meta.title) || subject.element_id || subject.question_id ||
      (subject.fragment && (subject.fragment.slug || subject.fragment.id || subject.fragment.kind)) ||
      body.text || body.proposal || t("entry.untitled");
  }

  function renderList() {
    if (!drawer) return;
    var host = drawer.querySelector("[data-contributions-list]");
    if (!host) return;
    var entries = store ? store.list() : [];
    entries.sort(function (a, b) {
      return String((b.record && b.record.created_at) || "").localeCompare(String((a.record && a.record.created_at) || ""));
    });
    if (!entries.length) {
      host.innerHTML = '<div class="contributions-empty"><strong>' + esc(t("empty.title")) + '</strong><p>' + esc(t("empty.hint")) + '</p></div>';
      return;
    }
    var html = '<ol class="contributions-list">', i, entry, record, isDraft;
    for (i = 0; i < entries.length; i++) {
      entry = entries[i]; record = entry.record || {}; isDraft = entry.state === DRAFT;
      html += '<li class="contribution-card" data-contribution-id="' + esc(record.id) + '">' +
        '<div class="contribution-card-head"><span class="contribution-kind">' + esc(t("kind." + record.kind)) + ' · ' + esc(t("action." + record.action)) + '</span>' +
        '<span class="contribution-state is-' + esc(entry.state) + '">' + esc(t("state." + entry.state)) + '</span></div>' +
        '<p class="contribution-summary">' + esc(entrySummary(record, entry.meta)) + '</p>' +
        '<p class="contribution-sight">' + esc(chipText(record.subject)) + '</p>';
      if (isDraft) {
        html += '<div class="contribution-actions"><button type="button" data-contribution-edit>' + esc(t("entry.edit")) + '</button>' +
          '<button type="button" data-contribution-delete>' + esc(t("entry.delete")) + '</button>' +
          '<button type="button" class="is-primary" data-contribution-submit>' + esc(t("entry.submit")) + '</button></div>';
      }
      html += '</li>';
    }
    host.innerHTML = html + '</ol>';
  }

  function option(value, selected, label) {
    return '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>';
  }

  function roleNote(role, seed) {
    var html = "";
    if (role === "anonymous" || role === "user") {
      html += '<p class="contribution-role-note">' + esc(t("review.missingRole")) + ' <button type="button" data-action="request-role">' + esc(t("review.requestRole")) + '</button></p>';
      if (role === "user") html += '<button type="button" class="contribution-review-dialog" data-action="review-dialog">' + esc(t("review.userOnlyDialog")) + '</button>';
    } else if (role === "reviewer") {
      html += '<button type="button" class="contribution-review-dialog is-primary" data-action="review-dialog">' + esc(t("review.start")) + '</button>';
    }
    return html;
  }

  // Angebot: die Liste der Fragenart (seed.questionKind wie qaOutcomes), sonst die Liste mit dem vorbelegten Ergebnis,
  // sonst alle Listen; ein vorbelegtes gültiges Ergebnis steht immer in der Auswahl.
  function outcomeChoices(questionKind, selected) {
    var lists = [QUESTION_OUTCOMES.assumption, QUESTION_OUTCOMES.contradiction, QUESTION_OUTCOMES.gap];
    var bySeed = lists.filter(function (list) { return list.indexOf(selected) !== -1; })[0];
    var byKind = questionKind ? QUESTION_OUTCOMES[questionKind] || QUESTION_OUTCOMES.gap : null;
    var choices = byKind || bySeed || lists[0].concat(lists[1], lists[2]);
    return bySeed && choices.indexOf(selected) === -1 ? [selected].concat(choices) : choices;
  }

  // Ergebnisfeld von answer_question, vorbelegt aus dem Anstoß (auch nach einem Wechsel der Aktion). Ohne gültige
  // Vorbelegung steht „Bitte wählen“ vorn und das Speichern verlangt eine Wahl (body.outcome:required), nie ein Ersatzwert.
  function outcomeField(body, seed) {
    var selected = body.outcome || (seed && seed.body && seed.body.outcome) || "";
    var choices = outcomeChoices(seed && seed.questionKind, selected);
    var html = choices.indexOf(selected) === -1 ? option("", "", t("outcome.choose")) : "";
    html += choices.map(function (value) { return option(value, selected, t("outcome." + value)); }).join("");
    return '<label class="contribution-field"><span>' + esc(t("field.outcome")) + '</span><select name="outcome" required>' + html + '</select></label>';
  }

  function formFields(action, body, seed, context) {
    body = body || {};
    var html = "";
    if (FEEDBACK_ACTIONS.indexOf(action) !== -1) {
      html += '<label class="contribution-field"><span>' + esc(t("field.text")) + '</span><textarea name="text" maxlength="4000" required placeholder="' + esc(t("field.textHint")) + '">' + esc(body.text || "") + '</textarea></label>';
    } else if (action === "correct_wording") {
      html += '<label class="contribution-field"><span>' + esc(t("field.proposal")) + '</span><textarea name="proposal" maxlength="8000" required>' + esc(body.proposal || "") + '</textarea></label>' +
        '<label class="contribution-field"><span>' + esc(t("field.rationale")) + '</span><textarea name="rationale" maxlength="2000" required>' + esc(body.rationale || "") + '</textarea></label>' +
        '<label class="contribution-field"><span>' + esc(t("field.evidence")) + '</span><textarea name="evidence" rows="4" aria-describedby="contribution-evidence-hint">' + esc((body.evidence || []).map(function (item) { return item.url || item.id || ""; }).join("\n")) + '</textarea><small id="contribution-evidence-hint">' + esc(t("field.evidenceHint")) + '</small></label>';
    } else if (action === "invalidate_ai_text" || action === "set_anchor") {
      if (action === "set_anchor") html += '<p class="contribution-anchor-explanation">' + esc(t("anchor.explanation")) + '</p>';
      html += '<label class="contribution-field"><span>' + esc(t("field.rationale")) + '</span><textarea name="rationale" maxlength="2000" required>' + esc(body.rationale || "") + '</textarea></label>';
    } else if (action === "answer_question") {
      html += outcomeField(body, seed);
    } else if (action === "variant_preference") {
      var vInfo = variantInfo(seed, context || pageContext(seed));
      if (!vInfo.available) {
        html += '<p class="contribution-errors" data-variant-unavailable>' + esc(t("composer.noAction")) + '</p>';
      } else {
        var selectedSide = body.side || vInfo.side || "direct";
        html += '<fieldset class="contribution-field" data-variant-choice><legend>' + esc(t("action.variant_preference")) + '</legend>' +
          '<label class="contribution-radio"><input type="radio" name="side" value="direct"' + (selectedSide === "direct" ? ' checked' : '') + '> <span>' + esc(t("variant.direct")) + '</span></label>' +
          '<label class="contribution-radio"><input type="radio" name="side" value="translated"' + (selectedSide === "translated" ? ' checked' : '') + '> <span>' + esc(t("variant.translated")) + '</span></label>' +
          '</fieldset>' +
          '<label class="contribution-field"><span>' + esc(t("field.text")) + '</span><textarea name="note" maxlength="4000">' + esc(body.note || "") + '</textarea></label>';
      }
    } else {
      html += '<label class="contribution-field"><span>' + esc(t("field.text")) + '</span><textarea name="text" maxlength="4000">' + esc(body.text || "") + '</textarea></label>';
    }
    return html;
  }

  function renderErrors(errors) {
    if (!errors || !errors.length) return "";
    return '<div class="contribution-errors" role="alert"><strong>' + esc(t("error.title")) + '</strong><ul>' +
      errors.map(function (code) {
        var key = "error." + code;
        var message = t(key, { code: code });
        if (message === key) message = t("error.generic", { code: code });
        return '<li>' + esc(message) + '</li>';
      }).join("") + '</ul></div>';
  }

  function renderComposer() {
    if (!drawer) return;
    var host = drawer.querySelector("[data-contributions-composer]");
    if (!host) return;
    if (!composerState) composerState = { seed: {}, kind: "feedback", action: "hinweis", body: {}, errors: [] };
    var seed = composerState.seed || {};
    var kinds = kindsForRole(currentRole);
    if (kinds.indexOf(composerState.kind) === -1) composerState.kind = kinds[0];
    var actions = actionsFor(composerState.kind, seed);
    if (actions.indexOf(composerState.action) === -1) composerState.action = actions[0] || "";
    var context = pageContext(seed);
    var subject = merge({ universe: context.universe, release: context.release, view: context.view }, seed.subject);
    var kindOptions = kinds.map(function (kind) { return option(kind, composerState.kind, t("kind." + kind)); }).join("");
    var actionOptions = actions.map(function (action) { return option(action, composerState.action, t("action." + action)); }).join("");
    var identity = context.identity || {};
    if (composerState.notify == null) composerState.notify = own(seed.notify || {}, "email") ? !!seed.notify.email : !!identity.notify;
    if (composerState.contact == null) composerState.contact = seed.contact || context.contact || "";
    var variantOk = composerState.action !== "variant_preference" || variantInfo(seed, context).available;
    var canSubmit = actions.length > 0 && variantOk;
    host.innerHTML = '<form data-contribution-form novalidate>' +
      '<h3>' + esc(t(composerState.editId ? "composer.editTitle" : "composer.title")) + '</h3>' +
      '<div class="contribution-sight-chip" aria-label="' + esc(t("composer.sight")) + '">' + esc(chipText(subject)) + '</div>' +
      roleNote(currentRole, seed) + renderErrors(composerState.errors) +
      '<div class="contribution-form-grid"><label class="contribution-field"><span>' + esc(t("field.kind")) + '</span><select name="kind">' + kindOptions + '</select></label>' +
      '<label class="contribution-field"><span>' + esc(t("field.action")) + '</span><select name="action"' + (actions.length ? '' : ' disabled') + '>' + actionOptions + '</select></label></div>' +
      (actions.length ? formFields(composerState.action, composerState.body, seed, context) : '<p class="contribution-errors">' + esc(t("composer.noAction")) + '</p>') +
      '<label class="contribution-check"><input type="checkbox" name="notify"' + (composerState.notify ? ' checked' : '') + '> <span>' + esc(t("field.notify")) + '</span></label>' +
      '<label class="contribution-field"><span>' + esc(t("field.contact")) + '</span><input type="text" name="contact" maxlength="120" value="' + esc(composerState.contact) + '"><small>' + esc(t("field.contactHint")) + '</small></label>' +
      '<div class="contribution-form-actions"><button type="button" data-contribution-cancel>' + esc(t("composer.cancel")) + '</button><button type="submit" class="is-primary"' + (canSubmit ? '' : ' disabled') + '>' + esc(t("composer.save")) + '</button></div>' +
      '</form>';
    var form = host.querySelector("[data-contribution-form]");
    if (form) form.addEventListener("submit", saveComposer);
  }

  function evidenceFrom(value) {
    return String(value || "").split(/\r?\n/).map(function (line) { return line.replace(/^\s+|\s+$/g, ""); })
      .filter(function (line) { return !!line; }).map(function (line) {
        return /^https?:\/\//i.test(line) ? { url: line } : { id: line };
      });
  }

  var PRESERVED_BODY = ["contribution_id", "side", "note", "applicable_releases", "assessment", "decision", "evidence"];
  var PRESERVED_BY_ACTION = {
    answer_question: PRESERVED_BODY.concat(["text"]),
    dismiss_question: PRESERVED_BODY.concat(["text"])
  };

  function readComposerForm() {
    if (!drawer || !composerState) return;
    var form = drawer.querySelector("[data-contribution-form]");
    if (!form) return;
    composerState.kind = form.elements.kind ? form.elements.kind.value : composerState.kind;
    composerState.action = form.elements.action ? form.elements.action.value : composerState.action;
    var prevBody = composerState.body || {};
    var body = {};
    // Felder des Anstoßes, die das Formular nicht zeigt, bleiben erhalten. Die Begründung text nur bei Fragenantworten
    // (answer_question/dismiss_question zeigen kein Textfeld); bei anderen Aktionen wäre sie verworfener, unsichtbarer Text.
    var preserved = PRESERVED_BY_ACTION[composerState.action] || PRESERVED_BODY, i, k;
    for (i = 0; i < preserved.length; i++) {
      k = preserved[i];
      if (own(prevBody, k) && prevBody[k] != null && prevBody[k] !== "") body[k] = clone(prevBody[k]);
    }
    if (form.elements.text) body.text = form.elements.text.value;
    if (form.elements.proposal) body.proposal = form.elements.proposal.value;
    if (form.elements.rationale) body.rationale = form.elements.rationale.value;
    if (form.elements.evidence) body.evidence = evidenceFrom(form.elements.evidence.value);
    if (form.elements.outcome) body.outcome = form.elements.outcome.value;
    if (composerState.action === "variant_preference") {
      var checkedSide = form.querySelector && form.querySelector('input[name="side"]:checked');
      if (checkedSide && checkedSide.value) body.side = checkedSide.value;
      else if (form.elements.side && form.elements.side.value) body.side = form.elements.side.value;
      if (form.elements.note) {
        if (form.elements.note.value) body.note = form.elements.note.value;
        else delete body.note;
      }
    } else {
      delete body.side;
    }
    composerState.body = body;
    composerState.notify = !!(form.elements.notify && form.elements.notify.checked);
    composerState.contact = form.elements.contact ? form.elements.contact.value.slice(0, 120) : "";
  }

  function saveComposer(ev) {
    ev.preventDefault();
    readComposerForm();
    var seed = cloneSeed(composerState.seed);
    seed.kind = composerState.kind;
    seed.action = composerState.action;
    seed.body = clone(composerState.body);
    seed.notify = { email: !!composerState.notify };
    seed.contact = composerState.contact;
    if (composerState.editId) {
      seed.id = composerState.editId;
      seed.created_at = composerState.createdAt;
    }
    try {
      var record = recordFromSeed(seed, pageContext(seed));
      if (composerState.editId) store.update(composerState.editId, record);
      else store.add(record);
      if (!setEntryContact(record.id, composerState.contact)) throw new Error("contact_store_failed");
      if (!setEntryMeta(record.id, { title: seed.meta && seed.meta.title || seed.title || pageContext(seed).title })) {
        throw new Error("meta_store_failed");
      }
      composerState = null;
      changed();
      setTab("contributions");
      announce(t("composer.saved"));
    } catch (err) {
      composerState.errors = err && err.errors ? err.errors : [String((err && (err.code || err.message)) || "invalid_record")];
      renderComposer();
      var errors = drawer.querySelector(".contribution-errors");
      if (errors && typeof errors.focus === "function") errors.focus();
    }
  }

  function openComposer(seed) {
    seed = seed || {};
    var kind = seed.kind || "feedback";
    var actions = actionsFor(kind, seed);
    composerState = {
      seed: cloneSeed(seed),
      kind: kind,
      action: seed.action || actions[0] || "",
      body: clone(seed.body || {}),
      notify: seed.notify && own(seed.notify, "email") ? !!seed.notify.email : null,
      contact: seed.contact == null ? null : seed.contact,
      errors: []
    };
    openDrawer("composer");
    resolveRole();
  }

  function cloneSeed(seed) {
    var out = {}, key;
    for (key in seed) if (own(seed, key)) out[key] = key === "element" ? seed[key] : clone(seed[key]);
    return out;
  }

  function editEntry(id) {
    var entries = store.list(), i, entry;
    for (i = 0; i < entries.length; i++) if (entries[i].record && entries[i].record.id === id) entry = entries[i];
    if (!entry || entry.state !== DRAFT) return;
    var record = clone(entry.record);
    composerState = {
      seed: record,
      kind: record.kind,
      action: record.action,
      body: clone(record.body || {}),
      notify: !!(record.notify && record.notify.email),
      contact: entry.contact || "",
      editId: record.id,
      createdAt: record.created_at,
      errors: []
    };
    setTab("composer");
  }

  function deleteEntry(id) {
    try { if (store.remove(id)) { changed(); announce(t("entry.deleted")); } }
    catch (err) { announce(t("error.generic", { code: err.message || "delete" })); }
  }

  function submitEntry(id) {
    var entries = store.list(), entry = null, i;
    for (i = 0; i < entries.length; i++) if (entries[i].record && entries[i].record.id === id) entry = entries[i];
    if (!entry || entry.state !== DRAFT) return;
    var submit = root.AutodocsContributions && root.AutodocsContributions.submit;
    if (typeof submit !== "function") { announce(t("entry.submitLater")); return; }
    Promise.resolve(submit.call(root.AutodocsContributions, entry)).then(function () { changed(); }, function (err) {
      announce(t("error.generic", { code: (err && (err.code || err.message)) || "submit" }));
    });
  }

  function announce(message) {
    if (!drawer) return;
    var node = drawer.querySelector("[data-contributions-live]");
    if (node) node.textContent = message || "";
  }

  function drawerClick(ev) {
    var target = ev.target;
    var close = target.closest && target.closest("[data-contributions-close]");
    if (close) { closeDrawer(); return; }
    var tab = target.closest && target.closest("[data-contributions-tab]");
    if (tab) { setTab(tab.getAttribute("data-contributions-tab")); return; }
    if (target.closest && target.closest("[data-contribution-cancel]")) { composerState = null; setTab("contributions"); return; }
    var card = target.closest && target.closest("[data-contribution-id]");
    var id = card && card.getAttribute("data-contribution-id");
    if (id && target.closest("[data-contribution-edit]")) { editEntry(id); return; }
    if (id && target.closest("[data-contribution-delete]")) { deleteEntry(id); return; }
    if (id && target.closest("[data-contribution-submit]")) { submitEntry(id); return; }
    var action = target.closest && target.closest("[data-action]");
    if (action && action.getAttribute("data-action") === "request-role") {
      event("autodocs:request-role", { kind: "reviewer", role: "reviewer" });
    } else if (action && action.getAttribute("data-action") === "review-dialog") {
      event("autodocs:review-dialog", { seed: reviewSeed(composerState && composerState.seed) });
    }
  }

  function drawerChange(ev) {
    if (!composerState || !ev.target || (ev.target.name !== "kind" && ev.target.name !== "action")) return;
    readComposerForm();
    if (ev.target.name === "kind") {
      composerState.kind = ev.target.value;
      composerState.action = actionsFor(composerState.kind, composerState.seed)[0] || "";
      composerState.body = {};
    } else composerState.action = ev.target.value;
    composerState.errors = [];
    renderComposer();
  }

  function seedFromElement(element) {
    var seed = { element: element, subjectType: attr(element, "data-subject-type") };
    var parsed = parseObject(attr(element, "data-ai-variant-context"));
    var vInfo = variantInfo(seed, pageContext(seed));
    if (parsed || vInfo.direct_sha256 || vInfo.translated_sha256 || vInfo.guide || vInfo.side) {
      var variant = merge({}, parsed || {});
      fillMissing(variant, "guide", vInfo.guide);
      fillMissing(variant, "lang", vInfo.lang);
      fillMissing(variant, "direct_sha256", vInfo.direct_sha256);
      fillMissing(variant, "translated_sha256", vInfo.translated_sha256);
      fillMissing(variant, "side", vInfo.side);
      seed.variant = variant;
    }
    if (!seed.subjectType && (vInfo.direct_sha256 || vInfo.translated_sha256 || vInfo.guide)) {
      seed.subjectType = "guide";
    }
    return seed;
  }

  function resolveRole() {
    var access = root.AiAccess;
    var fn = access && typeof access.role === "function" ? access.role :
      access && access.contributions && typeof access.contributions.role === "function" ? access.contributions.role : null;
    if (!fn) return Promise.resolve(currentRole);
    try {
      return Promise.resolve(fn.call(access)).then(function (role) {
        if (["anonymous", "user", "reviewer", "curator", "admin"].indexOf(role) !== -1) currentRole = role;
        if (composerState && composerState.seed) {
          if (composerState.seed.kind && kindsForRole(currentRole).indexOf(composerState.seed.kind) !== -1) {
            composerState.kind = composerState.seed.kind;
          }
          if (composerState.seed.action && actionsFor(composerState.kind, composerState.seed).indexOf(composerState.seed.action) !== -1) {
            composerState.action = composerState.seed.action;
          }
        }
        if (drawer && !drawer.hidden && activeTab === "composer") renderComposer();
        return currentRole;
      }, function () { return currentRole; });
    } catch (err) { return Promise.resolve(currentRole); }
  }

  function documentClick(ev) {
    var target = ev.target;
    if (!target || !target.closest) return;
    var entry = target.closest("[data-contribute-entry]") || target.closest("[data-feedback-open]");
    if (entry) {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      openComposer(seedFromElement(entry));
      return;
    }
    var header = target.closest("[data-contributions-open], [data-review-open]");
    if (header) {
      ev.preventDefault();
      ev.stopPropagation();
      if (drawer && !drawer.hidden) closeDrawer(); else openDrawer("contributions");
    }
  }

  function keydown(ev) {
    if (ev.key === "Escape" && drawer && !drawer.hidden) {
      ev.preventDefault();
      closeDrawer();
    }
  }

  function init() {
    if (ready || typeof document === "undefined") return;
    ready = true;
    if (store) store.ingestLegacy();
    buildDrawer();
    update();
    resolveRole();
    document.addEventListener("click", documentClick, true);
    document.addEventListener("keydown", keydown);
    root.addEventListener("autodocs:contribute", function (ev) {
      var detail = (ev && ev.detail) || {};
      if (detail.open === false) addDraft(detail.seed || {});
      else openComposer(detail.seed || {});
    });
    root.addEventListener("ara-package-changed", update);
    root.addEventListener("ara-curation-changed", update);
    root.addEventListener("storage", function (ev) { if (!ev || ev.key === core.STORE_KEY) update(); });
    root.addEventListener("autodocs:i18n-ready", function () {
      if (!drawer) return;
      var title = drawer.querySelector("#contributions-drawer-title"), sub = drawer.querySelector(".contributions-head p"), close = drawer.querySelector(".contributions-close");
      var tabContrib = drawer.querySelector('[data-contributions-tab="contributions"]'), tabNew = drawer.querySelector('[data-contributions-tab="composer"]');
      if (title) title.textContent = t("drawer.title");
      if (sub) sub.textContent = t("drawer.subtitle");
      if (close) close.setAttribute("aria-label", t("drawer.close"));
      if (tabContrib) tabContrib.textContent = t("tab.contributions");
      if (tabNew) tabNew.textContent = t("tab.new");
      if (!drawer.hidden && activeTab === "composer") { readComposerForm(); renderComposer(); }
      else if (!drawer.hidden && activeTab === "contributions" && !drawer.querySelector("[data-contribution-submit-panel]")) renderList();
    });
  }

  var api = {
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    openComposer: openComposer,
    addDraft: addDraft,
    prepareDraft: prepareDraft,
    addPreparedDraft: addPreparedDraft,
    update: update,
    store: store,
    kindsForRole: kindsForRole,
    recordFromSeed: recordFromSeed,
    seedFromElement: seedFromElement,
    reviewSeed: reviewSeed,
    formFields: formFields,
    pageKnownRelease: pageKnownRelease,
    chipText: chipText
  };
  api.RECORD_KEYS = RECORD_KEYS.slice();
  api.SUBJECT_KEYS = SUBJECT_KEYS.slice();

  if (typeof window !== "undefined") {
    window.araReview = { openDrawer: openDrawer, closeDrawer: closeDrawer, update: update, exportPackage: function () {} };
    event("autodocs:contributions-ready", api);
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
  return api;
});
