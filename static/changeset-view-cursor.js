/*
 * changeset-view-cursor.js — Cursor, Gegenstück und Tastatur der Änderungsansicht (K-ABLG-17).
 *
 * Erweitert window.ChangesetViewParts.PairView (static/changeset-view.js) wie die frühere Paarseite: ein Klick oder j/k
 * setzt den Cursor auf ein Ziel (.cv-t: Satz, Tabellenzeile, Schaubild); die Gegenspalte zeigt das Gegenstück (auch
 * in einem anderen Dokument, series_cross_doc) und holt es nur bei Bedarf minimal ins Sichtfeld. Satzgenau, wo die Satzpaare der
 * Kette es belegen (static/changeset-view-paar.js), sonst die Einheit; Cursor und Gegenstück tragen dieselbe Markierung.
 * Bei geänderten und verschobenen Einheiten markiert die Ansicht die geänderten Wörter beider Seiten als zusammenhängende
 * Spannen (Wortoperationen aus changeset-view-kern.js), bei neuen und entfernten die ganze Einheit und eine Marke an der
 * Stelle im Gegenüber.
 */
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const P = window.ChangesetViewParts;
  const PairView = P.PairView;
  const D = function () { return window.ChangesetDom; };
  const K = function () { return window.ChangesetKern; };
  const markKinds = { added: 1, removed: 1, moved: 1 };

  // Fremdfassung (series_cross_doc): welche Einheit der Heimatfassung zeigt auf uid?
  const cvPointsAt = function (c, version, uid) {
    if (c.doc !== version.doc || c.release !== version.release) return false;
    return version.ids[c.pos] === uid;
  };

  PairView.prototype.crossBack = function (side, version, uid) {
    const cross = this.pair.cross[P.other(side)];
    return Object.keys(cross).filter(function (home) { return cvPointsAt(cross[home], version, uid); })[0] || null;
  };

  PairView.prototype.crossOf = function (side, uid) {
    const c = this.pair.cross[side][uid];
    return c && this.cols[P.other(side)].pinned !== uid ? c : null;
  };

  PairView.prototype.resolveHome = function (side, res) {
    const uid = res.uid;
    res.peerUid = this.pair.peers[side][uid] || "";
    res.cross = res.peerUid ? null : this.crossOf(side, uid);
    const anchored = !res.peerUid && !res.cross && Object.prototype.hasOwnProperty.call(this.pair.anchors[side], uid);
    if (anchored) res.anchor = this.pair.anchors[side][uid];
    return res;
  };

  // Einheit, Gegenstück (Einheit), Anker und Satz unter dem Ziel.
  PairView.prototype.resolve = function (side, target) {
    const res = this.resolveUnit(side, target);
    res.sent = this.sentenceOf(side, target, res);
    res.row = this.rowOf(side, target, res);
    return res;
  };

  PairView.prototype.resolveUnit = function (side, target) {
    const u = P.unitOf(target);
    const res = { uid: u ? u.getAttribute("data-u") : "", unit: u, need: this.cols[P.other(side)].home, peerUid: "", anchor: null, cross: null };
    if (this.cols[side].isHome()) return this.resolveHome(side, res);
    const back = this.crossBack(side, this.cols[side].dom.version, res.uid);
    if (back) { res.peerUid = back; res.moved = true; }
    return res;
  };

  PairView.prototype.prepare = function (res) {
    if (!res.cross) return Promise.resolve(res);
    const c = res.cross;
    return this.store.version(c.doc, c.release).then(function (version) {
      res.need = version;
      res.peerUid = version.ids[c.pos] || "";
      res.moved = true;
      return res;
    });
  };

  const cvUnwrap = function (m, parents) {
    const p = m.parentNode;
    if (m.tagName === "MARK") while (m.firstChild) p.insertBefore(m.firstChild, m);
    p.removeChild(m);
    if (parents.indexOf(p) < 0) parents.push(p);
  };

  PairView.prototype.clearMarks = function () {
    const parents = [];
    this.viewer.querySelectorAll("[data-cv-mark]").forEach(function (m) { cvUnwrap(m, parents); });
    parents.forEach(function (p) { p.normalize(); });
    this.viewer.querySelectorAll(".cv-gapmark").forEach(function (g) { g.remove(); });
    this.viewer.querySelectorAll(".cv-peer,.cv-cursor,.cv-pair,.cv-pair-cursor,.cv-pair-peer,.cv-cur-added,.cv-cur-removed").forEach(function (el) {
      el.classList.remove("cv-peer", "cv-cursor", "cv-pair", "cv-pair-cursor", "cv-pair-peer", "cv-cur-added", "cv-cur-removed");
    });
    this.viewer.querySelectorAll('.cv-t[tabindex="0"]').forEach(function (el) {
      el.tabIndex = -1;
      el.removeAttribute("aria-controls");
      el.removeAttribute("aria-current");
    });
  };

  PairView.prototype.unpin = function (side, target) {
    const oc = this.cols[P.other(side)];
    const tu = P.unitOf(target);
    const uid = tu ? tu.getAttribute("data-u") : "";
    if (uid !== oc.pinned) oc.pinned = "";
  };

  // Der Cursor hat keine eigene Form (cv-pair markiert ihn und sein Gegenstück gleich); aria-current und die Karte nennen ihn.
  PairView.prototype.focusTarget = function (target, focus) {
    target.classList.add("cv-cursor");
    target.setAttribute("aria-current", "true");
    target.tabIndex = 0;
    target.setAttribute("aria-controls", "cv-tip");
    if (focus !== false) target.focus({ preventScroll: true });
  };

  PairView.prototype.recordCursor = function (side, cur) {
    if (!this.cols[side].isHome() || !cur.res.uid) return;
    const dc = cur.el.getAttribute("data-c") || "";
    this.ctx.set({ cu: side + ":" + (/~\d+$/.test(dc) ? dc : cur.res.uid) }, false);
  };

  // opts: {focus, noScroll}; Zusage, die nach Markieren und Ausrichten erfüllt ist.
  PairView.prototype.place = function (side, target, opts) {
    const self = this;
    if (!target || !this.pair) return Promise.resolve();
    const o = opts || {};
    this.clearMarks();
    this.unpin(side, target);
    const cur = this.cur = { side: side, el: target, res: this.resolve(side, target), ops: [] };
    this.focusTarget(target, o.focus);
    if (!o.noScroll) this.cols[side].ensureVisible(target);
    this.recordCursor(side, cur);
    return this.prepare(cur.res).then(function () { return self.ready(side, cur.res); }).then(function () {
      if (self.cur === cur) self.finish(cur, { noScroll: o.noScroll, focus: o.focus });
    }).catch(function () { if (self.cur === cur) self.followTip(); });
  };

  // Gegenspalte zeigt die nötige Fassung, beide Fenster (Cursor, Gegenstück bzw. Anker) sind geladen.
  const cvRefocus = function (el) {
    if (el && document.body.contains(el)) el.focus({ preventScroll: true });
  };

  PairView.prototype.ready = function (side, res) {
    const oc = this.cols[P.other(side)];
    const keep = document.activeElement;
    if (!oc.dom || oc.dom.version !== res.need) oc.mount(res.need);
    cvRefocus(keep);
    const own = this.cols[side].dom;
    const waits = [own.load(own.windowOf(res.uid))];
    const peer = res.peerUid || res.anchor;
    if (peer) waits.push(oc.dom.load(oc.dom.windowOf(peer)));
    this.sentenceUnits(side, res).forEach(function (uid) { waits.push(oc.dom.load(oc.dom.windowOf(uid))); });
    return Promise.all(waits);
  };

  PairView.prototype.labels = function () {
    return { ins: this.t("cv_bar_ins"), del: this.t("cv_bar_del") };
  };

  PairView.prototype.markWhole = function (cur, kind) {
    const side = cur.side;
    const gone = kind === "removed" || (kind === "moved" && side === "from");
    cur.res.unit.classList.add(gone ? "cv-cur-removed" : "cv-cur-added");
    D().applyWords(cur.res.unit, { cls: D().wholeWords(cur.res.unit, gone ? "removed" : "added"), bars: [], kind: "", labels: this.labels() });
    return this.gapMark(P.other(side), cur.res.anchor, gone ? "del" : "ins");
  };

  const wordKinds = { changed: 1, moved: 1 };

  // Gegenstück markieren (Wortunterschiede bei geändert/verschoben) oder ganze Einheit mit Marke im Gegenüber.
  PairView.prototype.markPeer = function (cur, kind) {
    const oc = this.cols[P.other(cur.side)];
    const peerUnit = cur.res.peerUid ? oc.unit(cur.res.peerUid) : null;
    if (!peerUnit) return cur.res.anchor !== null && markKinds[kind] ? this.markWhole(cur, kind) : null;
    peerUnit.classList.add("cv-peer");
    if (cur.res.moved || wordKinds[kind]) this.markWords(cur, peerUnit);
    return peerUnit;
  };

  // view: {noScroll, focus}; ausgerichtet wird das Gegenstück in der Form der Zuordnung (Satz, Zeile, Einheit).
  PairView.prototype.finish = function (cur, view) {
    const peerEl = this.markPeer(cur, this.kindOf(cur.side, cur.res.uid));
    const pairEl = this.markPair(cur, this.counterpart(cur.side, cur.el, cur.res)) || peerEl;
    if (pairEl && !view.noScroll) this.align(cur.side, pairEl);
    if (!view.noScroll && this.stacked()) cvRevealInPage(cur.el);
    this.followTip();
    if (view.focus === false || document.activeElement === cur.el) return;
    cur.el.focus({ preventScroll: true });
  };

  // Spalten untereinander (schmale Fenster): jede Spalte rollt für sich, die Seite rollt mit.
  PairView.prototype.stacked = function () {
    return this.cols.to.el.getBoundingClientRect().top >= this.cols.from.el.getBoundingClientRect().bottom - 1;
  };

  const cvRevealInPage = function (el) {
    const r = el.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= window.innerHeight) return;
    window.scrollBy({ top: r.top - window.innerHeight * 0.3, behavior: "auto" });
  };

  const cvWords = function (el) { return D().tokens(el).toks.map(function (t) { return t.w; }); };

  PairView.prototype.markWords = function (cur, peerUnit) {
    const side = cur.side, o = P.other(side), mine = cur.res.unit;
    const a = cvWords(side === "from" ? mine : peerUnit);
    const b = cvWords(side === "from" ? peerUnit : mine);
    const ops = cur.ops = K().wordOps(a, b);
    if (!ops.length) return;
    const mineCls = K().classesFor(ops, side, cvWords(mine).length);
    const peerCls = K().classesFor(ops, o, cvWords(peerUnit).length);
    D().applyWords(mine, { cls: mineCls.cls, bars: mineCls.bars, kind: side === "from" ? "ins" : "del", labels: this.labels() });
    D().applyWords(peerUnit, { cls: peerCls.cls, bars: peerCls.bars, kind: o === "from" ? "ins" : "del", labels: this.labels() });
  };

  const cvTopLevel = function (el, doc) {
    let top = el;
    while (top.parentElement && top.parentElement !== doc) top = top.parentElement;
    return top;
  };

  PairView.prototype.gapMark = function (side, anchorUid, kind) {
    const col = this.cols[side];
    const doc = col.host.querySelector(".cv-doc");
    if (!doc) return null;
    const mark = D().node("div", "cv-gapmark" + (kind === "ins" ? " cv-bar-ins" : ""));
    mark.setAttribute("role", "separator");
    mark.setAttribute("aria-label", kind === "ins" ? this.t("cv_bar_ins") : this.t("cv_bar_del"));
    const anchor = anchorUid ? col.unit(anchorUid) : null;
    if (!anchor) { doc.insertBefore(mark, doc.firstChild); return mark; }
    const top = cvTopLevel(anchor, doc);
    top.parentNode.insertBefore(mark, top.nextSibling);
    return mark;
  };

  const cvPeerPad = 8;
  const cvPeerNeed = 24;

  // Gegenstück gilt in seiner Spalte als sichtbar, wenn Oberkante und erste 24 px (oder volle Höhe) im Fenster liegen.
  const cvPeerVisible = function (box, r) {
    const need = Math.min(r.height, cvPeerNeed);
    return r.top >= box.top && r.top + need <= box.bottom;
  };

  // Minimaler Versatz ("nearest") in die Nachbarspalte: oberhalb oder zu hoch an die Oberkante (+8 px), sonst Unterkante (-8 px).
  const cvPeerDelta = function (box, r) {
    if (r.top < box.top || r.height > box.height - cvPeerPad * 2) return r.top - (box.top + cvPeerPad);
    return r.bottom - (box.bottom - cvPeerPad);
  };

  // Nachbarspalte nur bei verdecktem Gegenstück minimal nachführen, damit sie bei j/k oder Pfeiltasten nicht springt.
  PairView.prototype.align = function (side, peerEl) {
    const oc = this.cols[P.other(side)];
    const box = oc.scroll.getBoundingClientRect();
    const r = peerEl.getBoundingClientRect();
    if (cvPeerVisible(box, r)) return;
    oc.scrollTo(oc.scroll.scrollTop + cvPeerDelta(box, r));
  };

  PairView.prototype.goHome = function (side) {
    const col = this.cols[side];
    const o = P.other(side);
    col.mount(col.home);
    const start = this.cur && this.cur.side === o ? this.cur.el : (this.cols[o].targets()[0] || null);
    col.pinned = start ? (P.unitOf(start) || start).getAttribute("data-u") : "";
    if (start) this.place(o, start, { focus: true });
  };

  // Lage der Cursor-Einheit in der Reihenfolge der gezeigten Fassung (auch über noch nicht geladene Fenster hinweg).
  PairView.prototype.hereAt = function () {
    const unit = P.unitOf(this.cur.el);
    return this.cols[this.cur.side].dom.version.ids.indexOf(unit ? unit.getAttribute("data-u") : "");
  };

  // j/k: lädt zuerst das Fenster der Nachbareinheit, damit der Schritt keine wartenden Plätze überspringt.
  PairView.prototype.step = function (delta) {
    if (!this.cur) return;
    const self = this;
    const dom = this.cols[this.cur.side].dom;
    const near = dom.version.ids[this.hereAt() + delta];
    (near ? dom.load(dom.windowOf(near)) : Promise.resolve()).then(function () { self.stepLoaded(delta); });
  };

  PairView.prototype.stepLoaded = function (delta) {
    const list = this.cols[this.cur.side].targets();
    const at = list.indexOf(this.cur.el);
    const next = list[Math.max(0, Math.min(list.length - 1, at + delta))];
    if (next && next !== this.cur.el) this.place(this.cur.side, next);
  };

  PairView.prototype.isChange = function (side, uid) {
    const k = this.kindOf(side, uid);
    return !!k && k !== "unchanged";
  };

  // Ein Schrittziel ist eine Änderung, nicht aber die Tabelle der Rückverfolgungszeile unter dem Cursor (dieselbe Stelle).
  PairView.prototype.changeTarget = function (side, uid, host) {
    return uid !== host && this.isChange(side, uid);
  };

  // Nächste/vorige Änderung ab Lage at in der Reihenfolge der Fassung; -1 ohne.
  PairView.prototype.nextChange = function (side, at, delta) {
    const version = this.cols[side].dom.version;
    const host = (version.traces[version.ids[at]] || {}).table;
    for (let i = at + delta; i >= 0 && i < version.ids.length; i += delta) {
      if (this.changeTarget(side, version.ids[i], host)) return i;
    }
    return -1;
  };

  // Anforderungsfilter cr (D-10): nächste/vorige Zielstelle in Lesereihenfolge der Seite; am Ende bleibt der Cursor.
  PairView.prototype.nextReq = function (side, at, delta) {
    const ids = this.cols[side].dom.version.ids;
    const ahead = this.req.order[side].map(function (uid) { return ids.indexOf(uid); })
      .filter(function (i) { return i >= 0 && (delta > 0 ? i > at : i < at); });
    if (!ahead.length) return -1;
    return delta > 0 ? Math.min.apply(null, ahead) : Math.max.apply(null, ahead);
  };

  // n/p: nächste/vorige Änderung in der Reihenfolge der Fassung (Arten der Paarabbildung), Fenster bei Bedarf laden;
  // mit Anforderungsfilter nur dessen Zielstellen.
  PairView.prototype.changeStep = function (delta) {
    if (!this.cur) return;
    const side = this.cur.side;
    const col = this.cols[side];
    const filtered = !!this.req && col.isHome();
    const i = filtered ? this.nextReq(side, this.hereAt(), delta) : this.nextChange(side, this.hereAt(), delta);
    if (i < 0) return;
    const uid = col.dom.version.ids[i];
    const self = this;
    col.dom.load(col.dom.windowOf(uid)).then(function () { self.landOn(side, col.unit(uid)); });
  };

  // Nur setzen, wenn der Cursor inzwischen nicht die Seite gewechselt hat.
  PairView.prototype.landOn = function (side, unit) {
    if (!unit || !this.cur) return;
    if (this.cur.side === side) this.place(side, P.targetIn(unit));
  };

  const cvBelow = function (mark, list) {
    if (!mark) return null;
    return list.filter(function (t) { return mark.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING; })[0] || null;
  };

  PairView.prototype.switchSide = function () {
    if (!this.cur) return;
    const o = P.other(this.cur.side);
    const oc = this.cols[o];
    const res = this.cur.res;
    const list = oc.targets();
    const dest = this.pairDest() || (res.peerUid ? P.targetIn(oc.unit(res.peerUid)) : null) ||
      cvBelow(oc.host.querySelector(".cv-gapmark"), list) || list[0];
    if (dest) this.place(o, dest);
  };

  const cvInHost = function (el) {
    return !el.closest(".cv-back") && !!el.closest(".cv-host");
  };

  PairView.prototype.onClick = function (e) {
    if (!cvInHost(e.target)) return;
    const target = e.target.closest(".cv-t") || P.targetIn(P.unitOf(e.target));
    if (target) this.place(P.sideOf(target), target);
  };

  const cvFields = { input: 1, textarea: 1, select: 1 };
  const cvEscape = { Escape: 1, Esc: 1 };

  const cvModified = function (e) {
    return e.altKey || e.metaKey || e.ctrlKey;
  };

  const cvIgnored = function (e) {
    if (cvModified(e)) return true;
    return !!cvFields[(e.target.tagName || "").toLowerCase()];
  };

  const cvInTip = function (e) {
    return !!(e.target.closest && e.target.closest(".cv-tip"));
  };

  PairView.prototype.key = function (e) {
    if (!this.pair || cvIgnored(e)) return false;
    const inTip = cvInTip(e);
    if (cvEscape[e.key]) return this.escapeKey(e, inTip);
    if (e.key === "Tab") return this.tabKey(e, inTip);
    if (inTip || !this.inView(e.target)) return false;
    return this.moveKey(e);
  };

  PairView.prototype.escapeKey = function (e, inTip) {
    if (this.tip.hidden && !inTip) return false;
    e.preventDefault();
    this.closeTip();
    return true;
  };

  PairView.prototype.inView = function (el) {
    if (!el) return false;
    return el === document.body || this.box.contains(el);
  };

  const cvMoves = { j: ["step", 1], ArrowDown: ["step", 1], k: ["step", -1], ArrowUp: ["step", -1], n: ["changeStep", 1], p: ["changeStep", -1] };
  const cvSwitch = { ArrowRight: "from", l: "from", ArrowLeft: "to", h: "to" };

  PairView.prototype.actionFor = function (e) {
    if (cvMoves[e.key]) return cvMoves[e.key];
    if (!this.cur) return null;
    if (cvSwitch[e.key] === this.cur.side) return ["switchSide"];
    return e.key === "Enter" && e.target === this.cur.el ? ["showTip"] : null;
  };

  PairView.prototype.moveKey = function (e) {
    const act = this.actionFor(e);
    if (!act) return false;
    e.preventDefault();
    if (!this.cur) this.place("from", this.cols.from.targets()[0]);
    else this[act[0]](act[1]);
    return true;
  };

  PairView.prototype.tipLinksNow = function () {
    if (!this.cur || this.tip.hidden) return [];
    return Array.prototype.slice.call(this.tip.querySelectorAll("a,button"));
  };

  const cvLeavesTip = function (e, links) {
    const at = links.indexOf(e.target);
    return e.shiftKey ? at <= 0 : at === links.length - 1;
  };

  PairView.prototype.tabKey = function (e, inTip) {
    const links = this.tipLinksNow();
    if (!links.length) return false;
    if (!inTip) return this.intoTip(e, links);
    if (!cvLeavesTip(e, links)) return false;
    e.preventDefault();
    this.cur.el.focus({ preventScroll: true });
    return true;
  };

  PairView.prototype.intoTip = function (e, links) {
    if (e.target !== this.cur.el || e.shiftKey) return false;
    e.preventDefault();
    links[0].focus();
    return true;
  };

  window.ChangesetViewCursor = true;
}
