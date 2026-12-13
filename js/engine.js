import { CORE_GAUGES, DEFAULT_PROTOCOLS } from './presets.js';

/**
 * Retourne la date locale au format YYYY-MM-DD.
 */
export function toDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parse une clé YYYY-MM-DD en Date locale à minuit.
 */
export function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Ajoute (ou soustrait) N jours à une clé YYYY-MM-DD.
 */
export function addDays(dateKey, deltaDays) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return toDateKey(d);
}

/**
 * Nombre de jours entre deux clés YYYY-MM-DD (b - a).
 */
export function diffDays(fromKey, toKey) {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, val));
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Crée l'état initial de BeBroken.
 */
export function createInitialState(todayKey = toDateKey()) {
  const gauges = deepClone(CORE_GAUGES);
  const baseGauges = {};
  const snapshot = {};
  for (const g of gauges) {
    baseGauges[g.id] = g.value;
    snapshot[g.id] = g.value;
  }

  return {
    version: 1,
    currentDate: todayKey,
    gauges,
    baseGauges,
    protocols: deepClone(DEFAULT_PROTOCOLS),
    logs: {
      [todayKey]: {
        entries: {},
        gaugeSnapshot: snapshot
      }
    }
  };
}

/**
 * Calcule le total sur une fenêtre glissante de N jours se terminant à `endDateKey`.
 */
export function getRollingTotal(state, protocolId, endDateKey = state.currentDate, windowDays = 7) {
  let total = 0;
  for (let i = 0; i < windowDays; i++) {
    const key = addDays(endDateKey, -i);
    const val = state.logs[key]?.entries?.[protocolId] || 0;
    total += val;
  }
  return total;
}

/**
 * Calcule le plafond physiologique d'une jauge si elle dépend d'une autre (ex: Sommeil -> Testo/Focus).
 */
export function computeGaugeCeiling(gauge, gaugeMap) {
  if (!gauge.ceilingFrom) return { cap: 100, cappedBy: null };
  const source = gaugeMap[gauge.ceilingFrom.gaugeId];
  if (!source) return { cap: 100, cappedBy: null };

  const threshold = gauge.ceilingFrom.threshold ?? 50;
  const minCap = gauge.ceilingFrom.minCap ?? 55;
  if (source.value >= threshold) {
    return { cap: 100, cappedBy: null };
  }
  const ratio = clamp(source.value / threshold, 0, 1);
  const cap = Math.round(minCap + ratio * (100 - minCap));
  return {
    cap,
    cappedBy: {
      gaugeId: source.id,
      gaugeName: source.name,
      sourceValue: source.value,
      cap
    }
  };
}

/**
 * Recalcule la valeur actuelle de toutes les jauges pour `state.currentDate`
 * de manière déterministe (sans dérive en cochant/décochant).
 */
export function recalculateGauges(state) {
  const today = state.currentDate;
  if (!state.logs[today]) {
    state.logs[today] = { entries: {}, gaugeSnapshot: {} };
  }
  const entries = state.logs[today].entries || {};
  const deltas = {};
  for (const g of state.gauges) {
    deltas[g.id] = 0;
  }

  for (const p of state.protocols) {
    if (p.active === false) continue;

    let factor = 0;
    if (p.type === 'rolling_weekly') {
      const rolling = getRollingTotal(state, p.id, today, p.windowDays || 7);
      factor = p.target > 0 ? clamp(rolling / p.target, 0, 1) : 0;
    } else if (p.type === 'friction') {
      factor = entries[p.id] || 0;
    } else {
      const val = entries[p.id] || 0;
      factor = p.target > 0 ? clamp(val / p.target, 0, 1) : (val > 0 ? 1 : 0);
    }

    if (factor === 0) continue;
    for (const imp of p.impacts || []) {
      if (deltas[imp.gaugeId] !== undefined) {
        deltas[imp.gaugeId] += imp.delta * factor;
      }
    }
  }

  // Passe 1 : appliquer base + deltas du jour
  const gaugeMap = {};
  for (const g of state.gauges) {
    const base = state.baseGauges[g.id] ?? g.baseline ?? 45;
    const raw = clamp(Math.round(base + (deltas[g.id] || 0)));
    g.value = raw;
    g.rawValue = raw;
    g.todayDelta = Math.round(deltas[g.id] || 0);
    g.cappedBy = null;
    gaugeMap[g.id] = g;
  }

  // Passe 2 : appliquer les plafonds systémiques (ex: Sommeil bas plafonne Testo et Focus)
  for (const g of state.gauges) {
    const { cap, cappedBy } = computeGaugeCeiling(g, gaugeMap);
    if (g.value > cap) {
      g.value = cap;
      g.cappedBy = cappedBy;
    }
  }

  // Sauvegarder le snapshot du jour
  const snapshot = {};
  for (const g of state.gauges) {
    snapshot[g.id] = g.value;
  }
  state.logs[today].gaugeSnapshot = snapshot;

  return state;
}

function syncMissingDefaultProtocols(state) {
  if (!Array.isArray(state.protocols)) state.protocols = [];
  const deleted = new Set(state.deletedDefaultProtocols || []);
  const existingIds = new Set(state.protocols.map(p => p.id));
  for (const preset of DEFAULT_PROTOCOLS) {
    if (!existingIds.has(preset.id) && !deleted.has(preset.id)) {
      state.protocols.push(deepClone(preset));
    }
  }
}

/**
 * Gère le passage à un nouveau jour avec décroissance exponentielle vers la baseline.
 */
export function rolloverIfNeeded(state, todayKey = toDateKey()) {
  syncMissingDefaultProtocols(state);
  if (!state.currentDate) {
    state.currentDate = todayKey;
  }
  const elapsed = diffDays(state.currentDate, todayKey);
  if (elapsed <= 0) {
    return recalculateGauges(state);
  }

  // S'assurer que la journée précédente est bien calculée et snapshottée
  recalculateGauges(state);

  const newBase = {};
  for (const g of state.gauges) {
    const prevValue = g.value;
    const baseline = g.baseline ?? 42;
    const halfLife = Math.max(1, g.halfLifeDays ?? 4);
    const decayFactor = Math.pow(0.5, elapsed / halfLife);
    const decayed = baseline + (prevValue - baseline) * decayFactor;
    newBase[g.id] = clamp(Math.round(decayed));
  }

  state.baseGauges = newBase;
  state.currentDate = todayKey;
  if (!state.logs[todayKey]) {
    state.logs[todayKey] = { entries: {}, gaugeSnapshot: {} };
  }

  return recalculateGauges(state);
}

/**
 * Met à jour l'entrée d'un protocole pour aujourd'hui et recalcule les jauges.
 */
export function setProtocolEntry(state, protocolId, value) {
  const today = state.currentDate;
  if (!state.logs[today]) {
    state.logs[today] = { entries: {}, gaugeSnapshot: {} };
  }
  const cleanVal = Math.max(0, Number(value) || 0);
  if (cleanVal === 0) {
    delete state.logs[today].entries[protocolId];
  } else {
    state.logs[today].entries[protocolId] = cleanVal;
  }
  return recalculateGauges(state);
}

/**
 * Incrémente/décrémente un protocole de `delta`.
 */
export function adjustProtocolEntry(state, protocolId, delta) {
  const today = state.currentDate;
  const current = state.logs[today]?.entries?.[protocolId] || 0;
  return setProtocolEntry(state, protocolId, Math.max(0, current + delta));
}

/**
 * Ajoute une jauge personnalisée.
 */
export function addCustomGauge(state, { name, subtitle = '', icon = '📊', color = '#38bdf8', baseline = 45, halfLifeDays = 4 }) {
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Le nom de la jauge est requis.');

  const id = `gauge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const gauge = {
    id,
    name: cleanName,
    subtitle: subtitle.trim() || 'Jauge personnalisée',
    icon: icon || '📊',
    color,
    value: baseline,
    baseline: clamp(Number(baseline) || 45),
    halfLifeDays: Math.max(1, Number(halfLifeDays) || 4),
    isCore: false,
    scienceSummary: 'Jauge personnalisée.'
  };

  state.gauges.push(gauge);
  state.baseGauges[id] = gauge.baseline;
  return recalculateGauges(state);
}

/**
 * Supprime une jauge personnalisée et nettoie ses impacts dans les protocoles.
 */
export function deleteCustomGauge(state, gaugeId) {
  const target = state.gauges.find(g => g.id === gaugeId);
  if (!target || target.isCore) return state;

  state.gauges = state.gauges.filter(g => g.id !== gaugeId);
  delete state.baseGauges[gaugeId];
  for (const p of state.protocols) {
    p.impacts = (p.impacts || []).filter(imp => imp.gaugeId !== gaugeId);
  }
  return recalculateGauges(state);
}

/**
 * Ajoute un nouveau protocole.
 */
export function addProtocol(state, { title, category, type, target, unit, step, impacts, scienceNote = '' }) {
  const cleanTitle = (title || '').trim();
  if (!cleanTitle) throw new Error('Le titre du protocole est requis.');

  const id = `proto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const protocol = {
    id,
    title: cleanTitle,
    category: category || 'Circadien & Sommeil',
    type: type || 'boolean',
    target: Math.max(1, Number(target) || 1),
    unit: (unit || 'fois').trim(),
    step: Math.max(0.5, Number(step) || 1),
    windowDays: type === 'rolling_weekly' ? 7 : undefined,
    impacts: (impacts || []).filter(i => i.gaugeId && Number(i.delta) !== 0).map(i => ({
      gaugeId: i.gaugeId,
      delta: Number(i.delta)
    })),
    scienceNote: scienceNote.trim(),
    active: true
  };

  state.protocols.push(protocol);
  return recalculateGauges(state);
}

/**
 * Supprime un protocole.
 */
export function deleteProtocol(state, protocolId) {
  state.protocols = state.protocols.filter(p => p.id !== protocolId);
  if (DEFAULT_PROTOCOLS.some(p => p.id === protocolId)) {
    if (!Array.isArray(state.deletedDefaultProtocols)) state.deletedDefaultProtocols = [];
    if (!state.deletedDefaultProtocols.includes(protocolId)) {
      state.deletedDefaultProtocols.push(protocolId);
    }
  }
  for (const dateKey of Object.keys(state.logs)) {
    if (state.logs[dateKey]?.entries) {
      delete state.logs[dateKey].entries[protocolId];
    }
  }
  return recalculateGauges(state);
}

/**
 * Retourne l'historique des N derniers jours pour les graphiques de tendances.
 */
export function getHistorySeries(state, days = 7) {
  const today = state.currentDate;
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = addDays(today, -i);
    const log = state.logs[key];
    series.push({
      dateKey: key,
      label: key.slice(5), // MM-DD
      snapshot: log?.gaugeSnapshot || null
    });
  }
  return series;
}
