/*
 * lesesicht-kette.js — Satzpaare aus der Kette (versions/changesets) für die Dokument-Lesesicht.
 *
 * Lädt bei Bedarf den Stamm-Index (~stamm/<stamm>) und das betroffene Nachbar-Release-Paar aus versions/changesets
 * samt changeset-view-kern.js / changeset-view-saetze.js und löst zu einer Aussage im Fokus den Nachfolger bzw.
 * Vorgänger aus den Satzpaaren sp auf. Ergänzt window.Lesesicht.Data und window.Lesesicht.View nach
 * static/lesesicht-fokus.js (versions-explorer.js ensureReader).
 */
if (typeof window !== "undefined" && window.Lesesicht && window.Lesesicht.Data) {
  const LsData = window.Lesesicht.Data;
  const LsView = window.Lesesicht.View;

  const lkUnitsOf = function (entry) {
    return entry && Array.isArray(entry.units) ? entry.units : [];
  };

  const lkHasStammKey = function () {
    return !!(window.BundleKeys && typeof window.BundleKeys.stammKey === "function");
  };

  const lkParseStemPairs = function (text) {
    const entry = JSON.parse(text);
    if (!entry || entry.s !== "changeset-stamm@1") return [];
    return Array.isArray(entry.p) ? entry.p : [];
  };

  const lkHasChangesetApi = function () {
    return !!(window.ChangesetKern && window.ChangesetSaetze);
  };

  const lkValidRawPair = function (raw) {
    if (!raw || !raw.sp) return false;
    return Array.isArray(raw.f) && Array.isArray(raw.t);
  };

  const lkReadJson = function (fam, key) {
    return fam.getText(key).then(function (t) { return JSON.parse(t); });
  };

  const lkLoadVersion = function (data, fam, ref) {
    const key = window.BundleKeys.fassungKey(ref[0], ref[1]);
    return Promise.all([lkReadJson(fam, key), data.lesefolgeUnits(ref[0], ref[1])])
      .then(function (got) { return window.ChangesetKern.decodeVersion(got[0], got[1]); });
  };

  const lkDecodeBundle = function (cp, raw, vs) {
    const pair = window.ChangesetKern.decodePair(raw, vs[0].ids, vs[1].ids);
    const sp = window.ChangesetSaetze.build(raw.sp, pair, vs[0].ids, vs[1].ids);
    return sp && sp.ok ? { cp: cp, from: vs[0], to: vs[1], pair: pair, sp: sp } : null;
  };

  // Rohe Lesefolgezeilen einer Dokumentfassung (derselbe Stamm aus rawLesefolge, sonst versions/einheiten).
  LsData.prototype.lesefolgeUnits = function (doc, release) {
    const self = this;
    if (window.BundleKeys.canonicalDoc(doc) === this.stem) {
      return this.rawLesefolge(release).then(lkUnitsOf);
    }
    const cache = this.otherLf || (this.otherLf = {});
    const key = window.BundleKeys.lesefolgeKey(doc, release);
    if (!cache[key]) {
      cache[key] = this.family.getText(key)
        .then(function (text) { return window.Wortlaut.resolveUnit(JSON.parse(text), self.family, key); })
        .then(lkUnitsOf);
      cache[key].catch(function () { delete cache[key]; });
    }
    return cache[key];
  };

  LsData.prototype.changesets = function () {
    if (!this.csFam && window.KShard) this.csFam = window.KShard.open(this.ctx.root + "versions/changesets/");
    return this.csFam;
  };

  // Stamm-Index ~stamm/<stamm> in versions/changesets: [[von, nach, cp], …]; ohne Index []. Netzfehler werden durchgereicht.
  LsData.prototype.stemPairs = function () {
    const self = this;
    const fam = this.changesets();
    if (!fam || !lkHasStammKey()) return Promise.resolve([]);
    if (!this.csStems) {
      const key = window.BundleKeys.stammKey(this.stem);
      this.csStems = fam.getText(key).then(lkParseStemPairs, function (err) {
        if (err && err.network) {
          delete self.csStems;
          throw err;
        }
        return [];
      });
    }
    return this.csStems;
  };

  // Paareintrag samt Fassungen und Satzpaaren aus versions/changesets (einmal je Paar im Zwischenspeicher).
  LsData.prototype.pairData = function (cp) {
    const self = this;
    const fam = this.changesets();
    if (!fam || !lkHasChangesetApi()) return Promise.resolve(null);
    const cache = this.csPairs || (this.csPairs = {});
    if (!cache[cp]) {
      cache[cp] = lkReadJson(fam, cp).then(function (raw) {
        if (!lkValidRawPair(raw)) return null;
        return Promise.all([lkLoadVersion(self, fam, raw.f), lkLoadVersion(self, fam, raw.t)])
          .then(function (vs) { return lkDecodeBundle(cp, raw, vs); });
      }).catch(function (err) {
        if (err && err.network) {
          delete cache[cp];
          throw err;
        }
        return null;
      });
    }
    return cache[cp];
  };

  // ------------------------------------------------------------------ Satzpaare auflösen
  let lkCsScripts = null;

  const lkLoadScript = function (src, globalName) {
    if (window[globalName]) return Promise.resolve(window[globalName]);
    return new Promise(function (resolve, reject) {
      const s = document.createElement("script");
      s.src = src;
      s.onload = function () { if (window[globalName]) resolve(window[globalName]); else reject(new Error(src)); };
      s.onerror = function () {
        const err = new Error(src);
        err.network = true;
        reject(err);
      };
      document.head.appendChild(s);
    });
  };

  // Dekodierer der Änderungsansicht erst nachladen, wenn der Stamm-Index tatsächlich ein Nachbarpaar nennt.
  const lkLoadChangesetCore = function (root) {
    if (lkHasChangesetApi()) return Promise.resolve(true);
    if (!lkCsScripts) {
      lkCsScripts = lkLoadScript(root + "static/changeset-view-kern.js", "ChangesetKern")
        .then(function () { return lkLoadScript(root + "static/changeset-view-saetze.js", "ChangesetSaetze"); })
        .then(function () { return true; })
        .catch(function (err) {
          lkCsScripts = null;
          if (err && err.network) throw err;
          return false;
        });
    }
    return lkCsScripts;
  };

  // Index der Spanne in ranges mit der größten positiven Überlappung mit span = [a, b]; -1 ohne Überlappung.
  const lkOverlapIndex = function (ranges, span) {
    if (!Array.isArray(ranges) || !span) return -1;
    let best = -1, bestLen = 0;
    for (let i = 0; i < ranges.length; i++) {
      const ov = Math.min(ranges[i][1], span[1]) - Math.max(ranges[i][0], span[0]);
      if (ov > bestLen) { bestLen = ov; best = i; }
    }
    return best;
  };

  const lkPiecesOf = function (version, baseId) {
    const CK = window.ChangesetKern;
    return version.ids.map(function (uid, pos) { return { uid: uid, pos: pos, span: version.pieces[uid] }; })
      .filter(function (p) { return !!p.span && CK.baseOf(p.uid) === baseId; });
  };

  // Stück zerlegter Einheiten (<uid>#s<a>-<b>) samt Zeichenversatz in shownText; [] ohne passenden Schnitt.
  const lkPieceSlices = function (version, baseId, shownText) {
    const CK = window.ChangesetKern;
    const pieces = lkPiecesOf(version, baseId);
    if (!pieces.length) return [];
    const total = pieces.reduce(function (m, p) { return Math.max(m, p.span[1]); }, 0);
    if (CK.alnumTotal(shownText) !== total) return [];
    const out = [];
    let cursor = 0;
    for (let i = 0; i < pieces.length; i++) {
      const next = version.nextPiece[pieces[i].uid];
      const text = CK.pieceSlice(shownText, pieces[i].span, next ? version.pieces[next][2] : 0);
      const start = shownText.indexOf(text, cursor);
      if (start < 0) return [];
      out.push({ uid: pieces[i].uid, pos: pieces[i].pos, text: text, start: start, end: start + text.length, piece: true });
      cursor = start + text.length;
    }
    return out;
  };

  // Träger (ganze Einheit oder Stück) in version zur Aussage ref in shownText.
  const lkCarrierFor = function (version, unitId, shownText, ownRange) {
    const pos = version.ids.indexOf(unitId);
    if (pos >= 0) return { uid: unitId, pos: pos, text: shownText, range: ownRange, piece: false };
    const slices = lkPieceSlices(version, unitId, shownText);
    const hit = lkOverlapIndex(slices.map(function (s) { return [s.start, s.end]; }), ownRange);
    if (hit < 0) return null;
    const sl = slices[hit];
    const rel = [Math.max(0, ownRange[0] - sl.start), Math.min(sl.text.length, ownRange[1] - sl.start)];
    return { uid: sl.uid, pos: sl.pos, text: sl.text, range: rel, piece: true };
  };

  // Satzordinal (ab 0) im Träger gemäß sp.f/t bzw. Lesesicht-Zerlegung; -1 bei unbestimmter Spanne.
  const lkOrdinalIn = function (spMap, side, carrier, n) {
    const CS = window.ChangesetSaetze, K = window.LesesichtKern;
    const ends = CS.ends(spMap, side, carrier.pos);
    if (ends === null) return -1;
    if (ends === undefined) return carrier.piece ? lkOverlapIndex(K.displayRanges(carrier.text), carrier.range) : n - 1;
    const ranges = CS.rangesFromEnds(carrier.text, ends);
    return ranges ? lkOverlapIndex(ranges, carrier.range) : -1;
  };

  const lkWholeDisplayNumber = function (disp, peerText, ends, peerOrdinal) {
    if (ends === undefined) {
      return peerOrdinal >= 0 && peerOrdinal < disp.length ? peerOrdinal + 1 : 0;
    }
    const pRanges = window.ChangesetSaetze.rangesFromEnds(peerText, ends);
    const span = pRanges ? pRanges[peerOrdinal] : null;
    const idx = span ? lkOverlapIndex(disp, span) : -1;
    return idx >= 0 ? idx + 1 : 0;
  };

  const lkPieceDisplayNumber = function (disp, peer, ends) {
    const base = window.ChangesetKern.baseOf(peer.uid);
    const sl = lkPieceSlices(peer.version, base, peer.text).filter(function (s) { return s.pos === peer.pos; })[0];
    if (!sl) return 0;
    const pRanges = ends ? window.ChangesetSaetze.rangesFromEnds(sl.text, ends) : window.LesesichtKern.displayRanges(sl.text);
    const span = pRanges ? pRanges[peer.ordinal] : null;
    if (!span) return 0;
    const idx = lkOverlapIndex(disp, [sl.start + span[0], sl.start + span[1]]);
    return idx >= 0 ? idx + 1 : 0;
  };

  // 1-basierte Satznummer in der Lesesicht für peer = {version, pos, ordinal, text}; 0 ohne sichere Zuordnung.
  const lkDisplayNumber = function (spMap, side, peer) {
    const peerUid = peer.version.ids[peer.pos];
    const ends = window.ChangesetSaetze.ends(spMap, side, peer.pos);
    if (!peerUid || ends === null) return 0;
    const disp = window.LesesichtKern.displayRanges(peer.text);
    if (!peer.version.pieces[peerUid]) return lkWholeDisplayNumber(disp, peer.text, ends, peer.ordinal);
    return lkPieceDisplayNumber(disp, Object.assign({ uid: peerUid }, peer), ends);
  };

  const lkResolvePeer = function (bundle, side, q) {
    const other = side === "from" ? "to" : "from";
    const ownRange = q.info.ranges[q.ref.n - 1];
    const carrier = ownRange ? lkCarrierFor(bundle[side], q.ref.unit, q.info.text, ownRange) : null;
    if (!carrier) return null;
    const ordinal = lkOrdinalIn(bundle.sp, side, carrier, q.ref.n);
    if (ordinal < 0) return null;
    const hit = window.ChangesetSaetze.peers(bundle.sp, side, carrier.pos, ordinal);
    if (!hit || !hit.peers.length) return null;
    const target = hit.peers[0];
    const peerVersion = bundle[other];
    const peerUid = peerVersion.ids[target[0]];
    const peerBase = peerUid ? window.ChangesetKern.baseOf(peerUid) : "";
    const peerRow = peerBase ? q.rows.filter(function (r) { return r.id === peerBase; })[0] : null;
    if (!peerRow) return null;
    return {
      other: other, carrier: carrier, ordinal: ordinal, kind: hit.kind,
      peerVersion: peerVersion, peerPos: target[0], peerOrdinal: target[1],
      peerBase: peerBase, peerRow: peerRow
    };
  };

  const lkBuildChainHit = function (bundle, side, res, peerText, sentence) {
    const K = window.LesesichtKern;
    const peer = { version: res.peerVersion, pos: res.peerPos, ordinal: res.peerOrdinal, text: peerText };
    const peerN = lkDisplayNumber(bundle.sp, res.other, peer);
    if (!peerN) return null;
    const pr = K.displayRanges(peerText)[peerN - 1];
    const peerSent = pr ? peerText.slice(pr[0], pr[1]) : "";
    const key = K.sameKey(sentence);
    const exact = key !== "" && key === K.sameKey(peerSent);
    const compare = {
      cp: bundle.cp, from: bundle.pair.from.release, to: bundle.pair.to.release,
      cu: side + ":" + res.carrier.uid + "~" + (res.ordinal + 1)
    };
    return { unit: res.peerBase, n: peerN, text: peerText, exact: exact, chain: true, relation: res.kind, compare: compare };
  };

  const lkPairMatches = function (pairs, fromRel, toRel) {
    return pairs.filter(function (p) {
      if (!Array.isArray(p) || !p[2]) return false;
      return p[0] === fromRel && p[1] === toRel;
    });
  };

  const lkSearchPairs = function (view, src, matches, side, q) {
    let chain = Promise.resolve(null);
    matches.forEach(function (p) {
      chain = chain.then(function (found) {
        if (found) return found;
        return src.pairData(p[2]).then(function (bundle) {
          return bundle ? view.hitFromPair(bundle, side, q) : null;
        });
      });
    });
    return chain;
  };

  // Nachfolger/Vorgänger aus einem geladenen Paarbündel von versions/changesets; null ohne Satzpaar.
  LsView.prototype.hitFromPair = function (bundle, side, q) {
    const res = lkResolvePeer(bundle, side, q);
    if (!res) return Promise.resolve(null);
    return this.textsOf([res.peerRow], q.rel, q.memo, q.data).then(function (texts) {
      return lkBuildChainHit(bundle, side, res, texts[0] || "", q.sentence);
    });
  };

  // Nachbar-Satz aus der Kette (versions/changesets über ~stamm/<stamm>); lädt erst bei Bedarf das eine Nachbarpaar.
  // Start-Release, Richtung und Datenquelle stammen aus q (beim Suchstart erfasst), nicht aus dem späteren Zustand.
  LsView.prototype.chainHit = function (q) {
    const self = this;
    const src = q.data || this.data;
    const cur = q.from || this.release;
    const root = (src && src.ctx ? src.ctx.root : this.ctx.root);
    const fromRel = q.dir > 0 ? cur : q.rel;
    const toRel = q.dir > 0 ? q.rel : cur;
    const side = q.dir > 0 ? "from" : "to";
    return src.stemPairs().then(function (pairs) {
      const matches = lkPairMatches(pairs, fromRel, toRel);
      if (!matches.length) return null;
      return lkLoadChangesetCore(root).then(function (ok) {
        return ok ? lkSearchPairs(self, src, matches, side, q) : null;
      });
    });
  };

  // Kettensuche mit Rückhalt: Ein Netzfehler der Kette verwirft einen schon gefundenen Anforderungs-ID-Treffer reqHit nicht;
  // er wird als vorläufig (chainFailed, exact: false) zurückgegeben und nicht zwischengespeichert (neighbour), der nächste
  // Versuch fragt die Kette neu. Ohne reqHit bleibt der Fehler ein Fehler (failed, neu versuchbar).
  LsView.prototype.chainOrKeep = function (q, reqHit) {
    return this.chainHit(q).then(undefined, function (err) {
      if (err && err.network && reqHit) return Object.assign({}, reqHit, { exact: false, chainFailed: true });
      throw err;
    });
  };

  window.LesesichtKette = { version: 1 };
}
