/*
 * lesesicht.js — Dokument-Lesesicht im Reiter Dokumente des Versions-Explorers (Feedback 03.12.): Laden und Zeichnen.
 *
 * Ein Kapitel (Maxi) je Ansicht: seine Einheiten nacheinander in der Leseordnung des Originals, ohne Kopf- und
 * Fußzeilen (Fachkonzept »Snippets als Einheit« §1.1 Nr. 5, §1.3, E14, §11.2). Jede Aussage ist einzeln markierbar
 * (deterministische Zerlegung der Anzeige, LesesichtKern.displayRanges: Sätze, Listenpunkte, Tabellenzeilen); die
 * angefragte Anforderung (hq) ist hervorgehoben und in den Blick gerollt. Tabellen erscheinen als Raster, sobald die
 * Einheit ihre Zeilenwechsel trägt (rb aus s7.frozen_packs); ohne rb bleibt der Text mit Spaltentrennern. Fokus,
 * Leiste und Tastatur stehen in static/lesesicht-fokus.js, das Fenster zur Aussage im Fokus in
 * static/lesesicht-fenster.js (Lage, Andocken) und static/lesesicht-kontext.js (Inhalt), die Pfeile zum
 * Nachbar-Release an der Aussage im Fokus in static/lesesicht-nachbar.js.
 *
 * Daten: nur die veröffentlichte Familie versions/einheiten (Lesefolge <stamm>/~lesefolge/<release> und Einträge
 * <stamm>/<p:05d>/<id> über static/wortlaut.js). Die Einheiten laden in Fenstern von WINDOW Zeilen nach, sobald
 * sie sich dem Sichtbereich nähern. Zeilen ohne Seite p (Bestand vor s7.frozen_packs mit p) findet die Ansicht über
 * das Präfix des Dokuments. Lücken stehen als verborgene, benannte Marken (E7) am Ort; sichtbar bleibt ein
 * kurzer Hinweis, nie »Daten fehlen«.
 *
 * Schnittstelle: window.Lesesicht.mount(box, ctx). versions-explorer.js lädt lesesicht-kern.js, diese Datei,
 * lesesicht-fokus.js, lesesicht-kontext.js und lesesicht-fenster.js erst im Reiter Dokumente und übergibt ctx: root,
 * t(key, vars), docs(), get() → {rd, hr, rc, hn, hq, hs, hz}, set(patch, push), href(patch), list(), sortReleases(list).
 * Ein Block statt einer Fabrikfunktion: nichts außer window.Lesesicht landet im globalen Raum.
 */
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const WINDOW = 40;
  const LEAD = "1200px 0px";
  const CLEAR = { rc: "", hn: "", hq: "", hs: "", hz: "" };

  const lsNode = function (tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = String(text);
    return el;
  };

  const lsGap = function (kind) {
    const tpl = document.createElement("template");
    tpl.className = "gap-hidden";
    tpl.setAttribute("data-gap-kind", kind);
    return tpl;
  };

  // Oberflächentext im Artikel (Hinweise, Beschriftungen, Seitenzahl): Sprache und Richtung der Seite, nicht die des
  // englischen Originals. Dokumenttext (Überschriften, Wortlaut) trägt lang="en" dir="ltr" selbst.
  const lsUi = function (el) {
    const root = document.documentElement;
    el.setAttribute("lang", root.getAttribute("lang") || "");
    el.setAttribute("dir", root.getAttribute("dir") || "auto");
    return el;
  };

  const lsEnglish = function (el) {
    el.setAttribute("lang", "en");
    el.setAttribute("dir", "ltr");
    return el;
  };

  const lsPatch = function (extra) {
    return Object.assign({}, CLEAR, extra || {});
  };

  // ------------------------------------------------------------------ Daten
  const LsData = function (ctx, stem) {
    this.ctx = ctx; this.stem = stem;
    this.page = window.Wortlaut.page(ctx.root); this.family = window.Wortlaut.family(this.page, "einheiten");
    this.raw = null; this.rawLf = {}; this.rows = {}; this.keyMap = null;
  };

  // Alle Lesefolgen des Dokuments liegen nebeneinander im letzten Paket des Stamms: ein Abruf.
  LsData.prototype.releases = function () {
    const prefix = this.stem + "/~lesefolge/";
    if (!this.raw) {
      this.raw = this.family.prefixText(prefix).then(function (hits) {
        const out = {};
        hits.forEach(function (hit) { out[hit[0].slice(prefix.length)] = hit[1]; });
        return out;
      });
    }
    return this.raw;
  };

  LsData.prototype.resolve = function (all, release) {
    const key = this.stem + "/~lesefolge/" + release;
    if (!Object.prototype.hasOwnProperty.call(all, release)) throw new Error("Lücke: " + key);
    return window.Wortlaut.resolveUnit(JSON.parse(all[release]), this.family, key);
  };

  // Aufgelöste Lesefolge einschließlich trace-Zeilen (braucht static/lesesicht-kette.js für die Prüfsummen).
  LsData.prototype.rawLesefolge = function (release) {
    const self = this;
    if (!this.rawLf[release]) (this.rawLf[release] = this.releases().then(function (all) { return self.resolve(all, release); })).catch(function () { delete self.rawLf[release]; });
    return this.rawLf[release];
  };

  LsData.prototype.lesefolge = function (release) {
    const rows = this.rows;
    if (!rows[release]) {
      (rows[release] = this.rawLesefolge(release).then(function (entry) { return window.LesesichtKern.readingRows(entry); }))
        .catch(function () { delete rows[release]; });
    }
    return rows[release];
  };

  // Schlüssel ohne p: einmal je Dokument über das Präfix (alle Pakete des Stamms).
  LsData.prototype.fallbackKeys = function () {
    if (!this.keyMap) {
      this.keyMap = this.family.prefixText(this.stem + "/").then(function (hits) {
        const map = {};
        hits.forEach(function (hit) {
          const parts = hit[0].split("/");
          if (parts.length === 3) map[parts[2]] = hit[0];
        });
        return map;
      });
    }
    return this.keyMap;
  };

  LsData.prototype.keyFor = function (row) {
    const key = window.LesesichtKern.unitKey(window.BundleKeys, this.stem, row);
    if (key) return Promise.resolve(key);
    return this.fallbackKeys().then(function (map) { return map[row.id] || null; });
  };

  LsData.prototype.unit = function (row) {
    const self = this;
    return this.keyFor(row).then(function (key) {
      if (!key) return { gap: "reading:unit_key" };
      return window.Wortlaut.unitDetail({ key: key, id: row.id, root: self.ctx.root }, self.page);
    // network: Abruf ohne Antwort (kshard.js); für die Suche im Nachbar-Release kein »nicht vorhanden«.
    }).catch(function (e) { return { gap: "reading:unit " + ((e && e.gap) || "fetch"), network: !!(e && e.network) }; });
  };

  // ------------------------------------------------------------------ Ansicht
  const LsView = function (box, ctx) {
    this.box = box;
    this.ctx = ctx;
    this.data = null;
    this.token = 0;
    this.release = "";
    this.chapter = -1;
    this.rows = null;
    this.focusRef = "";
    this.build();
  };

  LsView.prototype.t = function (key, vars) {
    return this.ctx.t(key, vars);
  };

  LsView.prototype.add = function (parent, tag, cls, text) {
    return parent.appendChild(lsNode(tag, cls, text));
  };

  LsView.prototype.build = function () {
    this.box.textContent = "";
    const root = this.add(this.box, "section", "ve-rd");
    root.setAttribute("aria-labelledby", "ve-rd-title");
    this.crumb = this.add(root, "nav", "ve-rd-crumb");
    this.title = this.add(root, "h2", "ve-rd-title");
    this.title.id = "ve-rd-title";
    this.meta = this.add(root, "p", "ve-rd-meta");
    this.bar = this.add(root, "div", "ve-rd-bar");
    this.bar.setAttribute("role", "group");
    this.bar.setAttribute("aria-label", this.t("rd_nav_label"));
    this.add(root, "p", "ve-rd-keys", this.t("rd_keys"));
    this.status = this.add(root, "p", "ve-rd-status");
    this.status.setAttribute("role", "status");
    this.buildLayout(root);
    this.buildBar();
    this.buildAnnounce(root);
    if (this.buildNeighbours) this.buildNeighbours();
    this.buildWindow();
  };

  LsView.prototype.buildLayout = function (root) {
    const self = this;
    const layout = this.add(root, "div", "ve-rd-layout");
    this.doc = this.add(layout, "article", "ve-rd-doc");
    this.doc.setAttribute("dir", "ltr");
    this.doc.setAttribute("tabindex", "0");
    this.doc.setAttribute("aria-label", this.t("rd_doc_label"));
    this.aside = this.add(layout, "aside", "ve-rd-box");  // Fenster zur Aussage: buildWindow, lesesicht-fenster.js
    this.doc.addEventListener("click", function (ev) { self.onDocClick(ev); });
    this.box.addEventListener("click", function (ev) { self.onNavClick(ev); });
  };

  LsView.prototype.field = function (label, cls) {
    const wrap = this.add(this.bar, "label", "ve-rd-field " + (cls || ""));
    this.add(wrap, "span", "", label);
    return this.add(wrap, "select");
  };

  LsView.prototype.stepLink = function (dir, text) {
    const link = this.add(this.bar, "a", "ve-btn ve-rd-step", text);
    link.setAttribute("data-rd-step", String(dir));
    return link;
  };

  LsView.prototype.buildBar = function () {
    const self = this;
    this.relSelect = this.field(this.t("rd_release"), "");
    this.chapSelect = this.field(this.t("rd_chapter"), "ve-rd-field-chap");
    this.prevLink = this.stepLink(-1, "‹ " + this.t("rd_prev"));
    this.nextLink = this.stepLink(1, this.t("rd_next") + " ›");
    this.copyBtn = this.add(this.bar, "button", "ve-btn ve-rd-copy", this.t("rd_copy"));
    this.copyBtn.type = "button";
    // Nach der Wahl geht der Tastaturfokus in den Text: sonst blättern ↑/↓ weiter im Auswahlfeld.
    this.relSelect.addEventListener("change", function () {
      const ch = self.chapters ? self.chapters[self.chapter] : null;
      self.go(lsPatch({ hr: self.relSelect.value, rc: ch ? ch.key : "" }), true);
      self.doc.focus({ preventScroll: true });
    });
    this.chapSelect.addEventListener("change", function () {
      self.go(lsPatch({ rc: self.chapSelect.value }), true);
      self.doc.focus({ preventScroll: true });
    });
    this.copyBtn.addEventListener("click", function () { self.copyLink(); });
  };

  LsView.prototype.say = function (text) {
    this.status.textContent = text || "";
  };

  // Neuer Zustand; das Versprechen endet, wenn Release und Kapitel gezeichnet und das Ziel fokussiert ist.
  LsView.prototype.go = function (patch, push) {
    this.ctx.set(patch, push);
    return this.sync();
  };

  LsView.prototype.stemOf = function (doc) {
    try { return window.BundleKeys.canonicalDoc(doc.file_name); } catch (e) { return ""; }
  };

  // Zeilen der Dokumentliste zum Stamm; bei »<Stamm>@AUTOSAR-AP« nur die Zeilen dieser Plattform.
  LsView.prototype.docRows = function () {
    const self = this;
    const stem = this.data ? this.data.stem : "";
    return this.ctx.docs().filter(function (d) {
      return !!d && typeof d.file_name === "string" && window.LesesichtKern.stemMatches(self.stemOf(d), d.platform, stem);
    });
  };

  // Ersatzstamm, wenn rd keine Lesefolge hat: mit Suffix der Stamm davor, ohne Suffix der Stamm mit dem Ordner der
  // Plattform des Dokuments im Release hr (Titel der Dokumentliste und Dokumentkästen verlinken den Stamm ohne Suffix).
  LsView.prototype.altStem = function (st) {
    const self = this;
    if (st.rd.indexOf("@") >= 0) return st.rd.split("@")[0];
    const rows = this.ctx.docs().filter(function (d) { return !!d && typeof d.file_name === "string" && self.stemOf(d) === st.rd; });
    const row = rows.filter(function (d) { return d.release_folder === st.hr || d.release === st.hr; })[0] || rows[0];
    const dir = row ? window.LesesichtKern.platformDir(row.platform) : "";
    return dir ? st.rd + "@" + dir : "";
  };

  LsView.prototype.docRow = function (release) {
    const rows = this.docRows();
    return rows.filter(function (d) { return (d.release_folder || d.release) === release; })[0] || rows[0] || null;
  };

  LsView.prototype.releaseLabel = function (release) {
    const row = this.docRows().filter(function (d) { return d.release_folder === release; })[0];
    return row && row.release ? row.release : release;
  };

  LsView.prototype.orderedReleases = function (available) {
    const self = this;
    const labels = available.map(function (r) { return self.releaseLabel(r); });
    return this.ctx.sortReleases(labels.slice()).map(function (label) { return available[labels.indexOf(label)]; });
  };

  // ------------------------------------------------------------------ Laden
  // Jeder neue Zustand außer dem eines laufenden Releasewechsels löst diesen ab (dropSwitch, lesesicht-fokus.js).
  LsView.prototype.sync = function (noAlt) {
    const self = this;
    const st = this.ctx.get();
    const token = ++this.token;
    if (this.dropSwitch) this.dropSwitch();
    if (!this.data || this.data.stem !== st.rd) this.reset(st.rd);
    return this.data.releases().then(function (lists) {
      if (token !== self.token) return null;
      const alt = Object.keys(lists).length || noAlt ? "" : self.altStem(st);
      if (!alt) return self.pickRelease(st, Object.keys(lists), token);
      self.ctx.set({ rd: alt }, false);
      return self.sync(true);
    }).catch(function () {
      if (token === self.token) self.showNote("rd_unavailable", {}, "reading:lesefolge");
    });
  };

  LsView.prototype.reset = function (stem) {
    this.data = new LsData(this.ctx, stem);
    this.release = "";
    this.chapter = -1;
    this.rows = null;
    this.doc.textContent = "";
    this.renderHead();
    this.say(this.t("rd_loading"));
  };

  LsView.prototype.pickRelease = function (st, available, token) {
    const self = this;
    if (!available.length) return this.showNote("rd_unavailable", {}, "reading:lesefolge " + this.data.stem);
    this.available = this.orderedReleases(available);
    let rel = window.LesesichtKern.resolveRelease(st.hr, available, this.docRows());
    if (st.hr && !rel) return this.showNote("rd_no_release", { rel: st.hr }, "reading:lesefolge " + st.hr);
    rel = rel || this.available[this.available.length - 1];
    if (rel !== st.hr) this.ctx.set({ hr: rel }, false);
    return this.data.lesefolge(rel).then(function (rows) {
      if (token === self.token) return self.showRelease(rel, rows, self.ctx.get());
    });
  };

  LsView.prototype.renderHead = function () {
    const row = this.docRow(this.ctx.get().hr);
    this.crumb.textContent = "";
    const back = this.add(this.crumb, "a", "", this.t("rd_back"));
    back.href = this.ctx.href(lsPatch({ rd: "", hr: "" }));
    back.setAttribute("data-rd-list", "1");
    this.title.textContent = row && row.title ? row.title : this.data.stem;
    this.meta.textContent = "";
    const code = this.add(this.meta, "code", "", row && row.file_name ? row.file_name : this.data.stem);
    code.setAttribute("dir", "ltr");
    const bits = row ? [row.platform, row.doc_type].filter(Boolean) : [];
    if (bits.length) this.meta.appendChild(document.createTextNode(" · " + bits.join(" · ")));
  };

  LsView.prototype.showNote = function (key, vars, gap) {
    this.fillReleases(this.release);
    this.rows = null;
    this.doc.textContent = "";
    lsUi(this.add(this.doc, "p", "ve-rd-note", this.t(key, vars)));
    this.doc.appendChild(lsGap(gap));
    this.say("");
    return null;
  };

  // Auswahlfelder der Leiste (fillReleases, fillChapters) und Kapitellinks: lesesicht-fokus.js. Das Versprechen endet,
  // wenn das Ziel gezeichnet ist (applyTarget meldet Fehler beim Zeichnen selbst, sync zeigt dann kein rd_unavailable).
  LsView.prototype.showRelease = function (rel, rows, st) {
    if (rel !== this.release) this.enterRelease(rel, rows);
    const at = this.locateState(st);
    if (at.index !== this.chapter) this.renderChapter(at.index, !!(at.focus || at.target || st.hs));
    this.say(st.hn && !at.target ? this.t("rd_unit_absent") : "");
    const here = function (loc) { return loc && loc.chapter === at.index ? loc : null; };
    return this.applyTarget(here(at.target), here(at.focus), st);
  };

  LsView.prototype.enterRelease = function (rel, rows) {
    this.release = rel;
    this.chapters = window.LesesichtKern.chapters(rows);
    this.chapter = -1;
    this.renderHead();
    this.fillReleases(rel);
  };

  // Lage der Aussage im Fokus (hs) und der angefragten Einheit (hn); das Kapitel folgt hs, sonst hn, sonst rc.
  LsView.prototype.locateState = function (st) {
    const K = window.LesesichtKern;
    const ref = K.parseSentenceRef(st.hs);
    const focus = ref ? K.locate(this.chapters, ref.unit) : null;
    const target = st.hn ? K.locate(this.chapters, st.hn) : null;
    const pick = focus || target;
    const asked = K.chapterIndex(this.chapters, st.rc);
    return { focus: focus, target: target, index: pick ? pick.chapter : (asked >= 0 ? asked : K.contentChapter(this.chapters)) };
  };

  // ------------------------------------------------------------------ Kapitel (Kapitellinks: lesesicht-fokus.js)
  // Mit Ziel (hn, hs) beobachtet die Ansicht die Platzhalter erst nach dem Rollen (applyTarget): sonst lädt auch das
  // erste Fenster, das vor dem Rollen kurz im Blick ist.
  LsView.prototype.renderChapter = function (index, later) {
    const ch = this.chapters[index];
    this.chapter = index;
    this.rows = ch.rows;
    this.windows = {};
    this.units = {};
    this.focusRef = "";
    if (this.ctx.get().rc !== ch.key) this.ctx.set({ rc: ch.key }, false);
    this.fillChapters();
    this.updateSteps();
    this.doc.textContent = "";
    this.slots = this.paintSkeleton(ch);
    if (this.observer) this.observer.disconnect();
    this.observer = null;
    if (!later) this.observe();
    this.renderBox();
  };

  // Gerüst: alle Überschriften und je Einheit ein Platzhalter; der Text kommt mit dem Fenster.
  LsView.prototype.paintSkeleton = function (ch) {
    const heads = window.LesesichtKern.headings(ch.rows, ch.key, ch.known);
    const slots = [];
    let h = 0;
    for (let i = 0; i < ch.rows.length; i++) {
      for (; h < heads.length && heads[h].index === i; h++) this.doc.appendChild(this.headingNode(heads[h]));
      slots.push(this.doc.appendChild(this.slotNode(ch.rows[i], i)));
    }
    return slots;
  };

  LsView.prototype.headingNode = function (head) {
    const el = lsEnglish(lsNode("h" + Math.min(6, head.depth + 2), "ve-rd-h ve-rd-h" + head.depth));
    this.add(el, "span", "ve-rd-np", head.np);
    if (head.title) el.appendChild(document.createTextNode(" " + head.title));
    return el;
  };

  LsView.prototype.slotNode = function (row, i) {
    const slot = lsNode("div", "ve-rd-unit is-pending ve-rd-k-" + row.kind.replace(/[^a-z]/g, ""));
    slot.setAttribute("data-id", row.id);
    slot.setAttribute("data-i", String(i));
    this.add(slot, "span", "ve-rd-wait", "…");
    return slot;
  };

  LsView.prototype.observe = function () {
    const self = this;
    if (this.observer) this.observer.disconnect();
    if (typeof IntersectionObserver !== "function") {
      for (let w = 0; w * WINDOW < this.rows.length; w++) this.loadWindow(w);
      return;
    }
    this.observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) self.loadWindow(Math.floor(Number(entry.target.getAttribute("data-i")) / WINDOW));
      });
    }, { root: null, rootMargin: LEAD, threshold: 0 });
    this.slots.forEach(function (slot) { self.observer.observe(slot); });
  };

  LsView.prototype.loadWindow = function (w) {
    const self = this;
    if (w < 0 || w * WINDOW >= this.rows.length) return Promise.resolve(false);
    if (!this.windows[w]) {
      const slots = this.slots;
      const rows = this.rows.slice(w * WINDOW, (w + 1) * WINDOW);
      this.windows[w] = Promise.all(rows.map(function (row) { return self.data.unit(row); })).then(function (results) {
        if (slots !== self.slots) return false;
        self.paintWindow(w, rows, results);
        return true;
      });
    }
    return this.windows[w];
  };

  // Oberste sichtbare Einheit vor und nach dem Zeichnen: hält die Lage, wenn ein Fenster darüber Text bekommt
  // (Browser ohne eigene Scrollverankerung).
  LsView.prototype.anchor = function () {
    const slot = this.slots.filter(function (s) { return s.getBoundingClientRect().bottom > 0; })[0];
    return slot ? { slot: slot, top: slot.getBoundingClientRect().top } : null;
  };

  LsView.prototype.keepAnchor = function (anchor, w) {
    if (!anchor || Number(anchor.slot.getAttribute("data-i")) < (w + 1) * WINDOW) return;
    const delta = anchor.slot.getBoundingClientRect().top - anchor.top;
    if (delta) window.scrollBy(0, delta);
  };

  LsView.prototype.paintWindow = function (w, rows, results) {
    const self = this;
    const anchor = this.anchor();
    rows.forEach(function (row, j) {
      const slot = self.slots[w * WINDOW + j];
      if (self.observer) self.observer.unobserve(slot);
      self.paintUnit(slot, row, results[j]);
    });
    this.keepAnchor(anchor, w);
    this.markPages();
    this.restoreFocus();
  };

  // ------------------------------------------------------------------ Einheiten
  LsView.prototype.paintUnit = function (slot, row, result) {
    slot.classList.remove("is-pending");
    slot.textContent = "";
    if (!result || !result.entry) {
      lsUi(this.add(slot, "p", "ve-rd-missing", this.t("rd_unit_missing")));
      slot.appendChild(lsGap((result && result.gap) || "reading:unit"));
      return;
    }
    const K = window.LesesichtKern;
    const text = this.shownText(result.entry, this.release);
    const isTarget = row.id === this.ctx.get().hn;
    const req = isTarget ? K.requirementSpan(text, this.ctx.get().hq) : null;
    const info = { entry: result.entry, text: text, ranges: K.displayRanges(text), row: row };
    info.page = K.unitPage(result.entry, this.release);
    this.units[row.id] = info;
    lsUi(this.add(slot, "span", "ve-rd-page")).hidden = true;
    const body = slot.appendChild(this.bodyNode(row, result.entry));
    this.fillText(body.querySelector("[data-rd-text]") || body, info, req);
    if (isTarget) this.markTarget(slot, req);
  };

  // Wortlaut im Release mit den Zeilenwechseln der Tabellenzeilen (rb); dieselbe Länge wie der gespeicherte Text.
  LsView.prototype.shownText = function (entry, release) {
    const K = window.LesesichtKern;
    const text = K.textFor(entry, release, window.Wortlaut.unitText);
    return K.withRowBreaks(text, K.rowBreaksFor(entry, text));
  };

  LsView.prototype.bodyNode = function (row, entry) {
    if (row.kind === "figure") return this.figureNode(entry);
    if (row.kind !== "table") return lsEnglish(lsNode("p", row.kind === "footnote" ? "ve-rd-text ve-rd-fn" : "ve-rd-text"));
    const table = lsNode("div", "ve-rd-table");
    table.setAttribute("role", "group");
    table.setAttribute("aria-label", this.t("rd_kind_table"));
    lsUi(this.add(table, "span", "ve-rd-kind", this.t("rd_kind_table"))).setAttribute("aria-hidden", "true");
    lsEnglish(this.add(table, "p", "ve-rd-text")).setAttribute("data-rd-text", "1");
    return table;
  };

  // Schaubild: Bilddaten sind geschützt (figure-images.js); die Lesefolge nennt nur die Beschriftung. Der Link
  // sucht das Schaubild im Reiter Schaubilder. Platzhalter schraffiert (versions-explorer.css); Tooltip (07.12.): KI-Beschreibung
  // (eigene oder über fig die des Katalogschaubilds, figureTipFor), sonst »KI-Beschreibung fehlt« mit benannter Lücke.
  // Per Tastatur und Touch (Prüfung 07.12.): Platzhalter fokussierbar, Feld .ve-rd-figdesc (lesesicht-schaubild.js figureTip).
  LsView.prototype.figureNode = function (entry) {
    const fig = lsNode("figure", "ve-rd-fig");
    const ph = lsUi(this.add(fig, "div", "ve-rd-figph"));
    [["ve-rd-kind", "rd_kind_figure"], ["ve-rd-figtip", "rd_figure_hint"]].forEach((s) => this.add(ph, "span", s[0], this.t(s[1])));
    if (this.figureTip) this.figureTip(ph, lsUi(this.add(fig, "div", "ve-rd-figdesc")), entry, () => ph.appendChild(lsGap("reading:figure_description")));
    lsEnglish(this.add(fig, "figcaption", "ve-rd-text")).setAttribute("data-rd-text", "1");
    const caption = window.Wortlaut.unitText(entry).replace(/^Figure\s+[\w.\-]+:\s*/, "");
    if (caption) lsUi(this.add(fig, "a", "ve-rd-figlink", this.t("rd_figure_search"))).href = "?tab=fig&fq=" + encodeURIComponent(caption);
    return fig;
  };

  // Text als Stücke der Aussagen; » | « der Tabellenzeilen als Trennlinie, eine Tabelle mit Zeilenwechseln als Raster.
  // Datentext nur über textContent.
  LsView.prototype.fillText = function (host, info, req) {
    const self = this;
    const pieces = window.LesesichtKern.pieces(info.text, info.ranges, req);
    const rows = info.text.indexOf("\n") >= 0;
    if (info.row.kind === "table" && rows) return this.fillGrid(host, info.row.id, pieces);
    const cells = info.row.kind === "table" || (rows && info.text.indexOf(" | ") >= 0);
    pieces.forEach(function (piece) { self.appendText(self.pieceHost(host, info.row.id, piece), piece.text, cells); });
    // Code im Text (static/spec-code.js): Monospace und Einrückung, Text und Satzspannen bleiben gleich
    if (!cells && window.SpecCode) window.SpecCode.decorate(host);
  };

  // Raster: Zeilen an »\n«, Zellen an » | «; jedes Stück einer Aussage bleibt ein eigenes Element in seiner Zelle.
  LsView.prototype.fillGrid = function (host, id, pieces) {
    const self = this;
    const wrap = host.parentNode.insertBefore(lsNode("div", "ve-rd-gridwrap"), host);
    const grid = { body: this.add(this.add(wrap, "table", "ve-rd-grid"), "tbody"), tr: null, td: null };
    host.remove();
    pieces.forEach(function (piece) {
      piece.text.split(/(\n| \| )/).forEach(function (part) { self.gridPart(grid, id, piece, part); });
    });
    this.gridSpan(grid.body);
  };

  // Kürzere Zeilen (»Class | Name« neben »Attribute | Type | Mult. | Kind | Note«): letzte Zelle über den Rest.
  LsView.prototype.gridSpan = function (body) {
    const width = Math.max.apply(null, Array.prototype.map.call(body.rows, function (tr) { return tr.cells.length; }).concat([1]));
    Array.prototype.forEach.call(body.rows, function (tr) {
      if (tr.cells.length < width) tr.cells[tr.cells.length - 1].colSpan = width - tr.cells.length + 1;
    });
  };

  LsView.prototype.gridCell = function (grid) {
    grid.td = lsEnglish(this.add(grid.tr, "td"));
    return grid.td;
  };

  LsView.prototype.gridPart = function (grid, id, piece, part) {
    if (part === "\n") {
      grid.tr = null;
      return;
    }
    const sep = part === " | ";
    if (!grid.tr) {
      if (!sep && !/\S/.test(part)) return;
      grid.tr = this.add(grid.body, "tr");
      grid.td = null;
    }
    if (!grid.td) this.gridCell(grid);
    if (sep) this.gridCell(grid);
    else if (part) this.pieceHost(grid.td, id, piece).appendChild(document.createTextNode(part));
  };

  LsView.prototype.pieceHost = function (host, id, piece) {
    if (piece.s < 0 && !piece.req) return host;
    const span = this.add(host, "span", piece.s >= 0 ? "ve-rd-s" : "ve-rd-gap");
    if (piece.s >= 0) span.setAttribute("data-s", id + "~" + (piece.s + 1));
    if (piece.req) span.classList.add("ve-rd-req");
    return span;
  };

  LsView.prototype.appendText = function (host, text, table) {
    const parts = table ? text.split(" | ") : [text];
    parts.forEach(function (part, i) {
      if (i) host.appendChild(lsNode("span", "ve-rd-sep", " │ ")).setAttribute("aria-hidden", "true");
      host.appendChild(document.createTextNode(part));
    });
  };

  // Angefragte Einheit: Rahmen; ohne Marke »[ID]« im Text die ganze Einheit, mit verborgener Lücke.
  LsView.prototype.markTarget = function (slot, req) {
    slot.classList.add("is-target");
    if (req || !this.ctx.get().hq) return;
    slot.classList.add("ve-rd-req-unit");
    slot.appendChild(lsGap("reading:hq_mark"));
  };

  // Seitenzahl am Rand, wenn sie sich gegenüber der vorigen geladenen Einheit ändert (nur belegte Seiten).
  LsView.prototype.markPages = function () {
    const self = this;
    let last = null;
    this.slots.forEach(function (slot) {
      const info = self.units[slot.getAttribute("data-id")];
      const mark = slot.querySelector(".ve-rd-page");
      if (!info || !mark) return;
      mark.hidden = info.page === null || info.page === last;
      if (!mark.hidden) mark.textContent = self.t("rd_page", { page: info.page });
      if (info.page !== null) last = info.page;
    });
  };

  window.Lesesicht = {
    WINDOW: WINDOW,
    // Bis zu dieser Breite ist das Fenster zur Aussage ein Blatt am unteren bzw. oberen Rand (lesesicht-fenster.js).
    SHEET: "(max-width: 640px)",
    View: LsView, Data: LsData, patch: lsPatch, current: null,
    mount: function (box, ctx) {
      let view = window.Lesesicht.current;
      if (!view || view.box !== box) view = window.Lesesicht.current = new LsView(box, ctx);
      view.ctx = ctx;
      view.sync();
      return view;
    }
  };
}
