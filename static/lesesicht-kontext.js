/*
 * lesesicht-kontext.js — Inhalt des Aussagenfensters der Dokument-Lesesicht (Wunsch des Eigentümers vom 05.12.:
 * »den Aussagenkasten noch um Kontext anreichern«).
 *
 * Nur, was die Lesesicht ohnehin hat oder billig nachlädt: Wortlaut der Aussage im Fokus, Abschnittspfad aus der
 * Lesefolge (number_path, Titel wie die Überschriften), Lage (Release, Seite, Snippet k von K im Kapitel; »Aussage n
 * von m« steht in der Titelleiste), vorige und nächste Aussage (aus den gezeichneten Fenstern; fehlt das Fenster,
 * lädt es nach), Link auf die Seite im Original-PDF (document_url der Dokumentliste für genau dieses Release; das
 * Anbieterlogo setzt style.css an jeden Link auf autosar.org), Snippet-Seite, »Zitat kopieren«, die dem Snippet
 * zugeordneten Anforderungen (targets) und die im Wortlaut genannten Kennungen (beide auf spec/record.html, die
 * unbekannte Kennungen selbst benennt) und derselbe Wortlaut in anderen Releases. Fehlt ein Wert, steht ein kurzer
 * Hinweis mit verborgener, benannter Lücke (E7) am Ort. Der Wortlaut steht gekürzt (höchstens vier, neben der
 * Lesespalte drei, im Blatt zwei Zeilen; CSS), die Lage nach den Links, damit Abschnittspfad und Links ohne Rollen im
 * Fenster sichtbar sind; »Ganzen Wortlaut anzeigen« klappt ihn auf (Prüfung 05.12.). Fenster, Lage und Tastatur:
 * static/lesesicht-fenster.js.
 */
if (typeof window !== "undefined" && window.Lesesicht) {
  const LsView = window.Lesesicht.View;
  const lsPatch = window.Lesesicht.patch;
  const PREVIEW_MAX = 140;
  const MENTION_MAX = 12;
  const MENTION = /\b[A-Z][A-Za-z]{1,9}_[A-Za-z0-9]{1,24}_\d{3,6}\b/g;
  const PDF_ORIGIN = /^https:\/\/www\.autosar\.org\/fileadmin\/standards\//;

  const lxRef = function (ref) {
    return window.LesesichtKern.parseSentenceRef(ref);
  };

  const lxGap = function (kind) {
    const tpl = document.createElement("template");
    tpl.className = "gap-hidden";
    tpl.setAttribute("data-gap-kind", kind);
    return tpl;
  };

  const lxEnglish = function (el) {
    el.setAttribute("lang", "en");
    el.setAttribute("dir", "ltr");
    return el;
  };

  const lxShort = function (text) {
    const flat = window.LesesichtKern.sameKey(text);
    return flat.length > PREVIEW_MAX ? flat.slice(0, PREVIEW_MAX - 1) + "…" : flat;
  };

  const lxWithin = function (n, max) {
    return n >= 1 && n <= max;
  };

  // Anforderungskennungen im Wortlaut (»[SWS_CM_01002]«, »(RS_AP_00114)«), jede einmal, in Lesereihenfolge.
  const lxMentions = function (text) {
    const out = [];
    (String(text || "").match(MENTION) || []).forEach(function (id) { if (out.indexOf(id) < 0) out.push(id); });
    return out.slice(0, MENTION_MAX);
  };

  // ------------------------------------------------------------------ Fenster füllen
  LsView.prototype.renderBox = function () {
    const ref = lxRef(this.focusRef);
    const info = ref && this.units ? this.units[ref.unit] : null;
    this.aside.classList.toggle("is-open", !!info);
    this.winForce = false;
    this.winPeek = false;
    this.paintHelp();
    this.winBody.textContent = "";
    this.forgetSize();
    if (!info) return this.placeBox();
    this.winTitle.textContent = this.t("rd_sentence_of", { n: ref.n, m: info.ranges.length });
    this.boxQuote(ref);
    this.boxPath(info);
    this.boxLinks(ref, info);
    this.boxMeta(info);
    this.boxNeighbours(ref);
    this.boxRequirements(ref, info);
    this.boxReleases(ref, info);
    this.placeBox();
  };

  // Hilfe am Rand nur ohne Aussage im Fokus und nicht, solange ein Releasewechsel lädt (dann leuchtet der Pfeil).
  LsView.prototype.paintHelp = function () {
    this.help.hidden = this.aside.classList.contains("is-open") || !!this.relRun;
  };

  // Wortlaut gekürzt; der Knopf erscheint nur, wenn wirklich gekürzt ist (fitQuote misst beim Legen des Fensters).
  LsView.prototype.boxQuote = function (ref) {
    const self = this;
    this.quote = lxEnglish(this.add(this.winBody, "blockquote", "ve-rd-quote", this.sentenceText(ref)));
    this.quote.id = "ve-rd-quote";
    this.quoteMore = this.add(this.winBody, "button", "ve-rd-quote-more");
    this.quoteMore.type = "button";
    this.quoteMore.setAttribute("aria-controls", this.quote.id);
    this.quoteMore.hidden = true;
    this.quoteMore.addEventListener("click", function () { self.toggleQuote(); });
    this.paintQuote(false);
  };

  LsView.prototype.paintQuote = function (full) {
    this.quote.classList.toggle("is-full", full);
    this.quoteMore.textContent = this.t(full ? "req_less" : "req_more");
    this.quoteMore.setAttribute("aria-expanded", full ? "true" : "false");
  };

  LsView.prototype.toggleQuote = function () {
    this.paintQuote(!this.quote.classList.contains("is-full"));
    this.forgetSize();
    this.placeBox();
  };

  // Knopf nur bei gekürztem (oder aufgeklapptem) Wortlaut; known ist der schon gemessene Stand dieser Breite.
  LsView.prototype.fitQuote = function (known) {
    const quote = this.quote;
    if (!quote || !quote.isConnected) return false;
    const cut = typeof known === "boolean" ? known : quote.classList.contains("is-full") || quote.scrollHeight > quote.clientHeight + 1;
    this.quoteMore.hidden = !cut;
    return cut;
  };

  // Unterkante des Kerns (bis zu den Links); das Fenster sucht eine Lage, in der er ohne Rollen sichtbar ist.
  LsView.prototype.essentialEnd = function () {
    const links = this.winBody.querySelector(".ve-rd-ctx-links");
    return links ? links.getBoundingClientRect().bottom : 0;
  };

  LsView.prototype.gapNote = function (host, key, gap) {
    this.add(host, "span", "ve-rd-ctx-gap", this.t(key));
    host.appendChild(lxGap(gap));
  };

  // Abschnittspfad »8 Communication API specification › 8.1 C++ language binding › 8.1.1 API Header files«.
  LsView.prototype.sectionPath = function (row) {
    const ch = this.chapters ? this.chapters[this.chapter] : null;
    if (!row.np) return "";
    const parts = row.np.split(".");
    return parts.map(function (part, i) {
      const np = parts.slice(0, i + 1).join(".");
      const title = window.LesesichtKern.chapterTitle(this.rows, np, ch ? ch.known : null);
      return title ? np + " " + title : np;
    }, this).join(" › ");
  };

  LsView.prototype.boxPath = function (info) {
    const p = this.add(this.winBody, "p", "ve-rd-ctx-path");
    this.add(p, "span", "ve-rd-box-label", this.t("rd_ctx_section"));
    const path = this.sectionPath(info.row);
    const front = !info.row.np && this.chapters[this.chapter].key === "front";
    if (path) lxEnglish(this.add(p, "span", "", path));
    else if (front) this.add(p, "span", "", this.t("rd_front"));
    else this.gapNote(p, "rd_ctx_no_section", "reading:number_path");
  };

  // Lage nach den Links (die Seite nennt auch der PDF-Link), damit Pfad und Links oben im Fenster stehen.
  LsView.prototype.boxMeta = function (info) {
    const meta = this.add(this.winBody, "p", "ve-rd-box-meta", this.placeBits(info).join(" · "));
    if (info.page === null) meta.appendChild(lxGap("reading:page"));
  };

  LsView.prototype.placeBits = function (info) {
    const bits = [this.releaseLabel(this.release)];
    bits.push(info.page !== null ? this.t("rd_page", { page: info.page }) : this.t("rd_ctx_no_page"));
    const at = this.indexOf(info.row.id);
    if (at >= 0) bits.push(this.t("rd_ctx_unit_of", { k: at + 1, m: this.rows.length }));
    return bits;
  };

  // ------------------------------------------------------------------ Links und Zitat
  LsView.prototype.boxLinks = function (ref, info) {
    const self = this;
    const p = this.add(this.winBody, "p", "ve-rd-ctx-links");
    this.pdfLink(p, info);
    this.add(p, "a", "ve-rd-ctx-snip", this.t("rd_snippet_page")).href = "?tab=snip&sid=" + encodeURIComponent(ref.unit);
    const cite = this.add(p, "button", "ve-btn ve-rd-cite", this.t("rd_ctx_cite"));
    cite.type = "button";
    cite.addEventListener("click", function () { self.copyText(self.citation(ref, info), "rd_ctx_cited"); });
    this.add(this.winBody, "code", "ve-rd-id", ref.unit).setAttribute("dir", "ltr");
  };

  // Zeile der Dokumentliste für genau dieses Release (kein Rückfall auf ein anderes Release).
  LsView.prototype.releaseDoc = function () {
    const rel = this.release;
    return this.docRows().filter(function (d) { return d.release_folder === rel || d.release === rel; })[0] || null;
  };

  LsView.prototype.pdfHref = function (info) {
    const row = this.releaseDoc();
    const url = row && typeof row.document_url === "string" ? row.document_url : "";
    if (!PDF_ORIGIN.test(url)) return "";
    return url.split("#")[0] + (info.page !== null ? "#page=" + info.page : "");
  };

  LsView.prototype.pdfLink = function (host, info) {
    const href = this.pdfHref(info);
    if (!href) return this.gapNote(host, "rd_ctx_no_pdf", "reading:document_url");
    const label = info.page !== null ? this.t("rd_ctx_pdf", { page: info.page }) : this.t("rd_ctx_pdf_doc");
    const a = this.add(host, "a", "ve-rd-pdf", label);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  };

  // »Wortlaut« — Titel, Datei, Release, Seite, Abschnitt. Link der Lesesicht auf diese Aussage.
  LsView.prototype.citation = function (ref, info) {
    const row = this.releaseDoc();
    const path = this.sectionPath(info.row).split(" › ");
    const source = [row && row.title, row && row.file_name, this.releaseLabel(this.release),
      info.page !== null ? this.t("rd_page", { page: info.page }) : "", path[path.length - 1]].filter(Boolean);
    const quote = "“" + window.LesesichtKern.sameKey(this.sentenceText(ref)) + "”";
    return quote + " — " + source.join(", ") + ". " + window.location.href;
  };

  // ------------------------------------------------------------------ Vorige und nächste Aussage
  LsView.prototype.boxNeighbours = function (ref) {
    this.fillNeighbours(ref, this.add(this.winBody, "div", "ve-rd-ctx-nbs"));
  };

  LsView.prototype.fillNeighbours = function (ref, box) {
    box.textContent = "";
    [-1, 1].forEach(function (dir) { this.neighbourItem(box, ref, dir); }, this);
  };

  // Nachbar im Kapitel: in derselben Einheit, sonst die erste bzw. letzte Aussage der nächsten Einheit mit Text;
  // {pending: w}, solange das Fenster w fehlt.
  LsView.prototype.adjacentRef = function (ref, dir) {
    const info = this.units[ref.unit];
    const n = ref.n + dir;
    if (info && lxWithin(n, info.ranges.length)) return { ref: ref.unit + "~" + n };
    for (let i = this.indexOf(ref.unit) + dir; i >= 0 && i < this.slots.length; i += dir) {
      const hit = this.refInSlot(i, dir > 0 ? "first" : "last");
      if (hit.pending !== undefined || hit.ref) return hit;
    }
    return {};
  };

  LsView.prototype.neighbourItem = function (box, ref, dir) {
    const hit = this.adjacentRef(ref, dir);
    const label = this.t(dir < 0 ? "rd_ctx_prev" : "rd_ctx_next");
    if (hit.pending !== undefined) return this.awaitWindow(box, ref, hit.pending, label);
    if (!hit.ref) return this.add(box, "p", "ve-rd-ctx-edge", this.t(dir < 0 ? "rd_ctx_first" : "rd_ctx_last"));
    const a = this.add(box, "a", "ve-rd-ctx-nb");
    a.href = this.ctx.href({ hs: hit.ref });
    a.setAttribute("data-rd-hs", hit.ref);
    this.add(a, "span", "ve-rd-box-label", label);
    lxEnglish(this.add(a, "span", "ve-rd-ctx-text", lxShort(this.sentenceText(lxRef(hit.ref)))));
  };

  // Fenster der Nachbareinheit fehlt noch: kurz »…«, nach dem Laden neu füllen, solange die Aussage im Fokus bleibt.
  LsView.prototype.awaitWindow = function (box, ref, w, label) {
    const self = this;
    const want = this.focusRef;
    const stale = function () { return self.focusRef !== want || !box.isConnected; };
    this.add(box, "p", "ve-rd-ctx-edge", label + " \u2026");
    if (box.getAttribute("data-wait")) return;
    box.setAttribute("data-wait", "1");
    this.loadWindow(w).then(function (done) {
      box.removeAttribute("data-wait");
      if (!done || stale()) return;
      self.fillNeighbours(ref, box);
      self.forgetSize();
      self.placeBox();
    });
  };

  // ------------------------------------------------------------------ Anforderungen und Releases
  LsView.prototype.boxRequirements = function (ref, info) {
    const own = window.LesesichtKern.requirementsOf(info.entry, this.release);
    const named = lxMentions(this.sentenceText(ref)).filter(function (id) { return own.indexOf(id) < 0; });
    this.idList("ve-rd-box-reqs", "rd_box_reqs", own);
    this.idList("ve-rd-ctx-named", "rd_ctx_mentioned", named);
  };

  LsView.prototype.idList = function (cls, key, ids) {
    if (!ids.length) return;
    const p = this.add(this.winBody, "p", cls);
    this.add(p, "span", "ve-rd-box-label", this.t(key));
    const release = encodeURIComponent(this.releaseLabel(this.release));
    ids.forEach(function (id) {
      const a = this.add(p, "a", "", id);
      a.href = "spec/record.html?id=" + encodeURIComponent(id) + "&release=" + release;
      a.setAttribute("dir", "ltr");
    }, this);
  };

  LsView.prototype.otherReleases = function (info) {
    const own = this.release;
    const available = this.available || [];
    const rels = Array.isArray(info.entry.releases) ? info.entry.releases : [];
    return this.orderedReleases(rels.filter(function (r) { return r !== own && available.indexOf(r) >= 0; }));
  };

  LsView.prototype.boxReleases = function (ref, info) {
    const rels = this.otherReleases(info);
    if (!rels.length) return;
    const p = this.add(this.winBody, "p", "ve-rd-box-rels");
    this.add(p, "span", "ve-rd-box-label", this.t("rd_box_releases"));
    rels.forEach(function (rel) {
      const a = this.add(p, "a", "", this.releaseLabel(rel));
      a.href = this.ctx.href(lsPatch({ hr: rel, hn: ref.unit, hs: ref.unit + "~" + ref.n }));
      a.setAttribute("data-rd-rel", rel);
    }, this);
  };

  window.LesesichtKontext = { preview: PREVIEW_MAX, mentions: lxMentions };
}
