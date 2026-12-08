/**
 * موتور صدای محیطی RAVAND.
 *
 * همه‌ی صداها به‌صورت زنده با Web Audio API ساخته می‌شوند؛
 * نیازی به فایل صوتی خارجی و مجوز استفاده نیست.
 * باران، باد، پرندگان، کافه، شومینه و موسیقی تمرکز (پد آکوردی).
 */
import type { SoundId } from '../types';

interface Channel {
  gain: GainNode;
  stop: () => void;
}

class AmbientEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private channels = new Map<SoundId, Channel>();
  private noiseBuffer: AudioBuffer | null = null;
  private brownBuffer: AudioBuffer | null = null;
  private timers = new Map<SoundId, ReturnType<typeof setInterval>>();

  /** ساخت AudioContext در اولین تعامل کاربر (قانون مرورگرها) */
  ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.8;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.makeNoiseBuffer(false);
      this.brownBuffer = this.makeNoiseBuffer(true);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setMaster(value: number) {
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        Math.min(1, Math.max(0, value)),
        this.ctx.currentTime,
        0.05,
      );
    }
  }

  /** تنظیم سطح یک صدا (۰ تا ۱)؛ صفر یعنی توقف کانال */
  setLevel(id: SoundId, level: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const v = Math.min(1, Math.max(0, level));
    const existing = this.channels.get(id);

    if (v <= 0.001) {
      if (existing) {
        existing.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
        const ch = existing;
        setTimeout(() => ch.stop(), 600);
        this.channels.delete(id);
        const t = this.timers.get(id);
        if (t) clearInterval(t);
        this.timers.delete(id);
      }
      return;
    }

    if (existing) {
      existing.gain.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
      return;
    }

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(v, ctx.currentTime, 0.4);
    gain.connect(this.master);

    const stop = this.startChannel(id, gain);
    this.channels.set(id, { gain, stop });
  }

  /** بوق پایان تایمر */
  beep() {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.18;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(g).connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  /* ---------------- سازنده‌های صدا ---------------- */

  private startChannel(id: SoundId, out: GainNode): () => void {
    const ctx = this.ctx!;
    switch (id) {
      case 'rain':
        return this.loopNoise(out, this.noiseBuffer!, 'lowpass', 1400, 0.5);
      case 'wind':
        return this.wind(out);
      case 'birds':
        return this.birds(out);
      case 'cafe':
        return this.cafe(out);
      case 'fireplace':
        return this.fireplace(out);
      case 'forest':
        return this.forest(out);
      case 'music':
        return this.music(out);
      default:
        return () => undefined;
    }
  }

  private makeNoiseBuffer(brown: boolean): AudioBuffer {
    const ctx = this.ctx!;
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else {
        data[i] = white;
      }
    }
    return buffer;
  }

  private loopNoise(
    out: GainNode,
    buffer: AudioBuffer,
    type: BiquadFilterType,
    freq: number,
    q = 0.7,
  ): () => void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    src.connect(filter).connect(out);
    src.start();
    return () => {
      try {
        src.stop();
      } catch {
        /* قبلاً متوقف شده */
      }
      src.disconnect();
    };
  }

  private wind(out: GainNode): () => void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer!;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.6;
    src.connect(filter).connect(out);
    src.start();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
    return () => {
      try {
        src.stop();
        lfo.stop();
      } catch {
        /* نادیده بگیر */
      }
      src.disconnect();
      lfo.disconnect();
    };
  }

  private birds(out: GainNode): () => void {
    const ctx = this.ctx!;
    const chirp = () => {
      const base = 2200 + Math.random() * 1200;
      const chirps = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < chirps; i++) {
        const t = ctx.currentTime + i * 0.16;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.06);
        osc.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.12);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.06, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.16);
      }
    };
    chirp();
    const timer = setInterval(chirp, 2600 + Math.random() * 2000);
    this.timers.set('birds', timer);
    return () => clearInterval(timer);
  }

  private cafe(out: GainNode): () => void {
    const base = this.loopNoise(out, this.brownBuffer!, 'lowpass', 480, 0.5);
    const ctx = this.ctx!;
    const clink = () => {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 1800 + Math.random() * 900;
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.1);
    };
    const timer = setInterval(clink, 3800 + Math.random() * 3000);
    this.timers.set('cafe', timer);
    return () => {
      clearInterval(timer);
      base();
    };
  }

  private fireplace(out: GainNode): () => void {
    const base = this.loopNoise(out, this.brownBuffer!, 'lowpass', 320, 0.5);
    const ctx = this.ctx!;
    const crackle = () => {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12 + Math.random() * 0.1, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.04);
      src.connect(filter).connect(g).connect(out);
      src.start(t, Math.random() * 2, 0.08);
      src.stop(t + 0.1);
    };
    const timer = setInterval(crackle, 120 + Math.random() * 500);
    this.timers.set('fireplace', timer);
    return () => {
      clearInterval(timer);
      base();
    };
  }

  private forest(out: GainNode): () => void {
    const base = this.loopNoise(out, this.brownBuffer!, 'lowpass', 700, 0.4);
    const birdsStop = this.birds(out);
    return () => {
      base();
      birdsStop();
    };
  }

  private music(out: GainNode): () => void {
    const ctx = this.ctx!;
    // پیشرفت آکوردی آرام: Cmaj7 → Am7 → Fmaj7 → G
    const chords: number[][] = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 349.23],
    ];
    let step = 0;
    const playChord = () => {
      const chord = chords[step % chords.length];
      step++;
      const t = ctx.currentTime;
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 950;
        osc.type = 'triangle';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.045, t + 1.6);
        g.gain.setValueAtTime(0.045, t + 6.4);
        g.gain.linearRampToValueAtTime(0, t + 8);
        osc.connect(filter).connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 8.1);
      });
    };
    playChord();
    const timer = setInterval(playChord, 8000);
    this.timers.set('music', timer);
    return () => clearInterval(timer);
  }
}

export const ambientEngine = new AmbientEngine();
