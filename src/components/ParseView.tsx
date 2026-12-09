import { useMemo, useState } from 'react';
import Editor from './Editor';
import { parse } from '../api/parseApi';
import type { ParseResult } from '../api/parseApi';
import { PARSE_EXAMPLES } from '../demo/parseExamples';

interface Props { code: string; setCode: (c: string) => void }

export default function ParseView({ code, setCode }: Props) {
  const [res, setRes] = useState<ParseResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState('');
  const [view, setView] = useState<'trace' | 'tree'>('trace');

  async function run() {
    if (busy) return;
    setBusy(true); setApiError('');
    try { setRes(await parse(code)); }
    catch (e) { setRes(null); setApiError(`${(e as Error).message}. Is your Python server running on port 8000?`); }
    setBusy(false);
  }

  const errorLines = useMemo(() => new Set(res?.error ? [res.error.line] : []), [res]);
  const treeRows = useMemo(() => (res?.treeText ? res.treeText.split('\n') : []), [res]);

  return (
    <>
      <div className="banner live">
        <b>PARSER</b> — Run Parser sends your code to <code>POST /api/parse</code>: the Python scanner makes the tokens, then the
        SLR(1) shift–reduce parser reads them. It stops at the first syntax error.
      </div>
      {apiError && <div className="banner err">⚠ {apiError}</div>}

      <main className="grid parseGrid">
        <Editor code={code} setCode={setCode} errorLines={errorLines} disabled={busy} examples={PARSE_EXAMPLES} />

        <section className="panel parsePanel">
          <div className="panelTitle">
            <span className="ico">🌳</span>
            <div><h3>Parser Workshop</h3><small>Shift–Reduce trace · Parse tree</small></div>
            {res && <span className="chip statsChip">{res.stats.productions} productions · {res.stats.states} states · {res.stats.conflicts} conflicts</span>}
          </div>

          <div className="parseBar">
            <button className="start" onClick={run} disabled={busy}>▶ {busy ? 'Parsing…' : 'Run Parser'}</button>
            <div className="seg" role="group" aria-label="Parser output">
              <button className={view === 'trace' ? 'sel' : ''} onClick={() => setView('trace')}>Shift–Reduce Trace</button>
              <button className={view === 'tree' ? 'sel' : ''} onClick={() => setView('tree')}>Parse Tree</button>
            </div>
          </div>

          {!res && !apiError && <div className="parseResult wait">Press <b>Run Parser</b> to analyse the program.</div>}
          {res?.status === 'ok' && <div className="parseResult good" data-testid="parse-status"><i>✓</i><b>Parsing successful</b><small>{res.trace.length} steps · {res.scan.totalTokens} tokens</small></div>}
          {res?.status === 'syntax_error' && res.error && (
            <div className="parseResult bad" data-testid="parse-status">
              <i>!</i><div><b>Syntax error — parsing stopped</b>
                <div className="errMsg">{res.error.message}</div>
                <small>Line {res.error.line} · found <code>{res.error.found}</code> · expected {res.error.expected.map((x) => <code key={x}>{x}</code>)}</small></div>
            </div>
          )}
          {res?.status === 'lexical_error' && <div className="parseResult warn" data-testid="parse-status"><i>!</i><div><b>Lexical errors found — parser not started</b><div className="errMsg">{res.message}</div></div></div>}

          {res && view === 'trace' && (
            <div className="tableWrap traceWrap">
              <table className="traceTable">
                <thead><tr><th>Step</th><th>Stack</th><th>Input</th><th>Action</th></tr></thead>
                <tbody>
                  {res.trace.map((r) => (
                    <tr key={r.step} className={r.action === 'Error' ? 'errRow' : r.action === 'Accept' ? 'okRow' : ''}>
                      <td>{r.step}</td>
                      <td className="mono stk" title={r.stack}>{r.stack.length > 64 ? '… ' + r.stack.slice(r.stack.indexOf(' ', r.stack.length - 62) + 1) : r.stack}</td>
                      <td className="mono inp" title={r.input}>{r.input}</td>
                      <td className="mono act" title={r.action}>{r.action}</td>
                    </tr>
                  ))}
                  {!res.trace.length && <tr><td colSpan={4} className="empty">No trace — the parser did not start.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {res && view === 'tree' && (
            <div className="tableWrap treeWrap" data-testid="parse-tree">
              {treeRows.map((line, i) => {
                const depth = line.length - line.trimStart().length;
                const text = line.trim(); const leaf = text.includes(': ') || text === 'ε';
                return <div key={i} className={`treeRow ${leaf ? 'leaf' : ''}`} style={{ paddingLeft: 8 + (depth / 2) * 16 }}>{text}</div>;
              })}
              {!treeRows.length && <div className="empty">No parse tree — the program was not accepted.</div>}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
