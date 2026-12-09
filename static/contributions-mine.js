/* contributions-mine.js — AP10 personal receipt and steward views. */
(function (root, factory) {
  var api = factory(root, root.ContributionsI18n);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ContributionsMine = api;
})(typeof self !== "undefined" ? self : this, function (root, i18n) {
  "use strict";

  var SEEN_KEY = "autodocs-contributions-seen";
  var ui = null, drawer = null, role = "anonymous", rows = [], stewardRows = [];
  var refreshing = false, stewardRefreshing = false;

  function t(key, vars) { return i18n && i18n.t ? i18n.t(key, vars) : key; }
  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function clone(value) { return value == null ? value : JSON.parse(JSON.stringify(value)); }
  function own(obj, key) { return obj != null && Object.prototype.hasOwnProperty.call(obj, key); }
  function arr(value) {
    if (Array.isArray(value)) return value;
    return value && typeof value !== "string" && typeof value.length === "number" ? Array.prototype.slice.call(value) : [];
  }
  function access() { return root.AiAccess && root.AiAccess.contributions; }
  function isStaff(value) { return value === "curator" || value === "admin"; }
  // Kurations-Warteschlange im Sprachbaum der Seite (Präfix aus der Kopfzeile, wie site-shell.js).
  function queueHref() {
    var shell = root.document && root.document.querySelector("header.shell[data-shell-lang-prefix]");
    return (shell ? shell.getAttribute("data-shell-lang-prefix") : "") + "curation.html";
  }
  function receiptOf(value) {
    value = value || {};
    return value.receipt || value._receipt || value.record && value.record.receipt || "";
  }
  function idOf(value) {
    value = value || {};
    return value.id || value._id || value.record && value.record.id || "";
  }
  function subjectOf(value) { return clone(value.subject || value.record && value.record.subject || {}); }
  function dateOf(value) { return value.created_at || value.created || value.updated || value.record && value.record.created_at || ""; }

  function blankRow(value) {
    var record = value.record || value, rawId = idOf(value), rawReceipt = receiptOf(value);
    if (!rawReceipt && /^rc_/.test(String(value._id || ""))) {
      rawReceipt = value._id;
      rawId = value.id || value.record && value.record.id || "";
    }
    return {
      key: rawId || rawReceipt, id: rawId, receipt: rawReceipt,
      record: value.record ? clone(value.record) : null,
      kind: record.kind || value.kind || "", action: record.action || value.action || "",
      subject: subjectOf(value), seen: clone(record.seen || value.seen || {}), created: dateOf(value), channel: value.channel || value.channel_ref || "",
      state: value.state || "", status: value.status || "", result: clone(value.result || null),
      firestore: false, hasIndex: false
    };
  }

  function overlay(target, source) {
    ["id", "receipt", "kind", "action", "created", "channel", "state", "status"].forEach(function (key) {
      if (source[key]) target[key] = source[key];
    });
    if (source.record) target.record = source.record;
    if (source.subject && Object.keys(source.subject).length) target.subject = source.subject;
    if (source.seen && Object.keys(source.seen).length) target.seen = source.seen;
    if (source.result != null) target.result = source.result;
    target.firestore = target.firestore || source.firestore;
    target.hasIndex = target.hasIndex || source.hasIndex;
    target.key = target.id || target.receipt || target.key;
    return target;
  }

  function mergeRows(local, mine, index, statuses) {
    var output = [], aliases = {};
    function put(raw, flags) {
      var next = blankRow(raw), keys = [next.id, next.receipt].filter(Boolean), existing = null, i;
      for (i = 0; i < keys.length; i++) if (aliases[keys[i]]) existing = aliases[keys[i]];
      if (!existing) { existing = next; output.push(existing); }
      else overlay(existing, next);
      if (flags) overlay(existing, flags);
      [existing.id, existing.receipt].filter(Boolean).forEach(function (key) { aliases[key] = existing; });
    }
    arr(local).forEach(function (item) { put(item); });
    arr(mine).forEach(function (item) { put(item, { firestore: true }); });
    arr(index).forEach(function (item) { put(item, { hasIndex: true }); });
    arr(statuses).forEach(function (item) { put(item); });
    output.forEach(function (item) {
      item.key = item.id || item.receipt;
      if (!item.channel) item.channel = item.firestore ? "firestore" : item.receipt ? "github/email" : "browser";
    });
    return output.sort(function (a, b) { return String(b.created).localeCompare(String(a.created)); });
  }

  function publishedView(result) {
    var value = result && result.published_in;
    if (value && typeof value === "object") return value.view == null ? (value.label || value.release || "") : value.view;
    if (typeof value === "string") {
      var match = /(?:sicht|view)\s*([0-9]+)/i.exec(value);
      return match ? match[1] : value;
    }
    return "";
  }
  function stateLabel(row) {
    var status = row.status || row.state || "";
    if (row.state === "entwurf") return { key: "mine.state.browser", vars: {} };
    if (status === "eingereicht") return { key: "mine.state.submitted", vars: {} };
    if (status === "neu" || status === "empfangen") return { key: "mine.state.received", vars: {} };
    if (status === "in_pruefung" || status === "unklar") return { key: "mine.state.reviewing", vars: {} };
    if (status === "angenommen") return { key: "mine.state.accepted", vars: {} };
    if (status === "veroeffentlicht") return { key: "mine.state.published", vars: { view: publishedView(row.result) || "–" } };
    if (["zurueckgestellt", "abgelehnt", "gegenstandslos", "erledigt", "verworfen"].indexOf(status) !== -1) {
      return { key: "mine.state." + status, vars: {} };
    }
    return { key: "mine.state.submitted", vars: {} };
  }

  function processed(row) {
    return !!row.status && ["neu", "eingereicht", "empfangen"].indexOf(row.status) === -1;
  }
  function actionsFor(row) {
    var result = [];
    if (row.state === "entwurf") return ["submit", "delete_local"];
    if (row.state === "eingereicht" && !row.status) result.push("resubmit");
    if (row.firestore && row.status === "neu") result.push("withdraw");
    if (processed(row) && row.kind === "kuratierung" && row.id) result.push("revert");
    if (row.state) result.push("delete_local");
    if (row.hasIndex && row.receipt) result.push("revoke_notify");
    else if (row.state !== "entwurf") result.push("revoke_unavailable");
    return result;
  }

  function filterRows(items, filters) {
    filters = filters || {};
    return arr(items).filter(function (row) {
      var subject = row.subject || {}, status = row.status || row.state;
      return (!filters.kind || row.kind === filters.kind) &&
        (!filters.role || row.role === filters.role) &&
        (!filters.universe || subject.universe === filters.universe) &&
        (!filters.release || subject.release === filters.release) &&
        (!filters.view || String(subject.view) === String(filters.view)) &&
        (!filters.status || status === filters.status);
    });
  }

  function safeGetSeen() {
    try { return root.localStorage ? JSON.parse(root.localStorage.getItem(SEEN_KEY) || "{}") : {}; }
    catch (err) { return {}; }
  }
  function statusToken(row) {
    return String(row.status || row.state || "");
  }
  function unreadCount(items, seen) {
    seen = seen || {};
    return arr(items).reduce(function (count, row) {
      if (row.state === "entwurf") return count + 1;
      return row.key && seen[row.key] !== statusToken(row) ? count + 1 : count;
    }, 0);
  }
  function markSeen() {
    var seen = safeGetSeen();
    rows.forEach(function (row) { if (row.key && row.state !== "entwurf") seen[row.key] = statusToken(row); });
    try { if (root.localStorage) root.localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (err) {}
    updateCounts();
  }

  function uniqueOptions(items, getter) {
    var values = {};
    arr(items).forEach(function (row) { var value = getter(row); if (value !== "" && value != null) values[value] = true; });
    return Object.keys(values).sort();
  }
  function option(value, label) { return '<option value="' + esc(value) + '">' + esc(label) + '</option>'; }
  function filtersHtml(items, steward) {
    var prefix = steward ? "steward" : "mine", kinds = ["feedback", "review", "kuratierung"];
    var statuses = uniqueOptions(items, function (row) { return row.status || row.state; });
    return '<div class="contribution-filters" data-' + prefix + '-filters>' +
      '<label>' + esc(t("mine.column.kind")) + '<select data-filter="kind">' + option("", t("mine.filter.all")) + kinds.map(function (v) { return option(v, t("kind." + v)); }).join("") + '</select></label>' +
      (steward ? '<label>' + esc(t("steward.role")) + '<select data-filter="role">' + option("", t("mine.filter.all")) +
        uniqueOptions(items, function (row) { return row.role; }).map(function (v) { return option(v, v); }).join("") + '</select></label>' : '') +
      '<label>' + esc(t("mine.filter.universe")) + '<select data-filter="universe">' + option("", t("mine.filter.all")) +
        uniqueOptions(items, function (row) { return (row.subject || {}).universe; }).map(function (v) { return option(v, t("universe." + v)); }).join("") + '</select></label>' +
      '<label>' + esc(t("mine.filter.release")) + '<select data-filter="release">' + option("", t("mine.filter.all")) +
        uniqueOptions(items, function (row) { return (row.subject || {}).release; }).map(function (v) { return option(v, v); }).join("") + '</select></label>' +
      (steward ? '<label>' + esc(t("mine.filter.view")) + '<select data-filter="view">' + option("", t("mine.filter.all")) +
        uniqueOptions(items, function (row) { return (row.subject || {}).view; }).map(function (v) { return option(v, v); }).join("") + '</select></label>' : '') +
      '<label>' + esc(t("mine.column.state")) + '<select data-filter="status">' + option("", t("mine.filter.all")) +
        statuses.map(function (v) { return option(v, t("mine.rawState." + v)); }).join("") + '</select></label></div>';
  }
  function readFilters(host, selector) {
    var result = {};
    if (!host) return result;
    arr(host.querySelectorAll(selector + " [data-filter]")).forEach(function (node) { result[node.getAttribute("data-filter")] = node.value; });
    return result;
  }
  function reference(row) {
    var subject = row.subject || {}, target = subject.title || subject.element_id || subject.question_id ||
      subject.fragment && (subject.fragment.slug || subject.fragment.id || subject.fragment.kind) || "–";
    return target + " · " + (subject.release || "–") + " · " + t("chip.view") + " " + (subject.view == null ? "–" : subject.view);
  }
  function formatDate(value) {
    try { return value ? new Date(value).toLocaleString() : "–"; } catch (err) { return value || "–"; }
  }
  function safeHref(value) { return /^(?:https?:|\/|\.\.?(?:\/|$))/i.test(String(value || "")) ? String(value) : ""; }
  function resultHtml(result) {
    if (!result) return "–";
    var html = [], changes = arr(result.changes), reason = result.reason || result.message_to_author || "";
    if (reason) html.push('<p class="contribution-result-reason">' + esc(reason) + '</p>');
    if (changes.length) html.push('<ul class="contribution-changes">' + changes.map(function (change) {
      var label = change.what || change.where || t("mine.result.change"), href = safeHref(change.url || change.href || change.where);
      return '<li>' + (href ? '<a href="' + esc(href) + '">' + esc(label) + '</a>' : esc(label)) + '</li>';
    }).join("") + '</ul>');
    return html.join("") || esc(result.decision || "–");
  }
  function actionButtons(row) {
    return actionsFor(row, role).map(function (action) {
      if (action === "revoke_unavailable") return '<span class="contribution-action-note">' + esc(t("mine.revokeUnavailable")) + '</span>';
      return '<button type="button" data-mine-action="' + action + '">' + esc(t("mine.action." + action)) + '</button>';
    }).join("");
  }
  function mineRowHtml(row) {
    var label = stateLabel(row);
    return '<tr data-mine-key="' + esc(row.key) + '"><td>' + esc(t("kind." + row.kind)) + '</td><td>' + esc(t("action." + row.action)) +
      '</td><td>' + esc(reference(row)) + '</td><td>' + esc(formatDate(row.created)) + '</td><td>' + esc(row.channel || "–") +
      '</td><td><span class="contribution-state is-' + esc(row.status || row.state) + '">' + esc(t(label.key, label.vars)) +
      '</span></td><td>' + resultHtml(row.result) + '</td><td><div class="contribution-actions">' + actionButtons(row) + '</div></td></tr>';
  }

  function renderMine() {
    if (!drawer) return;
    var host = drawer.querySelector('[data-drawer-tab="mine"]'), filtered;
    if (!host) return;
    var previous = readFilters(host, "[data-mine-filters]");
    filtered = filterRows(rows, previous);
    host.innerHTML = '<div class="contribution-view-head"><div><h3>' + esc(t("mine.title")) + '</h3><p>' + esc(t("mine.browserHint")) +
      '</p></div><button type="button" data-mine-refresh>' + esc(t("mine.refresh")) + '</button></div>' + filtersHtml(rows, false) +
      (refreshing ? '<p class="contribution-loading">' + esc(t("mine.loading")) + '</p>' : '') +
      '<div class="contribution-table-wrap"><table class="contribution-table"><thead><tr>' +
      ["kind", "action", "reference", "date", "channel", "state", "result", "actions"].map(function (key) {
        return '<th scope="col">' + esc(t("mine.column." + key)) + '</th>';
      }).join("") + '</tr></thead><tbody>' + (filtered.length ? filtered.map(mineRowHtml).join("") :
        '<tr><td colspan="8">' + esc(t("mine.empty")) + '</td></tr>') + '</tbody></table></div>';
    Object.keys(previous).forEach(function (key) { var node = host.querySelector('[data-filter="' + key + '"]'); if (node) node.value = previous[key]; });
  }

  function localEntries() { return ui && ui.store ? ui.store.list() : []; }
  function refreshMine(mark) {
    if (refreshing) return Promise.resolve(rows);
    refreshing = true; renderMine();
    var api = access(), local = localEntries();
    var minePromise = api && api.mine ? Promise.resolve(api.mine()).then(function (value) { return value && value.items || []; }, function () { return []; }) : Promise.resolve([]);
    var indexPromise = api && api.index ? Promise.resolve(api.index()).catch(function () { return []; }) : Promise.resolve([]);
    return Promise.all([minePromise, indexPromise]).then(function (parts) {
      var receipts = {}, all = local.concat(parts[0], parts[1]);
      all.forEach(function (item) { var receipt = receiptOf(item); if (receipt) receipts[receipt] = true; });
      return Promise.all(Object.keys(receipts).map(function (receipt) {
        return api && api.status ? Promise.resolve(api.status(receipt)).then(function (value) {
          return value ? Object.assign({ receipt: receipt }, value) : null;
        }, function () { return null; }) : null;
      })).then(function (statuses) { rows = mergeRows(local, parts[0], parts[1], statuses.filter(Boolean)); });
    }).then(function () {
      refreshing = false; renderMine(); if (mark) markSeen(); else updateCounts(); return rows;
    }, function () { refreshing = false; renderMine(); return rows; });
  }

  function draftFor(row, action) {
    var seed = { kind: "kuratierung", action: action, subject: clone(row.subject || {}), seen: clone(row.seen || {}), body: {} };
    seed.body.contribution_id = row.id || row.receipt || row.key;
    return seed;
  }
  function findRow(key, items) { return arr(items).filter(function (row) { return row.key === key || row.id === key; })[0]; }
  function mineAction(row, action) {
    var api = access();
    if (action === "submit" || action === "resubmit") {
      var entry = localEntries().filter(function (item) { return item.record && item.record.id === row.id; })[0];
      if (entry && ui && ui.submit) ui.submit(entry);
    } else if (action === "delete_local" && ui && ui.store) {
      ui.store.remove(row.id); ui.update(); refreshMine(false);
    } else if (action === "withdraw" && api && api.withdraw) {
      Promise.resolve(api.withdraw(row.id)).then(function () { return refreshMine(false); });
    } else if (action === "revoke_notify" && api && api.revokeNotify) {
      Promise.resolve(api.revokeNotify(row.receipt)).then(function () { return refreshMine(false); });
    } else if (action === "revert" && ui) ui.openComposer(draftFor(row, "revert"));
  }

  function stewardRowHtml(row) {
    var subject = row.subject || {}, status = row.status || "neu";
    var canConfirm = (row.kind === "kuratierung" && status === "zurueckgestellt") || (row.kind === "review" && status === "unklar");
    var buttons = canConfirm ? '<button type="button" data-steward-action="confirm">' + esc(t("steward.confirm")) + '</button>' : '';
    if (role === "admin") buttons += '<button type="button" data-steward-action="reject">' + esc(t("steward.reject")) + '</button>' +
      ["in_pruefung", "erledigt", "verworfen"].map(function (next) { return '<button type="button" data-steward-action="' + next + '">' + esc(t("steward." + next)) + '</button>'; }).join("");
    return '<tr data-steward-key="' + esc(row.key) + '"><td>' + esc(t("kind." + row.kind)) + '</td><td>' + esc(row.role || "–") +
      '</td><td>' + esc(reference(row)) + '</td><td>' + esc(formatDate(row.created)) + '</td><td>' + esc(status) +
      '</td><td>' + resultHtml(row.result) + '</td><td><div class="contribution-actions">' + buttons + '</div></td></tr>';
  }
  function renderSteward() {
    if (!drawer) return;
    var host = drawer.querySelector('[data-drawer-tab="steward"]');
    if (!host || !isStaff(role)) return;
    var previous = readFilters(host, "[data-steward-filters]"), filtered = filterRows(stewardRows, previous);
    host.innerHTML = '<div class="contribution-view-head"><div><h3>' + esc(t("steward.title")) + '</h3><p>' + esc(t("steward.note")) +
      '</p></div><button type="button" data-steward-refresh>' + esc(t("mine.refresh")) + '</button></div>' + filtersHtml(stewardRows, true) +
      (stewardRefreshing ? '<p class="contribution-loading">' + esc(t("mine.loading")) + '</p>' : '') +
      '<div class="contribution-table-wrap"><table class="contribution-table"><thead><tr>' +
      ["kind", "role", "reference", "date", "state", "result", "actions"].map(function (key) { return '<th scope="col">' + esc(t(key === "role" ? "steward.role" : "mine.column." + key)) + '</th>'; }).join("") +
      '</tr></thead><tbody>' + (filtered.length ? filtered.map(stewardRowHtml).join("") : '<tr><td colspan="7">' + esc(t("steward.empty")) + '</td></tr>') +
      '</tbody></table></div><p class="contribution-repository-note">' + esc(t("steward.repositoryNote")) + '</p>' +
      '<p class="contribution-admin-links">' + esc(t("steward.adminPointer")) + '</p>' +
      '<p class="contribution-admin-links"><a class="no-router" href="' + esc(queueHref()) + '">' + esc(t("cq.open")) + '</a></p>';
    Object.keys(previous).forEach(function (key) { var node = host.querySelector('[data-filter="' + key + '"]'); if (node) node.value = previous[key]; });
  }
  function refreshSteward() {
    if (!isStaff(role) || stewardRefreshing) return Promise.resolve(stewardRows);
    var api = access(); stewardRefreshing = true; renderSteward();
    return Promise.resolve(api && api.listForSteward ? api.listForSteward({ limit: 200 }) : []).then(function (items) {
      stewardRows = arr(items).map(function (item) { var row = blankRow(item); row.key = row.id; row.role = item.role || item.author_role || ""; return row; });
      stewardRefreshing = false; renderSteward(); updateAdminBadge(); return stewardRows;
    }, function () { stewardRefreshing = false; renderSteward(); return stewardRows; });
  }
  function stewardAction(row, action) {
    var api = access();
    if (action === "confirm" && ui) {
      ui.addDraft(draftFor(row, "confirm")); ui.openDrawer("contributions");
    } else if (api && api.setStatus && role === "admin") {
      var patch = { status: action };
      if (action === "reject") {
        patch.status = "abgelehnt";
        patch.result = { decision: "abgelehnt", reason: root.prompt ? root.prompt(t("steward.rejectReason"), "") || "" : "" };
      }
      Promise.resolve(api.setStatus(row.id, patch)).then(refreshSteward);
    }
  }

  function updateAdminBadge() {
    if (typeof document === "undefined") return;
    var button = document.querySelector("[data-contributions-open], [data-review-open]");
    var badge = document.querySelector("[data-feedback-new]");
    if (role === "admin" && !badge && button) {
      badge = document.createElement("span"); badge.className = "feedback-new"; badge.setAttribute("data-feedback-new", ""); button.appendChild(badge);
    }
    if (badge) { badge.textContent = String(role === "admin" ? stewardRows.filter(function (row) { return (row.status || "neu") === "neu"; }).length : 0); badge.hidden = role !== "admin"; }
  }
  function updateCounts(base, store) {
    if (store && !ui) ui = { store: store };
    var local = localEntries();
    if (!rows.length && local.length) rows = mergeRows(local, [], [], []);
    var total = unreadCount(rows, safeGetSeen()), nodes, i;
    if (typeof document !== "undefined") {
      nodes = document.querySelectorAll("[data-review-count]");
      for (i = 0; i < nodes.length; i++) nodes[i].textContent = String(total);
      updateAdminBadge();
    }
    if (base) base.reviewCount = total;
    return base || { reviewCount: total };
  }

  function addTabs() {
    if (!drawer) return;
    var nav = drawer.querySelector(".contributions-tabs");
    if (!nav) return;
    if (!nav.querySelector('[data-contributions-tab="mine"]')) {
      nav.insertAdjacentHTML("beforeend", '<button type="button" role="tab" data-contributions-tab="mine">' + esc(t("mine.tab")) + '</button>');
    }
    if (isStaff(role) && !nav.querySelector('[data-contributions-tab="steward"]')) {
      nav.insertAdjacentHTML("beforeend", '<button type="button" role="tab" data-contributions-tab="steward">' + esc(t("steward.tab")) + '</button>');
    }
  }
  function resolveRole() {
    var api = access(), fn = root.AiAccess && root.AiAccess.role || api && api.role;
    if (!fn) return Promise.resolve(role);
    return Promise.resolve(fn.call(root.AiAccess)).then(function (value) {
      role = value || "anonymous"; addTabs(); updateAdminBadge(); if (isStaff(role)) refreshSteward(); return role;
    }, function () { return role; });
  }
  function mount(nextDrawer, nextUi) {
    drawer = nextDrawer || drawer; ui = nextUi || ui; addTabs(); bindDrawer(); resolveRole(); refreshMine(false);
  }
  function onTab(tab) {
    resolveRole();
    if (tab === "mine") refreshMine(true);
    if (tab === "steward" && isStaff(role)) refreshSteward();
  }
  function bindDrawer() {
    if (!drawer || drawer.getAttribute("data-mine-bound") === "1") return;
    drawer.setAttribute("data-mine-bound", "1");
    drawer.addEventListener("click", function (event) {
      var target = event.target, rowNode, row;
      if (target.closest("[data-mine-refresh]")) { refreshMine(true); return; }
      if (target.closest("[data-steward-refresh]")) { refreshSteward(); return; }
      var action = target.closest("[data-mine-action]");
      if (action) { rowNode = action.closest("[data-mine-key]"); row = findRow(rowNode && rowNode.getAttribute("data-mine-key"), rows); if (row) mineAction(row, action.getAttribute("data-mine-action")); return; }
      action = target.closest("[data-steward-action]");
      if (action) { rowNode = action.closest("[data-steward-key]"); row = findRow(rowNode && rowNode.getAttribute("data-steward-key"), stewardRows); if (row) stewardAction(row, action.getAttribute("data-steward-action")); }
    });
    drawer.addEventListener("change", function (event) {
      if (event.target.closest("[data-mine-filters]")) renderMine();
      if (event.target.closest("[data-steward-filters]")) renderSteward();
    });
  }

  if (typeof document !== "undefined") {
    root.addEventListener("autodocs:contributions-ready", function (event) { ui = event && event.detail; });
    root.addEventListener("autodocs:contributions-changed", function () { refreshMine(false); });
    root.addEventListener("autodocs:i18n-ready", function () {
      if (!drawer) return;
      var mineTab = drawer.querySelector('[data-contributions-tab="mine"]'), stewardTab = drawer.querySelector('[data-contributions-tab="steward"]');
      if (mineTab) mineTab.textContent = t("mine.tab");
      if (stewardTab) stewardTab.textContent = t("steward.tab");
      renderMine();
      renderSteward();
    });
  }
  return { mergeRows: mergeRows, stateLabel: stateLabel, actionsFor: actionsFor, filterRows: filterRows,
    unreadCount: unreadCount, isStaff: isStaff, draftFor: draftFor, mount: mount, onTab: onTab, updateCounts: updateCounts,
    refresh: refreshMine };
});
