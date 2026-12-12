import { useCallback, useMemo, useState } from 'react';
import FactoryScene, { QcState } from './scene/FactoryScene';
import Editor from './components/Editor';
import ParseView from './components/ParseView';
import Phase3View from './components/Phase3View';
import { TokensPanel, InventoryPanel, QcPanel, itemsFrom } from './components/Panels';
import { scan } from './api/scanApi';
import { sfx } from './audio/sfx';
import { EXAMPLES } from './demo/examples';
import { TOKEN_TYPES } from './types';
import type { Item, Mode, Phase, ScanResult } from './types';

const STATUS: Record<Phase, string> = {
  idle: 'Factory idle — write some Sift and press Start.',
  scanning: 'Sending code to the scanner…',
  starting: 'Warming up the machines…',
  running: 'Scanning! Tokens are rolling out…',
  done: 'Shift complete.',
};

export default function App() {
  const [code, setCode] = useState(EXAMPLES[0].code);
  const [mode, setMode] = useState<Mode>('demo');
  const [muted, setMuted] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [emitted, setEmitted] = useState<Item[]>([]);
  const [landed, setLanded] = useState<Item[]>([]);
  const [runKey, setRunKey] = useState(0);
  const [skip, setSkip] = useState(false);
  const [apiError, setApiError] = useState('');
  const [spec, setSpec] = useState(false);
  const [tab, setTab] = useState<'scan' | 'parse' | 'phase3'>('scan');

  const busy = phase === 'scanning' || phase === 'starting' || phase === 'running';

  async function start() {
    if (busy) return;
    sfx.init(); setApiError(''); setPhase('scanning');
    let res: ScanResult;
    try { res = await scan(code, mode); }
    catch (e) {
      setApiError(`${(e as Error).message}. Is your Python server running on port 8000?`);
      setPhase('idle'); sfx.error(); return;
    }
    setResult(res); setItems(itemsFrom(res)); setEmitted([]); setLanded([]); setSkip(false);
    setRunKey((k) => k + 1); setPhase('starting'); sfx.startup();
    setTimeout(() => { setPhase('running'); sfx.beltStart(); }, 1200);
  }

  const onSpawn = useCallback((i: Item) => { setEmitted((a) => [...a, i]); sfx.pop(); }, []);
  const onLand = useCallback((i: Item) => {
    setLanded((a) => [...a, i]);
    if (i.kind === 'error') sfx.error(); else sfx.sort(TOKEN_TYPES.indexOf(i.token.type));
  }, []);
  const onFinish = useCallback(() => { sfx.beltStop(); setPhase('done'); }, []);

  const tokenRows = emitted.flatMap((i) => (i.kind === 'token' ? [i.token] : []));
  const landedErrors = landed.flatMap((i) => (i.kind === 'error' ? [i.error] : []));
  const expectedErrors = result?.errors.length ?? 0;
  const binCounts = useMemo(() => TOKEN_TYPES.map((t) => landed.filter((i) => i.kind === 'token' && i.token.type === t).length), [landed]);
  const names = useMemo(() => new Set(tokenRows.filter((t) => t.type === 'IDENTIFIER').map((t) => t.lexeme.toLowerCase())), [tokenRows.length]);
  const errorLines = useMemo(() => new Set(landedErrors.map((e) => e.line)), [landedErrors.length]);
  const qc: QcState = phase === 'done' ? (expectedErrors ? 'alarm' : 'ok') : landedErrors.length ? 'alarm' : 'idle';
  const lastErr = landedErrors.length ? `⚠ Line ${landedErrors[landedErrors.length - 1].line}` : '';

  function toggleMute() { sfx.init(); sfx.setMuted(!muted); setMuted(!muted); }

  return (
    <div className="app">
      <header className="top">
        <div className="logo"><b>SIFT</b><span>The Token Factory</span></div>
        <div className="plaque">Where Code Becomes Tokens.</div>
        <div className="spacer" />
        <div className="seg" role="group" aria-label="Scanner source">
          <button className={mode === 'demo' ? 'sel' : ''} disabled={busy} onClick={() => setMode('demo')}>DEMO</button>
          <button className={mode === 'live' ? 'sel' : ''} disabled={busy} onClick={() => setMode('live')}>LIVE API</button>
        </div>
        <button className="round" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}>{muted ? '🔇' : '🔊'}</button>
        <button className="round" onClick={() => setSpec(true)} aria-label="Language spec" title="Language spec">📘</button>
        <div className="chip phaseChip">
          {tab === 'scan' ? 'Phase 1 • Scanner' : tab === 'parse' ? 'Phase 2 • Parser' : 'Phase 3 • Semantics & Codegen'}
        </div>
      </header>

      <nav className="tabs" role="tablist" aria-label="Compiler phase">
        <button role="tab" aria-selected={tab === 'scan'} className={tab === 'scan' ? 'sel' : ''} onClick={() => setTab('scan')}>🏭 Scan</button>
        <button role="tab" aria-selected={tab === 'parse'} className={tab === 'parse' ? 'sel' : ''} onClick={() => setTab('parse')}>🌳 Parse</button>
        <button role="tab" aria-selected={tab === 'phase3'} className={tab === 'phase3' ? 'sel' : ''} onClick={() => setTab('phase3')}>⚙ Phase 3</button>
      </nav>

      <div className="scanTab" style={{ display: tab === 'scan' ? 'block' : 'none' }}>
      <div className={`banner ${mode}`}>
        {mode === 'demo'
          ? <><b>DEMO MODE</b> — tokens come from a rough in-browser stand-in, <u>not</u> your compiler. Switch to LIVE API once your Python scanner serves POST /api/scan.</>
          : <><b>LIVE API</b> — results come from POST /api/scan (your Python scanner).</>}
      </div>
      {apiError && <div className="banner err">⚠ {apiError}</div>}

      <main className="grid">
        <Editor code={code} setCode={setCode} errorLines={errorLines} disabled={busy} />

        <section className="stage panel">
          <div className="plaque belt">Token Sorting Belt</div>
          <FactoryScene items={items} running={phase === 'running'} on={phase === 'starting' || phase === 'running'}
            starting={phase === 'starting'} runKey={runKey} skip={skip} qc={qc} qcPulse={landedErrors.length}
            lastError={lastErr} binCounts={binCounts} onSpawn={onSpawn} onLand={onLand} onFinish={onFinish} />
          {mode === 'demo' && <div className="demoStamp">DEMO MODE</div>}
          <div className="stageBar">
            <button className="start" onClick={start} disabled={busy}>▶ {phase === 'done' ? 'Run Again' : 'Start Factory'}</button>
            {phase === 'running' && <button className="skip" onClick={() => setSkip(true)}>⏭ Skip</button>}
            <span className="status">{STATUS[phase]}</span>
          </div>
          {phase === 'done' && (
            <div className={`done ${expectedErrors ? 'warn' : 'good'}`}>
              <i>{expectedErrors ? '!' : '✓'}</i>
              <div><b>{expectedErrors ? 'Scan finished' : 'Scan complete'}</b>
                <small>{result?.totalTokens} tokens · {expectedErrors ? `${expectedErrors} lexical error${expectedErrors > 1 ? 's' : ''}` : 'no lexical errors'}</small></div>
            </div>
          )}
          {phase === 'done' && !expectedErrors && Array.from({ length: 22 }, (_, i) => (
            <span key={i} className="confetti" style={{ left: `${10 + (i * 37) % 80}%`, animationDelay: `${(i % 7) * 0.08}s`, background: ['#ff7eb6', '#ffd35c', '#5fd9c4', '#b69cf5'][i % 4] }} />
          ))}
        </section>
      </main>

      <section className="bottom">
        <TokensPanel rows={tokenRows} />
        <InventoryPanel names={names} result={result} total={tokenRows.length} />
        <QcPanel phase={phase} errors={landedErrors} expected={expectedErrors} result={result} />
      </section>
      </div>

      {tab === 'parse' && <ParseView code={code} setCode={setCode} />}
      {tab === 'phase3' && <Phase3View code={code} setCode={setCode} />}

      {spec && (
        <div className="modal" onClick={() => setSpec(false)}>
          <div className="panel specBox" onClick={(e) => e.stopPropagation()}>
            <h3>Sift token rules (Phase 1)</h3>
            <table><tbody>
              <tr><td>Identifier</td><td>letter, then letters/digits/_ · max 16 · lowercase</td></tr>
              <tr><td>Keyword</td><td>22 reserved words (checked after an identifier match)</td></tr>
              <tr><td>Number</td><td>1–10 digits, optional decimal part</td></tr>
              <tr><td>Text</td><td>"…" on one line</td></tr>
              <tr><td>Operators</td><td>= + - * / == != &lt; &gt; &lt;= &gt;=</td></tr>
              <tr><td>Delimiters</td><td>( ) , .</td></tr>
              <tr><td>Comment</td><td># to end of line (skipped)</td></tr>
            </tbody></table>
            <p>Lexical errors: unknown symbol · unclosed string · malformed number · identifier &gt; 16 chars.</p>
            <button className="start" onClick={() => setSpec(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
