export interface TraceRow { step: number; stack: string; input: string; action: string }
export interface TreeNode { symbol: string; lexeme?: string; line?: number; children?: TreeNode[] }
export interface SyntaxErr { line: number; found: string; foundTerminal: string; expected: string[]; message: string }
export interface ParseResult {
  status: 'ok' | 'syntax_error' | 'lexical_error';
  message: string;
  trace: TraceRow[];
  tree: TreeNode | null;
  treeText: string;
  error: SyntaxErr | null;
  scan: { totalTokens: number; errors: { line: number; message: string }[] };
  stats: { productions: number; states: number; conflicts: number };
}

/**
 * Set VITE_API_BASE_URL to the deployed Python API origin when frontend and
 * backend are hosted separately. Leave it empty for same-origin deployments.
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

/** Phase 2 integration point: POST /api/parse { source } -> Python scanner + SLR(1) parser. */
export async function parse(source: string): Promise<ParseResult> {
  const res = await fetch(`${API_BASE_URL}/api/parse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Parser API HTTP ${res.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`);
  }
  const raw = await res.json();
  if (!raw || !Array.isArray(raw.trace)) throw new Error('API response must contain a "trace" array');
  return raw as ParseResult;
}
