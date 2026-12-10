/*
 * lesesicht-fenster.js — Aussagenfenster der Dokument-Lesesicht als Fenster im Fenster (Wunsch des Eigentümers vom
 * 05.12.): Titelleiste zum Ziehen, Knöpfe Abdocken/Andocken und Schließen, Griff für die Größe; Tastatur im Fenster:
 * Alt+Pfeile verschieben, Alt+Umschalt+Pfeile ändern die Größe, Esc schließt (löst den Fokus wie bisher ×).
 *
 * Angedockt geht das Fenster der Markierung aus dem Weg: bei jedem Fokuswechsel, beim Rollen und bei geänderter
 * Fenstergröße sucht placeWindow eine Lage, die kein Rechteck der Aussage im Fokus schneidet — möglichst auf Höhe der
 * Aussage (wie der gereviewte Prototyp), sonst so wenig wie nötig darunter oder darüber, notfalls niedriger oder an der
 * anderen Seite; passt nichts, wird es zur kleinen Lasche am Rand (zuletzt ein schmaler Griff), nie liegt es über der
 * Markierung. Breit (Platz neben der Lesespalte) steht es neben dem Text, mittel am Rand über dem Text (zuerst hinter
 * dem Text, in RTL links), schmal (Lesesicht.SHEET) als Blatt am unteren, sonst oberen Rand. Abgedockt bleibt es, wo
 * der Leser es hinzieht (es darf die Markierung überdecken); »Andocken« holt es mit einem Klick zurück. Abdocken, Lage
 * und Größe merkt sich der Browser des Lesers (localStorage; ohne Speicher bleibt es beim Angedockten). Dauerhaft
 * abgedockt wird es nur über den Knopf, durch Ziehen oder mit Alt+Pfeilen; die Lasche zeigt das Fenster nur für die
 * Aussage im Fokus (Prüfung 05.12.). Inhalt des Fensters: static/lesesicht-kontext.js.
 */
if (typeof window !== "undefined" && window.Lesesicht) {
  const LsView = window.Lesesicht.View;
  const SHEET = window.Lesesicht.SHEET;
  const STORE = "autodocs.lesesicht.fenster";
  const EDGE = 12;
  const GAP = 10;
  const SIDE_GAP = 16;
  const MIN_SIDE = 200;
  const MIN_H = 150;
  const MIN_W = 200;
  const MIN_FLOAT_H = 140;
  const MAX_SHARE = 0.7;
  const SHEET_SHARE = 0.45;
  const TOP_COST = 250;
  const NEED_COST = 8;
  const OTHER_SIDE_COST = 60;
  const STEP = 16;
  const DRAG_START = 4;
  const FLOAT_TOP = 96;
  const SLIM = 12;
  const SVG = "http://www.w3.org/2000/svg";
  const ICONS = {
    undock: "M9.5 2.5h4v4M13.5 2.5 8 8M7 3.5H2.5v10h10V9",
    dock: "M2.5 2.5h11v11h-11zM10 2.5v11",
    close: "M4 4l8 8M12 4l-8 8"
  };
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  // ------------------------------------------------------------------ Gedächtnis (je Leser, Fehler werden geschluckt)
  const lwNum = function (value) {
    return typeof value === "number" && isFinite(value) ? value : null;
  };

  const lwLoad = function () {
    let raw = null;
    try { raw = JSON.parse(window.localStorage.getItem(STORE) || "null"); } catch (e) { raw = null; }
    const st = raw && typeof raw === "object" ? raw : {};
    return { mode: st.mode === "float" ? "float" : "dock", x: lwNum(st.x), y: lwNum(st.y), w: lwNum(st.w), h: lwNum(st.h) };
  };

  const lwSave = function (state) {
    try { window.localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* privates Fenster: ohne Gedächtnis */ }
  };

  // ------------------------------------------------------------------ Geometrie
  const lwClamp = function (value, lo, hi) {
    return Math.max(lo, Math.min(hi, value));
  };

  const lwRtl = function () {
    return document.documentElement.getAttribute("dir") === "rtl";
  };

  const lwViewport = function () {
    return { w: document.documentElement.clientWidth || window.innerWidth, h: window.innerHeight };
  };

  const lwGrow = function (r, dx, dy) {
    return { left: r.left - dx, right: r.right + dx, top: r.top - dy, bottom: r.bottom + dy };
  };

  // Freie Höhenbereiche [a, b] zwischen lo und hi in der Spalte x … x+w, an den Hindernissen vorbei.
  const lwFree = function (blocks, x, w, lim) {
    const cuts = blocks.filter(function (r) { return r.left < x + w && r.right > x; })
      .map(function (r) { return [r.top, r.bottom]; }).sort(function (a, b) { return a[0] - b[0]; });
    const out = [];
    let at = lim[0];
    cuts.forEach(function (cut) {
      if (cut[0] > at) out.push([at, Math.min(cut[0], lim[1])]);
      at = Math.max(at, cut[1]);
    });
    if (at < lim[1]) out.push([at, lim[1]]);
    return out.filter(function (s) { return s[1] > s[0]; });
  };

  // Je freiem Bereich die Lage nächst want; kürzer als gewünscht kostet doppelt, kürzer als der Kern (size.need: Wortlaut,
  // Abschnittspfad und Links ohne Rollen) noch einmal NEED_COST je Pixel. So rückt das Fenster lieber ein Stück von der
  // Aussage weg (neben der Lesespalte auch über sie), als den Kern abzuschneiden.
  const lwSlots = function (free, want, size) {
    const min = Math.min(MIN_H, size.h);
    return free.filter(function (s) { return s[1] - s[0] >= min; }).map(function (s) {
      const hh = Math.min(size.h, s[1] - s[0]);
      const y = lwClamp(want, s[0], s[1] - hh);
      return { y: y, h: hh, cost: Math.abs(y - want) + 2 * (size.h - hh) + NEED_COST * Math.max(0, size.need - hh) };
    });
  };

  const lwBest = function (list) {
    return list.reduce(function (best, c) { return !best || c.cost < best.cost ? c : best; }, null);
  };

  // Lagen an den Rändern: zuerst hinter dem Text (rechts, in RTL links), dann die andere Seite.
  const lwEdges = function (vp, w, inset) {
    const right = { x: vp.w - inset - w, w: w };
    const left = { x: inset, w: w };
    const sides = lwRtl() ? [left, right] : [right, left];
    sides[1].cost = OTHER_SIDE_COST;
    sides[0].cost = 0;
    return sides;
  };

  const lwSpots = function (sides, heightOf, want, blocks, lim) {
    const all = [];
    sides.forEach(function (side) {
      lwSlots(lwFree(blocks, side.x, side.w, lim), want, heightOf(side.w)).forEach(function (c) {
        all.push({ x: side.x, y: c.y, w: side.w, h: c.h, cost: c.cost + side.cost });
      });
    });
    return lwBest(all);
  };

  const lwIcon = function (d) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const path = svg.appendChild(document.createElementNS(SVG, "path"));
    path.setAttribute("d", d);
    return svg;
  };

  // Nur Alt (mit oder ohne Umschalt): Strg und Befehl bleiben dem Browser.
  const lwAltOnly = function (ev) {
    if (ev.ctrlKey || ev.metaKey) return false;
    return ev.altKey;
  };

  const lwPointer = function (el, view, names) {
    el.addEventListener("pointerdown", function (ev) { view[names[0]](ev); });
    el.addEventListener("pointermove", function (ev) { view[names[1]](ev); });
    el.addEventListener("pointerup", function (ev) { view[names[2]](ev); });
    el.addEventListener("pointercancel", function (ev) { view[names[2]](ev); });
  };

  // ------------------------------------------------------------------ Aufbau
  LsView.prototype.buildWindow = function () {
    const win = this.aside;
    const layout = win.parentNode;
    win.classList.add("ve-rd-win");
    win.setAttribute("aria-label", this.t("rd_box_label"));
    win.setAttribute("role", "dialog");
    win.setAttribute("aria-modal", "false");
    win.setAttribute("aria-describedby", "ve-rd-win-keys");
    win.hidden = true;
    this.winState = lwLoad();
    this.buildWinBar(win);
    this.winBody = this.add(win, "div", "ve-rd-win-body");
    this.winSize = this.add(win, "span", "ve-rd-win-size");
    this.winSize.setAttribute("aria-hidden", "true");
    this.winSize.title = this.t("rd_win_resize");
    this.add(win, "span", "ve-rd-sr", this.t("rd_win_keys")).id = "ve-rd-win-keys";
    // Die Lasche steht vor dem Text: Tab führt von ihr in den Text, nicht aus der Seite (Prüfung 05.12.).
    this.winTab = layout.insertBefore(document.createElement("button"), this.doc);
    this.winTab.className = "ve-rd-wintab";
    this.winTab.type = "button";
    this.winTab.setAttribute("aria-haspopup", "dialog");
    this.winTab.hidden = true;
    this.help = this.add(layout, "p", "ve-rd-help", this.t("rd_help"));
    this.bindWindow();
  };

  LsView.prototype.buildWinBar = function (win) {
    this.winBar = this.add(win, "div", "ve-rd-win-bar");
    this.winBar.title = this.t("rd_win_drag");
    this.winTitle = this.add(this.winBar, "h3", "ve-rd-win-title");
    this.winTitle.setAttribute("tabindex", "-1");
    this.winDock = this.winButton("ve-rd-win-dock");
    this.winClose = this.winButton("ve-rd-close");
    this.winClose.appendChild(lwIcon(ICONS.close));
    this.winClose.setAttribute("aria-label", this.t("rd_close"));
    this.winClose.title = this.t("rd_close");
  };

  LsView.prototype.winButton = function (cls) {
    const btn = this.add(this.winBar, "button", "ve-rd-win-btn " + cls);
    btn.type = "button";
    return btn;
  };

  LsView.prototype.bindWindow = function () {
    const self = this;
    lwPointer(this.winBar, this, ["dragStart", "dragMove", "dragEnd"]);
    lwPointer(this.winSize, this, ["sizeStart", "sizeMove", "sizeEnd"]);
    this.winDock.addEventListener("click", function () { self.toggleDock(); });
    this.winClose.addEventListener("click", function () { self.closeWindow(); });
    this.winTab.addEventListener("click", function () { self.openFromTab(); });
    this.aside.addEventListener("keydown", function (ev) { self.onWinKey(ev); });
  };

  // Knopf Abdocken/Andocken: Bild und Beschriftung nach dem Zustand; schmal gibt es nur das Blatt.
  LsView.prototype.paintDock = function (kind) {
    const float = kind === "float";
    const label = this.t(float ? "rd_win_dock" : "rd_win_undock");
    this.winDock.textContent = "";
    this.winDock.appendChild(lwIcon(float ? ICONS.dock : ICONS.undock));
    this.winDock.setAttribute("aria-label", label);
    this.winDock.title = label;
    this.winDock.hidden = kind === "sheet";
  };

  LsView.prototype.isSheet = function () {
    return this.aside.classList.contains("is-sheet");
  };

  LsView.prototype.floatShown = function () {
    return !this.aside.hidden && !this.isSheet();
  };

  LsView.prototype.setKind = function (kind) {
    const win = this.aside;
    ["side", "edge", "float", "sheet"].forEach(function (k) { win.classList.toggle("is-" + k, k === kind); });
    win.classList.toggle("is-docked", kind === "side" || kind === "edge");
    win.setAttribute("data-place", kind);
    if (this.winKindNow !== kind) this.paintDock(kind);
    this.winKindNow = kind;
  };

  // ------------------------------------------------------------------ Lage
  // Erst die Pfeile (Hindernisse neben dem Text), dann das Fenster, dann die Pfeile am Blatt.
  LsView.prototype.placeBox = function () {
    if (this.placeNeighbours) this.placeNeighbours();
    this.placeWindow();
    if (this.placeNeighbours) this.placeNeighbours();
  };

  // winPeek: von der Lasche geöffnet, abgedockt nur für die Aussage im Fokus (renderBox setzt es zurück).
  LsView.prototype.winKind = function (vp) {
    if (window.matchMedia && window.matchMedia(SHEET).matches) return "sheet";
    if (this.winState.mode === "float" || this.winPeek) return "float";
    return this.sideRoom(vp) >= MIN_SIDE ? "side" : "edge";
  };

  LsView.prototype.sideRoom = function (vp) {
    const doc = this.doc.getBoundingClientRect();
    return (lwRtl() ? doc.left : vp.w - doc.right) - SIDE_GAP - EDGE;
  };

  LsView.prototype.placeWindow = function () {
    if (!this.winBody) return;
    if (!this.aside.classList.contains("is-open")) return this.hideWindow();
    const vp = lwViewport();
    const kind = this.winKind(vp);
    this.setKind(kind);
    const spot = this.spotFor(kind, vp);
    if (spot) return this.showAt(spot);
    this.showTab(vp);
  };

  LsView.prototype.spotFor = function (kind, vp) {
    if (kind === "float") return this.floatSpot(vp);
    if (kind === "sheet") return this.sheetSpot(vp);
    return this.dockSpot(kind, vp);
  };

  LsView.prototype.hideWindow = function () {
    this.aside.hidden = true;
    this.winTab.hidden = true;
  };

  // Kanten einzeln gerundet: das Fenster ragt nie um ein Pixel über den Rand (Blatt unten).
  LsView.prototype.showAt = function (spot) {
    const s = this.aside.style;
    const x = Math.round(spot.x);
    const y = Math.round(spot.y);
    this.aside.hidden = false;
    this.winTab.hidden = true;
    this.aside.classList.toggle("is-top", spot.edge === "top");
    s.left = x + "px";
    s.top = y + "px";
    s.width = Math.round(spot.x + spot.w) - x + "px";
    s.height = Math.round(spot.y + spot.h) - y + "px";
    s.maxHeight = "none";
  };

  LsView.prototype.maxWidth = function () {
    return 22 * (parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16);
  };

  // Natürliche Höhe h bei Breite w, höchstens share der Fensterhöhe, und Höhe need bis zum Ende des Kerns
  // (essentialEnd, lesesicht-kontext.js). Gemessen einmal je Inhalt, Art und Breite (forgetSize nach neuem Inhalt),
  // damit Rollen nicht in jedem Bild neu misst; dazu, ob der Wortlaut bei dieser Breite gekürzt ist (fitQuote).
  LsView.prototype.measureAt = function (w, vp, share) {
    const key = this.winKindNow + "/" + Math.round(w);
    const cache = this.measured || (this.measured = {});
    if (!cache[key]) cache[key] = this.measureNow(w);
    else if (this.fitQuote) this.fitQuote(cache[key].cut);
    const h = Math.min(cache[key].h, vp.h * share, vp.h - 2 * EDGE);
    return { h: h, need: Math.min(cache[key].need, h) };
  };

  LsView.prototype.measureNow = function (w) {
    const s = this.aside.style;
    this.aside.hidden = false;
    s.width = Math.round(w) + "px";
    s.height = "";
    s.maxHeight = "none";
    const cut = this.fitQuote ? this.fitQuote() : false;
    const end = this.essentialEnd ? this.essentialEnd() : 0;
    const need = end ? Math.ceil(end - this.aside.getBoundingClientRect().top) + 2 : 0;
    return { h: this.aside.offsetHeight, need: need, cut: cut };
  };

  LsView.prototype.forgetSize = function () {
    this.measured = null;
  };

  LsView.prototype.markRects = function () {
    const out = [];
    if (!this.focusRef) return out;
    this.spansOf(this.focusRef).forEach(function (span) {
      Array.prototype.forEach.call(span.getClientRects(), function (r) { if (r.width && r.height) out.push(r); });
    });
    return out;
  };

  LsView.prototype.pillRects = function () {
    const boxes = this.nbGroups || this.nbEls;
    if (!boxes) return [];
    return [boxes.left, boxes.right].filter(function (el) { return !el.hidden; })
      .map(function (el) { return lwGrow(el.getBoundingClientRect(), GAP / 2, GAP / 2); });
  };

  // Gewünschte Oberkante: auf Höhe der Aussage.
  const lwWant = function (marks, vp) {
    if (!marks.length) return EDGE;
    return lwClamp(Math.min.apply(null, marks.map(function (r) { return r.top; })), EDGE, vp.h - EDGE);
  };

  // Angedockt neben dem Text (side) oder am Rand über dem Text (edge); die Pfeile nur, solange es mit ihnen passt.
  LsView.prototype.dockSpot = function (kind, vp) {
    const self = this;
    const marks = this.markRects().map(function (r) { return lwGrow(r, GAP, GAP); });
    const sides = this.dockSides(kind, vp);
    const heightOf = function (w) { return self.measureAt(w, vp, MAX_SHARE); };
    const want = lwWant(marks, vp);
    const lim = [EDGE, vp.h - EDGE];
    return lwSpots(sides, heightOf, want, marks.concat(this.pillRects()), lim) || lwSpots(sides, heightOf, want, marks, lim);
  };

  LsView.prototype.dockSides = function (kind, vp) {
    if (kind === "edge") return lwEdges(vp, Math.min(this.maxWidth(), vp.w - 2 * EDGE), EDGE);
    const doc = this.doc.getBoundingClientRect();
    const w = Math.min(this.maxWidth(), this.sideRoom(vp));
    return [{ x: lwRtl() ? doc.left - SIDE_GAP - w : doc.right + SIDE_GAP, w: w, cost: 0 }];
  };

  // Schmal: Blatt über die ganze Breite, unten vor oben; Abstand zur Markierung mit Platz für die Pfeile dazwischen.
  LsView.prototype.sheetSpot = function (vp) {
    const band = GAP + this.pillBand();
    const marks = this.winForce ? [] : this.markRects().map(function (r) { return lwGrow(r, 0, band); });
    const size = this.measureAt(vp.w, vp, SHEET_SHARE);
    const free = lwFree(marks, 0, vp.w, [0, vp.h]);
    const ends = [];
    if (free.length && free[free.length - 1][1] >= vp.h) ends.push(lwSheetEnd(free[free.length - 1], size, "bottom"));
    if (free.length && free[0][0] <= 0) ends.push(lwSheetEnd(free[0], size, "top"));
    const best = lwBest(ends.filter(Boolean));
    return best ? Object.assign(best, { x: 0, w: vp.w }) : null;
  };

  const lwSheetEnd = function (slot, size, edge) {
    const hh = Math.min(size.h, slot[1] - slot[0]);
    if (hh < Math.min(MIN_H, size.h)) return null;
    const cost = 2 * (size.h - hh) + NEED_COST * Math.max(0, size.need - hh) + (edge === "top" ? TOP_COST : 0);
    return { y: edge === "top" ? slot[0] : slot[1] - hh, h: hh, cost: cost, edge: edge };
  };

  LsView.prototype.pillBand = function () {
    const boxes = this.nbGroups || this.nbEls;
    if (!boxes || boxes.right.hidden) return 0;
    return Math.max(boxes.left.offsetHeight, boxes.right.offsetHeight) + GAP;
  };

  // Abgedockt: gemerkte Lage und Größe, ganz im Browserfenster.
  LsView.prototype.floatSpot = function (vp) {
    const st = this.winState;
    const room = { w: vp.w - 2 * EDGE, h: vp.h - 2 * EDGE };
    const w = lwClamp(st.w || this.maxWidth(), Math.min(MIN_W, room.w), room.w);
    const h = st.h ? lwClamp(st.h, Math.min(MIN_FLOAT_H, room.h), room.h) : this.measureAt(w, vp, MAX_SHARE).h;
    const x = st.x === null ? (lwRtl() ? EDGE : vp.w - EDGE - w) : st.x;
    const y = st.y === null ? FLOAT_TOP : st.y;
    return { x: lwClamp(x, 0, Math.max(0, vp.w - w)), y: lwClamp(y, 0, Math.max(0, vp.h - h)), w: w, h: h };
  };

  // Kein Platz: Lasche am Rand, zuletzt ein schmaler Griff; liegt auch der über der Markierung, bleibt nichts stehen.
  LsView.prototype.showTab = function (vp) {
    const tab = this.winTab;
    const ref = window.LesesichtKern.parseSentenceRef(this.focusRef);
    const m = ref && this.units[ref.unit] ? this.units[ref.unit].ranges.length : 0;
    this.aside.hidden = true;
    // Zugänglicher Name ist der sichtbare Text (WCAG 2.5.3), die Erklärung steht im Titel.
    tab.textContent = ref ? this.t("rd_win_tab", { n: ref.n, m: m }) : "";
    tab.title = ref ? this.t("rd_win_show", { n: ref.n, m: m }) : "";
    tab.classList.remove("is-slim");
    tab.hidden = false;
    const marks = this.markRects().map(function (r) { return lwGrow(r, GAP / 2, GAP / 2); });
    const spot = this.tabSpot(marks, vp, EDGE) || this.tabSpot(marks, vp, 0);
    tab.hidden = !spot;
    if (!spot) return;
    tab.style.left = Math.round(spot.x) + "px";
    tab.style.top = Math.round(spot.y) + "px";
  };

  LsView.prototype.tabSpot = function (marks, vp, inset) {
    const tab = this.winTab;
    tab.classList.toggle("is-slim", inset === 0);
    const w = inset ? tab.offsetWidth : SLIM;
    const h = tab.offsetHeight;
    const size = { h: h, need: 0 };
    return lwSpots(lwEdges(vp, w, inset), function () { return size; }, lwWant(marks, vp), marks, [inset, vp.h - inset]);
  };

  // Rand, an dem das Blatt liegt (für Pfeile und Hinweis), sonst null.
  LsView.prototype.sheetEdge = function () {
    if (this.aside.hidden || !this.isSheet()) return null;
    const r = this.aside.getBoundingClientRect();
    if (this.aside.classList.contains("is-top")) return { edge: "top", size: r.bottom };
    return { edge: "bottom", size: window.innerHeight - r.top };
  };

  // ------------------------------------------------------------------ Bedienung
  LsView.prototype.saveWindow = function () {
    const st = this.winState;
    if (st.mode === "float" && this.floatShown()) {
      const r = this.aside.getBoundingClientRect();
      st.x = Math.round(r.left);
      st.y = Math.round(r.top);
      st.w = Math.round(r.width);
    }
    lwSave(st);
  };

  // Abdocken an die gemerkte Lage; ohne Gedächtnis (oder beim Ziehen, here) bleibt es, wo und wie groß es stand.
  LsView.prototype.undock = function (here) {
    const st = this.winState;
    const keep = here || st.x === null;
    const r = this.aside.hidden ? null : this.aside.getBoundingClientRect();
    if (r && keep) Object.assign(st, { x: r.left, y: r.top, w: r.width, h: r.height });
    st.mode = "float";
    this.winPeek = false;
  };

  // Von der Lasche geöffnet heißt »Andocken«: zurück an den Rand (wieder die Lasche, wenn kein Platz ist).
  LsView.prototype.toggleDock = function () {
    if (this.winPeek) this.winPeek = false;
    else if (this.winState.mode === "float") this.winState.mode = "dock";
    else this.undock(false);
    this.placeBox();
    this.saveWindow();
    if (this.aside.hidden) this.focusWindow();
  };

  LsView.prototype.closeWindow = function () {
    this.blur(false);
    this.doc.focus({ preventScroll: true });
  };

  // Lasche: das Fenster nur für die Aussage im Fokus zeigen, breit und mittel abgedockt (darf überdecken), schmal als
  // Blatt; renderBox setzt winPeek und winForce zurück, gespeichert wird nichts.
  LsView.prototype.openFromTab = function () {
    if (this.isSheet()) this.winForce = true;
    else this.winPeek = true;
    this.placeBox();
    this.focusWindow();
  };

  // Tastaturfokus ins Fenster (Titel); steht statt des Fensters die Lasche am Rand, auf die Lasche.
  LsView.prototype.focusWindow = function () {
    const target = this.aside.hidden ? this.winTab : this.winTitle;
    if (!target.hidden) target.focus({ preventScroll: true });
  };

  LsView.prototype.dragStart = function (ev) {
    if (ev.button !== 0 || this.isSheet()) return;
    if (ev.target.closest("button")) return;
    const r = this.aside.getBoundingClientRect();
    this.drag = { x0: ev.clientX, y0: ev.clientY, x: r.left, y: r.top, moved: false };
    try { this.winBar.setPointerCapture(ev.pointerId); } catch (e) { /* ohne Fang bleibt das Ziehen im Balken */ }
  };

  LsView.prototype.dragMove = function (ev) {
    const d = this.drag;
    if (!d) return;
    const dx = ev.clientX - d.x0;
    const dy = ev.clientY - d.y0;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < DRAG_START) return;
    if (!d.moved && this.winState.mode !== "float") this.undock(true);
    d.moved = true;
    this.winState.x = d.x + dx;
    this.winState.y = d.y + dy;
    this.placeBox();
  };

  LsView.prototype.dragEnd = function () {
    if (this.drag && this.drag.moved) this.saveWindow();
    this.drag = null;
  };

  LsView.prototype.sizeStart = function (ev) {
    if (ev.button !== 0) return;
    ev.preventDefault();
    const r = this.aside.getBoundingClientRect();
    this.sizing = { x0: ev.clientX, y0: ev.clientY, x: r.left, w: r.width, h: r.height };
    try { this.winSize.setPointerCapture(ev.pointerId); } catch (e) { /* ohne Fang endet die Größenänderung am Griff */ }
  };

  LsView.prototype.sizeMove = function (ev) {
    const s = this.sizing;
    if (!s) return;
    const dx = lwRtl() ? s.x0 - ev.clientX : ev.clientX - s.x0;
    this.resizeTo(s.w + dx, s.h + ev.clientY - s.y0, s);
  };

  LsView.prototype.sizeEnd = function () {
    if (this.sizing) this.saveWindow();
    this.sizing = null;
  };

  // Neue Größe; in RTL wächst das Fenster nach links (der Griff sitzt unten links).
  LsView.prototype.resizeTo = function (w, h, from) {
    const st = this.winState;
    st.w = Math.max(MIN_W, w);
    st.h = Math.max(MIN_FLOAT_H, h);
    if (lwRtl()) st.x = from.x + from.w - st.w;
    this.placeBox();
  };

  LsView.prototype.onWinKey = function (ev) {
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      return this.closeWindow();
    }
    const d = ARROWS[ev.key];
    if (!d || this.isSheet()) return;
    if (!lwAltOnly(ev)) return;
    ev.preventDefault();
    ev.stopPropagation();
    this.nudge(d, ev.shiftKey);
  };

  LsView.prototype.nudge = function (d, resize) {
    if (this.winState.mode !== "float") this.undock(true);
    const r = this.aside.getBoundingClientRect();
    const from = { x: r.left, w: r.width };
    if (resize) this.resizeTo(r.width + d[0] * STEP * (lwRtl() ? -1 : 1), r.height + d[1] * STEP, from);
    else Object.assign(this.winState, { x: r.left + d[0] * STEP, y: r.top + d[1] * STEP });
    this.placeBox();
    this.saveWindow();
  };

  // Rollen (auch in Kästen der Seite) und neue Fenstergröße: einmal je Bild neu legen; Rollen im Fenster zählt nicht.
  let lwFrame = 0;
  const lwView = function () {
    const view = window.Lesesicht.current;
    if (!view || !view.aside) return null;
    return view.focusRef ? view : null;
  };

  const lwOwnScroll = function (view, ev) {
    const el = ev ? ev.target : null;
    if (!el || el.nodeType !== 1) return false;
    return view.aside.contains(el);
  };

  const lwSchedule = function (ev) {
    const view = lwView();
    if (lwFrame || !view) return;
    if (lwOwnScroll(view, ev)) return;
    if (ev && ev.type === "resize") view.forgetSize();
    lwFrame = window.requestAnimationFrame(function () {
      lwFrame = 0;
      if (view.active()) view.placeBox();
    });
  };

  document.addEventListener("scroll", lwSchedule, { passive: true, capture: true });
  window.addEventListener("resize", lwSchedule);
  window.LesesichtFenster = { store: STORE, edge: EDGE, gap: GAP };
}
