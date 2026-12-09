/** Original synthesized sound effects (Web Audio, no files). Nothing plays until init() is called from a click. */
class Sfx {
  private ctx?: AudioContext;
  private master?: GainNode;
  private hum?: { nodes: OscillatorNode[]; timer: number };
  muted = false;

  init() {
    if (!this.ctx) {
      const C = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new C();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }
  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  startup() { this.tone(60, 1.0, 'sawtooth', 0.22, 0, 260); this.tone(45, 0.2, 'square', 0.3); this.tone(880, 0.12, 'sine', 0.15, 0.9); }
  beltStart() {
    if (!this.ctx || !this.master || this.hum) return;
    const g = this.ctx.createGain(); g.gain.value = 0.05;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const a = this.ctx.createOscillator(), b = this.ctx.createOscillator();
    a.type = 'triangle'; a.frequency.value = 52; b.type = 'sawtooth'; b.frequency.value = 78;
    a.connect(f); b.connect(f); f.connect(g); g.connect(this.master); a.start(); b.start();
    const timer = window.setInterval(() => this.tone(1400, 0.015, 'square', 0.025), 150);
    this.hum = { nodes: [a, b], timer };
  }
  beltStop() {
    if (!this.hum) return;
    this.hum.nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } });
    clearInterval(this.hum.timer); this.hum = undefined;
  }
  pop() { this.tone(650, 0.05, 'sine', 0.08, 0, 1000); }
  sort(i: number) { this.tone(520 + i * 70, 0.14, 'sine', 0.22, 0, 220 + i * 40); }
  error() { this.tone(190, 0.16, 'square', 0.2); this.tone(140, 0.22, 'square', 0.2, 0.18); }
  success() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.25, i * 0.12)); }
}
export const sfx = new Sfx();
