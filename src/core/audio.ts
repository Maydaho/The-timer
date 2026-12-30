export type TimerCue =
  | 'ready'
  | 'start'
  | 'stop'
  | 'pb'
  | 'inspect-8'
  | 'inspect-12'
  | 'inspect-plus2'
  | 'inspect-dnf';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function beep(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = 'sine',
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak), now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTimerCue(cue: TimerCue, volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume));
  if (clamped <= 0.001) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const v = clamped * 0.22;
    switch (cue) {
      case 'ready':
        beep(ctx, 587.33, 0, 0.08, v * 0.75, 'triangle');
        break;
      case 'start':
        beep(ctx, 880, 0, 0.075, v * 0.9, 'sine');
        break;
      case 'stop':
        beep(ctx, 440, 0, 0.085, v * 0.75, 'sine');
        break;
      case 'pb':
        beep(ctx, 523.25, 0, 0.11, v * 0.85, 'triangle');
        beep(ctx, 659.25, 0.085, 0.11, v * 0.85, 'triangle');
        beep(ctx, 783.99, 0.17, 0.22, v, 'triangle');
        break;
      case 'inspect-8':
        beep(ctx, 660, 0, 0.09, v * 0.85, 'sine');
        break;
      case 'inspect-12':
        beep(ctx, 784, 0, 0.08, v * 0.95, 'triangle');
        beep(ctx, 784, 0.11, 0.08, v * 0.95, 'triangle');
        break;
      case 'inspect-plus2':
        beep(ctx, 320, 0, 0.18, v, 'sawtooth');
        break;
      case 'inspect-dnf':
        beep(ctx, 210, 0, 0.26, v, 'sawtooth');
        break;
    }
  } catch {
    // Never interrupt timing if audio playback is blocked
  }
}

export type InspectionVoiceCue =
  | 'inspect-8'
  | 'inspect-12'
  | 'inspect-plus2'
  | 'inspect-dnf'
  | 'test';

const VOICE_PHRASES: Record<InspectionVoiceCue, string> = {
  'inspect-8': '8 seconds',
  'inspect-12': '12 seconds',
  'inspect-plus2': 'Plus two',
  'inspect-dnf': 'D N F',
  test: '8 seconds. 12 seconds.',
};

function pickPreferredEnglishVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  const voices = synth.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang === 'en-US' && v.localService) ||
    voices.find((v) => v.lang.startsWith('en') && v.localService) ||
    voices.find((v) => v.lang === 'en-US') ||
    voices.find((v) => v.lang.startsWith('en')) ||
    null
  );
}

export function cancelInspectionSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore restricted speech API failures
  }
}

export function speakInspectionCue(cue: InspectionVoiceCue, volume: number): boolean {
  const clamped = Math.max(0, Math.min(1, volume));
  if (clamped <= 0.001) return false;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(VOICE_PHRASES[cue]);
    const voice = pickPreferredEnglishVoice(synth);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'en-US';
    utterance.rate = cue === 'test' ? 1.0 : 1.1;
    utterance.pitch = 1.0;
    utterance.volume = clamped;
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

