import { initA11yControls } from '../../packages/ui-kit/a11y-controls.js';
import { createAppStore } from '../../packages/ui-kit/storage.js';
import { parseVoiceText } from '../../packages/voice-kit/emotion.js';
import { createSoundController } from './audio.js';
import {
  evaluateMultiTargetTap,
  nextHintStage,
  nextZoomLevel,
  pickRoundTargets,
  resolveWorldHero,
} from './engine.js';
import { renderDecoySvg, renderForegroundPropSvg } from './sprites.js';
import { VOICE_ROLES } from './voice.characters.js';

/**
 * Construye el saludo de bienvenida (exportado para tests unitarios).
 * @param {string} title
 * @returns {string}
 */
export function formatWelcome(title) {
  const cleanTitle = String(title || '').trim() || 'la Princesa Nalúa';
  return `¡Vamos a buscar a ${cleanTitle}!`;
}

async function initBrowserGame() {
  const store = createAppStore('busca-princesa');
  const sound = createSoundController(store);
  sound.preload?.();

  initA11yControls(document.getElementById('a11y-controls'), 'busca-princesa-a11y');

  const els = {
    heroBtn: document.getElementById('hero-target-btn'),
    heroBadgeImg: document.getElementById('hero-badge-img'),
    appTitle: document.getElementById('app-title'),
    worldTabs: document.getElementById('world-tabs'),
    starsCounter: document.getElementById('stars-counter'),
    hintBtn: document.getElementById('hint-btn'),
    zoomBtn: document.getElementById('zoom-btn'),
    zoomLabel: document.getElementById('zoom-label'),
    soundBtn: document.getElementById('sound-btn'),
    soundIcon: document.getElementById('sound-icon'),
    questBar: document.getElementById('quest-bar'),
    questItems: document.getElementById('quest-items'),
    quickNextBtn: document.getElementById('quick-next-btn'),
    storyMessage: document.getElementById('story-message'),
    placeholderPill: document.getElementById('placeholder-pill'),
    stageViewport: document.getElementById('stage-viewport'),
    stageCanvas: document.getElementById('stage-canvas'),
    worldBg: document.getElementById('world-bg'),
    decoysLayer: document.getElementById('decoys-layer'),
    hidingLayer: document.getElementById('hiding-layer'),
    effectsLayer: document.getElementById('effects-layer'),
    wantedModal: document.getElementById('wanted-modal'),
    wantedModalTitle: document.getElementById('wanted-modal-title'),
    wantedFullSprite: document.getElementById('wanted-full-sprite'),
    wantedClueText: document.getElementById('wanted-clue-text'),
    closeWantedBtn: document.getElementById('close-wanted-btn'),
    celebrationModal: document.getElementById('celebration-modal'),
    celebrationAvatar: document.getElementById('celebration-avatar'),
    celebrationTitle: document.getElementById('celebration-title'),
    celebrationText: document.getElementById('celebration-text'),
    replayWorldBtn: document.getElementById('replay-world-btn'),
    nextWorldBtn: document.getElementById('next-world-btn'),
  };

  const response = await fetch('./data/worlds.json');
  const config = await response.json();

  const state = {
    worldIndex: 0,
    activeHero: null,
    roundTargets: [],
    foundTargetIds: new Set(),
    focusedTargetId: 'hero',
    lastSpotsByWorld: {},
    hintStage: 0,
    allCompletedInRound: false,
    zoomLevel: 1,
    stars: Number(store.get('stars', 0)) || 0,
    autoHintTimer: null,
    dragMoved: false,
  };

  function getCurrentWorld() {
    return config.worlds[state.worldIndex];
  }

  function getCurrentAspect(world) {
    return Number(world?.aspectRatio || config.settings?.aspectRatio) || 1.7778;
  }

  function getFocusedTarget() {
    const byId = state.roundTargets.find(
      (t) => t.id === state.focusedTargetId && !state.foundTargetIds.has(t.id),
    );
    if (byId) return byId;
    return state.roundTargets.find((t) => !state.foundTargetIds.has(t.id)) || state.roundTargets[0];
  }

  function syncSoundButton() {
    const muted = sound.isMuted();
    els.soundIcon.textContent = muted ? '🔇' : '🔊';
    els.soundBtn.setAttribute('aria-pressed', String(muted));
  }

  function syncStars() {
    els.starsCounter.textContent = `⭐ ${state.stars}`;
  }

  function syncZoomUI() {
    els.stageCanvas.style.width = `${Math.round(state.zoomLevel * 100)}%`;
    els.stageViewport.classList.toggle('is-zoomed', state.zoomLevel > 1);
    els.zoomLabel.textContent = `${state.zoomLevel}x`;
    els.zoomBtn.setAttribute('aria-pressed', String(state.zoomLevel > 1));
  }

  function setBannerMessage(text) {
    els.storyMessage.textContent = text;
  }

  function clearHintEffects() {
    els.effectsLayer.querySelector('#active-hint-halo')?.remove();
    for (const img of els.hidingLayer.querySelectorAll('.hero-crowd-sprite.is-waving')) {
      img.classList.remove('is-waving');
    }
    state.hintStage = 0;
  }

  function clearAutoHintTimer() {
    if (state.autoHintTimer) {
      clearTimeout(state.autoHintTimer);
      state.autoHintTimer = null;
    }
    els.hintBtn.classList.remove('hud-btn--pulse');
  }

  function scheduleAutoHintPulse(world) {
    clearAutoHintTimer();
    const baseSec = Number(config.settings?.autoHintSeconds) || 28;
    const waitSec =
      world?.difficulty === 'gigante'
        ? 55
        : world?.difficulty === 'experto'
          ? Math.max(42, baseSec + 15)
          : baseSec;
    state.autoHintTimer = setTimeout(() => {
      if (!state.allCompletedInRound) {
        els.hintBtn.classList.add('hud-btn--pulse');
      }
    }, waitSec * 1000);
  }

  function openWantedModalFor(target) {
    if (!target) return;
    els.wantedModalTitle.textContent = target.isHero
      ? '¡Así va vestida Nalúa!'
      : `¡Busca: ${target.displayName}!`;
    els.wantedFullSprite.src = target.spriteSrc;
    els.wantedFullSprite.alt = target.displayName;
    const clue = target.outfitClue || `Busca ${target.displayName} en la lámina.`;
    els.wantedClueText.textContent = parseVoiceText(clue).text;
    els.wantedModal.hidden = false;

    sound.playHintSparkle();
    sound.speak(clue, {
      src: target.isHero ? state.activeHero?.audioIntroSrc : null,
      character: target.isHero ? VOICE_ROLES.outfitClue : VOICE_ROLES.bonusClue,
    });
  }

  function syncTopMedalToFocused() {
    const focused = getFocusedTarget();
    if (!focused) return;
    els.heroBadgeImg.src = focused.badgeSrc;
    els.appTitle.textContent = focused.shortLabel;
  }

  function renderWorldTabs() {
    els.worldTabs.innerHTML = '';
    config.worlds.forEach((world, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isGiant = world.difficulty === 'gigante';
      const isExpert = world.difficulty === 'experto';
      btn.className = `world-tab-btn${isGiant ? ' world-tab-btn--giant' : isExpert ? ' world-tab-btn--expert' : ''}`;
      btn.setAttribute('aria-current', String(idx === state.worldIndex));
      const badgeHtml = isGiant
        ? '<span class="expert-star" title="Mapa Gigante">★★</span>'
        : isExpert
          ? '<span class="expert-star" title="Nivel Experto">★</span>'
          : '';
      btn.innerHTML = `<span aria-hidden="true">${world.icon || '✨'}</span><span>${world.shortLabel || world.title}</span>${badgeHtml}`;
      btn.addEventListener('click', () => {
        loadWorld(idx, true);
      });
      els.worldTabs.appendChild(btn);
    });
  }

  function renderQuestBar() {
    els.questItems.innerHTML = '';
    const focused = getFocusedTarget();

    for (const target of state.roundTargets) {
      const isFound = state.foundTargetIds.has(target.id);
      const isFocused = !isFound && focused?.id === target.id;

      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `quest-chip${isFound ? ' is-found' : ''}${isFocused ? ' is-focused' : ''}`;
      chip.setAttribute('aria-pressed', String(isFocused));
      chip.innerHTML = `
        <img src="${target.badgeSrc}" alt="" width="44" height="44">
        <span>${target.shortLabel}</span>
        <span class="quest-chip__status" aria-hidden="true">${isFound ? '✅' : '🔎'}</span>
      `;
      chip.addEventListener('click', () => {
        if (!isFound) {
          state.focusedTargetId = target.id;
          clearHintEffects();
          syncTopMedalToFocused();
          renderQuestBar();
        }
        openWantedModalFor(target);
      });
      els.questItems.appendChild(chip);
    }

    const heroAlreadyFound = state.foundTargetIds.has('hero');
    els.quickNextBtn.hidden = !(heroAlreadyFound && !state.allCompletedInRound);
  }

  function renderDecoys(world) {
    els.decoysLayer.innerHTML = '';
    for (const decoy of world.decoys) {
      const el = document.createElement('div');
      el.dataset.decoyId = decoy.id;
      el.style.left = `${decoy.x * 100}%`;
      el.style.top = `${decoy.y * 100}%`;
      if (decoy.visual === 'sprite') {
        el.className = 'decoy-marker decoy-marker--sprite';
        el.innerHTML = renderDecoySvg(decoy.icon);
      } else {
        el.className = 'decoy-marker decoy-marker--hotspot';
      }
      els.decoysLayer.appendChild(el);
    }
  }

  function syncBannerBadges(activeHero, world) {
    els.celebrationAvatar.src = activeHero.badgeSrc;

    if (activeHero.isPlaceholder) {
      els.placeholderPill.textContent = 'Personaje provisional';
      els.placeholderPill.hidden = false;
    } else if (world?.difficulty === 'gigante') {
      els.placeholderPill.textContent = '🗺️ Súper Lámina Gigante (amplía hasta 4x 🔍)';
      els.placeholderPill.hidden = false;
    } else if (world?.difficulty === 'experto') {
      els.placeholderPill.textContent = '🔥 Nivel Experto (usa la lupa 🔍)';
      els.placeholderPill.hidden = false;
    } else {
      els.placeholderPill.hidden = true;
    }
  }

  function renderAllTargets(targets, world) {
    els.hidingLayer.innerHTML = '';
    els.effectsLayer.innerHTML = '';

    const baseWidthPct =
      Number(world?.baseHeroWidthPct || config.settings?.baseHeroWidthPct) || 3.2;

    for (const target of targets) {
      const spot = target.spot;
      const mode = spot.mode || 'crowd';
      const group = document.createElement('div');
      group.className = 'hiding-group';
      group.dataset.targetId = target.id;
      group.style.left = `${spot.x * 100}%`;
      group.style.top = `${spot.y * 100}%`;

      const scale = (Number(spot.scale) || 1) * (Number(target.widthMultiplier) || 1);
      group.style.width = `${(baseWidthPct * scale).toFixed(2)}%`;

      if (mode === 'crowd' || mode === 'layered') {
        const spriteImg = document.createElement('img');
        spriteImg.dataset.spriteFor = target.id;
        spriteImg.className = `hero-crowd-sprite${spot.flipX ? ' is-flipped' : ''}`;
        spriteImg.src = target.spriteSrc;
        spriteImg.alt = target.displayName;
        spriteImg.draggable = false;

        if (typeof spot.cropBottom === 'number' && spot.cropBottom > 0) {
          const pct = Math.round(spot.cropBottom * 100);
          spriteImg.style.clipPath = `inset(0 0 ${pct}% 0)`;
        }

        group.appendChild(spriteImg);

        if (mode === 'layered' && spot.propType) {
          const propEl = document.createElement('div');
          propEl.className = 'foreground-prop';
          propEl.innerHTML = renderForegroundPropSvg(spot.propType);
          group.appendChild(propEl);
        }
      }

      els.hidingLayer.appendChild(group);
    }
  }

  function loadWorld(index, announce = false) {
    state.worldIndex = (index + config.worlds.length) % config.worlds.length;
    const world = getCurrentWorld();
    const activeHero = resolveWorldHero(config, world);
    const prevMap = state.lastSpotsByWorld[world.id] || {};
    const roundTargets = pickRoundTargets(config, world, prevMap);

    const updatedPrev = { ...prevMap };
    for (const t of roundTargets) {
      updatedPrev[t.id] = t.spot.id;
    }
    state.lastSpotsByWorld[world.id] = updatedPrev;

    state.activeHero = activeHero;
    state.roundTargets = roundTargets;
    state.foundTargetIds = new Set();
    state.focusedTargetId = 'hero';
    state.hintStage = 0;
    state.allCompletedInRound = false;

    // Si veníamos de zoom 4x en el mapa gigante y pasamos a uno normal, ajustar zoom
    if (world.difficulty !== 'gigante' && state.zoomLevel > 2.7) {
      state.zoomLevel = 1;
    }

    const aspect = getCurrentAspect(world);
    els.stageCanvas.style.aspectRatio = String(aspect);

    els.celebrationModal.hidden = true;
    els.worldBg.src = world.bgSrc;
    els.worldBg.alt = world.title;

    syncZoomUI();
    syncBannerBadges(activeHero, world);
    syncTopMedalToFocused();
    renderWorldTabs();
    renderQuestBar();
    renderDecoys(world);
    renderAllTargets(roundTargets, world);
    setBannerMessage(`${world.title}: ${parseVoiceText(world.subtitle).text}`);
    scheduleAutoHintPulse(world);

    if (announce) {
      sound.speak(world.subtitle, {
        src: activeHero.audioIntroSrc,
        character: VOICE_ROLES.worldIntro,
      });
    }
  }

  function spawnTapRipple(normX, normY) {
    const ripple = document.createElement('div');
    ripple.className = 'tap-ripple';
    ripple.style.left = `${normX * 100}%`;
    ripple.style.top = `${normY * 100}%`;
    els.effectsLayer.appendChild(ripple);
    setTimeout(() => ripple.remove(), 520);
  }

  function applyHint() {
    if (state.allCompletedInRound) {
      return;
    }
    const target = getFocusedTarget();
    if (!target || !target.spot) {
      return;
    }
    const world = getCurrentWorld();
    const isGiant = world?.difficulty === 'gigante';
    const isExpert = world?.difficulty === 'experto';

    state.hintStage = nextHintStage(state.hintStage);
    els.hintBtn.classList.remove('hud-btn--pulse');
    sound.playHintSparkle();

    let halo = document.getElementById('active-hint-halo');
    if (!halo) {
      halo = document.createElement('div');
      halo.id = 'active-hint-halo';
      halo.className = `hint-halo${isGiant ? ' hint-halo--giant' : isExpert ? ' hint-halo--expert' : ''}`;
      const offset = isGiant ? 0.04 : isExpert ? 0.055 : 0.035;
      const jitterX = target.spot.x > 0.5 ? -offset : offset;
      halo.style.left = `${(target.spot.x + jitterX) * 100}%`;
      halo.style.top = `${target.spot.y * 100}%`;
      els.effectsLayer.appendChild(halo);
    }

    const hintMsg =
      target.spot.hintText ||
      `Busca ${target.displayName} dentro del círculo mágico de estrellitas.`;
    setBannerMessage(`🪄 (${target.shortLabel}) ${parseVoiceText(hintMsg).text}`);

    if (state.hintStage >= 2) {
      halo.style.left = `${target.spot.x * 100}%`;
      halo.classList.add('hint-halo--tight');
      const spriteEl = els.hidingLayer.querySelector(`[data-sprite-for="${target.id}"]`);
      spriteEl?.classList.add('is-waving');
      const waveLine = target.isHero
        ? state.activeHero.phrases.hintWave
        : `¡Mira cómo se mueve ${target.shortLabel}!`;
      sound.speak(waveLine, { character: VOICE_ROLES.hintWave });
    } else {
      sound.speak(hintMsg, { character: VOICE_ROLES.hint });
    }

    if (state.zoomLevel > 1) {
      const targetLeft =
        target.spot.x * els.stageCanvas.scrollWidth - els.stageViewport.clientWidth / 2;
      const targetTop =
        target.spot.y * els.stageCanvas.scrollHeight - els.stageViewport.clientHeight / 2;
      els.stageViewport.scrollTo({
        left: Math.max(0, targetLeft),
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
    }
  }

  function handleTargetFound(target, allCompleted, remainingCount) {
    state.foundTargetIds.add(target.id);
    clearHintEffects();

    const world = getCurrentWorld();
    const gained = target.isHero
      ? world?.difficulty === 'gigante'
        ? 3
        : world?.difficulty === 'experto'
          ? 2
          : 1
      : 1;
    state.stars += gained;
    store.set('stars', state.stars);
    syncStars();

    const groupEl = els.hidingLayer.querySelector(`[data-target-id="${target.id}"]`);
    const spriteEl = els.hidingLayer.querySelector(`[data-sprite-for="${target.id}"]`);
    spriteEl?.classList.remove('is-waving');
    spriteEl?.classList.add('is-found');
    if (groupEl && !groupEl.querySelector('.found-pin')) {
      const pin = document.createElement('span');
      pin.className = 'found-pin';
      pin.textContent = '✓';
      groupEl.appendChild(pin);
    }

    // Avanzar el foco al siguiente objetivo pendiente
    const nextPending = state.roundTargets.find((t) => !state.foundTargetIds.has(t.id));
    if (nextPending) {
      state.focusedTargetId = nextPending.id;
    }

    syncTopMedalToFocused();
    renderQuestBar();
    sound.playFoundFanfare();

    if (allCompleted) {
      state.allCompletedInRound = true;
      clearAutoHintTimer();
      const winMsg =
        state.roundTargets.length > 1
          ? `¡Increíble, Nalúa! ¡Encontraste a ${state.activeHero.displayName} y todos los objetos mágicos!`
          : state.activeHero.phrases.found;
      setBannerMessage(`🌟 ${parseVoiceText(winMsg).text}`);
      sound.speak(target.foundMessage, {
        src: target.isHero ? state.activeHero.audioFoundSrc : null,
        character: target.isHero ? VOICE_ROLES.found : VOICE_ROLES.bonusFound,
      });

      setTimeout(() => {
        if (state.allCompletedInRound) {
          els.celebrationTitle.textContent = '¡Misión completada!';
          els.celebrationText.textContent = parseVoiceText(winMsg).text;
          els.celebrationModal.hidden = false;
        }
      }, 950);
    } else {
      const suffix =
        remainingCount === 1
          ? `¡Ya solo falta ${nextPending?.shortLabel || '1 cosa'}!`
          : `¡Genial! Faltan ${remainingCount} por encontrar arriba.`;
      setBannerMessage(`✅ ${parseVoiceText(target.foundMessage).text} ${suffix}`);
      sound.speak(target.foundMessage, {
        src: target.isHero ? state.activeHero.audioFoundSrc : null,
        character: target.isHero ? VOICE_ROLES.found : VOICE_ROLES.bonusFound,
      });
      scheduleAutoHintPulse(world);
    }
  }

  let pointerDown = false;
  let startX = 0;
  let startY = 0;
  let startScrollLeft = 0;
  let startScrollTop = 0;

  els.stageViewport.addEventListener('pointerdown', (ev) => {
    if (state.zoomLevel <= 1 || ev.pointerType === 'touch') {
      state.dragMoved = false;
      return;
    }
    pointerDown = true;
    state.dragMoved = false;
    startX = ev.clientX;
    startY = ev.clientY;
    startScrollLeft = els.stageViewport.scrollLeft;
    startScrollTop = els.stageViewport.scrollTop;
    els.stageViewport.classList.add('is-dragging');
  });

  window.addEventListener('pointermove', (ev) => {
    if (!pointerDown) {
      return;
    }
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (Math.hypot(dx, dy) > 8) {
      state.dragMoved = true;
      els.stageViewport.scrollLeft = startScrollLeft - dx;
      els.stageViewport.scrollTop = startScrollTop - dy;
    }
  });

  window.addEventListener('pointerup', () => {
    if (pointerDown) {
      pointerDown = false;
      els.stageViewport.classList.remove('is-dragging');
    }
  });

  syncSoundButton();
  syncStars();
  loadWorld(0, false);

  els.stageCanvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  els.stageCanvas.addEventListener('click', (ev) => {
    if (state.dragMoved) {
      state.dragMoved = false;
      return;
    }
    if (state.allCompletedInRound || state.roundTargets.length === 0) {
      return;
    }
    const rect = els.stageCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const tapPoint = {
      x: (ev.clientX - rect.left) / rect.width,
      y: (ev.clientY - rect.top) / rect.height,
    };

    spawnTapRipple(tapPoint.x, tapPoint.y);

    const world = getCurrentWorld();
    const outcome = evaluateMultiTargetTap(
      tapPoint,
      state.roundTargets,
      state.foundTargetIds,
      world.decoys,
      getCurrentAspect(world),
    );

    if (outcome.type === 'found-target') {
      handleTargetFound(outcome.target, outcome.allCompleted, outcome.remainingCount);
      return;
    }

    if (outcome.type === 'already-found') {
      sound.playHintSparkle();
      setBannerMessage(`✅ Ya encontraste: ${outcome.target.displayName}. ¡Mira qué falta arriba!`);
      return;
    }

    if (outcome.type === 'decoy') {
      sound.playDecoyChime();
      setBannerMessage(`✨ ${parseVoiceText(outcome.decoy.message).text}`);
      sound.speak(outcome.decoy.message, { character: VOICE_ROLES.decoy });
      const marker = els.decoysLayer.querySelector(`[data-decoy-id="${outcome.decoy.id}"]`);
      if (marker) {
        marker.classList.remove('is-bouncing');
        void marker.offsetWidth;
        marker.classList.add('is-bouncing');
      }
      return;
    }

    sound.playDecoyChime();
  });

  els.heroBtn.addEventListener('click', () => {
    openWantedModalFor(getFocusedTarget());
  });

  els.closeWantedBtn.addEventListener('click', () => {
    els.wantedModal.hidden = true;
  });

  els.hintBtn.addEventListener('click', () => {
    applyHint();
  });

  els.zoomBtn.addEventListener('click', () => {
    const isGiant = getCurrentWorld()?.difficulty === 'gigante';
    state.zoomLevel = nextZoomLevel(state.zoomLevel, isGiant);
    syncZoomUI();
  });

  els.soundBtn.addEventListener('click', () => {
    sound.toggleMute();
    syncSoundButton();
  });

  els.quickNextBtn.addEventListener('click', () => {
    loadWorld(state.worldIndex + 1, true);
  });

  els.replayWorldBtn.addEventListener('click', () => {
    loadWorld(state.worldIndex, true);
  });

  els.nextWorldBtn.addEventListener('click', () => {
    loadWorld(state.worldIndex + 1, true);
  });

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

if (typeof document !== 'undefined') {
  initBrowserGame().catch((err) => {
    console.error('Error iniciando Busca a la Princesa Nalúa:', err);
  });
}
