export type TokenType = 'KEYWORD' | 'IDENTIFIER' | 'NUMBER' | 'TEXT' | 'OPERATOR' | 'DELIMITER';
export const TOKEN_TYPES: TokenType[] = ['KEYWORD', 'IDENTIFIER', 'NUMBER', 'TEXT', 'OPERATOR', 'DELIMITER'];

export interface ScanToken { type: TokenType; line: number; lexeme: string; col?: number }
/** kind: UNKNOWN_SYMBOL | UNCLOSED_STRING | MALFORMED_NUMBER | LONG_IDENTIFIER */
export interface ScanError { kind: string; line: number; lexeme: string; message: string; col?: number }
export interface SymbolEntry { name: string; firstLine: number }

/** The response contract for POST /api/scan (see README). */
export interface ScanResult {
  source: 'demo' | 'api';
  totalTokens: number;
  tokens: ScanToken[];
  symbolTable: SymbolEntry[];
  errors: ScanError[];
}

/** One thing that travels on the belt: a good token or a defective one (lexical error). */
export type Item =
  | { id: number; kind: 'token'; token: ScanToken }
  | { id: number; kind: 'error'; error: ScanError };

export type Phase = 'idle' | 'scanning' | 'starting' | 'running' | 'done';
export type Mode = 'demo' | 'live';
