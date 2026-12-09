import { useEffect, useRef } from 'react';
import { CAT, ERROR_LABEL } from '../theme';
import type { Item, Phase, ScanError, ScanResult, ScanToken } from '../types';

export function TokensPanel({ rows }: { rows: ScanToken[] }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [rows.length]);
  return (
    <div className="panel tokensPanel">
      <div className="panelTitle"><span className="ico">▦</span><div><h3>Factory Output: Tokens</h3><small>&lt;TYPE, line, lexeme&gt;</small></div></div>
      <div className="tableWrap">
        <table>
          <thead><tr><th>#</th><th>Token Type</th><th>Line</th><th>Lexeme</th></tr></thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={i} className="rowIn">
                <td>{i + 1}</td>
                <td><span className="pill" style={{ background: CAT[t.type].color }}>{t.type}</span></td>
                <td>{t.line}</td><td className="mono">{t.lexeme}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="empty">No tokens yet — start the factory!</td></tr>}
          </tbody>
        </table>
        <div ref={end} />
      </div>
    </div>
  );
}

export function InventoryPanel({ names, result, total }: { names: Set<string>; result: ScanResult | null; total: number }) {
  const rows = (result?.symbolTable ?? []).filter((s) => names.has(s.name.toLowerCase()));
  return (
    <div className="panel">
      <div className="panelTitle"><span className="ico">📦</span><div><h3>Factory Inventory</h3><small>Symbol Table (Identifiers)</small></div></div>
      <div className="tableWrap short">
        <table>
          <thead><tr><th>Identifier</th><th>First Line</th></tr></thead>
          <tbody>
            {rows.map((s) => <tr key={s.name} className="rowIn"><td className="mono">{s.name}</td><td>{s.firstLine}</td></tr>)}
            {!rows.length && <tr><td colSpan={2} className="empty">Empty shelf</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="total"><span>Total Tokens</span><b key={total}>{total}</b></div>
    </div>
  );
}

export function QcPanel({ phase, errors, expected, result }: { phase: Phase; errors: ScanError[]; expected: number; result: ScanResult | null }) {
  const sorted = [...errors].sort((a, b) => a.line - b.line);
  const clean = phase === 'done' && expected === 0;
  return (
    <div className="panel qcPanel">
      <div className="panelTitle"><span className="ico">✔</span><div><h3>Quality Control</h3><small>Lexical Errors</small></div></div>
      {clean && <div className="okBox"><div className="okDot">✓</div>No lexical errors found!</div>}
      {!clean && !sorted.length && <div className="waitBox">{phase === 'running' || phase === 'starting' ? 'Inspecting boxes…' : 'Waiting for the first batch'}</div>}
      <ul className="errList">
        {sorted.map((e, i) => (
          <li key={i} className="rowIn"><b>Line {e.line}</b><span className="tag">{ERROR_LABEL[e.kind] ?? e.kind}</span>
            <code>{e.lexeme.length > 22 ? e.lexeme.slice(0, 22) + '…' : e.lexeme}</code>
            <em>{e.message}</em></li>
        ))}
      </ul>
      {result && <div className="srcNote">{result.source === 'demo' ? 'DEMO results — not from the real compiler' : 'Results from your Python scanner'}</div>}
    </div>
  );
}

type Raw = { kind: 'token'; token: ScanToken } | { kind: 'error'; error: ScanError };

export function itemsFrom(r: ScanResult): Item[] {
  const all: Raw[] = [
    ...r.tokens.map((token): Raw => ({ kind: 'token', token })),
    ...r.errors.map((error): Raw => ({ kind: 'error', error })),
  ];
  const key = (i: Raw) => (i.kind === 'token' ? i.token : i.error);
  all.sort((a, b) => key(a).line - key(b).line || (key(a).col ?? 1e6) - (key(b).col ?? 1e6));
  return all.map((x, id) => ({ ...x, id }));
}
