/*
 * changeset-view-dom.js — Daten und Fassungsdarstellung der Änderungsansicht (K-ABLG-17); window.ChangesetDom.
 *
 * Store liest die Familie versions/changesets (KShard) und den Wortlaut aus versions/einheiten (Lesefolge und Einheiten
 * über static/wortlaut.js, wie die Lesesicht). VersionDom zeichnet eine Fassung in Lesereihenfolge: Überschriften aus
 * der Lesefolge, je Einheit ein Platz, Rückverfolgungszeilen als Zeile ihrer Tabelle; der Text kommt fensterweise,
 * sobald ein Fenster sich dem Sichtbereich nähert. Daten sind Daten: Text nur über Textknoten, nie über innerHTML.
 * Wortmarken (mark, Einfügebalken) setzt applyWords über Ranges wie die frühere Paarseite.
 */
if (typeof window !== "undefined" && typeof document !== "undefined") {
  const cdWindow = 40;
  const cdKern = function () { return window.ChangesetKern; };

  const cdNode = function (tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = String(text);
    return el;
  };

  const cdAdd = function (parent, tag, cls, text) {
    return parent.appendChild(cdNode(tag, cls, text));
  };

  const cdSpace = function (parent) {
    parent.appendChild(document.createTextNode(" "));
  };

  const cdGapMarker = function (kind) {
    const tpl = document.createElement("template");
    tpl.className = "gap-hidden";
    tpl.setAttribute("data-gap-kind", kind);
    return tpl;
  };

  // Dokumenttext: Originalsprache englisch, links nach rechts; Oberfläche in Sprache und Richtung der Seite.
  const cdEnglish = function (el) {
    el.setAttribute("lang", "en");
    el.setAttribute("dir", "ltr");
    return el;
  };

  const cdUi = function (el) {
    const root = document.documentElement;
    el.setAttribute("lang", root.getAttribute("lang") || "");
    el.setAttribute("dir", root.getAttribute("dir") || "auto");
    return el;
  };

  const cdGlyphs = function (parent, part) {
    part.split(/([⌈⌋])/).forEach(function (bit) {
      if (bit === "⌈" || bit === "⌋") cdAdd(parent, "span", "cv-br", bit);
      else if (bit) parent.appendChild(document.createTextNode(bit));
    });
  };

  // Kennung mit Umbruchstellen nach jedem Unterstrich (<wbr>): schmale Spalten brechen »[PRS_SOMEIPSD_00256]« an den
  // Teilen um, nicht mitten im Wort. Der Text bleibt gleich (<wbr> trägt keinen Text).
  const cdReq = function (parent, part) {
    const span = cdAdd(parent, "span", "cv-req");
    const bits = part.split("_");
    bits.forEach(function (bit, n) {
      if (n) span.appendChild(document.createElement("wbr"));
      const text = n < bits.length - 1 ? bit + "_" : bit;
      if (text) span.appendChild(document.createTextNode(text));
    });
    // Teile über 16 Zeichen dürfen auch in sich umbrechen (sonst läge die Tabelle über der Spalte).
    if (bits.some(function (bit) { return bit.length > 16; })) span.classList.add("cv-req-long");
  };

  // Anforderungskennungen und Klammerglyphen mit Stilklassen.
  const cdDecorated = function (parent, text) {
    cdKern().reqSplit(text).forEach(function (part, i) {
      if (i % 2) cdReq(parent, part);
      else if (part) cdGlyphs(parent, part);
    });
  };

  // ------------------------------------------------------------------ Daten
  const Store = function (ctx) {
    this.ctx = ctx;
    this.page = window.Wortlaut.page(ctx.root);
    this.units = window.Wortlaut.family(this.page, "einheiten");
    this.family = window.KShard.open(ctx.root + "versions/changesets/", ctx.fetch ? { fetch: ctx.fetch } : {});
    this.versions = {};
    this.lesefolgen = {};
    this.texts = {};
  };

  Store.prototype.entry = function (key) {
    return this.family.getText(key).then(function (text) { return JSON.parse(text); });
  };

  // Fehlgeschlagene Abrufe bleiben nicht im Zwischenspeicher: ein erneutes Öffnen versucht es wieder.
  const cdForgetOnError = function (cache, key) {
    cache[key].catch(function () { delete cache[key]; });
    return cache[key];
  };

  Store.prototype.lesefolge = function (doc, release) {
    const key = window.BundleKeys.lesefolgeKey(doc, release);
    const units = this.units;
    if (!this.lesefolgen[key]) {
      this.lesefolgen[key] = units.getText(key)
        .then(function (text) { return window.Wortlaut.resolveUnit(JSON.parse(text), units, key); })
        .then(function (lf) { return Array.isArray(lf.units) ? lf.units : []; });
      cdForgetOnError(this.lesefolgen, key);
    }
    return this.lesefolgen[key];
  };

  Store.prototype.version = function (doc, release) {
    const id = doc + "@" + release;
    if (!this.versions[id]) {
      this.versions[id] = Promise.all([this.entry(window.BundleKeys.fassungKey(doc, release)), this.lesefolge(doc, release)])
        .then(function (got) {
          const version = cdKern().decodeVersion(got[0], got[1]);
          version.key = id;
          version.stem = window.BundleKeys.canonicalDoc(doc);
          return version;
        });
      cdForgetOnError(this.versions, id);
    }
    return this.versions[id];
  };

  Store.prototype.unitEntry = function (version, base) {
    const row = version.rowOf[base] || {};
    const spec = { id: base, root: this.ctx.root };
    if (typeof row.p === "number") spec.key = window.BundleKeys.einheitenKey(version.stem, row.p, base);
    return window.Wortlaut.unitDetail(spec, this.page);
  };

  // Buchstaben/Ziffern aller Stücke einer Einheit (Ende des letzten Stücks).
  const cdPieceTotal = function (version, base) {
    if (!version.pieceTotals) {
      version.pieceTotals = {};
      Object.keys(version.pieces).forEach(function (uid) {
        const b = cdKern().baseOf(uid);
        version.pieceTotals[b] = Math.max(version.pieceTotals[b] || 0, version.pieces[uid][1]);
      });
    }
    return version.pieceTotals[base];
  };

  // Stück aus dem Wortlaut der Einheit. Passt der Wortlaut nicht zu den Spannen (anderer Umfang in
  // versions/einheiten), trägt das erste Stück ihn ganz und die übrigen sind Lücken: nie ein geratener Schnitt.
  const cdCut = function (version, uid, text) {
    const span = version.pieces[uid];
    if (!span) return text;
    if (cdKern().alnumTotal(text) !== cdPieceTotal(version, cdKern().baseOf(uid))) {
      if (span[0] === 0) return text;
      throw cdKern().Gap("Daten fehlen: Wortlaut ohne Stück " + uid, "changeset_piece");
    }
    const next = version.nextPiece[uid];
    return cdKern().pieceSlice(text, span, next ? version.pieces[next][2] : 0);
  };

  // Wortlaut einer Einheit der Fassung (Stück: Spanne der Einheit); {text, entry} oder {gap}.
  // Eine Lücke bleibt nicht im Zwischenspeicher (ein Abruffehler kann vorübergehend sein).
  Store.prototype.text = function (version, uid) {
    const id = version.key + "\u0000" + uid;
    const texts = this.texts;
    if (!texts[id]) {
      texts[id] = this.unitEntry(version, cdKern().baseOf(uid)).then(function (unit) {
        const text = cdKern().releaseText(unit.entry, version.release, window.Wortlaut.unitText);
        return { text: cdCut(version, uid, text), entry: unit.entry };
      }).catch(function (err) {
        delete texts[id];
        return { gap: (err && err.gap) || "changeset:unit" };
      });
    }
    return texts[id];
  };

  // Eintrag eines Katalogschaubilds (FIG-…) über versions/route: KI-Beschreibung, Reihe.
  Store.prototype.figure = function (fi) {
    if (!fi) return Promise.resolve(null);
    const id = "fig\u0000" + fi;
    if (!this.texts[id]) {
      this.texts[id] = window.Wortlaut.unitById(this.ctx.root, fi, this.page)
        .then(function (unit) { return unit.entry; }, function () { return null; });
    }
    return this.texts[id];
  };

  // ------------------------------------------------------------------ Fassung im DOM
  const VersionDom = function (view, version) {
    this.view = view;
    this.version = version;
    this.el = cdEnglish(cdNode("div", "cv-doc"));
    this.el.setAttribute("data-doc", version.doc);
    this.el.setAttribute("data-release", version.release);
    this.el.setAttribute("data-style", version.style);
    this.el.setAttribute("data-style-source", version.measured ? "measured" : "default");
    this.units = {};
    this.paths = {};
    this.windows = [];
    this.loaded = {};
    this.placed = {};
    this.got = {};
    this.segs = {};
    this.build();
  };

  VersionDom.prototype.build = function () {
    const self = this;
    const stack = [];
    let win = [];
    this.version.ids.forEach(function (uid) {
      if (self.version.traces[uid]) { self.placed[uid] = 1; return; }
      self.heading(uid, stack);
      self.paths[uid] = stack.map(function (h) { return h.text; }).join(" › ");
      self.units[uid] = self.el.appendChild(self.slot(uid));
      win.push(uid);
      if (win.length === cdWindow) { self.windows.push(win); win = []; }
    });
    if (win.length) this.windows.push(win);
  };

  const cdHeadingOf = function (row, stack) {
    const np = typeof row.number_path === "string" ? row.number_path : "";
    const title = typeof row.chapter_title === "string" ? row.chapter_title.trim() : "";
    if (!np || !title) return null;
    if (stack.some(function (h) { return h.np === np; })) return null;
    return { np: np, level: np.split(".").length, text: np + " " + title };
  };

  // Kapitelköpfe vor einer Einheit: aus der Lesefolgezeile hergeleitet, außer die Familie nennt sie (hd: übergeordnete
  // Kapitel ohne eigene Einheit wie in der alten Ansicht, oder [] für keinen Kopf).
  VersionDom.prototype.heading = function (uid, stack) {
    const stored = this.version.headings[uid];
    const heads = stored || [cdHeadingOf(this.version.rowOf[cdKern().baseOf(uid)] || {}, stack)];
    heads.filter(Boolean).forEach(this.pushHeading.bind(this, stack));
  };

  VersionDom.prototype.pushHeading = function (stack, head) {
    while (stack.length && stack[stack.length - 1].level >= head.level) stack.pop();
    stack.push(head);
    const tag = "h" + Math.min(6, Math.max(2, head.level + 1));
    cdAdd(this.el, tag, "cv-h" + Math.max(1, Math.min(6, head.level)), head.text).setAttribute("data-cv-skip", "1");
  };

  const cdSlotTag = function (kind, hasParts) {
    if (kind === "table" || kind === "trace") return "table";
    if (kind === "figure") return "figure";
    return hasParts ? "div" : "p";
  };

  VersionDom.prototype.slot = function (uid) {
    const kind = this.version.kinds[uid];
    const tag = cdSlotTag(kind, !!this.version.parts[uid]);
    const el = cdNode(tag, "cv-u cv-k-wait");
    el.setAttribute("data-u", uid);
    el.setAttribute("data-kind", kind);
    cdAdd(el, tag === "table" ? "caption" : "span", "cv-wait", "…").setAttribute("data-cv-skip", "1");
    return el;
  };

  // Fenster einer Einheit; eine Rückverfolgungszeile steht im Fenster ihrer Tabelle.
  VersionDom.prototype.windowOf = function (uid) {
    const trace = this.version.traces[uid];
    const key = trace ? trace.table : uid;
    for (let w = 0; w < this.windows.length; w++) if (this.windows[w].indexOf(key) >= 0) return w;
    return -1;
  };

  VersionDom.prototype.load = function (w) {
    const self = this;
    if (w < 0 || w >= this.windows.length) return Promise.resolve();
    if (!this.loaded[w]) {
      const list = this.windows[w];
      this.loaded[w] = Promise.all(list.map(function (uid) { return self.view.store.text(self.version, uid); }))
        .then(function (found) { list.forEach(function (uid, i) { self.fill(uid, found[i]); }); self.view.filled(self); });
    }
    return this.loaded[w];
  };

  VersionDom.prototype.loadAll = function () {
    const self = this;
    return Promise.all(this.windows.map(function (_w, i) { return self.load(i); }));
  };

  VersionDom.prototype.missing = function (el, got) {
    const miss = cdUi(cdAdd(el, "span", "cv-missing", this.view.t("rd_unit_missing")));
    miss.setAttribute("data-cv-skip", "1");
    el.appendChild(cdGapMarker((got && got.gap) || "changeset:unit"));
    el.classList.add("cv-t");
  };

  VersionDom.prototype.fill = function (uid, got) {
    const el = this.units[uid];
    this.got[uid] = got;
    el.textContent = "";
    el.classList.remove("cv-k-wait");
    if (!got || got.gap) { this.missing(el, got); return; }
    const kind = this.version.kinds[uid];
    if (kind === "table" || kind === "trace") this.fillTable(el, { uid: uid, text: got.text, block: -1 });
    else if (kind === "figure") this.fillFigure(el, uid, got);
    else if (this.version.parts[uid]) this.fillParts(el, uid, got.text);
    else this.fillText(el, uid, got.text);
  };

  // Text in Sätzen (Cursorziele wie die Mini-Knoten der früheren Ansicht). Satzgrenzen wie die Aussagen der Pipeline:
  // PairView.sentenceRanges (static/changeset-view-paar.js) liest sie aus den Satzpaaren des Paars.
  VersionDom.prototype.fillText = function (el, uid, text) {
    el.classList.add("cv-p");
    const ranges = this.view.sentenceRanges(this, uid, text);
    if (ranges.length < 2) { cdDecorated(el, text); el.classList.add("cv-t"); return; }
    let pos = 0;
    ranges.forEach(function (r, n) {
      if (r[0] > pos) cdDecorated(el, text.slice(pos, r[0]));
      const span = cdAdd(el, "span", "cv-c cv-t");
      span.setAttribute("data-c", uid + "~" + (n + 1));
      cdDecorated(span, text.slice(r[0], r[1]));
      pos = r[1];
    });
    if (pos < text.length) cdDecorated(el, text.slice(pos));
  };

  VersionDom.prototype.tracesOf = function (uid, block) {
    const out = {};
    const traces = this.version.traces;
    Object.keys(traces).forEach(function (tid) {
      if (traces[tid].table === uid && traces[tid].block === block) out[traces[tid].row] = tid;
    });
    return out;
  };

  VersionDom.prototype.caption = function (table, key) {
    const title = this.version.titles[key];
    if (!title) return;
    const cap = cdAdd(table, "caption", "cv-cap");
    cap.setAttribute("data-cv-skip", "1");
    cdDecorated(cap, title);
  };

  const cdRow = function (body, cells, header) {
    const tr = cdAdd(body, "tr");
    cells.forEach(function (cell, c) {
      if (c) cdSpace(tr);
      cdDecorated(cdAdd(tr, header ? "th" : "td"), cell);
    });
    return tr;
  };

  // Leere Zeile (keine Zelle mit Text; Ausschnitte aus Schaubildern, die die Extraktion als Tabelle liest): kein
  // Cursorziel. Sie trägt keine Aussage und damit kein Gegenstück; sonst führte »Zum Gegenstück« dort auf die ganze Tabelle.
  const cdBlank = function (cells) {
    return cells.every(function (cell) { return !String(cell == null ? "" : cell).trim(); });
  };

  const cdMarkRow = function (tr, r, ctx, cells) {
    if (ctx.traces[r]) { tr.className = "cv-u cv-t"; tr.setAttribute("data-u", ctx.traces[r]); return 1; }
    if (r < ctx.head || cdBlank(cells)) return 0;
    tr.className = "cv-t";
    tr.setAttribute("data-c", ctx.uid + "#" + r);
    return 1;
  };

  // spec: {uid, text, block, header}; block -1 ist eine freie Tabelle, sonst der Tabellenblock einer Einheit mit Parts.
  VersionDom.prototype.fillTable = function (table, spec) {
    const key = spec.uid + "\u0000" + spec.block;
    const ctx = { uid: spec.uid, traces: this.tracesOf(spec.uid, spec.block), head: spec.header != null ? spec.header : (this.version.tables[spec.uid] || 0) };
    table.classList.add("cv-table");
    this.caption(table, key);
    const body = cdAdd(table, "tbody");
    let targets = 0;
    cdKern().tableRows(spec.text, this.version.shapes[key], this.version.leads[key], this.version.cells[key]).forEach(function (cells, r) {
      if (r) cdSpace(body);
      targets += cdMarkRow(cdRow(body, cells, r < ctx.head), r, ctx, cells);
    });
    if (!targets && spec.block < 0) table.classList.add("cv-t");
    if (this.version.kinds[spec.uid] === "trace") table.classList.add("cv-trace");
  };

  // Blöcke (rolle, c0, c1, kopfzeilen, lead) als Spannen in Buchstaben/Ziffern; jeder reicht bis zum nächsten.
  const cdLocated = function (blocks, total) {
    return blocks.every(function (b) { return b[1] >= 0 && b[2] >= b[1] && b[2] <= total; });
  };

  const cdBlockTexts = function (text, blocks) {
    const K = cdKern();
    const total = K.alnumTotal(text);
    if (!cdLocated(blocks, total)) return null;
    return blocks.map(function (b, n) {
      const next = blocks[n + 1];
      return K.pieceSlice(text, [n ? b[1] : 0, next ? next[1] : total, b[4] || 0], next ? next[4] || 0 : 0);
    });
  };

  VersionDom.prototype.fillParts = function (el, uid, text) {
    const self = this;
    const parts = cdBlockTexts(text, this.version.parts[uid]);
    el.classList.add("cv-req-parts");
    if (!parts) { this.fillLines(el, uid, text); return; }
    this.version.parts[uid].forEach(function (b, n) {
      const part = parts[n];
      if (n) cdSpace(el);
      if (b[0] === 1) self.fillTable(cdAdd(el, "table"), { uid: uid, text: part, block: n, header: b[3] });
      else cdDecorated(cdAdd(el, "p", "cv-p"), part);
    });
    if (!el.querySelector(".cv-t")) el.classList.add("cv-t");
  };

  const cdLineRuns = function (text) {
    const runs = [];
    String(text || "").split("\n").forEach(function (line) {
      const isTable = line.indexOf(" | ") >= 0;
      const last = runs[runs.length - 1];
      if (last && last.table === isTable) last.lines.push(line);
      else runs.push({ table: isTable, lines: [line] });
    });
    return runs;
  };

  // Rückfall ohne Blockgrenzen: zusammenhängende Pipe-Zeilen als Tabelle, übrige Zeilen als Absatz.
  VersionDom.prototype.fillLines = function (el, uid, text) {
    const self = this;
    cdLineRuns(text).forEach(function (run, n) {
      if (n) cdSpace(el);
      if (run.table) self.fillTable(cdAdd(el, "table"), { uid: uid, text: run.lines.join("\n"), block: n, header: 0 });
      else cdDecorated(cdAdd(el, "p", "cv-p"), run.lines.join("\n"));
    });
    el.classList.add("cv-t");
  };

  // Schaubild: geschützter Platzhalter für figure-images.js (data-fig-sha) mit KI-Beschreibung als Alternativtext.
  VersionDom.prototype.fillFigure = function (el, uid, got) {
    const view = this.view;
    const fig = this.version.figures[uid] || {};
    el.classList.add("cv-fig", "cv-t");
    const holder = cdAdd(el, "div", fig.fs ? "cv-fig-img" : "cv-fig-ph");
    holder.setAttribute("data-cv-skip", "1");
    cdUi(cdAdd(holder, "span", "cv-fig-ph", view.t("rd_figure_hint")));
    if (fig.fs) {
      holder.setAttribute("data-fig-sha", fig.fs);
      holder.setAttribute("data-fig-size", "big");
      holder.setAttribute("data-fig-alt", got.text);
    } else el.appendChild(cdGapMarker("changeset:figure_sha"));
    cdDecorated(cdAdd(el, "figcaption", "cv-cap"), got.text);
    view.store.figure(fig.fi).then(function (entry) { cdAlt(holder, fig, entry); view.figures(holder); });
  };

  const cdDescription = function (entry) {
    const ai = (entry && entry.ai) || {};
    return typeof ai.description_en === "string" ? ai.description_en : "";
  };

  const cdAlt = function (holder, fig, entry) {
    const text = cdDescription(entry);
    if (!fig.fs || !text) return;
    holder.setAttribute("data-fig-alt", text);
    holder.setAttribute("lang", "en");
  };

  // ------------------------------------------------------------------ Wortmarken (wie die frühere Paarseite)
  const cdSkipped = function (n, root) {
    for (let p = n.parentElement; p && p !== root; p = p.parentElement) if (p.hasAttribute("data-cv-skip")) return true;
    return false;
  };

  const cdTextNodes = function (root) {
    const out = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { return cdSkipped(n, root) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n);
    return out;
  };

  const cdTokens = function (root) {
    let flat = "";
    const map = [];
    cdTextNodes(root).forEach(function (n) { map.push({ node: n, start: flat.length }); flat += n.nodeValue; });
    const toks = [];
    const re = /\S+/g;
    for (let m = re.exec(flat); m; m = re.exec(flat)) toks.push({ s: m.index, e: m.index + m[0].length, w: m[0] });
    return { flat: flat, map: map, toks: toks };
  };

  const cdLocate = function (info, pos) {
    for (let i = info.map.length - 1; i >= 0; i--) if (info.map[i].start <= pos) return { node: info.map[i].node, off: pos - info.map[i].start };
    if (!info.map.length) return null;
    const last = info.map[info.map.length - 1];
    return { node: last.node, off: last.node.nodeValue.length };
  };

  // Aufeinanderfolgende Wörter derselben Klasse bilden eine Spanne (vom ersten Wortanfang bis zum letzten Wortende).
  const cdExtends = function (run, i, cls) {
    return !!run && run.j === i - 1 && run.cls === cls;
  };

  const cdRuns = function (info, cls) {
    const runs = [];
    Object.keys(cls).map(Number).filter(function (i) { return !!info.toks[i]; }).sort(function (a, b) { return a - b; })
      .forEach(function (i) {
        const last = runs[runs.length - 1];
        if (cdExtends(last, i, cls[i])) last.j = i;
        else runs.push({ i: i, j: i, cls: cls[i] });
      });
    return runs;
  };

  // Leerraum zwischen Wörtern einer Spanne wird mitmarkiert, außer zwischen Tabellenzeilen oder Blöcken.
  const cdInline = { P: 1, SPAN: 1, TD: 1, TH: 1, CAPTION: 1, FIGCAPTION: 1, MARK: 1 };

  const cdMarkable = function (seg, a, b) {
    return /\S/.test(seg.node.nodeValue.slice(a - seg.start, b - seg.start)) || !!cdInline[seg.node.parentNode.tagName];
  };

  // Je Spanne eine Marke pro geschnittenem Textknoten (data-cv-run: Nummer der Spanne).
  const cdWordJobs = function (info, cls) {
    const jobs = [];
    cdRuns(info, cls).forEach(function (run, n) {
      const s = info.toks[run.i].s, e = info.toks[run.j].e;
      info.map.forEach(function (seg) {
        const a = Math.max(s, seg.start), b = Math.min(e, seg.start + seg.node.nodeValue.length);
        if (a < b && cdMarkable(seg, a, b)) jobs.push({ pos: a, node: seg.node, a: a - seg.start, b: b - seg.start, cls: run.cls, run: n });
      });
    });
    return jobs;
  };

  const cdBarJobs = function (info, bars) {
    return bars.map(function (i) {
      const pos = i < info.toks.length ? info.toks[i].s : info.flat.length;
      const spot = cdLocate(info, pos);
      return spot ? { pos: pos - 0.5, node: spot.node, a: spot.off, bar: true } : null;
    }).filter(Boolean);
  };

  const cdBar = function (job, marks) {
    const r = document.createRange();
    r.setStart(job.node, job.a);
    r.collapse(true);
    const bar = cdNode("span", "cv-bar" + (marks.kind === "ins" ? " cv-bar-ins" : ""));
    bar.setAttribute("data-cv-mark", "1");
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", marks.kind === "ins" ? marks.labels.ins : marks.labels.del);
    r.insertNode(bar);
  };

  const cdMark = function (job) {
    const r = document.createRange();
    r.setStart(job.node, job.a);
    r.setEnd(job.node, job.b);
    const mark = cdNode("mark", "cv-w cv-w-" + job.cls);
    mark.setAttribute("data-cv-mark", "1");
    mark.setAttribute("data-cv-run", String(job.run));
    r.surroundContents(mark);
  };

  // marks: {cls, bars, kind ("ins"|"del"|""), labels {ins, del}}; von hinten nach vorn, damit Stellen gültig bleiben.
  const cdApplyWords = function (root, marks) {
    const info = cdTokens(root);
    const jobs = cdWordJobs(info, marks.cls).concat(cdBarJobs(info, marks.bars));
    jobs.sort(function (x, y) { return y.pos - x.pos; });
    jobs.forEach(function (job) { if (job.bar) cdBar(job, marks); else cdMark(job); });
  };

  const cdWholeWords = function (el, cls) {
    const all = {};
    cdTokens(el).toks.forEach(function (_t, i) { all[i] = cls + " cv-w-whole"; });
    return all;
  };

  const cdVisibleText = function (el) {
    let out = "";
    el.childNodes.forEach(function (c) {
      if (c.nodeType === 3) out += c.nodeValue;
      else if (c.nodeType === 1 && !c.hasAttribute("data-cv-skip")) out += cdVisibleText(c);
    });
    return out;
  };

  window.ChangesetDom = {
    Store: Store, VersionDom: VersionDom, node: cdNode, add: cdAdd, english: cdEnglish, ui: cdUi, gapMarker: cdGapMarker,
    tokens: cdTokens, applyWords: cdApplyWords, wholeWords: cdWholeWords, visibleText: cdVisibleText
  };
}
