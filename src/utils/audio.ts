import type { VocabItem } from '../types/game';

/**
 * Note frequencies in Hz for the cheerful Christmas music box arrangement.
 */
const NOTE: Record<string, number> = {
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
};

interface MelodyEvent {
  note: string;
  beat: number; // duration in eighth-note steps
  bass?: string;
  shaker?: boolean;
}

// Cheerful upbeat "Jingle Bells" chorus in C major (music box style)
const JINGLE_BELLS_LOOP: MelodyEvent[] = [
  // "Jingle bells, jingle bells, jingle all the way!"
  { note: 'E5', beat: 1, bass: 'C4', shaker: true },
  { note: 'E5', beat: 1 },
  { note: 'E5', beat: 2, shaker: true },
  { note: 'E5', beat: 1, bass: 'G3', shaker: true },
  { note: 'E5', beat: 1 },
  { note: 'E5', beat: 2, shaker: true },
  { note: 'E5', beat: 1, bass: 'C4', shaker: true },
  { note: 'G5', beat: 1 },
  { note: 'C5', beat: 1.5, shaker: true },
  { note: 'D5', beat: 0.5 },
  { note: 'E5', beat: 4, bass: 'C4', shaker: true },

  // "Oh what fun it is to ride..."
  { note: 'F5', beat: 1, bass: 'F4', shaker: true },
  { note: 'F5', beat: 1 },
  { note: 'F5', beat: 1.5, shaker: true },
  { note: 'F5', beat: 0.5 },
  { note: 'F5', beat: 1, bass: 'C4', shaker: true },
  { note: 'E5', beat: 1 },
  { note: 'E5', beat: 1, shaker: true },
  { note: 'E5', beat: 0.5 },
  { note: 'E5', beat: 0.5 },
  { note: 'E5', beat: 1, bass: 'G3', shaker: true },
  { note: 'D5', beat: 1 },
  { note: 'D5', beat: 1, shaker: true },
  { note: 'E5', beat: 1 },
  { note: 'D5', beat: 2, bass: 'G3', shaker: true },
  { note: 'G5', beat: 2, shaker: true },

  // "Jingle bells, jingle bells, jingle all the way!"
  { note: 'E5', beat: 1, bass: 'C4', shaker: true },
  { note: 'E5', beat: 1 },
  { note: 'E5', beat: 2, shaker: true },
  { note: 'E5', beat: 1, bass: 'G3', shaker: true },
  { note: 'E5', beat: 1 },
  { note: 'E5', beat: 2, shaker: true },
  { note: 'E5', beat: 1, bass: 'C4', shaker: true },
  { note: 'G5', beat: 1 },
  { note: 'C5', beat: 1.5, shaker: true },
  { note: 'D5', beat: 0.5 },
  { note: 'E5', beat: 4, bass: 'C4', shaker: true },

  // "...in a one-horse open sleigh!"
  { note: 'F5', beat: 1, bass: 'F4', shaker: true },
  { note: 'F5', beat: 1 },
  { note: 'F5', beat: 1.5, shaker: true },
  { note: 'F5', beat: 0.5 },
  { note: 'F5', beat: 1, bass: 'C4', shaker: true },
  { note: 'E5', beat: 1 },
  { note: 'E5', beat: 1, shaker: true },
  { note: 'E5', beat: 0.5 },
  { note: 'E5', beat: 0.5 },
  { note: 'G5', beat: 1, bass: 'G3', shaker: true },
  { note: 'G5', beat: 1 },
  { note: 'F5', beat: 1, shaker: true },
  { note: 'D5', beat: 1 },
  { note: 'C5', beat: 4, bass: 'C4', shaker: true },
];

class ChristmasAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmTimer: number | null = null;
  private bgmIndex = 0;
  private musicEnabled = true;
  private sfxEnabled = true;
  private bgmWanted = false;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.22;
      this.bgmGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.4;
      this.sfxGain.connect(this.ctx.destination);

      // Short crisp noise buffer for soft sleigh bells
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.08);
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.02));
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
    if (this.bgmWanted && this.musicEnabled && this.bgmTimer === null) {
      this.scheduleNextBgmNote();
    }
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.stopTimer();
    } else if (this.bgmWanted) {
      this.ensureContext();
      this.startTimerIfNeeded();
    }
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public startMusic() {
    this.bgmWanted = true;
    if (!this.musicEnabled) return;
    this.ensureContext();
    this.startTimerIfNeeded();
  }

  public pauseMusic() {
    this.bgmWanted = false;
    this.stopTimer();
  }

  private startTimerIfNeeded() {
    if (this.bgmTimer !== null) return;
    this.scheduleNextBgmNote();
  }

  private stopTimer() {
    if (this.bgmTimer !== null) {
      window.clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private scheduleNextBgmNote = () => {
    if (!this.bgmWanted || !this.musicEnabled) {
      this.bgmTimer = null;
      return;
    }
    const ctx = this.ensureContext();
    const stepMs = 215; // cheerful, light tempo (~139 BPM eighth notes)
    const ev = JINGLE_BELLS_LOOP[this.bgmIndex];
    this.bgmIndex = (this.bgmIndex + 1) % JINGLE_BELLS_LOOP.length;

    if (ctx && this.bgmGain && ctx.state === 'running') {
      const now = ctx.currentTime;
      const dur = (ev.beat * stepMs) / 1000;
      const freq = NOTE[ev.note];
      if (freq) {
        // Music-box bell tone (sine + subtle upper harmonic triangle)
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, now);

        const ovGain = ctx.createGain();
        ovGain.gain.setValueAtTime(0.18, now);
        overtone.connect(ovGain);
        ovGain.connect(gain);

        osc.connect(gain);
        gain.connect(this.bgmGain);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.26, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.24, dur * 1.15));

        osc.start(now);
        overtone.start(now);
        osc.stop(now + Math.max(0.28, dur * 1.2));
        overtone.stop(now + Math.max(0.28, dur * 1.2));
      }

      if (ev.bass && NOTE[ev.bass]) {
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(NOTE[ev.bass] / 2, now);
        bOsc.connect(bGain);
        bGain.connect(this.bgmGain);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.24, now + 0.02);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 1.4);
        bOsc.start(now);
        bOsc.stop(now + dur * 1.45);
      }

      if (ev.shaker && this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(6400, now);
        filter.Q.setValueAtTime(3.2, now);
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.08, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
        src.connect(filter);
        filter.connect(sGain);
        sGain.connect(this.bgmGain);
        src.start(now);
      }
    }

    this.bgmTimer = window.setTimeout(this.scheduleNextBgmNote, ev.beat * stepMs);
  };

  private playTone(freq: number, startOffset: number, duration: number, type: OscillatorType = 'triangle', volume = 0.28) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.connect(g);
    g.connect(this.sfxGain);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  public playLaneSfx() {
    this.playTone(340, 0, 0.08, 'sine', 0.14);
  }

  public playJumpSfx() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playCatchSfx(combo = 1) {
    const semitoneBoost = Math.min(combo - 1, 5);
    const mult = Math.pow(2, semitoneBoost / 12);
    this.playTone(523.25 * mult, 0, 0.18, 'triangle', 0.28);
    this.playTone(659.25 * mult, 0.06, 0.22, 'triangle', 0.24);
    this.playTone(783.99 * mult, 0.12, 0.28, 'sine', 0.22);
  }

  public playWordCompleteSfx() {
    this.playTone(523.25, 0, 0.2, 'triangle', 0.28);
    this.playTone(659.25, 0.07, 0.2, 'triangle', 0.28);
    this.playTone(783.99, 0.14, 0.22, 'triangle', 0.28);
    this.playTone(1046.5, 0.22, 0.45, 'sine', 0.3);
  }

  public playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.09, 0.18, 0.28, 0.46, 0.56];
    const durs = [0.18, 0.18, 0.18, 0.22, 0.14, 0.6];
    notes.forEach((n, i) => {
      this.playTone(n, times[i], durs[i], i === notes.length - 1 ? 'sine' : 'triangle', 0.3);
    });
  }

  public playReadSuccessSfx() {
    this.playTone(587.33, 0, 0.15, 'triangle', 0.26);
    this.playTone(880, 0.09, 0.35, 'sine', 0.28);
  }

  public playRetrySfx() {
    this.playTone(330, 0, 0.14, 'sine', 0.18);
    this.playTone(293.66, 0.09, 0.18, 'sine', 0.16);
  }

  public speakText(text: string, slow = false) {
    if (!this.sfxEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = slow ? 0.7 : 0.92;
      utter.pitch = 1.06;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang === 'en-US' && /natural|google|samantha|aria|jenny/i.test(v.name)) ||
        voices.find((v) => v.lang === 'en-US') ||
        voices.find((v) => v.lang.startsWith('en-'));
      if (preferred) {
        utter.voice = preferred;
      }

      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors gracefully
    }
  }
}

export const audioEngine = new ChristmasAudioEngine();

export type SpeechMatchStatus = 'listening' | 'matched' | 'mismatch' | 'unsupported' | 'error';

interface RecognitionHandle {
  stop: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/**
 * Checks whether a spoken transcript matches the target Christmas vocabulary word.
 */
export function doesTranscriptMatchVocab(transcript: string, item: VocabItem): boolean {
  const normalized = transcript
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return false;

  // Match keyword anywhere inside transcript (great for kids saying "Christmas candle" or just "candle")
  return item.matchKeywords.some((kw) => normalized.includes(kw));
}

export function startWordRecognition(
  item: VocabItem,
  onResult: (status: SpeechMatchStatus, transcript?: string) => void
): RecognitionHandle {
  if (!isSpeechRecognitionSupported()) {
    onResult('unsupported');
    return { stop: () => {} };
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const RecCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!RecCtor) {
    onResult('unsupported');
    return { stop: () => {} };
  }

  const recognition = new RecCtor();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;
  recognition.continuous = false;

  let settled = false;

  recognition.onresult = (event) => {
    if (settled) return;
    settled = true;
    const candidates: string[] = [];
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      if (res && res[0]?.transcript) {
        candidates.push(res[0].transcript);
      }
      if (res && res[1]?.transcript) {
        candidates.push(res[1].transcript);
      }
      if (res && res[2]?.transcript) {
        candidates.push(res[2].transcript);
      }
    }
    const primary = candidates[0] || '';
    const matched = candidates.some((text) => doesTranscriptMatchVocab(text, item));
    onResult(matched ? 'matched' : 'mismatch', primary);
  };

  recognition.onerror = (ev) => {
    if (settled) return;
    settled = true;
    if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
      onResult('unsupported', 'Microphone permission denied');
    } else if (ev?.error === 'no-speech') {
      onResult('mismatch', '(no speech heard)');
    } else {
      onResult('error', ev?.error || 'Could not listen');
    }
  };

  recognition.onend = () => {
    if (!settled) {
      settled = true;
      onResult('mismatch', '');
    }
  };

  onResult('listening');
  try {
    recognition.start();
  } catch {
    onResult('error', 'Please try again');
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
    },
  };
}
