import { useRef } from 'react';
import { EXAMPLES } from '../demo/examples';

const KEYWORDS = new Set([
  'analysis', 'end', 'load', 'from', 'with', 'let', 'keep', 'where', 'sort', 'by',
  'asc', 'desc', 'show', 'plot', 'bar', 'line', 'if', 'then', 'otherwise', 'done',
  'number', 'text',
]);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Cosmetic colouring only. This is NOT the scanner.
function highlight(src: string) {
  const re = /(#.*)|("[^"\n]*"?)|(\d[\w.]*)|([A-Za-z][A-Za-z0-9_]*)/g;
  let out = '', last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : KEYWORDS.has(m[0].toLowerCase()) ? 'k' : '';
    out += cls ? `<span class="${cls}">${esc(m[0])}</span>` : esc(m[0]);
    last = re.lastIndex;
  }
  return out + esc(src.slice(last)) + '\n';
}

interface Props { code: string; setCode: (c: string) => void; errorLines: Set<number>; disabled: boolean; examples?: { name: string; code: string }[] }

export default function Editor({ code, setCode, errorLines, disabled, examples = EXAMPLES }: Props) {
  const gutter = useRef<HTMLDivElement>(null), hl = useRef<HTMLPreElement>(null);
  const n = code.split('\n').length;
  return (
    <div className="panel editorPanel">
      <div className="panelTitle"><span className="ico">⌨</span><div><h3>Code Input Station</h3><small>Write your Sift program here…</small></div></div>
      <div className="examples">
        {examples.map((e) => <button key={e.name} className="chip" disabled={disabled} onClick={() => setCode(e.code)}>{e.name}</button>)}
        <button className="chip ghost" disabled={disabled} onClick={() => setCode('')}>🗑 Clear</button>
      </div>
      <div className="editor">
        <div className="gutter" ref={gutter}>{Array.from({ length: n }, (_, i) => <div key={i} className={errorLines.has(i + 1) ? 'bad' : ''}>{i + 1}</div>)}</div>
        <div className="codeWrap">
          <pre className="hl" ref={hl} aria-hidden dangerouslySetInnerHTML={{ __html: highlight(code) }} />
          <textarea value={code} spellCheck={false} wrap="off" disabled={disabled} aria-label="Sift code editor"
            onChange={(e) => setCode(e.target.value)}
            onScroll={(e) => {
              const t = e.currentTarget;
              if (hl.current) { hl.current.scrollTop = t.scrollTop; hl.current.scrollLeft = t.scrollLeft; }
              if (gutter.current) gutter.current.scrollTop = t.scrollTop;
            }} />
        </div>
      </div>
    </div>
  );
}
