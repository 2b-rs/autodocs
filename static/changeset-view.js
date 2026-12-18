/*
 * changeset-view.js — Änderungsansicht (K-ABLG-17): ein Betrachter für jedes Release-Paar eines Dokuments, im Reiter
 * Änderungssätze des Explorers (versions.html?tab=cs&cp=<doc>/<von>__<nach>[&cu=<from|to>:<Einheit>][&cst=<Aussage>]
 * [&cr=<added|changed|removed>]). cr (Konzept D, D-10) beschränkt n/p auf Stellen der Art mit Anforderungskennung.
 *
 * Zwei Spalten (Fassung von / nach) im Wortlaut aus versions/einheiten, Gegenstücke und Änderungsarten aus
 * versions/changesets (static/changeset-view-kern.js, static/changeset-view-dom.js). Bedienung wie die frühere
 * Paarseite: j/k bzw. ↑/↓ Cursor in Lesereihenfolge (Sätze, Tabellenzeilen, Schaubilder), n/p nächste/vorige Änderung,
 * ←/→ Gegenstück, Enter Kontextkarte, Tab erreicht ihre Links, Esc schließt sie. Die Spalten stehen immer links nach
 * rechts (Fassungen im Original englisch); Kopf und Kontextkarte folgen Sprache und Richtung der Seite.
 *
 * Schnittstelle: window.ChangesetView.mount(box, ctx) mit ctx = {root, t(key, vars), get() → {cp, cu, cst},
 * set(patch, push), listHref(), sortReleases(list)}; loadAll(box) und texts(box) für Prüfungen.
 */
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const cvSides = ["from", "to"];
  const cvLead = "1600px 0px";
  const cvKindKeys = { changed: "cv_kind_changed", added: "cv_kind_added", removed: "cv_kind_removed", moved: "cv_kind_moved", unpaired: "cv_kind_unpaired" };
  const cvFigureKeys = { image: "cv_fig_image", caption: "cv_fig_caption", none: "cv_fig_none", unknown: "cv_fig_unknown" };
  const D = function () { return window.ChangesetDom; };
  const K = function () { return window.ChangesetKern; };
  const cvOther = function (side) { return side === "from" ? "to" : "from"; };
  // Adresse ohne den Parameter name (Rückweg zur Liste ohne Anforderungsfilter cr).
  const cvWithout = function (href, name) {
    const url = new URL(href, window.location.href);
    url.searchParams.delete(name);
    return url.pathname + url.search + url.hash;
  };
  const cvUnitOf = function (el) { return el ? el.closest("[data-u]") : null; };

  const cvSideOf = function (el) {
    const col = el ? el.closest(".cv-col") : null;
    return col ? col.getAttribute("data-side") : "";
  };

  const cvTargetIn = function (unit) {
    if (!unit) return null;
    return unit.classList.contains("cv-t") ? unit : (unit.querySelector(".cv-t") || unit);
  };

  const cvExplorerHref = function (params) {
    const q = new URLSearchParams();
    params.forEach(function (p) { q.append(p[0], p[1]); });
    return window.location.pathname + "?" + q.toString();
  };

  const cvParsePair = function (cp) {
    const text = String(cp || "");
    const slash = text.lastIndexOf("/");
    const cut = text.indexOf("__", slash + 1);
    if (slash <= 0 || cut < 0) return null;
    const out = { doc: text.slice(0, slash), from: text.slice(slash + 1, cut), to: text.slice(cut + 2) };
    try { return window.BundleKeys.paarKey(out.doc, out.from, out.to) === text ? out : null; } catch (e) { return null; }
  };

  // ------------------------------------------------------------------ Spalte
  const Column = function (view, side, parent) {
    const add = D().add;
    this.view = view;
    this.side = side;
    this.el = add(parent, "section", "cv-col");
    this.el.setAttribute("data-side", side);
    // div statt header: die Seitenregel »header« (style.css) würde Farben und Hintergrund überschreiben.
    this.head = add(this.el, "div", "cv-colhead");
    this.shows = D().english(add(this.head, "span", "cv-shows"));
    this.back = D().ui(add(this.head, "button", "cv-back ve-btn"));
    this.back.type = "button";
    this.back.hidden = true;
    this.scroll = add(this.el, "div", "cv-scroll");
    this.scroll.setAttribute("tabindex", "-1");
    add(this.scroll, "div", "cv-pad");
    this.host = add(this.scroll, "div", "cv-host");
    add(this.scroll, "div", "cv-pad");
    this.home = null;
    this.dom = null;
    this.pinned = "";
    this.observer = null;
    this.back.addEventListener("click", this.goHome.bind(this));
  };

  Column.prototype.goHome = function () { this.view.goHome(this.side); };
  Column.prototype.isHome = function () { return !!this.dom && this.dom.version === this.home; };

  Column.prototype.mount = function (version) {
    const view = this.view;
    if (!this.dom || this.dom.version !== version) {
      this.dom = view.domOf(this.side, version);
      this.host.textContent = "";
      this.host.appendChild(this.dom.el);
      // Wieder eingehängte Fassung: Schaubilder, die noch "Bild wird geladen …" zeigen, erneut anmelden.
      if (this.dom.el.querySelector("[data-fig-sha]")) view.figures(this.dom.el);
    }
    const home = this.isHome();
    this.shows.textContent = version.doc + " · " + version.release;
    this.head.classList.toggle("is-foreign", !home);
    this.back.hidden = home;
    if (!home) this.back.textContent = view.t("cv_back_to", { doc: this.home.doc, release: this.home.release });
    this.el.setAttribute("aria-label", view.t("cv_col_label", { doc: version.doc, release: version.release }));
    if (home) this.markKinds();
    this.observe();
    this.toStart();
  };

  // Spalte beginnt am ersten Inhalt (der Abstand oben dient nur dem Ausrichten von Gegenstücken).
  Column.prototype.toStart = function () {
    const first = this.dom && this.dom.el.firstElementChild;
    if (!first) return;
    const delta = first.getBoundingClientRect().top - this.scroll.getBoundingClientRect().top - 8;
    this.scroll.scrollTop = Math.max(0, this.scroll.scrollTop + delta);
  };

  Column.prototype.markKinds = function () {
    const kinds = this.view.pair.kinds[this.side];
    const hits = this.view.req ? this.view.req.hit[this.side] : {};
    const self = this;
    Object.keys(kinds).forEach(function (uid) {
      const el = self.unit(uid);
      if (el && kinds[uid] !== "unchanged") el.classList.add("cv-k-" + kinds[uid]);
    });
    Object.keys(hits).forEach(function (uid) {
      const el = self.unit(uid);
      if (el) el.classList.add("cv-req-hit");
    });
  };

  Column.prototype.observe = function () {
    const dom = this.dom;
    if (this.observer) this.observer.disconnect();
    if (typeof IntersectionObserver !== "function") { dom.loadAll(); return; }
    this.observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) dom.load(dom.windowOf(entry.target.getAttribute("data-u")));
      });
    }, { root: this.scroll, rootMargin: cvLead, threshold: 0 });
    const observer = this.observer;
    dom.windows.forEach(function (list) { observer.observe(dom.units[list[0]]); observer.observe(dom.units[list[list.length - 1]]); });
  };

  Column.prototype.targets = function () { return Array.prototype.slice.call(this.host.querySelectorAll(".cv-t")); };

  Column.prototype.unit = function (uid) {
    if (!this.dom) return null;
    return this.dom.units[uid] || this.host.querySelector('[data-u="' + CSS.escape(uid) + '"]');
  };

  Column.prototype.scrollTo = function (top) {
    const max = this.scroll.scrollHeight - this.scroll.clientHeight;
    const target = Math.max(0, Math.min(max, top));
    const smooth = !this.view.reduce && Math.abs(target - this.scroll.scrollTop) < this.scroll.clientHeight * 2.5;
    this.scroll.scrollTo({ top: target, behavior: smooth ? "smooth" : "auto" });
    return target;
  };

  const cvInView = function (box, r) {
    return r.top >= box.top + 8 && r.top <= box.bottom - Math.min(r.height, box.height * 0.3) - 8;
  };

  Column.prototype.ensureVisible = function (el) {
    const box = this.scroll.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    if (cvInView(box, r)) return 0;
    const start = this.scroll.scrollTop;
    const target = this.scrollTo(start + (r.top - box.top) - box.height * 0.3);
    return (target - start) - (this.scroll.scrollTop - start);
  };

  // ------------------------------------------------------------------ Paaransicht
  const PairView = function (box, ctx) {
    this.box = box;
    this.ctx = ctx;
    this.store = new (D().Store)(ctx);
    this.reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.doms = {};
    this.cur = null;
    this.token = 0;
    this.pair = null;
    this.cp = "";
    this.build();
  };

  PairView.prototype.t = function (key, vars) { return this.ctx.t(key, vars); };

  PairView.prototype.build = function () {
    const add = D().add;
    this.box.textContent = "";
    const section = add(this.box, "section", "cv-view");
    section.setAttribute("aria-labelledby", "cv-title");
    // Kopf in zwei umbrechenden Zeilen (Rückweg und Titel; Zahlen, Legende und Tasten), damit die Spalten Platz haben.
    const head = add(section, "div", "cv-head");
    this.listLink = add(add(head, "nav", "cv-crumb"), "a", "cv-list", this.t("cv_back_list"));
    this.listLink.href = cvWithout(this.ctx.listHref(), "cr");
    this.title = add(head, "h2", "cv-title");
    this.title.id = "cv-title";
    const meta = add(section, "div", "cv-meta");
    this.meta = add(meta, "p", "cv-counts");
    this.buildLegend(meta);
    add(meta, "p", "cv-keys", this.t("cv_keys"));
    this.buildBand(section);
    this.status = add(section, "p", "cv-status");
    this.status.setAttribute("role", "status");
    this.viewer = add(section, "div", "cv-viewer");
    this.viewer.setAttribute("dir", "ltr");
    this.cols = { from: new Column(this, "from", this.viewer), to: new Column(this, "to", this.viewer) };
    this.buildTip();
    this.listen();
  };

  PairView.prototype.buildLegend = function (section) {
    const self = this;
    const legend = D().add(section, "ul", "cv-legend");
    legend.setAttribute("aria-label", this.t("cv_legend"));
    ["changed", "added", "removed", "moved", "unpaired"].forEach(function (kind) { D().add(legend, "li", "lk-" + kind, self.t(cvKindKeys[kind])); });
    D().add(legend, "li", "lk-pair", this.t("cv_legend_pair"));
  };

  // Band des Anforderungsfilters (cr): Art, Zahl der Stellen und Rückweg zu allen Änderungen.
  PairView.prototype.buildBand = function (section) {
    const add = D().add;
    this.band = add(section, "div", "cv-reqband");
    this.band.setAttribute("role", "status");
    this.band.hidden = true;
    this.bandText = add(this.band, "span", "cv-reqband-text");
    this.bandAll = D().ui(add(this.band, "button", "cv-reqband-all ve-btn", this.t("cv_req_all")));
    this.bandAll.type = "button";
    this.bandAll.addEventListener("click", this.dropReq.bind(this));
  };

  PairView.prototype.buildTip = function () {
    this.tip = D().ui(D().add(this.viewer, "aside", "cv-tip"));
    this.tip.id = "cv-tip";
    this.tip.setAttribute("role", "dialog");
    this.tip.setAttribute("aria-modal", "false");
    this.tip.setAttribute("aria-labelledby", "cv-tip-h");
    this.tip.hidden = true;
  };

  PairView.prototype.listen = function () {
    const self = this;
    this.viewer.addEventListener("click", function (e) { self.onClick(e); });
    window.addEventListener("resize", function () { self.placeTip(); self.refit(); });
    cvSides.forEach(function (side) {
      self.cols[side].scroll.addEventListener("scroll", function () { if (self.cur && self.cur.side === side) self.placeTip(); }, { passive: true });
    });
    this.listenHover();
    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(function () { self.refit(); });
      Array.prototype.forEach.call(this.viewer.parentNode.children, function (el) { if (el !== self.viewer) observer.observe(el); });
    }
  };

  // ------------------------------------------------------------------ Höhe der Spalten
  // Nebeneinander füllen die Spalten den Platz unter Kopf, Beschreibung, Reitern, Legende und Filterband, so dass die
  // Seite nicht über die Fensterhöhe rollt. Reicht der Platz nicht (unter max(18rem, 40 % der Fensterhöhe)), nehmen die
  // Spalten fast das ganze Fenster ein und die Seite rollt beim Öffnen einmal auf sie. Untereinander (≤ 44rem) rollt
  // jede Spalte für sich und die Seite mit (CSS).
  const cvStackedMedia = "(max-width: 44rem)";

  const cvRem = function () {
    return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  };

  PairView.prototype.fit = function () {
    const v = this.viewer;
    if (!v.isConnected || !v.getClientRects().length) return;
    v.style.removeProperty("--cv-fit");
    this.overflow = false;
    if (window.matchMedia && window.matchMedia(cvStackedMedia).matches) return;
    const r = v.getBoundingClientRect();
    const top = r.top + window.scrollY;
    const below = Math.max(0, document.documentElement.scrollHeight - (top + r.height));
    const room = Math.floor(window.innerHeight - top - below);
    this.overflow = room < Math.max(cvRem() * 18, window.innerHeight * 0.4);
    v.style.setProperty("--cv-fit", (this.overflow ? window.innerHeight - 16 : room) + "px");
  };

  PairView.prototype.refit = function () {
    const self = this;
    if (this.fitting) return;
    this.fitting = true;
    window.requestAnimationFrame(function () { self.fitting = false; self.fit(); });
  };

  // Beim Öffnen eines Paars: ohne genug Platz die Seite einmal auf die Spalten rollen.
  PairView.prototype.reveal = function () {
    this.fit();
    if (!this.overflow) return;
    window.scrollTo({ top: this.viewer.getBoundingClientRect().top + window.scrollY - 8, behavior: "auto" });
  };

  PairView.prototype.say = function (text, gap) {
    this.status.textContent = text || "";
    if (gap) this.status.appendChild(D().gapMarker(gap));
  };

  PairView.prototype.render = function () {
    const cp = (this.ctx.get() || {}).cp || "";
    if (cp === this.cp && this.pair) return this.focusFromState(false);
    return this.open(cp);
  };

  PairView.prototype.reset = function (cp) {
    const self = this;
    this.cp = cp;
    this.pair = null;
    this.doms = {};
    this.closeTip(true);
    this.req = null;
    this.sentences = null;
    this.hover(null);
    this.band.hidden = true;
    cvSides.forEach(function (side) { self.cols[side].host.textContent = ""; self.cols[side].dom = null; });
    this.meta.textContent = "";
  };

  PairView.prototype.open = function (cp) {
    const self = this;
    const want = cvParsePair(cp);
    const token = ++this.token;
    this.reset(cp);
    this.title.textContent = want ? want.doc + " · " + want.from + " → " + want.to : cp;
    if (!want) { this.say(this.t("cv_unavailable"), "changeset:cp"); return Promise.resolve(); }
    this.say(this.t("cv_loading"));
    return this.store.entry(window.BundleKeys.paarKey(want.doc, want.from, want.to)).then(function (entry) {
      return Promise.all([self.store.version(entry.f[0], entry.f[1]), self.store.version(entry.t[0], entry.t[1])])
        .then(function (versions) { if (token === self.token) return self.show(entry, versions); });
    }).catch(function (err) {
      if (token === self.token) self.say(self.t("cv_unavailable"), (err && err.gap) || "changeset:pair");
    });
  };

  PairView.prototype.titleText = function () {
    const f = this.pair.from, to = this.pair.to;
    if (f.doc === to.doc) return to.doc + " · " + f.release + " → " + to.release;
    return f.doc + " " + f.release + " → " + to.doc + " " + to.release;
  };

  PairView.prototype.show = function (entry, versions) {
    const self = this;
    this.pair = K().decodePair(entry, versions[0].ids, versions[1].ids);
    this.cols.from.home = versions[0];
    this.cols.to.home = versions[1];
    const sentenceGaps = this.loadSentences(entry, versions);
    this.title.textContent = this.titleText();
    this.meta.textContent = this.countsLine();
    this.say(this.pair.gaps.length ? this.t("cv_gap_hint") : "");
    this.pair.gaps.forEach(function (g) { self.status.appendChild(D().gapMarker("changeset:" + g)); });
    sentenceGaps.forEach(function (g) { self.status.appendChild(D().gapMarker(g)); });
    cvSides.forEach(function (side) { self.cols[side].mount(self.cols[side].home); });
    return this.loadReq().then(function () { self.reveal(); return self.focusFromState(true); });
  };

  // ------------------------------------------------------------------ Anforderungsfilter cr (Konzept D, D-10)
  // Aufgelöst wird nur der Wortlaut der Kandidaten der Art und ihrer Gegenstücke (changeset-view-kern.js).
  PairView.prototype.reqAsks = function (kind, ids) {
    const asks = [];
    K().reqCandidates(this.pair, kind, ids).forEach(function (c) {
      asks.push([c.side, c.uid]);
      if (c.peer) asks.push([cvOther(c.side), c.peer]);
    });
    return asks;
  };

  PairView.prototype.loadReq = function () {
    const self = this, token = this.token;
    const kind = (this.ctx.get() || {}).cr || "";
    if (!K().REQ_SIDES[kind]) return Promise.resolve();
    const ids = { from: this.cols.from.home.ids, to: this.cols.to.home.ids };
    const texts = { from: {}, to: {} };
    return Promise.all(this.reqAsks(kind, ids).map(function (a) {
      return self.store.text(self.cols[a[0]].home, a[1]).then(function (got) { texts[a[0]][a[1]] = (got && got.text) || ""; },
        function () { texts[a[0]][a[1]] = ""; });
    })).then(function () {
      if (token !== self.token) return;
      self.setReq(kind, K().reqTargets(self.pair, kind, ids, function (side, uid) { return texts[side][uid] || ""; }));
    });
  };

  // Zielstellen je Seite (Gegenstücke auf der anderen Seite), Band und Markierung; ohne Treffer nur der Hinweis.
  PairView.prototype.setReq = function (kind, hits) {
    const self = this;
    this.band.hidden = false;
    this.bandAll.hidden = !hits.length;
    if (!hits.length) { this.bandText.textContent = this.t("cv_req_none"); return; }
    const req = this.req = { kind: kind, side: K().REQ_SIDES[kind], order: { from: [], to: [] }, hit: { from: {}, to: {} } };
    hits.forEach(function (c) {
      req.order[c.side].push(c.uid);
      req.hit[c.side][c.uid] = 1;
      if (c.peer) { req.order[cvOther(c.side)].push(c.peer); req.hit[cvOther(c.side)][c.peer] = 1; }
    });
    this.bandText.textContent = [this.t("cv_req_filter"), this.t(cvKindKeys[kind]), this.t("cv_req_count", { n: hits.length })].join(" · ");
    cvSides.forEach(function (side) { self.cols[side].markKinds(); });
  };

  // „Alle Änderungen zeigen“: cr aus der Adresse (ohne neuen Verlaufseintrag), volle Navigation mit n/p.
  PairView.prototype.dropReq = function () {
    this.req = null;
    this.band.hidden = true;
    this.viewer.querySelectorAll(".cv-req-hit").forEach(function (el) { el.classList.remove("cv-req-hit"); });
    this.ctx.set({ cr: "" }, false);
    if (this.cur) this.cur.el.focus({ preventScroll: true });
  };

  PairView.prototype.countsLine = function () {
    const self = this;
    const c = this.pair.counts;
    return ["added", "removed", "changed", "moved", "unpaired"].filter(function (k) { return typeof c[k] === "number"; })
      .map(function (k) { return self.t(cvKindKeys[k]) + " " + c[k]; }).join(" · ");
  };

  PairView.prototype.domOf = function (side, version) {
    const id = side + "\u0000" + version.key;
    if (!this.doms[id]) this.doms[id] = new (D().VersionDom)(this, version);
    return this.doms[id];
  };

  // Nach jedem gefüllten Fenster: Arten markieren, Schaubilder anmelden.
  PairView.prototype.filled = function (dom) {
    const self = this;
    cvSides.forEach(function (side) { if (self.cols[side].dom === dom && self.cols[side].isHome()) self.cols[side].markKinds(); });
    this.figures(dom.el);
  };

  PairView.prototype.figures = function (el) {
    const F = window.FigureImages;
    if (F && typeof F.observe === "function") F.observe(el);
  };

  PairView.prototype.kindOf = function (side, uid) {
    if (!this.cols[side].isHome()) return "";
    return this.pair.kinds[side][uid] || "unchanged";
  };

  window.ChangesetViewParts = { PairView: PairView, Column: Column, sides: cvSides, other: cvOther, unitOf: cvUnitOf,
    sideOf: cvSideOf, targetIn: cvTargetIn, explorerHref: cvExplorerHref, parsePair: cvParsePair,
    kindKeys: cvKindKeys, figureKeys: cvFigureKeys };
}
