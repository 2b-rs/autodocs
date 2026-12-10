/*
 * changeset-view-karte.js — Kontextkarte, Einstieg aus der Adresse und Schnittstelle der Änderungsansicht (K-ABLG-17).
 *
 * Die Karte nennt Einheit, Stelle (Satz, Tabellenzeile), Seite, Abschnitt, Quelle und Gegenstück, bei Sätzen die Art aus
 * den Aussagenreihen und den Gegenstück-Satz (static/changeset-view-paar.js); bei Schaubildern die
 * Art der Änderung (Bild oder Beschriftung), den Bild-Digest, die Quelle des Alternativtexts und die KI-Änderungsangaben
 * der Bildreihe im Intervall (aus versions/einheiten, Wortlaut.seriesModel). Verweise: Lesesicht, Snippet bzw. Schaubild
 * im Explorer, Gegenstück. Die Adresse trägt den Cursor (cu=<from|to>:<Einheit>); cst=<Aussage> hebt die Einheiten der
 * Aussage hervor. window.ChangesetView = {mount, loadAll, texts, parsePair}.
 */
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const P = window.ChangesetViewParts;
  const PairView = P.PairView;
  const D = function () { return window.ChangesetDom; };

  PairView.prototype.addRow = function (dl, label, value, inEnglish) {
    if (value == null || value === "") return null;
    D().add(dl, "dt", "", label);
    const dd = D().add(dl, "dd", "", value);
    if (inEnglish) D().english(dd);
    return dd;
  };

  PairView.prototype.addLink = function (box, label, href, onClick) {
    const el = href ? D().add(box, "a", "", label) : D().add(box, "button", "cv-linkbtn", label);
    if (href) el.href = href;
    else el.type = "button";
    if (onClick) el.addEventListener("click", function (e) { e.preventDefault(); onClick(); });
    return el;
  };

  PairView.prototype.tipKind = function (side, uid) {
    if (this.cols[side].isHome()) return this.kindOf(side, uid);
    return this.cur.res.peerUid ? "moved" : "";
  };

  PairView.prototype.tipHead = function (dom, kind) {
    const h = D().add(this.tip, "h3", "cv-tip-h");
    h.id = "cv-tip-h";
    if (P.kindKeys[kind]) D().add(h, "span", "cv-tip-kind cv-k-" + kind, this.t(P.kindKeys[kind]));
    D().english(D().add(h, "span", "", dom.version.doc + " " + dom.version.release));
  };

  PairView.prototype.spotLabel = function (ref) {
    let m = /~(\d+)$/.exec(ref);
    if (m) return this.t("cv_spot_sentence", { n: m[1] });
    m = /#(\d+)$/.exec(ref);
    return m ? this.t("cv_spot_row", { n: Number(m[1]) + 1 }) : ref;
  };

  const cvPageOf = function (entry, release) {
    const LK = window.LesesichtKern;
    if (!LK || typeof LK.unitPage !== "function") return null;
    return LK.unitPage(entry, release);
  };

  PairView.prototype.pagesOf = function (dom, uid) {
    const got = dom.got[uid] || {};
    const page = got.entry ? cvPageOf(got.entry, dom.version.release) : null;
    return page === null ? "" : String(page);
  };

  // Gegenstück: die Einheit des Gegenstück-Satzes (gewanderte Sätze liegen in einer anderen Einheit), sonst die
  // Gegenstück-Einheit der Paarabbildung.
  PairView.prototype.peerUnitOf = function (info) {
    const unit = info.els.length ? P.unitOf(info.els[0]) : null;
    return unit ? unit.getAttribute("data-u") : this.cur.res.peerUid;
  };

  PairView.prototype.tipCounterpart = function (dl, dom, uid, kind) {
    const info = this.cur.pair || { level: "none", els: [], q: null };
    const peerUid = this.peerUnitOf(info);
    if (peerUid) {
      const oc = this.cols[P.other(this.cur.side)];
      this.addRow(dl, this.t("cv_tip_counterpart"), peerUid + " (" + oc.dom.version.doc + " " + oc.dom.version.release + ")", true);
    }
    this.tipSentence(dl, info);
    if (peerUid && this.sameWords(dom, uid, kind)) this.addRow(dl, this.t("cv_tip_words"), this.t("cv_tip_words_same"));
  };

  // Geändert laut Änderungssatz, aber dieselbe Wortfolge (Schnitt, Satzgrenzen oder Lage).
  PairView.prototype.sameWords = function (dom, uid, kind) {
    if (kind !== "changed" || this.cur.ops.length) return false;
    return dom.version.kinds[uid] !== "figure";
  };

  PairView.prototype.tipFacts = function (dom, uid, kind) {
    const dl = D().add(this.tip, "dl", "cv-tip-dl");
    this.addRow(dl, this.t("cv_tip_unit"), uid, true);
    if (this.cur.el.hasAttribute("data-c") || this.cur.res.row) this.addRow(dl, this.t("cv_tip_spot"), this.spotOf(this.cur.el));
    this.addRow(dl, this.t("cv_tip_pages"), this.pagesOf(dom, uid));
    this.addRow(dl, this.t("cv_tip_path"), dom.paths[uid] || "", true);
    this.addRow(dl, this.t("cv_tip_pdf"), dom.version.pdf, true);
    this.tipCounterpart(dl, dom, uid, kind);
    if (dom.version.kinds[uid] === "figure") this.tipFigure(dl, dom, uid);
  };

  PairView.prototype.figureChange = function (uid) {
    const res = this.cur.res;
    return this.pair.figureChange[this.cur.side === "from" ? uid + "\t" + res.peerUid : res.peerUid + "\t" + uid] || "";
  };

  PairView.prototype.tipFigure = function (dl, dom, uid) {
    const fig = dom.version.figures[uid] || {};
    const change = this.figureChange(uid);
    if (change) this.addRow(dl, this.t("cv_fig"), this.t(P.figureKeys[change]));
    this.addRow(dl, this.t("cv_fig_sha"), fig.fs || "", true);
    const holder = this.cur.res.unit.querySelector("[data-fig-alt]");
    const ai = !!holder && holder.getAttribute("lang") === "en";
    this.addRow(dl, this.t("cv_fig_alt"), ai ? this.t("cv_fig_alt_ai") : this.t("cv_fig_alt_caption"));
    if (fig.fi) this.tipRecords(fig.fi);
  };

  PairView.prototype.inInterval = function (rel) {
    const from = this.pair.from.release, to = this.pair.to.release;
    if (!rel || rel === from) return false;
    const order = this.ctx.sortReleases([from, to, rel]);
    return order.indexOf(from) <= order.indexOf(rel) && order.indexOf(rel) <= order.indexOf(to);
  };

  PairView.prototype.recordItem = function (list, step) {
    const li = D().add(list, "li");
    D().english(D().add(li, "strong", "", step.tr + " "));
    const plain = /^NO CHANGE\b/.test(step.md || "");
    const span = D().add(li, "span", "cv-rec-text", plain ? this.t("cv_fig_no_change") : (step.md || ""));
    if (!plain) D().english(span);
    this.addLink(li, this.t("cv_link_figure") + " " + step.to, P.explorerHref([["tab", "fig"], ["fid", step.to]]));
  };

  // KI-Änderungsangaben der Bildreihe mit Release-Schritt im Intervall (von, nach], aus versions/einheiten.
  PairView.prototype.tipRecords = function (fi) {
    const self = this;
    const cur = this.cur;
    const box = D().add(this.tip, "div", "cv-recs");
    D().add(box, "strong", "", this.t("cv_fig_records", { from: this.pair.from.release, to: this.pair.to.release }));
    const list = D().add(box, "ul", "cv-recs-list");
    window.Wortlaut.seriesModel({ id: fi, root: this.ctx.root }, this.store.page).then(function (model) {
      if (self.cur !== cur) return;
      const hits = (model.trans || []).filter(function (step) { return self.inInterval(step.tr); });
      if (!hits.length) D().ui(D().add(list, "li", "cv-recs-none", self.t("cv_fig_no_records")));
      hits.forEach(function (step) { self.recordItem(list, step); });
      self.placeTip();
    }).catch(function () { list.appendChild(D().gapMarker("changeset:figure_series")); });
  };

  PairView.prototype.tipLinks = function (dom, uid) {
    const self = this;
    const links = D().add(this.tip, "p", "cv-tip-links");
    const base = window.ChangesetKern.baseOf(uid);
    const fig = dom.version.figures[uid] || {};
    this.addLink(links, this.t("cv_link_reading"), P.explorerHref([["tab", "doc"], ["rd", dom.version.stem], ["hr", dom.version.release], ["hn", base]]));
    if (fig.fi) this.addLink(links, this.t("cv_link_figure"), P.explorerHref([["tab", "fig"], ["fid", fig.fi]]));
    else this.addLink(links, this.t("cv_link_snippet"), P.explorerHref([["tab", "snip"], ["sid", base]]));
    if (this.cur.res.peerUid || this.pairDest()) this.addLink(links, this.t("cv_link_counterpart"), "", function () { self.switchSide(); });
    else D().ui(D().add(links, "span", "cv-none", this.t("cv_no_counterpart")));
  };

  PairView.prototype.showTip = function () {
    if (!this.cur) { this.closeTip(true); return; }
    const self = this;
    const side = this.cur.side, dom = this.cols[side].dom, uid = this.cur.res.uid;
    const kind = this.tipKind(side, uid);
    this.tip.textContent = "";
    const close = D().add(this.tip, "button", "cv-tip-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", this.t("cv_close"));
    close.addEventListener("click", function () { self.closeTip(); });
    this.tipHead(dom, kind);
    this.tipFacts(dom, uid, kind);
    this.tipLinks(dom, uid);
    this.tip.hidden = false;
    this.placeTip();
    this.uncover();
  };

  // Schmale Fenster (≤ 75rem): die Karte ist eine Bodenleiste (CSS) und deckt sonst Cursor und Gegenstück zu.
  const cvSheet = function () { return !!(window.matchMedia && window.matchMedia("(max-width: 75rem)").matches); };

  // Nach einer Cursorbewegung: Karte zeigen bzw. nachführen; als Bodenleiste nur, wenn sie schon offen ist (Enter).
  PairView.prototype.followTip = function () {
    if (cvSheet() && this.tip.hidden) return;
    this.showTip();
  };

  // Bodenleiste offen: Cursor über ihre Oberkante holen (erst die Spalte, dann die Seite).
  PairView.prototype.sheetOpen = function () { return cvSheet() && !this.tip.hidden; };

  PairView.prototype.uncover = function () {
    if (!this.cur || !this.sheetOpen()) return;
    const over = function (el, tip) { return el.getBoundingClientRect().bottom - tip.getBoundingClientRect().top + 12; };
    if (over(this.cur.el, this.tip) > 0) this.cols[this.cur.side].scroll.scrollBy({ top: over(this.cur.el, this.tip) });
    if (over(this.cur.el, this.tip) > 0) window.scrollBy({ top: over(this.cur.el, this.tip) });
  };

  // Kontextkarte in der rechten Randspalte, auf Höhe des Cursors (schmale Fenster: unten angedockt, per CSS).
  PairView.prototype.placeTip = function () {
    if (!this.cur || this.tip.hidden) return;
    const box = this.viewer.getBoundingClientRect();
    const room = Math.max(0, box.height - this.tip.offsetHeight);
    const top = this.cur.el.getBoundingClientRect().top - box.top;
    this.tip.style.marginTop = Math.round(Math.max(0, Math.min(room, top))) + "px";
  };

  PairView.prototype.closeTip = function (quiet) {
    this.tip.hidden = true;
    if (!quiet && this.cur) this.cur.el.focus({ preventScroll: true });
  };

  // ------------------------------------------------------------------ Einstieg aus der Adresse
  PairView.prototype.wanted = function (st) {
    const m = /^(from|to):(.+)$/.exec(st.cu || "");
    if (m) {
      const sm = /^(.+)~(\d+)$/.exec(m[2]);
      return sm ? [m[1], sm[1], m[2]] : [m[1], m[2], ""];
    }
    const hits = st.cst ? this.pair.statementUnits[st.cst] : null;
    return hits && hits.length ? hits[0] : null;
  };

  // Erste Änderung der Seite „von“, deren Gegenstück in der Fassung „nach“ des Paars liegt: das erste Öffnen zeigt
  // die beiden Fassungen des Paars (eine Fremdfassung erst auf ←/→ oder über cu, wie die frühere Paarseite).
  PairView.prototype.firstChange = function () {
    const kinds = this.pair.kinds.from;
    const cross = this.pair.cross.from;
    const changed = function (uid) { return !!kinds[uid] && kinds[uid] !== "unchanged"; };
    return this.cols.from.dom.version.ids.filter(function (uid) { return changed(uid) && !cross[uid]; })[0] || "";
  };

  // Erste Zielstelle des Anforderungsfilters (cr, D-10), nur beim Öffnen eines Paars.
  PairView.prototype.reqStart = function (first) {
    if (!first || !this.req) return null;
    return [this.req.side, this.req.order[this.req.side][0]];
  };

  PairView.prototype.startUnit = function (want) {
    const dom = this.cols[want ? want[0] : "from"].dom;
    const uid = want ? want[1] : this.firstChange();
    return dom.units[uid] || dom.placed[uid] ? uid : dom.version.ids[0];
  };

  PairView.prototype.initialTarget = function (side, uid, want) {
    const unitEl = this.cols[side].unit(uid);
    const sentEl = want && want[2] && unitEl ? unitEl.querySelector('[data-c="' + CSS.escape(want[2]) + '"]') : null;
    return sentEl || P.targetIn(unitEl);
  };

  PairView.prototype.focusFromState = function (first) {
    const self = this;
    const st = this.ctx.get() || {};
    const want = this.wanted(st) || this.reqStart(first);
    if (!want && !first) return Promise.resolve();
    const side = want ? want[0] : "from";
    const dom = this.cols[side].dom;
    const uid = this.startUnit(want);
    if (!uid) return Promise.resolve();
    return dom.load(Math.max(0, dom.windowOf(uid))).then(function () {
      self.markStatement(st.cst);
      return self.place(side, self.initialTarget(side, uid, want), { focus: false, noScroll: !want });
    }).then(function () { document.documentElement.setAttribute("data-cv-ready", "1"); });
  };

  PairView.prototype.markStatement = function (st) {
    const self = this;
    if (!st) return;
    const hits = this.pair.statementUnits[st] || [];
    hits.forEach(function (hit) {
      const el = self.cols[hit[0]].unit(hit[1]);
      if (el) el.classList.add("cv-st-hit");
    });
    if (hits.length) this.say(this.t("cv_statement", { id: st }));
    else this.say(this.t("cv_statement_miss", { id: st }), "changeset:statement " + st);
  };

  // ------------------------------------------------------------------ Schnittstelle
  const views = new WeakMap();

  const mount = function (box, ctx) {
    let view = views.get(box);
    if (!view || view.ctx.root !== ctx.root) {
      view = new PairView(box, ctx);
      views.set(box, view);
    }
    view.ctx = ctx;
    view.render();
    return view;
  };

  // Alle Fenster beider Heimatfassungen laden (Prüfungen, Drucken).
  const loadAll = function (box) {
    const view = views.get(box);
    if (!view || !view.pair) return Promise.resolve(false);
    return Promise.all(P.sides.map(function (side) { return view.domOf(side, view.cols[side].home).loadAll(); }))
      .then(function () { return true; });
  };

  // Sichtbarer Text je Einheit der beiden Heimatfassungen ohne Bedienelemente (data-cv-skip): {from: {…}, to: {…}}.
  const texts = function (box) {
    const view = views.get(box);
    if (!view || !view.pair) return Promise.resolve(null);
    return loadAll(box).then(function () {
      const out = {};
      P.sides.forEach(function (side) {
        out[side] = {};
        view.domOf(side, view.cols[side].home).el.querySelectorAll("[data-u]").forEach(function (el) {
          out[side][el.getAttribute("data-u")] = D().visibleText(el);
        });
      });
      return out;
    });
  };

  window.ChangesetView = { mount: mount, loadAll: loadAll, texts: texts, parsePair: P.parsePair };
}
