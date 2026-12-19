/**
 * Efectos musicales suaves con Web Audio API + voz expresiva compartida (`voice-kit`).
 * Prioridad de voz: audio personalizado -> clip pregenerado Gemini TTS -> voz es-ES del dispositivo.
 * Seguro de importar en Node (no accede a window al cargar).
 */
import { createVoice } from '../../packages/voice-kit/voice.js';
import { DEFAULT_CHARACTER, VOICE_CHARACTERS } from './voice.characters.js';

export function createSoundController(store) {
  let muted = Boolean(store?.get('muted', false));
  let audioCtx = null;

  const voice = createVoice({
    manifestUrl: './voice-manifest.json',
    basePath: './',
    characters: VOICE_CHARACTERS,
    defaultCharacter: DEFAULT_CHARACTER,
    isMuted: () => muted,
  });

  function ensureContext() {
    if (typeof window === 'undefined') {
      return null;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      return null;
    }
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playNotes(notes) {
    if (muted) {
      return;
    }
    const ctx = ensureContext();
    if (!ctx) {
      return;
    }
    const now = ctx.currentTime;
    for (const { freq, start, duration, type = 'triangle', gain = 0.14 } of notes) {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);

      amp.gain.setValueAtTime(0.001, now + start);
      amp.gain.exponentialRampToValueAtTime(gain, now + start + 0.025);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    }
  }

  /**
   * @param {string} text
   * @param {string | { src?: string | null, character?: string, emotion?: string } | null} [optsOrSrc]
   */
  function speak(text, optsOrSrc = null) {
    if (muted || typeof window === 'undefined' || !text) {
      return Promise.resolve(false);
    }
    const opts = typeof optsOrSrc === 'string' ? { src: optsOrSrc } : optsOrSrc || {};
    return voice.speak(text, opts);
  }

  return {
    isMuted: () => muted,

    preload: () => voice.preload(),

    stopVoice: () => voice.stop(),

    toggleMute() {
      muted = !muted;
      store?.set('muted', muted);
      if (muted) {
        voice.stop();
      }
      return muted;
    },

    playDecoyChime() {
      playNotes([
        { freq: 523.25, start: 0, duration: 0.13, type: 'sine', gain: 0.13 },
        { freq: 659.25, start: 0.09, duration: 0.18, type: 'triangle', gain: 0.14 },
      ]);
    },

    playHintSparkle() {
      playNotes([
        { freq: 587.33, start: 0, duration: 0.14, type: 'sine', gain: 0.11 },
        { freq: 783.99, start: 0.08, duration: 0.16, type: 'sine', gain: 0.12 },
        { freq: 987.77, start: 0.16, duration: 0.22, type: 'triangle', gain: 0.13 },
        { freq: 1174.66, start: 0.25, duration: 0.3, type: 'sine', gain: 0.13 },
      ]);
    },

    playFoundFanfare() {
      playNotes([
        { freq: 523.25, start: 0, duration: 0.16, type: 'triangle', gain: 0.15 },
        { freq: 659.25, start: 0.13, duration: 0.16, type: 'triangle', gain: 0.15 },
        { freq: 783.99, start: 0.26, duration: 0.18, type: 'triangle', gain: 0.16 },
        { freq: 1046.5, start: 0.4, duration: 0.45, type: 'triangle', gain: 0.18 },
      ]);
    },

    speak,
  };
}
