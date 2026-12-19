/**
 * Biblioteca de elementos vectoriales estilo cuento infantil:
 * 1. Props frontales (foregroundProps) detrás de los cuales se esconde el personaje.
 * 2. Señuelos simpáticos (decoys) que reaccionan con animación y voz amable al tocarlos.
 */

const PROP_SVGS = {
  'arbusto-rosas': `
    <svg viewBox="0 0 180 120" aria-hidden="true">
      <ellipse cx="90" cy="82" rx="78" ry="34" fill="#15803d"/>
      <circle cx="48" cy="68" r="32" fill="#22c55e"/>
      <circle cx="92" cy="58" r="38" fill="#16a34a"/>
      <circle cx="134" cy="70" r="30" fill="#22c55e"/>
      <circle cx="46" cy="64" r="11" fill="#fb7185"/><circle cx="46" cy="64" r="4.5" fill="#fef08a"/>
      <circle cx="88" cy="52" r="12" fill="#f43f5e"/><circle cx="88" cy="52" r="5" fill="#fef08a"/>
      <circle cx="128" cy="68" r="10.5" fill="#f472b6"/><circle cx="128" cy="68" r="4.2" fill="#fef08a"/>
      <circle cx="70" cy="84" r="9.5" fill="#fbcfe8"/><circle cx="110" cy="82" r="10" fill="#fb7185"/>
    </svg>`,

  'fuente-magica': `
    <svg viewBox="0 0 180 125" aria-hidden="true">
      <path d="M58 55 Q90 12 122 55" fill="none" stroke="#7dd3fc" stroke-width="9" stroke-linecap="round"/>
      <path d="M72 56 Q90 26 108 56" fill="none" stroke="#bae6fd" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="90" cy="72" rx="68" ry="22" fill="#38bdf8" stroke="#fef9c3" stroke-width="6"/>
      <path d="M24 72 C28 106 152 106 156 72 Z" fill="#f5f5f4" stroke="#d6d3d1" stroke-width="4"/>
      <rect x="64" y="98" width="52" height="16" rx="7" fill="#e7e5e4" stroke="#d6d3d1" stroke-width="3"/>
    </svg>`,

  'carruaje-flores': `
    <svg viewBox="0 0 190 130" aria-hidden="true">
      <ellipse cx="95" cy="74" rx="56" ry="38" fill="#fbcfe8" stroke="#facc15" stroke-width="6"/>
      <path d="M46 76 Q95 104 144 76" fill="#f472b6"/>
      <circle cx="54" cy="108" r="16" fill="#fef08a" stroke="#ca8a04" stroke-width="4"/>
      <circle cx="136" cy="108" r="16" fill="#fef08a" stroke="#ca8a04" stroke-width="4"/>
      <circle cx="95" cy="56" r="10" fill="#fff1f2" stroke="#facc15" stroke-width="3"/>
    </svg>`,

  'pastel-real': `
    <svg viewBox="0 0 170 130" aria-hidden="true">
      <ellipse cx="85" cy="112" rx="72" ry="12" fill="#fde047" stroke="#ca8a04" stroke-width="3"/>
      <rect x="28" y="72" width="114" height="38" rx="12" fill="#fbcfe8" stroke="#f472b6" stroke-width="4"/>
      <path d="M28 82 Q44 94 60 82 T92 82 T124 82 T142 82" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
      <rect x="48" y="42" width="74" height="32" rx="10" fill="#fef08a" stroke="#f59e0b" stroke-width="3.5"/>
      <circle cx="66" cy="40" r="6" fill="#fb7185"/><circle cx="85" cy="38" r="7" fill="#f43f5e"/><circle cx="104" cy="40" r="6" fill="#fb7185"/>
    </svg>`,

  'cortina-real': `
    <svg viewBox="0 0 170 140" aria-hidden="true">
      <rect x="16" y="18" width="138" height="12" rx="6" fill="#eab308"/>
      <path d="M24 28 C22 76 34 108 20 132 L78 132 C90 96 82 64 78 28 Z" fill="#db2777" stroke="#fef08a" stroke-width="4"/>
      <path d="M92 28 C88 64 82 96 94 132 L150 132 C136 108 148 76 146 28 Z" fill="#be185d" stroke="#fef08a" stroke-width="4"/>
      <circle cx="52" cy="84" r="8" fill="#facc15"/><circle cx="118" cy="84" r="8" fill="#facc15"/>
    </svg>`,

  'mesa-regalos': `
    <svg viewBox="0 0 180 125" aria-hidden="true">
      <rect x="24" y="68" width="132" height="46" rx="14" fill="#c084fc" stroke="#facc15" stroke-width="4"/>
      <path d="M24 76 Q56 96 90 76 Q124 96 156 76" fill="#f3e8ff"/>
      <rect x="42" y="36" width="38" height="34" rx="6" fill="#fb7185" stroke="#fff" stroke-width="3"/>
      <line x1="61" y1="36" x2="61" y2="70" stroke="#fef08a" stroke-width="6"/>
      <rect x="96" y="42" width="42" height="28" rx="6" fill="#38bdf8" stroke="#fff" stroke-width="3"/>
      <line x1="117" y1="42" x2="117" y2="70" stroke="#fef08a" stroke-width="6"/>
    </svg>`,

  'nube-arcoiris': `
    <svg viewBox="0 0 190 125" aria-hidden="true">
      <path d="M36 74 A58 46 0 0 1 154 74" fill="none" stroke="#fb7185" stroke-width="10"/>
      <path d="M44 74 A50 38 0 0 1 146 74" fill="none" stroke="#facc15" stroke-width="9"/>
      <path d="M52 74 A42 30 0 0 1 138 74" fill="none" stroke="#38bdf8" stroke-width="8"/>
      <ellipse cx="95" cy="88" rx="74" ry="26" fill="#ffffff"/>
      <circle cx="52" cy="78" r="26" fill="#ffffff"/>
      <circle cx="94" cy="70" r="30" fill="#ffffff"/>
      <circle cx="136" cy="80" r="24" fill="#ffffff"/>
      <path d="M84 86 Q95 94 106 86" fill="none" stroke="#f472b6" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`,

  'torre-cristal': `
    <svg viewBox="0 0 165 135" aria-hidden="true">
      <polygon points="40,56 82,14 125,56" fill="#f472b6" stroke="#fef08a" stroke-width="4"/>
      <rect x="46" y="56" width="73" height="70" rx="10" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="4"/>
      <path d="M68 126 L68 88 A14 14 0 0 1 96 88 L96 126 Z" fill="#bae6fd" stroke="#facc15" stroke-width="3.5"/>
      <circle cx="82" cy="36" r="6" fill="#fef08a"/>
    </svg>`,
};

const DECOY_SVGS = {
  unicornio: `
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="66" r="40" fill="#ffffff" stroke="#fbcfe8" stroke-width="5"/>
      <polygon points="54,28 60,4 66,28" fill="#facc15" stroke="#ca8a04" stroke-width="2.5"/>
      <path d="M32 48 C22 34 38 26 44 40" fill="#f472b6"/>
      <path d="M88 48 C98 34 82 26 76 40" fill="#c084fc"/>
      <circle cx="47" cy="63" r="4.5" fill="#1e293b"/><circle cx="73" cy="63" r="4.5" fill="#1e293b"/>
      <ellipse cx="60" cy="78" rx="18" ry="12" fill="#fce7f3"/>
      <path d="M52 79 Q60 86 68 79" fill="none" stroke="#db2777" stroke-width="3" stroke-linecap="round"/>
    </svg>`,

  ranita: `
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <ellipse cx="60" cy="74" rx="40" ry="30" fill="#4ade80" stroke="#15803d" stroke-width="4"/>
      <circle cx="42" cy="46" r="13" fill="#4ade80" stroke="#15803d" stroke-width="3.5"/>
      <circle cx="78" cy="46" r="13" fill="#4ade80" stroke="#15803d" stroke-width="3.5"/>
      <circle cx="42" cy="46" r="5" fill="#1e293b"/><circle cx="78" cy="46" r="5" fill="#1e293b"/>
      <polygon points="48,32 53,16 60,25 67,16 72,32" fill="#facc15" stroke="#b45309" stroke-width="2.5"/>
      <path d="M42 78 Q60 92 78 78" fill="none" stroke="#14532d" stroke-width="4" stroke-linecap="round"/>
    </svg>`,

  gatito: `
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <polygon points="28,54 32,22 54,40" fill="#fed7aa" stroke="#fb923c" stroke-width="3.5"/>
      <polygon points="92,54 88,22 66,40" fill="#fed7aa" stroke="#fb923c" stroke-width="3.5"/>
      <circle cx="60" cy="66" r="36" fill="#ffedd5" stroke="#fb923c" stroke-width="4"/>
      <circle cx="47" cy="63" r="4.5" fill="#1e293b"/><circle cx="73" cy="63" r="4.5" fill="#1e293b"/>
      <polygon points="56,72 64,72 60,78" fill="#fb7185"/>
      <path d="M46 98 L60 90 L74 98 L60 106 Z" fill="#ec4899"/>
    </svg>`,

  hada: `
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <ellipse cx="34" cy="64" rx="22" ry="15" fill="#bae6fd" opacity="0.85" transform="rotate(-20 34 64)"/>
      <ellipse cx="86" cy="64" rx="22" ry="15" fill="#bae6fd" opacity="0.85" transform="rotate(20 86 64)"/>
      <circle cx="60" cy="56" r="24" fill="#ffe0c4" stroke="#f9a8d4" stroke-width="3.5"/>
      <path d="M38 52 C42 30 78 30 82 52 Z" fill="#facc15"/>
      <circle cx="52" cy="57" r="3.8" fill="#1e293b"/><circle cx="68" cy="57" r="3.8" fill="#1e293b"/>
      <path d="M53 66 Q60 72 67 66" fill="none" stroke="#db2777" stroke-width="3" stroke-linecap="round"/>
      <path d="M44 102 L60 76 L76 102 Z" fill="#c084fc"/>
    </svg>`,

  dragoncito: `
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <ellipse cx="30" cy="66" rx="16" ry="12" fill="#f472b6"/>
      <ellipse cx="90" cy="66" rx="16" ry="12" fill="#f472b6"/>
      <circle cx="60" cy="66" r="35" fill="#a78bfa" stroke="#7c3aed" stroke-width="4"/>
      <polygon points="46,34 50,18 56,33" fill="#fde047"/>
      <polygon points="64,33 70,18 74,34" fill="#fde047"/>
      <circle cx="48" cy="62" r="4.5" fill="#1e293b"/><circle cx="72" cy="62" r="4.5" fill="#1e293b"/>
      <ellipse cx="60" cy="78" rx="18" ry="11" fill="#ddd6fe"/>
      <path d="M51 79 Q60 86 69 79" fill="none" stroke="#5b21b6" stroke-width="3.2" stroke-linecap="round"/>
    </svg>`,

  cofre: `
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <rect x="22" y="54" width="76" height="44" rx="8" fill="#d97706" stroke="#fef08a" stroke-width="4"/>
      <path d="M22 56 C26 32 94 32 98 56 Z" fill="#f59e0b" stroke="#fef08a" stroke-width="4"/>
      <rect x="53" y="50" width="14" height="18" rx="4" fill="#fef08a" stroke="#92400e" stroke-width="2.5"/>
      <path d="M60 18 L63 26 L71 29 L63 32 L60 40 L57 32 L49 29 L57 26 Z" fill="#fef08a"/>
    </svg>`,
};

export function renderForegroundPropSvg(propType) {
  return PROP_SVGS[propType] || PROP_SVGS['arbusto-rosas'];
}

export function renderDecoySvg(iconType) {
  return DECOY_SVGS[iconType] || DECOY_SVGS.unicornio;
}
