/*
 * lesesicht-nachbar.js — Pfeile zum gleichlautenden Wortlaut im Nachbar-Release an der Aussage im Fokus
 * (Feedback des Eigentümers vom 04.12. abends, Punkt 2).
 *
 * Links und rechts neben der Aussage im Fokus steht je ein Pfeil mit dem Namen des Release, in dem ←/→ einen
 * inhaltsgleichen Wortlaut findet (dieselbe Suche und derselbe Zwischenspeicher wie die Tasten: LsView.neighbour in
 * static/lesesicht-fokus.js); ohne Treffer steht dort ein Anschlag (⇤ bzw. ⇥). Dieselbe Anforderung mit geändertem
 * Wortlaut zeigt »≈« vor dem Release. Die Seite folgt der Taste: links steht, wohin ← springt (in RTL das spätere
 * Release). Ermittelt wird erst, wenn eine Aussage kurz im Fokus bleibt (WAIT_MS, schnelles ↑/↓ lädt nichts), nur für
 * die beiden Nachbar-Releases. Breit stehen die Pfeile außerhalb des Textkastens auf Höhe der Aussage, sonst fest am
 * unteren Rand, neben einem Blatt (static/lesesicht-fenster.js) auf dessen der Aussage zugewandter Seite.
 * Rückmeldung (Wunsch des Eigentümers vom 05.12.): Nach Klick oder Taste leuchtet der Pfeil, bis der Releasewechsel
 * gezeichnet ist (Ablauf: startSwitch/endSwitch in lesesicht-fokus.js), mindestens BUSY_MIN_MS (ein Wechsel aus dem
 * Zwischenspeicher ist sonst schneller als ein Bild); am Anschlag blinkt das Stoppzeichen zweimal kurz rötlich (CSS
 * is-busy, is-deny). Lädt das neue Kapitel, fehlt die Aussage, an der der Pfeil steht: dann bleibt der leuchtende Pfeil
 * fest an seiner letzten Stelle im Browserfenster (is-held), bis die neue Aussage gezeichnet ist (Prüfung 05.12.,
 * zweite Runde). Ein Ladefehler der Suche ist kein Anschlag: der Pfeil nennt das Release und sucht beim Klick neu.
 * Ein Klick auf einen Pfeil ohne Ziel (Suche läuft, Ladefehler, Anschlag) wirkt wie die Taste.
 */
if (typeof window !== "undefined" && window.Lesesicht) {
  const LsView = window.Lesesicht.View;
  const WAIT_MS = 160;
  const BUSY_MIN_MS = 400;
  const DENY_MS = 500;
  const GAP = 8;
  const SIDES = ["left", "right"];

  const lnUi = function (el) {
    const root = document.documentElement;
    el.setAttribute("lang", root.getAttribute("lang") || "");
    el.setAttribute("dir", root.getAttribute("dir") || "auto");
    return el;
  };

  const lnClearPos = function (el) {
    el.style.top = "";
    el.style.left = "";
    el.style.right = "";
    el.style.bottom = "";
  };

  const lnCompareHref = function (cmp) {
    if (!cmp || !cmp.cp) return "";
    const q = new URLSearchParams();
    q.set("tab", "cs");
    q.set("cp", cmp.cp);
    if (cmp.cu) q.set("cu", cmp.cu);
    return window.location.pathname + "?" + q.toString().replace(/%2F/gi, "/").replace(/%3A/gi, ":").replace(/%7E/gi, "~");
  };

  const lnGroup = function (side) {
    const wrap = document.createElement("div");
    wrap.className = "ve-rd-nb-group ve-rd-nb-group-" + side;
    wrap.setAttribute("dir", "ltr");
    wrap.hidden = true;
    const pill = document.createElement("a");
    pill.className = "ve-rd-nb ve-rd-nb-" + side;
    pill.setAttribute("dir", "ltr");
    pill.hidden = true;
    const meta = lnUi(document.createElement("div"));
    meta.className = "ve-rd-nb-meta";
    meta.hidden = true;
    const sub = document.createElement("span");
    sub.className = "ve-rd-nb-sub";
    const cmp = document.createElement("a");
    cmp.className = "ve-rd-nb-cmp";
    cmp.hidden = true;
    meta.appendChild(sub);
    meta.appendChild(cmp);
    wrap.appendChild(pill);
    wrap.appendChild(meta);
    return { wrap: wrap, pill: pill, meta: { box: meta, sub: sub, cmp: cmp } };
  };

  LsView.prototype.buildNeighbours = function () {
    const self = this;
    const layout = this.doc.parentNode;
    const left = lnGroup("left"), right = lnGroup("right");
    layout.appendChild(left.wrap);
    layout.appendChild(right.wrap);
    this.nbGroups = { left: left.wrap, right: right.wrap };
    this.nbEls = { left: left.pill, right: right.pill };
    this.nbMeta = { left: left.meta, right: right.meta };
    SIDES.forEach(function (side) {
      self.nbEls[side].addEventListener("click", function (ev) {
        if (ev.currentTarget.hasAttribute("href")) return;  // Sprungziel: onNavClick
        ev.preventDefault();
        self.stepRelease(self.sideDir(side));
      });
    });
  };

  // ------------------------------------------------------------------ Rückmeldung am Pfeil
  // Seite des Pfeils, der in Richtung dir führt (die der gleichseitigen Taste).
  LsView.prototype.sideFor = function (dir) {
    return SIDES.filter(function (side) { return this.sideDir(side) === dir; }, this)[0] || "";
  };

  // kind: "busy" (Wechsel läuft), "idle" (gezeichnet; das Leuchten hält mindestens BUSY_MIN_MS) oder "deny" (Anschlag;
  // beendet ein Leuchten derselben Seite, ein laufender Wechsel in der Gegenrichtung leuchtet weiter).
  LsView.prototype.cuePill = function (kind, dir) {
    const self = this;
    if (!this.nbEls) return;
    const side = this.sideFor(dir);
    if (kind === "deny") return side ? this.denyPill(side) : undefined;
    clearTimeout(this.busyTimer);
    const rest = kind === "idle" ? (this.busySince || 0) + BUSY_MIN_MS - Date.now() : 0;
    if (rest > 0) {
      this.busyTimer = setTimeout(function () { self.cuePill("idle"); }, rest);
      return;
    }
    this.busyOn(kind === "busy" ? side : "");
  };

  LsView.prototype.busyOn = function (side) {
    const held = this.nbBusy && this.nbEls[this.nbBusy].classList.contains("is-held");
    this.nbBusy = side;
    SIDES.forEach(function (s) { this.nbEls[s].classList.toggle("is-busy", s === side); }, this);
    if (side) this.busySince = Date.now();
    if (side) this.nbAt = this.nbEls[side].getBoundingClientRect();
    if (held) this.placeNeighbours();  // gehaltener Pfeil: zurück an die Aussage oder weg
  };

  LsView.prototype.denyPill = function (side) {
    const el = this.nbEls[side];
    const timers = this.denyTimers || (this.denyTimers = {});
    if (this.nbBusy === side) {
      clearTimeout(this.busyTimer);
      this.busyOn("");
    }
    el.classList.remove("is-deny");
    void el.offsetWidth;  // erneut ausgelöst: die Animation beginnt von vorn
    el.classList.add("is-deny");
    clearTimeout(timers[side]);
    timers[side] = setTimeout(function () { el.classList.remove("is-deny"); }, DENY_MS);
  };

  // Richtung in der Releasefolge, in die der Pfeil dieser Seite führt: die der gleichseitigen Taste (RTL gespiegelt).
  LsView.prototype.sideDir = function (side) {
    return this.arrow(side === "left" ? "ArrowLeft" : "ArrowRight");
  };

  // Jede Anzeige beginnt eine neue Runde (nbRound): eine Suche einer früheren Runde malt nicht mehr, auch wenn die
  // Aussage nach einem Releasesprung dieselbe ID trägt (Einheiten-IDs hängen nicht am Release).
  LsView.prototype.showNeighbours = function () {
    const self = this;
    const ref = this.focusRef;
    if (!this.nbEls) return;
    const round = this.nbRound = (this.nbRound || 0) + 1;
    clearTimeout(this.nbTimer);
    SIDES.forEach(function (side) { self.paintNeighbour(side, { wait: true, rel: self.neighbourRelease(self.sideDir(side)) }); });
    this.placeNeighbours();
    this.nbTimer = setTimeout(function () { self.loadNeighbours(ref, round); }, WAIT_MS);
  };

  LsView.prototype.loadNeighbours = function (ref, round) {
    const self = this;
    SIDES.forEach(function (side) {
      self.neighbour(self.sideDir(side)).then(function (res) {
        if (self.focusRef !== ref || self.nbRound !== round) return;
        self.paintNeighbour(side, res);
        if (self.placeBox) self.placeBox();
        else self.placeNeighbours();
      });
    });
  };

  // Ohne Aussage im Fokus verschwinden die Pfeile; der leuchtende eines laufenden Wechsels bleibt (holdPill).
  LsView.prototype.hideNeighbours = function () {
    clearTimeout(this.nbTimer);
    if (!this.nbEls) return;
    SIDES.forEach(function (side) {
      const el = this.nbEls[side];
      const group = this.nbGroups[side];
      const meta = this.nbMeta[side];
      meta.box.hidden = true;
      if (this.holdsPill(side)) {
        group.hidden = false;
        return this.holdPill(el, this.nbAt);
      }
      group.hidden = true;
      el.hidden = true;
      el.classList.remove("is-held");
      lnClearPos(el);
    }, this);
  };

  LsView.prototype.holdsPill = function (side) {
    if (side !== this.nbBusy || this.nbEls[side].hidden) return false;
    return !!this.nbAt;
  };

  // Fest im Browserfenster an der Stelle at (zuletzt gezeichnet, nbAt), ganz sichtbar.
  LsView.prototype.holdPill = function (el, at) {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    el.classList.add("is-held");
    el.style.top = Math.round(Math.max(GAP, Math.min(at.top, window.innerHeight - at.height - GAP))) + "px";
    el.style.left = Math.round(Math.max(GAP, Math.min(at.left, vw - at.width - GAP))) + "px";
    el.style.right = "";
    el.style.bottom = "";
  };

  // Text der Schaltfläche: Pfeil auf der Seite, auf der sie steht; »≈« bei geändertem Wortlaut.
  const lnText = function (side, label, changed) {
    const name = (changed ? "≈\u00a0" : "") + label;
    return side === "left" ? "←\u00a0" + name : name + "\u00a0→";
  };

  LsView.prototype.stopLabel = function (dir, rel) {
    if (!rel) return this.t("rd_no_more_releases");
    return this.t(dir < 0 ? "rd_nb_stop_prev" : "rd_nb_stop_next");
  };

  // Zustand einer Seite: Suche läuft (wait), Sprungziel (hit), Ladefehler (failed) oder Anschlag (kein Release bzw.
  // kein Treffer).
  LsView.prototype.paintNeighbour = function (side, res) {
    const el = this.nbEls[side];
    const group = this.nbGroups[side];
    const meta = this.nbMeta[side];
    const hit = res.wait ? null : res.hit;
    const named = !hit && !!res.rel && (!!res.wait || !!res.failed);
    group.hidden = false;
    el.hidden = false;
    el.classList.toggle("is-wait", named && !res.failed);
    el.classList.toggle("is-failed", named && !!res.failed);
    el.classList.toggle("is-stop", !hit && !named);
    el.classList.toggle("is-changed", !!hit && !hit.exact);
    if (hit) this.paintJump(el, meta, side, res);
    else this.paintStill(el, meta, side, res, named);
  };

  // Ohne Sprungziel: während der Suche und nach einem Ladefehler der Name des Nachbar-Release, sonst der Anschlag.
  LsView.prototype.paintStill = function (el, meta, side, res, named) {
    const rel = this.releaseLabel(res.rel);
    const key = res.failed ? "rd_rel_failed" : "rd_rel_search";
    const label = named ? this.t(key, { rel: rel }) : this.stopLabel(this.sideDir(side), res.rel);
    el.removeAttribute("href");
    el.removeAttribute("data-rd-nb");
    el.setAttribute("role", "img");
    el.textContent = named ? lnText(side, rel, false) : (side === "left" ? "\u21e4" : "\u21e5");
    el.setAttribute("aria-label", label);
    el.title = label;
    meta.box.hidden = true;
    meta.cmp.hidden = true;
    meta.cmp.removeAttribute("href");
  };

  LsView.prototype.paintMeta = function (meta, side, res, name) {
    const hit = res.hit;
    if (!hit || hit.exact) {
      meta.box.hidden = true;
      meta.cmp.hidden = true;
      meta.cmp.removeAttribute("href");
      return;
    }
    const dir = this.sideDir(side);
    meta.sub.textContent = this.t(dir > 0 ? "rd_nb_changed_in" : "rd_nb_changed_since", { rel: name });
    const cmpHref = lnCompareHref(hit.compare);
    if (cmpHref) {
      const fromName = this.releaseLabel(hit.compare.from);
      const toName = this.releaseLabel(hit.compare.to);
      const cmpLabel = this.t("rd_nb_compare_label", { from: fromName, to: toName });
      meta.cmp.href = cmpHref;
      meta.cmp.textContent = this.t("rd_nb_compare");
      meta.cmp.setAttribute("aria-label", cmpLabel);
      meta.cmp.title = cmpLabel;
      meta.cmp.hidden = false;
    } else {
      meta.cmp.hidden = true;
      meta.cmp.removeAttribute("href");
    }
    meta.box.hidden = false;
  };

  LsView.prototype.paintJump = function (el, meta, side, res) {
    const name = this.releaseLabel(res.rel);
    const labelKey = res.hit.exact ? "rd_nb_same" : (res.hit.chain ? "rd_nb_changed_chain" : "rd_nb_changed");
    const text = this.t(labelKey, { rel: name });
    el.removeAttribute("role");
    el.href = this.ctx.href(this.releasePatch(res.rel, res.hit));
    el.setAttribute("data-rd-nb", String(this.sideDir(side)));
    el.textContent = lnText(side, name, !res.hit.exact);
    el.setAttribute("aria-label", text);
    el.title = text;
    this.paintMeta(meta, side, res, name);
  };

  // Breit: außerhalb des Textkastens auf Höhe der ersten Zeile der Aussage. Reicht der Rand nicht, fest am Rand des
  // Browserfensters (placeOnSheet).
  LsView.prototype.placeNeighbours = function () {
    const span = this.nbEls && this.focusRef ? this.spansOf(this.focusRef)[0] : null;
    if (!span) return this.hideNeighbours();
    const layout = this.doc.parentNode.getBoundingClientRect();
    const doc = this.doc.getBoundingClientRect();
    const need = Math.max(this.nbGroups.left.offsetWidth, this.nbGroups.right.offsetWidth) + GAP;
    const room = Math.min(doc.left - layout.left, layout.right - doc.right);
    const sheet = room < need;
    SIDES.forEach(function (side) {
      this.nbGroups[side].classList.toggle("is-sheet", sheet);
      this.nbEls[side].classList.toggle("is-sheet", sheet);
      this.nbEls[side].classList.remove("is-held");
      lnClearPos(this.nbEls[side]);
    }, this);
    if (sheet) this.placeOnSheet();
    else {
      const top = Math.round(span.getBoundingClientRect().top - layout.top - 2) + "px";
      this.placeGroup(this.nbGroups.left, top, doc.left - layout.left - this.nbGroups.left.offsetWidth - GAP);
      this.placeGroup(this.nbGroups.right, top, doc.right - layout.left + GAP);
    }
    if (this.nbBusy) this.nbAt = this.nbEls[this.nbBusy].getBoundingClientRect();
  };

  LsView.prototype.placeGroup = function (group, top, left) {
    group.style.top = top;
    group.style.left = Math.round(left) + "px";
    group.style.right = "";
    group.style.bottom = "";
  };

  // Unten am Browserfenster; liegt das Fenster als Blatt am Rand, auf dessen Innenseite (oben: darunter).
  LsView.prototype.placeOnSheet = function () {
    const sheet = this.sheetEdge ? this.sheetEdge() : null;
    const off = Math.round((sheet ? sheet.size : 0) + GAP) + "px";
    const top = !!sheet && sheet.edge === "top";
    SIDES.forEach(function (side) {
      const group = this.nbGroups[side];
      group.style.top = top ? off : "";
      group.style.bottom = top ? "" : off;
      group.style.left = side === "left" ? GAP + "px" : "";
      group.style.right = side === "right" ? GAP + "px" : "";
    }, this);
  };

  // Neue Fenstergröße und Rollen legen Fenster und Pfeile gemeinsam neu (placeBox, static/lesesicht-fenster.js).
  window.LesesichtNachbar = { wait: WAIT_MS, busyMin: BUSY_MIN_MS, deny: DENY_MS };
}
