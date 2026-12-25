/**
 * Lightweight VS Code Dark+ style single-pass syntax highlighter (zero dependencies).
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'async', 'await', 'return', 'import', 'from', 'export',
  'if', 'else', 'for', 'while', 'in', 'of', 'new', 'try', 'catch', 'finally', 'throw',
  'def', 'with', 'as', 'pass', 'True', 'False', 'None', 'true', 'false', 'null', 'nil',
  'fn', 'pub', 'use', 'mod', 'struct', 'impl', 'match', 'mut', 'await',
  'func', 'package', 'type', 'interface', 'defer', 'go', 'range',
  'using', 'namespace', 'class', 'public', 'private', 'static', 'void', 'final',
  'val', 'fun', 'do', 'end', 'require', 'puts', 'echo', 'auto', 'int', 'std',
]);

const TYPES = new Set([
  'String', 'URL', 'URLSession', 'JSONDecoder', 'Codable', 'Decodable', 'Task', 'Data',
  'HttpClient', 'HttpRequest', 'HttpResponse', 'URI', 'JsonDocument', 'JsonSerializer',
  'HttpClient', 'Client', 'Value', 'Error', 'Result', 'Option', 'Vec', 'Box',
  'JSONObject', 'BufferedReader', 'InputStreamReader', 'Net', 'HTTP', 'JSON',
  'Future', 'Uri', 'HttpClientRequest', 'HttpClientResponse', 'Utf8Decoder',
  'Console', 'System', 'List', 'Map', 'Response', 'Promise', 'fetch',
]);

/**
 * Highlights raw source code into safe HTML with `.tok-*` spans.
 * @param {string} code
 * @param {string} [lang]
 * @returns {string}
 */
export function highlightCode(code, lang = 'js') {
  const src = String(code || '');
  if (lang === 'json') {
    const jsonRe = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?/g;
    let out = '';
    let last = 0;
    for (const m of src.matchAll(jsonRe)) {
      out += escapeHtml(src.slice(last, m.index));
      if (m[1]) {
        const cls = m[2] ? 'tok-key' : 'tok-str';
        out += `<span class="${cls}">${escapeHtml(m[1])}</span>${m[2] ? escapeHtml(m[2]) : ''}`;
      } else {
        out += `<span class="tok-num">${escapeHtml(m[0])}</span>`;
      }
      last = m.index + m[0].length;
    }
    return out + escapeHtml(src.slice(last));
  }

  const tokenRe =
    /(https?:\/\/[^\s"'`<>]+)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\/\/[^\n]*|(?!#(?:include|define|ifdef|ifndef|endif|pragma)\b)#[^\n]*)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_][A-Za-z0-9_]*)\b(?=\s*\()|\b([A-Za-z_][A-Za-z0-9_]*)\b/g;

  let out = '';
  let last = 0;
  for (const m of src.matchAll(tokenRe)) {
    out += escapeHtml(src.slice(last, m.index));
    const [full, urlTok, str, comment, num, fnName, ident] = m;
    if (urlTok || str) {
      out += `<span class="tok-str">${escapeHtml(urlTok || str)}</span>`;
    } else if (comment) {
      out += `<span class="tok-com">${escapeHtml(comment)}</span>`;
    } else if (num) {
      out += `<span class="tok-num">${escapeHtml(num)}</span>`;
    } else if (fnName) {
      const cls = KEYWORDS.has(fnName) ? 'tok-kw' : 'tok-fn';
      out += `<span class="${cls}">${escapeHtml(fnName)}</span>`;
    } else if (ident) {
      if (KEYWORDS.has(ident)) {
        out += `<span class="tok-kw">${escapeHtml(ident)}</span>`;
      } else if (TYPES.has(ident)) {
        out += `<span class="tok-type">${escapeHtml(ident)}</span>`;
      } else {
        out += escapeHtml(ident);
      }
    } else {
      out += escapeHtml(full);
    }
    last = m.index + full.length;
  }
  return out + escapeHtml(src.slice(last));
}
