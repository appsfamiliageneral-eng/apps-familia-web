/**
 * voice-kit · Motor de voz compartido para todas las apps.
 *
 * Orden de reproducción en `speak(text, opts)`:
 *   1. `opts.src`: grabación familiar o archivo concreto.
 *   2. Clip pregenerado con Gemini TTS (`voice-manifest.json` de la app, por clave de texto).
 *   3. Voz del dispositivo (Web Speech) con la mejor voz es-ES disponible
 *      y prosodia adaptada a la emoción y al personaje.
 *
 * Seguro de importar en Node: no toca `window` hasta que se llama a `speak`.
 */
import { DEFAULT_EMOTION, EMOTIONS, clipKey, parseVoiceText, resolveEmotion } from './emotion.js';

/**
 * @typedef {{ rate?: number, pitch?: number, preferNames?: string[] }} FallbackProfile
 * @typedef {{ label?: string, voice?: string, profile?: string, fallback?: FallbackProfile }} VoiceCharacter
 * @typedef {{ file: string, character?: string, emotion?: string }} ClipEntry
 * @typedef {{ version?: number, clips: Record<string, ClipEntry> }} VoiceManifest
 */

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Elige la voz española más natural del dispositivo (Edge "Natural", Google, iOS mejoradas...).
 * @param {Array<{ name: string, lang: string, localService?: boolean }>} voices
 * @param {string[]} [preferNames]
 */
export function pickBestSpanishVoice(voices, preferNames = []) {
  let best = null;
  let bestScore = -Infinity;
  for (const voice of voices || []) {
    const lang = String(voice?.lang || '').replace('_', '-');
    if (!/^es(-|$)/i.test(lang)) {
      continue;
    }
    const name = String(voice.name || '');
    let score = /^es-ES$/i.test(lang) ? 40 : 10;
    if (/natural|neural/i.test(name)) score += 35;
    if (/online/i.test(name)) score += 10;
    if (/enhanced|premium|mejorad/i.test(name)) score += 25;
    if (/google/i.test(name)) score += 20;
    if (/compact|espeak/i.test(name)) score -= 30;
    if (preferNames.some((p) => p && name.toLowerCase().includes(String(p).toLowerCase()))) score += 50;
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Combina la prosodia de la emoción con el perfil base del personaje.
 * @param {string} emotion
 * @param {FallbackProfile} [base]
 */
export function computeProsody(emotion, base = {}) {
  const def = EMOTIONS[emotion] || EMOTIONS[DEFAULT_EMOTION];
  return {
    rate: Number(clamp(def.prosody.rate * (base.rate ?? 1), 0.6, 1.4).toFixed(3)),
    pitch: Number(clamp(def.prosody.pitch * (base.pitch ?? 1), 0.5, 1.8).toFixed(3)),
    volume: clamp(def.prosody.volume ?? 1, 0, 1),
  };
}

/**
 * Busca el clip pregenerado para un texto.
 * @param {VoiceManifest | null} manifest
 * @param {string} text
 * @returns {ClipEntry | null}
 */
export function findClip(manifest, text) {
  if (!manifest?.clips || !text) {
    return null;
  }
  const clip = manifest.clips[clipKey(text)];
  return clip && typeof clip.file === 'string' ? clip : null;
}

/**
 * @param {{
 *   manifest?: VoiceManifest,
 *   manifestUrl?: string,
 *   basePath?: string,
 *   characters?: Record<string, VoiceCharacter>,
 *   defaultCharacter?: string,
 *   isMuted?: () => boolean,
 *   lang?: string,
 * }} [options]
 */
export function createVoice(options = {}) {
  const {
    manifestUrl = './voice-manifest.json',
    basePath = './',
    characters = {},
    defaultCharacter = Object.keys(characters)[0] || null,
    isMuted = () => false,
    lang = 'es-ES',
  } = options;

  /** @type {VoiceManifest | null} */
  let manifest = options.manifest || null;
  let manifestPromise = null;
  let token = 0;
  /** @type {{ audio: any, resolve: (ok: boolean) => void } | null} */
  let current = null;

  const hasWindow = () => typeof window !== 'undefined';
  const synth = () => (hasWindow() && 'speechSynthesis' in window ? window.speechSynthesis : null);

  let cachedVoices = [];
  const refreshVoices = () => {
    try {
      cachedVoices = synth()?.getVoices?.() || [];
    } catch {
      cachedVoices = [];
    }
  };
  if (synth()) {
    refreshVoices();
    synth()?.addEventListener?.('voiceschanged', refreshVoices);
  }

  function loadManifest() {
    if (manifest) {
      return Promise.resolve(manifest);
    }
    if (!manifestPromise) {
      const load =
        typeof fetch === 'function'
          ? fetch(manifestUrl)
              .then((res) => (res.ok ? res.json() : null))
              .catch(() => null)
          : Promise.resolve(null);
      manifestPromise = load.then((data) => {
        manifest = data && typeof data.clips === 'object' && data.clips ? data : { clips: {} };
        return manifest;
      });
    }
    return manifestPromise;
  }

  function stop() {
    token += 1;
    if (current) {
      const { audio, resolve } = current;
      current = null;
      try {
        audio.pause();
      } catch {
        // Ignorar
      }
      resolve(false);
    }
    try {
      const engine = synth();
      if (engine && (engine.speaking || engine.pending)) {
        engine.cancel();
      }
    } catch {
      // Ignorar
    }
  }

  /** @returns {Promise<boolean>} */
  function playFile(url, myToken) {
    return new Promise((resolve) => {
      if (!hasWindow() || typeof window.Audio !== 'function' || myToken !== token) {
        resolve(false);
        return;
      }
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        if (current?.audio === audio) current = null;
        resolve(ok);
      };
      const audio = new window.Audio(url);
      current = { audio, resolve: finish };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      const playing = audio.play();
      if (playing && typeof playing.catch === 'function') {
        playing.catch(() => finish(false));
      }
    });
  }

  /** @returns {Promise<boolean>} */
  function speakWithDevice(text, emotion, characterId, myToken) {
    const engine = synth();
    if (!engine || !text || myToken !== token) {
      return Promise.resolve(false);
    }
    const character = characters[characterId] || {};
    const prosody = computeProsody(emotion, character.fallback);
    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(safety);
        resolve(ok && myToken === token);
      };
      const safety = setTimeout(() => finish(true), Math.min(20000, 2000 + text.length * 110));
      try {
        const utter = new window.SpeechSynthesisUtterance(text);
        utter.lang = lang;
        const available = engine.getVoices?.() || cachedVoices;
        const voice = pickBestSpanishVoice(available, character.fallback?.preferNames);
        if (voice) utter.voice = voice;
        utter.rate = prosody.rate;
        utter.pitch = prosody.pitch;
        utter.volume = prosody.volume;
        utter.onend = () => finish(true);
        utter.onerror = () => finish(false);
        engine.speak(utter);
      } catch {
        finish(false);
      }
    });
  }

  /**
   * Locuta un texto con la mejor fuente disponible.
   * Mantiene la ruta síncrona cuando el manifiesto ya está cargado para respetar el autoplay móvil.
   * @param {string} text  Admite etiqueta inicial: `[susurro] Shh...`
   * @param {{ src?: string | null, character?: string, emotion?: string }} [opts]
   * @returns {Promise<boolean>} true si terminó de sonar
   */
  async function speak(text, opts = {}) {
    if (!text || !hasWindow() || isMuted()) {
      return false;
    }
    stop();
    const myToken = token;
    const parsed = parseVoiceText(text);
    const emotion = resolveEmotion(text, opts.emotion);

    // Si hay clip pregenerado ya en memoria y no hay grabación custom, reproducir en el mismo tick del clic
    if (opts.src) {
      const ok = await playFile(opts.src, myToken);
      if (ok || myToken !== token) return ok;
    }

    const loaded = manifest || (await loadManifest());
    if (myToken !== token) return false;
    const clip = findClip(loaded, parsed.text);
    if (clip) {
      const ok = await playFile(`${basePath}${clip.file}`, myToken);
      if (ok || myToken !== token) return ok;
    }

    const characterId = opts.character || clip?.character || defaultCharacter;
    return speakWithDevice(parsed.text, emotion, characterId, myToken);
  }

  return {
    speak,
    stop,
    /** Precarga el manifiesto (opcional, p. ej. al primer toque). */
    preload: loadManifest,
    /** Indica si existe clip pregenerado para un texto (tras `preload`). */
    hasClip: (text) => Boolean(findClip(manifest, text)),
  };
}
