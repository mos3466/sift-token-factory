import type { ScanResult, TokenType } from '../types';
import { TOKEN_TYPES } from '../types';
import { demoScan } from '../demo/demoScanner';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

/**
 * THE integration point.
 *  - 'demo': runs the browser-side DEMO scanner (NOT your compiler).
 *  - 'live': POST /api/scan  { "source": "<sift code>" }  -> your Python scanner.
 */
export async function scan(source: string, mode: 'demo' | 'live'): Promise<ScanResult> {
  if (mode === 'demo') {
    await sleep(250);
    return demoScan(source);
  }
  const res = await fetch(`${API_BASE_URL}/api/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Scanner API HTTP ${res.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`);
  }
  return normalize(await res.json());
}

// Validates the JSON from Python so a wrong shape shows a clear message instead of a broken factory.
function normalize(raw: any): ScanResult {
  if (!raw || !Array.isArray(raw.tokens)) throw new Error('API response must contain a "tokens" array');
  const tokens = raw.tokens.map((t: any) => {
    const type = String(t.type ?? t.token_type ?? '').toUpperCase() as TokenType;
    if (!TOKEN_TYPES.includes(type)) throw new Error(`Unknown token type "${t.type}"`);
    return { type, line: Number(t.line), lexeme: String(t.lexeme), col: t.col };
  });
  const errors = (raw.errors ?? []).map((e: any) => ({
    kind: String(e.kind ?? 'UNKNOWN_SYMBOL').toUpperCase(),
    line: Number(e.line),
    lexeme: String(e.lexeme ?? ''),
    message: String(e.message ?? ''),
    col: e.col,
  }));
  const symbolTable = (raw.symbolTable ?? raw.symbol_table ?? []).map((s: any) => ({
    name: String(s.name),
    firstLine: Number(s.firstLine ?? s.first_line ?? s.line),
  }));
  return { source: 'api', totalTokens: raw.totalTokens ?? raw.total_tokens ?? tokens.length, tokens, symbolTable, errors };
}
