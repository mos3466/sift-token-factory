import type { ScanError, ScanResult, ScanToken } from '../types';

/**
 * ⚠ DEMO MODE ONLY ⚠
 * A rough browser-side stand-in so the factory has something to animate.
 * It is NOT the course scanner. Your Python scanner replaces it (switch to LIVE mode).
 */
export const KEYWORDS = new Set([
  'analysis','end','load','from','with','let','keep','where','sort','by','asc','desc',
  'show','plot','bar','line','if','then','otherwise','done','number','text',
]);

export function demoScan(src: string): ScanResult {
  const tokens: ScanToken[] = [];
  const errors: ScanError[] = [];
  const sym = new Map<string, number>();

  src.split(/\r?\n/).forEach((text, li) => {
    const line = li + 1;
    let i = 0;
    const err = (kind: string, col: number, lexeme: string, message: string) =>
      errors.push({ kind, line, col, lexeme, message: `Line ${line}: ${message}` });

    while (i < text.length) {
      const c = text[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '#') break;
      if (c === '"') {
        const j = text.indexOf('"', i + 1);
        if (j < 0) { err('UNCLOSED_STRING', i, text.slice(i), 'text has no closing quote'); break; }
        tokens.push({ type: 'TEXT', line, col: i, lexeme: text.slice(i, j + 1) });
        i = j + 1; continue;
      }
      if (/[A-Za-z]/.test(c)) {
        let j = i + 1;
        while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) j++;
        const w = text.slice(i, j), lw = w.toLowerCase();
        if (w.length > 16) err('LONG_IDENTIFIER', i, w, `name "${w}" is ${w.length} characters (max 16)`);
        else if (KEYWORDS.has(lw)) tokens.push({ type: 'KEYWORD', line, col: i, lexeme: w });
        else { tokens.push({ type: 'IDENTIFIER', line, col: i, lexeme: w }); if (!sym.has(lw)) sym.set(lw, line); }
        i = j; continue;
      }
      if (/\d/.test(c)) {
        let j = i + 1;
        while (j < text.length && /[A-Za-z0-9_.]/.test(text[j])) j++;
        const w = text.slice(i, j);
        if (/^\d{1,10}(\.\d+)?$/.test(w)) tokens.push({ type: 'NUMBER', line, col: i, lexeme: w });
        else err('MALFORMED_NUMBER', i, w, `malformed number "${w}"`);
        i = j; continue;
      }
      const two = text.slice(i, i + 2);
      if (['==', '!=', '<=', '>='].includes(two)) { tokens.push({ type: 'OPERATOR', line, col: i, lexeme: two }); i += 2; continue; }
      if ('=+-*/<>'.includes(c)) { tokens.push({ type: 'OPERATOR', line, col: i, lexeme: c }); i++; continue; }
      if ('(),.'.includes(c)) { tokens.push({ type: 'DELIMITER', line, col: i, lexeme: c }); i++; continue; }
      err('UNKNOWN_SYMBOL', i, c, `unknown symbol "${c}"`);
      i++;
    }
  });

  return {
    source: 'demo',
    totalTokens: tokens.length,
    tokens,
    errors,
    symbolTable: [...sym].map(([name, firstLine]) => ({ name, firstLine })),
  };
}
