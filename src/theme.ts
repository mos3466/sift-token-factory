import type { TokenType } from './types';

export const CAT: Record<TokenType, { label: string; color: string; glyph: string }> = {
  KEYWORD:    { label: 'KEYWORD',    color: '#ff7eb6', glyph: 'Kw' },
  IDENTIFIER: { label: 'IDENTIFIER', color: '#5fd9a8', glyph: 'Id' },
  NUMBER:     { label: 'NUMBER',     color: '#ffcf4a', glyph: '123' },
  TEXT:       { label: 'TEXT',       color: '#ff9a7a', glyph: '“ ”' },
  OPERATOR:   { label: 'OPERATOR',   color: '#4fc8e0', glyph: '+−' },
  DELIMITER:  { label: 'DELIMITER',  color: '#b69cf5', glyph: '( )' },
};

export const ERROR_LABEL: Record<string, string> = {
  UNKNOWN_SYMBOL: 'Unknown symbol',
  UNCLOSED_STRING: 'Unclosed string',
  MALFORMED_NUMBER: 'Malformed number',
  LONG_IDENTIFIER: 'Identifier too long',
};
