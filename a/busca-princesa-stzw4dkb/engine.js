/**
 * Motor lógico puro para juegos familiares tipo "Buscando a Wally" (Wimmelbilder).
 * Soporta niveles normales, expertos y mega-láminas "gigante" (doble/triple resolución para tablet),
 * así como un sticker personalizado por mundo y objetos/amigas adicionales a encontrar (bonusTargets).
 * Libre de dependencias del DOM para ejecución directa en node:test.
 */

const VALID_MODES = new Set(['crowd', 'layered', 'baked']);
const VALID_DIFFICULTIES = new Set(['normal', 'experto', 'gigante']);

/**
 * Combina la configuración global del protagonista con el traje/sticker específico del mundo.
 * @param {any} config
 * @param {any} world
 */
export function resolveWorldHero(config, world) {
  const base = config?.hero || {};
  const override = world?.hero || {};
  return {
    ...base,
    ...override,
    phrases: {
      ...(base.phrases || {}),
      ...(override.phrases || {}),
    },
  };
}

/**
 * Calcula la distancia circular real en pantalla corrigiendo la relación de aspecto.
 * @param {{ x: number, y: number }} p1 Coordenadas normalizadas [0, 1]
 * @param {{ x: number, y: number }} p2 Coordenadas normalizadas [0, 1]
 * @param {number} [aspectRatio=1.7778]
 * @returns {number} Distancia expresada en fracción del ancho del escenario
 */
export function computeScreenDistance(p1, p2, aspectRatio = 1.7778) {
  const safeAspect = Number(aspectRatio) > 0 ? Number(aspectRatio) : 1.7778;
  const dx = Number(p1.x) - Number(p2.x);
  const dy = (Number(p1.y) - Number(p2.y)) / safeAspect;
  return Math.hypot(dx, dy);
}

/**
 * Selecciona un escondite dentro de una lista de spots evitando repetir el anterior
 * y evitando colisionar con posiciones ya ocupadas en la misma ronda.
 * @param {{ spots: Array<{ id: string, x?: number, y?: number }> }} holder
 * @param {string | null} [previousSpotId]
 * @param {() => number} [randFn=Math.random]
 * @param {Array<{ x: number, y: number }>} [occupied=[]]
 * @param {number} [aspectRatio=1.7778]
 */
export function pickHidingSpot(
  holder,
  previousSpotId = null,
  randFn = Math.random,
  occupied = [],
  aspectRatio = 1.7778,
) {
  if (!holder || !Array.isArray(holder.spots) || holder.spots.length === 0) {
    throw new Error('El elemento no contiene escondites (spots).');
  }
  let candidates =
    holder.spots.length > 1 && previousSpotId
      ? holder.spots.filter((spot) => spot.id !== previousSpotId)
      : holder.spots;

  if (occupied.length > 0) {
    const nonOverlapping = candidates.filter((spot) =>
      occupied.every((occ) => computeScreenDistance(spot, occ, aspectRatio) >= 0.065),
    );
    if (nonOverlapping.length > 0) {
      candidates = nonOverlapping;
    }
  }

  const pool = candidates.length > 0 ? candidates : holder.spots;
  const raw = Number(randFn());
  const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999) : 0;
  const index = Math.floor(clamped * pool.length);
  return pool[index];
}

/**
 * Construye la lista completa de objetivos de la partida actual en un mundo:
 * Nalúa (objetivo principal) + todos los objetos/amigas adicionales configurados en world.bonusTargets.
 * @param {any} config
 * @param {any} world
 * @param {Record<string, string>} [previousByTarget={}]
 * @param {() => number} [randFn=Math.random]
 */
export function pickRoundTargets(config, world, previousByTarget = {}, randFn = Math.random) {
  const aspect = Number(world?.aspectRatio || config?.settings?.aspectRatio) || 1.7778;
  const activeHero = resolveWorldHero(config, world);
  const heroSpot = pickHidingSpot(world, previousByTarget.hero || null, randFn, [], aspect);

  const occupied = [{ x: heroSpot.x, y: heroSpot.y }];
  const targets = [
    {
      id: 'hero',
      isHero: true,
      displayName: activeHero.displayName,
      shortLabel: 'Nalúa',
      icon: '👑',
      badgeSrc: activeHero.badgeSrc,
      spriteSrc: activeHero.spriteSrc,
      outfitClue: activeHero.outfitClue,
      foundMessage: activeHero.phrases?.found || '¡Encontraste a la Princesa Nalúa!',
      widthMultiplier: 1,
      spot: heroSpot,
    },
  ];

  const catalog = config?.bonusCatalog || {};
  for (const entry of world?.bonusTargets || []) {
    const def = catalog[entry.itemId];
    if (!def || !Array.isArray(entry.spots) || entry.spots.length === 0) {
      continue;
    }
    const prevId = previousByTarget[entry.itemId] || null;
    const spot = pickHidingSpot(entry, prevId, randFn, occupied, aspect);
    occupied.push({ x: spot.x, y: spot.y });
    targets.push({
      id: entry.itemId,
      isHero: false,
      displayName: def.displayName,
      shortLabel: def.shortLabel || def.displayName,
      icon: def.icon || '✨',
      badgeSrc: def.badgeSrc,
      spriteSrc: def.spriteSrc,
      outfitClue: def.outfitClue,
      foundMessage: def.foundMessage,
      widthMultiplier: Number(def.widthMultiplier) || 1,
      spot,
    });
  }

  return targets;
}

/**
 * Evalúa un toque (compatibilidad directa con un único objetivo).
 */
export function evaluateTap(tapPoint, activeSpot, decoys = [], aspectRatio = 1.7778) {
  if (!tapPoint || !activeSpot) {
    return { type: 'miss', distanceToHero: Infinity };
  }

  const distanceToHero = computeScreenDistance(tapPoint, activeSpot, aspectRatio);
  const heroRadius = Number(activeSpot.hitRadius) || 0.046;
  if (distanceToHero <= heroRadius) {
    return {
      type: 'found',
      spot: activeSpot,
      distanceToHero,
    };
  }

  let closestDecoy = null;
  let closestDecoyDist = Infinity;
  for (const decoy of decoys) {
    const radius = Number(decoy.hitRadius) || 0.06;
    const dist = computeScreenDistance(tapPoint, decoy, aspectRatio);
    if (dist <= radius && dist < closestDecoyDist) {
      closestDecoy = decoy;
      closestDecoyDist = dist;
    }
  }

  if (closestDecoy) {
    return {
      type: 'decoy',
      decoy: closestDecoy,
      distanceToHero,
    };
  }

  return {
    type: 'miss',
    distanceToHero,
  };
}

/**
 * Evalúa un toque sobre múltiples objetivos (Nalúa + pelota roja + Vaiana + Frozen...).
 * @param {{ x: number, y: number }} tapPoint
 * @param {Array<{ id: string, isHero: boolean, spot: { x: number, y: number, hitRadius?: number } }>} targets
 * @param {Set<string>} foundIds
 * @param {Array<{ id: string, x: number, y: number, hitRadius?: number }>} [decoys=[]]
 * @param {number} [aspectRatio=1.7778]
 */
export function evaluateMultiTargetTap(
  tapPoint,
  targets = [],
  foundIds = new Set(),
  decoys = [],
  aspectRatio = 1.7778,
) {
  if (!tapPoint || !Array.isArray(targets) || targets.length === 0) {
    return { type: 'miss' };
  }

  let bestUnfound = null;
  let bestUnfoundDist = Infinity;
  let hitAlreadyFound = null;

  for (const target of targets) {
    const spot = target.spot;
    if (!spot) continue;
    const radius = Number(spot.hitRadius) || 0.045;
    const dist = computeScreenDistance(tapPoint, spot, aspectRatio);
    if (dist <= radius) {
      if (foundIds.has(target.id)) {
        if (!hitAlreadyFound) hitAlreadyFound = target;
      } else if (dist < bestUnfoundDist || (target.isHero && Math.abs(dist - bestUnfoundDist) < 0.01)) {
        bestUnfound = target;
        bestUnfoundDist = dist;
      }
    }
  }

  if (bestUnfound) {
    const remainingAfter = targets.filter((t) => !foundIds.has(t.id) && t.id !== bestUnfound.id).length;
    return {
      type: 'found-target',
      target: bestUnfound,
      allCompleted: remainingAfter === 0,
      remainingCount: remainingAfter,
    };
  }

  if (hitAlreadyFound) {
    return {
      type: 'already-found',
      target: hitAlreadyFound,
    };
  }

  let closestDecoy = null;
  let closestDecoyDist = Infinity;
  for (const decoy of decoys) {
    const radius = Number(decoy.hitRadius) || 0.055;
    const dist = computeScreenDistance(tapPoint, decoy, aspectRatio);
    if (dist <= radius && dist < closestDecoyDist) {
      closestDecoy = decoy;
      closestDecoyDist = dist;
    }
  }

  if (closestDecoy) {
    return {
      type: 'decoy',
      decoy: closestDecoy,
    };
  }

  return { type: 'miss' };
}

/**
 * Avanza progresivamente el nivel de ayuda mágica:
 * 0 (sin pista) -> 1 (halo amplio de zona) -> 2 (halo cercano + saludo).
 * @param {number} currentStage
 * @returns {1 | 2}
 */
export function nextHintStage(currentStage = 0) {
  if (currentStage <= 0) {
    return 1;
  }
  return 2;
}

/**
 * Cicla el nivel de zoom de la lupa.
 * En mapas gigantes para tablet añade un cuarto escalón 4x (Ultra-Lupa).
 * @param {number} currentZoom
 * @param {boolean} [isGiant=false]
 * @returns {number}
 */
export function nextZoomLevel(currentZoom = 1, isGiant = false) {
  if (isGiant) {
    if (currentZoom < 1.5) return 1.9;
    if (currentZoom < 2.4) return 2.9;
    if (currentZoom < 3.5) return 4;
    return 1;
  }
  if (currentZoom < 1.5) {
    return 1.8;
  }
  if (currentZoom < 2.3) {
    return 2.7;
  }
  return 1;
}

/**
 * Valida la configuración declarativa de mundos, catálogo de objetos extra y criterios de jugabilidad.
 * @param {any} config
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateWorldsConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object') {
    return { ok: false, errors: ['Configuración de mundos vacía o inválida.'] };
  }

  const density = config.settings?.crowdDensity || 'wimmelbilder';
  const targetAge = Number(config.settings?.targetAge ?? 4);

  if (!config.hero || typeof config.hero !== 'object') {
    errors.push('Falta bloque hero en worlds.json.');
  } else {
    if (!config.hero.displayName || typeof config.hero.displayName !== 'string') {
      errors.push('hero.displayName es obligatorio.');
    }
    if (!config.hero.badgeSrc || !config.hero.spriteSrc) {
      errors.push('hero.badgeSrc y hero.spriteSrc son obligatorios.');
    }
  }

  const catalog = config.bonusCatalog || {};
  for (const [itemId, itemDef] of Object.entries(catalog)) {
    if (!itemDef.displayName || !itemDef.badgeSrc || !itemDef.spriteSrc) {
      errors.push(`bonusCatalog['${itemId}'] requiere displayName, badgeSrc y spriteSrc.`);
    }
  }

  if (!Array.isArray(config.worlds) || config.worlds.length < 3) {
    errors.push('Se requieren al menos 3 mundos en config.worlds.');
    return { ok: false, errors };
  }

  const worldIds = new Set();
  for (const world of config.worlds) {
    const wLabel = world?.id || 'sin-id';
    if (!world?.id || worldIds.has(world.id)) {
      errors.push(`Mundo con id inválido o duplicado: ${wLabel}`);
    }
    worldIds.add(world.id);

    const diff = world.difficulty || 'normal';
    if (!VALID_DIFFICULTIES.has(diff)) {
      errors.push(`Mundo '${wLabel}' tiene difficulty inválida: ${diff}`);
    }

    const minHitRadius =
      diff === 'gigante'
        ? 0.02
        : diff === 'experto'
          ? 0.035
          : density === 'wimmelbilder'
            ? targetAge <= 4
              ? 0.044
              : 0.032
            : 0.08;
    const maxHitRadius =
      diff === 'gigante' ? 0.045 : diff === 'experto' ? 0.055 : density === 'wimmelbilder' ? 0.075 : 0.14;
    const minSpotsPerWorld =
      diff === 'gigante' ? 8 : diff === 'experto' ? 6 : density === 'wimmelbilder' ? 5 : 3;

    if (!world.title || !world.bgSrc) {
      errors.push(`Mundo '${wLabel}' requiere title y bgSrc.`);
    }

    const resolvedHero = resolveWorldHero(config, world);
    if (!resolvedHero.badgeSrc || !resolvedHero.spriteSrc) {
      errors.push(`Mundo '${wLabel}' carece de badgeSrc o spriteSrc resuelto.`);
    }

    if (!Array.isArray(world.spots) || world.spots.length < minSpotsPerWorld) {
      errors.push(
        `Mundo '${wLabel}' debe tener al menos ${minSpotsPerWorld} escondites (spots) para alta rejugabilidad.`,
      );
      continue;
    }

    const spotIds = new Set();
    for (const spot of world.spots) {
      const sLabel = `${wLabel}/${spot.id || 'spot'}`;
      if (!spot.id || spotIds.has(spot.id)) {
        errors.push(`Spot con id inválido o duplicado en ${sLabel}`);
      }
      spotIds.add(spot.id);

      const mode = spot.mode || 'crowd';
      if (!VALID_MODES.has(mode)) {
        errors.push(`Modo inválido '${mode}' en ${sLabel}`);
      }
      if (mode === 'layered' && !spot.propType) {
        errors.push(`Spot layered '${sLabel}' requiere propType de oclusión.`);
      }
      if (typeof spot.x !== 'number' || spot.x < 0.04 || spot.x > 0.96) {
        errors.push(`Coordenada x (${spot.x}) fuera de margen seguro [0.04, 0.96] en ${sLabel}`);
      }
      if (typeof spot.y !== 'number' || spot.y < 0.06 || spot.y > 0.95) {
        errors.push(`Coordenada y (${spot.y}) fuera de margen seguro [0.06, 0.95] en ${sLabel}`);
      }
      if (
        typeof spot.hitRadius !== 'number' ||
        spot.hitRadius < minHitRadius ||
        spot.hitRadius > maxHitRadius
      ) {
        errors.push(
          `hitRadius (${spot.hitRadius}) fuera de rango calibrado [${minHitRadius}, ${maxHitRadius}] en ${sLabel}`,
        );
      }
    }

    if (Array.isArray(world.bonusTargets)) {
      for (const bt of world.bonusTargets) {
        if (!catalog[bt.itemId]) {
          errors.push(`Mundo '${wLabel}' referencia bonusTarget inexistente '${bt.itemId}'`);
        }
        if (!Array.isArray(bt.spots) || bt.spots.length < 2) {
          errors.push(`Mundo '${wLabel}' bonusTarget '${bt.itemId}' requiere al menos 2 spots.`);
        } else {
          for (const bs of bt.spots) {
            if (
              typeof bs.x !== 'number' ||
              bs.x < 0.04 ||
              bs.x > 0.96 ||
              typeof bs.y !== 'number' ||
              bs.y < 0.06 ||
              bs.y > 0.95
            ) {
              errors.push(`Coordenada fuera de margen en bonusTarget ${wLabel}/${bt.itemId}/${bs.id}`);
            }
          }
        }
      }
    }

    if (!Array.isArray(world.decoys) || world.decoys.length < 4) {
      errors.push(`Mundo '${wLabel}' debe incluir al menos 4 zonas interactivas (decoys) de fiesta.`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}
