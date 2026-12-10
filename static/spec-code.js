/*
 * spec-code.js — Code in Spezifikationstexten erkennen, in Monospace setzen und darstellungsseitig einrücken
 * (Eigentümerfeedback 04.12., Punkt 5). Ein Baustein für alle Ansichten mit Spezifikationstext: Datensatzseite
 * (spec/record.html), Lesesicht und Snippet-/Elementdetail des Versions-Explorers, Kompaktansicht und Inspektor
 * der Dokument-/Namespaceseiten (ns-doc.js), Wortlaut-Vorschau (req-preview.js), übersetzte Fassung der
 * Datensatzseite (decorate, sobald spec-text-i18n.js sie einsetzt).
 *
 * Die Daten tragen den Code mit den Zeilenwechseln des PDF, aber ohne Einrückung und ohne Codemarke. Erkannt wird
 * zeilenweise (Zeilenklassen S stark, W schwach, C Kommentar, X ARXML, N Bezeichner, L Beschriftung, P Prosa/Marke,
 * G Zeilennummer, B leer) mit Klammer-, Paren- und XML-Bilanz; ein Block gilt ab 3 starken Zeilen oder 2 starken
 * mit einem weiteren Codezeichen. Auch einzelne Deklarationen und ARXML ab 2 Tags werden erkannt. XML/XSD-Ausschnitte im
 * fließenden Text (Tabellen als eine Zeile) erkennt Inline-XML als Läufe von Marken mit Elementtext nur vor dem
 * passenden Endtag; ihre Zeilen gibt es nur in der Darstellung (span.sc-br, Inhalt aus style.css), der Text bleibt eine
 * Zeile. Die Regeln der Inline-XML laufen mit dem Schalter u (Wiederholungen zählen Codepunkte wie Python). Eingerückt wird nach gängigen Regeln
 * (clang-format LLVM/Google): 4 je {-Ebene, public:/case eine Ebene ausgerückt, Namespace-Inhalt nicht eingerückt,
 * Fortsetzungen an der offenen ( ausgerichtet (sonst +8), #-Zeilen in Spalte 0, ARXML 2 je Element.
 *
 * Invarianten: Der Wortlaut bleibt unverändert. Einrückung sind leere Abstandselemente (span.sc-ind, Breite über
 * die CSS-Variable --sc-ind in ch), Zeilennummern bleiben Text (span.sc-gut). textContent bleibt der Originaltext
 * (fill ohne Absätze, decorate); Kopieren liefert das Original. Datentext nur über createTextNode/textContent, nie
 * als HTML-Zeichenkette.
 *
 * Zwilling: _src/tools/spec_code_anzeige.py (Erkennung der Anzeige; die Maskierung vor der Übersetzung bleibt bei
 * spec_code.py). Die Regeltabelle SC_RULES ist dieselbe wie spec_code_anzeige.RULES (test_spec_code.py vergleicht beide,
 * die Blöcke und die Inline-Läufe).
 * \s in der Tabelle ist der Python-Leerraum (str.isspace, wie wortlaut.js); \w kommt nicht vor.
 */
{
  const scWs = "[\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
  const scWsRun = new RegExp(scWs + "+");
  const scTrimRe = new RegExp("^" + scWs + "+|" + scWs + "+$", "g");
  const scLeadRe = new RegExp("^" + scWs + "*");

  // rules:begin (JSON; dieselben Einträge wie spec_code.RULES)
  const SC_RULES = {
    "marker": "^(\\[[A-Za-z][A-Za-z0-9_.\\-]*\\]|[⌈⌋•●▪◦–]|[-+]\\s)",
    "block_marker": "^(\\[[A-Za-z][A-Za-z0-9_.\\-]*\\]|[⌈⌋•●▪◦])",
    "pipe": "(^|\\s)\\|(\\s|$)",
    "caption": "^[A-Z][A-Za-z ()/\\-]{0,40}:$",
    "name": "^[A-Za-z_][A-Za-z0-9_]*(::[A-Za-z0-9_]+)*(\\s*=\\s*(?:(?!\\s)[^,;:])+)?\\s*,?$",
    "xml": "^(<\\?xml(?![A-Za-z0-9_])|<!--|-->|</?([A-Z][A-Z0-9\\-]*|[a-z][A-Za-z0-9_.\\-]*:[A-Za-z0-9_.\\-]+)(\\s+[A-Za-z0-9_.:\\-]+\\s*=\\s*(\"[^\"]*\"|'[^']*'))*\\s*/?>)",
    "xml_end": ">\\s*$|</",
    "comment": "^(//|/\\*|\\*/|\\*(\\s|$))",
    "pre": "^#\\s*(include|define|undef|if|ifdef|ifndef|else|elif|endif|pragma|error)(?![A-Za-z0-9_])",
    "braces": "^[{}()\\[\\]]+\\s*[;,]?$",
    "access": "^(public|private|protected|default|case\\s+[^:]+)\\s*:$",
    "template": "^template\\s*<",
    "head": "^(typedef\\s+)?(class|struct|union|enum(\\s+(class|struct))?|namespace)(\\s+[A-Za-z_](?:[A-Za-z0-9_]|::)*)?(\\s+final)?(\\s+:$|\\s*:\\s*(?![.{;]|\\s)[^.]+)?\\s*\\{?\\s*;?$",
    "fnhead": "^(?:[A-Za-z0-9_:<>,*&~\\[\\]]|\\s)*[A-Za-z0-9_~>\\]]\\s*\\([^\\n]*\\)\\s*(const)?\\s*(noexcept(\\([^)]*\\))?)?\\s*(override|final)?\\s*(=\\s*(0|default|delete))?\\s*\\{?$",
    "call": "[A-Za-z0-9_]\\s*\\(",
    "code_chars": "::|->|==|!=|&&|\\|\\||<<|>>|\\+\\+|--|[A-Za-z0-9_]\\(|\\)\\s*;|=\\s*[A-Za-z0-9_\"'{(\\-]|\\[[0-9]*\\]|[{};]$",
    "brace_after_punct": "[.!?:]\\s*\\{$",
    "sentence_end": "[.!?]$",
    "close_tail": "[;(=]",
    "statement_sign": "^(?:(?:const|override|final|noexcept(?:\\([^)]*\\))?)|=\\s*0)$|\\)\\s*$|=|^(using|typedef|return|friend|static|virtual|const)(?![A-Za-z0-9_])|_|[a-z][A-Z]|::|@",
    "args_end": "\\)[^;]*;$",
    "decl_end": "\\)\\s*(const\\s*)?(noexcept(\\([^)]*\\))?\\s*)?(override\\s*|final\\s*)*(=\\s*(0|default|delete)\\s*)?;$",
    "single_decl": "^(template\\s*<[^\\n]*>|(typedef\\s+)?(class|struct|union|enum)\\s+[^\\n]+;$|using\\s+[A-Za-z_][A-Za-z0-9_]*\\s*=.+;$)",
    "sentence_break": "[a-z]\\. [A-Z]",
    "bare_gutter": "^([0-9]{1,3})$",
    "lower_word": "^[a-z]+[,.:]?$",
    "gutter": "^([0-9]{1,3})(\\s+|$)",
    "xml_token": "(<%(?:(?!%>)[^\\n]){0,300}%>)|(<!(?:--|—)(?:(?!-->|—>)[^\\n]){0,300}(?:--|—)>)|(<\\?xml(?![A-Za-z0-9_])(?:(?!\\?>)[^\\n]){0,300}\\?>)|< ?/\\s*((?:[A-Z][A-Z0-9]*(?:(?:- ?| -)[A-Z0-9]+)*|[A-Za-z_][A-Za-z0-9_.\\-]*:[A-Za-z_][A-Za-z0-9_.\\-]*|(?:\\.\\.\\.|…\\.?))|[a-z][A-Za-z0-9_.\\-]*)\\s*>|<((?:[A-Z][A-Z0-9]*(?:(?:- ?| -)[A-Z0-9]+)*|[A-Za-z_][A-Za-z0-9_.\\-]*:[A-Za-z_][A-Za-z0-9_.\\-]*|(?:\\.\\.\\.|…\\.?))|[a-z][A-Za-z0-9_.\\-]*(?=(?:\\s|[▽△])+(?:[A-Za-z_][A-Za-z0-9_.:\\-]*(?:<%(?:(?!%>)[^\\n]){0,300}%>[A-Za-z0-9_.:\\-]*)*\\s*=\\s*(?:[\"“”](?:<%(?:(?!%>)[^\\n]){0,300}%>|[^\"“”<>]){0,300}(?:[\"“”]|(?=\\s*/?>))|'(?:<%(?:(?!%>)[^\\n]){0,300}%>|[^'<>]){0,300}'|<%(?:(?!%>)[^\\n]){0,300}%>)|<%(?:(?!%>)[^\\n]){0,300}%>)))((?:(?:\\s|[▽△])+(?:(?:[A-Za-z_][A-Za-z0-9_.:\\-]*(?:<%(?:(?!%>)[^\\n]){0,300}%>[A-Za-z0-9_.:\\-]*)*\\s*=\\s*(?:[\"“”](?:<%(?:(?!%>)[^\\n]){0,300}%>|[^\"“”<>]){0,300}(?:[\"“”]|(?=\\s*/?>))|'(?:<%(?:(?!%>)[^\\n]){0,300}%>|[^'<>]){0,300}'|<%(?:(?!%>)[^\\n]){0,300}%>)|<%(?:(?!%>)[^\\n]){0,300}%>)|(?:\\.\\.\\.|…\\.?)))*)\\s*(/?)>",
    "xml_attr": "(?:[A-Za-z_][A-Za-z0-9_.:\\-]*(?:<%(?:(?!%>)[^\\n]){0,300}%>[A-Za-z0-9_.:\\-]*)*\\s*=\\s*(?:[\"“”](?:<%(?:(?!%>)[^\\n]){0,300}%>|[^\"“”<>]){0,300}(?:[\"“”]|(?=\\s*/?>))|'(?:<%(?:(?!%>)[^\\n]){0,300}%>|[^'<>]){0,300}'|<%(?:(?!%>)[^\\n]){0,300}%>)|<%(?:(?!%>)[^\\n]){0,300}%>)",
    "xml_directive": "<%(?:(?!%>)[^\\n]){0,300}%>",
    "xml_filler": "^(?:\\s|[▽△.…\uf0b7])*$",
    "xml_reversed_tag": "^\\s*>\\s+<xsd:[A-Za-z_][A-Za-z0-9_.\\-]*\\s+$",
    "xml_template_gap": "^\\s*(?:<%[^<>]{0,80}|[^<>]{0,80}%>)\\s*$",
    "xml_text": "^[^<>]{1,1200}$",
    "xml_mixed": "^[^<>]{1,60}$",
    "xml_example_label": "(?:(?:AR)?XML|XSD|[Ii]nstance|[Ss]chema)\\s{1,5}example\\s{0,3}:?(?:\\s|[▽△]){0,20}$",
    "xml_target_fragment": "(?<![A-Za-z0-9_])[Tt]arget pattern:?\\s+((?:\\.\\.\\.|…\\.?)\\s+(?:[A-Za-z_][A-Za-z0-9_.:\\-]*(?:<%(?:(?!%>)[^\\n]){0,300}%>[A-Za-z0-9_.:\\-]*)*\\s*=\\s*(?:[\"“”](?:<%(?:(?!%>)[^\\n]){0,300}%>|[^\"“”<>]){0,300}(?:[\"“”]|(?=\\s*/?>))|'(?:<%(?:(?!%>)[^\\n]){0,300}%>|[^'<>]){0,300}'|<%(?:(?!%>)[^\\n]){0,300}%>)|<%(?:(?!%>)[^\\n]){0,300}%>)\\s+(?:\\.\\.\\.|…\\.?))(?!\\.)",
    "flat_pseudocode": "(?<![A-Za-z0-9_])[Pp]seudo[ -]?code(?: below)?:[ \\t]+(//(?=[^\\n;]+;)[^\\n]*)",
    "pseudocode_token": "\"(?:\\\\[^\\n]|[^\"\\\\])*\"|'(?:\\\\[^\\n]|[^'\\\\])*'|“[^”]*”|\\)\\s*\\{|[{};\"'“]",
    "pseudocode_footnote": "(?<=[;{}])[ \\t]+[1-9][0-9]?[ \\t]*[A-Z][a-z]+(?:[ \\t]+[A-Za-z][A-Za-z-]*){3,30}[.!?][ \\t]+",
    "ident_char": "[A-Za-z0-9_]"
  };
  // rules:end

  // Regeln der Inline-XML (V8) mit u: Wiederholungen zählen Codepunkte wie Python (Zeichen außerhalb der BMP)
  const SC_UNICODE = { xml_token: 1, xml_attr: 1, xml_directive: 1, xml_filler: 1, xml_template_gap: 1, xml_text: 1,
                       xml_mixed: 1, xml_example_label: 1, xml_target_fragment: 1 };
  const scFlags = function (key) {
    return SC_UNICODE[key] ? "u" : "";
  };
  const scRe = {};
  Object.keys(SC_RULES).forEach(function (key) {
    scRe[key] = new RegExp(SC_RULES[key].split("\\s").join(scWs), scFlags(key));
  });
  // Zeichenketten und Kommentare (Zwilling spec_code._STRIP; [^\n] statt ».«: gleiche Zeichen wie Python)
  const scStripRe = /"(\\[^\n]|[^"\\])*"|'(\\[^\n]|[^'\\])*'|“[^”]*”|\/\/[^\n]*$|\/\*[^\n]*?\*\//g;
  const scTagRe = /<(\/?)([A-Za-z][\w.:\-]*)([^>]*?)(\/?)>/g;
  const scExprStart = /^(=|::|\.|->|\?|&&|\|\||<<|>>|\+|-(?!-))/;
  const scOpenEnd = /(=|&&|\|\||\+|<<|\?)$/;
  const scCtl = /^(if|for|while|else|else\s+if)\b/;
  const SC_IND_C = 4;
  const SC_IND_XML = 2;
  const SC_ALIGN_MAX = 40;
  const SC_STARTS = { S: 1, X: 1, C: 1, W: 1 };
  const SC_CODEISH = { S: 1, X: 1, C: 1, W: 1, G: 1, N: 1 };
  const SC_TRAILING = { B: 1, P: 1, G: 1, N: 1 };

  const scTrim = function (s) {
    return String(s).replace(scTrimRe, "");
  };

  const scWords = function (s) {
    return scTrim(s).split(scWsRun).filter(Boolean);
  };

  // Prosamaß: ab 4 Wörtern mit mindestens 55 % kleingeschriebenen Wörtern
  const scIsProse = function (s) {
    const toks = scWords(s);
    if (toks.length < 4) return false;
    const low = toks.filter(function (t) { return scRe.lower_word.test(t); }).length;
    return low / toks.length >= 0.55;
  };

  // Klammerbilanz ohne Zeichenketten und Kommentare
  const scStrip = function (s) {
    return s.replace(scStripRe, "");
  };

  const scOpens = function (s, open, close) {
    const t = scStrip(s);
    let n = 0;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === open) n++;
      else if (t[i] === close) n--;
    }
    return n;
  };

  const scXmlDelta = function (s) {
    const seen = [];
    let d = 0;
    let m;
    scTagRe.lastIndex = 0;
    while ((m = scTagRe.exec(s))) {
      if (!m[1]) {
        if (!m[4]) seen.push(m[2]);
      } else if (seen.length && seen[seen.length - 1] === m[2]) seen.pop();
      else d--;
    }
    return d + seen.length;
  };

  // ---------------------------------------------------------------- Zeilenklassen

  const scKindMarker = function (s) {
    return scRe.marker.test(s) || scRe.pipe.test(s) ? "P" : "";
  };

  const scKindCaption = function (s) {
    return scRe.caption.test(s) && !scRe.access.test(s) ? "L" : "";
  };

  const scKindName = function (s) {
    return scRe.name.test(s) ? "N" : "";
  };

  const scKindXml = function (s) {
    return scRe.xml.test(s) && scRe.xml_end.test(s) ? "X" : "";
  };

  const scKindComment = function (s) {
    return scRe.comment.test(s) ? "C" : "";
  };

  const scPlainStrong = function (s) {
    return ["pre", "braces", "access", "template"].some(function (k) { return scRe[k].test(s); });
  };

  const scOpenBrace = function (s, last) {
    return last === "{" && s.length > 1 && !scRe.brace_after_punct.test(s);
  };

  const scStatementEnd = function (s, last) {
    if (last === "{") return scRe.code_chars.test(s);
    if (last !== ";") return false;
    const body = scTrim(s.slice(0, -1));
    return scRe.code_chars.test(body) || scRe.statement_sign.test(body) || scRe.decl_end.test(s);
  };

  const scCloseBrace = function (s, last) {
    return last === "}" && (s.charAt(0) === "}" || scRe.close_tail.test(s));
  };

  const scOpenArgs = function (s, last) {
    return (last === "," || last === "(") && scOpens(s, "(", ")") > 0;
  };

  const SC_STRONG_TAIL = [scStatementEnd, scCloseBrace, scOpenArgs];

  const scKindStrong = function (s) {
    if (scPlainStrong(s)) return "S";
    const last = s.charAt(s.length - 1);
    if (last === "{" && scOpenBrace(s, last)) return "S";
    if (scIsProse(s)) return "";
    if (scRe.head.test(s)) return "S";
    return SC_STRONG_TAIL.some(function (f) { return f(s, last); }) ? "S" : "";
  };

  const scKindWeak = function (s) {
    if (s.endsWith(";") || scIsProse(s)) return "";
    if (scRe.fnhead.test(s) && scRe.call.test(s)) return "W";
    return scRe.code_chars.test(s) && !scRe.sentence_end.test(s) ? "W" : "";
  };

  const SC_KINDS = [scKindMarker, scKindCaption, scKindName, scKindXml, scKindComment, scKindStrong, scKindWeak];

  const scClassify = function (line) {
    const s = scTrim(line);
    if (!s) return "B";
    for (let i = 0; i < SC_KINDS.length; i++) {
      const kind = SC_KINDS[i](s);
      if (kind) return kind;
    }
    return "P";
  };

  // ---------------------------------------------------------------- Zeilen und Rinne

  const scLines = function (text) {
    const out = [];
    let at = 0;
    for (;;) {
      const nl = text.indexOf("\n", at);
      const end = nl < 0 ? text.length : nl;
      out.push({ start: at, end: end, text: text.slice(at, end) });
      if (nl < 0) return out;
      at = nl + 1;
    }
  };

  // Zeilennummern eines Listings (1, 2, 3 …): nur Läufe ab drei fortlaufenden Nummern zählen als Rinne
  const scGutterRun = function () {
    const run = { items: [], expect: null, gap: 0 };
    run.flush = function () {
      if (run.items.length >= 3) run.items.forEach(function (r) { r.line.gut = r.len; });
      run.items = [];
      run.expect = null;
      run.gap = 0;
    };
    run.take = function (line, m) {
      run.items.push({ line: line, len: m[0].length });
      run.expect = +m[1] + 1;
      run.gap = 0;
    };
    return run;
  };

  // Nummer setzt den Lauf fort (gleich der erwarteten oder eine übersprungen)
  const scGutterNext = function (run, m) {
    if (run.expect === null) return false;
    const n = +m[1];
    return n === run.expect || n === run.expect + 1;
  };

  const scGutterStep = function (run, line) {
    const m = scRe.gutter.exec(line.text);
    if (!m) {
      if (run.expect !== null && ++run.gap > 2) run.flush();
      return;
    }
    if (!scGutterNext(run, m)) run.flush();
    run.take(line, m);
  };

  const scBareGutter = function (line, following, bare, i) {
    const number = bare[i];
    if (number === null) return;
    const code = following.text.slice(following.gut || 0);
    if (!SC_STARTS[scClassify(code)]) return;
    const neighbors = bare.slice(Math.max(0, i - 4), i + 5);
    const adjacent = neighbors.includes(number - 1) || neighbors.includes(number + 1);
    if (number === 1 || adjacent) line.gut = line.text.length;
  };

  const scNumberedCode = function (line, number) {
    const m = scRe.gutter.exec(line.text);
    if (!m || +m[1] !== number) return 0;
    return SC_STARTS[scClassify(line.text.slice(m[0].length))] ? m[0].length : 0;
  };

  const scGutterPair = function (line, following) {
    if (line.gut || following.gut) return;
    const first = scNumberedCode(line, 1);
    if (!first) return;
    const second = scNumberedCode(following, 2);
    if (!second) return;
    line.gut = first;
    following.gut = second;
  };

  const scGutters = function (lines) {
    const run = scGutterRun();
    lines.forEach(line => scGutterStep(run, line));
    run.flush();
    const matches = lines.map(line => scRe.bare_gutter.exec(scTrim(line.text)));
    const bare = matches.map(m => m ? +m[1] : null);
    for (let i = 0; i + 1 < lines.length; i++) {
      scBareGutter(lines[i], lines[i + 1], bare, i);
      scGutterPair(lines[i], lines[i + 1]);
    }
  };

  const scPrepare = function (l) {
    const lead = scLeadRe.exec(l.text)[0].length;
    l.codeAt = l.start + (l.gut || lead);
    l.code = scTrim(l.text.slice(l.gut || 0));
    l.kind = l.gut && !l.code ? "G" : scClassify(l.code);
  };

  const scPrepared = function (text) {
    const lines = scLines(text);
    scGutters(lines);
    lines.forEach(scPrepare);
    return lines;
  };

  // ---------------------------------------------------------------- Blöcke

  const scCount = function (lines) {
    const n = { S: 0, X: 0, braces: 0, calls: 0, pre: 0, template: 0, multilineArgs: 0 };
    let openArgs = false;
    lines.forEach(function (l) {
      n[l.kind] = (n[l.kind] || 0) + 1;
      n.braces += /[{}]/.test(scStrip(l.code)) ? 1 : 0;
      n.calls += /;$/.test(l.code) && /[(=]/.test(l.code) ? 1 : 0;
      n.pre += scRe.pre.test(l.code) ? 1 : 0;
      n.template += scRe.template.test(l.code) ? 1 : 0;
      if (openArgs && scRe.args_end.test(l.code)) n.multilineArgs = 1;
      openArgs = openArgs || l.code.endsWith("(");
    });
    return n;
  };

  // Zwei starke Zeilen brauchen ein weiteres Codezeichen.
  const scSecondSign = function (n) {
    return n.braces >= 1 || n.calls >= 2 || n.pre >= 2 || n.template > 0 || n.multilineArgs > 0;
  };

  const scSingleDeclaration = function (s) {
    if (scIsProse(s) || scWords(s).length > 14) return false;
    return !scRe.sentence_break.test(s) && ["pre", "single_decl", "decl_end"].some(key => scRe[key].test(s));
  };

  const scAccept = function (block) {
    const n = scCount(block.lines);
    block.lang = n.X >= 2 && n.X >= n.S ? "xml" : "c";
    if (block.lang === "xml" || n.S >= 3) return true;
    if (n.S >= 2) return scSecondSign(n);
    const code = block.lines.filter(l => l.kind !== "B" && l.kind !== "G");
    if (code.length !== 1 || code[0].kind !== "S") return false;
    return scSingleDeclaration(code[0].code);
  };

  const scReset = function (st) {
    st.cur = null;
    st.depth = 0;
    st.paren = 0;
    st.xdepth = 0;
    st.inCom = false;
    st.angle = 0;
    st.proseRun = 0;
  };

  const scTrailing = function (line) {
    return SC_TRAILING[line.kind] && !line.templatePart;
  };

  const scClose = function (st) {
    const cur = st.cur;
    if (cur) {
      while (cur.lines.length && scTrailing(cur.lines[cur.lines.length - 1])) cur.lines.pop();
      if (cur.lines.length && scAccept(cur)) st.blocks.push(cur);
    }
    scReset(st);
  };

  const scTrackComment = function (st, l) {
    const t = l.code;
    const at = t.indexOf("/*");
    if (l.kind !== "C" && at < 0) {
      if (st.inCom && t.indexOf("*/") >= 0) st.inCom = false;
      return;
    }
    if (at >= 0 && t.indexOf("*/", at + 2) < 0) st.inCom = true;
    else if (t.indexOf("*/") >= 0) st.inCom = false;
  };

  const SC_NO_DEPTH = { C: 1, G: 1 };

  const scTrackDepth = function (st, l) {
    const k = l.kind;
    if (k === "X") st.xdepth = Math.max(0, st.xdepth + scXmlDelta(l.code));
    if (SC_NO_DEPTH[k] || st.inCom) return;
    const prose = k === "P";
    if (!prose) st.depth = Math.max(0, st.depth + scOpens(l.code, "{", "}"));
    if (!prose || st.paren > 0) st.paren = Math.max(0, st.paren + scOpens(l.code, "(", ")"));
  };

  // Winkelklammern in Literalen, Kommentaren und Pfeilen zählen nicht mit.
  const scAngleText = function (code, inComment) {
    if (inComment) {
      const end = code.indexOf("*/");
      if (end < 0) return ["", true];
      code = code.slice(end + 2);
    }
    const clean = scStrip(code).split("/*", 2);
    return [clean[0].replace(/->/g, ""), clean.length > 1];
  };

  const scTrackAngle = function (st, l) {
    l.templatePart = st.angle > 0;
    const [clean, inComment] = scAngleText(l.code, st.inCom);
    st.inCom = inComment;
    for (const char of clean) {
      st.angle += (char === "<") - (char === ">");
      if (char === ">" && st.angle === 0) break;
    }
  };

  const scPush = function (st, l) {
    if (st.angle || scRe.template.test(l.code)) scTrackAngle(st, l);
    else scTrackComment(st, l);
    st.cur.lines.push(l);
    scTrackDepth(st, l);
  };

  const scInside = function (st) {
    return st.depth > 0 || st.paren > 0 || st.xdepth > 0 || st.inCom || st.angle > 0;
  };

  const scCodeAfterBlank = function (lines, i) {
    let j = i + 1;
    while (j < lines.length && lines[j].kind === "B") j++;
    return j < lines.length && ["S", "X", "C"].includes(lines[j].kind);
  };

  // Zeile außerhalb des Codes: eine Leerzeile vor weiterem Code bleibt im Block, sonst endet er.
  const scOutside = function (st, lines, i) {
    if (lines[i].kind === "B" && scCodeAfterBlank(lines, i)) st.cur.lines.push(lines[i]);
    else scClose(st);
    return i + 1;
  };

  // Prosa in offener Klammer: ab der zweiten Prosazeile endet der Block vor dem Prosalauf.
  const scProseLine = function (l) {
    return l.kind === "P" && scIsProse(l.code);
  };

  const scProseInside = function (st, l, i) {
    if (st.angle || !scProseLine(l)) {
      st.proseRun = 0;
      return -1;
    }
    st.proseRun++;
    if (st.proseRun < 2 || st.depth + st.paren + st.xdepth <= 0) return -1;
    const n = st.proseRun - 1;
    st.cur.lines.splice(st.cur.lines.length - n, n);
    scClose(st);
    return i - n;
  };

  const scEndsBlock = function (st, l) {
    if (st.angle) return false;
    if (l.kind === "L") return true;
    return l.kind === "P" && st.cur !== null && scRe.block_marker.test(l.code);
  };

  // Zeile in einem offenen Block: -1 = aufnehmen, sonst nächster Index
  const scInBlockStep = function (st, lines, i) {
    if (!SC_CODEISH[lines[i].kind] && !scInside(st)) return scOutside(st, lines, i);
    return scProseInside(st, lines[i], i);
  };

  const scStep = function (st, lines, i) {
    const l = lines[i];
    if (scEndsBlock(st, l)) {
      scClose(st);
      return i + 1;
    }
    const next = st.cur ? scInBlockStep(st, lines, i) : -1;
    if (next >= 0) return next;
    if (!st.cur && !SC_STARTS[l.kind]) return i + 1;
    if (!st.cur) st.cur = { lines: [] };
    scPush(st, l);
    return i + 1;
  };

  const scBlocks = function (lines) {
    const st = { blocks: [] };
    scReset(st);
    let i = 0;
    while (i < lines.length) i = scStep(st, lines, i);
    scClose(st);
    return st.blocks;
  };

  // ---------------------------------------------------------------- Inline-XML (V8)

  // Zwilling spec_code_anzeige.inline_runs (dok-verweise-1207): XML/XSD-Ausschnitte im fließenden Text. Viele Tabellen
  // der Spezifikationen stehen in den Fassungen als eine Zeile (TPS_XMLSPR_00000: „Target pattern <xsd:schema …> …
  // </xsd:schema> Description: …“), die Zeilenklassen sehen dort nur Prosa. Ein Lauf sind Marken (Tags mit ARXML-Namen,
  // Präfix oder Platzhalter „…“, Kommentare, Deklaration, Vorlagenbefehle <% … %>), zwischen denen nur Leerraum und
  // Auslassungen stehen; Text nur als Inhalt eines Elements, also vor einem Endtag, dessen Element im Lauf offen ist.
  // Code ist ein Lauf ab 40 Zeichen mit einem Tag und ab drei Marken einem geschlossenen Element oder XML-Zeichen
  // (Attribut, Kommentar, Deklaration, Vorlagenbefehl), mit zwei Marken ohne Text dazwischen einem XML-Zeichen, mit einer
  // Marke einem Vorlagenbefehl oder zwei Attributen; direkt hinter der Beschriftung eines Beispiels („XML instance
  // example:“) auch kürzer, wenn jedes geöffnete Element im Lauf schließt. Gesucht wird nur außerhalb der Zeilenblöcke.
  const SC_INLINE_MIN = 40;
  const SC_INLINE_LONG_TAG = 80;
  const scXmlTokenRe = new RegExp(scRe.xml_token.source, "gu");
  const scXmlAttrRe = new RegExp(scRe.xml_attr.source, "gu");

  // Platzhalter „…“ wie „...“; Trennstellen aus dem PDF („SHORT- NAME“) ohne Leerzeichen
  const scXmlName = function (name) {
    return (name === "…" || name === "….") ? "..." : name.split(" ").join("");
  };

  // Vorlagenbefehl, Kommentar oder Deklaration (Gruppen 1 bis 3)
  const scXmlSign = function (m) {
    return !!(m[1] || m[2] || m[3]);
  };

  // Start- oder leeres Tag direkt hinter einem Bezeichnerzeichen (Result<T> bleibt C++): keine Marke
  const scBehindIdentifier = function (text, at, m) {
    return m[5] !== undefined && at > 0 && scRe.ident_char.test(text.charAt(at - 1));
  };

  // Marken in [lo, hi)
  const scXmlTokens = function (text, lo, hi) {
    const part = text.slice(lo, hi), out = [];
    let m;
    scXmlTokenRe.lastIndex = 0;
    while ((m = scXmlTokenRe.exec(part))) {
      const at = lo + m.index;
      if (!scBehindIdentifier(text, at, m)) out.push({ at: at, end: at + m[0].length, m: m });
    }
    return out;
  };

  // Anschluss einer Marke: neuer Lauf, ohne Text, nach Elementtext (vor dem passenden Endtag), nach Text im gemischten
  // Inhalt (vor einem Starttag im offenen Element; gilt nur, wenn dieses Element im Lauf schließt)
  const SC_BREAK = 0, SC_FILLER = 1, SC_TEXT = 2, SC_MIXED = 3;

  const scRunClose = function (run, name) {
    const i = run.stack.lastIndexOf(name);
    run.tags++;
    if (i < 0) return;
    run.stack.length = i;
    run.pairs++;
    run.pending = run.pending.filter(function (p) { return p.depth <= i; });
  };

  const scRunOpen = function (run, m) {
    run.tags++;
    if (scTrim(m[6])) {
      run.signs++;
      run.items = Math.max(run.items, (m[6].match(scXmlAttrRe) || []).length);
      run.template = run.template || scRe.xml_directive.test(m[6]);
    }
    if (!m[7]) run.stack.push(scXmlName(m[5]));
  };

  const scRunAdd = function (run, t, join) {
    const m = t.m;
    if (join === SC_MIXED) run.pending.push({ at: run.tokens.length, depth: run.stack.length });
    run.end = t.end;
    run.tokens.push(t);
    if (join === SC_TEXT || join === SC_MIXED) run.texts++;
    if (scXmlSign(m)) run.signs++;
    else if (m[4] !== undefined) scRunClose(run, scXmlName(m[4]));
    else scRunOpen(run, m);
  };

  const scRunJoins = function (run, gap, m) {
    if (scRe.xml_filler.test(gap) || scRe.xml_reversed_tag.test(gap)) return SC_FILLER;
    if (scRe.xml_template_gap.test(gap)) {
      run.signs++;
      return SC_FILLER;
    }
    if (scClosesOpen(run, m)) return scRe.xml_text.test(gap) ? SC_TEXT : SC_BREAK;
    if (scOpensInside(run, m)) return scRe.xml_mixed.test(gap) ? SC_MIXED : SC_BREAK;
    return SC_BREAK;
  };

  // Endtag eines im Lauf offenen Elements (davor darf Elementtext stehen)
  const scClosesOpen = function (run, m) {
    return m[4] !== undefined && run.stack.lastIndexOf(scXmlName(m[4])) >= 0;
  };

  // Start- oder leeres Tag in einem offenen Element (davor darf kurzer gemischter Inhalt stehen)
  const scOpensInside = function (run, m) {
    return m[5] !== undefined && run.stack.length > 0;
  };

  // Länge in Codepunkten wie Python (ein Zeichen außerhalb der BMP zählt einmal)
  const scCodePoints = function (s) {
    return s.length - (s.match(/[\uDC00-\uDFFF]/g) || []).length;
  };

  // Beschriftung eines Beispiels (Regel xml_example_label, „XML instance example:“) direkt vor at, nicht als Ende eines
  // längeren Worts; ein vollständiger Lauf (offen bleibt höchstens ein Platzhalter „<... type="x" ...>“) mit Paar oder
  // XML-Zeichen dahinter ist Code, auch kurz („<AUTOSAR> ... </AUTOSAR>“)
  const scLabelled = function (text, lo, at) {
    const start = Math.max(lo, at - 120), m = scRe.xml_example_label.exec(text.slice(start, at));
    const k = m ? start + m.index : -1;
    return !!m && (k === 0 || !scRe.ident_char.test(text.charAt(k - 1)));
  };

  // Jedes geöffnete Element außer einem Platzhalter „<...>“ schließt, und es gibt ein Paar oder ein XML-Zeichen
  const scRunComplete = function (run) {
    return run.stack.every(function (name) { return name === "..."; }) && run.pairs + run.signs > 0;
  };

  const scRunXmlEnough = function (run) {
    if (run.tokens.length === 1) return run.template || run.items >= 2;
    if (run.tokens.length === 2) return !run.texts && run.signs > 0;
    return run.signs > 0 || run.pairs > 0;
  };

  // Code: ein vollständiges Beispiel hinter seiner Beschriftung oder ein Lauf ab 40 Zeichen mit genug XML
  const scRunAccepted = function (run, text, labelled) {
    if (!run.tags) return false;
    if (labelled && scRunComplete(run)) return true;
    return scCodePoints(text.slice(run.start, run.end)) >= SC_INLINE_MIN && scRunXmlEnough(run);
  };

  // In alten Tabellen kann nach einem XSD-Beispiel eine XML-Instanz mit Auslassungs-Tag folgen.
  const scStartsXmlInstance = function (gap, current, previous) {
    if (!gap.includes("\uf0b7")) return false;
    const previousName = previous[4] || previous[5] || "";
    const currentName = scXmlName(current[5] || "");
    return currentName === "..." && previousName.startsWith("xsd:");
  };

  // Lauf ab Marke i bis zur ersten, die nicht anschließt (höchstens bis limit)
  const scGrow = function (text, toks, i, limit) {
    const run = { start: toks[i].at, end: toks[i].at, tokens: [], tags: 0, signs: 0, pairs: 0, items: 0, texts: 0,
                  template: false, stack: [], pending: [], joins: [SC_BREAK] };
    scRunAdd(run, toks[i], SC_BREAK);
    let j = i + 1;
    for (; j < limit; j++) {
      const gap = text.slice(run.end, toks[j].at), m = toks[j].m;
      if (scStartsXmlInstance(gap, m, toks[j - 1].m)) break;
      const join = scRunJoins(run, gap, m);
      if (join === SC_BREAK) break;
      run.joins.push(join);
      scRunAdd(run, toks[j], join);
    }
    return { run: run, next: j };
  };

  const scXmlRegion = function (text, lo, hi, out) {
    const toks = scXmlTokens(text, lo, hi);
    let i = 0;
    while (i < toks.length) {
      let g = scGrow(text, toks, i, toks.length);
      // gemischter Inhalt ohne schließendes Element: Lauf davor beenden
      if (g.run.pending.length) g = scGrow(text, toks, i, i + g.run.pending[0].at);
      if (scRunAccepted(g.run, text, scLabelled(text, lo, g.run.start))) out.push(g.run);
      i = g.next;
    }
  };

  const scTargetFragmentRe = new RegExp(scRe.xml_target_fragment.source, "gu");
  const scFlatPseudocodeRe = new RegExp(scRe.flat_pseudocode.source, "g");
  const scPseudocodeTokenRe = new RegExp(scRe.pseudocode_token.source, "g");
  const scPseudocodeFootnoteRe = new RegExp(scRe.pseudocode_footnote.source, "g");

  const scInlineXmlRegion = function (text, lo, hi, out) {
    const part = text.slice(lo, hi);
    const origin = lo;
    for (const fragment of part.matchAll(scTargetFragmentRe)) {
      const end = origin + fragment.index + fragment[0].length, start = end - fragment[1].length;
      scXmlRegion(text, lo, start, out);
      out.push({ start: start, end: end, lang: "xml" });
      lo = end;
    }
    scXmlRegion(text, lo, hi, out);
  };

  const SC_PSEUDOCODE_BRACES = { "{": 1, ")": 1, "}": -1 };
  const SC_PSEUDOCODE_MARKERS = [")", ";"];

  // Ende des ersten Klammerblocks mit Blockkopf oder Anweisung.
  const scPseudocodeEnd = function (line) {
    let depth = 0, hasCode = false;
    for (const match of line.matchAll(scPseudocodeTokenRe)) {
      const token = match[0];
      // Die Regel liest geschlossene Zeichenketten als ein Token; ein einzelnes Anführungszeichen bleibt übrig.
      if (['"', "'", "“"].includes(token)) return null;
      const first = token[0];
      if (first === SC_PSEUDOCODE_MARKERS[Number(depth > 0)]) hasCode = true;
      depth += SC_PSEUDOCODE_BRACES[first] ?? 0;
      if (token === "}" && depth <= 0) return hasCode ? match.index + token.length : null;
    }
    return null;
  };

  const scAppendPseudocode = function (line, start, out) {
    let at = start;
    for (const footnote of line.matchAll(scPseudocodeFootnoteRe)) {
      const note = start + footnote.index;
      out.push({ start: at, end: note, lang: "c" });
      at = note + footnote[0].length;
    }
    out.push({ start: at, end: start + line.length, lang: "c" });
  };

  const scInlineRegion = function (text, lo, hi, out) {
    const origin = lo;
    for (const pseudo of text.slice(lo, hi).matchAll(scFlatPseudocodeRe)) {
      const length = scPseudocodeEnd(pseudo[1]);
      if (length === null) continue;
      const pseudoStart = origin + pseudo.index + pseudo[0].length - pseudo[1].length;
      const end = pseudoStart + length;
      scInlineXmlRegion(text, lo, pseudoStart, out);
      scAppendPseudocode(pseudo[1].slice(0, length), pseudoStart, out);
      lo = end;
    }
    scInlineXmlRegion(text, lo, hi, out);
  };

  const scInlineRuns = function (text, lineBlocks) {
    const out = [];
    let at = 0;
    lineBlocks.forEach(function (b) {
      scInlineRegion(text, at, b.start, out);
      at = b.end;
    });
    scInlineRegion(text, at, text.length, out);
    return out;
  };

  // Darstellung (nur hier, nicht im Zwilling): jede Marke und jeder Rest eines Vorlagenbefehls beginnt eine Zeile, außer
  // dem Endtag direkt hinter seinem Starttag und Marken hinter Text (Elementtext, gemischter Inhalt); Einzug 2 je
  // offenem Element und je offenem {-Block der Vorlagenbefehle; ein langes Starttag (über 80 Zeichen, ab 2 Attributen)
  // bekommt je weiterem Attribut eine Zeile, ausgerichtet hinter dem Namen.
  const scAttrStarts = function (src, t, level, line) {
    if (t.end - t.at <= SC_INLINE_LONG_TAG) return;
    const name = t.m[5], from = t.at + 1 + name.length, part = src.slice(from, t.end), at = [];
    let m;
    scXmlAttrRe.lastIndex = 0;
    while ((m = scXmlAttrRe.exec(part))) at.push(from + m.index);
    if (at.length < 2) return;
    const align = level + name.length + 2;
    at.slice(1).forEach(function (a) { line(a, align <= SC_ALIGN_MAX ? align : level + 2 * SC_IND_XML); });
  };

  // Vorlagenblöcke: Ein Befehl mit „{“ merkt sich die offenen Elemente, ein „}“ stellt sie wieder her. So stehen die
  // Zweige von „<% if … { %> <A> <% } else { %> <B> <% } %>“ gleich tief, und die Endtags eines späteren Zweigs
  // („</A>“, „</B>“) eine Ebene unter dem Befehl.
  const scBlockClose = function (st) {
    if (!st.dir) return;
    st.dir--;
    st.stack = st.snaps.pop();
  };

  const scDirective = function (st, body) {
    const opens = (body.match(/\{/g) || []).length, closes = (body.match(/\}/g) || []).length;
    const lead = body.charAt(0) === "}" ? 1 : 0;
    let net = opens - closes + lead;
    if (lead) scBlockClose(st);
    st.line(st.at, (st.stack.length + st.dir) * SC_IND_XML);
    for (; net > 0; net--) {
      st.snaps.push(st.stack.slice());
      st.dir++;
    }
    for (; net < 0; net++) scBlockClose(st);
  };

  // Rest eines Vorlagenbefehls zwischen zwei Marken (Regel xml_template_gap, „ } // end for %>“): eigene Zeile wie ein
  // Vorlagenbefehl
  const scTemplateGap = function (st, src, from, to) {
    const gap = src.slice(from, to);
    if (scRe.xml_filler.test(gap) || !scRe.xml_template_gap.test(gap)) return;
    st.at = from + gap.length - gap.replace(scLeadRe, "").length;
    scDirective(st, scTrim(scTrim(gap).replace(/^<%/, "").replace(/%>$/, "")));
    st.prev = null;
  };

  const scEndTag = function (st, t, inText) {
    const name = scXmlName(t.m[4]), prev = st.prev, i = st.stack.lastIndexOf(name);
    const same = inText || (prev && prev.m[5] !== undefined && !prev.m[7] && scXmlName(prev.m[5]) === name);
    if (i >= 0) st.stack.length = i;
    if (!same) st.line(t.at, (st.stack.length + st.dir) * SC_IND_XML);
  };

  const scInlineStarts = function (src, run) {
    const starts = [];
    const st = { stack: [], snaps: [], dir: 0, prev: null, at: 0,
                 line: function (at, indent) { starts.push({ at: at, indent: indent }); } };
    run.tokens.forEach(function (t, i) {
      const m = t.m, inText = run.joins[i] === SC_TEXT || run.joins[i] === SC_MIXED;
      if (i > 0) scTemplateGap(st, src, run.tokens[i - 1].end, t.at);
      st.at = t.at;
      if (m[4] !== undefined) scEndTag(st, t, inText);
      else if (m[1]) scDirective(st, scTrim(m[1].slice(2, -2)));
      else {
        const level = (st.stack.length + st.dir) * SC_IND_XML;
        if (!inText) st.line(t.at, level);
        if (m[5] !== undefined) scAttrStarts(src, t, level, st.line);
        if (m[5] !== undefined && !m[7]) st.stack.push(scXmlName(m[5]));
      }
      st.prev = t;
    });
    return starts;
  };

  // Block mit Darstellungszeilen: Zeile i ist src[start_i, start_i+1) samt Leerraum am Ende; nl: im Text steht vor der
  // Zeile schon ein Zeilenwechsel (dann kein span.sc-br)
  const scInlineBlock = function (src, run) {
    const starts = run.tokens ? scInlineStarts(src, run) : [{ at: run.start, indent: 0 }];
    const lines = starts.map(function (s, i) {
      const end = i + 1 < starts.length ? starts[i + 1].at : run.end;
      const text = src.slice(s.at, end);
      const nl = i > 0 && /\n[^\S\n]*$/.test(src.slice(starts[i - 1].at, s.at));
      return { start: s.at, end: end, codeAt: s.at, gut: 0, text: text, code: scTrim(text), kind: "X", indent: s.indent, nl: nl };
    });
    return { lang: run.lang || "xml", inline: true, start: run.start, end: run.end, lines: lines };
  };

  // ---------------------------------------------------------------- Einrückung C-artig

  // Ausschnitt, der mitten im Rumpf beginnt: um die Mindesttiefe verschieben
  const scBaseDepth = function (lines) {
    let d = 0;
    let min = 0;
    lines.forEach(function (l) {
      if (l.kind === "P" || l.kind === "C") return;
      d += scOpens(l.code, "{", "}");
      min = Math.min(min, d);
    });
    return -min;
  };

  const scLevel = function (st, t) {
    const lead = (/^[}\])]+/.exec(t) || [""])[0];
    const levels = st.stack.length - (lead.match(/}/g) || []).length;
    let ns = 0;
    for (let j = 0; j < levels; j++) if (st.stack[j] === "n") ns++;
    return Math.max(0, levels - ns);
  };

  const scBaseIndent = function (st, t, lvl) {
    if (scRe.pre.test(t)) return 0;
    if (st.inCom) return lvl * SC_IND_C + (t.charAt(0) === "*" ? 1 : 3);
    if (st.pend !== null && !/^[)\]]/.test(t)) return st.pend;
    if (scRe.access.test(t)) return Math.max(0, lvl - 1) * SC_IND_C;
    return lvl * SC_IND_C + (st.ctl && t.charAt(0) !== "{" ? SC_IND_C : 0);
  };

  // Fortsetzung eines Ausdrucks (Zeile beginnt mit Operator oder Vorzeile endet offen): +2 Ebenen
  const scContinuation = function (st, t) {
    if (st.pend !== null || st.inCom) return 0;
    return scExprStart.test(t) || scOpenEnd.test(st.prevCode) ? 2 * SC_IND_C : 0;
  };

  // Listing: Zeile ohne eigene Nummer steht unter dem Code der nummerierten Zeilen
  const scGutterShift = function (st, l) {
    const shift = !l.gut && st.lastGut ? st.lastGut : 0;
    if (l.gut) st.lastGut = l.gut;
    return shift;
  };

  const scIndentC = function (st, l) {
    const t = l.code;
    const ind = scBaseIndent(st, t, scLevel(st, t)) + scContinuation(st, t) + scGutterShift(st, l);
    if (!scRe.comment.test(t)) st.prevCode = t;
    return ind;
  };

  // Kommentarzustand; true: Zeile ändert die Klammerebenen nicht
  const scCommentLine = function (st, t) {
    const at = t.indexOf("/*");
    if (at >= 0 && t.indexOf("*/", at + 2) < 0) {
      st.inCom = true;
      return true;
    }
    if (st.inCom && t.indexOf("*/") >= 0) {
      st.inCom = false;
      return true;
    }
    return st.inCom || scRe.comment.test(t);
  };

  const scStackBraces = function (st, l, s) {
    if (l.kind === "P") return;
    const t = l.code;
    const isNs = /^namespace\b/.test(t) || (t.charAt(0) === "{" && st.nsHead);
    st.nsHead = /^namespace\b/.test(t) && t.indexOf("{") < 0;
    for (let c = 0; c < s.length; c++) {
      if (s[c] === "{") st.stack.push(isNs ? "n" : "b");
      else if (s[c] === "}") st.stack.pop();
    }
  };

  // Spalte der letzten offenen runden Klammer (-1: keine)
  const scOpenParen = function (s) {
    let bal = 0;
    for (let q = s.length - 1; q >= 0; q--) {
      bal += s[q] === ")" ? 1 : 0;
      if (s[q] === "(" && bal-- === 0) return q;
    }
    return -1;
  };

  // Fortsetzung in offener runder Klammer: hinter der Klammer ausrichten (über 40 Spalten oder am Zeilenende +8)
  const scPending = function (st, t, s, ind) {
    const open = scOpens(t, "(", ")");
    const col = scOpenParen(s);
    if (open > 0 && col >= 0) {
      const at = ind + col + 1;
      st.pend = at <= SC_ALIGN_MAX && col < s.length - 1 ? at : ind + 2 * SC_IND_C;
    } else if (open < 0 || /[;{]$/.test(t)) st.pend = null;
  };

  const scAdvanceC = function (st, l) {
    const t = l.code;
    if (scCommentLine(st, t)) return;
    const s = scStrip(t);
    scStackBraces(st, l, s);
    scPending(st, t, s, l.indent);
    st.ctl = scCtl.test(t) && !/[;{}]$/.test(t);
  };

  const scLayoutC = function (b) {
    const st = { stack: [], pend: null, ctl: false, inCom: false, prevCode: "", lastGut: 0, nsHead: false };
    for (let i = scBaseDepth(b.lines); i > 0; i--) st.stack.push("b");
    b.lines.forEach(function (l) {
      l.indent = 0;
      if (!l.code) return;
      l.indent = scIndentC(st, l);
      scAdvanceC(st, l);
    });
  };

  const scLayoutXml = function (b) {
    let d = 0;
    let min = 0;
    b.lines.forEach(function (l) {
      const closing = /^<\//.test(l.code) ? 1 : 0;
      min = Math.min(min, d - closing);
      d += scXmlDelta(l.code);
    });
    let depth = -min;
    b.lines.forEach(function (l) {
      l.indent = 0;
      if (!l.code) return;
      l.indent = Math.max(0, depth - (/^<\//.test(l.code) ? 1 : 0)) * SC_IND_XML;
      depth = Math.max(0, depth + scXmlDelta(l.code));
    });
  };

  const scLayout = function (b) {
    if (b.lang === "xml") scLayoutXml(b);
    else scLayoutC(b);
  };

  // Reine Erkennung: { lines, blocks: [{ lang, start, end, lines: [{ start, end, text, code, kind, gut, indent }] }] };
  // Inline-XML-Blöcke (V8) tragen inline: true und Darstellungszeilen (scInlineBlock), in Textfolge mit den übrigen
  const scSegments = function (text) {
    const src = String(text == null ? "" : text);
    const lines = scPrepared(src);
    const blocks = scBlocks(lines);
    blocks.forEach(function (b) {
      b.start = b.lines[0].start;
      b.end = b.lines[b.lines.length - 1].end;
      scLayout(b);
    });
    const inline = scInlineRuns(src, blocks).map(function (run) { return scInlineBlock(src, run); });
    const all = inline.length ? blocks.concat(inline).sort(function (a, b) { return a.start - b.start; }) : blocks;
    return { lines: lines, blocks: all };
  };

  // Abschnitte in Textfolge: [{ code: false, text }, { code: true, lang, text }]
  const scChunks = function (text) {
    const src = String(text == null ? "" : text);
    const out = [];
    let at = 0;
    scSegments(src).blocks.forEach(function (b) {
      if (b.start > at) out.push({ code: false, text: src.slice(at, b.start) });
      out.push({ code: true, lang: b.lang, text: src.slice(b.start, b.end) });
      at = b.end;
    });
    if (at < src.length) out.push({ code: false, text: src.slice(at) });
    return out;
  };

  // Ein bekannter Codeblock (Explorer: Text eines pre.spec-code-block) mit Rinne und Einrückung; ein XML-Block, der
  // keine zwei XML-Zeilen hat und als ein Inline-Lauf erkannt wird, bekommt dessen Darstellungszeilen
  const scBlockOf = function (text, lang) {
    const src = String(text == null ? "" : text);
    const b = { lines: scPrepared(src), lang: lang === "xml" ? "xml" : "c", start: 0, end: src.length };
    if (b.lang === "xml" && b.lines.filter(function (l) { return l.kind === "X"; }).length < 2) {
      const runs = scInlineRuns(src, []);
      if (runs.length === 1 && !scTrim(src.slice(0, runs[0].start) + src.slice(runs[0].end))) return scInlineBlock(src, runs[0]);
    }
    scLayout(b);
    return b;
  };

  const scLineText = function (l) {
    return (l.gut ? l.text.slice(0, l.gut) : "") + " ".repeat(l.indent) + l.code;
  };

  // Eingerückte Fassung als Text (Prüfung und Messung; die Seite zeigt nie veränderten Text). Inline-Blöcke: je
  // Darstellungszeile eine Zeile ohne den Leerraum am Ende.
  const scFormatted = function (text) {
    const src = String(text == null ? "" : text);
    const out = [];
    let at = 0;
    scSegments(src).blocks.forEach(function (b) {
      const lines = b.inline ? b.lines.map(function (l) { return " ".repeat(l.indent) + l.code; }) : b.lines.map(scLineText);
      out.push(src.slice(at, b.start), lines.join("\n"));
      at = b.end;
    });
    out.push(src.slice(at));
    return out.join("");
  };

  // ---------------------------------------------------------------- DOM

  const scSpan = function (doc, cls, text) {
    const span = doc.createElement("span");
    span.className = cls;
    if (text) span.textContent = text;
    return span;
  };

  const scSpacer = function (doc, ch) {
    const span = scSpan(doc, "sc-ind", "");
    span.setAttribute("aria-hidden", "true");
    span.style.setProperty("--sc-ind", String(ch));
    return span;
  };

  const scAppendLine = function (doc, code, l) {
    const cut = l.codeAt - l.start;
    if (cut) code.appendChild(scSpan(doc, l.gut ? "sc-gut" : "sc-lead", l.text.slice(0, cut)));
    if (l.indent) code.appendChild(scSpacer(doc, l.indent));
    code.appendChild(doc.createTextNode(l.text.slice(cut)));
  };

  const scFillCode = function (doc, code, lines) {
    lines.forEach(function (l, i) {
      if (i) code.appendChild(doc.createTextNode("\n"));
      scAppendLine(doc, code, l);
    });
  };

  // Zeilenwechsel nur in der Darstellung (style.css: .sc-br::before „\A“); Text und Kopie bleiben das Original
  const scBreak = function (doc) {
    const span = scSpan(doc, "sc-br", "");
    span.setAttribute("aria-hidden", "true");
    return span;
  };

  // Inline-Block: Darstellungszeilen ohne eigenen Zeilenwechsel im Text, getrennt durch span.sc-br
  const scFillInline = function (doc, code, lines) {
    lines.forEach(function (l, i) {
      if (i > 0 && !l.nl) code.appendChild(scBreak(doc));
      if (l.indent) code.appendChild(scSpacer(doc, l.indent));
      code.appendChild(doc.createTextNode(l.text));
    });
  };

  const scFillBlock = function (doc, code, b) {
    if (b.inline) scFillInline(doc, code, b.lines);
    else scFillCode(doc, code, b.lines);
  };

  const scPre = function (doc, lang) {
    const pre = doc.createElement("pre");
    const code = doc.createElement("code");
    pre.className = "spec-code-block";
    pre.setAttribute("data-lang", lang);
    pre.setAttribute("dir", "ltr");
    pre.setAttribute("tabindex", "0");          // seitlich scrollbar: mit der Tastatur erreichbar
    code.setAttribute("translate", "no");
    pre.appendChild(code);
    return pre;
  };

  // Prosa als Absätze (<p>, Zeilenwechsel <br>) wie die bisherige Datensatzseite
  const scParagraphs = function (doc, host, text) {
    const body = text.replace(/^\n+|\n+$/g, "");
    if (!body) return;
    body.split(/\n\n+/).forEach(function (para) {
      const p = host.appendChild(doc.createElement("p"));
      para.split("\n").forEach(function (line, i) {
        if (i) p.appendChild(doc.createElement("br"));
        if (line) p.appendChild(doc.createTextNode(line));
      });
    });
  };

  const scProse = function (doc, host, text, paragraphs) {
    if (paragraphs) scParagraphs(doc, host, text);
    else if (text) host.appendChild(doc.createTextNode(text));
  };

  // Der Zeilenwechsel hinter dem Block steht im Text; der Block erzeugt beim Kopieren selbst einen
  const scAfterBlock = function (doc, host, src, at, paragraphs) {
    if (src.charAt(at) !== "\n") return at;
    if (!paragraphs) host.appendChild(scSpan(doc, "sc-sep", "\n"));
    return at + 1;
  };

  // Ganzer Text in host: Prosa als Text (opts.paragraphs: als <p>/<br>), Code als pre.spec-code-block.
  // Rückgabe: Zahl der Codeblöcke.
  const scFill = function (host, text, opts) {
    const doc = host.ownerDocument;
    const src = String(text == null ? "" : text);
    const paragraphs = !!(opts && opts.paragraphs);
    const seg = scSegments(src);
    let at = 0;
    host.textContent = "";
    seg.blocks.forEach(function (b) {
      scProse(doc, host, src.slice(at, b.start), paragraphs);
      const pre = host.appendChild(scPre(doc, b.lang));
      scFillBlock(doc, pre.firstChild, b);
      at = scAfterBlock(doc, host, src, b.end, paragraphs);
    });
    scProse(doc, host, src.slice(at), paragraphs);
    return seg.blocks.length;
  };

  // Explorer: pre.spec-code-block[data-sc-raw] (Text eines erkannten Blocks, escapt gesetzt) einrücken
  const scUpgrade = function (root) {
    if (!root || !root.querySelectorAll) return 0;
    const pres = root.querySelectorAll("pre.spec-code-block[data-sc-raw]");
    Array.prototype.forEach.call(pres, function (pre) {
      const code = pre.querySelector("code") || pre;
      const b = scBlockOf(code.textContent, pre.getAttribute("data-lang"));
      code.textContent = "";
      scFillBlock(pre.ownerDocument, code, b);
      pre.removeAttribute("data-sc-raw");
    });
    return pres.length;
  };

  // Text eines gezeichneten Elements mit <br> als Zeilenwechsel und Absätzen als Leerzeile
  const scTextMap = function (host) {
    const map = { text: "", nodes: [] };
    const walker = host.ownerDocument.createTreeWalker(host, 5, null);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) {
        map.nodes.push({ node: n, start: map.text.length });
        map.text += n.data;
      } else if (n.nodeName === "BR") map.text += "\n";
      else if (n.nodeName === "P" && map.text) map.text += "\n\n";
    }
    return map;
  };

  // Darstellungszeile eines Inline-Blocks ohne eigenen Zeilenwechsel im Text (nicht die erste)
  const scInlineBreak = function (b, l, i) {
    return !!b.inline && i > 0 && !l.nl;
  };

  // Schnitte, Einzüge und (Inline-Blöcke) Zeilenwechsel der Darstellung: vor und hinter dem Block und vor jeder
  // Darstellungszeile ohne eigenen Zeilenwechsel im Text
  const scCutPlan = function (blocks) {
    const plan = { cuts: [], indent: {}, brk: {}, blocks: blocks };
    blocks.forEach(function (b) {
      plan.cuts.push(b.start, b.end);
      if (b.inline) {
        if (b.start > 0) plan.brk[b.start] = true;
        plan.brk[b.end] = true;
      }
      b.lines.forEach(function (l, i) {
        plan.cuts.push(l.start, l.codeAt);
        if (l.indent) plan.indent[l.codeAt] = l.indent;
        if (scInlineBreak(b, l, i)) plan.brk[l.start] = true;
      });
    });
    return plan;
  };

  const scInBlock = function (plan, at) {
    return plan.blocks.some(function (b) { return at >= b.start && at < b.end; });
  };

  const scWrapPiece = function (doc, plan, piece) {
    if (!piece.node.data.length) return;
    if (plan.brk[piece.start]) piece.node.parentNode.insertBefore(scBreak(doc), piece.node);
    if (!scInBlock(plan, piece.start)) return;
    const span = scSpan(doc, "sc-code", "");
    span.setAttribute("translate", "no");
    piece.node.parentNode.insertBefore(span, piece.node);
    if (plan.indent[piece.start]) span.appendChild(scSpacer(doc, plan.indent[piece.start]));
    span.appendChild(piece.node);
  };

  const scWrapNode = function (doc, plan, rec) {
    const s = rec.start;
    const e = s + rec.node.data.length;
    const here = plan.cuts.filter(function (c) { return c > s && c < e; }).sort(function (a, b) { return b - a; });
    const parts = [];
    here.forEach(function (c) {
      if (parts.length && parts[0].start === c) return;
      parts.unshift({ node: rec.node.splitText(c - s), start: c });
    });
    parts.unshift({ node: rec.node, start: s });
    parts.forEach(function (p) { scWrapPiece(doc, plan, p); });
  };

  // Nachlauf auf gezeichnetem Inhalt (Lesesicht mit Satzspannen, Übersetzung mit <p>/<br>, Explorer mit Links):
  // nur Textknoten werden geteilt und in span.sc-code gehüllt; Text und Satzgrenzen bleiben gleich.
  const scDecorate = function (host) {
    if (!host || host.querySelector(".sc-code, pre.spec-code-block")) return 0;
    const map = scTextMap(host);
    const seg = scSegments(map.text);
    if (!seg.blocks.length) return 0;
    const plan = scCutPlan(seg.blocks);
    map.nodes.forEach(function (rec) { scWrapNode(host.ownerDocument, plan, rec); });
    host.classList.add("has-spec-code");
    return seg.blocks.length;
  };

  const scApi = {
    RULES: SC_RULES,
    classify: scClassify,
    segments: scSegments,
    chunks: scChunks,
    blockOf: scBlockOf,
    formatted: scFormatted,
    fill: scFill,
    decorate: scDecorate,
    upgrade: scUpgrade
  };
  if (typeof module === "object" && module && module.exports) module.exports = scApi;
  if (typeof globalThis !== "undefined") globalThis.SpecCode = scApi;
}
