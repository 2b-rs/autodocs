
(function() {
  function initRecordPage() {
  const path = window.location.pathname;
  const langMatch = path.match(/\/(de|en|es|pt|fr|ru|ar|hi|ko|zh|nl|id|bn|ja|he)\//);
  if (!langMatch) {
    let targetLang = 'de';
    try {
      const stored = localStorage.getItem('autodocs_user_lang');
      if (stored && ['de','en','es','pt','fr','ru','ar','hi','ko','zh','nl','id','bn','ja','he'].includes(stored)) {
        targetLang = stored;
      } else {
        const nav = (navigator.language || '').slice(0, 2).toLowerCase();
        if (['de','en','es','pt','fr','ru','ar','hi','ko','zh','nl','id','bn','ja','he'].includes(nav)) {
          targetLang = nav;
        }
      }
    } catch(e) {}
    const search = window.location.search || '';
    const hash = window.location.hash || '';
    window.location.replace('../' + targetLang + '/spec/record.html' + search + hash);
    return;
  }
  const currentLang = langMatch[1];

  // Site-Wurzel aus der eigenen Adresse (<wurzel>/<lang>/spec/record.html), absolut als Pfad.
  // Nicht aus dem style.css-Link im Kopf: Nach einem Inhaltsaustausch (fold.js) oder einer
  // Wiederherstellung kann dort noch der Link einer Seite aus einem anderen Verzeichnis stehen
  // (../style.css), und alle Abrufe landeten neben der Site („Record nicht gefunden“).
  const rootMatch = path.match(/^(.*\/)(?:de|en|es|pt|fr|ru|ar|hi|ko|zh|nl|id|bn|ja|he)\/spec\/[^/]*$/);
  let rootPrefix = rootMatch ? rootMatch[1] : '../../';

  // Oberflächentexte: deutsche Quelle hier, Übersetzungen im UI-Katalog (_src/i18n/ui.json → <lang>.curation,
  // Schlüssel = deutscher Text). site-chrome.js setzt den Katalog der Seitensprache als
  // <script id="autodocs-ui-i18n">; fehlt ein Eintrag, bleibt der deutsche Text. Ein 64-stelliges Hex ist ein Hinweis aus dem Chrome.
  const I18N_DE = {
    title: "Spezifikations-Record — AUTOSAR Spec Detail",
    loading: "Lade Spezifikations-Record…",
    not_found_title: "Record nicht gefunden",
    not_found_desc: "Die Anforderung {id} existiert nicht im Katalog.",
    catalog_btn: "Katalog durchsuchen",
    hero_title: "Spezifikations-Record Viewer",
    hero_desc: "Interaktive Ganzseiten-Ansicht für über 43.000 Anforderungen aus AUTOSAR Classic und Adaptive inklusive Revisionshistorie und Upstream-PDF-Links.",
    hero_placeholder: "Requirement-ID (z. B. SWS_Com_00432, SWS_LinIf_00198)...",
    search_btn: "Anzeigen",
    nav_home: "Start",
    nav_record: "Spezifikations-Record",
    lbl_platform: "Plattform",
    lbl_module: "Modul",
    lbl_active_release: "Aktives Release",
    lbl_revisions: "Revisions-Stände",
    upstream_heading: "Offizielle Spezifikation & Upstream",
    upstream_doc: "Spezifikations-Dokument:",
    upstream_reqs: "Zugeordnete Upstream-Requirements (RS):",
    open_upstream_pdf: "Original-PDF auf autosar.org öffnen",
    doc_place_label: "Fundstelle im Dokument:",
    doc_place_text: "Kapitel {section} · S. {page}",
    doc_place_section: "Kapitel {section}",
    doc_place_page: "S. {page}",
    doc_place_title: "Stelle im Originaldokument lesen, aus der diese Anforderung stammt",
    presence_chip: "{rel} · nur PDF",
    presence_row: "Im PDF vorhanden, Wortlaut noch nicht übernommen – kein Vergleich",
    presence_text_from: "im PDF vorhanden, Wortlaut noch nicht übernommen – angezeigt: Wortlaut aus {rel}",
    presence_no_text: "im PDF vorhanden, Wortlaut noch nicht übernommen",
    presence_until: "(im PDF bis {rel} vorhanden)",
    presence_notice: "In {rel} ist die Anforderung im Spezifikations-PDF definiert; ihr Wortlaut ist für dieses Release noch nicht übernommen.",
    presence_shown: "Angezeigt wird der zuletzt erfasste Wortlaut aus {rel}.",
    unchecked_pill: "{rel}: nicht geprüft",
    unchecked_short: "nicht geprüft",
    unchecked_row: "Nicht geprüft – Spezifikation dieses Releases für die Anforderung nicht ausgewertet",
    unchecked_notice: "Für {rel} wurde die Spezifikation dieser Anforderung nicht ausgewertet; weder Vorhandensein noch Wegfall ist belegt.",
    upstream_srs: "Upstream-Anforderungen (SRS):",
    upstream_srs_as_of: "Stand {rel}",
    upstream_srs_none_explicit: "Keine – im PDF ausdrücklich leer: ⌋()",
    upstream_srs_none_given: "Keine – das PDF nennt keine Upstream-Anforderung.",
    upstream_srs_none_short: "keine",
    upstream_srs_differs: "Abweichend in anderen Releases:",
    upstream_srs_open: "{doc} auf autosar.org öffnen",
    upstream_srs_no_doc: "Dokument nicht ermittelt",
    syntax: "Syntax / Signatur",
    desc: "Spezifikations-Text",
    props: "Attribute & Parameter",
    versions_heading: "Versionshistorie & Multi-Release-Zustände",
    versions_hint: "Wähle ein Release aus, um den Wortlaut dieser Anforderung zu diesem Stichtag anzuzeigen.",
    open_diff: "⚡ Vollständigen Revisions-Diff im Versions-Explorer öffnen →",
    copy_link: "📋 Link kopieren",
    copied: "✅ Kopiert!",
    active: "Aktiv",
    dropped: "🚫 Entfallen ab {rel}",
    own_id_note: "Eigene Kennung dieser Website (Alt-ID) für die Alt-Anforderung {legacy} aus {doc} ({first} bis {last}); eine heutige AUTOSAR-Kennung ist ihr nicht zugeordnet.",
    th_date: "Aufzeichnungsdatum",
    th_trigger: "Trigger / Metadaten",
    th_active: "[aktiv]",
    unchanged_since: "(unverändert seit {rel})",
    upstream_pdf_chip: "{rel} (Upstream-PDF)",
    baseline_badge: "Aktiv (Original-PDF für {rel})",
    footer_tmpl: "Automatisch aus den offiziellen AUTOSAR-{rel}-Spezifikations-PDFs extrahiert (<a href='https://www.autosar.org/'>autosar.org</a>). Keine offizielle AUTOSAR-Publikation; Beschreibungstexte im Original (Englisch), maschinelle Übersetzungen sind als solche gekennzeichnet.",
    snip_page_missing: "Für Dokument {doc} (Seite {page}) liegt kein gecrawltes Inbound-Snippet vor.",
    snip_missing: "Snippet {id} liegt nicht im lokalen Snippet-Katalog vor.",
    kind_snip_page: "Inbound Snippet (Seite)",
    kind_figure: "Schaubild / Abbildung",
    kind_snip: "Inbound Snippet",
    snip_page_title: "{doc} — Seite {page}",
    badge_page: "[S. {page}]",
    badge_doc_page: "[{doc} S. {page}]",
    not_localized: "(nicht lokalisiert — gesperrt)",
    status_not_proven: "🚫 In {rel} nicht nachgewiesen",
    status_crawled: "Gecrawlter Original-Auszug",
    rel_page_shift: "(in {rel} Seite {page} / Basis-Crawl aus {base} S. {basepage})",
    rel_snip_based: "(Snippet-Text basiert auf {base})",
    notice_locked: "⚠️ <strong>Lokalisierungs-Schutz:</strong> Dieser Spezifikations-Auszug ist in Release <code>{rel}</code> nicht nachgewiesen. Um falsche Absprünge auf fremde Inhalte auszuschließen, ist die PDF-Verlinkung für diesen Stand gesperrt. (Nachgewiesen in: {list}).",
    notice_paging: "ℹ️ <strong>Versions-Paginierung angepasst:</strong> In Release <code>{rel}</code> befindet sich dieser Spezifikations-Auszug auf <strong>Seite {page}</strong> des Dokuments <code>{doc}</code> (im Basisstand <code>{base}</code> auf Seite {basepage}). Die Verlinkung zum Upstream-PDF und die URL wurden versionstreu synchronisiert.",
    pdf_doc_not_localized: "{doc} (nicht lokalisiert in {rel})",
    pdf_locked: "🚫 Upstream-PDF gesperrt: In Release {rel} nicht nachgewiesen",
    pdf_doc_page: "{doc} ({rel}, Seite {page})",
    pdf_open_rel: "→ Original-PDF auf autosar.org ({rel}) öffnen",
    pdf_doc_absent: "{doc} ist in AUTOSAR {rel} nicht enthalten",
    pdf_absent: "🚫 Dokument in Release {rel} nicht verfügbar (kein Upstream-PDF)",
    snip_sws_heading: "Referenzierte Anforderungen (SWS):",
    snip_reqs: "Zugeordnete Requirements:",
    snip_rel_heading: "Release-Auswahl (Point-in-Time)",
    snip_rel_hint: "Wähle ein Release aus, um das Original-PDF und die Spezifikationsbelege versionstreu ohne Future-Leakage anzuzeigen.",
    snip_rel_not_proven: "In Release {rel} nicht nachgewiesen",
    compare_versions: "⚡ Versionen im Versions-Explorer vergleichen ({id}) →",
    open_explorer: "⚡ Versions-Explorer öffnen →",
    text_based_on: "(Textstand basiert auf {base} / Upstream-PDF für {rel} verlinkt)",
    notice_classic_baseline: "4b7e529dad4d2fce69af14268291d76a5ef718b913a6ed47452a3966e4290135",
    status_not_yet: "🚫 Erst ab {first} definiert (in {rel} nicht vorhanden)",
    notice_future: "⚠️ <strong>Future-Leakage-Schutz:</strong> Diese Anforderung wurde erst in Release <code>{first}</code> eingeführt und existiert in Release <code>{rel}</code> noch nicht.",
    row_classic_baseline: "Original-Spezifikation im Upstream-PDF oben verlinkt — Volltext-Indizierung im Version-Store ab R19-11",
    kinds: {"requirement": "Anforderungstext", "function": "Funktion", "enumeration": "Enumeration", "type alias": "Typdefinition", "struct": "Struktur"},
    platforms: {"classic": "Classic Platform (CP)", "adaptive": "Adaptive Platform (AP)"}
  };
  const UI_CATALOG = (function () {
    try {
      const el = document.getElementById('autodocs-ui-i18n');
      return el ? (JSON.parse(el.textContent || '{}') || {}) : {};
    } catch (e) { return {}; }
  })();
  function T(text, vars) {
    let s = Object.prototype.hasOwnProperty.call(UI_CATALOG, text) ? UI_CATALOG[text] : text;
    if (vars) s = String(s).replace(/\{(\w+)\}/g, (m, n) => Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n]) : m);
    return s;
  }
  const t = {};
  Object.keys(I18N_DE).forEach(k => {
    const v = I18N_DE[k];
    if (v && typeof v === 'object') { t[k] = {}; Object.keys(v).forEach(s => { t[k][s] = T(v[s]); }); }
    else if (typeof v === 'string' && /^[0-9a-f]{64}$/.test(v)) {
      var notes = (window.__autodocsChromeData && window.__autodocsChromeData.notices) || {};
      var row = notes[v] || {};
      var noteLang = (document.documentElement && document.documentElement.lang) || '';
      t[k] = row[noteLang] || ('Daten fehlen: Hinweis ' + v.slice(0, 8));
    } else t[k] = T(v);
  });
  // Vorlage aus t mit Werten (Werte für innerHTML vorher maskieren)
  const tf = (key, vars) => String(t[key] || '').replace(/\{(\w+)\}/g, (m, n) => Object.prototype.hasOwnProperty.call(vars, n) ? String(vars[n]) : m);


  const loadingEl = document.getElementById('rec-loading');
  const loadingMsg = document.getElementById('rec-loading-msg');
  const errorEl = document.getElementById('rec-error');
  const errorTitle = document.getElementById('rec-error-title');
  const errorDesc = document.getElementById('rec-error-desc');
  const errorBtn = document.getElementById('rec-error-btn');
  const searchHero = document.getElementById('rec-search-hero');
  const articleEl = document.getElementById('rec-article');

  const kindEl = document.getElementById('rec-kind');
  const nameEl = document.getElementById('rec-name');
  const idBadgeEl = document.getElementById('rec-id-badge');
  const statusPill = document.getElementById('rec-status-pill');
  const platformLabel = document.getElementById('rec-platform-label');
  const moduleLabel = document.getElementById('rec-module-label');
  const activeRelCode = document.getElementById('rec-active-release-code');
  const versionCount = document.getElementById('rec-version-count');

  const pdfLink = document.getElementById('spec-pdf-link');
  const pdfDoc = document.getElementById('spec-pdf-doc');
  const pdfAnchor = document.getElementById('spec-pdf-anchor');
  const upstreamWrap = document.getElementById('spec-upstream-reqs-wrap');
  const upstreamList = document.getElementById('spec-upstream-list');
  const upstreamRel = document.getElementById('spec-upstream-rel');
  const upstreamNote = document.getElementById('spec-upstream-note');
  const satisfiedWrap = document.getElementById('spec-satisfied-reqs-wrap');
  const satisfiedList = document.getElementById('spec-satisfied-list');
  const satisfiedRel = document.getElementById('spec-satisfied-rel');
  const satisfiedNote = document.getElementById('spec-satisfied-note');

  const syntaxWrap = document.getElementById('rec-syntax-wrap');
  const syntaxCode = document.getElementById('rec-syntax-code');
  const descBody = document.getElementById('rec-desc-body');
  // Übersetzte Fassung (spec-text-i18n.js setzt HTML und data-spec-text): ganze Codezeilen (spec_text_i18n.spec_desc_html)
  // einrücken wie das Original (static/spec-code.js decorate; Text bleibt gleich)
  if (descBody && window.MutationObserver) new MutationObserver(() => {
    if (descBody.getAttribute('data-spec-text') === 'translated' && window.SpecCode) window.SpecCode.decorate(descBody);
  }).observe(descBody, { attributes: true, attributeFilter: ['data-spec-text'] });
  const propsWrap = document.getElementById('rec-props-wrap');
  const propsTable = document.getElementById('rec-props-table').querySelector('tbody');

  const releasesBar = document.getElementById('rec-releases-bar');
  const versionsTbody = document.getElementById('rec-versions-tbody');
  const openDiffBtn = document.getElementById('rec-open-diff-btn');
  const copyLinkBtn = document.getElementById('rec-copy-link-btn');

  const navSubpath = document.getElementById('nav-subpath');
  const navRecordId = document.getElementById('nav-record-id');

  const params = new URLSearchParams(window.location.search);
  const rawId = params.get('id') || (window.location.hash && !window.location.hash.includes('release=') ? window.location.hash.slice(1) : '');
  const reqDoc = params.get('doc');
  const reqPage = params.get('page');
  const reqSnippet = params.get('snippet');
  const reqId = rawId ? rawId.trim().replace(/^[\[\]]+|[\[\]]+$/g, '') : '';
  let selectedRelease = params.get('release');
  if (selectedRelease) selectedRelease = selectedRelease.trim() || null;
  if (!selectedRelease && window.location.hash) {
    const mRel = /(?:^|[#&])release=([^&]+)/.exec(window.location.hash);
    if (mRel) selectedRelease = decodeURIComponent(mRel[1]).trim() || null;
  }

  // Update static UI labels to active language
  if (loadingMsg) loadingMsg.textContent = t.loading;
  if (copyLinkBtn) copyLinkBtn.textContent = t.copy_link;
  if (openDiffBtn) openDiffBtn.textContent = t.open_diff;
  const navHomeLink = document.querySelector('nav.crumbs > a');
  if (navHomeLink && t.nav_home) navHomeLink.textContent = t.nav_home;
  if (navRecordId && !rawId) navRecordId.textContent = t.nav_record;
  const elLblPlat = document.getElementById('lbl-platform');
  if (elLblPlat && t.lbl_platform) elLblPlat.textContent = t.lbl_platform;
  const elLblMod = document.getElementById('lbl-module');
  if (elLblMod && t.lbl_module) elLblMod.textContent = t.lbl_module;
  const elLblActRel = document.getElementById('lbl-active-release');
  if (elLblActRel && t.lbl_active_release) elLblActRel.textContent = t.lbl_active_release;
  const elLblRevs = document.getElementById('lbl-revisions');
  if (elLblRevs && t.lbl_revisions) elLblRevs.textContent = t.lbl_revisions;
  const elUpHead = document.getElementById('upstream-heading');
  if (elUpHead && t.upstream_heading) elUpHead.textContent = t.upstream_heading;
  const elUpDoc = document.getElementById('lbl-upstream-doc');
  if (elUpDoc && t.upstream_doc) elUpDoc.textContent = t.upstream_doc;
  const elDocPlace = document.getElementById('lbl-doc-place');
  if (elDocPlace) elDocPlace.textContent = t.doc_place_label;
  const elSyntaxH4 = document.getElementById('lbl-syntax');
  if (elSyntaxH4 && t.syntax) elSyntaxH4.textContent = t.syntax;
  const elDescH4 = document.getElementById('lbl-desc');
  if (elDescH4 && t.desc) elDescH4.textContent = t.desc;
  const elPropsH4 = document.getElementById('lbl-props');
  if (elPropsH4 && t.props) elPropsH4.textContent = t.props;
  const elThDate = document.getElementById('th-date');
  if (elThDate && t.th_date) elThDate.textContent = t.th_date;
  const elThTrigger = document.getElementById('th-trigger');
  if (elThTrigger && t.th_trigger) elThTrigger.textContent = t.th_trigger;
  const elHeroTitle = document.getElementById('hero-title');
  if (elHeroTitle && t.hero_title) elHeroTitle.textContent = t.hero_title;
  const elHeroDesc = document.getElementById('hero-desc');
  if (elHeroDesc && t.hero_desc) elHeroDesc.textContent = t.hero_desc;
  const elHeroBtn = document.getElementById('hero-search-btn');
  if (elHeroBtn && t.search_btn) elHeroBtn.textContent = t.search_btn;
  const elSearchInput = document.getElementById('rec-search-input');
  if (elSearchInput && t.hero_placeholder) elSearchInput.placeholder = t.hero_placeholder;
  const elErrTitle = document.getElementById('rec-error-title');
  if (elErrTitle && t.not_found_title) elErrTitle.textContent = t.not_found_title;
  const elErrBtn = document.getElementById('rec-error-btn');
  if (elErrBtn && t.catalog_btn) elErrBtn.textContent = t.catalog_btn;

  let shownRecord = null;
  window.__recordPopstate = function () {
    if (!shownRecord) return;
    const rel = new URLSearchParams(window.location.search).get('release') || null;
    selectedRelease = rel;
    renderRecord(shownRecord, rel);
  };

  if (!rawId && !reqDoc && !reqSnippet) {
    loadingEl.style.display = 'none';
    searchHero.style.display = 'block';
    return;
  }

  function loadRecordData(reqId) {
    return caseSafeJson("versions/data/", reqId, d => d && String(d.canonical_id || "").split("/").pop());
  }

  /* case-safe-names:begin */
  // versions/data ist eine kshard-Familie (generate.py _write_record_family, N=1024): Schlüssel ist der
  // Dateiname <stamm>.json, bei Schreibvarianten <stamm>~<Maske>.json (case_safe_names.py). Gelesen wird
  // über static/kshard.js, nie als Datei je Kennung. versions/snippets bleibt eine Datei je Kennung.
  // Fehlt kshard.js oder der Datensatz, ist das eine benannte Lücke, kein stiller leerer Stand.
  function caseMask(id) {
    let out = '', v = 0, k = 0;
    for (const ch of String(id)) {
      if (!/[A-Za-z]/.test(ch)) continue;
      v = v * 2 + (/[A-Z]/.test(ch) ? 1 : 0);
      if (++k === 4) { out += v.toString(16); v = 0; k = 0; }
    }
    if (k) out += (v << (4 - k)).toString(16);
    return out || '0';
  }
  let readerReady = null;
  function loadReaderScripts() {
    if (window.KShard && window.BundleKeys && window.Wortlaut) return Promise.resolve();
    if (!readerReady) readerReady = ["kshard.js", "bundle-keys.js", "wortlaut.js"].reduce((chain, name) => {
      return chain.then(() => new Promise((resolve, reject) => {
        if (name === "kshard.js" && window.KShard) { resolve(); return; }
        if (name === "bundle-keys.js" && window.BundleKeys) { resolve(); return; }
        if (name === "wortlaut.js" && window.Wortlaut) { resolve(); return; }
        const sc = document.createElement("script");
        sc.src = rootPrefix + "static/" + name;
        sc.onload = () => {
          const ok = (name === "kshard.js" && window.KShard) || (name === "bundle-keys.js" && window.BundleKeys) || (name === "wortlaut.js" && window.Wortlaut);
          if (ok) resolve(); else reject(new Error("Lücke: " + name));
        };
        sc.onerror = () => { readerReady = null; reject(new Error("Lücke: " + name)); };
        document.head.appendChild(sc);
      }));
    }, Promise.resolve());
    return readerReady;
  }
  // Fundstelle im Dokument (Feedback 03.12.): die konstitutive Einheit des gewählten Release aus evidence.snippets
  // (static/lesesicht-kern.js documentPlace), Link in den Reiter Dokumente. Ohne Einheit in diesem Release bleibt
  // der Absatz verborgen, mit verborgener Marke record:doc_unit; es wird nicht auf ein anderes Release ausgewichen.
  let kernReady = null;
  function loadKernScript() {
    if (window.LesesichtKern) return Promise.resolve();
    if (!kernReady) kernReady = new Promise((resolve, reject) => {
      const sc = document.createElement("script");
      sc.src = rootPrefix + "static/lesesicht-kern.js";
      sc.onload = () => { if (window.LesesichtKern) resolve(); else reject(new Error("Lücke: lesesicht-kern.js")); };
      sc.onerror = () => { kernReady = null; reject(new Error("Lücke: lesesicht-kern.js")); };
      document.head.appendChild(sc);
    });
    return kernReady;
  }
  let docPlaceSeq = 0;
  function docPlaceGap(box, kind) {
    box.hidden = true;
    let mark = document.getElementById('spec-doc-place-gap');
    if (!mark) {
      mark = document.createElement('template');
      mark.id = 'spec-doc-place-gap';
      mark.className = 'gap-hidden';
      box.parentNode.insertBefore(mark, box.nextSibling);
    }
    mark.setAttribute('data-gap-kind', kind);
  }
  function docPlaceText(place) {
    if (place.section && place.page) return tf('doc_place_text', { section: place.section, page: place.page });
    if (place.section) return tf('doc_place_section', { section: place.section });
    if (place.page) return tf('doc_place_page', { page: place.page });
    return place.unit;
  }
  function applyDocPlace(record, rel, reqId) {
    const seq = ++docPlaceSeq;
    const box = document.getElementById('spec-doc-place');
    const link = document.getElementById('spec-doc-place-link');
    const text = document.getElementById('spec-doc-place-text');
    if (!box || !link || !text) return;
    box.hidden = true;
    Promise.all([loadReaderScripts(), loadKernScript()]).then(() => {
      if (seq !== docPlaceSeq) return;
      const K = window.LesesichtKern;
      const place = rel ? K.documentPlace(record, rel, window.BundleKeys) : { gap: 'doc_release' };
      const href = place.gap ? '' : K.documentHref(place, reqId);
      if (!href) { docPlaceGap(box, 'record:' + (place.gap || 'doc_href')); return; }
      link.href = '../' + href;
      link.title = t.doc_place_title;
      text.textContent = docPlaceText(place);
      const mark = document.getElementById('spec-doc-place-gap');
      if (mark) mark.remove();
      box.hidden = false;
    }).catch(() => { if (seq === docPlaceSeq) docPlaceGap(box, 'record:lesesicht-kern.js'); });
  }
  function recordFamilyJson(name, id) {
    return loadReaderScripts().then(() => {
      const ctx = window.Wortlaut.page(rootPrefix);
      return window.Wortlaut.family(ctx, "data").getText(name + ".json");
    }).then(text => JSON.parse(text)).catch(err => {
      // „missing“ ist nur der erste Name: die Schreibvariante ~<Maske> kann den Datensatz noch tragen.
      // Gewarnt wird hier für echte Lücken (kshard.js, Shard). Fehlt der Datensatz in beiden Namen, warnt caseSafeJson.
      if (err && err.gap === "missing") throw err;
      if (typeof console !== "undefined" && err && /^Lücke/.test(String(err.message))) {
        console.warn("record: " + err.message + " (" + id + ")");
      }
      throw err;
    });
  }
  function caseSafeJson(dir, id, ownId) {
    const key = String(id);
    const stem = key.replace(/[^A-Za-z0-9_.\-]/g, '_');
    const get = name => {
      if (dir === "versions/data/") return recordFamilyJson(name, key);
      return fetch(rootPrefix + dir + encodeURIComponent(name) + '.json').then(res => {
        if (!res.ok) throw new Error('Not found');
        return res.json();
      });
    };
    return get(stem).then(data => {
      const own = String(ownId(data) || '');
      if (own !== key && own.toLowerCase() === key.toLowerCase()) throw new Error('case variant');
      return data;
    }).catch(err => {
      if (err && err.message === "Lücke: kshard.js") throw err;
      return get(stem + '~' + caseMask(key)).catch(err2 => {
        if (err2 && err2.gap === "missing" && typeof console !== "undefined") {
          console.warn("record: " + err2.message + " (" + key + ")");
        }
        throw err2;
      });
    });
  }
  /* case-safe-names:end */

  if (reqDoc && reqPage) {
    // Snippet-Seitenansicht für bestimmtes Dokument und Seite
    const pageTitle = reqDoc + ' (p. ' + reqPage + ')';
    if (navRecordId) navRecordId.textContent = pageTitle;
    document.title = pageTitle + ' — ' + t.title;
    caseSafeJson('versions/snippets/', reqDoc + '_p' + reqPage, d => d && d.doc + '_p' + d.page)
      .then(data => {
        renderSnippetPage(data);
      })
      .catch(err => {
        loadingEl.style.display = 'none';
        errorEl.style.display = 'block';
        errorTitle.textContent = t.not_found_title;
        errorDesc.textContent = tf('snip_page_missing', { doc: reqDoc, page: reqPage });
        errorBtn.href = '../index.html';
      });
  } else if (reqSnippet || (rawId && rawId.startsWith('SNIP_'))) {
    // Einzelnes Snippet
    const snipId = reqSnippet || rawId;
    if (navRecordId) navRecordId.textContent = snipId;
    document.title = snipId + ' — ' + t.title;
    caseSafeJson('versions/snippets/', snipId, d => d && d.id)
      .then(data => {
        renderSnippetPage(data);
      })
      .catch(err => {
        loadingEl.style.display = 'none';
        errorEl.style.display = 'block';
        errorTitle.textContent = t.not_found_title;
        errorDesc.textContent = tf('snip_missing', { id: snipId });
        errorBtn.href = '../index.html';
      });
  } else {
    // Reguläres Spezifikations-Element (SWS / PRS / RS)
    if (navRecordId) navRecordId.textContent = reqId;
    document.title = reqId + ' — ' + t.title;

    loadRecordData(reqId)
      .then(data => resolveRecordWording(data))
      .then(data => {
        if (!selectedRelease) {
          const uni = deriveModuleAndPlatform(reqId, data.canonical_id).platform_key;
          const st = storedRelease(uni);
          const known = ((MODULE_PAGES.releases || {})[uni] || []);
          if (st && known.includes(st)) {
            selectedRelease = st;
            window.history.replaceState(window.history.state, '', releaseUrl(st));
          }
        }
        renderRecord(data, selectedRelease);
      })
      .catch(err => {
        // Beim Verlassen abgebrochener Abruf (Safari: „Load failed“): kein „nicht gefunden“; kommt die Seite
        // aus dem Back-Forward-Cache zurück, lädt der pageshow-Handler unten sie neu.
        if (recPageHidden) return;
        // Keine Record-Daten: ehrliche Fehlermeldung, kein synthetischer Ersatzinhalt.
        loadingEl.style.display = 'none';
        errorEl.style.display = 'block';
        errorTitle.textContent = t.not_found_title;
        errorDesc.textContent = t.not_found_desc.replace('{id}', reqId);
        errorBtn.href = '../versions.html?q=' + encodeURIComponent(reqId);
      });
  }

  /* classic-upstream:begin */
  // Upstream-Trace einer Classic-SWS-Anforderung (versions/data/<ID>.json: upstream_trace,
  // erzeugt von _src/tools/classic_upstream.py). Zeigt die Upstream-IDs des gewählten
  // Releases (sonst des jüngsten älteren, sonst des ältesten) und notiert Releases mit
  // abweichendem Trace. "⌋()" und eine fehlende Angabe gelten beim Vergleich als gleich.
  function classicUpstreamView(trace, curRel, L) {
    if (!trace || !trace.releases) return null;
    function esc(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }
    function relKey(r) {
      const m = /^R(\d{2})-(\d{2})$/.exec(String(r || ''));
      return m ? parseInt(m[1], 10) * 100 + parseInt(m[2], 10) : -1;
    }
    const rels = Object.keys(trace.releases).filter(r => relKey(r) >= 0).sort((a, b) => relKey(a) - relKey(b));
    if (!rels.length) return null;
    let shown = rels[rels.length - 1];
    if (curRel && rels.indexOf(curRel) >= 0) {
      shown = curRel;
    } else if (curRel) {
      const k = relKey(curRel);
      const older = k >= 0 ? rels.filter(r => relKey(r) <= k) : [];
      shown = older.length ? older[older.length - 1] : rels[0];
    }
    function sig(v) {
      return (v && v.length) ? v.map(x => x.id).slice().sort().join(',') : '';
    }
    function itemHtml(it) {
      const code = '<code>' + esc(it.id) + '</code>';
      if (it.record) {
        return '<li><a class="rec-quick-chip internal-spec-ref" href="record.html?id=' + encodeURIComponent(it.id) +
          '&release=' + encodeURIComponent(shown) + '">' + code + '</a></li>';
      }
      if (typeof it.url === 'string' && it.url) {
        const other = (it.doc_release && it.doc_release !== shown) ? (' (' + esc(it.doc_release) + ')') : '';
        return '<li><a class="rec-quick-chip spec-upstream-srs" href="' + esc(it.url) +
          '" target="_blank" rel="noopener noreferrer" title="' + esc(String(L.open_srs || '').replace('{doc}', it.doc || '')) + '">' +
          code + '</a> <span class="spec-upstream-doc">' + esc(it.doc).replace(/_/g, '_<wbr>') + other + '</span></li>';
      }
      if (!L.no_doc) return '<li>' + code + '</li>';
      return '<li>' + code + ' <span class="spec-upstream-doc">' + esc(L.no_doc) + '</span></li>';
    }
    const cur = trace.releases[shown];
    const listHtml = (cur && cur.length)
      ? cur.map(itemHtml).join('')
      : '<li class="spec-upstream-none">' + esc(Array.isArray(cur) ? L.none_explicit : L.none_given) + '</li>';
    const groups = [];
    rels.forEach(r => {
      const s = sig(trace.releases[r]);
      const last = groups[groups.length - 1];
      if (last && last.sig === s && ReleaseAxis.ordinal(r) - ReleaseAxis.ordinal(last.to) === 1) {
        last.to = r;
      } else {
        groups.push({ from: r, to: r, sig: s, val: trace.releases[r] });
      }
    });
    const shownSig = sig(cur);
    const others = groups.filter(g => g.sig !== shownSig);
    let noteHtml = '';
    if (others.length) {
      noteHtml = esc(L.differs) + ' ' + others.map(g => {
        const span = g.from === g.to ? g.from : (g.from + '–' + g.to);
        const ids = (g.val && g.val.length) ? g.val.map(x => '<code>' + esc(x.id) + '</code>').join(', ') : esc(L.none_short);
        return '<span class="spec-upstream-note-item"><strong>' + esc(span) + ':</strong> ' + ids + '</span>';
      }).join(' · ');
    }
    return {
      heading: L.heading,
      releaseLabel: String(L.as_of || '{rel}').replace('{rel}', shown),
      listHtml: listHtml,
      noteHtml: noteHtml,
      shownRelease: shown
    };
  }

  // Gegenrichtung (Record-Feld satisfied_by): erfüllende Kennungen je Release.
  // Deutsch und Englisch stehen hier; jede andere Seitensprache zeigt Englisch
  // (data-text-fallback="en"), bis der UI-Katalog die Texte führt.
  function pageLang() {
    const el = document.getElementById('autodocs-ui-i18n');
    const lang = el ? el.getAttribute('data-lang') : '';
    return lang || 'de';
  }
  function satisfiedLabels() {
    const de = {
      heading: 'Erfüllt durch:', as_of: 'Stand {rel}',
      none_explicit: 'Keine erfüllende Anforderung in diesem Release.',
      none_given: 'Keine erfüllende Anforderung in diesem Release.',
      none_short: 'keine', differs: 'Abweichend in anderen Releases:',
      open_srs: '', no_doc: ''
    };
    const en = {
      heading: 'Satisfied by:', as_of: 'As of {rel}',
      none_explicit: 'No satisfying requirement in this release.',
      none_given: 'No satisfying requirement in this release.',
      none_short: 'none', differs: 'Different in other releases:',
      open_srs: '', no_doc: ''
    };
    return pageLang() === 'de' ? de : en;
  }
  /* classic-upstream:end */

  function upstreamLabels() {
    const pick = k => (t[k] !== undefined ? t[k] : I18N_DE[k]);
    return {
      heading: pick('upstream_srs'), as_of: pick('upstream_srs_as_of'),
      none_explicit: pick('upstream_srs_none_explicit'), none_given: pick('upstream_srs_none_given'),
      none_short: pick('upstream_srs_none_short'), differs: pick('upstream_srs_differs'),
      open_srs: pick('upstream_srs_open'), no_doc: pick('upstream_srs_no_doc')
    };
  }

  function applySatisfiedView(record, rel) {
    if (!satisfiedWrap) return;
    const view = record && record.satisfied_by
      ? classicUpstreamView(record.satisfied_by, rel, satisfiedLabels(), 'satisfying')
      : null;
    if (!view) {
      satisfiedWrap.style.display = 'none';
      return;
    }
    satisfiedWrap.style.display = 'block';
    const lang = pageLang();
    if (lang !== 'de' && lang !== 'en') {
      satisfiedWrap.lang = 'en';
      satisfiedWrap.setAttribute('data-text-fallback', 'en');
    } else {
      satisfiedWrap.removeAttribute('lang');
      satisfiedWrap.removeAttribute('data-text-fallback');
    }
    const heading = document.getElementById('spec-satisfied-heading');
    if (heading) heading.textContent = view.heading;
    if (satisfiedRel) satisfiedRel.textContent = view.releaseLabel;
    if (satisfiedList) satisfiedList.innerHTML = view.listHtml;
    if (satisfiedNote) {
      satisfiedNote.innerHTML = view.noteHtml || '';
      satisfiedNote.style.display = view.noteHtml ? 'block' : 'none';
    }
  }

  function resetUpstreamExtras() {
    if (upstreamRel) upstreamRel.textContent = '';
    if (upstreamNote) {
      upstreamNote.innerHTML = '';
      upstreamNote.style.display = 'none';
    }
    if (satisfiedRel) satisfiedRel.textContent = '';
    if (satisfiedList) satisfiedList.innerHTML = '';
    if (satisfiedNote) {
      satisfiedNote.innerHTML = '';
      satisfiedNote.style.display = 'none';
    }
    if (satisfiedWrap) {
      satisfiedWrap.style.display = 'none';
      satisfiedWrap.removeAttribute('lang');
      satisfiedWrap.removeAttribute('data-text-fallback');
    }
  }

  // Gespeicherte Wortlaute tragen HTML-Entitäten als Text (&lt; void &gt;, teils doppelt maskiert):
  // einmal bis zum Fixpunkt auflösen (wie decodeFully im Versions-Explorer), danach wie jeder Text maskieren.
  // Aufgelöst werden nur &lt; &gt; &amp; &quot; &apos; &nbsp; und numerische Entitäten; nie als HTML eingesetzt.
  function decodeFully(text) {
    const NAMED = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: '\u00a0' };
    let out = String(text || '');
    for (let k = 0; k < 3; k++) {
      const next = out.replace(/&(?:([A-Za-z]+)|#(\d+)|#x([0-9A-Fa-f]+));/g, (m, name, dec, hex) => {
        if (name) return Object.prototype.hasOwnProperty.call(NAMED, name) ? NAMED[name] : m;
        const code = dec ? parseInt(dec, 10) : parseInt(hex, 16);
        return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
      });
      if (next === out) break;
      out = next;
    }
    return out;
  }

  // Zusammenführungen (rejoin) über den ganzen Wortlaut (wie shownContent im Versions-Explorer)
  function versionBody(v) {
    return (v && typeof v.content === "string") ? v.content : "";
  }
  function versionText(v) {
    if (v && v.wortlautGap && typeof v.content !== "string") return v.wortlautGap;
    if (window.Wortlaut && typeof Wortlaut.versionText === "function") return Wortlaut.versionText(v);
    return versionBody(v);
  }
  function resolveRecordWording(data) {
    if (!data || typeof data !== "object") return Promise.resolve(data);
    return loadReaderScripts().then(() => {
      const ctx = window.Wortlaut.page(rootPrefix);
      return window.Wortlaut.resolveRecord(data, ctx).catch(err => {
        const gap = err && err.message ? err.message : "Daten fehlen: Wortlaut";
        const versions = Array.isArray(data.versions) ? data.versions : [];
        return Promise.all(versions.map(v => {
          if (!v || !v.w || typeof v.content === "string") return null;
          return window.Wortlaut.resolveVersion(v, ctx).catch(verr => {
            v.wortlautGap = verr && verr.message ? verr.message : gap;
            if (Object.prototype.hasOwnProperty.call(v, "content")) delete v.content;
          });
        })).then(() => {
          data.wortlautGap = gap;
          return data;
        });
      });
    });
  }
  function shownContent(v) {
    if (v && v.wortlautGap && typeof v.content !== "string") return v.wortlautGap;
    const s = versionBody(v), r = v && v.rejoin;
    if (!r || r.applied || !r.e || !r.e.length) return s;
    let out = '', pos = 0;
    for (const e of r.e) {
      if (e[0] < pos || e[0] + e[1] > s.length) return s;
      out += s.slice(pos, e[0]) + e[2];
      pos = e[0] + e[1];
    }
    return out + s.slice(pos);
  }

  // Übersetzte Prosa-Angaben der Tabelle (PROSE_FIELDS in static/spec-text-i18n.js und spec_text_i18n.py)
  const SPEC_PROSE_FIELDS = { 'Return value': 'return_value', 'Notes': 'notes', 'Note': 'note', 'Rationale': 'rationale', 'Caption': 'caption', 'Requirement text': 'requirement_text' };
  function specFieldId(k, nth) {
    if (!Object.prototype.hasOwnProperty.call(SPEC_PROSE_FIELDS, k)) return '';
    return nth > 1 ? SPEC_PROSE_FIELDS[k] + '_' + nth : SPEC_PROSE_FIELDS[k];
  }

  const TPS_LABELS = {"de": {"Class": "Klasse", "Package": "Paket", "Status": "Status", "Tags": "Tags", "Attribute": "Attribute", "Note": "Hinweis", "flat": "Flachtext", "structured": "Strukturierte Ansicht", "truncated": "Gekürzt (Fortsetzung auf Folge-PDF-Seite)", "Caption": "Bildunterschrift", "Requirement text": "Anforderungstext", "Remark": "Bemerkung", "Requirement title": "Anforderungstitel", "Requirement ID": "Anforderungskennung", "Base": "Basis", "Subclasses": "Unterklassen", "Aggregated by": "Aggregiert von", "Table caption": "Tabellenbeschriftung", "Upstream requirements": "Vorgelagerte Anforderungen", "Remainder": "Nicht zugeordnet"}, "en": {"Class": "Class", "Package": "Package", "Status": "Status", "Tags": "Tags", "Attribute": "Attributes", "Note": "Note", "flat": "Flat text", "structured": "Structured view", "truncated": "Truncated (continued on following PDF page)", "Caption": "Caption", "Requirement text": "Requirement text", "Remark": "Remark", "Requirement title": "Requirement title", "Requirement ID": "Requirement ID", "Base": "Base", "Subclasses": "Subclasses", "Aggregated by": "Aggregated by", "Table caption": "Table caption", "Upstream requirements": "Upstream requirements", "Remainder": "Unparsed"}, "es": {"Class": "Clase", "Package": "Paquete", "Status": "Estado", "Tags": "Etiquetas", "Attribute": "Atributos", "Note": "Nota", "flat": "Texto plano", "structured": "Vista estructurada", "truncated": "Abreviado (continúa en la siguiente página del PDF)", "Caption": "Leyenda", "Requirement text": "Texto del requisito", "Remark": "Observación", "Requirement title": "Título del requisito", "Requirement ID": "Identificador del requisito", "Base": "Base", "Subclasses": "Subclases", "Aggregated by": "Agregado por", "Table caption": "Leyenda de la tabla", "Upstream requirements": "Requisitos previos", "Remainder": "Sin analizar"}, "pt": {"Class": "Classe", "Package": "Pacote", "Status": "Estado", "Tags": "Etiquetas", "Attribute": "Atributos", "Note": "Nota", "flat": "Texto simples", "structured": "Vista estruturada", "truncated": "Abreviado (continua na página seguinte do PDF)", "Caption": "Legenda", "Requirement text": "Texto do requisito", "Remark": "Observação", "Requirement title": "Título do requisito", "Requirement ID": "Identificador do requisito", "Base": "Base", "Subclasses": "Subclasses", "Aggregated by": "Agregado por", "Table caption": "Legenda da tabela", "Upstream requirements": "Requisitos a montante", "Remainder": "Não analisado"}, "fr": {"Class": "Classe", "Package": "Paquet", "Status": "Statut", "Tags": "Balises", "Attribute": "Attributs", "Note": "Remarque", "flat": "Texte brut", "structured": "Vue structurée", "truncated": "Tronqué (suite sur la page PDF suivante)", "Caption": "Légende", "Requirement text": "Texte de l'exigence", "Remark": "Remarque", "Requirement title": "Titre de l'exigence", "Requirement ID": "Identifiant de l'exigence", "Base": "Base", "Subclasses": "Sous-classes", "Aggregated by": "Agrégé par", "Table caption": "Légende du tableau", "Upstream requirements": "Exigences en amont", "Remainder": "Non analysé"}, "ru": {"Class": "Класс", "Package": "Пакет", "Status": "Статус", "Tags": "Теги", "Attribute": "Атрибуты", "Note": "Примечание", "flat": "Простой текст", "structured": "Структурированный вид", "truncated": "Сокращено (продолжение на следующей странице PDF)", "Caption": "Подпись", "Requirement text": "Текст требования", "Remark": "Примечание", "Requirement title": "Заголовок требования", "Requirement ID": "Идентификатор требования", "Base": "База", "Subclasses": "Подклассы", "Aggregated by": "Агрегировано", "Table caption": "Подпись таблицы", "Upstream requirements": "Исходные требования", "Remainder": "Не разобрано"}, "ar": {"Class": "فئة", "Package": "حزمة", "Status": "الحالة", "Tags": "علامات", "Attribute": "سمات", "Note": "ملاحظة", "flat": "نص عادي", "structured": "عرض مهيكل", "truncated": "مقتطع (تتمة في صفحة PDF التالية)", "Caption": "تسمية", "Requirement text": "نص المتطلب", "Remark": "ملاحظة", "Requirement title": "عنوان المتطلب", "Requirement ID": "معرّف المتطلب", "Base": "أساس", "Subclasses": "فئات فرعية", "Aggregated by": "مُجمَّع بواسطة", "Table caption": "تسمية الجدول", "Upstream requirements": "متطلبات سابقة", "Remainder": "غير محلَّل"}, "hi": {"Class": "वर्ग", "Package": "पैकेज", "Status": "स्थिति", "Tags": "टैग", "Attribute": "विशेषताएं", "Note": "नोट", "flat": "सादा पाठ", "structured": "संरचित दृश्य", "truncated": "संक्षिप्त (अगले PDF पृष्ठ पर जारी)", "Caption": "कैप्शन", "Requirement text": "आवश्यकता पाठ", "Remark": "टिप्पणी", "Requirement title": "आवश्यकता शीर्षक", "Requirement ID": "आवश्यकता पहचान", "Base": "आधार", "Subclasses": "उपवर्ग", "Aggregated by": "द्वारा एकत्र", "Table caption": "तालिका कैप्शन", "Upstream requirements": "अपस्ट्रीम आवश्यकताएँ", "Remainder": "अपार्स किया"}, "ko": {"Class": "클래스", "Package": "패키지", "Status": "상태", "Tags": "태그", "Attribute": "속성", "Note": "참고", "flat": "일반 텍스트", "structured": "구조화된 보기", "truncated": "생략됨 (다음 PDF 페이지에 계속)", "Caption": "캡션", "Requirement text": "요구사항 본문", "Remark": "비고", "Requirement title": "요구사항 제목", "Requirement ID": "요구사항 ID", "Base": "기반", "Subclasses": "하위 클래스", "Aggregated by": "집계 대상", "Table caption": "표 캡션", "Upstream requirements": "상위 요구사항", "Remainder": "미해석"}, "zh": {"Class": "类", "Package": "包", "Status": "状态", "Tags": "标签", "Attribute": "属性", "Note": "说明", "flat": "纯文本", "structured": "结构化视图", "truncated": "已截断（后续内容见下一页 PDF）", "Caption": "图题", "Requirement text": "需求正文", "Remark": "备注", "Requirement title": "需求标题", "Requirement ID": "需求标识", "Base": "基类", "Subclasses": "子类", "Aggregated by": "聚合方", "Table caption": "表题", "Upstream requirements": "上游需求", "Remainder": "未解析"}, "nl": {"Class": "Klasse", "Package": "Pakket", "Status": "Status", "Tags": "Tags", "Attribute": "Attributen", "Note": "Opmerking", "flat": "Platte tekst", "structured": "Gestructureerde weergave", "truncated": "Ingekort (vervolg op volgende PDF-pagina)", "Caption": "Bijschrift", "Requirement text": "Eistekst", "Remark": "Opmerking", "Requirement title": "Eistitel", "Requirement ID": "Eis-ID", "Base": "Basis", "Subclasses": "Subklassen", "Aggregated by": "Geaggregeerd door", "Table caption": "Tabelbijschrift", "Upstream requirements": "Stroomopwaartse eisen", "Remainder": "Niet ingedeeld"}};
  function tpsLabel(k) {
    const pack = TPS_LABELS[currentLang] || TPS_LABELS.en || {};
    if (Object.prototype.hasOwnProperty.call(pack, k)) return pack[k];
    const en = TPS_LABELS.en || {};
    return Object.prototype.hasOwnProperty.call(en, k) ? en[k] : k;
  }
  function tpsSpanOk(sp, n) { return Array.isArray(sp) && sp.length === 2 && sp[0] >= 0 && sp[0] <= sp[1] && sp[1] <= n; }
  function tpsNoteOf(ver) {
    const note = ver && (ver.fields || ver.tpsfields);
    if (!note || typeof note !== 'object' || note.rule !== 'tps-fields@1' || (note.set !== 'tps-meta' && note.set !== 'tps-req')) return null;
    const n = typeof (ver && ver.content) === 'string' ? ver.content.length : -1;
    if (n < 0 || !Array.isArray(note.f)) return null;
    if (!note.f.length && !note.caption && !(Array.isArray(note.blocks) && note.blocks.length)) return null;
    const ok = (sp) => tpsSpanOk(sp, n);
    const list = (x) => (x == null ? [] : (Array.isArray(x) ? x : null));
    try {
      const good = note.f.every((f) => { if (!f || typeof f !== 'object') return false; const v = list(f.v), h = list(f.head), r = list(f.rows); return v !== null && h !== null && r !== null && (!f.l || ok(f.l)) && v.every(ok) && h.every(ok) && r.every((row) => Array.isArray(row) && row.every(ok)); });
      if (!good) return null;
      if (note.caption && !ok(note.caption)) return null;
      if (note.blocks != null && (!Array.isArray(note.blocks) || !note.blocks.every((b) => b && ok(b.span)))) return null;
    } catch (e) { return null; }
    return note;
  }
  function bindTpsChrome(on) {
    const btn = document.getElementById('rec-tps-toggle');
    const flat = document.getElementById('rec-tps-flat');
    const struct = document.getElementById('rec-tps-struct');
    const chips = document.getElementById('rec-tps-chips');
    const cap = document.getElementById('rec-tps-caption');
    if (!btn || !flat || !struct) return;
    if (!on) {
      btn.hidden = true;
      flat.hidden = true;
      struct.hidden = false;
      if (chips) { chips.hidden = true; chips.innerHTML = ''; }
      if (cap) { cap.hidden = true; cap.innerHTML = ''; }
      return;
    }
    btn.hidden = false;
    flat.hidden = true;
    struct.hidden = false;
    btn.textContent = tpsLabel('flat');
    btn.onclick = function () {
      const showFlat = !struct.hidden;
      struct.hidden = showFlat;
      flat.hidden = !showFlat;
      btn.textContent = tpsLabel(showFlat ? 'structured' : 'flat');
    };
  }
  // Code im Spezifikationstext (static/spec-code.js, Kopf-Skript wie spec-text-i18n.js): Monospace und Einrückung
  // nach gängigen Regeln, Wortlaut unverändert. Ohne Modul oder ohne Codeblock bleibt die bisherige Darstellung;
  // lädt das Modul erst nach dem ersten Zeichnen, wird nach DOMContentLoaded nachgezogen.
  function specCodeFill(el, text, opts) {
    const SC = window.SpecCode;
    el.__specCode = text;
    if (!SC) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { if (el.__specCode === text && window.SpecCode) specCodeFill(el, text, opts); }, { once: true });
      }
      return false;
    }
    if (!SC.segments(text).blocks.length) return false;
    SC.fill(el, text, opts);
    return true;
  }
  function whenSpecText(fn) {
    if (window.SpecTextI18n) { fn(); return; }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => { if (window.SpecTextI18n) fn(); }, { once: true });
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Angaben einer API-Tabelle („Scope“, „Thread Safety“, „Parameters (in)“ …) liefert der Export als Vermerk
  // „fields“ je Versionszeile (export_versions.py, _src/tools/api_fields.py, Regel api-fields@1): Spannen in
  // UTF-16-Einheiten über content, aus geschlossenen Beschriftungsmengen je Plattform und Release. Die Seite
  // zerlegt den Wortlaut nicht mehr selbst an einer Wortliste (bis api-fields@1 landete jede unbekannte
  // Beschriftung samt Rest in der vorigen Angabe, bei SWS_EM_02278 alles unter „Scope“). Ohne Vermerk bleibt
  // der Wortlaut ungeteilt; nur die Upstream-Kennungen werden herausgelesen.
  /* api-fields:begin */
  const FIELD_ELSEWHERE = ['Service Name', 'Name', 'Kind', 'Syntax', 'Description', 'Upstream requirements', 'Text'];
  // Die Adaptive-Fassungen aus den Seiten-Records tragen HTML-Entitäten („&lt; void &gt;“); einmal auflösen
  function decodeEntities(s) {
    if (!s || s.indexOf('&') < 0) return s;
    const named = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: '\u00a0' };
    return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z]+);/g, (m, e) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return isFinite(n) ? String.fromCodePoint(n) : m;
      }
      return Object.prototype.hasOwnProperty.call(named, e) ? named[e] : m;
    });
  }
  // Text einer Spanne; Zusammenführungen aus „rejoin“ (text_rejoin.py) innerhalb der Spanne angewandt
  function spanText(ver, sp, ent) {
    const text = ver.content || '';
    const a = sp[0], b = sp[1];
    const edits = ((ver.rejoin && ver.rejoin.e) || [])
      .filter(e => e[0] >= a && e[0] + e[1] <= b)
      .sort((x, y) => x[0] - y[0]);
    let out = '', pos = a;
    edits.forEach(e => { if (e[0] >= pos) { out += text.slice(pos, e[0]) + e[2]; pos = e[0] + e[1]; } });
    out += text.slice(pos, b);
    out = out.trim();
    return ent ? decodeEntities(out) : out;
  }
  function tpsShowPiece(s) {
    return String(s || '')
      .replace(/▽[\s\S]{0,500}?△/g, ' ')
      .replace(/[▽△]/g, '')
      .replace(/T[ \t]+(emplates?)\b/g, function (_, w) { return 'T' + w; })
      .replace(/(?<=[a-z][A-Z])[ \t\n]+(?=[a-z])/g, '')
      .replace(/(?<!T )(?<!\w)emplates?\b/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/^\s+|\s+$/g, '');
  }
  function noteFields(ver) {
    const note = ver && (ver.fields || ver.tpsfields);
    if (!note || !Array.isArray(note.f) || !ver.content) return null;
    const ent = !!note.ent;
    const tpsPiece = (note.rule === 'tps-fields@1' || note.set === 'tps-meta' || note.set === 'tps-req') ? tpsShowPiece : function (s) { return s; };
    let first = ver.content.length;
    const list = note.f.map(f => {
      (f.v || []).concat(f.l ? [f.l] : []).forEach(sp => { if (sp[0] < first) first = sp[0]; });
      return {
        k: f.k,
        label: f.l ? ver.content.slice(f.l[0], f.l[1]).replace(/\s+/g, ' ').replace(/:$/, '').trim() : '',
        value: (f.v || []).map(sp => tpsPiece(spanText(ver, sp, ent))).filter(Boolean).join('\n'),
        head: (f.head || []).map(sp => tpsPiece(spanText(ver, sp, ent))),
        rows: (f.rows || []).map(r => r.map(sp => tpsPiece(spanText(ver, sp, ent)))),
        tags: f.tags || [],
        unknown: !!f.u
      };
    });
    return { list, preamble: ver.content.slice(0, first).trim() };
  }
  function extractFields(ver) {
    const data = { list: [] };
    const text = (ver && ver.content) || '';
    if (!text) return data;
    const nf = noteFields(ver);
    if (nf) {
      data.list = nf.list;
      nf.list.forEach(f => {
        if (!f.value) return;
        data[f.k] = data[f.k] ? data[f.k] + '\n' + f.value : f.value;
      });
      if (nf.preamble) data['preamble'] = decodeFully(nf.preamble);
      return data;
    }
    data['raw'] = decodeFully(shownContent(ver));
    const up = text.match(/Upstream requirements?\s*:\s*((?:S?RS_[A-Za-z0-9_]+[\s,]*)+)/);
    if (up) data['Upstream requirements'] = up[1].trim();
    return data;
  }
  function fieldValueHtml(f) {
    if ((f.rows && f.rows.length) || (f.head && f.head.length)) {
      const cell = (c, tag) => '<' + tag + (tag === 'th' ? ' scope="col"' : '') + ' style="text-align:start; padding:2px 10px 2px 0; vertical-align:top; border-bottom:1px solid var(--border-default, #e2e8f0);">' + escapeHtml(c).replace(/\n/g, '<br>') + '</' + tag + '>';
      return '<table class="rec-subtable" style="border-collapse:collapse; font-size:13px; width:100%;">' +
        (f.head.length ? '<thead><tr>' + f.head.map(c => cell(c, 'th')).join('') + '</tr></thead>' : '') +
        '<tbody>' + f.rows.map(r => '<tr>' + r.map(c => cell(c, 'td')).join('') + '</tr>').join('') + '</tbody></table>';
    }
    return escapeHtml(f.value).replace(/\n/g, '<br>');
  }
  // Name und Upstream-Anforderungen aus dem Vermerk der Fassung (versions/data: meta.caption, meta.upstream,
  // Regel req-extract@1). Die R25-11-Fassungen tragen keine Zeilen „Symbol:“ und „Upstream requirements:“ mehr;
  // die Tabellenüberschrift „Definition of API function ara::core::Map::Map“ nennt den Namen nach dem letzten „::“.
  // Ohne „::“ in der Überschrift gilt der Name vor „(“ in „Syntax“ (bzw. der deklarierte Name von using/class/enum).
  function identOf(s) {
    // Trennungen des PDF-Satzes („PotentiallyMovingOb- jectsDynamics“, „Handle Type“) zusammenziehen
    return String(s || '').replace(/-\s+/g, '').replace(/\s+/g, '');
  }
  function captionName(meta) {
    const cap = meta && typeof meta.caption === 'string' ? decodeEntities(meta.caption) : '';
    const at = cap.lastIndexOf('::');
    return at < 0 ? '' : identOf(cap.slice(at + 2));
  }
  function syntaxName(syntax) {
    const s = decodeEntities(String(syntax || '')).replace(/\s+/g, ' ').trim();
    const decl = s.match(/^(?:template ?<.*?> ?)?(?:using ([A-Za-z_]\w*) ?=|(?:enum class|enum struct|enum|class|struct|union) ([A-Za-z_][\w:]*))/);
    let name = decl ? (decl[1] || decl[2]) : '';
    if (!name && s.indexOf('(') > 0) name = s.slice(0, s.indexOf('(')).trim().split(' ').pop() || '';
    const at = name.lastIndexOf('::');
    return at < 0 ? name : name.slice(at + 2);
  }
  function recordName(fields, ver) {
    // Nur die erste Zeile: „Name“ trägt bei Klassen die Folgezeilen („Base class: …“) mit
    const name = fields['Service Name'] || fields['Name'] || (fields['Symbol'] ? fields['Symbol'].split('(')[0] : '') ||
      captionName(ver && ver.meta) || syntaxName(fields['Syntax']);
    return String(name || '').split('\n')[0].trim();
  }
  function recordUpstream(fields, ver) {
    const own = fields['Upstream requirements'] || fields['Upstream requirement'] || '';
    if (own) return own;
    const up = ver && ver.meta && ver.meta.upstream;
    return Array.isArray(up) ? up.filter(r => typeof r === 'string' && r).join(', ') : '';
  }  /* api-fields:end */


  // Eigene Kennung (Alt-ID) einer Alt-Anforderung ohne Nachfolger: Datensatzfeld legacy_own_id (s7.intake,
  // tools/legacy_own_records.py). Text nur über textContent.
  function showOwnIdNote(own, versions) {
    let el = document.getElementById('rec-own-id-note');
    if (!own || !own.legacy_id) {
      if (el) el.hidden = true;
      return;
    }
    if (!el) {
      el = document.createElement('p');
      el.id = 'rec-own-id-note';
      el.className = 'rec-own-id-note';
      const headerWrap = document.querySelector('.rec-header');
      if (headerWrap && headerWrap.parentNode) headerWrap.parentNode.insertBefore(el, headerWrap.nextSibling);
    }
    const rels = (versions || []).map(v => v.release);
    const meta = ((versions || [])[0] || {}).meta || {};
    const doc = typeof meta.source_pdf === 'string' && meta.source_pdf ? meta.source_pdf : String((own.document || {}).stem || '');
    el.hidden = false;
    el.textContent = tf('own_id_note', { legacy: own.legacy_id, doc: doc, first: rels[0] || '', last: rels[rels.length - 1] || '' });
  }

  // Release-Achsenschlüssel (#release=2.1 der Dokumentseiten über fold.js, gespeicherte Auswahl) auf die
  // Release-Kennung des Datensatzes derselben Achsenzeile abbilden (2.1 → R2.1.20). Sonst ordnet der Stringvergleich
  // in compareAutosarReleases R2.1.20 hinter 2.1 ein, und die Seite meldet »Erst ab R2.1.20 definiert (in 2.1 nicht
  // vorhanden)«. Erst die Fassungen, dann der Lebenslauf; mehrdeutig (4.3: R4.3.1 und R1.3.0) bleibt der Wert.
  // Steht die Zeile in keiner Liste (BSW04062: Fassungen R2.1.20 und R3.0.7, Lebenslauf ohne R3.2.3), gilt bei eigenen
  // Kennungen (data.legacy_own_id) das Speicher-Tag der Achsenzeile, wenn sie genau eines hat (3.2 → R3.2.3); sonst
  // bleibt der Wert. Gewöhnliche Datensätze behalten dann den Schlüssel des Release-Menüs (4.0, 4.4): Kopfzeile,
  // Hinweis und Brotkrumen-Link (#release= nur für Werte des Menüs) wie zuvor.
  function recordReleaseTag(rel, data) {
    if (!rel || typeof ReleaseAxis === 'undefined') return rel;
    const lc = (data && data.lifecycle) || {};
    const lists = [((data && data.versions) || []).map(v => v.release),
      [].concat(lc.presence_only || [], lc.unchecked || [], lc.dropped_in || [], lc.platform_releases || [])];
    if (lists.some(list => list.includes(rel))) return rel;
    const ord = ReleaseAxis.ordinal(rel);
    if (ord === null) return rel;
    for (const list of lists) {
      const same = list.filter((r, i) => list.indexOf(r) === i && ReleaseAxis.ordinal(r) === ord);
      if (same.length === 1) return same[0];
      if (same.length > 1) return rel;
    }
    if (!(data && data.legacy_own_id)) return rel;
    const tags = (ReleaseAxis.resolve(rel) || {}).store_tags || [];
    return tags.length === 1 ? tags[0] : rel;
  }

  function sameAxisRow(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    const oa = ReleaseAxis.ordinal(a);
    return oa !== null && oa === ReleaseAxis.ordinal(b);
  }

  // Seite im Alt-PDF (Quelle req_legacy, Fundstelle meta.page) statt #nameddest: alte PDFs haben keine benannten
  // Ziele für heutige oder eigene Kennungen. Nur, wenn die Fassung zum Release des Links gehört.
  function legacyPdfPage(ver, rel) {
    const meta = (ver && ver.meta) || {};
    if (!ver || (ver.source !== 'req_legacy' && meta.trigger_kind !== 'req_legacy')) return null;
    if (!sameAxisRow(ver.release, rel)) return null;
    const page = meta.page || meta.source_page;
    return page ? String(page) : null;
  }

  // PDF-Ziel des Links der Datensatzseite: Release, Seite (#page) und benanntes Ziel (#nameddest). Eine eigene Kennung
  // (legacy_own_id) steht nur in den PDFs ihrer Fassungen (R2.1 … R3.2) und dort nie als benanntes Ziel: verlinkt wird
  // immer das PDF der gezeigten Fassung (deren Release, Ordner, Dateiname, #page), auch wenn das gewählte Release keine
  // Fassung hat (ab 4.0, Foundation-Releases R19-11 … R25-11). Ohne gezeigte Fassung ist rel null: kein Link.
  function recordPdfTarget(ver, rel, ownId, reqId) {
    ver = ver || {};
    if (ownId) {
      const own = ver.release || null;
      return { own: true, rel: own, page: own ? legacyPdfPage(ver, own) : null, named: null };
    }
    const pdfRel = sameAxisRow(ver.release, rel) ? ver.release : rel;
    const page = legacyPdfPage(ver, pdfRel);
    return { own: false, rel: pdfRel, page: page, named: page ? null : reqId };
  }

  function deriveModuleAndPlatform(id, canonicalId) {
    const cid = canonicalId || '';
    const isFoundation = cid.includes('AUTOSAR/FO') || id.startsWith('FO_');
    const isClassic = !isFoundation && cid.includes('AUTOSAR/CP') || id.startsWith('SWS_Com_') || id.startsWith('SWS_CAN') || id.startsWith('SWS_Can') || id.startsWith('SWS_Lin') || id.startsWith('SWS_LIN') || id.startsWith('SWS_Fr') || id.startsWith('SWS_FR') || id.startsWith('SWS_Eth') || id.startsWith('SWS_Rte') || id.startsWith('SWS_Os') || id.startsWith('SWS_Dcm') || id.startsWith('SWS_Dem') || id.startsWith('SWS_NvM') || id.startsWith('CP_');
    const platform_key = isFoundation ? 'foundation' : (isClassic ? 'classic' : 'adaptive');
    const platformFallback = isFoundation ? 'Foundation (FO)' : (isClassic ? 'Classic Platform (CP)' : 'Adaptive Platform (AP)');
    const platform = (t.platforms && t.platforms[platform_key]) || platformFallback;
    
    return { platform, platform_key, isClassic, isFoundation, module: moduleToken(id) };
  }

  // Modulkürzel aus der Kennung (gleiche Regel wie export_explorer.module_token): SWS_CM_… → CM,
  // AP_SWS_Fw_… → Fw, ECUC_Adc_… → Adc; sonst ''
  const DOC_TYPES = ['SWS', 'RS', 'SRS', 'PRS', 'TPS', 'ECUC', 'TR', 'EXP', 'CONSTR'];
  function moduleToken(id) {
    const parts = String(id || '').split('_');
    if (parts.length >= 4 && ['AP', 'CP', 'FO'].includes(parts[0].toUpperCase()) && DOC_TYPES.includes(parts[1].toUpperCase())) return parts[2];
    if (parts.length >= 3 && DOC_TYPES.includes(parts[0].toUpperCase()) && !/^\d+$/.test(parts[1])) return parts[1];
    return '';
  }

  // Brotkrumen: Universum › Modul. Ziele aus der veröffentlichten Site (lib_module_pages.py: Kürzel → Modulseite,
  // je Universum die Releases des Release-Menüs). Ohne Modulseite ist das Kürzel Text, kein Verweis; #release=
  // nur, wenn das Ziel-Universum das Release kennt.
  const MODULE_PAGES = {"pages":{"adaptive":{"AIDSM":"modules/idsm.html","ANM":"modules/nm.html","CM":"modules/com.html","CORE":"modules/core.html","CRYPT":"modules/crypto.html","DM":"modules/diag.html","EM":"modules/exec.html","FW":"modules/fw.html","LOG":"modules/log.html","PER":"modules/per.html","PHM":"modules/phm.html","RDS":"modules/rds.html","SHWA":"modules/shwa.html","SM":"modules/sm.html","TS":"modules/tsync.html","UCM":"modules/ucm.html"},"classic":{"ADC":"classic/modules/adc.html","ARTI":"classic/modules/arti.html","BFX":"classic/modules/bfx.html","BMC":"classic/modules/bmc.html","BNDM":"classic/modules/bndm.html","BSWM":"classic/modules/bswm.html","CAL":"classic/modules/cal.html","CAN":"classic/modules/can.html","CANIF":"classic/modules/canif.html","CANNM":"classic/modules/cannm.html","CANSM":"classic/modules/cansm.html","CANTP":"classic/modules/cantp.html","CANTRCV":"classic/modules/cantrcv.html","CANTSYN":"classic/modules/cantsyn.html","CANXL":"classic/modules/canxl.html","CANXLTRCV":"classic/modules/canxltrcv.html","CHRGM":"classic/modules/chrgm.html","CNV2XM":"classic/modules/cnv2xm.html","CNV2XMSG":"classic/modules/cnv2xmsg.html","CNV2XNET":"classic/modules/cnv2xnet.html","CNV2XSEC":"classic/modules/cnv2xsec.html","COM":"classic/modules/com.html","COMM":"classic/modules/comm.html","COMPILER":"classic/modules/compiler.html","COMTYPE":"classic/modules/comstack.html","COMXF":"classic/modules/comxf.html","CORTST":"classic/modules/cortst.html","CRC":"classic/modules/crc.html","CRYIF":"classic/modules/cryif.html","CRYPTO":"classic/modules/crypto.html","CSM":"classic/modules/csm.html","CV2X":"classic/modules/cv2x.html","DBG":"classic/modules/dbg.html","DCM":"classic/modules/dcm.html","DDS":"classic/modules/dds.html","DDSXF":"classic/modules/ddsxf.html","DEM":"classic/modules/dem.html","DET":"classic/modules/det.html","DIO":"classic/modules/dio.html","DLT":"classic/modules/dlt.html","DMA":"classic/modules/dma.html","DOIP":"classic/modules/doip.html","E2E":"classic/modules/e2e.html","E2EXF":"classic/modules/e2exf.html","EA":"classic/modules/ea.html","ECUM":"classic/modules/ecum.html","EEP":"classic/modules/eep.html","EFX":"classic/modules/efx.html","ETH":"classic/modules/eth.html","ETHIF":"classic/modules/ethif.html","ETHSM":"classic/modules/ethsm.html","ETHSWT":"classic/modules/ethswt.html","ETHTRCV":"classic/modules/ethtrcv.html","ETHTSYN":"classic/modules/ethtsyn.html","FEE":"classic/modules/fee.html","FIM":"classic/modules/fim.html","FLS":"classic/modules/fls.html","FLSTST":"classic/modules/flstst.html","FR":"classic/modules/fr.html","FRARTP":"classic/modules/frartp.html","FRIF":"classic/modules/frif.html","FRNM":"classic/modules/frnm.html","FRSM":"classic/modules/frsm.html","FRTP":"classic/modules/frtp.html","FRTRCV":"classic/modules/frtrcv.html","FRTSYN":"classic/modules/frtsyn.html","FW":"classic/modules/fw.html","GPT":"classic/modules/gpt.html","HTMSS":"classic/modules/htmss.html","I2C":"classic/modules/i2c.html","ICU":"classic/modules/icu.html","IDSM":"classic/modules/idsm.html","IEEE1722TP":"classic/modules/ieee1722tp.html","IFL":"classic/modules/ifl.html","IFX":"classic/modules/ifx.html","IOHWAB":"classic/modules/iohwab.html","IPDUM":"classic/modules/ipdum.html","ISO15118CHRG":"classic/modules/iso15118chrg.html","J1939DCM":"classic/modules/j1939dcm.html","J1939FSCP":"classic/modules/j1939fscp.html","J1939NM":"classic/modules/j1939nm.html","J1939RM":"classic/modules/j1939rm.html","J1939TP":"classic/modules/j1939tp.html","KEYM":"classic/modules/keym.html","LDCOM":"classic/modules/ldcom.html","LIN":"classic/modules/lin.html","LINIF":"classic/modules/linif.html","LINNM":"classic/modules/linnm.html","LINSM":"classic/modules/linsm.html","LINTRCV":"classic/modules/lintrcv.html","LSDUR":"classic/modules/lsdur.html","MCU":"classic/modules/mcu.html","MEM":"classic/modules/mem.html","MEMACC":"classic/modules/memacc.html","MEMIF":"classic/modules/memif.html","MEMMAP":"classic/modules/memmap.html","MFL":"classic/modules/mfl.html","MFX":"classic/modules/mfx.html","MIRROR":"classic/modules/mirror.html","MKA":"classic/modules/mka.html","MSF":"classic/modules/msf.html","NM":"classic/modules/nm.html","NVM":"classic/modules/nvm.html","OCU":"classic/modules/ocu.html","OS":"classic/modules/os.html","PDUR":"classic/modules/pdur.html","PLATFORM":"classic/modules/platform.html","PORT":"classic/modules/port.html","PWM":"classic/modules/pwm.html","RAMTST":"classic/modules/ramtst.html","RTE":"classic/modules/rte.html","SD":"classic/modules/sd.html","SECOC":"classic/modules/secoc.html","SOAD":"classic/modules/soad.html","SOMEIPTP":"classic/modules/someiptp.html","SOMEIPXF":"classic/modules/someipxf.html","SPI":"classic/modules/spi.html","STBM":"classic/modules/stbm.html","STD":"classic/modules/std.html","SWCLUC":"classic/modules/swcluc.html","TCPIP":"classic/modules/tcpip.html","TM":"classic/modules/tm.html","TTCAN":"classic/modules/ttcan.html","TTCANIF":"classic/modules/ttcanif.html","UDPNM":"classic/modules/udpnm.html","V2XBTP":"classic/modules/v2xbtp.html","V2XDM":"classic/modules/v2xdm.html","V2XFAC":"classic/modules/v2xfac.html","V2XGN":"classic/modules/v2xm.html","V2XM":"classic/modules/v2xm.html","VDPCMR":"classic/modules/vdpcmr.html","WDG":"classic/modules/wdg.html","WDGIF":"classic/modules/wdgif.html","WDGM":"classic/modules/wdgm.html","WETH":"classic/modules/weth.html","WETHTRCV":"classic/modules/wethtrcv.html","XCP":"classic/modules/xcp.html","XFRM":"classic/modules/xfrm.html","XYZ":"classic/modules/arti.html","COMSTACK":"classic/modules/comstack.html","ECUMF":"classic/modules/ecum.html","SCHM":"classic/modules/schm.html"}},"releases":{"adaptive":["R26-11","R25-11","R24-11","R23-11","R22-11","R21-11","R20-11","R19-11","R19-03","R18-10","R18-03","R17-10","R17-03"],"classic":["R26-11","R25-11","R24-11","R23-11","R22-11","R21-11","R20-11","R19-11","4.4","4.3","4.2","4.1","4.0","3.2","3.1","3.0","2.1"],"foundation":["R26-11","R25-11","R24-11","R23-11","R22-11","R21-11","R20-11","R19-11","R19-03","R18-10","R18-03","4.3","R17-10","R17-03","4.2","4.1","4.0","3.2","3.1","3.0","2.1"]}};
  function crumbsHtml(platformKey, mod, rel) {
    const uni = ['classic', 'foundation'].includes(platformKey) ? platformKey : 'adaptive';
    const rels = (MODULE_PAGES.releases || {})[uni] || [];
    const relHash = rel && rels.includes(rel) ? '#release=' + encodeURIComponent(rel) : '';
    const base = rootPrefix + currentLang + '/';
    const title = uni === 'foundation' ? 'AUTOSAR Foundation' : (uni === 'classic' ? 'AUTOSAR Classic' : 'AUTOSAR Adaptive');
    let html = '<a href="' + base + uni + '/index.html' + relHash + '">' + title + '</a> › ';
    if (mod) {
      const target = ((MODULE_PAGES.pages || {})[uni] || {})[String(mod).toUpperCase()];
      html += (target
        ? '<a href="' + base + target + relHash + '" data-module-page="' + target + '">' + escapeHtml(mod) + '</a>'
        : '<span class="crumb-text">' + escapeHtml(mod) + '</span>') + ' › ';
    }
    return html;
  }

  // Release-Auswahl in der Brotkrumenleiste (wie das Release-Menü der übrigen Seiten): zeigt das aktive
  // Release, wechselt ohne Neuladen (URL ?release=, pushState) und merkt die Wahl je Universum
  // (localStorage "autodocs-release", gleiche Quelle wie static/release-context.js).
  const RELEASE_LABEL = { de: 'Release wählen', en: 'Choose release', es: 'Elegir release', pt: 'Escolher release',
    fr: 'Choisir la release', ru: 'Выбрать релиз', ar: 'اختيار الإصدار', hi: 'रिलीज़ चुनें', ko: '릴리스 선택',
    zh: '选择发布版本', nl: 'Release kiezen' };
  function storedRelease(uni) {
    try { return (JSON.parse(localStorage.getItem('autodocs-release') || '{}') || {})[uni] || ''; } catch (e) { return ''; }
  }
  function storeRelease(uni, rel) {
    try {
      const all = JSON.parse(localStorage.getItem('autodocs-release') || '{}') || {};
      all[uni] = rel;
      localStorage.setItem('autodocs-release', JSON.stringify(all));
    } catch (e) { /* privater Modus: nur die URL */ }
  }
  function releaseUrl(rel) {
    const q = new URLSearchParams(window.location.search);
    q.set('release', rel);
    return window.location.pathname + '?' + q.toString().replace(/%2C/g, ',');
  }
  function renderReleaseNav(rels, cur, onPick) {
    const host = document.getElementById('nav-release');
    if (!host) return;
    if (!rels.length) { host.innerHTML = ''; return; }
    const label = RELEASE_LABEL[currentLang] || RELEASE_LABEL.en;
    const newestFirst = rels.slice().sort((a, b) => compareAutosarReleases(b, a));
    host.style.cssText = 'display:inline-flex;align-items:center;gap:.35rem;margin-inline-start:.35rem';
    host.innerHTML = '<span aria-hidden="true">›</span>' +
      '<nav class="shell-release rec-release-nav" aria-label="' + escapeHtml(label) + '"><details class="release-dropdown">' +
      '<summary class="rel" aria-haspopup="true" title="' + escapeHtml(label) + '">' + escapeHtml(cur || 'Release') +
      ' <span class="dropdown-caret" aria-hidden="true">▾</span></summary><div class="releases">' +
      newestFirst.map(r => '<a href="' + escapeHtml(releaseUrl(r)) + '" data-release="' + escapeHtml(r) + '" data-release-bound="1"' +
        (r === cur ? ' class="cur" aria-current="true"' : '') + '>' + escapeHtml(r) + '</a>').join('') +
      '</div></details></nav>';
    host.querySelectorAll('.releases a').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      const d = host.querySelector('details');
      if (d) d.open = false;
      onPick(a.getAttribute('data-release'));
    }));
  }

  function compareAutosarReleases(a, b) {
    if (!a || !b) return 0;
    var ka = ReleaseAxis.releaseKey(a);
    var kb = ReleaseAxis.releaseKey(b);
    if (ka !== kb) return ka - kb;
    a = String(a);
    b = String(b);
    return a < b ? -1 : (a > b ? 1 : 0);
  }

  let pdfCatalog = null;
  let pdfCatalogPromise = null;
  let activeRefreshPdf = null;
  function getPdfCatalog() {
    if (pdfCatalog) return Promise.resolve(pdfCatalog);
    if (!pdfCatalogPromise) {
      pdfCatalogPromise = fetch(rootPrefix + 'versions/snippets/pdf_catalog.json')
        .then(res => res.ok ? res.json() : null)
        .then(cat => {
          pdfCatalog = cat;
          if (activeRefreshPdf) activeRefreshPdf();
          return cat;
        })
        .catch(() => null);
    }
    return pdfCatalogPromise;
  }

  const AUTOSAR_STANDARDS_FOLDER = {
    "4.0": "R4.0.3",
    "4.1": "R4.1.3",
    "4.2": "R4.2.2",
    "4.3": "R4.3.1",
    "4.4": "R18-10_R4.4.0_R1.5.0",
    "R19-11": "R19-11",
    "R20-11": "R20-11",
    "R21-11": "R21-11",
    "R22-11": "R22-11",
    "R23-11": "R23-11",
    "R24-11": "R24-11",
    "R25-11": "R25-11"
  };

  const FOUNDATION_STANDARDS_FOLDER = {
      '4.3': 'R1.3.0',
      'R17-03': 'R17-03_R1.1.0',
      'R17-10': 'R17-10_R1.2.0',
      'R18-03': 'R18-03_R1.4.0',
      'R18-10': 'R18-10_R4.4.0_R1.5.0'
    };
    // Ordner auf autosar.org über alle Namen der Achsenzeile (4.4 und R18-10 → R18-10_R4.4.0_R1.5.0); Classic-Ära
    // ohne Eintrag: Cache-Ordner der Zeile (2.1 → R2.1.20). Ohne Release-Achse (Tests) nur der Wert selbst.
    function standardsFolder(release, isClassic, isFoundation) {
      const row = typeof ReleaseAxis !== 'undefined' ? ReleaseAxis.resolve(release) : null;
      const names = row ? [release, row.key].concat(row.aliases || []) : [release];
      const table = isFoundation ? FOUNDATION_STANDARDS_FOLDER : (isClassic ? AUTOSAR_STANDARDS_FOLDER : null);
      const hit = table ? names.find(name => table[name]) : null;
      if (hit) return table[hit];
      if (isClassic && row && row.fo_era === 'classic' && (row.cache_folders || []).length) return row.cache_folders[0];
      return release;
    }

    // Foundation-Dokumente der Classic-Ära (fo_era »classic« der Release-Achse: 2.1 bis 4.2) liegen auf autosar.org
    // im Classic-Ordner: R2.1.20/CP/AUTOSAR_MainRequirements.pdf, R4.1.3/CP/AUTOSAR_RS_Main.pdf (FO: HTTP 404).
    function foClassicEra(release) {
      return typeof ReleaseAxis !== 'undefined' && ReleaseAxis.foEra(release) === 'classic';
    }
    function pdfIsFoundation(info, release) { return !!info.isFoundation && !foClassicEra(release); }
    function pdfIsClassic(info, release) { return !!info.isClassic || (!!info.isFoundation && foClassicEra(release)); }

    function resolvePdfUrl(docName, release, isClassic, pageNum, reqId, isFoundation) {
    const rel = release || (isClassic ? 'R20-11' : 'R25-11');
    const folder = standardsFolder(rel, isClassic, isFoundation);
    const clean = (docName || '').replace(/\.pdf$/i, '');
    const norm = clean.replace(/^AUTOSAR_(?:AP|CP|FO)_/i, '').replace(/^AUTOSAR_/i, '');
    
    const AP_MODULE_MAP = {
      'CM': 'CommunicationManagement',
      'CORE': 'Core',
      'LOG': 'LogAndTrace',
      'EM': 'ExecutionManagement',
      'DM': 'Diagnostics',
      'PER': 'Persistency',
      'PHM': 'PlatformHealthManagement',
      'SM': 'StateManagement',
      'TS': 'TimeSynchronization',
      'CRYPT': 'Cryptography',
      'AIDSM': 'IntrusionDetectionSystemManager',
      'FW': 'Firewall'
    };

    if (pdfCatalog && pdfCatalog[rel]) {
      const relCat = pdfCatalog[rel];
      let match = relCat[clean] || relCat[norm] || relCat[clean.toLowerCase()] || relCat[norm.toLowerCase()];
      if (!match) {
        const m = (reqId || clean).match(/^(?:(?:AUTOSAR_)?(?:AP_|CP_)?SWS_)?([A-Za-z0-9]+)/i);
        const modPrefix = m ? m[1].toUpperCase() : '';
        const mappedName = AP_MODULE_MAP[modPrefix];
        if (mappedName) {
          match = relCat[mappedName] || relCat['AUTOSAR_SWS_' + mappedName] || relCat['AUTOSAR_AP_SWS_' + mappedName] || relCat['SWS_' + mappedName] || relCat[mappedName.toLowerCase()];
        }
      }
      if (match) {
        const exactPdf = match[0];
        const platFolder = match[1];
        const anchor = pageNum ? ('#page=' + encodeURIComponent(pageNum)) : (reqId ? ('#nameddest=' + encodeURIComponent(reqId)) : '');
        const url = 'https://www.autosar.org/fileadmin/standards/' + encodeURIComponent(folder) + '/' + platFolder + '/' + encodeURIComponent(exactPdf) + anchor;
        return { ok: true, pdf: exactPdf, plat: platFolder, url: url, rel: rel };
      } else {
        return { ok: false, rel: rel, reason: 'not_in_release' };
      }
    }

    const exactPdf = deriveDocPdfName(clean, rel, isClassic, isFoundation);
    const platFolder = isFoundation ? 'FO' : (isClassic ? 'CP' : 'AP');
    const anchor = pageNum ? ('#page=' + encodeURIComponent(pageNum)) : (reqId ? ('#nameddest=' + encodeURIComponent(reqId)) : '');
    const url = 'https://www.autosar.org/fileadmin/standards/' + encodeURIComponent(folder) + '/' + platFolder + '/' + encodeURIComponent(exactPdf) + anchor;
    if (!pdfCatalog) {
      getPdfCatalog();
    }
    return { ok: true, pdf: exactPdf, plat: platFolder, url: url, rel: rel, fallback: true };
  }

  function deriveDocPdfName(docName, release, isClassic, isFoundation) {
    let base = (docName || '').replace(/\.pdf$/i, '');
    if (isFoundation) base = base.replace(/^AUTOSAR_FO_/i, 'AUTOSAR_');
    const isPreR23 = release && (compareAutosarReleases(release, 'R23-11') < 0);
    
    if (isPreR23) {
      base = base.replace(/^AUTOSAR_(?:AP|CP|FO)_/i, 'AUTOSAR_');
      if (release === 'R19-11' && base === 'AUTOSAR_EXP_SWArchitecture') {
        base = 'AUTOSAR_EXP_PlatformDesign';
      }
    } else {
      if (!isClassic && !isFoundation && !base.startsWith('AUTOSAR_AP_') && base.startsWith('AUTOSAR_')) {
        base = base.replace(/^AUTOSAR_/, 'AUTOSAR_AP_');
      } else if (isClassic && !base.startsWith('AUTOSAR_CP_') && base.startsWith('AUTOSAR_')) {
        base = base.replace(/^AUTOSAR_/, 'AUTOSAR_CP_');
      }
    }
    return base + '.pdf';
  }

  function derivePdfInfo(id, meta, release, isClassic, isFoundation) {
    let pdf = (meta && meta.source_pdf) ? meta.source_pdf : '';
    const m = id.match(/^(?:AP_)?SWS_([A-Za-z0-9]+)/i);
    const modPrefix = m ? m[1].toUpperCase() : '';
    if (!pdf) {
      const apMap = {
        'CM': 'AUTOSAR_AP_SWS_CommunicationManagement.pdf',
        'CORE': 'AUTOSAR_AP_SWS_Core.pdf',
        'LOG': 'AUTOSAR_AP_SWS_LogAndTrace.pdf',
        'EM': 'AUTOSAR_AP_SWS_ExecutionManagement.pdf',
        'DM': 'AUTOSAR_AP_SWS_Diagnostics.pdf',
        'PER': 'AUTOSAR_AP_SWS_Persistency.pdf',
        'PHM': 'AUTOSAR_AP_SWS_PlatformHealthManagement.pdf',
        'SM': 'AUTOSAR_AP_SWS_StateManagement.pdf',
        'TS': 'AUTOSAR_AP_SWS_TimeSynchronization.pdf',
        'CRYPT': 'AUTOSAR_AP_SWS_Cryptography.pdf',
        'AIDSM': 'AUTOSAR_AP_SWS_IntrusionDetectionSystemManager.pdf',
        'FW': 'AUTOSAR_AP_SWS_Firewall.pdf'
      };
      pdf = (isClassic || isFoundation) ? ('AUTOSAR_SWS_' + modPrefix + '.pdf') : (apMap[modPrefix] || 'AUTOSAR_SWS_Core.pdf');
    }
    
    const rel = release || (isClassic ? 'R20-11' : 'R25-11');
    const folder = standardsFolder(rel, isClassic, isFoundation);
    let platFolder = isFoundation ? 'FO' : (isClassic ? 'CP' : 'AP');
    if (!isClassic && modPrefix === 'SM' && (rel === 'R19-11' || rel === 'R20-11' || rel === 'R21-11')) {
      platFolder = 'FO';
    }
    const exactPdf = deriveDocPdfName(pdf, rel, isClassic, isFoundation);
    const url = 'https://www.autosar.org/fileadmin/standards/' + encodeURIComponent(folder) + '/' + platFolder + '/' + exactPdf + '#nameddest=' + encodeURIComponent(id);
    return { pdf: exactPdf, url };
  }

  function updateFooter(rel) {
    const footerEl = document.querySelector('footer');
    if (!footerEl && document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => updateFooter(rel), { once: true });
      return;
    }
    if (footerEl && rel) {
      const tmpl = t.footer_tmpl;
      footerEl.innerHTML = tmpl.replace('{rel}', escapeHtml(rel));
    }
  }

  function renderSnippetPage(data, reqRel) {
    loadingEl.style.display = 'none';
    articleEl.style.display = 'block';

    const isPage = (data.kind === 'snippet_page');
    const isClassic = (data.platform === 'classic');
    const docName = data.doc || '-';
    const pageNum = data.page || 1;
    const targetRel = reqRel || selectedRelease || data.release;
    const mod = (data.module || (data.snippets && data.snippets[0] && data.snippets[0].module) || '').toUpperCase();

    // Multi-Release-Paginierung & Strikter Lokalisierungs-Nachweis
    const relPages = data.release_pages || (data.snippets && data.snippets[0] && data.snippets[0].release_pages) || null;
    const isTargetLocalized = relPages ? (targetRel in relPages) : (targetRel === data.release);
    const localizedReleases = relPages ? Object.keys(relPages) : (data.release ? [data.release] : []);

    const actualPageNum = isTargetLocalized ? ((relPages && relPages[targetRel]) || pageNum) : pageNum;
    const verified = isTargetLocalized ? resolvePdfUrl(docName, targetRel, isClassic, actualPageNum, null) : { ok: false };
    const actualDocName = (verified && verified.pdf) ? verified.pdf.replace(/\.pdf$/i, '') : docName;

    kindEl.textContent = isPage ? t.kind_snip_page : (data.is_figure ? t.kind_figure : t.kind_snip);
    kindEl.className = 'rec-kind-pill ' + (data.is_figure ? 'type' : 'requirement');

    const displayTitle = isPage ? tf('snip_page_title', { doc: actualDocName, page: actualPageNum }) : data.id;
    nameEl.textContent = displayTitle;
    idBadgeEl.textContent = isPage ? tf('badge_page', { page: actualPageNum }) : tf('badge_doc_page', { doc: actualDocName, page: actualPageNum });

    platformLabel.textContent = isClassic ? t.platforms.classic : t.platforms.adaptive;
    moduleLabel.textContent = mod || '-';

    if (!isTargetLocalized) {
      activeRelCode.innerHTML = '<code>' + escapeHtml(targetRel) + '</code> <small style="color:#b91c1c; font-size:0.78rem; font-weight:600;">' + escapeHtml(t.not_localized) + '</small>';
      statusPill.className = 'rec-status-pill dropped';
      statusPill.textContent = tf('status_not_proven', { rel: targetRel });
    } else {
      statusPill.className = 'rec-status-pill active';
      statusPill.textContent = t.status_crawled;
      if (targetRel && data.release && targetRel !== data.release) {
        if (actualPageNum !== pageNum) {
          activeRelCode.innerHTML = '<code>' + escapeHtml(targetRel) + '</code> <small style="color:var(--color-ink-muted); font-size:0.78rem;">' + escapeHtml(tf('rel_page_shift', { rel: targetRel, page: actualPageNum, base: data.release, basepage: pageNum })) + '</small>';
        } else {
          activeRelCode.innerHTML = '<code>' + escapeHtml(targetRel) + '</code> <small style="color:var(--color-ink-muted); font-size:0.78rem;">' + escapeHtml(tf('rel_snip_based', { base: data.release })) + '</small>';
        }
      } else {
        activeRelCode.textContent = targetRel;
      }
    }
    versionCount.textContent = isPage ? (data.snippets ? data.snippets.length : 1) : 1;

    // Dynamischer Lokalisierungs- und Paginierungs-Hinweis
    let noticeEl = document.getElementById('rec-page-shift-notice');
    if (!noticeEl) {
      noticeEl = document.createElement('div');
      noticeEl.id = 'rec-page-shift-notice';
      noticeEl.style.cssText = 'padding:12px 16px; border-radius:8px; margin-bottom:14px; font-size:0.88rem; line-height:1.5;';
      const headerWrap = document.querySelector('.rec-header');
      if (headerWrap && headerWrap.parentNode) {
        headerWrap.parentNode.insertBefore(noticeEl, headerWrap.nextSibling);
      }
    }
    if (!isTargetLocalized) {
      noticeEl.style.display = 'block';
      noticeEl.style.background = '#fff1f2';
      noticeEl.style.border = '1px solid #fecdd3';
      noticeEl.style.color = '#9f1239';
      noticeEl.innerHTML = tf('notice_locked', { rel: escapeHtml(targetRel), list: localizedReleases.map(r => '<code>' + escapeHtml(r) + '</code>').join(', ') });
    } else if (targetRel && (actualPageNum !== pageNum || actualDocName !== docName)) {
      noticeEl.style.display = 'block';
      noticeEl.style.background = '#eff6ff';
      noticeEl.style.border = '1px solid #bfdbfe';
      noticeEl.style.color = '#1e40af';
      noticeEl.innerHTML = tf('notice_paging', { rel: escapeHtml(targetRel), page: escapeHtml(actualPageNum), doc: escapeHtml(verified.pdf || actualDocName), base: escapeHtml(data.release), basepage: escapeHtml(pageNum) });
    } else if (noticeEl) {
      noticeEl.style.display = 'none';
    }

    // Wenn via ?doc=X&page=Y aufgerufen wurde, aber in targetRel die Seitennummer oder das Dokument abweicht: URL konsistent synchronisieren (nur wenn lokalisiert)
    if (isTargetLocalized && reqDoc && reqPage && (parseInt(reqPage, 10) !== actualPageNum || reqDoc !== actualDocName)) {
      const correctedUrl = window.location.pathname + '?doc=' + encodeURIComponent(actualDocName) + '&page=' + encodeURIComponent(actualPageNum) + '&release=' + encodeURIComponent(targetRel);
      window.history.replaceState({}, '', correctedUrl);
    }

    if (navSubpath) navSubpath.innerHTML = crumbsHtml(isClassic ? 'classic' : 'adaptive', mod, targetRel);

    updateFooter(targetRel);

    // Upstream-Link: Verlinkung zum Original-PDF auf autosar.org strictly version-faithful & verified
    function applySnippetPdf() {
      if (!isTargetLocalized) {
        pdfLink.removeAttribute('href');
        pdfLink.style.pointerEvents = 'none';
        pdfLink.style.opacity = '0.4';
        pdfDoc.textContent = tf('pdf_doc_not_localized', { doc: verified.pdf || docName, rel: targetRel });
        pdfAnchor.textContent = tf('pdf_locked', { rel: targetRel });
      } else if (verified.ok) {
        pdfLink.style.display = 'inline-flex';
        pdfLink.style.pointerEvents = 'auto';
        pdfLink.style.opacity = '1';
        pdfLink.href = verified.url;
        pdfDoc.textContent = tf('pdf_doc_page', { doc: verified.pdf, rel: targetRel, page: actualPageNum });
        pdfAnchor.textContent = tf('pdf_open_rel', { rel: targetRel });
      } else {
        pdfLink.removeAttribute('href');
        pdfLink.style.pointerEvents = 'none';
        pdfLink.style.opacity = '0.4';
        pdfDoc.textContent = tf('pdf_doc_absent', { doc: docName, rel: targetRel });
        pdfAnchor.textContent = tf('pdf_absent', { rel: targetRel });
      }
    }
    activeRefreshPdf = applySnippetPdf;
    applySnippetPdf();

    // SWS-Referenzen sammeln und verlinken mit aktiver Release-Bindung
    const relParam = targetRel ? ('&release=' + encodeURIComponent(targetRel)) : '';
    const swsSet = new Set();
    if (data.sws_references) {
      data.sws_references.forEach(r => swsSet.add(r));
    }
    if (data.snippets) {
      data.snippets.forEach(s => {
        if (s.sws_references) s.sws_references.forEach(r => swsSet.add(r));
      });
    }
    const swsList = Array.from(swsSet).sort();
    resetUpstreamExtras();
    if (swsList.length > 0) {
      upstreamWrap.style.display = 'block';
      const headingEl = upstreamWrap.querySelector('strong');
      if (headingEl) {
        headingEl.textContent = t.snip_sws_heading;
      }
      upstreamList.innerHTML = swsList.map(r => '<li style="display:inline-block; margin: 3px 6px 3px 0;"><a class="rec-quick-chip internal-spec-ref" href="record.html?id=' + encodeURIComponent(r) + relParam + '">' + escapeHtml(r) + '</a></li>').join('');
    } else {
      upstreamWrap.style.display = 'none';
    }
    applySatisfiedView(data, targetRel);

    syntaxWrap.style.display = 'none';
    propsWrap.style.display = 'none';

    // Auszugstext darstellen
    const snippetsToRender = isPage ? (data.snippets || []) : [data];
    descBody.innerHTML = snippetsToRender.map(s => {
      const sRefLinks = (s.sws_references && s.sws_references.length > 0)
        ? ('<div style="margin-top:0.8rem; padding-top:0.6rem; border-top:1px dashed var(--border-default, #cbd5e1); font-size:0.85rem; display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;"><strong style="color:var(--color-ink-muted, #64748b);">' + escapeHtml(t.snip_reqs) + '</strong>' + s.sws_references.map(r => '<a class="rec-quick-chip internal-spec-ref" href="record.html?id=' + encodeURIComponent(r) + relParam + '">' + escapeHtml(r) + '</a>').join('') + '</div>')
        : '';
      const figBadge = s.is_figure ? '<span class="rec-kind-pill type" style="font-size:0.7rem;">' + escapeHtml(t.kind_figure) + '</span>' : '';
      return '<div class="snippet-card" style="border: 1px solid var(--border-default, #e2e8f0); border-radius: 8px; padding: 1.1rem 1.3rem; margin-bottom: 1.2rem; background: var(--bg-subtle, #f8fafc);">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 0.6rem; flex-wrap:wrap; gap:0.4rem;">' +
          '<span style="font-family:var(--font-mono, monospace); font-size:0.84rem; font-weight:600; color:var(--primary, #01696f);">' + escapeHtml(s.id) + '</span>' +
          figBadge +
        '</div>' +
        '<div class="rec-snip-text" style="font-size:0.95rem; line-height:1.65; white-space:pre-wrap; color:var(--color-ink, #0f172a);">' + escapeHtml(decodeFully(s.verbatim_text)) + '</div>' +
        sRefLinks +
      '</div>';
    }).join('');
    descBody.querySelectorAll('.rec-snip-text').forEach((el, i) => specCodeFill(el, decodeFully(snippetsToRender[i].verbatim_text)));

    // Release-Auswahl für Snippet-Ansicht (Point-in-Time Umschaltung ohne Future-Leakage)
    const knownReleases = (function () {
      var plat = isClassic ? 'CP' : 'AP';
      var start = ReleaseAxis.ordinal('R19-11');
      return ReleaseAxis.chain(plat).filter(function (k) {
        return ReleaseAxis.ordinal(k) >= start;
      }).map(function (k) {
        return ReleaseAxis.canonicalStoreTag(k, plat) || k;
      });
    })();
    const versionsCard = document.getElementById('rec-versions-card');
    if (versionsCard) {
      versionsCard.style.display = 'block';
      const vHead = versionsCard.querySelector('h2');
      if (vHead) vHead.textContent = t.snip_rel_heading;
      const vDesc = versionsCard.querySelector('p');
      if (vDesc) vDesc.textContent = t.snip_rel_hint;

      releasesBar.innerHTML = knownReleases.map(relName => {
        const isSel = (relName === targetRel);
        const hasRel = relPages ? (relName in relPages) : (relName === data.release);
        if (!hasRel) {
          return '<button type="button" class="rec-rel-chip is-disabled" disabled style="opacity:0.35; cursor:not-allowed; text-decoration:line-through;" title="' + escapeHtml(tf('snip_rel_not_proven', { rel: relName })) + '" data-rel="' + relName + '">' + relName + ' ✕</button>';
        }
        return '<button type="button" class="rec-rel-chip ' + (isSel ? 'is-active' : '') + '" data-rel="' + relName + '">' + relName + '</button>';
      }).join('');

      releasesBar.querySelectorAll('.rec-rel-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.classList.contains('is-disabled') || btn.disabled) return;
          const nextRel = btn.dataset.rel;
          selectedRelease = nextRel;
          const nextActualPage = (relPages && relPages[nextRel]) || pageNum;
          const nextPdfInfo = resolvePdfUrl(docName, nextRel, isClassic, nextActualPage, null);
          const nextDoc = (nextPdfInfo && nextPdfInfo.pdf) ? nextPdfInfo.pdf.replace(/\.pdf$/i, '') : docName;
          renderSnippetPage(data, nextRel);

          let newUrl;
          if (reqSnippet || (!reqDoc && rawId && rawId.startsWith('SNIP_'))) {
            newUrl = window.location.pathname + '?snippet=' + encodeURIComponent(reqSnippet || rawId) + '&release=' + encodeURIComponent(nextRel);
          } else {
            newUrl = window.location.pathname + '?doc=' + encodeURIComponent(nextDoc) + '&page=' + encodeURIComponent(nextActualPage) + '&release=' + encodeURIComponent(nextRel);
          }
          window.history.replaceState({}, '', newUrl);
        });
      });

      const vTable = versionsCard.querySelector('table');
      if (vTable) vTable.style.display = 'none';
      if (openDiffBtn) {
        openDiffBtn.style.display = 'inline-flex';
        const primarySws = (swsList && swsList.length > 0) ? swsList[0] : null;
        let diffHref = '../versions.html';
        if (primarySws) {
          diffHref += '?id=' + encodeURIComponent(primarySws);
          if (localizedReleases && localizedReleases.length >= 2) {
            diffHref += '&from=' + encodeURIComponent(localizedReleases[0]) + '&to=' + encodeURIComponent(localizedReleases[localizedReleases.length - 1]);
          }
          openDiffBtn.textContent = tf('compare_versions', { id: primarySws });
        } else if (docName && docName !== '-') {
          diffHref += '?q=' + encodeURIComponent(docName);
          openDiffBtn.textContent = t.open_explorer;
        } else {
          openDiffBtn.textContent = t.open_diff || t.open_explorer;
        }
        openDiffBtn.href = diffHref;
      }
    }

    copyLinkBtn.onclick = function() {
      navigator.clipboard.writeText(window.location.href).then(() => {
        copyLinkBtn.textContent = t.copied;
        setTimeout(() => { copyLinkBtn.textContent = t.copy_link; }, 2000);
      });
    };
  }

    function renderRecord(data, targetRel) {
    targetRel = recordReleaseTag(targetRel, data);
    loadingEl.style.display = 'none';
    articleEl.style.display = 'block';
    const versionsCard = document.getElementById('rec-versions-card');
    if (versionsCard) {
      versionsCard.style.display = 'block';
      const vHead = versionsCard.querySelector('h2');
      if (vHead) vHead.textContent = t.versions_heading;
      const vDesc = versionsCard.querySelector('p');
      if (vDesc) vDesc.textContent = t.versions_hint;
      const vTable = versionsCard.querySelector('table');
      if (vTable) vTable.style.display = 'table';
      if (openDiffBtn) openDiffBtn.style.display = 'inline-flex';
    }
    const upstreamStrong = upstreamWrap.querySelector('strong');
    if (upstreamStrong) upstreamStrong.textContent = t.upstream_reqs;

    // Präsenz-Einträge (im PDF vorhanden, Wortlaut noch nicht übernommen) zählen als Auftreten,
    // liefern aber keinen Text: Wortlaut, Hash und Vergleich nur aus erfassten Versionen.
    const allVersions = data.versions || [];
    const versions = allVersions.filter(v => v.text_captured !== false);
    const presenceRels = allVersions.filter(v => v.text_captured === false).map(v => v.release)
      .sort((a, b) => compareAutosarReleases(a, b));
    const lifecycle = data.lifecycle || {};
    const uncheckedRels = lifecycle.unchecked || [];
    const presenceSelected = !!targetRel && presenceRels.includes(targetRel);
    const uncheckedSelected = !!targetRel && uncheckedRels.includes(targetRel);
    const metaInfo = deriveModuleAndPlatform(reqId, data.canonical_id);

    const sortedVersions = versions.slice().sort((a, b) => compareAutosarReleases(a.release, b.release));

    let activeVer = sortedVersions[sortedVersions.length - 1] || {};
    let notYetIntroduced = false;
    let storeOnlyFromR19 = false;

    if (targetRel) {
      const exact = sortedVersions.find(v => v.release === targetRel);
      if (exact) {
        activeVer = exact;
      } else {
        const eligible = sortedVersions.filter(v => compareAutosarReleases(v.release, targetRel) <= 0);
        if (eligible.length > 0) {
          activeVer = eligible[eligible.length - 1];
        } else if (presenceSelected) {
          activeVer = {};  // im PDF vorhanden, aber vorher kein Wortlaut erfasst
        } else {
          if (metaInfo.isClassic && sortedVersions.length > 0 && sortedVersions[0].release === 'R19-11' && ReleaseAxis.eraInfo(targetRel)) {
            storeOnlyFromR19 = true;
            activeVer = sortedVersions[0] || {};
          } else {
            notYetIntroduced = true;
            activeVer = sortedVersions[0] || {};
          }
        }
      }
    }

    const curRel = targetRel || activeVer.release;
    const fields = extractFields(activeVer);

    let name = recordName(fields, activeVer);
    if (!name) {
      const lines = decodeFully(versionBody(activeVer)).split('\n');
      if (lines.length > 0 && lines[0].length < 80) {
        name = lines[0].replace(/\[.*?\]/, '').trim();
      }
    }
    // Eigene Kennung (Alt-ID): Name der Kopfzeile ist immer die Alt-Kennung (Main110, BSW04062, ATI0020), nicht der
    // erste Satz des Wortlauts einer Fassung; der Wortlaut steht darunter.
    if (data.legacy_own_id && data.legacy_own_id.legacy_id) name = String(data.legacy_own_id.legacy_id);
    if (!name) name = reqId;

    let kind = 'Requirement';
    if (fields['Kind']) kind = fields['Kind'].split('\n')[0].trim();
    else if (fields['Syntax'] || (activeVer.content && activeVer.content.includes('Syntax'))) kind = 'function';
    else if (activeVer.content && (activeVer.content.includes('enum class') || activeVer.content.includes('enumeration'))) kind = 'enumeration';
    else if (activeVer.content && (activeVer.content.includes('typedef') || activeVer.content.includes('using '))) kind = 'type alias';
    else if (activeVer.content && activeVer.content.includes('struct ')) kind = 'struct';

    const kindKey = kind.toLowerCase();
    const kindDisplay = (t.kinds && t.kinds[kindKey]) || kind;
    kindEl.textContent = kindDisplay;
    kindEl.className = 'rec-kind-pill ' + (kindKey.replace(/\s+/g, '-'));
    nameEl.textContent = name;
    idBadgeEl.textContent = '[' + reqId + ']';
    showOwnIdNote(data.legacy_own_id, sortedVersions);

    platformLabel.textContent = metaInfo.platform;
    moduleLabel.textContent = metaInfo.module || '-';
    if (storeOnlyFromR19) {
      activeRelCode.innerHTML = '<code>' + escapeHtml(targetRel) + '</code> <small style="color:var(--color-ink-muted); font-size:0.78rem;">' + escapeHtml(tf('text_based_on', { base: activeVer.release, rel: targetRel })) + '</small>';
    } else if (presenceSelected || uncheckedSelected) {
      const relNote = presenceSelected
        ? (activeVer.release ? t.presence_text_from.replace('{rel}', activeVer.release) : t.presence_no_text)
        : t.unchecked_short;
      activeRelCode.innerHTML = '<code>' + escapeHtml(targetRel) + '</code> <small style="color:var(--color-ink-muted); font-size:0.78rem;">(' + escapeHtml(relNote) + ')</small>';
    } else if (targetRel && activeVer.release && targetRel !== activeVer.release && !notYetIntroduced) {
      const unchTxt = (t.unchanged_since || '(unverändert seit {rel})').replace('{rel}', escapeHtml(activeVer.release));
      activeRelCode.innerHTML = '<code>' + escapeHtml(targetRel) + '</code> <small style="color:var(--color-ink-muted); font-size:0.78rem;">' + unchTxt + '</small>';
    } else {
      activeRelCode.textContent = curRel;
      const lastSeen = lifecycle.last_active_release;
      if (!targetRel && lastSeen && presenceRels.includes(lastSeen) && compareAutosarReleases(lastSeen, curRel) > 0) {
        activeRelCode.innerHTML = '<code>' + escapeHtml(curRel) + '</code> <small style="color:var(--color-ink-muted); font-size:0.78rem;">' + escapeHtml(t.presence_until.replace('{rel}', lastSeen)) + '</small>';
      }
    }
    versionCount.textContent = versions.length;

    if (navSubpath) navSubpath.innerHTML = crumbsHtml(metaInfo.platform_key, metaInfo.module, curRel);

    updateFooter(curRel);

    let noticeEl = document.getElementById('rec-page-shift-notice');
    if (!noticeEl) {
      noticeEl = document.createElement('div');
      noticeEl.id = 'rec-page-shift-notice';
      noticeEl.style.cssText = 'padding:12px 16px; border-radius:8px; margin-bottom:14px; font-size:0.88rem; line-height:1.5;';
      const headerWrap = document.querySelector('.rec-header');
      if (headerWrap && headerWrap.parentNode) {
        headerWrap.parentNode.insertBefore(noticeEl, headerWrap.nextSibling);
      }
    }

    if (storeOnlyFromR19) {
      statusPill.className = 'rec-status-pill active';
      statusPill.textContent = tf('baseline_badge', { rel: targetRel });
      noticeEl.style.display = 'block';
      noticeEl.style.background = '#eff6ff';
      noticeEl.style.border = '1px solid #bfdbfe';
      noticeEl.style.color = '#1e40af';
      noticeEl.innerHTML = tf('notice_classic_baseline', { rel: escapeHtml(targetRel) });
    } else if (notYetIntroduced) {
      statusPill.className = 'rec-status-pill dropped';
      statusPill.textContent = tf('status_not_yet', { first: lifecycle.first_active_release || (sortedVersions[0] ? sortedVersions[0].release : ''), rel: targetRel });
      noticeEl.style.display = 'block';
      noticeEl.style.background = '#fff1f2';
      noticeEl.style.border = '1px solid #fecdd3';
      noticeEl.style.color = '#9f1239';
      noticeEl.innerHTML = tf('notice_future', { first: escapeHtml(lifecycle.first_active_release || (sortedVersions[0] ? sortedVersions[0].release : '')), rel: escapeHtml(targetRel) });
    } else if (uncheckedSelected) {
      statusPill.className = 'rec-status-pill unchecked';
      statusPill.textContent = t.unchecked_pill.replace('{rel}', targetRel);
      noticeEl.style.display = 'block';
      noticeEl.style.background = '#fefce8';
      noticeEl.style.border = '1px solid #fde68a';
      noticeEl.style.color = '#854d0e';
      noticeEl.textContent = t.unchecked_notice.replace('{rel}', targetRel);
    } else if (presenceSelected) {
      statusPill.className = 'rec-status-pill active';
      statusPill.textContent = t.active + ' (' + targetRel + ')';
      if (lifecycle.is_dropped && lifecycle.first_dropped_release) {
        statusPill.className = 'rec-status-pill active-dropped';
        statusPill.textContent += ' · ' + t.dropped.replace('{rel}', lifecycle.first_dropped_release);
      }
      noticeEl.style.display = 'block';
      noticeEl.style.background = '#ecfeff';
      noticeEl.style.border = '1px solid #a5f3fc';
      noticeEl.style.color = '#155e75';
      noticeEl.textContent = t.presence_notice.replace('{rel}', targetRel) +
        (activeVer.release ? ' ' + t.presence_shown.replace('{rel}', activeVer.release) : '');
    } else if (lifecycle.is_dropped && lifecycle.first_dropped_release && compareAutosarReleases(curRel, lifecycle.first_dropped_release) >= 0) {
      statusPill.className = 'rec-status-pill dropped';
      statusPill.textContent = t.dropped.replace('{rel}', lifecycle.first_dropped_release || '');
      noticeEl.style.display = 'none';
    } else {
      statusPill.className = 'rec-status-pill active';
      statusPill.textContent = t.active;
      // Im gewählten Release aktiv, später entfallen: beides nennen, sonst wirkt es dauerhaft aktiv.
      if (lifecycle.is_dropped && lifecycle.first_dropped_release) {
        statusPill.className = 'rec-status-pill active-dropped';
        statusPill.textContent = t.active + ' (' + curRel + ') · ' + t.dropped.replace('{rel}', lifecycle.first_dropped_release);
      }
      noticeEl.style.display = 'none';
    }

    // Upstream PDF strictly version-faithful & verified
    function applyRecordPdf() {
      let modDoc = (activeVer.meta && activeVer.meta.source_pdf) ? activeVer.meta.source_pdf : (metaInfo.module ? ('AUTOSAR_SWS_' + metaInfo.module) : '');
      // Release der gezeigten Fassung, wenn sie zum gewählten gehört (2.1 → R2.1.20: Ordner R2.1.20 auf autosar.org);
      // eigene Kennung: immer das PDF der gezeigten Fassung (recordPdfTarget).
      const target = recordPdfTarget(activeVer, curRel, !!data.legacy_own_id, reqId);
      const pdfRel = target.rel, pdfPage = target.page, named = target.named;
      const pdfRow = pdfLink.closest('p') || pdfLink;
      pdfRow.style.display = '';
      if (target.own && !pdfRel) {
        pdfRow.style.display = 'none';
        return;
      }
      const anchorText = pdfPage ? '(#page=' + pdfPage + ')' : (named ? '(#nameddest=' + named + ')' : '');
      const verified = resolvePdfUrl(modDoc, pdfRel, pdfIsClassic(metaInfo, pdfRel), pdfPage, named, pdfIsFoundation(metaInfo, pdfRel));
      if (verified.ok) {
        pdfLink.style.display = 'inline-flex';
        pdfLink.style.pointerEvents = 'auto';
        pdfLink.href = verified.url;
        pdfDoc.textContent = verified.pdf + ' (' + pdfRel + ')';
        pdfAnchor.textContent = (anchorText ? anchorText + ' ' : '') + '→ ' + (t.open_upstream_pdf || 'Original-PDF auf autosar.org öffnen');
      } else if (target.own) {
        // Kein Katalogtreffer im Release der Fassung: kein abgeleiteter Pfad und nie #nameddest für die eigene Kennung.
        pdfRow.style.display = 'none';
      } else {
        const pdfInfo = derivePdfInfo(reqId, activeVer.meta, pdfRel, pdfIsClassic(metaInfo, pdfRel), pdfIsFoundation(metaInfo, pdfRel));
        pdfLink.href = pdfInfo.url;
        pdfDoc.textContent = pdfInfo.pdf + ' (' + pdfRel + ')';
        pdfAnchor.textContent = '(#nameddest=' + reqId + ')';
      }
    }
    activeRefreshPdf = applyRecordPdf;
    applyRecordPdf();
    applyDocPlace(data, curRel, reqId);

    resetUpstreamExtras();
    const classicView = data.upstream_trace ? classicUpstreamView(data.upstream_trace, curRel, upstreamLabels()) : null;
    const upstreamReqStr = recordUpstream(fields, activeVer);
    if (classicView) {
      upstreamWrap.style.display = 'block';
      if (upstreamStrong) upstreamStrong.textContent = classicView.heading;
      if (upstreamRel) upstreamRel.textContent = classicView.releaseLabel;
      upstreamList.innerHTML = classicView.listHtml;
      if (upstreamNote && classicView.noteHtml) {
        upstreamNote.innerHTML = classicView.noteHtml;
        upstreamNote.style.display = 'block';
      }
    } else if (upstreamReqStr) {
      upstreamWrap.style.display = 'block';
      const relParam = curRel ? ('&release=' + encodeURIComponent(curRel)) : '';
      const reqs = upstreamReqStr.split(/[\s,]+/).filter(r => r.startsWith('RS_') || r.startsWith('SRS_'));
      if (reqs.length > 0) {
        upstreamList.innerHTML = reqs.map(r => '<li><a class="rec-quick-chip internal-spec-ref" href="record.html?id=' + encodeURIComponent(r) + relParam + '"><code>' + escapeHtml(r) + '</code></a></li>').join('');
      } else {
        upstreamList.innerHTML = '<li>' + escapeHtml(upstreamReqStr.slice(0, 140)) + '</li>';
      }
    } else {
      upstreamWrap.style.display = 'none';
    }
    applySatisfiedView(data, curRel);

    const syntaxStr = fields['Syntax'] || '';
    if (syntaxStr) {
      syntaxWrap.style.display = 'block';
      syntaxCode.textContent = syntaxStr;
    } else {
      syntaxWrap.style.display = 'none';
    }

    const tpsNote = tpsNoteOf(activeVer);
    const tpsOn = !!tpsNote;
    let recDescField = 'description';
    let descStr = [fields['Description'], fields['Text']].filter(Boolean).join('\n\n') || fields['raw'] || fields['preamble'] || decodeFully(versionText(activeVer));
    let reqF = null, noteF = null, capF = null;
    const TPS_AS_CHROME = { Status: 1, Tags: 1, Class: 1 };
    if (tpsOn) {
      reqF = fields.list.find(f => f.k === 'Requirement text' && f.value);
      noteF = fields.list.find(f => f.k === 'Note' && f.value);
      if (reqF) { descStr = reqF.value; recDescField = 'requirement_text'; }
      else if (noteF) { descStr = noteF.value; recDescField = 'note'; }
      else descStr = fields['preamble'] || '';
      capF = fields.list.find(f => f.k === 'Caption' && f.value);
      const capEl = document.getElementById('rec-tps-caption');
      if (capEl) {
        if (capF) {
          capEl.hidden = false;
          capEl.innerHTML = '<strong style="display:block; margin-bottom:4px; font-size:0.85rem;">' + escapeHtml(tpsLabel('Caption')) + '</strong>' +
            '<div data-field="caption" data-src="' + escapeHtml(capF.value) + '">' + escapeHtml(capF.value) + '</div>';
        } else { capEl.hidden = true; capEl.innerHTML = ''; }
      }
      const chipEl = document.getElementById('rec-tps-chips');
      if (chipEl) {
        const chipStyle = 'background:var(--bg-subtle); color:var(--color-ink); border:1px solid var(--border-default); padding:4px 10px; border-radius:4px; font-size:13px;';
        let chips = '';
        if (tpsNote.truncated) {
          chips += '<span class="badge-tps-truncated" style="' + chipStyle + '">⚠️ ' + escapeHtml(tpsLabel('truncated')) + '</span>';
        }
        fields.list.forEach(f => {
          if (f.k === 'Class' && f.value) chips += '<span class="badge-tps-class" style="' + chipStyle + '">' + escapeHtml(tpsLabel('Class')) + ': <strong>' + escapeHtml(f.value) + '</strong></span>';
          if (f.k === 'Status' && f.value) chips += '<span class="badge-tps-status" style="' + chipStyle + '">' + escapeHtml(tpsLabel('Status')) + ': <strong>' + escapeHtml(f.value) + '</strong></span>';
          if (f.k === 'Tags' && f.value) {
            const tags = (f.tags && f.tags.length) ? f.tags : [{ k: f.value, v: '' }];
            tags.forEach(tg => {
              const body = tg.v ? (tg.k + '=' + tg.v) : tg.k;
              chips += '<span class="badge-tps-tag" style="' + chipStyle + '">' + escapeHtml(tpsLabel('Tags')) + ': <code>' + escapeHtml(body) + '</code></span>';
            });
          }
        });
        chipEl.innerHTML = chips;
        chipEl.hidden = !chips;
      }
      const flatEl = document.getElementById('rec-tps-flat');
      if (flatEl) {
        const flatText = decodeFully(shownContent(activeVer));
        if (!specCodeFill(flatEl, flatText)) flatEl.textContent = flatText;
      }
      bindTpsChrome(true);
    } else {
      bindTpsChrome(false);
    }
    if (!specCodeFill(descBody, descStr, { paragraphs: true })) {
      descBody.innerHTML = '<p>' + escapeHtml(descStr).replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br>') + '</p>';
    }
    if (!activeVer.content && activeVer.wortlautGap) {
      descBody.innerHTML = '<p style="color:var(--color-ink-muted);"><em>' + escapeHtml(activeVer.wortlautGap) + '</em></p>';
    } else if (!activeVer.content && presenceSelected) {
      descBody.innerHTML = '<p style="color:var(--color-ink-muted);"><em>' + escapeHtml(t.presence_no_text) + '</em></p>';
    }

    // Übrige Angaben der Tabelle in ihrer Reihenfolge; unbekannte Beschriftungen bleiben eigene Zeilen.
    // Attributtabellen haben head/rows und oft ein leeres value; die Record-Seite behält sie.
    const foundProps = fields.list.filter(f => {
      if (tpsOn && TPS_AS_CHROME[f.k]) return false;
      if (tpsOn && f.k === 'Caption' && f === capF) return false;
      if (tpsOn && f.k === 'Requirement text' && f === reqF) return false;
      if (tpsOn && recDescField === 'note' && f.k === 'Note' && f === noteF) return false;
      const hasTable = (f.rows && f.rows.length) || (f.head && f.head.length);
      if (hasTable) return true;
      return f.value && FIELD_ELSEWHERE.indexOf(f.k) < 0;
    });

    if (foundProps.length > 0) {
      propsWrap.style.display = 'block';
      const seenK = {};
      foundProps.forEach(p => {
        seenK[p.k] = (seenK[p.k] || 0) + 1;
        p.fid = (!p.unknown && !(p.rows && p.rows.length) && !(p.head && p.head.length)) ? specFieldId(p.k, seenK[p.k]) : '';
      });
      propsTable.innerHTML = foundProps.map(p => {
        const label = tpsOn ? tpsLabel(p.k) : p.k;
        return '<tr' + (p.unknown ? ' data-unknown-label="1"' : '') + '><th scope="row" style="width:220px; text-align:start; padding:6px 0; vertical-align:top; color:var(--color-ink-muted);"' + (p.label && p.label !== p.k ? ' title="' + escapeHtml(p.label) + '"' : '') + '>' + escapeHtml(label) + '</th><td style="padding:6px 0; text-align:start;"' + (p.fid ? ' data-field="' + p.fid + '"' : '') + '>' + fieldValueHtml(p) + '</td></tr>';
      }).join('');
    } else {
      propsWrap.style.display = 'none';
    }

    // Übersetzung der Textfelder in der Seitensprache (Original im Tooltip, Schalter zurück zum Original);
    // ohne Übersetzung bleibt alles wie oben gezeichnet.
    {
      const targets = [];
      if (activeVer.content) {
        targets.push({ field: recDescField, el: descBody, text: descStr });
        const capNode = document.querySelector('#rec-tps-caption [data-field="caption"]');
        if (capNode) targets.push({ field: 'caption', el: capNode, text: capNode.getAttribute('data-src') || '' });
        const vals = {};
        foundProps.forEach(p => { if (p.fid) vals[p.fid] = p.value; });
        propsTable.querySelectorAll('td[data-field]').forEach(td => {
          const f = td.getAttribute('data-field');
          if (f && vals[f]) targets.push({ field: f, el: td, text: vals[f] });
        });
      }
      // static/spec-text-i18n.js ist ein Kopf-Skript (defer, lib_page_scripts): beim ersten Zeichnen ggf. noch
      // nicht geladen; dann nach DOMContentLoaded. Ohne Modul bleibt das Original.
      whenSpecText(() => SpecTextI18n.apply({ root: rootPrefix, lang: currentLang, id: reqId,
        textKey: activeVer.text_key, bar: descBody, targets: targets }));
    }

    // Releases stets chronologisch (die Aufzeichnungsreihenfolge im Versions-Store ist zufällig)
    let chipReleases = sortedVersions.map(v => v.release);
    presenceRels.forEach(r => { if (!chipReleases.includes(r)) chipReleases.push(r); });
    if (targetRel && !chipReleases.includes(targetRel)) {
      chipReleases.push(targetRel);
    }
    chipReleases.sort((a, b) => compareAutosarReleases(a, b));
    chipReleases = chipReleases.filter((r, i) => chipReleases.indexOf(r) === i);

    releasesBar.innerHTML = chipReleases.map(relName => {
      const isSel = (relName === curRel);
      const inStore = versions.some(v => v.release === relName);
      const label = inStore ? relName
        : (presenceRels.includes(relName) ? t.presence_chip.replace('{rel}', relName)
        : ((t.upstream_pdf_chip || '{rel} (Upstream-PDF)').replace('{rel}', relName)));
      return '<button type="button" class="rec-rel-chip ' + (isSel ? 'is-active' : '') + '" data-rel="' + relName + '">' + label + '</button>';
    }).join('');

    const pick = rel => {
      selectedRelease = rel;
      storeRelease(metaInfo.platform_key, rel);
      window.history.pushState({ rec: reqId, release: rel }, '', releaseUrl(rel));
      renderRecord(data, rel);
      window.dispatchEvent(new CustomEvent('autodocs:release', { detail: { release: rel } }));
    };
    releasesBar.querySelectorAll('.rec-rel-chip').forEach(btn => {
      btn.addEventListener('click', () => pick(btn.dataset.rel));
    });
    renderReleaseNav(chipReleases, curRel, pick);
    shownRecord = data;

    let tbodyRows = '';
    if (storeOnlyFromR19) {
      tbodyRows += '<tr style="background:rgba(1,105,111,0.06); font-weight:600;">' +
        '<td><code>' + escapeHtml(targetRel) + '</code> <span style="font-size:11px; color:var(--primary);">' + escapeHtml(t.th_active) + '</span></td>' +
        '<td colspan="4" style="color:var(--color-ink-muted); font-size:12px;">' +
          escapeHtml(t.row_classic_baseline) +
        '</td>' +
      '</tr>';
    }
    // Chronologische Zeilen: erfasste Versionen einzeln, aufeinanderfolgende Releases
    // „im PDF vorhanden, Wortlaut noch nicht übernommen“ bzw. „nicht geprüft“ zusammengefasst.
    const activeBadge = t.th_active || '[aktiv]';
    const firstSeen = lifecycle.first_active_release;
    const extraRels = presenceRels.concat(uncheckedRels.filter(r => firstSeen && compareAutosarReleases(r, firstSeen) > 0));
    const rowOrder = sortedVersions.map(v => ({ rel: v.release, v: v }))
      .concat(extraRels.map(r => ({ rel: r, kind: presenceRels.includes(r) ? 'presence' : 'unchecked' })))
      .sort((a, b) => compareAutosarReleases(a.rel, b.rel));
    const rowGroups = [];
    rowOrder.forEach(x => {
      const last = rowGroups[rowGroups.length - 1];
      if (x.kind && last && last.kind === x.kind) last.rels.push(x.rel);
      else rowGroups.push(x.kind ? { kind: x.kind, rels: [x.rel] } : x);
    });
    const textRow = v => {
      const isCur = (v.release === curRel);
      const vid = v.version_id || '';
      const hash8 = (vid.split('#')[1] || '').substring(0, 8) || '-';
      const date = (v.recorded_at || '').substring(0, 10) || '-';
      const trigger = (v.meta && v.meta.trigger_kind) ? v.meta.trigger_kind : 'baseline_sync';
      return '<tr style="' + (isCur ? 'background:rgba(1,105,111,0.06); font-weight:600;' : '') + '">' +
        '<td><code>' + v.release + '</code> ' + (isCur ? '<span style="font-size:11px; color:var(--primary);">' + activeBadge + '</span>' : '') + '</td>' +
        '<td><code>' + vid + '</code></td>' +
        '<td><code>' + hash8 + '</code></td>' +
        '<td>' + date + '</td>' +
        '<td><small>' + trigger + '</small></td>' +
      '</tr>';
    };
    tbodyRows += rowGroups.map(g => {
      if (!g.kind) return textRow(g.v);
      const span = g.rels.length === 1 ? g.rels[0] : g.rels[0] + ' – ' + g.rels[g.rels.length - 1];
      const isCur = g.rels.includes(curRel);
      return '<tr class="rec-row-' + g.kind + '" style="' + (isCur ? 'background:rgba(1,105,111,0.06); font-weight:600;' : '') + '">' +
        '<td><code>' + escapeHtml(span) + '</code> ' + (isCur ? '<span style="font-size:11px; color:var(--primary);">' + activeBadge + '</span>' : '') + '</td>' +
        '<td colspan="4" style="color:var(--color-ink-muted); font-size:12px; font-style:italic;">' +
        escapeHtml(g.kind === 'presence' ? t.presence_row : t.unchecked_row) + '</td>' +
      '</tr>';
    }).join('');
    versionsTbody.innerHTML = tbodyRows;
    mountRevisionTimeline(data);

    openDiffBtn.href = '../versions.html?id=' + encodeURIComponent(reqId);
    copyLinkBtn.onclick = function() {
      navigator.clipboard.writeText(window.location.href).then(() => {
        copyLinkBtn.textContent = t.copied;
        setTimeout(() => { copyLinkBtn.textContent = t.copy_link; }, 2000);
      });
    };
  }

  // Revisions-Zeitachse mit Links/Rechts-Auswahl und Vergleich (Nebeneinander, Unified, Volltext) wie im
  // Versions-Explorer: derselbe Code (VersionsExplorerCore.revisionKit, static/text-diff.js), Texte aus
  // versions-explorer-i18n.js in der Seitensprache. Einmal je Kennung; Release-Chips oben ändern sie nicht.
  // Zeitachse und Vergleich brauchen static/text-diff.js, versions-explorer-i18n.js, release-axis.js und versions-explorer.js
  // (~110 KB gzip). Sie laden erst, wenn der Record gezeichnet ist, und in fester Reihenfolge; der Record
  // selbst wartet nicht darauf (docs/design/page-scripts.md).
  let timelineScripts = null;
  function loadTimelineScripts() {
    if (window.VersionsExplorerCore && window.TextDiff && window.VE_I18N) return Promise.resolve();
    if (timelineScripts) return timelineScripts;
    const one = name => new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = rootPrefix + 'static/' + name;
      s.async = false;
      s.onload = resolve;
      s.onerror = () => reject(new Error(name));
      document.head.appendChild(s);
    });
    timelineScripts = Promise.all(['text-diff.js', 'versions-explorer-i18n.js', 'release-axis.js', 'versions-explorer.js'].map(one))
      .catch(err => { timelineScripts = null; throw err; });
    return timelineScripts;
  }
  function mountRevisionTimeline(data) {
    const box = document.getElementById('rec-timeline');
    if (!box || !data || !Array.isArray(data.versions)) return;
    if (!window.VersionsExplorerCore || !window.TextDiff || !window.VE_I18N) {
      loadTimelineScripts().then(() => mountRevisionTimeline(data)).catch(() => { /* ohne Zeitachse: Tabelle bleibt */ });
      return;
    }
    const C = window.VersionsExplorerCore, TD = window.TextDiff;
    if (!C.revisionKit) return;
    if (box.dataset.rid === reqId) return;
    box.dataset.rid = reqId;
    const I = window.VE_I18N || {}, T = I[currentLang] || I.en || {}, DE = I.de || {};
    const tr = (key, vars) => {
      let s = T[key] != null ? T[key] : (DE[key] != null ? DE[key] : key);
      if (vars) Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(vars[k]); });
      return s;
    };
    const K = C.revisionKit({ t: tr, TD: TD, root: rootPrefix });
    const rec = K.prepareRecord(Object.assign({}, data, { allVersions: null }));
    const pair = K.initialPair(rec);
    box.hidden = false;
    K.mountElement(box, rec, { from: pair[0], to: pair[1], mode: 'side' });
  }

  } // end initRecordPage

  window.initRecordPage = initRecordPage;
  window.addEventListener('popstate', function () {
    if (window.__recordPopstate) window.__recordPopstate();
  });
  // Aus dem Back-Forward-Cache zurück, aber unfertig (Abruf beim Verlassen abgebrochen) oder mit Fehler: neu laden.
  var recPageHidden = false;
  window.addEventListener('pagehide', function () { recPageHidden = true; });
  window.addEventListener('pageshow', function (e) {
    recPageHidden = false;
    if (!e.persisted) return;
    const shown = id => { const el = document.getElementById(id); return !!el && getComputedStyle(el).display !== 'none'; };
    if (shown('rec-error') || shown('rec-loading')) window.location.reload();
  });
  // Sofort starten: Das Skript steht hinter dem Record-Gerüst in <main>, alles Nötige ist geparst. Auf
  // DOMContentLoaded zu warten hieße, auf alle Kopf-Skripte (defer) zu warten (live bis 6,5 s).
  initRecordPage();
})();
