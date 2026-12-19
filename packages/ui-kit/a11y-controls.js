import { createAppStore } from './storage.js';

const FONT_SCALES = [
  { id: 'normal', label: 'A', title: 'Tamaño normal', value: '1' },
  { id: 'large', label: 'A+', title: 'Letra grande', value: '1.2' },
  { id: 'xlarge', label: 'A++', title: 'Letra muy grande', value: '1.42' },
];

/**
 * Monta los controles accesibles (A / A+ / A++ y Alto Contraste AAA)
 * con persistencia local por aplicación.
 * @param {HTMLElement | null} container
 * @param {string} storagePrefix
 */
export function initA11yControls(container, storagePrefix = 'familia-a11y') {
  if (typeof document === 'undefined' || !container) {
    return null;
  }

  const store = createAppStore(storagePrefix);
  const root = document.documentElement;

  let currentScale = store.get('fontScale', 'normal');
  let highContrast = Boolean(store.get('highContrast', false));

  const applyPreferences = () => {
    const scaleEntry = FONT_SCALES.find((item) => item.id === currentScale) || FONT_SCALES[0];
    root.style.setProperty('--font-scale', scaleEntry.value);
    if (highContrast) {
      root.setAttribute('data-contrast', 'high');
    } else {
      root.removeAttribute('data-contrast');
    }
  };

  container.innerHTML = '';
  container.classList.add('a11y-toolbar');
  container.setAttribute('role', 'region');
  container.setAttribute('aria-label', 'Opciones de lectura y contraste');

  const label = document.createElement('span');
  label.className = 'a11y-toolbar__label';
  label.textContent = 'Vista:';
  container.appendChild(label);

  const scaleButtons = FONT_SCALES.map((entry) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost';
    btn.textContent = entry.label;
    btn.title = entry.title;
    btn.setAttribute('aria-label', entry.title);
    btn.dataset.scaleId = entry.id;
    btn.addEventListener('click', () => {
      currentScale = entry.id;
      store.set('fontScale', currentScale);
      syncUI();
    });
    container.appendChild(btn);
    return btn;
  });

  const contrastBtn = document.createElement('button');
  contrastBtn.type = 'button';
  contrastBtn.className = 'btn btn-ghost';
  contrastBtn.textContent = 'Alto contraste';
  contrastBtn.addEventListener('click', () => {
    highContrast = !highContrast;
    store.set('highContrast', highContrast);
    syncUI();
  });
  container.appendChild(contrastBtn);

  function syncUI() {
    applyPreferences();
    for (const btn of scaleButtons) {
      btn.setAttribute('aria-pressed', String(btn.dataset.scaleId === currentScale));
    }
    contrastBtn.setAttribute('aria-pressed', String(highContrast));
  }

  syncUI();
  return {
    getState: () => ({ fontScale: currentScale, highContrast }),
  };
}

/**
 * Solicita mantener la pantalla encendida (útil en recetarios o lecturas largas).
 * Degrada de forma segura si el navegador no soporta Screen Wake Lock API.
 * @returns {Promise<WakeLockSentinel | null>}
 */
export async function requestWakeLock() {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.wakeLock &&
      typeof navigator.wakeLock.request === 'function'
    ) {
      return await navigator.wakeLock.request('screen');
    }
  } catch {
    return null;
  }
  return null;
}
