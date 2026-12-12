import type { ParseResult } from './parseApi';

export interface SemanticDiagnostic { message: string; line: number | null; severity: string }
export interface SemanticSymbol {
  name: string;
  kind: string;
  type: string;
  scope: string;
  line: number | null;
}
export interface Phase3Result {
  phase: 'parser' | 'semantic' | 'complete';
  status: 'ok' | 'syntax_error' | 'lexical_error' | 'semantic_error';
  parse: ParseResult;
  semantic: { status: 'ok' | 'semantic_error'; errors: SemanticDiagnostic[]; symbols: SemanticSymbol[] } | null;
  python: string | null;
}

export async function analyze(source: string): Promise<Phase3Result> {
  const response = await fetch('/api/phase3', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Phase 3 API HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`);
  }
  const raw: unknown = await response.json();
  if (
    !raw || typeof raw !== 'object' ||
    !('parse' in raw) || !('phase' in raw) || !('status' in raw)
  ) {
    throw new Error('API response must contain "phase", "status", and "parse" fields');
  }
  return raw as Phase3Result;
}
