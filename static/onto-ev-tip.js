/*
 * onto-ev-tip.js — Kurzvorschau-Tooltip für Beleg-Links (a.ox-pl[data-pl=st|snip|el|doc]) im Ontologie-Explorer.
 *
 * Eigenständiges Modul im Block (keine Fabrikfunktion, nur window.OntoEvTip bzw. module.exports im globalen Raum)
 * mit dokumentweiten delegierten Ereignissen (mouseover, mouseout, focusin, focusout, keydown, scroll, click, popstate)
 * und reinen Vorschau-Hilfsfunktionen (unter Node prüfbar). Liest ausschließlich aus vorhandenen exportierten Shards
 * über window.VEEvContext bzw. window.VEEvPreview; fehlende Wortlaute oder Titel erscheinen als benannte Lücke, nie
 * als geratener Ersatz oder fremdes Release.
 */
{
  "use strict";

  const EV_SEL = 'a.ox-pl[data-pl="st"], a.ox-pl[data-pl="snip"], a.ox-pl[data-pl="el"], a.ox-pl[data-pl="doc"]';
  const CARD_SEL = ".ox-node[data-en], a.ox-en[data-en]";
  const TIP_ID = "ox-evtip";
  const OPEN_DELAY = 160;
  const CLOSE_DELAY = 180;
  const STMT_RE = /^ST-[0-9a-f]{16}$/;

  const strOf = function (value) {
    return value == null ? "" : String(value);
  };

  const joinMeta = function (parts) {
    return parts.filter(Boolean).join(" · ");
  };

  const attrOf = function (el, name) {
    return el ? (el.getAttribute(name) || "") : "";
  };

  const textOf = function (el) {
    return el ? el.textContent : "";
  };

  const closestEl = function (target, sel) {
    return target && target.closest ? target.closest(sel) : null;
  };

  // ------------------------------------------------------------------ Reine Hilfsfunktionen (auch unter Node)
  const evClip = function (text, cap) {
    const s = strOf(text).replace(/\s+/g, " ").trim();
    if (s.length <= cap) return s;
    return s.slice(0, cap - 1).replace(/\s+$/, "") + "…";
  };

  const findStmtInList = function (list, id) {
    if (!Array.isArray(list)) return null;
    for (let i = 0; i < list.length; i++) {
      const row = list[i];
      if (row && row.id === id) return row;
    }
    return null;
  };

  // Aussagen-Treffer im Aussagen-Shard: ist ein Release angegeben, zählt ausschließlich dieser exakte Release-Treffer.
  const pickStmtHit = function (doc, id, rel) {
    const rels = doc && Array.isArray(doc.releases) ? doc.releases : [];
    for (let i = 0; i < rels.length; i++) {
      const r = rels[i];
      if (!r) continue;
      if (rel && r.release !== rel) continue;
      const hit = findStmtInList(r.aussagen, id);
      if (hit) return { hit: hit, relName: strOf(r.release) };
    }
    return null;
  };

  const makePreview = function (kind, id, title, meta) {
    return { kind: kind, id: id, title: title, meta: meta };
  };

  const withWordingOrGap = function (base, text, cap, gapText) {
    if (text) return Object.assign(base, { wording: evClip(text, cap), lang: "en" });
    return Object.assign(base, { gap: gapText });
  };

  const stmtFromGrp = function (id, title, req, gapText) {
    const meta = joinMeta([req.head, req.doc]);
    return withWordingOrGap(makePreview("st", id, title, meta), req.w, 280, gapText);
  };

  const formatStmtPreview = function (id, title, req, found, gapText) {
    const hit = found ? found.hit : null;
    if (hit && hit.wortlaut) {
      const u = hit.urteil || {};
      const q = hit.quelle || {};
      const meta = joinMeta([found.relName, q.doc_id, u.status]);
      return withWordingOrGap(makePreview("st", id, title, meta), hit.wortlaut, 280, gapText);
    }
    return stmtFromGrp(id, title, req, gapText);
  };

  const unitPartsOf = function (info) {
    if (!info) return [];
    if (Array.isArray(info.parts)) return info.parts;
    const facet = info.facet;
    return facet && Array.isArray(facet.parts) ? facet.parts : [];
  };

  const partMatches = function (part, id, partId) {
    if (!part) return false;
    return part.id === id || part.part_id === partId;
  };

  const findUnitPart = function (info, id, partId) {
    const parts = unitPartsOf(info);
    for (let i = 0; i < parts.length; i++) {
      if (partMatches(parts[i], id, partId)) return parts[i];
    }
    return null;
  };

  const trimmedStr = function (value) {
    return typeof value === "string" ? value.trim() : "";
  };

  // Teilkennungen (SU-….pN) zeigen ausschließlich den Wortlaut dieses Teils, nie den Text der ganzen Einheit.
  const extractSnipWording = function (info, id, sp) {
    if (!info) return "";
    if (!sp) return trimmedStr(info.text);
    const part = findUnitPart(info, id, sp.partId);
    return part ? trimmedStr(part.text) : "";
  };

  const formatSnipPreview = function (id, title, meta, text, gapText) {
    return withWordingOrGap(makePreview("snip", id, title, meta), text, 280, gapText);
  };

  // Elementwortlaut über den bestehenden Fassungsleser (v.content); der Elementname bleibt immer Metadatum.
  const extractElWording = function (rec, version, readVersion) {
    if (!rec || rec.citation_only) return "";
    if (!version) return "";
    return trimmedStr(readVersion(version));
  };

  const formatElPreview = function (id, title, meta, text, gapText) {
    return withWordingOrGap(makePreview("el", id, title, meta), text, 280, gapText);
  };

  const docReleaseMatches = function (doc, rel) {
    if (!rel) return true;
    return doc.release_folder === rel || doc.release === rel;
  };

  // Dokumenttitel nur für das angefragte Release; fehlt dieses Release in der Liste, keinen Titel eines anderen nehmen.
  const pickStrictDocTitle = function (docs, stem, rel, stemFn) {
    const base = strOf(stem).split("@")[0];
    if (!base || !Array.isArray(docs)) return "";
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i];
      if (!d || !d.title) continue;
      if (typeof d.file_name !== "string") continue;
      if (stemFn(d.file_name) !== base) continue;
      if (docReleaseMatches(d, rel)) return String(d.title);
    }
    return "";
  };

  const pickHierarchyDocTitle = function (hDocs, docId, rel) {
    if (!Array.isArray(hDocs)) return "";
    for (let i = 0; i < hDocs.length; i++) {
      const d = hDocs[i];
      if (!d || !d.title) continue;
      if (d.doc_id !== docId) continue;
      if (!rel || d.release === rel) return String(d.title);
    }
    return "";
  };

  const formatDocPreview = function (req, title, shownTitle, gapText) {
    const meta = joinMeta([req.rel, req.extra]);
    return withWordingOrGap(makePreview("doc", req.docId, title, meta), shownTitle, 240, gapText);
  };

  // ------------------------------------------------------------------ Vorschau-Provider (Shards des Explorers)
  const orNull = function () { return null; };

  const isIndex404 = function (err) {
    if (!err || err.gap !== "fetch") return false;
    return err.httpStatus === 404 && err.name === "index.json";
  };

  const openStmtFamily = function (state) {
    if (state.stmtFamily) return state.stmtFamily;
    const ks = globalThis.KShard;
    if (ks && typeof ks.open === "function") {
      state.stmtFamily = ks.open(state.ctx.root + "versions/explorer/statements/");
    }
    return state.stmtFamily;
  };

  const readStmtJson = function (state, key) {
    if (state.stmtAbsent) return Promise.reject({ gap: "fetch", httpStatus: 404 });
    const family = openStmtFamily(state);
    if (!family) return Promise.reject(new Error("kshard.js"));
    return family.getText(key).then(JSON.parse, function (err) {
      if (isIndex404(err)) state.stmtAbsent = true;
      throw err;
    });
  };

  const readStmtDoc = function (state, id) {
    return readStmtJson(state, "i/" + id.slice(3, 5)).then(function (shard) {
      const el = shard && shard.ids ? shard.ids[id] : null;
      return el ? readStmtJson(state, "e/" + el) : null;
    });
  };

  const fetchStmtPreview = function (state, req) {
    const ctx = state.ctx;
    const id = strOf(req.id);
    const title = ctx.t("onto_prov_st") + " " + id;
    const gap = ctx.t("onto_ev_tip_gap", { id: id });
    const grp = function () { return stmtFromGrp(id, title, req, gap); };
    if (!STMT_RE.test(id) || state.stmtAbsent) return Promise.resolve(grp());
    return readStmtDoc(state, id).then(function (doc) {
      return formatStmtPreview(id, title, req, pickStmtHit(doc, id, strOf(req.rel)), gap);
    }).catch(grp);
  };

  const snipIndexInfo = function (ctx, fetchId) {
    const D = ctx.view("snip");
    const idx = D && D.byId ? D.byId.get(fetchId) : null;
    if (idx == null) return { doc: "", page: null, snipTitle: "" };
    const title = D.title ? strOf(D.title[idx]) : "";
    return { doc: D.docOf(idx), page: D.page[idx], snipTitle: title };
  };

  const snipMeta = function (ctx, unitTitle, info) {
    const pageLabel = info.page ? ctx.t("onto_prov_page", { p: info.page }) : "";
    return joinMeta([unitTitle || info.snipTitle, info.doc, pageLabel]);
  };

  const snipLoc = function (info) {
    return info.doc && info.page > 0 ? { doc: info.doc, page: info.page } : null;
  };

  const fetchSnipPreview = function (state, req) {
    const ctx = state.ctx;
    const id = strOf(req.id);
    const title = ctx.t("onto_prov_snip") + " " + id;
    const gap = ctx.t("onto_ev_tip_gap", { id: id });
    const sp = ctx.C.splitPartId(id);
    const fetchId = sp ? sp.unitId : id;
    return ctx.ensureLoaded("snip").then(function () {
      const idxInfo = snipIndexInfo(ctx, fetchId);
      return ctx.C.loadUnitDetail(ctx.root, fetchId, snipLoc(idxInfo)).then(function (unit) {
        const entry = unit ? unit.entry : null;
        const meta = snipMeta(ctx, entry ? entry.title : "", idxInfo);
        return formatSnipPreview(id, title, meta, extractSnipWording(entry, id, sp), gap);
      }, function () {
        return formatSnipPreview(id, title, snipMeta(ctx, "", idxInfo), "", gap);
      });
    }).catch(function () {
      return formatSnipPreview(id, title, "", "", gap);
    });
  };

  const elRelSpan = function (ctx, E, idx) {
    if (!E.first || E.first[idx] < 0) return "";
    const r1 = ctx.C.releaseShown(E.dict.rel[E.first[idx]]);
    const r2 = ctx.C.releaseShown(E.dict.rel[E.last[idx]]);
    return r1 === r2 ? r1 : r1 + " – " + r2;
  };

  const elKindLabel = function (ctx, E, idx) {
    if (!E.full || !E.dict) return "";
    if (!E.dict.kind) return "";
    return ctx.kindLabel(E.dict.kind[E.kind[idx]]);
  };

  const elMeta = function (ctx, id) {
    const E = ctx.view("el");
    const idx = E && E.byId ? E.byId.get(id) : null;
    if (idx == null) return "";
    const name = E.names ? E.names[idx] : "";
    return joinMeta([name, elKindLabel(ctx, E, idx), elRelSpan(ctx, E, idx)]);
  };

  const resolveLatestEl = function (ctx, latest) {
    if (!latest) return Promise.resolve(null);
    if (latest.w != null && globalThis.Wortlaut) {
      return ctx.C.resolveExplorerVersion(ctx.root, latest).catch(orNull);
    }
    return Promise.resolve(latest);
  };

  const latestVersionOf = function (rec) {
    const vers = rec && Array.isArray(rec.versions) ? rec.versions : [];
    return vers.length ? vers[vers.length - 1] : null;
  };

  const fetchElPreview = function (state, req) {
    const ctx = state.ctx;
    const id = strOf(req.id);
    const title = ctx.t("onto_prov_el") + " " + id;
    const gap = ctx.t("onto_ev_tip_gap", { id: id });
    const readVersion = function (v) { return ctx.C.decodeFully(ctx.C.shownContent(v)); };
    return ctx.ensureLoaded("el").then(function () {
      const meta = elMeta(ctx, id);
      return ctx.C.loadRecordShard(ctx.root, id, ctx.stems("rec")).then(function (rec) {
        return resolveLatestEl(ctx, latestVersionOf(rec)).then(function (v) {
          return formatElPreview(id, title, meta, extractElWording(rec, v, readVersion), gap);
        });
      }, function () {
        return formatElPreview(id, title, meta, "", gap);
      });
    }).catch(function () {
      return formatElPreview(id, title, "", "", gap);
    });
  };

  // Dokumenttitel je (docId, Release) einmalig zwischenspeichern; die Fundstelle (Seite/Zeile) je Link bleibt außen vor.
  const fetchDocPreview = function (state, req) {
    const ctx = state.ctx;
    const docId = strOf(req.docId);
    const rel = strOf(req.rel);
    const key = ["doc", docId, rel].join("\n");
    if (!state.cache[key]) {
      state.cache[key] = Promise.all([
        ctx.ensureDoc().catch(orNull),
        ctx.ensureHierarchy().catch(orNull),
      ]).then(function (res) {
        const docs = res[0] ? res[0].documents : [];
        const hDocs = res[1] ? res[1].documents : [];
        return pickStrictDocTitle(docs, ctx.ontoStem(docId), rel, ctx.ontoStem) ||
          pickHierarchyDocTitle(hDocs, docId, rel);
      });
    }
    const title = ctx.t("onto_prov_doc") + " " + docId;
    const gap = ctx.t("onto_ev_tip_gap", { id: docId || "doc_id" });
    const norm = { docId: docId, rel: rel, extra: strOf(req.extra) };
    return state.cache[key].then(function (shown) {
      return formatDocPreview(norm, title, shown, gap);
    });
  };

  const dispatchPreview = function (state, req) {
    if (req.kind === "st") return fetchStmtPreview(state, req);
    if (req.kind === "snip") return fetchSnipPreview(state, req);
    if (req.kind === "el") return fetchElPreview(state, req);
    return Promise.resolve({ title: "", gap: state.ctx.t("onto_ev_tip_gap", { id: req.id || req.kind }) });
  };

  const cacheKeyOf = function (req) {
    return [req.kind, req.id || req.docId || "", strOf(req.rel), strOf(req.w)].join("\n");
  };

  const createPreview = function (ctx) {
    const state = { ctx: ctx, stmtFamily: null, stmtAbsent: false, cache: {} };
    return function preview(req) {
      if (!req || !req.kind) return Promise.resolve({ title: "", gap: ctx.t("onto_ev_tip_gap", { id: "evidence" }) });
      if (req.kind === "doc") return fetchDocPreview(state, req);
      const key = cacheKeyOf(req);
      if (!state.cache[key]) state.cache[key] = dispatchPreview(state, req);
      return state.cache[key];
    };
  };

  // ------------------------------------------------------------------ DOM-Anfragen und Delegierung (Browser)
  const evAnchorOf = function (target) {
    return closestEl(target, EV_SEL);
  };

  const isCardAnchor = function (target) {
    return Boolean(closestEl(target, CARD_SEL));
  };

  const inTip = function (target) {
    return Boolean(closestEl(target, ".ox-evtip"));
  };

  const hrefParams = function (anchor) {
    try { return new URL(attrOf(anchor, "href"), window.location.href).searchParams; }
    catch (e) { return new URLSearchParams(); }
  };

  const docExtraFromText = function (anchor) {
    const explicit = attrOf(anchor, "data-doc-extra");
    if (explicit) return explicit;
    const raw = textOf(anchor);
    const dot = raw.indexOf("·");
    return dot >= 0 ? raw.slice(dot + 1).trim() : "";
  };

  const stRelOf = function (anchor, row, docEl, params) {
    const direct = attrOf(row, "data-rel");
    if (direct) return direct;
    const provRel = attrOf(closestEl(anchor, ".ox-prov-rel"), "data-rel");
    if (provRel) return provRel;
    return attrOf(docEl, "data-doc-rel") || params.get("hr") || "";
  };

  const stRequestFor = function (anchor, params) {
    const row = closestEl(anchor, ".ox-bg-row");
    const docEl = row ? row.querySelector("[data-doc-id]") : null;
    return {
      kind: "st",
      id: attrOf(anchor, "data-st-id") || params.get("id") || "",
      w: textOf(row ? row.querySelector("blockquote.ox-bg-w") : null),
      head: textOf(row ? row.querySelector(".ox-bg-span") : null),
      doc: attrOf(docEl, "data-doc-id"),
      rel: stRelOf(anchor, row, docEl, params),
    };
  };

  const docRequestFor = function (anchor, params) {
    return {
      kind: "doc",
      docId: attrOf(anchor, "data-doc-id"),
      rel: attrOf(anchor, "data-doc-rel") || params.get("hr") || "",
      hn: attrOf(anchor, "data-doc-hn") || params.get("hn") || "",
      extra: docExtraFromText(anchor),
    };
  };

  const itemRequestFor = function (kind, anchor, params) {
    const paramKey = kind === "snip" ? "sid" : "id";
    return { kind: kind, id: attrOf(anchor, "data-item-id") || params.get(paramKey) || "" };
  };

  const evRequestFor = function (anchor) {
    const kind = attrOf(anchor, "data-pl");
    const params = hrefParams(anchor);
    if (kind === "st") return stRequestFor(anchor, params);
    if (kind === "snip" || kind === "el") return itemRequestFor(kind, anchor, params);
    return docRequestFor(anchor, params);
  };

  const escHtml = function (s) {
    return strOf(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  };

  const tipBodyHtml = function (info) {
    if (info.wording) {
      const langAttr = info.lang ? ' lang="' + escHtml(info.lang) + '" dir="ltr"' : "";
      return '<blockquote class="ox-evtip-w"' + langAttr + ">" + escHtml(info.wording) + "</blockquote>";
    }
    return info.gap ? '<p class="ve-muted ox-evtip-gap">' + escHtml(info.gap) + "</p>" : "";
  };

  const renderTipHtml = function (info, req, t) {
    const heading = info.title || req.id || req.docId || t("onto_ev_preview");
    const meta = info.meta ? '<p class="ox-evtip-meta">' + escHtml(info.meta) + "</p>" : "";
    return '<p class="ox-evtip-h">' + escHtml(heading) + "</p>" + meta + tipBodyHtml(info) +
      '<p class="ox-evtip-kbd ve-muted">' + escHtml(t("onto_ev_tip_kbd")) + "</p>";
  };

  const placeTip = function (tip, anchor) {
    const r = anchor.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const left = Math.max(8, Math.min(vw - w - 8, r.left));
    const top = r.bottom + 8 + h <= vh - 8 ? r.bottom + 8 : Math.max(8, r.top - h - 8);
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  };

  const ensureTipEl = function (anchor) {
    let tip = document.getElementById(TIP_ID);
    if (tip) return tip;
    tip = document.createElement("div");
    tip.className = "ox-evtip";
    tip.id = TIP_ID;
    tip.setAttribute("data-ox", "evtip");
    tip.setAttribute("role", "tooltip");
    tip.hidden = true;
    const host = closestEl(anchor, ".ox") || document.body;
    host.appendChild(tip);
    return tip;
  };

  const clearDescribedBy = function (el) {
    if (el && el.getAttribute("aria-describedby") === TIP_ID) el.removeAttribute("aria-describedby");
  };

  const hideOpenCard = function (anchor) {
    const ox = closestEl(anchor, ".ox");
    const card = ox ? ox.querySelector('[data-ox="card"]') : null;
    if (card && !card.hidden) card.hidden = true;
  };

  const tipState = { active: null, pending: null, timer: 0, seq: 0 };

  const previewProvider = function () {
    if (typeof window.VEEvPreview === "function") return window.VEEvPreview;
    if (!window.VEEvContext) return null;
    window.VEEvPreview = createPreview(window.VEEvContext);
    return window.VEEvPreview;
  };

  const trTip = function (key, vars) {
    const ctx = window.VEEvContext;
    return ctx && typeof ctx.t === "function" ? ctx.t(key, vars) : key;
  };

  const resetTipTimer = function () {
    clearTimeout(tipState.timer);
    tipState.timer = 0;
  };

  const hideTip = function () {
    resetTipTimer();
    tipState.pending = null;
    tipState.seq++;
    clearDescribedBy(tipState.active);
    tipState.active = null;
    const tip = document.getElementById(TIP_ID);
    if (!tip) return;
    tip.hidden = true;
    tip.removeAttribute("data-ready");
    tip.removeAttribute("data-pl");
  };

  const isCurrentTip = function (seq, anchor) {
    if (seq !== tipState.seq) return false;
    return tipState.active === anchor && anchor.isConnected;
  };

  const finishTip = function (tip, anchor, html) {
    if (tip.hidden) return;
    tip.innerHTML = html;
    tip.setAttribute("data-ready", "1");
    placeTip(tip, anchor);
  };

  const openTipShell = function (tip, anchor, kind) {
    anchor.setAttribute("aria-describedby", TIP_ID);
    tip.hidden = false;
    tip.setAttribute("data-pl", kind);
    tip.removeAttribute("data-ready");
    tip.innerHTML = '<p class="ve-muted">' + escHtml(trTip("onto_loading")) + "</p>";
    placeTip(tip, anchor);
  };

  const loadTipContent = function (fn, tip, anchor, req) {
    const seq = ++tipState.seq;
    Promise.resolve(fn(req)).then(function (info) {
      if (!isCurrentTip(seq, anchor)) return;
      finishTip(tip, anchor, renderTipHtml(info || {}, req, trTip));
    }, function () {
      if (!isCurrentTip(seq, anchor)) return;
      const gap = trTip("onto_ev_tip_gap", { id: req.id || req.docId || "" });
      finishTip(tip, anchor, '<p class="ve-muted ox-evtip-gap">' + escHtml(gap) + "</p>");
    });
  };

  const showTip = function (anchor) {
    const fn = previewProvider();
    if (!anchor || !fn) return;
    hideOpenCard(anchor);
    resetTipTimer();
    tipState.pending = null;
    const tip = ensureTipEl(anchor);
    if (tipState.active === anchor && !tip.hidden) return;
    if (tipState.active !== anchor) clearDescribedBy(tipState.active);
    tipState.active = anchor;
    const req = evRequestFor(anchor);
    openTipShell(tip, anchor, req.kind);
    loadTipContent(fn, tip, anchor, req);
  };

  const scheduleTipOpen = function (evA) {
    resetTipTimer();
    tipState.pending = evA;
    tipState.timer = setTimeout(function () {
      if (tipState.pending === evA) showTip(evA);
    }, OPEN_DELAY);
  };

  const onTipMouseOver = function (e) {
    const evA = evAnchorOf(e.target);
    if (evA) {
      if (!e.buttons) scheduleTipOpen(evA);
      return;
    }
    if (inTip(e.target)) { resetTipTimer(); return; }
    if (isCardAnchor(e.target)) hideTip();
  };

  const staysOnSameAnchor = function (toA, fromA) {
    if (!toA) return false;
    return toA === fromA || toA === tipState.active;
  };

  const hideIfUnfocused = function () {
    if (tipState.active && document.activeElement === tipState.active) return;
    hideTip();
  };

  // D6: Beim schnellen Verlassen auf ein normales Element immer auch ausstehende Öffnen-Timer abbrechen.
  const onTipMouseOut = function (e) {
    const fromA = evAnchorOf(e.target);
    if (!fromA && !inTip(e.target)) return;
    const to = e.relatedTarget;
    if (staysOnSameAnchor(evAnchorOf(to), fromA)) return;
    if (tipState.active && inTip(to)) return;
    resetTipTimer();
    tipState.pending = null;
    if (!tipState.active) return;
    tipState.timer = setTimeout(hideIfUnfocused, CLOSE_DELAY);
  };

  const onTipFocusIn = function (e) {
    const evA = evAnchorOf(e.target);
    if (evA) { showTip(evA); return; }
    if (isCardAnchor(e.target)) hideTip();
  };

  const onTipFocusOut = function (e) {
    if (evAnchorOf(e.target)) setTimeout(hideIfUnfocused, 0);
  };

  // Escape schließt den sichtbaren Tooltip und bricht auch ausstehende Öffnen-Timer oder laufende Ladevorgänge ab.
  const onTipKeyDown = function (e) {
    if (e.key !== "Escape") return;
    const tip = document.getElementById(TIP_ID);
    if (tip && !tip.hidden) {
      e.preventDefault();
      e.stopPropagation();
      hideTip();
      return;
    }
    if (tipState.pending || tipState.timer) hideTip();
    else if (tipState.active) hideTip();
  };

  const hideTipIfOpen = function () {
    if (tipState.active || tipState.pending) hideTip();
  };

  const hideTipOnScroll = function () {
    if (tipState.active) hideTip();
  };

  const installTipListeners = function () {
    document.addEventListener("mouseover", onTipMouseOver);
    document.addEventListener("mouseout", onTipMouseOut);
    document.addEventListener("focusin", onTipFocusIn);
    document.addEventListener("focusout", onTipFocusOut);
    document.addEventListener("keydown", onTipKeyDown, true);
    document.addEventListener("scroll", hideTipOnScroll, { capture: true, passive: true });
    document.addEventListener("click", hideTipIfOpen, true);
    window.addEventListener("popstate", hideTipIfOpen);
  };

  if (typeof document !== "undefined" && typeof window !== "undefined") {
    previewProvider();
    installTipListeners();
  }

  const evTipApi = {
    evClip: evClip,
    pickStmtHit: pickStmtHit,
    formatStmtPreview: formatStmtPreview,
    extractSnipWording: extractSnipWording,
    formatSnipPreview: formatSnipPreview,
    extractElWording: extractElWording,
    formatElPreview: formatElPreview,
    pickStrictDocTitle: pickStrictDocTitle,
    pickHierarchyDocTitle: pickHierarchyDocTitle,
    formatDocPreview: formatDocPreview,
    renderTipHtml: renderTipHtml,
    createPreview: createPreview,
    hide: hideTip,
  };

  if (typeof module === "object" && module && module.exports) module.exports = evTipApi;
  if (typeof globalThis !== "undefined") globalThis.OntoEvTip = evTipApi;
}
