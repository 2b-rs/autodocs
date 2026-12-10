/*
 * lesesicht-fokus.js — Fokus, Leiste (Auswahlfelder, Kapitellinks) und Tastatur der Dokument-Lesesicht
 * (static/lesesicht.js). Das Fenster zur Aussage im Fokus: static/lesesicht-fenster.js (Lage, Andocken) und
 * static/lesesicht-kontext.js (Inhalt).
 *
 * Nach D14 (Erörterung »Aussagen über Snippets«, §5.3), der Hierarchieansicht und dem gereviewten Prototyp
 * docs/preview/dio-pilot: ↑/↓ (auch j/k) gehen von Aussage zu Aussage, über Fenster- und Kapitelgrenzen hinweg; ohne
 * fokussierte Aussage beginnen sie bei der angefragten (hs, hq, hn), sonst bei der ersten sichtbaren. n/p springen von
 * Einheit zu Einheit. ←/→ suchen dieselbe Aussage (gleicher Wortlaut, Leerraum gefaltet) im Nachbar-Release: dieselbe
 * Einheit, derselbe Abschnitt, derselbe Abschnittstitel, zuletzt dieselbe Anforderung (Kennung am Anfang der Aussage);
 * ohne Treffer bleibt die Ansicht stehen und ein kurzer, sichtbarer Hinweis sagt es. In RTL sind ←/→ gespiegelt.
 * Bild↑/Bild↓/Leertaste rollen wie gewohnt. Ein Klick hält den Fokus, damit die Links im Fenster anklickbar bleiben;
 * ein Klick daneben oder Esc löst ihn. Die Aussage im Fokus steht als hs=<Einheit>~<Nummer> im Link (replaceState)
 * und wird über eine eigene Live-Region angesagt.
 */
if (typeof window !== "undefined" && window.Lesesicht) {
  const LsView = window.Lesesicht.View;
  const lsPatch = window.Lesesicht.patch;
  const WINDOW = window.Lesesicht.WINDOW;
  const KEYMAP = {
    ArrowDown: ["sentence", 1], ArrowUp: ["sentence", -1], j: ["sentence", 1], k: ["sentence", -1],
    n: ["unit", 1], p: ["unit", -1]
  };
  const HINT_MS = 4500;
  const SLOW_MS = 250;
  const SWITCH_MAX_MS = 8000;
  const NB_CACHE = 200;
  const CANDIDATES = 40;
  const BATCH = 8;
  const QUOTE_MAX = 240;

  const lfEscape = function (value) {
    const css = window.CSS;
    return css && typeof css.escape === "function" ? css.escape(value) : String(value).replace(/["\\]/g, "\\$&");
  };

  const lfTyping = function (target) {
    return !!(target && target.closest && target.closest("input, textarea, select, [contenteditable]"));
  };

  const lfModified = function (ev) {
    return ev.altKey || ev.metaKey || ev.ctrlKey || ev.shiftKey;
  };

  // Mittig nur, was in den Blick passt; ein hohes Ziel (lange Anforderung) mit seinem Anfang und etwas Kontext.
  const lfScroll = function (el, block) {
    const tall = block === "center" && el.getBoundingClientRect().height > window.innerHeight * 0.6;
    try { el.scrollIntoView({ block: tall ? "start" : block }); } catch (e) { el.scrollIntoView(); }
    if (tall) window.scrollBy(0, -Math.round(window.innerHeight * 0.15));
  };

  const lfVisible = function (el) {
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };

  // Tastatur: nur rollen, wenn die Aussage den Rand berührt; dann mittig, damit der Kontext sichtbar bleibt.
  const lfKeepInView = function (el) {
    const r = el.getBoundingClientRect();
    const margin = Math.min(120, window.innerHeight * 0.15);
    if (r.top < margin || r.bottom > window.innerHeight - margin) lfScroll(el, "center");
  };

  // Außerhalb der Versprechenskette melden (Konsole), ohne die Kette abzubrechen.
  const lfThrow = function (err) {
    window.setTimeout(function () { throw err; }, 0);
  };

  const lfRef = function (ref) {
    return window.LesesichtKern.parseSentenceRef(ref);
  };

  // ------------------------------------------------------------------ Ziel und Fokus
  // focus: Lage der Einheit aus hs (Satz im Fokus), target: Lage der angefragten Einheit hn; beide im gezeichneten
  // Kapitel oder null. Der Satz im Fokus geht vor (letzter Zustand des Nutzers), sonst rollt die Einheit hn in den Blick.
  // Das Versprechen endet, wenn das Ziel gezeichnet und fokussiert ist (go, lesesicht.js). Ein Fehler beim Zeichnen
  // bleibt ein Fehler im Browser (lfThrow), ersetzt aber die gezeichnete Lesesicht nicht durch »rd_unavailable«.
  LsView.prototype.applyTarget = function (target, focus, st) {
    const self = this;
    const ref = focus ? lfRef(st.hs) : null;
    const wins = [focus, target].filter(Boolean).map(function (at) { return Math.floor(at.index / WINDOW); });
    if (!wins.length) {
      if (!st.hs) this.blur(true);
      if (!this.observer) this.observe();
      return;
    }
    return Promise.all(wins.map(function (w) { return self.loadWindow(w); })).then(function () {
      if (!self.focusAsked(ref, target, st)) self.revealAt(target);
      if (!self.observer) self.observe();
    }).catch(lfThrow);
  };

  // Fokus aus dem Link: der Satz hs, sonst einmalig die Tabellenzeile hz in der angefragten Einheit hn.
  LsView.prototype.focusAsked = function (ref, target, st) {
    if (ref) return this.focus(ref.unit + "~" + ref.n, { scroll: "center" });
    if (!st.hz || !target) return false;
    return this.focusRow(st.hn, st.hz);
  };

  // hz=<Zeile>~<Schlüssel> (Link aus den Ontologie-Belegen): erste Aussage der Tabellenzeile mit diesem Wortlaut in der
  // Einheit unit (LesesichtKern.findRow). hz gilt einmal; danach trägt hs den Fokus. Ohne Treffer bleibt die Einheit
  // markiert (markTarget), ein kurzer Hinweis sagt es, und keine Zeile wird geraten.
  LsView.prototype.focusRow = function (unit, hz) {
    const info = this.units ? this.units[unit] : null;
    const n = info ? window.LesesichtKern.findRow(info.text, hz) : 0;
    this.ctx.set({ hz: "" }, false);
    if (!n) {
      this.say(this.t("rd_row_absent"));
      return false;
    }
    return this.focus(unit + "~" + n, { scroll: "center" });
  };

  LsView.prototype.revealAt = function (target) {
    const slot = target ? this.slots[target.index] : null;
    if (slot) this.reveal(slot);
  };

  LsView.prototype.indexOf = function (id) {
    return (this.rows || []).findIndex(function (row) { return row.id === id; });
  };

  LsView.prototype.reveal = function (slot) {
    lfScroll(slot.classList.contains("ve-rd-req-unit") ? slot : (slot.querySelector(".ve-rd-req") || slot), "center");
  };

  LsView.prototype.spansOf = function (ref) {
    return this.doc.querySelectorAll('.ve-rd-s[data-s="' + lfEscape(ref) + '"]');
  };

  LsView.prototype.focus = function (ref, opts) {
    const spans = this.spansOf(ref);
    if (!spans.length) return false;
    this.doc.querySelectorAll(".ve-rd-s.is-focus").forEach(function (el) { el.classList.remove("is-focus"); });
    spans.forEach(function (el) { el.classList.add("is-focus"); });
    if (this.focusRef !== ref) this.dropSearch();
    this.focusRef = ref;
    if (this.ctx.get().hs !== ref) this.ctx.set({ hs: ref }, false);
    this.renderBox();
    this.announce();
    if (this.showNeighbours) this.showNeighbours();
    const scroll = opts && opts.scroll;
    if (scroll === "keep") lfKeepInView(spans[0]);
    else if (scroll) lfScroll(spans[0], scroll);
    if (scroll) this.placeBox();
    return true;
  };

  LsView.prototype.restoreFocus = function () {
    if (!this.focusRef) return;
    this.spansOf(this.focusRef).forEach(function (el) { el.classList.add("is-focus"); });
    this.placeBox();
  };

  LsView.prototype.blur = function (keepUrl) {
    this.doc.querySelectorAll(".ve-rd-s.is-focus").forEach(function (el) { el.classList.remove("is-focus"); });
    this.focusRef = "";
    if (!keepUrl) { this.dropSearch(); if (this.ctx.get().hs) this.ctx.set({ hs: "" }, false); }
    this.renderBox();
  };

  LsView.prototype.sentenceText = function (ref) {
    const info = ref && this.units ? this.units[ref.unit] : null;
    const range = info ? info.ranges[ref.n - 1] : null;
    return range ? info.text.slice(range[0], range[1]) : "";
  };

  // Live-Region für die Aussage im Fokus (announce) und kurzer Hinweis unten im Fenster (hint).
  LsView.prototype.buildAnnounce = function (root) {
    this.live = this.add(root, "p", "ve-rd-live");
    this.live.setAttribute("aria-live", "polite");
    this.live.setAttribute("aria-atomic", "true");
    this.toast = this.add(root, "p", "ve-rd-toast");
    this.toast.setAttribute("role", "status");
    this.toast.hidden = true;
  };

  // Ansage für Bildschirmleser (eigene Live-Region, nicht der ganze Kasten): »Aussage n von m: Wortlaut«.
  LsView.prototype.announce = function () {
    const ref = lfRef(this.focusRef);
    const info = ref && this.units ? this.units[ref.unit] : null;
    if (!info || !this.live) return;
    let text = window.LesesichtKern.sameKey(this.sentenceText(ref));
    if (text.length > QUOTE_MAX) text = text.slice(0, QUOTE_MAX - 1) + "\u2026";
    this.live.textContent = this.t("rd_live", { n: ref.n, m: info.ranges.length, text: text });
  };

  // Kurzer, sichtbarer Hinweis unten im Fenster (Tastaturrückmeldung); sticky bleibt bis zum nächsten Hinweis stehen.
  LsView.prototype.hint = function (text, sticky) {
    const self = this;
    if (!this.toast) return;
    clearTimeout(this.hintTimer);
    this.toast.textContent = text || "";
    this.toast.hidden = !text;
    const sheet = this.sheetEdge ? this.sheetEdge() : null;
    const lift = sheet && sheet.edge === "bottom" ? sheet.size + 12 : 0;
    this.toast.style.bottom = lift ? Math.round(lift) + "px" : "";
    if (text && !sticky) this.hintTimer = setTimeout(function () { self.toast.hidden = true; }, HINT_MS);
  };

  // ------------------------------------------------------------------ Klicks
  LsView.prototype.onDocClick = function (ev) {
    if (ev.target.closest("a")) return;
    const span = ev.target.closest(".ve-rd-s");
    if (span) this.focus(span.getAttribute("data-s"));
    else if (this.focusRef) this.blur(false);
  };

  // Links der Leiste und des Fensters bleiben im Explorer (pushState); mittlere Taste und Modifikatoren öffnen neu.
  // data-rd-hs: vorige bzw. nächste Aussage im Fenster (static/lesesicht-kontext.js).
  LsView.prototype.onNavClick = function (ev) {
    const link = ev.target.closest("a[data-rd-step], a[data-rd-rel], a[data-rd-list], a[data-rd-nb], a[data-rd-hs]");
    if (!link || !link.getAttribute("href")) return;
    if (ev.button !== 0 || lfModified(ev)) return;
    ev.preventDefault();
    if (link.hasAttribute("data-rd-hs")) this.focusNeighbour(link.getAttribute("data-rd-hs"));
    else if (link.hasAttribute("data-rd-nb")) this.stepRelease(Number(link.getAttribute("data-rd-nb")));
    else if (link.hasAttribute("data-rd-list")) this.ctx.list();
    else if (link.hasAttribute("data-rd-rel")) this.followRelease(link.getAttribute("data-rd-rel"));
    else this.stepChapter(Number(link.getAttribute("data-rd-step")), "");
  };

  // Davor/Danach im Fenster: der Inhalt wird neu gezeichnet, der Tastaturfokus bleibt im Fenster (Titel).
  LsView.prototype.focusNeighbour = function (ref) {
    this.focus(ref, { scroll: "keep" });
    if (this.focusWindow) this.focusWindow();
  };

  LsView.prototype.followRelease = function (rel) {
    const ref = lfRef(this.focusRef);
    this.go(ref ? lsPatch({ hr: rel, hn: ref.unit, hs: this.focusRef }) : lsPatch({ hr: rel }), true);
  };

  // ------------------------------------------------------------------ Leiste
  // Auswahlfelder: Releases (neuestes oben) und Kapitel mit Einheitenzahl.
  LsView.prototype.fillReleases = function (selected) {
    const self = this;
    this.relSelect.textContent = "";
    (this.available || []).slice().reverse().forEach(function (rel) {
      const opt = self.add(self.relSelect, "option", "", self.releaseLabel(rel));
      opt.value = rel;
      opt.selected = rel === selected;
    });
  };

  LsView.prototype.chapterLabel = function (ch) {
    const name = ch.key === "front" ? this.t("rd_front") : ch.key + (ch.title ? " " + ch.title : "");
    return name + " (" + ch.rows.length + ")";
  };

  LsView.prototype.fillChapters = function () {
    const self = this;
    this.chapSelect.textContent = "";
    this.chapters.forEach(function (ch, i) {
      const opt = self.add(self.chapSelect, "option", "", self.chapterLabel(ch));
      opt.value = ch.key;
      opt.selected = i === self.chapter;
    });
  };

  // Kapitellinks der Leiste (echte Links, Klick bleibt im Explorer: onNavClick).
  LsView.prototype.stepHref = function (dir) {
    const ch = this.chapters[this.chapter + dir];
    return ch ? this.ctx.href(lsPatch({ rc: ch.key })) : "";
  };

  LsView.prototype.updateSteps = function () {
    const self = this;
    [this.prevLink, this.nextLink].forEach(function (link) {
      const href = self.stepHref(Number(link.getAttribute("data-rd-step")));
      if (href) link.href = href;
      else link.removeAttribute("href");
      link.setAttribute("aria-disabled", href ? "false" : "true");
    });
  };

  LsView.prototype.stepChapter = function (dir, edge) {
    const ch = this.chapters ? this.chapters[this.chapter + dir] : null;
    if (!ch) {
      this.hint(this.t(dir > 0 ? "rd_end" : "rd_start"));
      return false;
    }
    const self = this;
    this.go(lsPatch({ rc: ch.key }), true).then(function () {
      if (edge) self.focusEdge(edge);
      else window.scrollTo(0, self.box.getBoundingClientRect().top + window.scrollY - 8);
    });
    return true;
  };

  // Nach einem Kapitelwechsel per Tastatur: erste bzw. letzte Aussage des neuen Kapitels fokussieren.
  LsView.prototype.focusEdge = function (edge) {
    const last = edge === "last";
    this.walk(last ? this.rows.length - 1 : 0, last ? -1 : 1, last ? "last" : "first");
  };

  // ------------------------------------------------------------------ Tastatur: Aussagen
  // Erste sichtbare Einheit über die geordneten Platzhalter (binäre Suche statt aller Rechtecke).
  LsView.prototype.firstVisibleSlot = function () {
    let lo = 0, hi = this.slots.length - 1, found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.slots[mid].getBoundingClientRect().bottom > 0) { found = mid; hi = mid - 1; } else lo = mid + 1;
    }
    return found;
  };

  LsView.prototype.firstVisibleRef = function () {
    const from = Math.max(0, this.firstVisibleSlot());
    const end = Math.min(this.slots.length, from + WINDOW);
    for (let i = from; i < end; i++) {
      const hit = Array.prototype.find.call(this.slots[i].querySelectorAll(".ve-rd-s"), lfVisible);
      if (hit) return hit.getAttribute("data-s");
    }
    return "";
  };

  // Ohne Fokus: die angefragte Aussage (hs, Anforderung hq, Einheit hn), wenn sie im Blick ist, sonst die erste sichtbare.
  LsView.prototype.startRef = function () {
    const hs = this.ctx.get().hs;
    const asked = [hs ? this.spansOf(hs)[0] : null, this.doc.querySelector(".ve-rd-req.ve-rd-s"),
      this.doc.querySelector(".ve-rd-unit.is-target .ve-rd-s")];
    const seen = asked.filter(function (el) { return !!el && lfVisible(el); })[0];
    return seen ? seen.getAttribute("data-s") : this.firstVisibleRef();
  };

  // Aussage in Platzhalter i: erste (pick "first") oder letzte; {pending: w}, solange das Fenster fehlt.
  LsView.prototype.refInSlot = function (i, pick) {
    const slot = this.slots[i];
    if (slot.classList.contains("is-pending")) return { pending: Math.floor(i / WINDOW) };
    const spans = slot.querySelectorAll(".ve-rd-s");
    if (!spans.length) return {};
    return { ref: spans[pick === "last" ? spans.length - 1 : 0].getAttribute("data-s") };
  };

  // Von Platzhalter from in Richtung dir zur nächsten Einheit mit Aussagen; fehlende Fenster laden nach, am
  // Kapitelende geht es ins Nachbarkapitel.
  LsView.prototype.walk = function (from, dir, pick) {
    const self = this;
    for (let i = from; i >= 0 && i < this.slots.length; i += dir) {
      const hit = this.refInSlot(i, pick);
      if (hit.pending !== undefined) {
        const slots = this.slots;
        this.loadWindow(hit.pending).then(function () { if (slots === self.slots) self.walk(i, dir, pick); });
        return true;
      }
      if (hit.ref) return this.focus(hit.ref, { scroll: "keep" });
    }
    return this.stepChapter(dir, dir > 0 ? "first" : "last");
  };

  LsView.prototype.stepSentence = function (dir) {
    const ref = lfRef(this.focusRef);
    if (!ref) {
      const start = this.startRef();
      return start ? this.focus(start, { scroll: "keep" }) : this.walk(0, 1, "first");
    }
    const next = ref.unit + "~" + (ref.n + dir);
    if (this.spansOf(next).length) return this.focus(next, { scroll: "keep" });
    return this.walk(this.indexOf(ref.unit) + dir, dir, dir > 0 ? "first" : "last");
  };

  // n/p: erste Aussage der nächsten bzw. vorigen Einheit mit Text.
  LsView.prototype.stepUnit = function (dir) {
    const ref = lfRef(this.focusRef);
    const start = ref ? null : lfRef(this.startRef());
    if (start) return this.focus(start.unit + "~1", { scroll: "keep" });
    return this.walk(ref ? this.indexOf(ref.unit) + dir : 0, dir, "first");
  };

  // ------------------------------------------------------------------ Tastatur: Nachbar-Release
  // Konstitutive Einheit der Anforderung id im Release rel (Datensatz versions/data, ein Eintrag).
  LsView.prototype.requirementUnit = function (rel, id, ctx) {
    const src = (ctx && ctx.data) || this.data;
    const label = (ctx && ctx.relLabel) || this.releaseLabel(rel);
    const K = window.LesesichtKern;
    if (!K.isRequirementId(id)) return Promise.resolve("");
    const family = window.Wortlaut.family(src.page, "data");
    return family.getText(id + ".json").then(function (text) {
      const place = K.documentPlace(JSON.parse(text), label, window.BundleKeys);
      return place.stem === src.stem ? place.unit : "";
    }).catch(function (err) { if (err && err.network) throw err; return ""; });
  };

  // Angezeigte Texte (mit Tabellenzeilen) der Zeilen rows im Release rel; "" für Einheiten ohne Eintrag. memo hält
  // die Texte einer Suche, damit die zweite Runde (dieselbe Anforderung) nichts neu lädt. Ein Netzfehler lässt die
  // Suche scheitern (neighbour: failed), statt die Einheit als leer zu zählen.
  const lfNetwork = function (row) {
    const err = new Error("Netzfehler: " + row.id);
    err.network = true;
    return err;
  };

  LsView.prototype.textsOf = function (rows, rel, memo, data) {
    const self = this;
    const src = data || this.data;
    const seen = memo || {};
    return Promise.all(rows.map(function (row) {
      if (!seen[row.id]) {
        seen[row.id] = src.unit(row).then(function (res) {
          if (res && res.network) throw lfNetwork(row);
          return res && res.entry ? self.shownText(res.entry, rel) : "";
        });
      }
      return seen[row.id];
    }));
  };

  const lfFirstHit = function (rows, texts, find) {
    for (let i = 0; i < rows.length; i++) {
      const n = find(texts[i]);
      if (n) return { unit: rows[i].id, n: n, text: texts[i] };
    }
    return null;
  };

  // Kandidaten in Gruppen zu BATCH laden und prüfen; fertig, sobald einer trifft (wenige Pakete je Suche).
  LsView.prototype.scanFor = function (cands, ctx, find, from) {
    const self = this;
    const batch = cands.slice(from, from + BATCH);
    if (!batch.length) return Promise.resolve(null);
    return this.textsOf(batch, ctx.rel, ctx.memo, ctx.data).then(function (texts) {
      return lfFirstHit(batch, texts, find) || self.scanFor(cands, ctx, find, from + BATCH);
    });
  };

  // Stelle der Einheit in ihrem Abschnitt (0 am Anfang, 1 am Ende) für die Reihenfolge der Kandidaten.
  LsView.prototype.sectionShare = function (row) {
    const same = (this.rows || []).filter(function (r) { return r.np === row.np; });
    const at = same.findIndex(function (r) { return r.id === row.id; });
    return same.length > 1 && at > 0 ? at / (same.length - 1) : 0;
  };

  // Treffer im Nachbar-Release:
  // 1. gleicher Wortlaut in den Kandidaten,
  // 2. gleicher Wortlaut über die Anforderungs-ID-Einheit (requirementHit mit exact: true),
  // 3. Satzpaar der Kette (static/lesesicht-kette.js),
  // 4. dieselbe Anforderung mit geändertem Wortlaut (exact: false).
  LsView.prototype.matchIn = function (q) {
    const self = this, K = window.LesesichtKern;
    const share = typeof q.share === "number" ? q.share : this.sectionShare(q.info.row);
    const cands = K.releaseCandidates(q.rows, q.info.row, CANDIDATES, share);
    const id = K.leadingRequirement(q.sentence);
    const ctx = Object.assign({ from: this.release, data: this.data }, q, { memo: {} });
    return this.scanFor(cands, ctx, function (t) { return K.findSentence(t, ctx.sentence); }, 0).then(function (same) {
      return same ? Object.assign(same, { exact: true }) : self.matchFallback(cands, ctx, id);
    });
  };

  LsView.prototype.matchFallback = function (cands, ctx, id) {
    const self = this, K = window.LesesichtKern;
    const reqP = id ? this.requirementHit(ctx.rel, ctx.rows, id, ctx.sentence, ctx) : Promise.resolve(null);
    return reqP.then(function (reqHit) {
      if (reqHit && reqHit.exact) return reqHit;
      const chainP = self.chainOrKeep ? self.chainOrKeep(ctx, reqHit) : Promise.resolve(null);
      return chainP.then(function (chained) {
        if (chained || !id) return chained;
        return self.scanFor(cands, ctx, function (t) { return K.findRequirement(t, id); }, 0).then(function (req) {
          return req ? Object.assign(req, { exact: false }) : reqHit;
        });
      });
    });
  };

  LsView.prototype.requirementHit = function (rel, rows, id, sentence, ctx) {
    const self = this, K = window.LesesichtKern;
    return this.requirementUnit(rel, id, ctx).then(function (unit) {
      const row = rows.filter(function (r) { return r.id === unit; })[0];
      if (!row) return null;
      return self.textsOf([row], rel, ctx && ctx.memo, ctx && ctx.data).then(function (texts) {
        const n = K.findSentence(texts[0], sentence), m = n || K.findRequirement(texts[0], id);
        return m ? { unit: unit, n: m, text: texts[0], exact: !!n } : null;
      });
    });
  };

  // hq bleibt nur, wenn die Zieleinheit die Anforderung selbst trägt; sonst wäre die ganze Einheit falsch markiert.
  LsView.prototype.releasePatch = function (rel, hit) {
    const hq = this.ctx.get().hq;
    const keep = hq && window.LesesichtKern.requirementSpan(hit.text, hq);
    return lsPatch({ hr: rel, hn: hit.unit, hs: hit.unit + "~" + hit.n, hq: keep ? hq : "" });
  };

  LsView.prototype.neighbourRelease = function (dir) {
    const list = this.available || [];
    return list.indexOf(this.release) < 0 ? "" : (list[list.indexOf(this.release) + dir] || "");
  };

  // Treffer für die Aussage im Fokus im Nachbar-Release dir ({rel, hit}); einmal je Aussage und Release-Paar
  // (Zwischenspeicher, auch für die Pfeile in lesesicht-nachbar.js). Ein Ladefehler bleibt nicht im Speicher; ein
  // Netzfehler heißt failed (kein Anschlag: der nächste Versuch sucht neu). Release, Richtung und Datenquelle werden
  // beim Start erfasst, damit ein Releasewechsel während einer laufenden Suche keinen falschen Cache-Eintrag erzeugt.
  LsView.prototype.neighbour = function (dir) {
    const rel = this.neighbourRelease(dir), ref = lfRef(this.focusRef);
    const info = ref && this.units ? this.units[ref.unit] : null;
    if (!rel || !info) return Promise.resolve({ rel: rel, hit: null });
    const key = [this.data.stem, this.release, rel, this.focusRef].join("|");
    const cache = this.nbCache || (this.nbCache = new Map());
    if (!cache.has(key)) {
      cache.set(key, this.nbSearch(cache, key, { dir: dir, from: this.release, rel: rel, relLabel: this.releaseLabel(rel),
        data: this.data, share: this.sectionShare(info.row), ref: ref, info: info, sentence: this.sentenceText(ref) }));
      if (cache.size > NB_CACHE) cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  };

  // Suche im Nachbar-Release für die beim Start erfasste Anfrage q; ein Ladefehler und ein vorläufiger Treffer
  // (chainFailed) bleiben nicht im Zwischenspeicher.
  LsView.prototype.nbSearch = function (cache, key, q) {
    const self = this;
    const done = function (drop, res) { if (drop) cache.delete(key); return Object.assign({ rel: q.rel }, res); };
    return q.data.lesefolge(q.rel).then(function (rows) { return self.matchIn(Object.assign({ rows: rows }, q)); })
      .then(function (hit) { return done(hit && hit.chainFailed, { hit: hit }); },
        function (err) { return done(true, { hit: null, failed: !!(err && err.network) }); });
  };

  // ------------------------------------------------------------------ Releasewechsel mit Rückmeldung
  // Rückmeldung am Pfeil zum Nachbar-Release (static/lesesicht-nachbar.js): "busy", "deny" oder "idle"; während eines
  // Wechsels bleibt die Hilfe am Rand verborgen (paintHelp, static/lesesicht-kontext.js).
  LsView.prototype.releaseCue = function (kind, dir) {
    if (this.cuePill) this.cuePill(kind, dir);
    if (this.paintHelp) this.paintHelp();
  };

  // Ein Wechsel über ←/→ oder die Pfeile (relRun) leuchtet am Pfeil und zeigt, wenn er dauert, unten den Hinweis text;
  // beides bleibt, bis der Wechsel gezeichnet ist (endSwitch), höchstens SWITCH_MAX_MS. Die Gegenrichtung ersetzt ihn,
  // jede andere Navigation (Auswahlfeld, Kapitel, Reiter, Zurück: sync in lesesicht.js) löst ihn ab (dropSwitch).
  LsView.prototype.startSwitch = function (dir, text) {
    const self = this;
    const token = this.relRun = this.relToken = (this.relToken || 0) + 1;
    this.relDir = dir;
    clearTimeout(this.relSlow);
    clearTimeout(this.relMax);
    this.relSlow = setTimeout(function () {
      if (token !== self.relRun || !text) return;
      self.relHint = text;
      self.hint(text, true);
    }, SLOW_MS);
    this.relMax = setTimeout(function () { self.endSwitch(token, "idle"); }, SWITCH_MAX_MS);
    this.releaseCue("busy", dir);
    return token;
  };

  // Ende des Wechsels token mit der Rückmeldung kind; false, wenn ihn schon ein anderer abgelöst hat.
  LsView.prototype.endSwitch = function (token, kind, dir) {
    if (!token || token !== this.relRun) return false;
    this.relRun = 0;
    clearTimeout(this.relSlow);
    clearTimeout(this.relMax);
    if (this.relHint && this.toast.textContent === this.relHint) this.hint("");
    this.relHint = "";
    this.releaseCue(kind, dir);
    return true;
  };

  // Eine laufende Nachbarsuche gilt der Aussage im Fokus; bei einem Fokuswechsel endet sie ohne Sprung.
  LsView.prototype.dropSearch = function () { if (this.relSearch) this.endSwitch(this.relSearch, "idle"); };

  LsView.prototype.dropSwitch = function () {
    if (!this.relOwn) this.endSwitch(this.relRun, "idle");
  };

  // Neuer Zustand im laufenden Wechsel (sync löst ihn dann nicht ab).
  LsView.prototype.goSwitch = function (patch) {
    this.relOwn = true;
    try { return this.go(patch, true); } finally { this.relOwn = false; }
  };

  // Ein Wechsel je Druck: läuft schon einer in dieselbe Richtung, wartet die Taste (oder der Klick) auf ihn.
  LsView.prototype.stepRelease = function (dir) {
    const self = this;
    if (this.relRun && this.relDir === dir) return;
    const rel = this.neighbourRelease(dir);
    if (!this.focusRef) {
      const start = this.startRef();
      if (start) this.focus(start, { scroll: "keep" });
    }
    if (!rel) {
      this.releaseCue("deny", dir);
      return this.hint(this.t("rd_no_more_releases"));
    }
    const ref = lfRef(this.focusRef);
    if (ref && this.units[ref.unit]) return this.searchRelease(dir);
    const token = this.startSwitch(dir, "");
    this.goSwitch(lsPatch({ hr: rel, rc: this.chapters[this.chapter].key })).then(function () { self.endSwitch(token, "idle"); });
  };

  // Sprung zum Treffer; dauert Suche oder Laden, steht nach kurzer Zeit ein Hinweis unten, bis der Wechsel gezeichnet
  // ist. Kein Treffer: Anschlag (rötlich); Ladefehler: kein Anschlag, sondern die Bitte um einen neuen Versuch.
  LsView.prototype.searchRelease = function (dir) {
    const self = this, rel = this.neighbourRelease(dir), label = this.releaseLabel(rel), focus = this.focusRef;
    const token = this.relSearch = this.startSwitch(dir, this.t("rd_rel_search", { rel: label }));
    this.neighbour(dir).then(function (res) {
      if (token !== self.relRun) return;  // abgelöst
      self.relSearch = 0;
      if (self.focusRef !== focus) return self.endSwitch(token, "idle");
      if (!res.hit) {
        self.endSwitch(token, res.failed ? "idle" : "deny", dir);
        return self.hint(self.t(res.failed ? "rd_rel_failed" : "rd_release_moved", { rel: label }));
      }
      self.goSwitch(self.releasePatch(rel, res.hit)).then(function () {
        if (self.endSwitch(token, "idle") && !res.hit.exact) self.hint(self.t("rd_rel_changed", { rel: label }));
      });
    });
  };

  // Text in die Zwischenablage, danach der kurze Hinweis key (Link der Leiste, Zitat im Fenster).
  LsView.prototype.copyText = function (text, key) {
    const self = this;
    const done = function () { self.hint(self.t(key)); };
    try { navigator.clipboard.writeText(text).then(done, done); } catch (e) { done(); }
  };

  LsView.prototype.copyLink = function () {
    this.copyText(window.location.href, "rd_copied");
  };

  LsView.prototype.arrow = function (key) {
    const dir = key === "ArrowRight" ? 1 : (key === "ArrowLeft" ? -1 : 0);
    return document.documentElement.getAttribute("dir") === "rtl" ? -dir : dir;
  };

  LsView.prototype.onKey = function (ev) {
    if (ev.key === "Escape") {
      const had = !!this.focusRef;
      if (had) this.blur(false);
      return had;
    }
    const arrow = this.arrow(ev.key);
    if (arrow) {
      this.stepRelease(arrow);
      return true;
    }
    const move = KEYMAP[ev.key];
    if (!move) return false;
    if (move[0] === "sentence") this.stepSentence(move[1]);
    else this.stepUnit(move[1]);
    return true;
  };

  LsView.prototype.active = function () {
    if (!this.rows || !this.box.isConnected) return false;
    return !this.box.hidden && this.box.offsetParent !== null;
  };

  // Reiter, Links und Knöpfe außerhalb der Lesesicht behalten ihre eigenen Pfeiltasten (z. B. die Reiterleiste).
  const lfOwnKeys = function (view, target) {
    if (!target || !target.closest) return false;
    if (view.box.contains(target)) return false;
    return !!target.closest("[role=tab], [role=tablist], [role=menu], [role=listbox], [role=slider]");
  };

  const lfIgnored = function (view, ev) {
    if (lfModified(ev) || lfTyping(ev.target)) return true;
    return lfOwnKeys(view, ev.target) || !view.active();
  };

  const lfOnKey = function (ev) {
    const view = window.Lesesicht.current;
    if (!view || lfIgnored(view, ev)) return;
    if (view.onKey(ev)) ev.preventDefault();
  };

  document.addEventListener("keydown", lfOnKey);
  window.LesesichtFokus = { keys: KEYMAP };
}
