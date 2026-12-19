/**
 * Personajes de voz de "Busca a la Princesa Nalúa" (se publica: sin secretos).
 *
 * - `voice`: voz precargada de Gemini TTS. Para probar otras: `node harness/generate-voice.mjs busca-princesa --audition`.
 * - `profile`: cómo debe sonar el personaje (lo lee Gemini como dirección de actor).
 * - `fallback`: ajuste de la voz del dispositivo cuando aún no hay clip generado.
 *
 * Si cambias `voice` o `profile`, `node harness/generate-voice.mjs busca-princesa` regenera solo lo afectado.
 */
export const VOICE_CHARACTERS = Object.freeze({
  narradora: {
    label: 'Narradora del cuento',
    voice: 'Sulafat',
    profile:
      'Cuentacuentos española de unos 35 años: voz cálida, dulce y muy expresiva, que narra una aventura de princesas a una niña de 4 años.',
    fallback: { rate: 0.97, pitch: 1.05 },
  },
  hada: {
    label: 'Hada Estrellita (ayudante)',
    voice: 'Leda',
    profile:
      'Hada ayudante joven, chispeante y risueña; voz aguda pero natural (nada caricaturesca) que anima con cariño a una niña de 4 años a encontrar a la princesa y sus objetos mágicos.',
    fallback: { rate: 1, pitch: 1.2 },
  },
});

export const DEFAULT_CHARACTER = 'narradora';

/** Qué personaje dice cada tipo de frase (lo usan app.js y voice.config.mjs). */
export const VOICE_ROLES = Object.freeze({
  worldIntro: 'narradora',
  outfitClue: 'narradora',
  bonusClue: 'narradora',
  decoy: 'narradora',
  hint: 'hada',
  hintWave: 'hada',
  bonusFound: 'hada',
  found: 'hada',
});
