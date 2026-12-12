import { useMemo, useState } from 'react';
import Editor from './Editor';
import { analyze } from '../api/phase3Api';
import type { Phase3Result } from '../api/phase3Api';
import { PARSE_EXAMPLES } from '../demo/parseExamples';

interface Props { code: string; setCode: (code: string) => void }

type OutputView = 'symbols' | 'diagnostics' | 'python';

export default function Phase3View({ code, setCode }: Props) {
  const [result, setResult] = useState<Phase3Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState('');
  const [outputView, setOutputView] = useState<OutputView>('symbols');

  async function run() {
    if (busy) return;
    setBusy(true);
    setApiError('');
    try {
      setResult(await analyze(code));
    } catch (error) {
      setResult(null);
      setApiError(`${(error as Error).message}. Is your Python server running on port 8000?`);
    } finally {
      setBusy(false);
    }
  }

  const errorLines = useMemo(
    () => new Set(result?.semantic?.errors.flatMap((error) => error.line ? [error.line] : []) ?? []),
    [result],
  );
  const parseErrorLine = result?.parse.error?.line;

  return (
    <>
      <div className="banner live">
        <b>PHASE 3</b> — Parser → Symbol Table and Type Checker → Python Code Generator via <code>POST /api/phase3</code>.
        Code is generated only when parsing and semantic checks succeed.
      </div>
      {apiError && <div className="banner err">⚠ {apiError}</div>}

      <main className="grid parseGrid">
        <Editor
          code={code}
          setCode={setCode}
          errorLines={new Set([...errorLines, ...(parseErrorLine ? [parseErrorLine] : [])])}
          disabled={busy}
          examples={PARSE_EXAMPLES}
        />
        <section className="panel parsePanel phase3Panel">
          <div className="panelTitle">
            <span className="ico">⚙</span>
            <div><h3>Semantic Analysis &amp; Code Generation</h3><small>Symbol Table · Type Checker · Python</small></div>
          </div>
          <div className="parseBar">
            <button className="start" onClick={run} disabled={busy}>▶ {busy ? 'Analyzing…' : 'Analyze & Generate'}</button>
            <div className="seg" role="group" aria-label="Phase 3 output">
              <button className={outputView === 'symbols' ? 'sel' : ''} onClick={() => setOutputView('symbols')}>Symbol Table</button>
              <button className={outputView === 'diagnostics' ? 'sel' : ''} onClick={() => setOutputView('diagnostics')}>Diagnostics</button>
              <button className={outputView === 'python' ? 'sel' : ''} onClick={() => setOutputView('python')}>Generated Python</button>
            </div>
          </div>

          {!result && !apiError && <div className="parseResult wait">Run the pipeline to check declarations and types, then generate Python.</div>}
          {result?.status === 'ok' && (
            <div className="parseResult good" data-testid="phase3-status">
              <i>✓</i><b>All phases successful</b>
              <small>{result.semantic?.symbols.length ?? 0} symbols · {result.parse.trace.length} parser steps</small>
            </div>
          )}
          {result?.status === 'semantic_error' && (
            <div className="parseResult bad" data-testid="phase3-status">
              <i>!</i><div><b>Semantic errors — code generation stopped</b>
                <small>{result.semantic?.errors.length ?? 0} error(s)</small></div>
            </div>
          )}
          {(result?.status === 'syntax_error' || result?.status === 'lexical_error') && (
            <div className="parseResult bad" data-testid="phase3-status">
              <i>!</i><div><b>{result.status === 'syntax_error' ? 'Syntax error — later phases not started' : 'Lexical error — later phases not started'}</b>
                <div className="errMsg">{result.parse.message}</div>
              </div>
            </div>
          )}

          {result && outputView === 'symbols' && (
            <div className="tableWrap phase3Output">
              <table>
                <thead><tr><th>Name</th><th>Kind</th><th>Type</th><th>Scope</th><th>Line</th></tr></thead>
                <tbody>
                  {(result.semantic?.symbols ?? []).map((symbol, index) => (
                    <tr key={`${symbol.scope}-${symbol.name}-${index}`}>
                      <td className="mono">{symbol.name}</td><td>{symbol.kind}</td><td>{symbol.type}</td>
                      <td>{symbol.scope}</td><td>{symbol.line ?? '—'}</td>
                    </tr>
                  ))}
                  {!result.semantic?.symbols.length && <tr><td colSpan={5} className="empty">No symbols available; parsing may not have succeeded.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
          {result && outputView === 'diagnostics' && (
            <div className="tableWrap phase3Output">
              {result.semantic?.errors.length ? (
                <ul className="phase3Diagnostics">
                  {result.semantic.errors.map((error, index) => (
                    <li key={`${error.line}-${index}`}>
                      <b>{error.line ? `Line ${error.line}: ` : ''}</b>{error.message}
                    </li>
                  ))}
                </ul>
              ) : result.status === 'syntax_error' || result.status === 'lexical_error' ? (
                <div className="phase3Message">{result.parse.message}</div>
              ) : (
                <div className="empty">No semantic errors.</div>
              )}
            </div>
          )}
          {result && outputView === 'python' && (
            <pre className="phase3Code">{result.python ?? 'Python is generated only after parsing and semantic checks pass.'}</pre>
          )}
        </section>
      </main>
    </>
  );
}
