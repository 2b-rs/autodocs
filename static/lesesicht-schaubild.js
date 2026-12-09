/*
 * lesesicht-schaubild.js — Tooltip ausgeblendeter Schaubilder der Dokument-Lesesicht (static/lesesicht.js figureNode).
 *
 * Reiner Teil ohne DOM, unter Node als module.exports geprüft (_src/tests/test_dokumente_ohne_anforderungen.py):
 * Klartext der KI-Beschreibung (figureTip), Kopf und Zustand des Tooltips (figureTitle), Schlüssel des
 * Katalogschaubilds einer Schaubild-Einheit (figureRefKey) und das einmalige Nachladen (figureTipFor). Im Browser
 * setzt dieselbe Datei nach static/lesesicht.js den Baustein LsView.prototype.figureTip (Fokus, Touch,
 * static/tip-box.js); der Explorer lädt sie nach static/lesesicht-fokus.js (versions-explorer.js ensureReader). Ein
 * Block statt einer Fabrikfunktion; nichts landet außer window.LesesichtSchaubild im globalen Raum.
 *
 * Herausgelöst aus static/lesesicht-kern.js (reiner Teil) und static/lesesicht-fokus.js (DOM-Teil), integration-1210
 * (Code Health: Funktionszahl bzw. Zeilenzahl je Datei); Verhalten und Texte unverändert.
 */
{
  const sbStr = function (value) {
    return typeof value === "string" ? value : "";
  };

  // ------------------------------------------------------------------ Tooltip ausgeblendeter Schaubilder (07.12.)
  // KI-Beschreibung (Markdown aus figure_texts, ai.description_en der Einheit) als Klartext für ein title-Attribut:
  // Überschriftenzeichen, Hervorhebungen und Codezeichen fallen weg, Listenpunkte werden »• «, höchstens drei
  // Leerzeilen in Folge bleiben eine; länger als max Zeichen → an einer Wortgrenze gekürzt mit »…«.
  const sbFigureTipMax = 1200;
  const sbFigureTip = function (markdown, max) {
    const limit = typeof max === "number" && max > 0 ? max : sbFigureTipMax;
    let text = sbStr(markdown).replace(/\r\n?/g, "\n");
    text = text.replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "").replace(/^[ \t]*[-*+][ \t]+/gm, "• ")
      .replace(/(\*\*|__)(.+?)\1/g, "$2").replace(/`+/g, "").replace(/\n{3,}/g, "\n\n").trim();
    if (text.length <= limit) return text;
    const cut = text.slice(0, limit);
    const space = cut.search(/\s\S*$/);
    return (space > limit / 2 ? cut.slice(0, space) : cut).replace(/\s+$/, "") + " …";
  };

  // Tooltip des Platzhalters: {title, state, head, text}. Die KI-Beschreibung (ai.description_en des Eintrags, für
  // SU-Einheiten der Eintrag ihres Katalogschaubilds, figureRefKey) gibt es öffentlich nur auf Englisch: außer auf en
  // nennt der Kopf das (rd_figure_desc_en). Ohne Beschreibung »KI-Beschreibung fehlt« (state missing, text leer).
  // title ist Kopf und Text in einem (title-Attribut), head in der Seitensprache und text (Englisch) getrennt für das
  // Schwebefeld (lesesicht.js figureTip). t(key) liefert die Texte der Seitensprache.
  const sbFigureTitle = function (entry, lang, t) {
    const ai = entry && entry.ai && typeof entry.ai === "object" ? entry.ai : {};
    const text = sbFigureTip(ai.description_en);
    if (!text) {
      const missing = t("rd_figure_desc_missing");
      return { title: missing, state: "missing", head: missing, text: "" };
    }
    const english = !lang || lang === "en";
    const head = t("rd_figure_desc_head") + (english ? "" : " (" + t("rd_figure_desc_en") + ")");
    return { title: head + ":\n\n" + text, state: english ? "en" : "en-fallback", head: head, text: text };
  };

  // Schlüssel des Katalogschaubilds einer Schaubild-Einheit ohne eigene Beschreibung: fig = [Stamm, Seite, FIG-…]
  // (s7.frozen_packs, dokumente-1207); sonst null. einheitenKey prüft Stamm, Seite und Kennung.
  const sbFigureRef = function (entry) {
    const ref = entry && Array.isArray(entry.fig) ? entry.fig : [];
    return ref.length === 3 && !sbOwnDescription(entry) ? ref : null;
  };

  const sbOwnDescription = function (entry) {
    const ai = entry.ai || {};
    return Boolean(ai.description_en);
  };

  const sbFigureRefKey = function (keys, entry) {
    const ref = sbFigureRef(entry);
    if (!ref || !keys) return null;
    try { return keys.einheitenKey(ref[0], ref[1], ref[2]); } catch (e) { return null; }
  };

  // Tooltip {title, state} (figureTitle) aus dem eigenen Eintrag oder über fig aus dem des Katalogschaubilds
  // (load(key, id) → {entry}, einmal nachgeladen); ohne Treffer »KI-Beschreibung fehlt« (state missing).
  const sbFigureTipFor = function (keys, entry, load, lang, t) {
    const key = sbFigureRefKey(keys, entry);
    const source = key ? Promise.resolve().then(function () { return load(key, entry.fig[2]); })
      .then(function (hit) { return hit ? hit.entry : null; }, function () { return null; }) : Promise.resolve(entry);
    return source.then(function (src) { return sbFigureTitle(src, lang, t); });
  };

  const sbApi = {
    figureTip: sbFigureTip,
    figureTitle: sbFigureTitle,
    figureRefKey: sbFigureRefKey,
    figureTipFor: sbFigureTipFor
  };

  if (typeof window !== "undefined" && window.Lesesicht) {
    const LsView = window.Lesesicht.View;

    // ------------------------------------------------------------------ Schaubild-Tooltip per Tastatur und Touch
    // Prüfung 07.12.: Der Tooltip ausgeblendeter Schaubilder hing nur am title-Attribut. figureNode (lesesicht.js)
    // ruft figureTip: Der Platzhalter ph ist fokussierbar (tabindex 0) und über aria-describedby mit desc verbunden
    // (role tooltip, verborgen; Kopf in der Seitensprache, KI-Beschreibung englisch, figureTipFor oben). Mit
    // static/tip-box.js (vom Explorer vor der Lesesicht geladen) wird desc deren Feld: Zeigen, Fokus, Enter und
    // Antippen öffnen es, Esc und ein Tipp daneben schließen. Ohne tip-box.js bleibt ph.title, und der Fokus zeigt desc
    // unter dem Platzhalter (versions-explorer.css). missing(): benannte Lücke, wenn die Beschreibung fehlt.
    let sbTipSeq = 0;

    const sbTipBox = function (ph) {
      return document.getElementById(ph.getAttribute("data-rd-figtip"));
    };

    const sbTipPart = function (desc, tag, cls, text, english) {
      const el = desc.appendChild(document.createElement(tag));
      el.className = cls;
      el.textContent = text;
      if (english) Object.assign(el, { lang: "en", dir: "ltr" });
    };

    LsView.prototype.figureTip = function (ph, desc, entry, missing) {
      const tipBox = window.TipBox;
      desc.id = "ve-rd-figdesc-" + (++sbTipSeq);
      desc.hidden = true;
      desc.setAttribute("role", "tooltip");
      ph.setAttribute("tabindex", "0");
      ph.setAttribute("aria-describedby", desc.id);
      if (tipBox && !this.tipDelegate) {
        this.tipDelegate = tipBox.delegate(this.box, ".ve-rd-figph[data-rd-figtip]", { box: sbTipBox });
      }
      const load = (key, id) => window.Wortlaut.unitDetail({ key: key, id: id, root: this.ctx.root }, this.data.page);
      sbFigureTipFor(window.BundleKeys, entry, load, ph.getAttribute("lang"), (k) => this.t(k)).then((tip) => {
        sbTipPart(desc, "strong", "ve-rd-figdesc-head", tip.head, false);
        if (tip.text) sbTipPart(desc, "p", "ve-rd-figdesc-text", tip.text, true);
        ph.setAttribute("data-rd-figtip", desc.id);
        if (tipBox) desc.classList.add("tip-box");
        else ph.title = tip.title;
        if (tip.state === "missing" && missing) missing();
      });
    };
  }
  if (typeof module === "object" && module && module.exports) module.exports = sbApi;
  if (typeof globalThis !== "undefined") globalThis.LesesichtSchaubild = sbApi;
}
