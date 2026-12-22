// tslint:disable
/* eslint-disable */
/**
 * Original Web Audio synthesizer & mixer for Dead Zone: Anime Apocalypse.
 * Soundtrack title: "Nocturne Requiem" (completely original dark melodic trap
 * paired with haunting minor-key atmospheric piano, deep 808 sub-bass glides,
 * half-time hi-hat rolls, tension pads, dynamic rain bed, formant zombie groans,
 * and crisp tactical combat SFX). Zero external files or copyrighted audio.
 *
 * Signal Graph (fully independent Music vs SFX buses):
 *   Music instruments + piano delay -> musicGain (user vol & toggle) -> musicSceneGain (smooth fade envelope) -> destination
 *   Tactical / Zombie SFX           -> sfxGain (user vol & toggle)   -> destination
 *   Dynamic Rain Bed                -> rainGain (rain * sfxVol * sfxEnabled) -> destination
 */

export type AudioSceneMode = 'menu' | 'gameplay' | 'pause' | 'dialogue' | 'gameover';

const SCENE_MUSIC_MULT: Record<AudioSceneMode, number> = {
  menu: 0.55,
  gameplay: 1.0,
  pause: 0.3,
  dialogue: 0.3,
  gameover: 0.4,
};

const MUSIC_MAX_GAIN = 0.46;
const SFX_MAX_GAIN = 0.9;
const RAIN_MAX_GAIN = 0.16;

const NOTE_FREQ: Record<string, number> = {
  C2: 65.41, Db2: 69.3, Eb2: 77.78, F2: 87.31, Ab2: 103.83, Bb2: 116.54,
  C3: 130.81, Db3: 138.59, Eb3: 155.56, F3: 174.61, G3: 196.0, Ab3: 207.65, Bb3: 233.08,
  C4: 261.63, Db4: 277.18, Eb4: 311.13, F4: 349.23, G4: 392.0, Ab4: 415.3, Bb4: 466.16,
  C5: 523.25, Db5: 554.37, Eb5: 622.25, F5: 698.46, Ab5: 830.61,
};

// Original haunting Fm → Db → Ab → Eb minor piano arpeggio bars (16 steps per bar @ 128 BPM)
const PIANO_BARS: Array<Array<{step: number; note: string; dur: number; vel: number}>> = [
  // Bar 0: F minor (melancholic sparse high hook)
  [
    {step: 0, note: 'F3', dur: 1.6, vel: 0.24},
    {step: 0, note: 'C4', dur: 1.2, vel: 0.19},
    {step: 3, note: 'Ab4', dur: 0.9, vel: 0.21},
    {step: 6, note: 'C5', dur: 0.8, vel: 0.18},
    {step: 10, note: 'G4', dur: 0.7, vel: 0.16},
    {step: 13, note: 'F4', dur: 0.65, vel: 0.15},
  ],
  // Bar 1: Db major 7 (dark nostalgic resolve)
  [
    {step: 0, note: 'Db3', dur: 1.6, vel: 0.24},
    {step: 0, note: 'Ab3', dur: 1.3, vel: 0.18},
    {step: 4, note: 'F4', dur: 0.95, vel: 0.2},
    {step: 8, note: 'C5', dur: 0.9, vel: 0.2},
    {step: 12, note: 'Ab4', dur: 0.85, vel: 0.16},
  ],
  // Bar 2: Ab major add9 (suspended twilight tension)
  [
    {step: 0, note: 'Ab3', dur: 1.6, vel: 0.22},
    {step: 2, note: 'Eb4', dur: 1.0, vel: 0.17},
    {step: 6, note: 'C5', dur: 0.9, vel: 0.2},
    {step: 9, note: 'Bb4', dur: 0.75, vel: 0.17},
    {step: 13, note: 'Ab4', dur: 0.7, vel: 0.16},
  ],
  // Bar 3: Eb minor/sus haunting turnaround leading cleanly back to Fm
  [
    {step: 0, note: 'Eb3', dur: 1.5, vel: 0.24},
    {step: 0, note: 'Bb3', dur: 1.2, vel: 0.18},
    {step: 4, note: 'G3', dur: 0.85, vel: 0.15},
    {step: 7, note: 'Eb4', dur: 0.85, vel: 0.19},
    {step: 11, note: 'Db5', dur: 0.65, vel: 0.18},
    {step: 14, note: 'C5', dur: 0.75, vel: 0.19},
  ],
];

const BASS_ROOTS = ['F2', 'Db2', 'Ab2', 'Eb2'];
const HI_HAT_PATTERN = [1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

class NocturneAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private musicSceneGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainStarted = false;
  private rainNoiseBuf: AudioBuffer | null = null;
  private whiteNoiseBuf: AudioBuffer | null = null;
  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 14;
  private sfxCooldowns: Record<string, number> = {};
  private lastRainTargetGain = -1;

  private musicEnabled = true;
  private musicVolume = 0.72;
  private sfxEnabled = true;
  private sfxVolume = 0.65;
  private sceneMode: AudioSceneMode = 'menu';

  private isPlayingMusic = false;
  private rainLevel = 0.0;
  private intensity = 0.4;

  private timerId: number | null = null;
  private nextStepTime = 0;
  private stepIdx = 0;
  private lastGroanAt = 0;
  private visibilityBound = false;

  private readonly bpm = 128;

  private handleVisibilityChange = (): void => {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    if (document.hidden) {
      if (ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
      return;
    }
    if ((this.musicEnabled || this.sfxEnabled) && ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (this.ctx === ctx && this.isPlayingMusic) {
            // Catch up cleanly without bursting skipped beats or resetting bar phase
            this.nextStepTime = ctx.currentTime + 0.05;
          }
        })
        .catch(() => {});
    }
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();

      // Independent Music bus: user gain -> scene fade envelope -> destination
      this.musicSceneGain = this.ctx.createGain();
      this.musicSceneGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.musicSceneGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(
        this.getMusicTargetGain(),
        this.ctx.currentTime,
      );
      this.musicGain.connect(this.musicSceneGain);

      // Gentle reverb-like feedback delay routed into musicGain so fades affect reverb tail smoothly
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = 0.34;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.32;
      const dFilter = this.ctx.createBiquadFilter();
      dFilter.type = 'lowpass';
      dFilter.frequency.value = 1800;
      this.delayNode.connect(dFilter);
      dFilter.connect(fb);
      fb.connect(this.delayNode);
      dFilter.connect(this.musicGain);

      // Independent SFX & Zombie bus -> destination
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(
        this.getSfxTargetGain(),
        this.ctx.currentTime,
      );
      this.sfxGain.connect(this.ctx.destination);

      // Independent Rain bed bus (governed by SFX volume & toggle) -> destination
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.rainGain.connect(this.ctx.destination);

      // Pre-build reusable static noise buffers ONCE (zero per-shot Float32Array churn!)
      this.ensureNoiseBuffers(this.ctx);
    }
    if (!this.visibilityBound && typeof document !== 'undefined') {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    return this.ctx;
  }

  private ensureNoiseBuffers(ctx: AudioContext): void {
    if (!this.whiteNoiseBuf) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.65));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.whiteNoiseBuf = buf;
    }
    if (!this.rainNoiseBuf) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * 2.5));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.7;
      this.rainNoiseBuf = buf;
    }
  }

  private bindCleanup(
    source: AudioScheduledSourceNode,
    nodes: AudioNode[],
    isSfx = false,
  ): void {
    if (isSfx) this.activeSfxVoices++;
    source.onended = () => {
      if (isSfx && this.activeSfxVoices > 0) this.activeSfxVoices--;
      try {
        source.disconnect();
      } catch {
        // Ignore already-disconnected errors.
      }
      for (let i = 0; i < nodes.length; i++) {
        try {
          nodes[i].disconnect();
        } catch {
          // Ignore already-disconnected errors.
        }
      }
    };
  }

  private throttleSfx(key: string, minMs: number): boolean {
    const nowMs = performance.now();
    const prev = this.sfxCooldowns[key] ?? 0;
    if (nowMs - prev < minMs) return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    this.sfxCooldowns[key] = nowMs;
    return true;
  }

  private getMusicTargetGain(): number {
    return this.musicEnabled ? MUSIC_MAX_GAIN * this.musicVolume : 0;
  }

  private getSfxTargetGain(): number {
    return this.sfxEnabled ? SFX_MAX_GAIN * this.sfxVolume : 0;
  }

  private getRainTargetGain(): number {
    return this.sfxEnabled ? this.rainLevel * RAIN_MAX_GAIN * this.sfxVolume : 0;
  }

  private applyMusicGain(timeConstant = 0.045): void {
    if (!this.musicGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(this.getMusicTargetGain(), now, timeConstant);
  }

  private applySfxAndRainGains(sfxTc = 0.03, rainTc = 0.08): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.sfxGain) {
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(this.getSfxTargetGain(), now, sfxTc);
    }
    if (this.rainGain) {
      const target = this.getRainTargetGain();
      this.lastRainTargetGain = target;
      this.rainGain.gain.cancelScheduledValues(now);
      this.rainGain.gain.setTargetAtTime(target, now, rainTc);
    }
  }

  private rampSceneEnvelope(mode: AudioSceneMode, durationSec = 0.5): void {
    if (!this.musicSceneGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const param = this.musicSceneGain.gain;
    const target = SCENE_MUSIC_MULT[mode];
    const current = Math.max(0.0001, param.value);
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.linearRampToValueAtTime(target, now + Math.max(0.05, durationSec));
  }

  /**
   * Unlocks the Web AudioContext and starts the seamless soundtrack loop
   * without restarting or popping if already playing.
   */
  public unlockAndStartMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' && (typeof document === 'undefined' || !document.hidden)) {
      ctx
        .resume()
        .then(() => {
          if (this.ctx === ctx && this.isPlayingMusic && this.nextStepTime < ctx.currentTime - 0.12) {
            this.nextStepTime = ctx.currentTime + 0.04;
          }
        })
        .catch(() => {});
    }
    this.startRainBed(ctx);
    this.applyMusicGain(0.04);
    this.applySfxAndRainGains(0.03, 0.25);

    if (!this.isPlayingMusic) {
      this.isPlayingMusic = true;
      this.nextStepTime = ctx.currentTime + 0.08;
      this.stepIdx = 0;
      this.rampSceneEnvelope(this.sceneMode, 0.85);
      this.startScheduler();
    } else if (this.timerId === null) {
      this.nextStepTime = ctx.currentTime + 0.06;
      this.startScheduler();
    }
  }

  public setSceneMode(mode: AudioSceneMode, fadeSeconds?: number): void {
    if (this.sceneMode === mode) return;
    this.sceneMode = mode;
    const dur =
      fadeSeconds ??
      (mode === 'gameover'
        ? 0.65
        : mode === 'pause' || mode === 'dialogue'
          ? 0.35
          : 0.45);
    this.rampSceneEnvelope(mode, dur);
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = Boolean(enabled);
    this.applyMusicGain(0.06);
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = clamp01(volume);
    this.applyMusicGain(0.03);
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = Boolean(enabled);
    this.applySfxAndRainGains(0.03, 0.06);
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = clamp01(volume);
    this.applySfxAndRainGains(0.03, 0.06);
  }

  // Legacy wrappers preserved for compatibility
  public setMuted(m: boolean): void {
    this.setMusicEnabled(!m);
    this.setSfxEnabled(!m);
  }

  public setMusicMuted(m: boolean): void {
    this.setMusicEnabled(!m);
  }

  public setAtmosphere(rainAmount: number, combatIntensity: number): void {
    this.rainLevel = clamp01(rainAmount);
    this.intensity = Math.max(0.15, Math.min(1, combatIntensity));
    if (this.rainGain && this.ctx) {
      const target = this.getRainTargetGain();
      if (Math.abs(target - this.lastRainTargetGain) > 0.0005) {
        this.lastRainTargetGain = target;
        this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
      }
    }
  }

  public dispose(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // Ignore already-stopped errors.
      }
      this.rainSource = null;
    }
    if (this.rainFilter) {
      try {
        this.rainFilter.disconnect();
      } catch {
        // Ignore already-disconnected errors.
      }
      this.rainFilter = null;
    }
    this.rainStarted = false;
    this.lastRainTargetGain = -1;
    if (this.visibilityBound && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityBound = false;
    }
    this.isPlayingMusic = false;
    this.activeSfxVoices = 0;
  }

  private startRainBed(ctx: AudioContext): void {
    if (this.rainStarted || !this.rainGain) return;
    this.rainStarted = true;
    this.ensureNoiseBuffers(ctx);
    if (!this.rainNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.rainNoiseBuf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 0.55;

    src.connect(bp);
    bp.connect(this.rainGain);
    this.rainSource = src;
    this.rainFilter = bp;
    src.start();
  }

  private startScheduler(): void {
    if (this.timerId !== null) return;
    this.timerId = window.setInterval(() => {
      const ctx = this.ctx;
      if (!ctx || !this.isPlayingMusic || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      // Smoothly resync if the browser throttled timers instead of bursting stacked notes
      if (this.nextStepTime < now - 0.12) {
        this.nextStepTime = now + 0.04;
      }
      const stepDur = 60 / this.bpm / 4; // 16th note
      while (this.nextStepTime < now + 0.18) {
        this.scheduleStep(this.stepIdx, this.nextStepTime, stepDur);
        this.nextStepTime += stepDur;
        this.stepIdx = (this.stepIdx + 1) % 64;
      }
    }, 25);
  }

  private scheduleStep(step: number, t: number, stepDur: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    // Keep the phase progressing smoothly even when muted so unmuting stays in groove
    if (!this.musicEnabled || this.musicVolume <= 0.001) return;

    const bar = Math.floor(step / 16) % PIANO_BARS.length;
    const localStep = step % 16;

    // 1. Atmospheric minor-key piano notes
    for (const ev of PIANO_BARS[bar]) {
      if (ev.step === localStep) {
        this.playPianoNote(NOTE_FREQ[ev.note] ?? 220, t, ev.dur, ev.vel);
      }
    }

    // 2. Low horror pad swell on bar 0 & bar 2 downbeats
    if (localStep === 0 && (bar === 0 || bar === 2)) {
      this.playPadSwell(NOTE_FREQ[BASS_ROOTS[bar]] * 2, t, stepDur * 28, 0.085);
    }

    // 3. Deep pulsing 808 sub-bass glides (half-time trap feel)
    if (localStep === 0 || localStep === 10) {
      const root = NOTE_FREQ[BASS_ROOTS[bar]] ?? 65.41;
      this.play808(root, t, localStep === 0 ? 0.85 : 0.45, localStep === 0 ? 0.34 : 0.24);
    }

    // 4. Tight half-time muted snare / rimshot on step 8
    if (localStep === 8) {
      this.playTrapSnare(t, 0.18 + this.intensity * 0.06);
    }

    // 5. Crisp trap hi-hat pattern + occasional triplet roll at bar end
    if (HI_HAT_PATTERN[localStep]) {
      const accent = localStep % 4 === 0 ? 0.07 : 0.038;
      this.playHiHat(t, accent * (0.7 + this.intensity * 0.45));
    }
    if (localStep === 14 && (bar === 1 || bar === 3)) {
      this.playHiHat(t + stepDur * 0.33, 0.034);
      this.playHiHat(t + stepDur * 0.66, 0.042);
    }
  }

  private playPianoNote(freq: number, t: number, dur: number, vel: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 2.0, t);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(3400, freq * 6), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const g2 = ctx.createGain();
    g2.gain.value = 0.25;

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);
    if (this.delayNode) g.connect(this.delayNode);

    this.bindCleanup(osc1, [g2, lp, g], false);
    this.bindCleanup(osc2, [], false);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.04);
    osc2.stop(t + dur + 0.04);
  }

  private playPadSwell(freq: number, t: number, dur: number, vel: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(380, t);
    lp.frequency.linearRampToValueAtTime(620, t + dur * 0.5);
    lp.frequency.linearRampToValueAtTime(280, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + dur * 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);
    this.bindCleanup(osc, [lp, g], false);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private play808(freq: number, t: number, dur: number, vel: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.45, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, freq * 0.92), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    this.bindCleanup(osc, [g], false);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private playTrapSnare(t: number, vel: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    this.ensureNoiseBuffers(ctx);
    if (!this.whiteNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    this.bindCleanup(src, [bp, g], false);
    src.start(t, Math.random() * 0.25, 0.14);
  }

  private playHiHat(t: number, vel: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    this.ensureNoiseBuffers(ctx);
    if (!this.whiteNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.musicGain);
    this.bindCleanup(src, [hp, g], false);
    src.start(t, Math.random() * 0.35, 0.04);
  }

  // --- Tactical & Horror SFX (governed independently by sfxEnabled & sfxVolume) ---

  private canPlaySfx(): AudioContext | null {
    if (!this.sfxEnabled || this.sfxVolume <= 0.001) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    if (ctx.state === 'suspended' && (typeof document === 'undefined' || !document.hidden)) {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  public playKnifeSlash(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain || !this.throttleSfx('slash', 45)) return;
    this.ensureNoiseBuffers(ctx);
    if (!this.whiteNoiseBuf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, t);
    bp.frequency.exponentialRampToValueAtTime(420, t + 0.15);
    bp.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    this.bindCleanup(src, [bp, g], true);
    src.start(t, Math.random() * 0.3, 0.17);
  }

  public playDodgeWhoosh(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain || !this.throttleSfx('dodge', 55)) return;
    this.ensureNoiseBuffers(ctx);
    if (!this.whiteNoiseBuf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + 0.19);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    this.bindCleanup(src, [lp, g], true);
    src.start(t, Math.random() * 0.25, 0.2);
  }

  public playZombieGroan(isHunter = false): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastGroanAt < (isHunter ? 900 : 1800)) return;
    if (this.activeSfxVoices >= this.maxSfxVoices) return;
    this.lastGroanAt = nowMs;

    const t = ctx.currentTime;
    const dur = isHunter ? 0.34 : 0.45;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isHunter ? 340 : 108, t);
    osc.frequency.exponentialRampToValueAtTime(isHunter ? 170 : 66, t + dur);

    // Vocal formant filter pair for eerie undead growl/screech
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(isHunter ? 1350 : 480, t);
    f1.frequency.exponentialRampToValueAtTime(isHunter ? 720 : 290, t + dur);
    f1.Q.value = isHunter ? 4.5 : 3.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(isHunter ? 0.16 : 0.12, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(f1);
    f1.connect(g);
    g.connect(this.sfxGain);
    this.bindCleanup(osc, [f1, g], true);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  public playBarrelExplosion(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain || !this.throttleSfx('explosion', 60)) return;
    this.ensureNoiseBuffers(ctx);
    if (!this.whiteNoiseBuf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(70, t + 0.55);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    this.bindCleanup(src, [lp, g], true);
    src.start(t, 0, 0.56);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 0.45);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.42, t);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    this.bindCleanup(sub, [sg], true);
    sub.start(t);
    sub.stop(t + 0.5);
  }

  public playCrateSmash(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain || !this.throttleSfx('crate', 45)) return;
    this.ensureNoiseBuffers(ctx);
    if (!this.whiteNoiseBuf) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, t);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    this.bindCleanup(src, [bp, g], true);
    src.start(t, Math.random() * 0.3, 0.15);
  }

  public playDialogueChime(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain || !this.throttleSfx('dialogue', 60)) return;
    const t = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.055);
      g.gain.linearRampToValueAtTime(0.14, t + i * 0.055 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.055 + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain!);
      this.bindCleanup(osc, [g], true);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.24);
    });
  }

  public playTurretZap(): void {
    const ctx = this.canPlaySfx();
    if (!ctx || !this.sfxGain || !this.throttleSfx('turret', 55)) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1420, t);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
    osc.connect(g);
    g.connect(this.sfxGain);
    this.bindCleanup(osc, [g], true);
    osc.start(t);
    osc.stop(t + 0.1);
  }
}

export const nocturneAudio = new NocturneAudioEngine();
