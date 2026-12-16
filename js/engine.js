import { CORE_GAUGES, DEFAULT_PROTOCOLS } from './presets.js';
import {
  DEFAULT_PROFILE,
  normalizeProfile,
  getProfileAdjustments,
  getSleepTargetHours,
  getStepsTarget,
  getProteinTargetGrams,
  getHydrationMl
} from './profile.js';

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
 *
 * Les jauges démarrent sur leur baseline personnalisée (profil), pas sur une
 * valeur « gonflée » : chaque journée repart de ce plancher physiologique.
 */
export function createInitialState(todayKey = toDateKey(), profile = DEFAULT_PROFILE) {
  const gauges = deepClone(CORE_GAUGES);
  const normalizedProfile = normalizeProfile(profile);
  const adjustments = getProfileAdjustments(normalizedProfile, todayKey);
  const baseGauges = {};
  const snapshot = {};

  for (const g of gauges) {
    const baseline = Number.isFinite(Number(g.baseline)) ? Number(g.baseline) : 45;
    const dailyBase = clamp(Math.round(baseline + (adjustments[g.id] || 0)), 10, 90);
    g.value = dailyBase;
    g.rawValue = dailyBase;
    g.todayDelta = 0;
    g.cappedBy = null;
    baseGauges[g.id] = dailyBase;
    snapshot[g.id] = dailyBase;
  }

  return {
    version: 2,
    currentDate: todayKey,
    profile: normalizedProfile,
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
 * Assure la présence d'un profil normalisé sur les sauvegardes anciennes.
 */
export function ensureProfile(state) {
  state.profile = normalizeProfile(state.profile || DEFAULT_PROFILE);
  return state.profile;
}

/**
 * Calcule la baseline personnalisée de chaque jauge pour une journée.
 * C'est le point de départ du reset quotidien, avant tout protocole.
 */
export function computeDailyBaselines(state, dateKey = state.currentDate) {
  const adjustments = getProfileAdjustments(state.profile, dateKey);
  const baselines = {};

  for (const g of state.gauges) {
    const baseline = Number.isFinite(Number(g.baseline)) ? Number(g.baseline) : 45;
    baselines[g.id] = clamp(Math.round(baseline + (adjustments[g.id] || 0)), 10, 90);
  }

  return baselines;
}

/**
 * Cible réelle d'un protocole : fixe, ou dérivée du profil (sommeil, pas,
 * protéines, hydratation).
 */
export function getProtocolTarget(state, protocol) {
  if (!protocol) return 0;

  switch (protocol.targetFromProfile) {
    case 'sleepHours':
      return getSleepTargetHours(state.profile, state.currentDate);
    case 'steps':
      return getStepsTarget(state.profile, state.currentDate);
    case 'proteinGrams':
      return getProteinTargetGrams(state.profile, state.currentDate);
    case 'hydrationMl':
      return getHydrationMl(state.profile);
    default:
      return Number(protocol.target) || 0;
  }
}

function normalizeUnit(unit) {
  return String(unit || '').trim().toLowerCase();
}

function isMinuteUnit(unit) {
  return ['min', 'mn', 'minute', 'minutes'].includes(unit);
}

function isHourUnit(unit) {
  return ['h', 'hr', 'hrs', 'heure', 'heures'].includes(unit);
}

function roundValue(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Convertit une durée exprimée en heures vers l'unité du protocole.
 * Un protocole en minutes (ex. 90 min) reçoit 90 ; un protocole en heures
 * (ex. 1,5 h) reçoit 1.5.
 */
function durationToUnit(hours, unit) {
  if (isMinuteUnit(unit)) return roundValue(hours * 60);
  return roundValue(hours);
}

/**
 * Convertit une durée exprimée en minutes vers l'unité du protocole.
 */
function minutesToUnit(minutes, unit) {
  if (isHourUnit(unit)) return roundValue(minutes / 60);
  return roundValue(minutes);
}

/**
 * Parse la saisie d'un compteur.
 *
 * Accepte les nombres (1,5 / 1.5), les durées textuelles (1h30, 1 h 30,
 * 1:30, 90 min) et les valeurs entières. La durée est convertie dans l'unité
 * du protocole quand elle est connue (h ou min).
 *
 * Retourne `null` si la saisie n'est pas exploitable.
 */
export function parseProtocolInput(raw, protocol = {}) {
  if (raw === null || raw === undefined) return null;

  const unit = normalizeUnit(protocol.unit);
  const text = String(raw)
    .trim()
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/,/g, '.');

  if (!text) return null;

  // 1h30, 1 h 30, 1h30min, 1.5h, 1 heure 30
  const hourMatch = text.match(/^(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|heure|heures?)(?:\s*(\d{1,2}))?(?:\s*(?:min|mn|minutes?))?$/i);
  if (hourMatch) {
    const hours = Number(hourMatch[1]) + (hourMatch[2] ? Number(hourMatch[2]) / 60 : 0);
    return durationToUnit(hours, unit);
  }

  // 1:30
  const colonMatch = text.match(/^(\d+)\s*:\s*(\d{1,2})$/);
  if (colonMatch) {
    const hours = Number(colonMatch[1]) + Number(colonMatch[2]) / 60;
    return durationToUnit(hours, unit);
  }

  // 90 min, 45 minutes
  const minuteMatch = text.match(/^(\d+(?:\.\d+)?)\s*(?:min|mn|minutes?)$/i);
  if (minuteMatch) {
    return minutesToUnit(Number(minuteMatch[1]), unit);
  }

  const numeric = Number(text.replace(/\s+/g, ''));
  return Number.isFinite(numeric) ? roundValue(numeric) : null;
}

/**
 * Indique si un protocole est validé (colonne « Fait ») pour une journée.
 *
 * La cible réelle est utilisée (et non 1 en dur), ce qui permet de valider
 * aussi les objectifs décimaux (ex. 1h30 = 1,5) et les protocoles booléens
 * dont la cible aurait été réglée au-dessus de 1.
 */
export function isProtocolDone(state, protocol, dateKey = state.currentDate) {
  if (!protocol) return false;

  const entries = state.logs[dateKey]?.entries || {};
  const value = Number(entries[protocol.id]) || 0;
  const target = getProtocolTarget(state, protocol);
  const epsilon = 1e-6;

  if (protocol.type === 'friction') return value > 0;

  if (protocol.type === 'rolling_weekly') {
    const rolling = getRollingTotal(state, protocol.id, dateKey, protocol.windowDays || 7);
    return rolling + epsilon >= target;
  }

  return value + epsilon >= target;
}

/**
 * Met à jour le profil et recalcule la baseline du jour.
 */
export function updateProfile(state, patch = {}) {
  state.profile = normalizeProfile({ ...(state.profile || {}), ...patch });
  state.baseGauges = computeDailyBaselines(state, state.currentDate);
  return recalculateGauges(state);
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
 * Dette de sommeil sur une fenêtre glissante (7 jours par défaut).
 *
 * On ne compte que les jours où l'utilisateur a réellement saisi une durée :
 * une journée non renseignée est inconnue, pas une nuit blanche.
 * Un surplus de sommeil peut partiellement compenser un déficit.
 */
export function computeSleepDebtHours(state, endDateKey = state.currentDate, windowDays = 7) {
  const target = getSleepTargetHours(state.profile, endDateKey);
  let balance = 0;
  let knownDays = 0;

  for (let i = 0; i < windowDays; i++) {
    const key = addDays(endDateKey, -i);
    const logged = state.logs[key]?.entries?.sleep_quality;
    if (typeof logged !== 'number' || !Number.isFinite(logged) || logged <= 0) continue;
    knownDays += 1;
    balance += Math.min(logged, 16) - target;
  }

  if (knownDays === 0) return 0;
  return Math.max(0, Math.round(-balance * 10) / 10);
}

/**
 * Plafonds transversaux liés à la dette de sommeil.
 * Une semaine de restriction chronique abaisse la testostérone de 10–15 %
 * (Leproult & Van Cauter, JAMA 2011) ; le Focus est aussi touché.
 */
export function computeSleepDebtCaps(state) {
  const debt = computeSleepDebtHours(state);
  if (debt < 2) return { debt, caps: {} };

  return {
    debt,
    caps: {
      testosterone: {
        cap: clamp(100 - Math.round(debt * 2.5), 60, 100),
        reason: 'Dette de sommeil sur 7 jours'
      },
      focus: {
        cap: clamp(100 - Math.round(debt * 1.6), 65, 100),
        reason: 'Dette de sommeil sur 7 jours'
      }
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
    const target = getProtocolTarget(state, p);

    let factor = 0;
    if (p.type === 'rolling_weekly') {
      const rolling = getRollingTotal(state, p.id, today, p.windowDays || 7);
      factor = target > 0 ? clamp(rolling / target, 0, 1) : 0;
    } else if (p.type === 'friction') {
      factor = entries[p.id] || 0;
    } else {
      const val = entries[p.id] || 0;
      factor = target > 0 ? clamp(val / target, 0, 1) : (val > 0 ? 1 : 0);
    }

    if (factor === 0) continue;
    for (const imp of p.impacts || []) {
      if (deltas[imp.gaugeId] !== undefined) {
        deltas[imp.gaugeId] += imp.delta * factor;
      }
    }
  }

  // Passe 1 : appliquer la baseline personnalisée du jour + les deltas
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

  // Passe 2 : plafonds systémiques (sommeil bas, dette de sommeil)
  const sleepDebt = computeSleepDebtCaps(state);
  for (const g of state.gauges) {
    const { cap, cappedBy } = computeGaugeCeiling(g, gaugeMap);
    let finalCap = cap;
    let finalCappedBy = cappedBy;

    const debtCap = sleepDebt.caps[g.id];
    if (debtCap && debtCap.cap < finalCap) {
      finalCap = debtCap.cap;
      finalCappedBy = {
        gaugeId: null,
        gaugeName: debtCap.reason,
        sourceValue: sleepDebt.debt,
        cap: debtCap.cap,
        reason: `${debtCap.reason} : ${sleepDebt.debt} h`
      };
    }

    if (g.value > finalCap) {
      g.value = finalCap;
      g.cappedBy = finalCappedBy;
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
 * Gère le passage à un nouveau jour.
 *
 * Modèle « reset quotidien » : chaque journée repart de la baseline
 * personnalisée (profil), puis les protocoles du jour la modifient. Rien n'est
 * reporté d'hier, sauf les effets réellement transversaux modélisés :
 * fenêtres glissantes 7 jours et dette de sommeil.
 */
export function rolloverIfNeeded(state, todayKey = toDateKey()) {
  syncMissingDefaultProtocols(state);
  ensureProfile(state);

  if (!state.currentDate) {
    state.currentDate = todayKey;
  }
  if (state.version !== 2) {
    state.version = 2;
  }

  const elapsed = diffDays(state.currentDate, todayKey);
  if (elapsed <= 0) {
    state.baseGauges = computeDailyBaselines(state, state.currentDate);
    return recalculateGauges(state);
  }

  // Snapshot de la dernière journée connue avec son modèle d'origine
  recalculateGauges(state);

  const startDate = state.currentDate;
  // On ne remplit pas un historique infini : 90 jours suffisent pour les
  // tendances et la dette de sommeil. Au-delà, on saute directement à today.
  const fillDays = Math.min(elapsed, 90);
  const firstFilled = elapsed - fillDays;

  for (let i = firstFilled + 1; i <= elapsed; i++) {
    const dayKey = addDays(startDate, i);
    if (!state.logs[dayKey]) {
      state.logs[dayKey] = { entries: {}, gaugeSnapshot: {} };
    }
    state.currentDate = dayKey;
    state.baseGauges = computeDailyBaselines(state, dayKey);
    recalculateGauges(state);
  }

  state.currentDate = todayKey;
  state.baseGauges = computeDailyBaselines(state, todayKey);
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
  const protocol = state.protocols.find(p => p.id === protocolId);
  const parsed = parseProtocolInput(value, protocol);
  // On arrondit à 2 décimales pour éviter les dérives des pas décimaux
  // (0.1 + 0.2 + 0.2...).
  const cleanVal = parsed === null ? 0 : Math.max(0, roundValue(parsed));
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
export function addCustomGauge(state, { name, subtitle = '', icon = '📊', color = '#38bdf8', baseline = 45 }) {
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Le nom de la jauge est requis.');

  const cleanBaseline = clamp(Number(baseline) || 45);
  const id = `gauge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const gauge = {
    id,
    name: cleanName,
    subtitle: subtitle.trim() || 'Jauge personnalisée',
    icon: icon || '📊',
    color,
    value: cleanBaseline,
    baseline: cleanBaseline,
    isCore: false,
    scienceSummary: 'Jauge personnalisée.'
  };

  state.gauges.push(gauge);
  state.baseGauges[id] = cleanBaseline;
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
