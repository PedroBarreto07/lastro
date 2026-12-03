/**
 * Sons sintetizados em tempo real com a Web Audio API — nenhum arquivo externo.
 * O AudioContext só é criado após um gesto do usuário (política de autoplay).
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = false;

function getCtx(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  const AC =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.3;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function envelope(gain: GainNode, t: number, attack: number, peak: number, release: number) {
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
}

function tone(
  freq: number,
  opts: { type?: OscillatorType; dur?: number; peak?: number; delay?: number; glideTo?: number } = {},
) {
  const c = getCtx();
  if (!c || !master) return;
  const t = c.currentTime + (opts.delay ?? 0);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (opts.glideTo) osc.frequency.exponentialRampToValueAtTime(opts.glideTo, t + (opts.dur ?? 0.2));
  envelope(gain, t, 0.006, opts.peak ?? 0.25, opts.dur ?? 0.2);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + (opts.dur ?? 0.2) + 0.05);
}

export interface ChargeHandle {
  setProgress(p: number): void;
  stop(completed?: boolean): void;
}

export const sound = {
  setEnabled(value: boolean) {
    enabled = value;
    if (value) getCtx();
  },

  /** clique tátil curto */
  tick() {
    tone(1500, { type: 'triangle', dur: 0.04, peak: 0.1 });
  },

  /** tom que sobe enquanto o botão de confirmação é segurado */
  charge(): ChargeHandle {
    const c = getCtx();
    if (!c || !master) return { setProgress() {}, stop() {} };
    const osc = c.createOscillator();
    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.value = 220;
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.1, c.currentTime + 0.08);
    osc.connect(filter).connect(gain).connect(master);
    osc.start();
    return {
      setProgress(p) {
        osc.frequency.setTargetAtTime(220 + p * 440, c.currentTime, 0.04);
        filter.frequency.setTargetAtTime(900 + p * 2600, c.currentTime, 0.04);
      },
      stop(completed) {
        const t = c.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setTargetAtTime(0.0001, t, completed ? 0.02 : 0.07);
        osc.stop(t + 0.4);
      },
    };
  },

  /** confirmação: duas notas firmes (registro de operação) */
  confirm() {
    tone(660, { type: 'sine', dur: 0.14, peak: 0.25 });
    tone(990, { type: 'sine', dur: 0.3, peak: 0.2, delay: 0.09 });
  },

  /** alerta de preço disparado: sino em três notas */
  chime() {
    [880, 1174.66, 1567.98].forEach((f, i) => tone(f, { type: 'sine', dur: 0.9, peak: 0.13, delay: i * 0.11 }));
  },

  error() {
    tone(240, { type: 'triangle', dur: 0.18, peak: 0.18, glideTo: 160 });
  },
};
