/*
 * changeset-view-paar.js — Satzgenaue Gegenstücke in der Änderungsansicht (K-ABLG-17).
 *
 * Erweitert window.ChangesetViewParts.PairView (static/changeset-view.js) um die Satzpaare aus den Aussagenreihen der
 * Kette (Kern: static/changeset-view-saetze.js, window.ChangesetSaetze): Satzgrenzen der Anzeige wie die Aussagen der
 * Pipeline, Gegenstück-Satz für Cursor, »Zum Gegenstück«, Zeiger und Fokus, Stelle eines eingefügten oder entfernten
 * Satzes im Gegenüber und die Zeilen der Kontextkarte. Cursor und Gegenstück tragen dieselbe Markierung (cv-pair) in
 * derselben Einheit der Zuordnung (Satz ↔ Satz, Tabellenzeile ↔ Tabellenzeile, Einheit ↔ Einheit); ohne Angabe in den
 * Daten fällt sie auf die Einheit zurück und nennt die Lücke. Tabellenzeilen paart die Ansicht über die Zeilenpaare zp
 * aus den Aussagenreihen der Tabellenzeilen (Trägerlage und Zeile im Träger, Kopfzeilen eingeschlossen); eine
 * eingefügte oder entfernte Zeile zeigt ihre Stelle als Zeilenmarke in der Gegentabelle.
 */
if (typeof window !== "undefined" && typeof document !== "undefined" && window.ChangesetViewParts) {
  const P = window.ChangesetViewParts;
  const PairView = P.PairView;
  const S = function () { return window.ChangesetSaetze; };
  const D = function () { return window.ChangesetDom; };

  const svRuleRanges = function (text) {
    const K = window.LesesichtKern;
    return K && typeof K.sentenceRanges === "function" ? K.sentenceRanges(text) : [];
  };

  // Zerlegung der Lesesicht auf dem Wortlaut mit den Zeilenwechseln der Tabellenzeilen (gleiche Länge, gleiche Stellen).
  const svShownRanges = function (text, entry) {
    const K = window.LesesichtKern;
    if (!K || typeof K.displayRanges !== "function") return null;
    return K.displayRanges(K.withRowBreaks(text, K.rowBreaksFor(entry, text)));
  };

  const svGaps = function (list, map) {
    const gaps = (Array.isArray(list) ? list : []).map(function (g) { return "changeset:" + g; });
    if (map.gap) gaps.push("changeset:" + map.gap);
    return gaps;
  };

  // Satz- und Zeilenpaare des Paars (vor dem Einhängen der Fassungen); ihre Lücken als benannte Lücken.
  PairView.prototype.loadSentences = function (entry, versions) {
    this.sentences = S().build(entry.sp, this.pair, versions[0].ids, versions[1].ids);
    this.rows = S().buildRows(entry.zp, versions[0].ids.length, versions[1].ids.length);
    // Seite ohne Reihenzeilen (zpg »Daten fehlen: statement_series_rows <doc> <release>«): diese Lücke nennt jede Zeile.
    this.rowsMissing = (Array.isArray(entry.zpg) ? entry.zpg : []).filter(function (g) { return /^Daten fehlen: /.test(g); })[0] || "";
    this.positions = { from: S().positions(versions[0].ids), to: S().positions(versions[1].ids) };
    return svGaps(entry.spg, this.sentences).concat(svGaps(entry.zpg, this.rows));
  };

  PairView.prototype.homeSide = function (version) {
    if (this.cols.from.home === version) return "from";
    return this.cols.to.home === version ? "to" : "";
  };

  const svUsable = function (map) { return !!map && map.ok; };

  const svPlanFor = function (map, side, pos) {
    const ends = S().ends(map, side, pos);
    if (ends === null) return { side: side, pos: pos, gap: "changeset:sp_span_unresolved" };
    if (ends) return { side: side, pos: pos, ends: ends };
    return { side: side, pos: pos, shown: S().covers(map, side, pos) };
  };

  // Herkunft der Satzgrenzen einer Einheit: Enden der Pipeline (sp.f/t), Lesesicht (Träger mit Satzpaaren) oder Regel.
  // Stücke zerlegter Einheiten (<id>#s<a>-<b>, Ausschnitt aus dem Wortlaut der Einheit) wie ganze Einheiten: wo die
  // Lesesicht des Ausschnitts nicht sicher gilt (Zeilenwechsel), schreibt die Kette ihre Enden in sp.
  PairView.prototype.sentencePlan = function (dom, uid) {
    const side = this.homeSide(dom.version);
    if (!side || !svUsable(this.sentences)) return { side: "" };
    return svPlanFor(this.sentences, side, this.positions[side][uid]);
  };

  const svPlannedRanges = function (plan, text, got) {
    if (plan.shown) return svShownRanges(text, (got || {}).entry);
    if (!plan.ends) return null;
    const ranges = S().rangesFromEnds(text, plan.ends);
    if (!ranges) plan.gap = "changeset:sp_span_text";
    return ranges;
  };

  /** Satzspannen einer Texteinheit für VersionDom.fillText; die Herkunft steht in dom.segs[uid]. */
  PairView.prototype.sentenceRanges = function (dom, uid, text) {
    const plan = dom.segs[uid] = this.sentencePlan(dom, uid);
    return svPlannedRanges(plan, text, dom.got[uid]) || svRuleRanges(text);
  };

  // Ordinal eines Ziels: Satz <Einheit>~n, Einheit aus einem Satz; -1 für Tabellenzeilen, Schaubilder, Tabellen.
  const svOrdinal = function (target, unit) {
    const ref = target.getAttribute("data-c");
    if (ref) {
      const m = /~(\d+)$/.exec(ref);
      return m ? Number(m[1]) - 1 : -1;
    }
    return target === unit && unit.classList.contains("cv-p") ? 0 : -1;
  };

  // Fassung einer Spalte, wenn sie die Heimatfassung des Paars zeigt (nur dort gelten die Satzpaare).
  PairView.prototype.homeDom = function (side) {
    const col = this.cols[side];
    return col.isHome() ? col.dom : null;
  };

  PairView.prototype.missingGap = function () {
    return this.sentences && this.sentences.gap ? "changeset:sp" : "changeset:sp_sentence";
  };

  PairView.prototype.sentenceAt = function (side, plan, ordinal) {
    if (!plan.side) return { pos: -1, ordinal: ordinal, q: null, gap: this.missingGap() };
    const q = plan.gap ? null : S().peers(this.sentences, side, plan.pos, ordinal);
    return { pos: plan.pos, ordinal: ordinal, q: q, gap: plan.gap || (q ? "" : "changeset:sp_sentence") };
  };

  /** Satz unter dem Ziel: {pos, ordinal, q (Gegenstücke aus sp oder null), gap}; null, wenn das Ziel kein Satz ist. */
  PairView.prototype.sentenceOf = function (side, target, res) {
    const dom = this.homeDom(side);
    if (!dom || !res.unit) return null;
    const ordinal = svOrdinal(target, res.unit);
    return ordinal < 0 ? null : this.sentenceAt(side, dom.segs[res.uid] || {}, ordinal);
  };

  const svSingle = function (unit) { return unit.classList.contains("cv-p") && unit.classList.contains("cv-t"); };

  const svSentenceIn = function (unit, uid, ordinal) {
    if (!unit) return null;
    const span = unit.querySelector('[data-c="' + CSS.escape(uid + "~" + (ordinal + 1)) + '"]');
    if (span) return span;
    return ordinal === 0 && svSingle(unit) ? unit : null;
  };

  /** Element des Satzes (Lage, Ordinal) einer Heimatspalte, sobald sein Fenster gefüllt ist; sonst null. */
  PairView.prototype.sentenceEl = function (side, pos, ordinal) {
    const dom = this.homeDom(side);
    const uid = dom ? dom.version.ids[pos] : "";
    const plan = uid ? dom.segs[uid] : null;
    if (!plan || plan.gap) return null;
    return svSentenceIn(this.cols[side].unit(uid), uid, ordinal);
  };

  // Einheiten der Gegenseite, deren Sätze oder Zeilen das Gegenstück bilden (ihre Fenster lädt ready()).
  PairView.prototype.sentenceUnits = function (side, res) {
    const q = (res.sent && res.sent.q) || (res.row && res.row.q);
    const oc = this.cols[P.other(side)];
    if (!q || !oc.isHome()) return [];
    return q.peers.map(function (p) { return oc.home.ids[p[0]]; }).filter(Boolean);
  };

  PairView.prototype.unitPair = function (side, res, gap) {
    const peer = res.peerUid ? this.cols[P.other(side)].unit(res.peerUid) : null;
    if (!peer) return { level: "none", own: null, els: [], q: null, gap: gap };
    return { level: "unit", own: res.unit, els: [peer], q: null, gap: gap };
  };

  /**
   * Gegenstück eines Ziels: {level: "sentence"|"unit"|"none", own, els, q, gap, spot}. Satzgenau nur mit Angabe in sp;
   * fehlt sie oder passt die Zerlegung nicht, die Einheit mit benannter Lücke.
   */
  PairView.prototype.counterpart = function (side, target, res) {
    if (res.row) return this.rowCounterpart(side, target, res);
    const sent = res.sent;
    if (!sent || !sent.q) return this.unitPair(side, res, sent ? sent.gap : "");
    const self = this, o = P.other(side);
    const els = sent.q.peers.map(function (p) { return self.sentenceEl(o, p[0], p[1]); });
    if (els.some(function (el) { return !el; })) return this.unitPair(side, res, "changeset:sp_target");
    const out = { level: "sentence", own: target, els: els, q: sent.q, gap: "" };
    if (!els.length) out.spot = this.spotFor(side, sent, res);
    return out;
  };

  PairView.prototype.peerEdge = function (side, pos, ordinal, last) {
    const q = S().peers(this.sentences, side, pos, ordinal);
    if (!q || !q.peers.length) return null;
    const p = q.peers[last ? q.peers.length - 1 : 0];
    return this.sentenceEl(P.other(side), p[0], p[1]);
  };

  // Stelle eines eingefügten oder entfernten Satzes im Gegenüber: hinter dem Gegenstück des vorigen Satzes, sonst vor dem
  // des nächsten, sonst am Anfang der Gegeneinheit.
  PairView.prototype.spotFor = function (side, sent, res) {
    return this.spotAfterPrevious(side, sent) || this.spotBeforeNext(side, sent, res.unit) || this.spotAtUnit(side, res);
  };

  // Erstes Gegenstück-Element von at in Schrittweite step bis vor stop (edge: Lage, Nummer, letztes Gegenstück?).
  const svScan = function (edge, at, step, stop) {
    for (let k = at + step; k !== stop; k += step) {
      const el = edge(k, step < 0);
      if (el) return el;
    }
    return null;
  };

  const svSpot = function (key, el) {
    if (!el) return null;
    const out = {};
    out[key] = el;
    return out;
  };

  PairView.prototype.spotAfterPrevious = function (side, sent) {
    const edge = this.peerEdge.bind(this, side, sent.pos);
    return svSpot("after", svScan(edge, sent.ordinal, -1, -1));
  };

  PairView.prototype.spotBeforeNext = function (side, sent, unit) {
    const count = unit.querySelectorAll(".cv-c").length || 1;
    const edge = this.peerEdge.bind(this, side, sent.pos);
    return svSpot("before", svScan(edge, sent.ordinal, 1, Math.max(count, sent.ordinal + 1)));
  };

  PairView.prototype.spotAtUnit = function (side, res) {
    const peer = res.peerUid ? this.cols[P.other(side)].unit(res.peerUid) : null;
    return peer ? { before: P.targetIn(peer), unit: true } : null;
  };

  const svInline = { SPAN: 1, P: 1, DIV: 1 };

  // Satzspanne: Marke daneben; Absatz: Marke darin; Tabelle, Zeile oder Schaubild: Marke als Block daneben.
  const svPlaceMark = function (mark, ref, after) {
    if (ref.tagName === "SPAN") { ref.parentNode.insertBefore(mark, after ? ref.nextSibling : ref); return; }
    if (svInline[ref.tagName]) { ref.insertBefore(mark, after ? null : ref.firstChild); return; }
    const host = ref.closest("table, figure") || ref;
    host.parentNode.insertBefore(mark, after ? host.nextSibling : host);
  };

  // Zeile: Marke als eigene Tabellenzeile über alle Spalten vor oder hinter der Gegenstück-Zeile.
  const svRowMark = function (ref, after, ins) {
    const mark = D().node("tr", "cv-zbar" + (ins ? " cv-bar-ins" : ""));
    const widths = Array.prototype.map.call(ref.parentNode.children, function (tr) { return tr.cells ? tr.cells.length : 0; });
    D().add(mark, "td").colSpan = Math.max.apply(null, widths.concat([1]));
    ref.parentNode.insertBefore(mark, after ? ref.nextSibling : ref);
    return mark;
  };

  PairView.prototype.spotMark = function (info) {
    const ins = info.q.kind !== "geloescht";
    const ref = info.spot.after || info.spot.before;
    let mark;
    if (ref.tagName === "TR" && !info.spot.unit) mark = svRowMark(ref, !!info.spot.after, ins);
    else {
      mark = D().node(svInline[ref.tagName] ? "span" : "div", "cv-sbar cv-pair" + (ins ? " cv-bar-ins" : ""));
      svPlaceMark(mark, ref, !!info.spot.after);
    }
    mark.setAttribute("data-cv-mark", "1");
    mark.setAttribute("role", "img");
    mark.setAttribute("aria-label", this.t(ins ? "cv_bar_ins" : "cv_bar_del"));
    return mark;
  };

  /** Cursor und Gegenstück in derselben Form markieren (cv-pair); liefert das Element zum Ausrichten. */
  PairView.prototype.markPair = function (cur, info) {
    cur.pair = info;
    if (info.level === "none") return null;
    const ownEl = info.level === "unit" ? info.own : cur.el;
    [ownEl].concat(info.els).forEach(function (el) { if (el) el.classList.add("cv-pair"); });
    // Fokusseite (Cursor) und Gegenstückseite bekommen verschiedene Klassen und damit verschiedene Darstellung.
    if (ownEl) ownEl.classList.add("cv-pair-cursor");
    info.els.forEach(function (el) { if (el && el !== ownEl) el.classList.add("cv-pair-peer"); });
    if (info.spot) info.marker = this.spotMark(info);
    if (info.marker) info.marker.classList.add("cv-pair-peer");
    return info.els[0] || info.marker || null;
  };

  // Ziel von »Zum Gegenstück«: der Gegenstück-Satz, bei eingefügten/entfernten Sätzen der Satz an der Stelle.
  PairView.prototype.pairDest = function () {
    const info = this.cur && this.cur.pair;
    if (!info || info.level === "none") return null;
    if (info.els.length) return info.level === "unit" ? P.targetIn(info.els[0]) : info.els[0];
    return info.spot ? (info.spot.after || info.spot.before) : null;
  };

  // ------------------------------------------------------------------ Zeiger und Fokus
  const svHoverTarget = function (el) {
    const target = el && el.closest ? el.closest(".cv-t") : null;
    if (!target || target.closest(".cv-back")) return null;
    return target.closest(".cv-host") ? target : null;
  };

  PairView.prototype.listenHover = function () {
    const self = this;
    this.viewer.addEventListener("pointerover", function (e) { if (!self.scrollHoverLock) self.hover(svHoverTarget(e.target)); });
    // Beim Rollen wandert Inhalt unter dem ruhenden Zeiger und löst pointerover aus: Hover dann nicht zeigen, bis der
    // Zeiger sich wirklich bewegt, sonst steht neben dem Cursor ein zweiter markierter Kasten je Seite.
    this.viewer.addEventListener("pointermove", function (e) {
      if (!self.scrollHoverLock) return;
      self.scrollHoverLock = false;
      self.hover(svHoverTarget(e.target));
    });
    P.sides.forEach(function (side) {
      self.cols[side].scroll.addEventListener("scroll", function () {
        self.scrollHoverLock = true;
        if (self.hovered) self.hover(null);
      }, { passive: true });
    });
    this.viewer.addEventListener("pointerleave", function () { self.hover(null); });
    this.viewer.addEventListener("focusin", function (e) { self.hover(svHoverTarget(e.target)); });
  };

  // Zeiger oder Fokus auf einem Satz hebt ihn und sein Gegenstück hervor (nur Geladenes, kein Nachladen).
  PairView.prototype.hover = function (target) {
    if (target === this.hovered) return;
    (this.hoverEls || []).forEach(function (el) { el.classList.remove("cv-hover"); });
    this.hovered = target;
    this.hoverEls = [];
    if (!target || !this.pair) return;
    const side = P.sideOf(target);
    const info = this.counterpart(side, target, this.resolve(side, target));
    if (info.level === "none") return;
    this.hoverEls = [info.level === "unit" ? info.own : target].concat(info.els).filter(Boolean);
    this.hoverEls.forEach(function (el) { el.classList.add("cv-hover"); });
  };

  // ------------------------------------------------------------------ Kontextkarte
  /** Stelle eines Ziels für die Karte: Satz n oder Zeile n (Zeilen im Träger gezählt, Kopfzeilen eingeschlossen). */
  PairView.prototype.spotOf = function (el) {
    if (el.tagName === "TR") {
      const carrier = svCarrier(el, P.unitOf(el));
      const n = carrier ? svRows(carrier).indexOf(el) : -1;
      if (n >= 0) return this.t("cv_spot_row", { n: n + 1 });
    }
    return this.spotLabel(el.getAttribute("data-c") || "~1");
  };

  // Beschriftungen der Karte je Form der Zuordnung (Satz oder Tabellenzeile); die Arten und »keiner/keine« je Form, weil
  // sie im Genus auf Satz bzw. Zeile passen (ar صف, he שורה, ru строка, de Zeile).
  const svTipKeys = {
    sentence: { kind: "cv_tip_sentence_kind", peer: "cv_tip_peer_spot", only: "cv_peer_unit_only", art: "cv_sk_",
      none: "cv_peer_none", after: "cv_peer_after", before: "cv_peer_before" },
    row: { kind: "cv_tip_row_kind", peer: "cv_tip_peer_row", only: "cv_peer_row_unit_only", art: "cv_rk_",
      none: "cv_peer_row_none", after: "cv_peer_row_after", before: "cv_peer_row_before" }
  };

  PairView.prototype.peerSpotText = function (info, keys) {
    const self = this;
    if (info.els.length) return info.els.map(function (el) { return self.spotOf(el); }).join(", ");
    const ref = info.spot && !info.spot.unit ? (info.spot.after || info.spot.before) : null;
    if (!ref) return this.t(keys.none);
    return this.t(info.spot.after ? keys.after : keys.before, { spot: this.spotOf(ref) });
  };

  /** Zeilen der Karte zu Satz oder Tabellenzeile: Art aus den Aussagenreihen und Gegenstück, sonst der Rückfall auf die Einheit. */
  PairView.prototype.tipSentence = function (dl, info) {
    const res = this.cur.res;
    const keys = svTipKeys[res.row ? "row" : "sentence"];
    if (!res.sent && !res.row) return;
    if (info.q) {
      this.addRow(dl, this.t(keys.kind), this.t(keys.art + info.q.kind));
      this.addRow(dl, this.t(keys.peer), this.peerSpotText(info, keys));
      return;
    }
    if (info.level === "none") return;
    const dd = this.addRow(dl, this.t(keys.peer), this.t(keys.only));
    if (dd && info.gap) dd.appendChild(D().gapMarker(info.gap));
  };

  // ------------------------------------------------------------------ Tabellenzeilen (zp)
  // Zeilen eines Trägers in Lesereihenfolge (alle Tabellen der Einheit, Kopfzeilen eingeschlossen), ohne Marken.
  const svRows = function (carrier) {
    return Array.prototype.filter.call(carrier.querySelectorAll("tr"), function (tr) { return !tr.hasAttribute("data-cv-mark"); });
  };

  // Träger einer Tabellenzeile: die Einheit der Tabelle; eine Rückverfolgungszeile ist selbst Einheit in ihrer Tabelle.
  const svCarrier = function (tr, unit) {
    if (unit !== tr) return unit;
    return tr.parentElement ? tr.parentElement.closest("[data-u]") : null;
  };

  // Zeilenzahl, die die Fassung dem Träger gibt: je Tabellenblock die Zeilenlängen (ts), ohne sie eine Zeile.
  const svTableBlocks = function (version, uid) {
    const parts = version.parts[uid];
    if (!parts) return [-1];
    return parts.map(function (b, n) { return b[0] === 1 ? n : -2; }).filter(function (n) { return n !== -2; });
  };

  const svExpected = function (version, uid) {
    return svTableBlocks(version, uid).reduce(function (sum, n) {
      const shape = version.shapes[uid + "\u0000" + n];
      return sum + (shape ? shape.length : 1);
    }, 0);
  };

  // Zeilen eines gefüllten Trägers, wenn ihre Zahl zur Fassung passt (sonst gilt keine Zeilennummer der Kette).
  const svFitRows = function (version, uid, carrier) {
    if (!carrier || carrier.classList.contains("cv-k-wait")) return null;
    const rows = svRows(carrier);
    return rows.length === svExpected(version, uid) ? rows : null;
  };

  PairView.prototype.rowGap = function () {
    if (this.rows && this.rows.gap) return "changeset:zp";
    return this.rowsMissing ? "changeset:" + this.rowsMissing : "changeset:zp_row";
  };

  // Träger einer Zeile in einer Heimatspalte: {carrier, uid, pos}; null außerhalb einer Tabellenzeile.
  PairView.prototype.rowHost = function (side, target, res) {
    if (target.tagName !== "TR" || !res.unit) return null;
    if (!this.homeDom(side)) return null;
    const carrier = svCarrier(target, res.unit);
    const uid = carrier ? carrier.getAttribute("data-u") : "";
    const pos = uid ? this.positions[side][uid] : undefined;
    return pos === undefined ? null : { carrier: carrier, uid: uid, pos: pos };
  };

  // Gegenstücke aus zp, sofern die Zeilen des Trägers zur Fassung passen; sonst die benannte Lücke.
  PairView.prototype.rowPeers = function (side, host, out) {
    if (!svFitRows(this.homeDom(side).version, host.uid, host.carrier)) out.gap = "changeset:zp_rows_shape";
    else if (svUsable(this.rows)) out.q = S().rowPeers(this.rows, side, host.pos, out.row);
    if (!out.q && !out.gap) out.gap = this.rowGap();
    return out;
  };

  /** Tabellenzeile unter dem Ziel: {pos, row, count, q (Gegenstücke aus zp oder null), gap}; null ohne Tabellenzeile. */
  PairView.prototype.rowOf = function (side, target, res) {
    const host = this.rowHost(side, target, res);
    if (!host) return null;
    const rows = svRows(host.carrier);
    return this.rowPeers(side, host, { pos: host.pos, row: rows.indexOf(target), count: rows.length, q: null, gap: "" });
  };

  /** Zeile (Trägerlage, Nummer) einer Heimatspalte, sobald ihr Träger gefüllt ist und zur Fassung passt; sonst null. */
  PairView.prototype.rowEl = function (side, pos, row) {
    const dom = this.homeDom(side);
    const uid = dom ? dom.version.ids[pos] : "";
    const rows = uid ? svFitRows(dom.version, uid, this.cols[side].unit(uid)) : null;
    return rows ? rows[row] || null : null;
  };

  PairView.prototype.rowEdge = function (side, pos, row, last) {
    const q = S().rowPeers(this.rows, side, pos, row);
    if (!q || !q.peers.length) return null;
    const p = q.peers[last ? q.peers.length - 1 : 0];
    return this.rowEl(P.other(side), p[0], p[1]);
  };

  // Stelle einer eingefügten oder entfernten Zeile im Gegenüber: hinter dem Gegenstück der vorigen Zeile des Trägers,
  // sonst vor dem der nächsten, sonst am Anfang der Gegeneinheit.
  PairView.prototype.rowSpot = function (side, row, res) {
    const edge = this.rowEdge.bind(this, side, row.pos);
    return svSpot("after", svScan(edge, row.row, -1, -1)) ||
      svSpot("before", svScan(edge, row.row, 1, Math.max(row.count, row.row + 1))) || this.spotAtUnit(side, res);
  };

  /** Gegenstück einer Tabellenzeile in derselben Form (Zeile ↔ Zeile); ohne Angabe in zp die Einheit mit Lücke. */
  PairView.prototype.rowCounterpart = function (side, target, res) {
    const row = res.row;
    if (!row.q) return this.unitPair(side, res, row.gap);
    const self = this, o = P.other(side);
    const els = row.q.peers.map(function (p) { return self.rowEl(o, p[0], p[1]); });
    if (els.some(function (el) { return !el; })) return this.unitPair(side, res, "changeset:zp_target");
    const out = { level: "row", own: target, els: els, q: row.q, gap: "" };
    if (!els.length) out.spot = this.rowSpot(side, row, res);
    return out;
  };

  window.ChangesetViewPaar = true;
}
