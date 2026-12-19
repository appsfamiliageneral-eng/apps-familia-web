/**
 * voice-kit · Emociones y claves de locución (lógica pura, segura en Node y navegador).
 *
 * - `EMOTIONS`: catálogo de emociones con instrucciones de dirección para Gemini TTS
 *   y perfil de prosodia para la voz de reserva del dispositivo (Web Speech).
 * - `parseVoiceText`: admite una etiqueta explícita al inicio del texto, p. ej. `[susurro] Shh...`.
 * - `inferEmotion`: deduce la emoción a partir de la letra (palabras clave + puntuación).
 * - `clipKey`: clave estable texto -> clip pregenerado (idéntica en generador y app).
 */

/**
 * @typedef {{ rate: number, pitch: number, volume?: number }} Prosody
 * @typedef {{ label: string, style: string, tag: string | null, prosody: Prosody }} EmotionDef
 */

/** @type {Readonly<Record<string, EmotionDef>>} */
export const EMOTIONS = Object.freeze({
  narracion: {
    label: 'Narración',
    style: 'Cálida y cercana, como una cuentacuentos leyendo a una niña pequeña; ritmo pausado y una sonrisa en la voz.',
    tag: null,
    prosody: { rate: 0.95, pitch: 1.05, volume: 1 },
  },
  alegria: {
    label: 'Alegría',
    style: 'Alegre y luminosa, con energía positiva y una sonrisa muy evidente.',
    tag: 'happy',
    prosody: { rate: 1, pitch: 1.15, volume: 1 },
  },
  celebracion: {
    label: 'Celebración',
    style: 'Celebración entusiasta: muy contenta y orgullosa, como cuando un peque consigue algo difícil; exclamaciones con brillo, sin gritar.',
    tag: 'excited',
    prosody: { rate: 1.04, pitch: 1.22, volume: 1 },
  },
  curiosidad: {
    label: 'Curiosidad',
    style: 'Curiosa e intrigada, invitando a buscar; entonación de pregunta bien marcada y pequeñas pausas de suspense.',
    tag: 'curious',
    prosody: { rate: 0.93, pitch: 1.12, volume: 1 },
  },
  sorpresa: {
    label: 'Sorpresa',
    style: 'Sorpresa genuina y maravillada, como al descubrir algo mágico.',
    tag: 'amazed',
    prosody: { rate: 1, pitch: 1.25, volume: 1 },
  },
  misterio: {
    label: 'Misterio',
    style: 'Misteriosa y cómplice, casi susurrando, como quien cuenta un secreto; muy suave.',
    tag: 'whispers',
    prosody: { rate: 0.85, pitch: 0.95, volume: 0.8 },
  },
  animo: {
    label: 'Ánimo',
    style: 'Tranquilizadora y animosa: paciente y dulce, sin ninguna decepción; transmite "¡tú puedes!".',
    tag: 'warm',
    prosody: { rate: 0.9, pitch: 1.08, volume: 1 },
  },
  ternura: {
    label: 'Ternura',
    style: 'Tierna y muy dulce, lenta y suave, como dando un abrazo con la voz.',
    tag: 'softly',
    prosody: { rate: 0.86, pitch: 1.05, volume: 0.9 },
  },
  divertido: {
    label: 'Divertido',
    style: 'Juguetona y divertida, exagerando con gracia las onomatopeyas y los sonidos de animales.',
    tag: 'playful',
    prosody: { rate: 1.02, pitch: 1.2, volume: 1 },
  },
});

export const DEFAULT_EMOTION = 'narracion';

/** Sinónimos admitidos en etiquetas explícitas `[alegre]`, `[susurro]`, etc. */
const EMOTION_ALIASES = Object.freeze({
  neutral: 'narracion',
  narradora: 'narracion',
  narrar: 'narracion',
  alegre: 'alegria',
  feliz: 'alegria',
  celebrar: 'celebracion',
  fiesta: 'celebracion',
  bravo: 'celebracion',
  curiosa: 'curiosidad',
  curioso: 'curiosidad',
  pregunta: 'curiosidad',
  sorprendida: 'sorpresa',
  sorprendido: 'sorpresa',
  asombro: 'sorpresa',
  susurro: 'misterio',
  secreto: 'misterio',
  misteriosa: 'misterio',
  animar: 'animo',
  calma: 'animo',
  tierna: 'ternura',
  tierno: 'ternura',
  dulce: 'ternura',
  gracioso: 'divertido',
  graciosa: 'divertido',
  jugueton: 'divertido',
  juguetona: 'divertido',
});

/**
 * Minúsculas sin tildes (ñ -> n) para comparar palabras clave.
 * @param {string} text
 */
export function foldText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Normaliza espacios y forma Unicode (NFC) para que la clave sea estable.
 * @param {string} text
 */
export function normalizeText(text) {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Devuelve el id canónico de una emoción (o null si no existe).
 * @param {string | null | undefined} name
 * @returns {string | null}
 */
export function canonicalEmotion(name) {
  if (!name) {
    return null;
  }
  const folded = foldText(name).trim();
  if (Object.prototype.hasOwnProperty.call(EMOTIONS, folded)) {
    return folded;
  }
  return EMOTION_ALIASES[folded] || null;
}

/**
 * Separa una etiqueta de emoción inicial opcional del texto a locutar.
 * Etiquetas desconocidas se dejan intactas en el texto.
 * @param {string} raw
 * @returns {{ text: string, emotion: string | null }}
 */
export function parseVoiceText(raw) {
  const text = normalizeText(raw);
  const match = /^\[([^\]]{2,24})\]\s*/.exec(text);
  if (match) {
    const emotion = canonicalEmotion(match[1]);
    if (emotion) {
      return { text: text.slice(match[0].length).trim(), emotion };
    }
  }
  return { text, emotion: null };
}

/** Reglas por prioridad (se evalúan sobre texto plegado sin tildes). */
const EMOTION_RULES = [
  [
    'celebracion',
    /\b(bravo|genial|lo (has )?conseguido|lo lograste|enhorabuena|fantastic[oa]|increible|hurra|yupi|campeon(a)?|muy bien|perfecto|(te|la|lo|los|las) has encontrado|has encontrado|encontraste|ganaste|has ganado|lo has hecho)\b/,
  ],
  [
    'animo',
    /\b(casi|otra vez|intentalo|no pasa nada|prueba (otra|de nuevo|aqui|por)|tu puedes|sigue buscando|vuelve a|animo|sin prisa|tranquil[oa])\b/,
  ],
  ['misterio', /\b(secreto|sh+|chis+t?|silencio|misterio(s|sa|so)?|susurr\w*|de puntillas|sigilo\w*)\b/],
  ['ternura', /\b(dulces suenos|buenas noches|abrazo\w*|besito\w*|beso\w*|carino|te quiero|a dormir|dormidit\w*)\b/],
  [
    'divertido',
    /\b(cuac|guau|miau|cucu|pio|mu+|be+|oink|quiquiriqui|ja(ja)+|ji(ji)+|nam|toc toc|boing|plaf|achis|tilin|hopla|ring|bum|zas)\b/,
  ],
  ['sorpresa', /(^|[¡\s])(oh+|hala+|anda|ostras|uau|wow)\b/],
];

/**
 * Deduce la emoción a partir de la letra del texto.
 * @param {string} text
 * @returns {string}
 */
export function inferEmotion(text) {
  const folded = foldText(text);
  if (!folded.trim()) {
    return DEFAULT_EMOTION;
  }
  for (const [emotion, regex] of EMOTION_RULES) {
    if (regex.test(folded)) {
      return emotion;
    }
  }
  if (/[¿?]/.test(folded)) {
    return 'curiosidad';
  }
  if (/[¡!]/.test(folded)) {
    return 'alegria';
  }
  return DEFAULT_EMOTION;
}

/**
 * Prioridad: emoción explícita (opción) -> etiqueta en el texto -> deducción automática.
 * @param {string} raw
 * @param {string | null} [explicit]
 */
export function resolveEmotion(raw, explicit = null) {
  const fromOption = canonicalEmotion(explicit);
  if (fromOption) {
    return fromOption;
  }
  const parsed = parseVoiceText(raw);
  return parsed.emotion || inferEmotion(parsed.text);
}

/**
 * Hash no criptográfico estable de 53 bits (cyrb53) en base 36.
 * @param {string} str
 * @param {number} [seed]
 */
export function hashString(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, '0');
}

/**
 * Clave del clip pregenerado para un texto (ignora la etiqueta de emoción inicial).
 * @param {string} raw
 */
export function clipKey(raw) {
  return hashString(parseVoiceText(raw).text);
}
