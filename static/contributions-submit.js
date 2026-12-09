/* contributions-submit.js — AP3 submission channels and immediate thumbs votes. */
(function (root, factory) {
  var api = factory(root,
    typeof module === "object" && module.exports && typeof require === "function"
      ? require("./contributions-core.js") : root.ContributionsCore,
    root.ContributionsI18n);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ContributionsSubmit = api;
})(typeof self !== "undefined" ? self : this, function (root, core, i18n) {
  "use strict";

  var TOKEN_KEY = "ara-review-github-token-v1";
  var API_ORIGIN = "https://api.github.com";
  var active = null;
  var ui = null;

  function t(key, vars) {
    return i18n && typeof i18n.t === "function" ? i18n.t(key, vars) : key;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function safeGet(key) {
    try { return root.localStorage ? root.localStorage.getItem(key) : null; } catch (err) { return null; }
  }

  function safeSet(key, value) {
    try {
      if (!root.localStorage) return false;
      if (value == null) root.localStorage.removeItem(key);
      else root.localStorage.setItem(key, value);
      return true;
    } catch (err) { return false; }
  }

  function signedIn() {
    var snapshot = root.AiAccess && typeof root.AiAccess.snapshot === "function" ? root.AiAccess.snapshot() : null;
    return !!(snapshot && snapshot.user);
  }

  function currentUser() {
    var snapshot = root.AiAccess && typeof root.AiAccess.snapshot === "function" ? root.AiAccess.snapshot() : null;
    return snapshot && snapshot.user;
  }

  function notifyAvailable(user) {
    return !!(user && user.email && user.email_verified === true);
  }

  function availableChannels(options) {
    options = options || {};
    var authenticated = !!options.signedIn;
    return {
      firestore: authenticated || (options.role === "anonymous" && options.kind === "feedback"),
      issueForm: true,
      token: authenticated && !!options.hasToken,
      mailto: !!(core && typeof core.mailRecipient === "function" && core.mailRecipient())
    };
  }

  var ERROR_MAP = {
    wait: { key: "submit.error.wait", action: "wait" },
    quota_gap: { key: "submit.error.wait", action: "wait" },
    day: { key: "submit.error.day", action: "limit" },
    quota_day: { key: "submit.error.day", action: "limit" },
    paused: { key: "submit.error.paused", action: "issue" },
    anon_off: { key: "submit.error.anon_off", action: "issue" },
    anon_not_allowed: { key: "submit.error.anon_off", action: "issue" },
    unconfigured: { key: "submit.error.unconfigured", action: "issue" },
    net: { key: "submit.error.net", action: "draft" },
    offline: { key: "submit.error.net", action: "draft" },
    rules: { key: "submit.error.rules", action: "issue" },
    channel: { key: "submit.error.channel", action: "issue" }
  };

  function transportError(error) {
    var code = typeof error === "string" ? error : error && (error.code || error.message);
    return ERROR_MAP[code] || { key: "submit.error.generic", action: "draft", code: code || "unknown" };
  }

  function clipboardDecision(length, limit) {
    return Number(length) > Number(limit);
  }

  function randomReceipt() {
    var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
    var bytes = new Uint8Array(19), out = "rc_", i;
    if (root.crypto && typeof root.crypto.getRandomValues === "function") root.crypto.getRandomValues(bytes);
    else for (i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    for (i = 0; i < bytes.length; i++) out += alphabet.charAt(bytes[i] % alphabet.length);
    return out;
  }

  function applySubmitPatch(record, patch) {
    var copy = clone(record), key;
    if (record && record.dialog && record.dialog.proof) {
      for (key in (patch || {})) {
        if (Object.prototype.hasOwnProperty.call(patch, key) && key !== "receipt" && key !== "notify") {
          throw new Error("signed_review_mutation_refused:" + key);
        }
      }
    }
    for (key in (patch || {})) {
      if (Object.prototype.hasOwnProperty.call(patch, key)) copy[key] = clone(patch[key]);
    }
    return copy;
  }

  function externalIndexChannel(channel) {
    return channel === "token" ? "issue" : channel === "mailto" ? "email" : "";
  }

  function ensureReceipt(record, generator) {
    if (core.isReceipt(String(record.receipt || ""))) return clone(record);
    return applySubmitPatch(record, { receipt: (generator || randomReceipt)() });
  }

  function assertGithubApiUrl(value) {
    var parsed = new URL(String(value));
    if (parsed.protocol !== "https:" || parsed.origin !== API_ORIGIN) throw new Error("github_host_refused");
    return parsed;
  }

  function githubApiFetch(url, init) {
    assertGithubApiUrl(url);
    if (!root.fetch || typeof root.fetch.call !== "function") return Promise.reject(new Error("fetch_unavailable"));
    return root.fetch.call(root, url, init);
  }

  function tokenDialogText(state) {
    state = state || {};
    return {
      title: t("submit.tokenConnect"),
      account: state.account ? t("submit.tokenAccount", { account: state.account }) : "",
      checked: state.checkedAt ? t("submit.tokenChecked", { time: state.checkedAt }) : "",
      help: t("submit.tokenHelp")
    };
  }

  function copyText(value) {
    if (root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === "function") {
      return root.navigator.clipboard.writeText(value);
    }
    if (typeof document === "undefined") return Promise.reject(new Error("clipboard_unavailable"));
    var area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (err) { ok = false; }
    document.body.removeChild(area);
    return ok ? Promise.resolve() : Promise.reject(new Error("clipboard_failed"));
  }

  function contributionAccess() {
    var value = root.AiAccess && root.AiAccess.contributions;
    if (!value) throw new Error("contributions_unavailable");
    return value;
  }

  function findPanel() {
    return typeof document === "undefined" ? null : document.querySelector("[data-contribution-submit-panel]");
  }

  function setMessage(key, vars, isError) {
    var panel = findPanel();
    if (!panel) return;
    var node = panel.querySelector("[data-submit-message]");
    if (!node) return;
    node.textContent = t(key, vars);
    node.className = "contribution-submit-message" + (isError ? " is-error" : " is-success");
  }

  function setBusy(busy) {
    var panel = findPanel(), buttons, i;
    if (!panel) return;
    buttons = panel.querySelectorAll("button[data-submit-channel]");
    for (i = 0; i < buttons.length; i++) buttons[i].disabled = !!busy;
    panel.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function store() {
    return ui && ui.store;
  }

  function updateStoredRecord(record) {
    var value = store();
    if (!value || typeof value.update !== "function") throw new Error("store_unavailable");
    var updated = value.update(record.id, record);
    if (!updated) throw new Error("draft_not_found");
    if (active) active.entry = updated;
    return updated;
  }

  function markSubmitted(record, channelRef, extra) {
    var value = store(), details = { channel_ref: channelRef };
    var key;
    if (!value) throw new Error("store_unavailable");
    for (key in (extra || {})) if (Object.prototype.hasOwnProperty.call(extra, key)) details[key] = extra[key];
    return value.setState(record.id, "eingereicht", details);
  }

  function currentContact() {
    var panel = findPanel(), input = panel && panel.querySelector("[data-submit-contact]");
    return input ? String(input.value || "").trim().slice(0, 120) : "";
  }

  function finishSuccess(key, vars) {
    var panel = findPanel();
    setBusy(false);
    setMessage(key, vars, false);
    if (panel) {
      var button = panel.querySelector("[data-submit-view]");
      if (button) button.hidden = false;
    }
  }

  function showError(error) {
    var mapped = transportError(error);
    setBusy(false);
    setMessage(mapped.key, { code: mapped.code || (error && error.code) || "" }, true);
    var panel = findPanel();
    if (panel) panel.setAttribute("data-error-action", mapped.action);
  }

  function remember(record, channel) {
    if (!signedIn()) return Promise.resolve();
    var access;
    try { access = contributionAccess(); }
    catch (err) { return Promise.resolve(); }
    if (typeof access.rememberExternal !== "function") return Promise.resolve();
    return Promise.resolve(access.rememberExternal({ receipt: record.receipt, kind: record.kind,
      subject: record.subject, channel: channel })).catch(function () {});
  }

  function submitFirestore() {
    var record = active.entry.record, access;
    setBusy(true);
    try { access = contributionAccess(); } catch (err) { showError(err); return; }
    Promise.resolve(access.send(record, currentContact())).then(function (result) {
      markSubmitted(record, "contributions/" + String((result && result.id) || record.id));
      finishSuccess("submit.firestoreSuccess");
    }).catch(showError);
  }

  function submitIssueForm() {
    var record = ensureReceipt(active.entry.record), built;
    try {
      if (record.receipt !== active.entry.record.receipt) updateStoredRecord(record);
      built = core.issueFormUrl(record);
    } catch (err) { showError(err); return; }
    setBusy(true);
    var copied = built.clipboardNeeded ? copyText(core.canonicalJson(record)) : Promise.resolve();
    copied.then(function () {
      if (root.open) root.open(built.url, "_blank", "noopener");
      markSubmitted(record, "issue-form", { receipt: record.receipt });
      return remember(record, "github");
    }).then(function () {
      finishSuccess(built.clipboardNeeded ? "submit.issuePasteHint" : "submit.issueSuccess");
    }).catch(showError);
  }

  function tokenFromPanel() {
    var panel = findPanel(), input = panel && panel.querySelector("[data-submit-token]");
    return input ? String(input.value || "").trim() : "";
  }

  function checkToken() {
    var token = tokenFromPanel(), panel = findPanel();
    if (!token) { setMessage("submit.tokenMissing", null, true); return; }
    setBusy(true);
    githubApiFetch(API_ORIGIN + "/user", { method: "GET", headers: { Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json" } }).then(function (response) {
      if (!response.ok) { var err = new Error("github_" + response.status); err.status = response.status; throw err; }
      return response.json();
    }).then(function (account) {
      var rememberBox = panel && panel.querySelector("[data-submit-token-remember]");
      if (rememberBox && rememberBox.checked) safeSet(TOKEN_KEY, token);
      else safeSet(TOKEN_KEY, null);
      active.token = token;
      active.account = String((account && account.login) || "");
      renderPanel();
      setMessage("submit.tokenConnected", { account: active.account }, false);
    }).catch(function (err) { showError(err); }).then(function () { setBusy(false); });
  }

  function disconnectToken() {
    safeSet(TOKEN_KEY, null);
    if (active) { active.token = ""; active.account = ""; }
    renderPanel();
    setMessage("submit.tokenDisconnected", null, false);
  }

  function githubStatusError(status) {
    var err = new Error("github_" + status);
    err.code = status === 401 ? "github_401" : status === 403 ? "github_403" : status === 422 ? "github_422" : "github_error";
    return err;
  }

  ERROR_MAP.github_401 = { key: "submit.error.github401", action: "token" };
  ERROR_MAP.github_403 = { key: "submit.error.github403", action: "token" };
  ERROR_MAP.github_422 = { key: "submit.error.github422", action: "draft" };
  ERROR_MAP.github_error = { key: "submit.error.github", action: "draft" };

  function submitToken() {
    var token = active.token || safeGet(TOKEN_KEY), request, record = ensureReceipt(active.entry.record);
    if (!token) { setMessage("submit.tokenMissing", null, true); return; }
    try {
      if (record.receipt !== active.entry.record.receipt) updateStoredRecord(record);
      request = core.tokenIssueRequest(record, token);
      assertGithubApiUrl(request.url);
    } catch (err) { showError(err); return; }
    setBusy(true);
    githubApiFetch(request.url, request.init).then(function (response) {
      if (response.status !== 201) throw githubStatusError(response.status);
      return response.json();
    }).then(function (issue) {
      var ref = String((issue && (issue.html_url || issue.number)) || "github");
      markSubmitted(record, ref);
      remember(record, externalIndexChannel("token"));
      finishSuccess("submit.tokenSuccess", { number: (issue && issue.number) || "" });
    }).catch(showError);
  }

  function clickMailto(url) {
    if (typeof document === "undefined") return;
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.hidden = true;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  function mailChannelHtml(record) {
    if (!core || typeof core.mailRecipient !== "function" || !core.mailRecipient()) return "";
    var mail = core.mailtoUrl(record);
    if (!mail || !mail.url) return "";
    return '<div class="contribution-channel"><strong>' + esc(t("submit.mailto")) + '</strong><span>' + esc(t("submit.length", { length: mail.length })) + '</span>' +
      (record.kind === "review" ? '<small>' + esc(t("submit.mailReviewRole")) + '</small>' : '') +
      '<button type="button" data-submit-channel="mailto">' + esc(t("submit.mailAction")) + '</button></div>';
  }

  function submitMailto() {
    var record = ensureReceipt(active.entry.record), built;
    try {
      if (record.receipt !== active.entry.record.receipt) updateStoredRecord(record);
      built = core.mailtoUrl(record);
    } catch (err) { showError(err); return; }
    if (!built || !built.url) { setMessage("submit.error.unconfigured", null, true); return; }
    setBusy(true);
    var copied = built.clipboardNeeded ? copyText(core.canonicalJson(record)) : Promise.resolve();
    copied.then(function () {
      clickMailto(built.url);
      markSubmitted(record, "mailto:" + new Date().toISOString());
      remember(record, externalIndexChannel("mailto"));
      finishSuccess(built.clipboardNeeded ? "submit.mailPasteHint" : "submit.mailSuccess");
    }).catch(showError);
  }

  function panelHtml(channels) {
    var record = active.entry.record, publicActions = channels.issueForm || channels.token;
    var tokenText = tokenDialogText({ account: active.account });
    var tokenCreate = "https://" + "github" + ".com/settings/personal-access-tokens/new?name=Autodocs&description=Issues";
    return '<section class="contribution-submit" data-contribution-submit-panel aria-labelledby="contribution-submit-title">' +
      '<div class="contribution-submit-head"><h3 id="contribution-submit-title">' + esc(t("submit.title")) + '</h3>' +
      '<button type="button" data-submit-cancel>' + esc(t("composer.cancel")) + '</button></div>' +
      (publicActions ? '<p class="contribution-public-warning">' + esc(t("submit.publicWarning")) + '</p>' : '') +
      (notifyAvailable(active.user) ? '<label class="contribution-submit-notify"><input type="checkbox" data-submit-notify' +
        (record.notify && record.notify.email ? ' checked' : '') + '> ' + esc(t("field.notify")) + '</label>' : '') +
      '<div class="contribution-channels">' +
      (channels.firestore ? '<div class="contribution-channel"><strong>' + esc(t("submit.firestore")) + '</strong>' +
        '<label>' + esc(t("field.contact")) + '<input type="text" maxlength="120" data-submit-contact value="' +
        esc(active.entry.contact || "") + '"></label><button type="button" class="is-primary" data-submit-channel="firestore">' +
        esc(t("submit.firestoreAction")) + '</button></div>' : '<p>' + esc(t("submit.firestoreUnavailable")) + '</p>') +
      '<div class="contribution-channel"><strong>' + esc(t("submit.issueForm")) + '</strong><button type="button" data-submit-channel="issue">' +
        esc(t("submit.issueAction")) + '</button></div>' +
      (channels.token ? '<div class="contribution-channel"><strong>' + esc(t("submit.token")) + '</strong><button type="button" data-submit-channel="token">' +
        esc(t("submit.tokenAction")) + '</button></div>' : '') +
      (channels.mailto ? mailChannelHtml(record) : '') + '</div>' +
      (active.signedIn ? '<details class="contribution-token"' + (!active.token ? ' open' : '') + '><summary>' + esc(tokenText.title) + '</summary>' +
        (active.account ? '<p>' + esc(tokenText.account) + '</p>' : '') +
        '<label>' + esc(t("submit.tokenField")) + '<input type="password" autocomplete="off" data-submit-token></label>' +
        '<label><input type="checkbox" data-submit-token-remember> ' + esc(t("submit.tokenRemember")) + '</label>' +
        '<p><a href="' + esc(tokenCreate) + '" target="_blank" rel="noopener">' + esc(tokenText.help) + '</a></p>' +
        '<button type="button" data-token-check>' + esc(t("submit.tokenCheck")) + '</button>' +
        (active.token ? '<button type="button" data-token-disconnect>' + esc(t("submit.tokenDisconnect")) + '</button>' : '') + '</details>' : '') +
      '<p class="contribution-submit-message" data-submit-message role="status" aria-live="polite"></p>' +
      '<button type="button" data-submit-view hidden>' + esc(t("submit.viewStatus")) + '</button></section>';
  }

  function renderPanel() {
    if (typeof document === "undefined" || !active) return;
    var host = document.querySelector("#contributions-drawer [data-contributions-list]");
    if (!host) return;
    active.channels = availableChannels({ role: active.role, kind: active.entry.record.kind,
      signedIn: active.signedIn, hasToken: !!active.token });
    host.innerHTML = panelHtml(active.channels);
  }

  function panelClick(event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var panel = target.closest("[data-contribution-submit-panel]");
    if (!panel) return;
    event.stopPropagation();
    if (target.closest("[data-submit-cancel]")) { if (ui) ui.openDrawer("contributions"); active = null; return; }
    if (target.closest("[data-submit-view]")) {
      if (active && active.resolve) active.resolve({ ok: true });
      active = null;
      if (ui) { ui.update(); ui.openDrawer("contributions"); }
      return;
    }
    if (target.closest("[data-token-check]")) { checkToken(); return; }
    if (target.closest("[data-token-disconnect]")) { disconnectToken(); return; }
    var button = target.closest("[data-submit-channel]");
    if (!button) return;
    ({ firestore: submitFirestore, issue: submitIssueForm, token: submitToken, mailto: submitMailto }[
      button.getAttribute("data-submit-channel")
    ] || function () {})();
  }

  function panelChange(event) {
    if (!active || !event.target || !event.target.matches("[data-submit-notify]")) return;
    try {
      updateStoredRecord(applySubmitPatch(active.entry.record, { notify: { email: !!event.target.checked } }));
    } catch (err) { showError(err); }
  }

  function submit(entry) {
    if (!entry || !entry.record || typeof document === "undefined") return Promise.reject(new Error("invalid_entry"));
    var rolePromise = root.AiAccess && root.AiAccess.contributions && typeof root.AiAccess.contributions.role === "function"
      ? root.AiAccess.contributions.role() : Promise.resolve("anonymous");
    return Promise.resolve(rolePromise).catch(function () { return "anonymous"; }).then(function (role) {
      return new Promise(function (resolve, reject) {
        active = { entry: clone(entry), role: role || "anonymous", signedIn: signedIn(), user: currentUser(), token: safeGet(TOKEN_KEY) || "",
          account: "", resolve: resolve, reject: reject };
        renderPanel();
      });
    });
  }

  function thumbEntryKey(subject, textHash) {
    var value = core && core.canonicalJson ? core.canonicalJson(subject || {}) : JSON.stringify(subject || {});
    return value + "|" + String(textHash || "");
  }

  function replaceThumb(record, action) {
    var copy = clone(record || {});
    copy.action = action;
    copy.created_at = new Date().toISOString();
    return copy;
  }

  function attr(node, name) {
    return node && node.getAttribute ? node.getAttribute(name) || "" : "";
  }

  function voteContext(bar) {
    var cfg = root.__autodocsRelease || {}, universe = attr(bar, "data-universe") || cfg.page || "adaptive";
    var release = attr(bar, "data-release") || attr(bar, "data-fragment-release");
    var selected = typeof document !== "undefined" && document.querySelector("#nav-release [data-release][aria-current]");
    if (!release && selected) release = attr(selected, "data-release");
    var view = parseInt(attr(bar, "data-view"), 10);
    if (!isFinite(view)) view = root.AutodocsViews && isFinite(root.AutodocsViews.view) ? root.AutodocsViews.view : 0;
    return { universe: universe, release: release, view: view, lang: document.documentElement.lang || "de",
      title: document.title, page: root.location && root.location.pathname, role: "anonymous", channel_identity: "anonymous",
      revision: root.__autodocsRevision || "unknown", isRelease: function () { return true; } };
  }

  function thumbState(bar) {
    var node = bar.querySelector("[data-contribution-thumb-state]");
    if (!node) {
      node = document.createElement("span");
      node.setAttribute("data-contribution-thumb-state", "");
      node.className = "contribution-thumb-state";
      bar.appendChild(node);
    }
    return node;
  }

  function renderThumbStates() {
    var bars = document.querySelectorAll(".entry-contribution-bar"), i;
    for (i = 0; i < bars.length; i++) thumbState(bars[i]);
  }

  function inlineThumbState(bar, key, isError) {
    var node = thumbState(bar);
    node.textContent = t(key);
    node.classList.toggle("is-error", !!isError);
  }

  function sendThumb(button, bar) {
    if (!ui || !ui.recordFromSeed) return;
    var state = thumbState(bar);
    state.textContent = "";
    state.classList.remove("is-error");
    var raw = attr(button, "data-contribute-thumb"), action = raw === "down" || raw === "thumbs_down" ? "thumbs_down" : "thumbs_up";
    var sha = attr(bar, "data-fragment-sha") || attr(button, "data-fragment-sha");
    var context = voteContext(bar), record;
    try {
      record = ui.recordFromSeed({ element: bar, kind: "feedback", action: action, body: {}, seen: { fragment_sha256: sha } }, context);
    } catch (err) { inlineThumbState(bar, "submit.thumbError", true); return; }
    var key = thumbEntryKey(record.subject, sha), entries = store() ? store().list() : [], previous = null, i;
    for (i = 0; i < entries.length; i++) if (entries[i].channel_ref === "vote:" + key) previous = entries[i];
    if (previous) { record = replaceThumb(record, action); record.id = previous.record.id; }
    button.disabled = true;
    var sending;
    try { sending = contributionAccess().sendVote(record); }
    catch (err) { inlineThumbState(bar, "submit.thumbError", true); button.disabled = false; return; }
    Promise.resolve(sending).then(function () {
      var stored;
      if (previous) stored = store().update(previous.record.id, record);
      else { stored = store().add(record); store().setState(stored.record.id, "eingereicht", { channel_ref: "vote:" + key }); }
      var buttons = bar.querySelectorAll("[data-contribute-thumb]"), j;
      for (j = 0; j < buttons.length; j++) buttons[j].setAttribute("aria-pressed",
        buttons[j] === button ? "true" : "false");
      inlineThumbState(bar, previous ? "submit.thumbReplaced" : "submit.thumbSent", false);
    }).catch(function () { inlineThumbState(bar, "submit.thumbError", true); }).then(function () { button.disabled = false; });
  }

  function documentClick(event) {
    var button = event.target && event.target.closest && event.target.closest("[data-contribute-thumb]");
    if (!button || button.closest(".ai-variant-badge")) return;
    var bar = button.closest(".entry-contribution-bar");
    if (!bar) return;
    event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === "function") event.stopImmediatePropagation();
    sendThumb(button, bar);
  }

  function bind(nextUi) {
    if (!nextUi) return;
    ui = nextUi;
    ui.submit = submit;
    renderThumbStates();
  }

  if (typeof document !== "undefined") {
    document.addEventListener("click", panelClick);
    document.addEventListener("change", panelChange);
    document.addEventListener("click", documentClick, true);
    root.addEventListener("autodocs:contributions-ready", function (event) { bind(event && event.detail); });
    root.addEventListener("autodocs:i18n-ready", function () { if (active) renderPanel(); });
    if (root.AutodocsContributions) bind(root.AutodocsContributions);
  }

  return {
    submit: submit,
    availableChannels: availableChannels,
    transportError: transportError,
    assertGithubApiUrl: assertGithubApiUrl,
    tokenDialogText: tokenDialogText,
    thumbEntryKey: thumbEntryKey,
    replaceThumb: replaceThumb,
    ensureReceipt: ensureReceipt,
    applySubmitPatch: applySubmitPatch,
    externalIndexChannel: externalIndexChannel,
    _remember: remember,
    notifyAvailable: notifyAvailable,
    clipboardDecision: clipboardDecision,
    mailChannelHtml: mailChannelHtml,
    _bind: bind
  };
});
