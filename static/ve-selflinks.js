"use strict";

{
  const selector = "a[href]";
  const labelAttributes = ["class", "id", "title", "lang", "dir", "aria-label"];

  function explorerPageKey(url) {
    const query = new URLSearchParams(url.search);
    if (query.get("tab") === "el") query.delete("tab");
    if (query.get("view") === "ver") query.delete("view");
    query.delete("hz");
    query.delete("hs");
    query.sort();
    return url.origin + url.pathname + "?" + query.toString();
  }

  function resolveTarget(href, base) {
    if (!href || href === "#") return null;
    try {
      return new URL(href, base);
    } catch (error) {
      return null;
    }
  }

  function changesFocus(target, current, name) {
    return target.searchParams.has(name) &&
      target.searchParams.get(name) !== current.searchParams.get(name);
  }

  function currentPageLink(href, current, base, currentKey) {
    const target = resolveTarget(href, base);
    if (!target || explorerPageKey(target) !== currentKey) return false;
    // Ausdrückliche Sprünge bleiben erreichbar.
    if (target.hash && target.hash !== current.hash) return false;
    return !changesFocus(target, current, "hs") && !changesFocus(target, current, "hz");
  }

  function replaceLabel(anchor) {
    const label = document.createElement("strong");
    for (const name of labelAttributes) {
      if (anchor.hasAttribute(name)) label.setAttribute(name, anchor.getAttribute(name));
    }
    label.setAttribute("aria-current", "page");
    label.append(...anchor.childNodes);
    anchor.replaceWith(label);
    return label;
  }

  function markAnchor(state, anchor, current, key) {
    if (anchor.hasAttribute("download")) return;
    if (!currentPageLink(anchor.getAttribute("href"), current, document.baseURI, key)) return;
    state.links.set(replaceLabel(anchor), anchor);
  }

  function restoreAnchor(label, anchor) {
    anchor.append(...label.childNodes);
    label.replaceWith(anchor);
  }

  function cleanLabels(state, changed) {
    for (const [label, anchor] of state.links) {
      if (state.root.contains(label) && !changed) continue;
      if (state.root.contains(label)) restoreAnchor(label, anchor);
      state.links.delete(label);
    }
  }

  function collectAnchors(node, anchors) {
    if (node.nodeType !== 1) return;
    if (node.matches(selector)) anchors.add(node);
    node.querySelectorAll(selector).forEach(anchor => anchors.add(anchor));
  }

  function mutationAnchors(records) {
    const anchors = new Set();
    for (const record of records) {
      const nodes = record.type === "attributes" ? [record.target] : record.addedNodes;
      nodes.forEach(node => collectAnchors(node, anchors));
    }
    return anchors;
  }

  function refreshLinks(state, records = []) {
    const current = new URL(window.location.href);
    const changed = current.href !== state.url;
    cleanLabels(state, changed);
    state.url = current.href;
    const key = explorerPageKey(current);
    const anchors = changed ? state.root.querySelectorAll(selector) : mutationAnchors(records);
    for (const anchor of anchors) {
      if (state.root.contains(anchor)) markAnchor(state, anchor, current, key);
    }
  }

  function wrapHistory(method, refresh) {
    const original = window.history[method];
    window.history[method] = function (...args) {
      const result = original.apply(this, args);
      refresh();
      return result;
    };
  }

  function watchExplorer(root) {
    const state = { root, links: new Map(), url: "" };
    const refresh = () => refreshLinks(state);
    new MutationObserver(records => refreshLinks(state, records)).observe(root, {
      subtree: true, childList: true, attributes: true, attributeFilter: ["href"]
    });
    window.addEventListener("popstate", refresh);
    window.addEventListener("hashchange", refresh);
    wrapHistory("pushState", refresh);
    wrapHistory("replaceState", refresh);
    refresh();
  }

  function start() {
    const app = document.getElementById("ve-app");
    if (!app) return;
    const root = app.closest("main") || app.parentElement;
    const watching = Symbol.for("autodocs.ve-selflinks");
    if (!root || root[watching]) return;
    root[watching] = true;
    watchExplorer(root);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { explorerPageKey, currentPageLink };
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
}
