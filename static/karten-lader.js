/*
 * karten-lader.js — Nachlader für Datensatzkarten nach Variante D (V-KARTEN-D-1130).
 * Natives Scroll-Anchoring, bfcache-Fortsetzung, Pool-/Körper-/Kurzzeilen-Auflösung.
 */
{
  "use strict";
  const KL_NATIVE_ANCHOR = typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("overflow-anchor", "auto");
  const KL_MOD_KEYS = { Shift: 1, Control: 1, Alt: 1, Meta: 1, CapsLock: 1 };
  const KL_FOREIGN_CACHE = new Map();
  const klGlobal = () => (typeof globalThis !== "undefined" ? globalThis : window);

  function klEsc(id) { return klGlobal().CSS && typeof klGlobal().CSS.escape === "function" ? klGlobal().CSS.escape(id) : String(id); }
  function klMark(kl, name) { kl.t[name] = performance.now(); try { performance.mark("kv:" + name); } catch (e) {} }
  function klGunzip(bytes) {
    const gzip = bytes.length >= 2 && bytes[0] === 0x1f;
    if (!gzip || bytes[1] !== 0x8b) return Promise.resolve(bytes);
    if (typeof DecompressionStream !== "function") return Promise.reject(new Error("DecompressionStream fehlt"));
    const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(s).arrayBuffer().then((buf) => new Uint8Array(buf));
  }
  function klParseShard(bytes) {
    const ks = klGlobal().KShard;
    if (ks && typeof ks.parseShard === "function") return ks.parseShard(bytes);
    const nl = bytes.indexOf(10);
    if (nl < 0) throw new Error("Kartenbündel beschädigt");
    const hdr = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, nl)));
    if (!hdr || hdr.schema !== "kshard@1") throw new Error("Kartenbündel-Schema ungültig");
    if (!Array.isArray(hdr.toc)) throw new Error("Kartenbündel-Schema ungültig");
    return { toc: hdr.toc, body: bytes.subarray(nl + 1) };
  }
  function klDecodeHash(hash) {
    const raw = String(hash || "").replace(/^#/, "");
    if (!raw) return "";
    try { return decodeURIComponent(raw); } catch (e) { return raw; }
  }
  function klHashTarget(hash) {
    const text = klDecodeHash(hash);
    if (!text) return "";
    const parts = text.split("&").filter(Boolean), direct = parts.find((p) => p.indexOf("=") < 0);
    if (direct) return direct;
    const at = parts.find((p) => p.indexOf("at=") === 0);
    return at ? at.slice(3) : "";
  }
  function klExpandPool(pool, cur) {
    if (!pool || cur.indexOf("<!--kl:p:") < 0) return cur;
    for (let d = 0; d <= pool.length && cur.indexOf("<!--kl:p:") >= 0; d++) {
      const nxt = cur.replace(/<!--kl:p:(\d+)-->/g, (_, idx) => pool[+idx] || "");
      if (nxt === cur) break;
      cur = nxt;
    }
    return cur;
  }
  function klExpandRefs(st, raw, sumRaw) {
    if (!raw) return "";
    let cur = klExpandPool(st.pool, raw);
    if (cur.indexOf("<!--kl:b:") >= 0) { const b = st.bodyRaw(); cur = cur.replace(/<!--kl:b:(\d+):(\d+)-->/g, (_, a, n) => b.slice(+a, +a + +n)); }
    if (sumRaw !== undefined && cur.indexOf("<!--kl:s-->") >= 0) cur = cur.replace("<!--kl:s-->", () => sumRaw);
    return cur;
  }
  function klExpandHtml(st, raw) {
    const shell = klGlobal().AutodocsSiteShell, ctx = st.ctx();
    if (!shell || !ctx) return raw;
    return shell.fillBody(shell.expandBodyI18n(raw, ctx.cat, ctx.slots ? ctx.slots.recHistAv : null), ctx.slots);
  }
  function klRenderFrag(st, raw) {
    const tpl = st.doc.createElement("template");
    tpl.innerHTML = klExpandHtml(st, raw);
    const shell = klGlobal().AutodocsSiteShell, ctx = st.ctx();
    if (shell && ctx) { if (shell.fillChromeLabels) { try { shell.fillChromeLabels(tpl.content, ctx.cat); } catch (e) {} } }
    return tpl.content;
  }
  function klBindLoadedCard(art) {
    const g = klGlobal(), fold = g.AutodocsFold, late = g.LateContent;
    if (fold && typeof fold.applyLoadedCard === "function") { try { fold.applyLoadedCard(art); } catch (e) {} }
    if (late && typeof late.start === "function") { if (art.querySelector("[data-late-slots]:not([data-late-state])")) late.start(); }
  }
  function klOwnLazy(art) {
    const d = art.querySelector(":scope > .rec-lazy");
    if (d) return d;
    const all = art.querySelectorAll(".rec-lazy");
    for (let i = 0; i < all.length; i++) if (all[i].closest('article[data-kl="0"]') === art) return all[i];
    return null;
  }
  function klShowCardGap(doc, art, kind, detail) {
    if (!art || art.getAttribute("data-kl") !== "0") return;
    art.setAttribute("data-kl", "gap");
    const ph = klOwnLazy(art);
    if (!ph) return;
    ph.style.minHeight = "";
    if (ph.querySelector(".card-gap-note")) return;
    const note = doc.createElement("p");
    note.className = "dim card-gap-note"; note.setAttribute("data-gap-kind", kind); note.textContent = "Daten fehlen: " + detail;
    ph.appendChild(note);
  }
  function klRowRecIds(row) { return row ? (row.getAttribute("data-recs") || "").split(/\s+/).filter(Boolean) : []; }
  function klIdsFromHashLink(doc, hit) {
    const href = klDecodeHash(hit.getAttribute("href")), el = href ? doc.getElementById(href) : null;
    if (!el) return [];
    return el.classList && el.classList.contains("nsx-row") ? klRowRecIds(el) : (el.tagName === "ARTICLE" ? [href] : []);
  }
  function klExtractTargetIds(doc, target) {
    if (!target || !target.closest) return [];
    const art = target.closest('article[data-kl="0"][id]');
    if (art) return [art.id];
    const hit = target.closest("a[href^='#'], .nsx-row");
    return hit ? (hit.classList.contains("nsx-row") ? klRowRecIds(hit) : klIdsFromHashLink(doc, hit)) : [];
  }
  function klIdleSchedule(fn) { return typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(fn, { timeout: 60 }) : window.setTimeout(fn, 16); }
  function klIdleCancel(h) { if (h != null) (typeof window.cancelIdleCallback === "function" ? window.cancelIdleCallback : window.clearTimeout)(h); }
  function klCreateState(doc, cardsUrl) {
    const kl = { mode: "page", t: {}, filled: 0, rowsFilled: 0, packs: 0, bytes: 0, err: null, done: false, src: cardsUrl };
    return {
      doc, kl, dec: new TextDecoder("utf-8"), pool: null, store: Object.create(null), parsed: Object.create(null), waiting: Object.create(null),
      bodyRaw: () => doc._autodocsBodyRaw || "", ctx: () => doc._autodocsBodyCtx || null, isForeign: false,
      overviewRows: [], overviewLis: [], callbacks: [], fillHooks: [], articles: [], pendingNodes: [], pendingIdx: 0,
      ready: false, dataReady: false, dataFailed: false, aborted: false, cleaned: false, io: null, idleHandle: null, keepAnchor: false, realignQueued: false, listeners: [],
    };
  }
  function klGetEntry(st, id) {
    if (st.parsed[id]) return st.parsed[id];
    const buf = st.store[id];
    return buf ? (st.parsed[id] = JSON.parse(st.dec.decode(buf))) : null;
  }
  function klReadSlimSummary(ph) {
    const p = ph ? ph.querySelector('.rec-sum[data-kl-s="1"] > p') : null;
    if (!p) return "";
    const ell = p.querySelector(".rec-ell");
    if (ell) ell.remove();
    return p.innerHTML;
  }
  function klRestoreHead(st, art, entry) {
    const sh = art.querySelector(":scope > .rec-short");
    if (!sh) return;
    if (entry.h) { sh.replaceWith(klRenderFrag(st, klExpandRefs(st, entry.h))); return; }
    if (!entry.ht && !entry.hu) return;
    sh.classList.remove("rec-short");
    if (!sh.getAttribute("class")) sh.removeAttribute("class");
    if (entry.ht) { const ell = sh.querySelector(".rec-ell"); if (ell) ell.replaceWith(klRenderFrag(st, klExpandRefs(st, entry.ht))); }
    if (entry.hu) sh.appendChild(klRenderFrag(st, klExpandRefs(st, entry.hu)));
  }
  function klRestoreLead(st, art, entry) {
    if (!entry.lt) return;
    const ld = art.querySelector('p.lead[data-kl-l="1"]') || (st.isForeign ? null : st.doc.querySelector('p.lead[data-kl-l="1"]'));
    if (!ld) return;
    ld.removeAttribute("data-kl-l");
    const ell = ld.querySelector(".rec-ell");
    if (ell) ell.replaceWith(klRenderFrag(st, klExpandRefs(st, entry.lt)));
  }
  function klSwapCardDom(st, art, entry) {
    const ph = klOwnLazy(art), manual = !st.isForeign && !KL_NATIVE_ANCHOR && window.scrollY > 0 && art.getBoundingClientRect().bottom < 0;
    const h0 = manual ? art.offsetHeight : 0, sumRaw = klReadSlimSummary(ph);
    if (ph) ph.replaceWith(klRenderFrag(st, klExpandRefs(st, entry.c, sumRaw)));
    klRestoreHead(st, art, entry); klRestoreLead(st, art, entry); art.removeAttribute("data-kl");
    if (manual) window.scrollBy(0, art.offsetHeight - h0);
  }
  function klAfterFill(st, kind, el) {
    if (st.isForeign) return;
    if (el) klBindLoadedCard(el);
    for (let i = 0; i < st.fillHooks.length; i++) { try { st.fillHooks[i](kind, el); } catch (e) {} }
  }
  function klFillCard(st, art) {
    if (!art || art.getAttribute("data-kl") !== "0") return true;
    const entry = klGetEntry(st, art.id);
    if (!entry) {
      if (st.dataReady) klShowCardGap(art.ownerDocument || st.doc, art, "card_entry_missing", "Karteneintrag " + art.id);
      else st.waiting[art.id] = true;
      return false;
    }
    klSwapCardDom(st, art, entry);
    delete st.waiting[art.id]; st.kl.filled += 1;
    if (st.io) st.io.unobserve(art);
    klAfterFill(st, "card", art);
    return true;
  }
  function klLookupRowHtml(st, rowId, rid) {
    const e1 = rid ? klGetEntry(st, rid) : null, r1 = e1 ? e1.r : null;
    if (r1 && Object.prototype.hasOwnProperty.call(r1, rowId)) return r1[rowId];
    const e2 = klGetEntry(st, "__rows"), r2 = e2 ? e2.r : null;
    return r2 && Object.prototype.hasOwnProperty.call(r2, rowId) ? r2[rowId] : null;
  }
  function klNeedsRow(st, ds) {
    if (!ds) return false;
    const dk = ds.getAttribute("data-kl");
    return dk === "0" || (st.isForeign && dk === "page");
  }
  function klRowState(st, ds, srcRowId, recId) {
    if (!klNeedsRow(st, ds)) return null;
    const row = ds.closest ? ds.closest(".nsx-row") : null, rowId = srcRowId || (row ? row.id : "");
    if (!rowId) return null;
    return { row, rowId, rid: recId !== undefined ? recId : (row ? klRowRecIds(row)[0] || "" : "") };
  }
  function klFillRow(st, ds, srcRowId, recId) {
    const t = klRowState(st, ds, srcRowId, recId);
    if (!t) return true;
    const html = klLookupRowHtml(st, t.rowId, t.rid);
    if (html === null) {
      if (!st.dataReady) { if (t.rid) st.waiting[t.rid] = true; return false; }
      ds.removeAttribute("data-kl"); return true;
    }
    ds.appendChild(klRenderFrag(st, klExpandRefs(st, html)));
    ds.removeAttribute("data-kl"); st.kl.rowsFilled += 1;
    if (st.io) st.io.unobserve(ds);
    klAfterFill(st, "row", t.row);
    return true;
  }
  function klFillMlist(st, sp) {
    if (!sp || !sp.hasAttribute("data-kl-m")) return true;
    if (!st.dataReady) return false;
    const fb = klGetEntry(st, "__rows"), tail = fb && fb.m ? fb.m[sp.getAttribute("data-kl-m")] : null;
    sp.removeAttribute("data-kl-m");
    if (tail == null) return true;
    const ell = sp.querySelector(".rec-ell");
    if (ell) ell.replaceWith(klRenderFrag(st, klExpandRefs(st, tail)));
    if (!st.isForeign) klBindLoadedCard(sp);
    return true;
  }
  function klFillOverviewSigs(doc, li, sigs) {
    if (!sigs.length) return;
    li.textContent = "";
    Array.prototype.forEach.call(sigs, (c, i) => {
      const code = doc.createElement("code"); code.className = "sig"; code.innerHTML = c.innerHTML;
      if (i) li.appendChild(doc.createElement("br"));
      li.appendChild(code);
    });
  }
  function klFillOverview(st, item) {
    if (item.li.getAttribute("data-kl") !== "0") return true;
    const html = klLookupRowHtml(st, item.row.id, item.row.rid);
    if (html === null) {
      if (!st.dataReady) { if (item.row.rid) st.waiting[item.row.rid] = true; return false; }
      item.li.removeAttribute("data-kl"); return true;
    }
    const tmp = st.doc.createElement("div"); tmp.appendChild(klRenderFrag(st, klExpandRefs(st, html)));
    klFillOverviewSigs(st.doc, item.li, item.row.kind === "class" ? [] : tmp.querySelectorAll(".nsx-sig code"));
    const desc = tmp.querySelector(".nsx-desc");
    if (desc) item.li.insertAdjacentHTML("beforeend", ' <span class="dim">' + desc.innerHTML + "</span>");
    item.li.removeAttribute("data-kl"); klBindLoadedCard(item.li); return true;
  }
  function klFillNode(st, node) { return node.tagName === "ARTICLE" ? klFillCard(st, node) : (node.hasAttribute("data-kl-m") ? klFillMlist(st, node) : klFillRow(st, node)); }
  function klFillNeighbors(st, art, back, ahead) {
    const idx = st.articles.indexOf(art);
    if (idx < 0) return;
    for (let i = Math.max(0, idx - back), hi = Math.min(st.articles.length - 1, idx + ahead); i <= hi; i++) klFillCard(st, st.articles[i]);
  }
  function klFillId(st, id, withNeighbors) {
    if (!id) return;
    const el = st.doc.getElementById(id);
    if (el && el.tagName === "ARTICLE") { klFillCard(st, el); if (withNeighbors) klFillNeighbors(st, el, 2, 10); }
    st.doc.querySelectorAll('.nsx-row[data-recs~="' + klEsc(id) + '"] > .nsx-ds[data-kl="0"]').forEach((ds) => klFillRow(st, ds));
  }
  function klScrollClassicAnchor(doc) {
    const tid = klHashTarget(location.hash);
    if (!tid) return;
    const el = doc.getElementById(tid), entry = el && el.closest ? el.closest(".classic-entry") : null;
    if (entry) entry.scrollIntoView({ block: "start" });
  }
  function klRealign(st) {
    if (st.realignQueued || !st.keepAnchor) return;
    if (!location.hash) return;
    st.realignQueued = true;
    requestAnimationFrame(() => {
      st.realignQueued = false;
      if (!st.keepAnchor || !location.hash) return;
      const fold = window.AutodocsFold;
      if (fold && typeof fold.afterBodyReady === "function") fold.afterBodyReady();
      klScrollClassicAnchor(st.doc);
    });
  }
  function klDetachAll(st) {
    klIdleCancel(st.idleHandle); st.idleHandle = null;
    if (st.io) { st.io.disconnect(); st.io = null; }
    for (let i = 0; i < st.listeners.length; i++) st.listeners[i][0].removeEventListener(st.listeners[i][1], st.listeners[i][2], st.listeners[i][3]);
    st.listeners.length = 0;
  }
  function klPostReadyRefresh(st) {
    klMark(st.kl, "fill-done");
    const rel = window.AutodocsRelease, cs = window.ContributionsSubmit;
    if (rel && rel.refresh) { try { rel.refresh(); } catch (e) {} }
    if (cs && window.AutodocsContributions) { try { cs._bind(window.AutodocsContributions); } catch (e) {} }
    klRealign(st);
  }
  function klCleanup(st, finalState) {
    if (st.cleaned) return;
    st.cleaned = true; st.kl.done = true; klDetachAll(st); delete st.doc._autodocsBodyRaw;
    if (st.doc.documentElement) st.doc.documentElement.setAttribute("data-cards-state", finalState);
    if (finalState === "ready") klPostReadyRefresh(st);
    try { st.doc.dispatchEvent(new CustomEvent("autodocs:cards-ready", { detail: { state: finalState } })); } catch (e) {}
    st.callbacks.splice(0).forEach((cb) => { try { cb(finalState); } catch (e) {} });
  }
  function klCheckComplete(st) {
    if (st.cleaned || !st.ready) return false;
    if (!st.dataReady || st.doc.querySelector('article[data-kl="0"], .nsx-ds[data-kl="0"], li[data-kl="0"], [data-kl-m]')) return false;
    klCleanup(st, "ready"); return true;
  }
  function klIdleOverviewStep(st, t0, budget) {
    for (let i = 0; i < st.overviewLis.length; i++) {
      const item = st.overviewLis[i];
      if (item.li.getAttribute("data-kl") === "0") klFillOverview(st, item);
      if (performance.now() - t0 >= budget) return true;
    }
    return false;
  }
  function klIdleNodesStep(st, t0, budget) {
    while (st.pendingIdx < st.pendingNodes.length) {
      const node = st.pendingNodes[st.pendingIdx++];
      if (node.getAttribute("data-kl") === "0" || node.hasAttribute("data-kl-m")) klFillNode(st, node);
      if (performance.now() - t0 >= budget) break;
    }
  }
  function klRunIdleSlice(st, dl) {
    st.idleHandle = null;
    if (st.aborted || st.cleaned) return;
    if (!st.ready || !st.dataReady) return;
    const t0 = performance.now(), rem = dl && dl.timeRemaining ? dl.timeRemaining() : 0, budget = rem > 8 ? Math.min(44, rem - 2) : 32;
    if (!klIdleOverviewStep(st, t0, budget)) klIdleNodesStep(st, t0, budget);
    if (!klCheckComplete(st)) st.idleHandle = klIdleSchedule((d) => klRunIdleSlice(st, d));
  }
  function klFillNestedAnchor(st, targetId) {
    if (!st.dataReady) return;
    const needle = 'id="' + targetId + '"', keys = Object.keys(st.store);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i] === "__p" || keys[i] === "__rows") continue;
      const e = klGetEntry(st, keys[i]);
      if (!e || !e.c) continue;
      if (e.c.indexOf(needle) >= 0) { klFillId(st, keys[i], true); return; }
    }
  }
  function klFillAnchorTarget(st) {
    const targetId = klHashTarget(location.hash);
    if (!targetId) return;
    const el = st.doc.getElementById(targetId);
    if (el) {
      const art = el.tagName === "ARTICLE" ? el : el.closest('article[data-kl="0"]');
      if (art) { klFillCard(st, art); klFillNeighbors(st, art, 2, 10); }
      klFillId(st, targetId, true);
    } else klFillNestedAnchor(st, targetId);
    klRealign(st);
  }
  function klFillAnchorAndViewport(st) {
    klFillAnchorTarget(st);
    const vh = window.innerHeight + 400, vis = [], nodes = st.doc.querySelectorAll('article[data-kl="0"], .nsx-ds[data-kl="0"], [data-kl-m]');
    for (let i = 0; i < nodes.length; i++) { const r = nodes[i].getBoundingClientRect(); if (r.height > 0 && r.bottom > -200) { if (r.top < vh) vis.push(nodes[i]); } }
    for (let j = 0; j < vis.length; j++) klFillNode(st, vis[j]);
  }
  function klFlushAllWaiting(st) {
    if (!st.dataReady || st.aborted) return;
    Object.keys(st.waiting).forEach((id) => { if (st.store[id]) klFillId(st, id, false); });
    st.overviewLis.forEach((o) => klFillOverview(st, o));
    if (!st.ready) return;
    klFillAnchorAndViewport(st);
    if (klCheckComplete(st) || st.idleHandle !== null) return;
    if (!st.aborted) st.idleHandle = klIdleSchedule((d) => klRunIdleSlice(st, d));
  }
  function klCaptureOverview(st) {
    const sec = st.doc.querySelector("section.nsx");
    if (!sec || st.doc.documentElement.getAttribute("data-density") === "compact") return;
    if (sec.classList.contains("nsx-mod") || sec.classList.contains("nsx-clu")) return;
    sec.querySelectorAll('.nsx-row > .nsx-ds[data-kl="0"]').forEach((ds) => {
      if (klFillRow(st, ds)) return;
      const r = ds.closest(".nsx-row");
      st.overviewRows.push({ href: r.getAttribute("data-href") || "", kind: r.getAttribute("data-kind"), id: r.id, rid: klRowRecIds(r)[0] || "" });
    });
  }
  function klCollectOverviewLis(st, added = []) {
    st.overviewRows.forEach((row) => {
      const a = row.bound ? null : st.doc.querySelector('#main ul.mlist > li > a[href="' + klEsc(row.href) + '"]');
      if (!a || a.parentNode.children.length !== 1) return;
      row.bound = true; a.parentNode.setAttribute("data-kl", "0"); added.push({ li: a.parentNode, row });
    });
    st.overviewLis.push(...added); return added;
  }
  function klIndexPending(st) {
    st.articles = Array.prototype.slice.call(st.doc.querySelectorAll('article[data-kl="0"]'));
    const all = Array.prototype.slice.call(st.doc.querySelectorAll('article[data-kl="0"], .nsx-ds[data-kl="0"], [data-kl-m]')), below = [], above = [];
    for (let i = 0; i < all.length; i++) (all[i].getBoundingClientRect().top >= 0 ? below : above).push(all[i]);
    st.pendingNodes = below.concat(above); st.pendingIdx = 0;
  }
  function klAddListener(st, target, type, fn, opts) { target.addEventListener(type, fn, opts); st.listeners.push([target, type, fn, opts]); }
  function klOnPageShow(st, ev) {
    if (!ev || !ev.persisted) return;
    if (st.cleaned) return;
    st.aborted = false;
    if (st.dataFailed) klMarkBundleGap(st);
    else if (st.dataReady && st.ready) klFlushAllWaiting(st);
  }
  function klArmEvents(st) {
    st.keepAnchor = !!location.hash;
    const onHide = () => { st.aborted = true; klIdleCancel(st.idleHandle); st.idleHandle = null; };
    klAddListener(st, window, "hashchange", () => { st.keepAnchor = !!location.hash; if (st.ready) klFillAnchorAndViewport(st); }, true);
    klAddListener(st, window, "beforeprint", () => { if (st.dataReady) st.kl.fillAll(); }, false);
    klAddListener(st, window, "pagehide", onHide, false);
    klAddListener(st, window, "pageshow", (ev) => klOnPageShow(st, ev), false);
    klAddListener(st, window, "autodocs:navigated", onHide, false);
    const userMoved = (ev) => { if (ev && ev.type === "keydown") { if (KL_MOD_KEYS[ev.key]) return; } st.keepAnchor = false; };
    const onPoint = (ev) => { if (st.ready) klExtractTargetIds(st.doc, ev.target).forEach((id) => klFillId(st, id, true)); };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => klAddListener(st, window, t, userMoved, { capture: true, passive: true }));
    ["pointerover", "focusin", "click"].forEach((t) => klAddListener(st, st.doc, t, onPoint, true));
  }
  function klStartObserver(st) {
    if (typeof IntersectionObserver !== "function") return;
    st.io = new IntersectionObserver((entries) => {
      let any = false;
      entries.forEach((en) => { if (en.isIntersecting && klFillNode(st, en.target)) any = true; });
      if (any) { klRealign(st); klCheckComplete(st); }
    }, { rootMargin: "1800px 0px" });
    for (let i = 0; i < st.pendingNodes.length; i++) st.io.observe(st.pendingNodes[i]);
  }
  function klMarkBundleGap(st) {
    const detail = "Kartenbündel (" + st.kl.err + ")";
    st.doc.querySelectorAll('article[data-kl="0"]').forEach((a) => klShowCardGap(st.doc, a, "card_bundle_missing", detail));
    klCleanup(st, "gap");
  }
  function klOnBodyReady(st) {
    if (st.ready) return;
    st.ready = true; klCollectOverviewLis(st); klIndexPending(st); klMark(st.kl, "lader-bereit");
    if (st.dataFailed) { klMarkBundleGap(st); return; }
    klArmEvents(st); klStartObserver(st); klFillAnchorAndViewport(st);
    if (st.dataReady) klFlushAllWaiting(st);
  }
  function klFetchInit(opts) {
    const init = { credentials: "same-origin", redirect: "error", cache: "default", priority: (opts && opts.priority) || "low" };
    if (opts && opts.signal) init.signal = opts.signal;
    return init;
  }
  function klCheckResp(doc, r) {
    if (!r.ok) throw new Error("HTTP " + r.status);
    const loc = doc ? doc.location : null;
    if (r.url && loc) { if (new URL(r.url).origin !== loc.origin) throw new Error("cross-origin response"); }
    return r.arrayBuffer();
  }
  function klFetchBuffer(doc, src, opts) { const pre = doc ? doc._autodocsCardsFetch : null; return pre && pre.url === src ? pre.promise : fetch(src, klFetchInit(opts)).then((r) => klCheckResp(doc, r)); }
  function klUnpackShard(bytes) {
    const sh = klParseShard(bytes), store = Object.create(null);
    for (let i = 0; i < sh.toc.length; i++) { const e = sh.toc[i]; store[e[0]] = sh.body.subarray(e[1], e[1] + e[2]); }
    return { store, pool: store.__p ? JSON.parse(new TextDecoder("utf-8").decode(store.__p)) : null };
  }
  function klLoadShardIntoStore(st, bytes) { const u = klUnpackShard(bytes); st.store = u.store; st.pool = u.pool; st.dataReady = true; klMark(st.kl, "daten-bereit"); klFlushAllWaiting(st); }
  function klFetchForeignShard(doc, url, opts) {
    if (KL_FOREIGN_CACHE.has(url)) return KL_FOREIGN_CACHE.get(url);
    const p = klFetchBuffer(doc, url, opts)
      .then((buf) => klGunzip(new Uint8Array(buf)).then((bytes) => Object.assign(klUnpackShard(bytes), { bytes: buf.byteLength })))
      .catch((err) => {
        if (KL_FOREIGN_CACHE.get(url) === p) KL_FOREIGN_CACHE.delete(url);
        if (err && err.name === "AbortError") throw err;
        throw new Error("Daten fehlen: Kartenbündel " + url + " (" + (err ? err.message : String(err)) + ")");
      });
    KL_FOREIGN_CACHE.set(url, p); return p;
  }
  function klFillTree(st, root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('article[data-kl="0"]').forEach((a) => klFillCard(st, a));
    root.querySelectorAll('.nsx-ds[data-kl="0"]').forEach((d) => klFillRow(st, d));
    root.querySelectorAll("[data-kl-m]").forEach((m) => klFillMlist(st, m));
  }
  function klOpenForeign(spec, opts) {
    const url = spec && spec.cardsUrl;
    if (!url) return Promise.resolve({ bytes: 0, fillCard: () => true, fillRow: () => true, fillTree: () => {} });
    const doc = (spec && spec.doc) || (typeof document !== "undefined" ? document : null);
    return klFetchForeignShard(doc, url, opts).then((sh) => {
      const st = {
        doc, kl: { filled: 0, rowsFilled: 0 }, dec: new TextDecoder("utf-8"), pool: sh.pool, store: sh.store,
        parsed: Object.create(null), waiting: Object.create(null), fillHooks: [], isForeign: true, dataReady: true,
        bodyRaw: () => (spec && spec.raw) || "", ctx: () => (spec && spec.ctx) || null,
      };
      return { bytes: sh.bytes, fillCard: (a) => klFillCard(st, a), fillRow: (d, r, id) => klFillRow(st, d, r, id), fillTree: (root) => klFillTree(st, root) };
    });
  }
  function klStartFetch(st) {
    klMark(st.kl, "daten-start");
    klFetchBuffer(st.doc, st.kl.src).then((buf) => { st.kl.bytes += buf.byteLength; st.kl.packs = 1; return klGunzip(new Uint8Array(buf)); })
      .then((bytes) => klLoadShardIntoStore(st, bytes)).catch((err) => { st.dataFailed = true; st.kl.err = err && err.message ? err.message : String(err); klMark(st.kl, "daten-fehler"); if (st.ready) klMarkBundleGap(st); });
  }
  function klAttachApi(st) {
    const kl = st.kl;
    kl.fillCard = (art) => klFillCard(st, art); kl.fillRow = (ds) => klFillRow(st, ds); kl.fillId = (id) => klFillId(st, id, false); kl.openForeign = klOpenForeign;
    kl.fillForRow = (row) => { if (!row) return; const ds = row.querySelector(':scope > .nsx-ds[data-kl="0"]'); if (ds) klFillRow(st, ds); klRowRecIds(row).forEach((id) => klFillId(st, id, false)); };
    kl.fillAll = () => { klFillTree(st, st.doc); st.overviewLis.forEach((o) => klFillOverview(st, o)); klCheckComplete(st); };
    // ns-index baut die Übersichtsliste der Normalansicht; läuft ns-index.js erst nach autodocs:body-ready, bindet es sie hierüber nach.
    kl.collectOverview = () => { if (st.cleaned || st.aborted) return; const added = klCollectOverviewLis(st); if (st.dataReady) added.forEach((o) => klFillOverview(st, o)); klCheckComplete(st); };
    kl.whenReady = (cb) => { if (st.cleaned) cb(st.dataFailed ? "gap" : "ready"); else st.callbacks.push(cb); };
    kl.onCardFill = (cb) => { if (typeof cb === "function") st.fillHooks.push(cb); };
    window.KartenLader = kl;
  }
  function klResolveCardsUrl(doc) {
    const gap = doc.querySelector("p.page-body-gap[data-cards-src]"), pre = doc._autodocsCardsFetch, rawSrc = gap ? gap.getAttribute("data-cards-src") : (pre ? pre.url : "");
    if (!rawSrc) return "";
    let url = "";
    try { url = new URL(rawSrc, doc.baseURI || location.href).href; } catch (e) { return ""; }
    return doc.location && new URL(url).origin !== doc.location.origin ? "" : url;
  }
  function klWireBodyEvents(st) {
    const doc = st.doc, bodyState = doc.documentElement ? doc.documentElement.getAttribute("data-body-state") : "";
    if (bodyState === "ready") {
      klCaptureOverview(st);
      if (doc._autodocsDclDone || doc.readyState === "complete") klOnBodyReady(st);
      else doc.addEventListener("DOMContentLoaded", () => klOnBodyReady(st), { once: true });
      return;
    }
    if (bodyState === "gap") { klCleanup(st, "gap"); return; }
    const onGap = () => klCleanup(st, "gap");
    klAddListener(st, doc, "autodocs:body-gap", onGap, { once: true });
    klAddListener(st, doc, "autodocs:body-ready", () => klCaptureOverview(st), { capture: true, once: true });
    klAddListener(st, doc, "autodocs:body-ready", () => { doc.removeEventListener("autodocs:body-gap", onGap); queueMicrotask(() => klOnBodyReady(st)); }, { once: true });
  }
  function klBoot(doc) {
    const url = klResolveCardsUrl(doc);
    if (!url) { window.KartenLader = { openForeign: klOpenForeign }; return; }
    if (doc.documentElement && !doc.documentElement.getAttribute("data-cards-state")) doc.documentElement.setAttribute("data-cards-state", "pending");
    const st = klCreateState(doc, url); klAttachApi(st); klStartFetch(st); klWireBodyEvents(st);
  }
  if (typeof module === "object" && module.exports) module.exports = { openForeign: klOpenForeign, clearForeignCache: () => KL_FOREIGN_CACHE.clear() };
  else if (typeof document !== "undefined") klBoot(document);
}
