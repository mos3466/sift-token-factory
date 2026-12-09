// Tiny isometric toolkit. World axes: x runs down-right, y runs down-left, z is up.
export const OX = 230, OY = 170;
export type V3 = [number, number, number];
export const P = (x: number, y: number, z = 0): [number, number] => [OX + x - y, OY + (x + y) / 2 - z];
export const pts = (a: V3[]) => a.map(([x, y, z]) => P(x, y, z).join(',')).join(' ');

export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) =>
    Math.round(f <= 1 ? v * f : v + (255 - v) * (f - 1)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

interface BoxProps { x: number; y: number; z?: number; w: number; d: number; h: number; color: string; className?: string }
export function IsoBox({ x, y, z = 0, w, d, h, color, className }: BoxProps) {
  const T = z + h, stroke = shade(color, 0.62);
  const face = (p: V3[], f: number) => (
    <polygon points={pts(p)} fill={shade(color, f)} stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
  );
  return (
    <g className={className}>
      {face([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, T], [x, y + d, T]], 0.96)}
      {face([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, T], [x + w, y, T]], 0.78)}
      {face([[x, y, T], [x + w, y, T], [x + w, y + d, T], [x, y + d, T]], 1.12)}
    </g>
  );
}

/** Group transforms that lay a flat (u, v=-z) drawing onto a box face. */
export const planeY = (Y: number) => { const [a, b] = P(0, Y, 0); return `translate(${a} ${b}) matrix(1 .5 0 1 0 0)`; };
export const planeX = (X: number) => { const [a, b] = P(X, 0, 0); return `translate(${a} ${b}) matrix(-1 .5 0 1 0 0)`; };

export function Pipe({ path, color = '#4fd8c4' }: { path: V3[]; color?: string }) {
  const d = path.map((p, i) => `${i ? 'L' : 'M'}${P(...p).join(' ')}`).join(' ');
  const hi = path.map((p, i) => `${i ? 'L' : 'M'}${P(p[0], p[1], p[2] + 5).join(' ')}`).join(' ');
  const s = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <g>
      <path d={d} {...s} stroke="#e0609f" strokeWidth="26" />
      <path d={d} {...s} stroke={color} strokeWidth="19" />
      <path d={hi} {...s} stroke="#fff" strokeWidth="4" opacity=".55" />
    </g>
  );
}

export function Gear({ cx, cy, r, teeth = 10, color, rev = false, dur = 4 }:
  { cx: number; cy: number; r: number; teeth?: number; color: string; rev?: boolean; dur?: number }) {
  const p: string[] = [], s = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++)
    [[0, 0.8], [0.18, 1], [0.42, 1], [0.6, 0.8]].forEach(([k, m]) => {
      const a = i * s + k * s; p.push(`${cx + Math.cos(a) * r * m},${cy + Math.sin(a) * r * m}`);
    });
  return (
    <g className={`gear ${rev ? 'rev' : ''}`} style={{ animationDuration: `${dur}s` }}>
      <polygon points={p.join(' ')} fill={color} stroke={shade(color, 0.6)} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={cx} cy={cy} r={r * 0.38} fill={shade(color, 0.78)} />
      <circle cx={cx} cy={cy} r={r * 0.15} fill="#fff" />
    </g>
  );
}
