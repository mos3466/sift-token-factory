import { useEffect, useRef, useState } from 'react';
import { IsoBox, Gear, Pipe, P, pts, planeX, planeY, shade, OX, OY } from './iso';
import { CAT } from '../theme';
import { TOKEN_TYPES } from '../types';
import type { Item } from '../types';

const BELT_Y = 135, BELT_Z = 30, SPEED = 0.38, QC_X = 948;
const binX = (i: number) => 205 + i * 112;
export type QcState = 'idle' | 'ok' | 'alarm';

interface Props {
  items: Item[]; running: boolean; on: boolean; starting: boolean; runKey: number; skip: boolean;
  qc: QcState; qcPulse: number; lastError: string; binCounts: number[];
  onSpawn: (i: Item) => void; onLand: (i: Item) => void; onFinish: () => void;
}
interface Fly { item: Item; t0: number; phase: 'emerge' | 'belt' | 'drop' | 'sink'; tp: number; tx: number; bin: number;
  wx: number; wy: number; wz: number; s: number; op: number; landed: boolean }

const place = (f: Fly) => `translate(${f.wx - f.wy} ${(f.wx + f.wy) / 2 - f.wz}) scale(${f.s})`;
const easeBack = (k: number) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;

function TokenBox({ item }: { item: Item }) {
  const err = item.kind === 'error';
  const lex = err ? item.error.lexeme : item.token.lexeme;
  const color = err ? '#ff4f6d' : CAT[(item as Extract<Item, { kind: 'token' }>).token.type].color;
  const label = lex.length > 9 ? lex.slice(0, 8) + '…' : lex;
  const w = label.length * 6.3 + 14;
  return (
    <>
      <IsoBox x={-13} y={-13} w={26} d={26} h={26} color={color} />
      {err && <text x={OX} y={OY - 21} textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">!</text>}
      <rect x={OX - w / 2} y={OY - 56} width={w} height={17} rx={8.5} fill="#fffaf0" stroke={shade(color, 0.7)} strokeWidth="1.5" />
      <text x={OX} y={OY - 44} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#5b3a63" fontFamily="JetBrains Mono, monospace">{label}</text>
    </>
  );
}

export default function FactoryScene(p: Props) {
  const [flying, setFlying] = useState<Fly[]>([]);
  const [push, setPush] = useState<boolean[]>(Array(6).fill(false));
  const els = useRef(new Map<number, SVGGElement>());
  const cb = useRef(p); cb.current = p;
  const skipRef = useRef(p.skip); skipRef.current = p.skip;

  useEffect(() => {
    if (!p.running) return;
    const q = p.items, fl: Fly[] = [];
    let next = 0, lastSpawn = -1e9, prev = performance.now(), raf = 0;
    const interval = Math.min(380, Math.max(170, 6500 / Math.max(q.length, 1)));
    setFlying([]);

    const land = (f: Fly) => { if (!f.landed) { f.landed = true; cb.current.onLand(f.item); } };
    const kick = (i: number) => {
      setPush((a) => a.map((v, j) => (j === i ? true : v)));
      setTimeout(() => setPush((a) => a.map((v, j) => (j === i ? false : v))), 420);
    };

    const frame = (now: number) => {
      const dt = Math.min(now - prev, 50); prev = now;
      if (skipRef.current) {
        fl.forEach(land);
        while (next < q.length) { const it = q[next++]; cb.current.onSpawn(it); cb.current.onLand(it); }
        fl.length = 0; setFlying([]); cb.current.onFinish(); return;
      }
      let changed = false;
      if (next < q.length && now - lastSpawn >= interval) {
        const it = q[next++]; lastSpawn = now;
        const bin = it.kind === 'token' ? TOKEN_TYPES.indexOf(it.token.type) : -1;
        fl.push({ item: it, t0: now, phase: 'emerge', tp: now, bin, tx: bin >= 0 ? binX(bin) + 40 : QC_X - 6,
          wx: 128, wy: BELT_Y, wz: BELT_Z, s: 0, op: 1, landed: false });
        cb.current.onSpawn(it); changed = true;
      }
      for (const f of fl) {
        const e = now - f.t0;
        if (f.phase === 'emerge') {
          const k = Math.min(e / 350, 1); f.wx = 128 + k * 14; f.s = easeBack(k);
          if (k >= 1) f.phase = 'belt';
        } else if (f.phase === 'belt') {
          f.wx += SPEED * dt; f.s = 1;
          if (f.wx >= f.tx) {
            f.wx = f.tx; f.tp = now;
            if (f.bin < 0) { f.phase = 'sink'; land(f); } else { f.phase = 'drop'; kick(f.bin); }
          }
        } else if (f.phase === 'drop') {
          const k = Math.min((now - f.tp) / 380, 1);
          f.wy = BELT_Y + k * 80; f.wz = BELT_Z + Math.sin(Math.PI * k) * 16 - k * 4;
          if (k >= 1) { f.phase = 'sink'; f.tp = now; land(f); }
        } else {
          const k = Math.min((now - f.tp) / 300, 1);
          f.s = 1 - k; f.op = 1 - k * k; if (f.bin < 0) f.wx += 0.05 * dt;
        }
        const el = els.current.get(f.item.id);
        if (el) { el.setAttribute('transform', place(f)); el.setAttribute('opacity', String(f.op)); }
      }
      for (let i = fl.length - 1; i >= 0; i--)
        if (fl[i].phase === 'sink' && now - fl[i].tp >= 300) { fl.splice(i, 1); changed = true; }
      if (changed) setFlying([...fl]);
      if (next >= q.length && fl.length === 0) { cb.current.onFinish(); return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.running, p.runKey]);

  const beltTop = pts([[120, 105, BELT_Z], [960, 105, BELT_Z], [960, 165, BELT_Z], [120, 165, BELT_Z]]);
  const lamp = p.qc === 'ok' ? '#3ddc84' : p.qc === 'alarm' ? '#ff4d6d' : '#ffd35c';
  const cls = `scene ${p.on ? 'on' : ''} ${p.starting ? 'starting' : ''}`;

  return (
    <svg className={cls} viewBox="0 0 1200 840" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Isometric token factory">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd6ea" /><stop offset="1" stopColor="#fff1c9" /></linearGradient>
        <linearGradient id="wallg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb3d4" /><stop offset="1" stopColor="#ff93c3" /></linearGradient>
        <pattern id="tile" width="60" height="60" patternUnits="userSpaceOnUse">
          <rect width="60" height="60" fill="#b9ecda" /><rect width="30" height="30" fill="#cdf5e8" /><rect x="30" y="30" width="30" height="30" fill="#cdf5e8" />
        </pattern>
        <clipPath id="beltClip"><polygon points={beltTop} /></clipPath>
        <radialGradient id="glowg"><stop offset="0" stopColor="#fff6a8" stopOpacity="1" /><stop offset="1" stopColor="#fff6a8" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1200" height="840" fill="url(#sky)" />

      {/* floor */}
      <g transform={`translate(${OX} ${OY}) matrix(1 .5 -1 .5 0 0)`}><rect x={-300} y={0} width={1700} height={1000} fill="url(#tile)" /></g>

      {/* back wall (plane y=0) */}
      <g transform={planeY(0)}>
        <rect x={-300} y={-560} width={1700} height={560} fill="url(#wallg)" />
        <rect x={-300} y={-55} width={1700} height={55} fill="#6fe0c8" />
        <rect x={-300} y={-62} width={1700} height={9} fill="#ffd35c" />
        {[430, 650, 870].map((u) => (
          <g key={u}>
            <path d={`M${u - 6},-84 V-150 A56,56 0 0 1 ${u + 106},-150 V-84 Z`} fill="#ffe27a" />
            <path d={`M${u},-90 V-150 A50,50 0 0 1 ${u + 100},-150 V-90 Z`} fill="#bff3ff" stroke="#fff" strokeWidth="3" />
            <path d={`M${u + 50},-90 V-200 M${u},-135 H${u + 100}`} stroke="#fff" strokeWidth="4" />
          </g>
        ))}
        {[200, 560, 780].map((u) => (<g key={u}><circle cx={u} cy={-205} r={34} fill="url(#glowg)" /><circle cx={u} cy={-205} r={9} fill="#fff6a8" stroke="#e8b83a" strokeWidth="2" /></g>))}
      </g>

      {/* pipes */}
      <Pipe path={[[-300, 14, 168], [1400, 14, 168]]} />
      <Pipe path={[[60, 135, 175], [60, 135, 215], [60, 14, 215], [330, 14, 215], [330, 14, 168]]} color="#7be9d0" />
      <Pipe path={[[995, 14, 168], [995, 135, 168], [995, 135, 118]]} />

      {/* decor */}
      <IsoBox x={10} y={250} w={50} d={50} h={40} color="#ffd35c" />
      <IsoBox x={62} y={262} w={44} d={44} h={30} color="#ff8fbe" />
      <g>
        <IsoBox x={170} y={330} w={80} d={80} h={30} color="#fff0dc" />
        <IsoBox x={182} y={342} z={30} w={56} d={56} h={28} color="#ff8fbe" />
        <path d={`M${P(210, 370, 58)[0] - 22},${P(210, 370, 58)[1]} L${P(210, 370, 58)[0]},${P(210, 370, 118)[1]} L${P(210, 370, 58)[0] + 22},${P(210, 370, 58)[1]} Z`} fill="#ff9cc8" stroke="#c9487f" strokeWidth="1.5" strokeLinejoin="round" />
      </g>
      <IsoBox x={640} y={340} w={80} d={80} h={26} color="#ffd35c" />
      {[[0, 0, '#ff7eb6'], [14, 6, '#fff'], [-14, 8, '#6fe0c8'], [4, -8, '#ffcf4a'], [-8, -3, '#b69cf5']].map(([dx, dy, c], i) => {
        const [cx, cy] = P(680, 380, 30); return <circle key={i} cx={cx + (dx as number)} cy={cy + (dy as number)} r={9} fill={c as string} stroke="#0002" />;
      })}

      {/* belt */}
      <IsoBox x={120} y={108} w={840} d={54} h={22} color="#ff8fbe" />
      <IsoBox x={120} y={105} z={22} w={840} d={60} h={8} color="#7fe6d2" />
      <g clipPath="url(#beltClip)">
        <g className="stripes">
          {Array.from({ length: 24 }, (_, k) => {
            const x = 80 + k * 40, a = P(x, 105, BELT_Z), b = P(x, 165, BELT_Z);
            return <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={k % 2 ? '#ffd35c' : '#ff8fbe'} strokeWidth="6" opacity=".85" />;
          })}
        </g>
      </g>
      <IsoBox x={120} y={100} z={30} w={840} d={5} h={10} color="#ffd35c" />

      {/* scanner machine */}
      <g className="scanner">
        <IsoBox x={0} y={60} w={120} d={150} h={110} color="#ff8fbe" />
        <g transform={planeY(210)}>
          <rect x={16} y={-92} width={88} height={64} rx={8} fill="#fff4c2" stroke="#c9487f" strokeWidth="2" />
          <rect x={16} y={-92} width={88} height={64} rx={8} className="glow" fill="#fff08a" />
          <Gear cx={42} cy={-58} r={22} color="#ffcf4a" dur={3.2} />
          <Gear cx={80} cy={-46} r={15} color="#6fe0c8" rev dur={2.4} />
          <Gear cx={74} cy={-74} r={10} color="#ff7eb6" dur={1.8} />
          <rect x={8} y={-108} width={104} height={14} rx={7} fill="#fff6e3" stroke="#c9487f" strokeWidth="1.5" />
          <text x={60} y={-98} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#8a3d6f">SCANNER MACHINE</text>
        </g>
        <g transform={planeX(120)}>
          <rect x={112} y={-62} width={48} height={32} rx={6} fill="#2a8c8f" stroke="#17585c" strokeWidth="2" />
          {[0, 1, 2].map((i) => <circle key={i} className="blinker" style={{ animationDelay: `${i * 0.2}s` }} cx={122 + i * 12} cy={-48} r={3.5} fill="#ffd35c" />)}
        </g>
        <IsoBox x={15} y={85} z={110} w={90} d={100} h={40} color="#5fd9c4" />
        <IsoBox x={35} y={105} z={150} w={50} d={60} h={16} color="#ffd35c" />
        <IsoBox x={92} y={75} z={150} w={14} d={14} h={36} color="#ffd35c" />
        <g className="steam">
          {[0, 1, 2].map((i) => { const [sx, sy] = P(99, 82, 190); return <circle key={i} cx={sx} cy={sy} r={8 + i * 2} fill="#fff" style={{ animationDelay: `${i * 0.7}s` }} />; })}
        </g>
        {(() => { const [sx, sy] = P(60, 135, 178); return (
          <g><circle className="siren-glow" cx={sx} cy={sy} r={34} fill="url(#glowg)" /><circle cx={sx} cy={sy} r={11} fill="#ff9a3c" stroke="#a8500f" strokeWidth="2" /><rect x={sx - 14} y={sy + 6} width={28} height={7} rx={3} fill="#ffd35c" stroke="#b58a1f" /></g>); })()}
      </g>

      {/* bins */}
      {TOKEN_TYPES.map((t, i) => {
        const x = binX(i), c = CAT[t].color; const [bx, by] = P(x + 40, 213, 78);
        return (
          <g key={t}>
            <g className={`pusher ${push[i] ? 'on' : ''}`}><IsoBox x={x + 28} y={90} z={30} w={24} d={14} h={20} color="#ff8fbe" /></g>
            <IsoBox x={x} y={178} w={80} d={70} h={28} color={c} />
            <polygon points={pts([[x + 8, 186, 28], [x + 72, 186, 28], [x + 72, 240, 28], [x + 8, 240, 28]])} fill={shade(c, 0.45)} stroke={shade(c, 0.55)} strokeWidth="1.5" />
            <g transform={planeY(248)}>
              <text x={x + 40} y={-9} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#fff" stroke={shade(c, 0.5)} strokeWidth="2.5" paintOrder="stroke" fontFamily="Fredoka, sans-serif">{t}</text>
            </g>
            <g key={p.binCounts[i]} className={`badge ${p.binCounts[i] ? 'pop' : ''}`}>
              <ellipse cx={bx} cy={by} rx={22} ry={19} fill="#fffaf0" stroke={shade(c, 0.7)} strokeWidth="3" />
              <text x={bx} y={by - 3} textAnchor="middle" fontSize="9" fontWeight="700" fill={shade(c, 0.6)}>{CAT[t].glyph}</text>
              <text x={bx} y={by + 11} textAnchor="middle" fontSize="14" fontWeight="700" fill="#5b3a63">{p.binCounts[i]}</text>
            </g>
          </g>
        );
      })}

      {/* quality control */}
      <g key={p.qcPulse} className={`qc ${p.qcPulse ? 'hit' : ''}`}>
        <IsoBox x={950} y={75} w={90} d={120} h={110} color="#7fe6d2" />
        <IsoBox x={962} y={90} z={110} w={66} d={90} h={26} color="#ff8fbe" />
        <g transform={planeY(195)}>
          <rect x={962} y={-95} width={66} height={46} rx={8} fill="#fff6e3" stroke="#2bb3a0" strokeWidth="2.5" />
          <text x={995} y={-71} textAnchor="middle" fontSize="12" fontWeight="700" fill="#5b3a63">QC</text>
          <circle cx={995} cy={-58} r={7} fill={lamp} stroke="#fff" strokeWidth="2" />
        </g>
        {(() => { const [sx, sy] = P(995, 135, 140); return (
          <g><circle className={p.qc === 'alarm' ? 'siren-glow alarm-on' : 'qc-glow'} cx={sx} cy={sy} r={36} fill={lamp} opacity=".35" /><circle cx={sx} cy={sy} r={11} fill={lamp} stroke="#fff" strokeWidth="2.5" /></g>); })()}
        {p.qcPulse > 0 && p.lastError && (() => { const [sx, sy] = P(995, 135, 215); return (
          <g className="bubble"><rect x={sx - 62} y={sy - 18} width={124} height={26} rx={13} fill="#ff4f6d" /><text x={sx} y={sy} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#fff">{p.lastError}</text></g>); })()}
      </g>

      {/* tokens in flight */}
      {flying.map((f) => (
        <g key={f.item.id} transform={place(f)}
          ref={(el) => { if (el) els.current.set(f.item.id, el); else els.current.delete(f.item.id); }}>
          <TokenBox item={f.item} />
        </g>
      ))}
    </svg>
  );
}
