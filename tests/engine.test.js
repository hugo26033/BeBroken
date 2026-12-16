import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  setProtocolEntry,
  adjustProtocolEntry,
  getRollingTotal,
  rolloverIfNeeded,
  addCustomGauge,
  deleteCustomGauge,
  addProtocol,
  deleteProtocol,
  getHistorySeries,
  getProtocolTarget,
  isProtocolDone,
  parseProtocolInput,
  updateProfile,
  recalculateGauges,
  computeSleepDebtHours
} from '../js/engine.js';
import {
  computeAgeYears,
  computeBmi,
  estimateBmr,
  getSleepTargetHours,
  getStepsTarget,
  getProteinTargetGrams,
  getHydrationMl
} from '../js/profile.js';

describe('BeBroken Physiological Engine', () => {
  it('initializes with 5 core gauges, a profile and science-based protocols', () => {
    const state = createInitialState('2026-12-12');
    assert.equal(state.gauges.length, 5);
    const ids = state.gauges.map(g => g.id);
    assert.deepEqual(ids, ['dopamine', 'testosterone', 'focus', 'sleep', 'training']);
    assert.deepEqual(state.profile, {
      birthDate: null,
      sex: 'unspecified',
      heightCm: null,
      weightKg: null
    });

    assert.ok(state.protocols.some(p => p.id === 'cold_shower'));
    assert.ok(state.protocols.some(p => p.id === 'eggs_4'));
    assert.ok(state.protocols.some(p => p.id === 'steps_10k'));
    assert.ok(state.protocols.some(p => p.id === 'creatine'));
    assert.ok(state.protocols.some(p => p.id === 'deep_work_50'));
    assert.ok(state.protocols.some(p => p.id === 'protein_intake'));
    assert.ok(state.protocols.some(p => p.id === 'hydration'));
    assert.ok(state.protocols.some(p => p.id === 'morning_light'));
  });

  it('toggling a boolean protocol is idempotent (no infinite farming)', () => {
    const state = createInitialState('2026-12-12');
    const initialTesto = state.gauges.find(g => g.id === 'testosterone').value;
    assert.equal(initialTesto, 45);

    setProtocolEntry(state, 'training_session', 1);
    const afterCheck = state.gauges.find(g => g.id === 'testosterone').value;
    assert.equal(afterCheck, initialTesto + 9);

    setProtocolEntry(state, 'training_session', 0);
    const afterUncheck = state.gauges.find(g => g.id === 'testosterone').value;
    assert.equal(afterUncheck, initialTesto);
  });

  it('scales counter protocol impacts proportionally (4 eggs)', () => {
    const state = createInitialState('2026-12-12');
    const initialFocus = state.gauges.find(g => g.id === 'focus').value;

    setProtocolEntry(state, 'eggs_4', 2); // 50% of 4 eggs -> +3 focus
    assert.equal(state.gauges.find(g => g.id === 'focus').value, initialFocus + 3);

    setProtocolEntry(state, 'eggs_4', 4); // 100% -> +6 focus
    assert.equal(state.gauges.find(g => g.id === 'focus').value, initialFocus + 6);
  });

  it('computes 7-day rolling window for cold exposure (11 min/week)', () => {
    const state = createInitialState('2026-12-10');
    setProtocolEntry(state, 'cold_shower', 6);
    assert.equal(getRollingTotal(state, 'cold_shower'), 6);

    rolloverIfNeeded(state, '2026-12-11');
    setProtocolEntry(state, 'cold_shower', 5);
    assert.equal(getRollingTotal(state, 'cold_shower'), 11);

    // Day 3 with 0 min logged: 7-day rolling total is still 11 min -> full sustained bonus
    rolloverIfNeeded(state, '2026-12-12');
    assert.equal(getRollingTotal(state, 'cold_shower'), 11);
    const dopa = state.gauges.find(g => g.id === 'dopamine');
    assert.equal(dopa.todayDelta, 10);

    // Day 9: both 2026-12-10 and 2026-12-11 fall outside the 7-day window
    rolloverIfNeeded(state, '2026-12-18');
    assert.equal(getRollingTotal(state, 'cold_shower'), 0);
  });

  it('resets every gauge to its daily baseline on a new day', () => {
    const state = createInitialState('2026-12-12');
    setProtocolEntry(state, 'training_session', 1);

    const testo = state.gauges.find(g => g.id === 'testosterone');
    assert.equal(testo.value, 54);

    rolloverIfNeeded(state, '2026-12-13');

    assert.equal(state.currentDate, '2026-12-13');
    assert.equal(state.gauges.find(g => g.id === 'testosterone').value, 45);
    assert.deepEqual(state.logs['2026-12-13'].entries, {});
    // L'historique de la veille conserve bien le pic de la journée
    assert.equal(state.logs['2026-12-12'].gaugeSnapshot.testosterone, 54);
  });

  it('keeps the daily reset even after several skipped days', () => {
    const state = createInitialState('2026-12-12');
    setProtocolEntry(state, 'training_session', 1);

    rolloverIfNeeded(state, '2026-12-20');

    assert.equal(state.currentDate, '2026-12-20');
    assert.equal(state.gauges.find(g => g.id === 'testosterone').value, 45);
    assert.equal(state.logs['2026-12-20'].gaugeSnapshot.testosterone, 45);
    assert.equal(state.logs['2026-12-20'].gaugeSnapshot.sleep, 45);
  });

  it('personalizes baselines and targets from the profile', () => {
    const profile = {
      birthDate: '1990-06-15',
      sex: 'male',
      heightCm: 180,
      weightKg: 80
    };
    const state = createInitialState('2026-12-12', profile);

    assert.equal(computeAgeYears(profile.birthDate, '2026-12-12'), 36);
    assert.equal(Number(computeBmi(profile).toFixed(1)), 24.7);
    assert.equal(estimateBmr(profile, '2026-12-12'), 1750);

    // Age 36 : légère baisse dopaminergique / testiculaire / cognitive
    assert.equal(state.baseGauges.dopamine, 41);
    assert.equal(state.baseGauges.testosterone, 43);
    assert.equal(state.baseGauges.focus, 41);
    assert.equal(state.baseGauges.training, 38);
    assert.equal(state.baseGauges.sleep, 45);

    const byId = id => state.protocols.find(p => p.id === id);
    assert.equal(getProtocolTarget(state, byId('sleep_quality')), 8);
    assert.equal(getProtocolTarget(state, byId('steps_10k')), 9000);
    assert.equal(getProtocolTarget(state, byId('protein_intake')), 128);
    assert.equal(getProtocolTarget(state, byId('hydration')), 2800);
  });

  it('uses age-specific targets for older adults', () => {
    const profile = {
      birthDate: '1955-01-01',
      sex: 'female',
      heightCm: 160,
      weightKg: 60
    };

    assert.equal(computeAgeYears(profile.birthDate, '2026-12-12'), 71);
    assert.equal(getSleepTargetHours(profile, '2026-12-12'), 7.5);
    assert.equal(getStepsTarget(profile, '2026-12-12'), 7000);
    assert.equal(getProteinTargetGrams(profile, '2026-12-12'), 72);
    assert.equal(getHydrationMl(profile), 2000);
    assert.equal(estimateBmr(profile, '2026-12-12'), 1084);

    const state = createInitialState('2026-12-12', profile);
    assert.equal(state.baseGauges.sleep, 42); // fragmentation après 65 ans
    assert.equal(state.baseGauges.testosterone, 33); // déclin physiologique
    assert.equal(state.baseGauges.training, 32);
  });

  it('applies profile changes immediately to the current day', () => {
    const state = createInitialState('2026-12-12');
    updateProfile(state, {
      birthDate: '1990-01-01',
      sex: 'male',
      heightCm: 180,
      weightKg: 110
    });

    // IMC 33,9 -> pénalité testostérone, plus déclin lié à l'âge
    assert.equal(state.gauges.find(g => g.id === 'testosterone').value, 39);
    assert.equal(state.gauges.find(g => g.id === 'sleep').value, 42);
  });

  it('applies sleep ceiling when sleep drops below threshold', () => {
    const state = createInitialState('2026-12-12');
    state.baseGauges.sleep = 20;
    state.baseGauges.testosterone = 95;
    setProtocolEntry(state, 'friction_caffeine_late', 1); // sleep drops to 8

    const testo = state.gauges.find(g => g.id === 'testosterone');
    assert.ok(testo.cappedBy !== null);
    assert.ok(testo.value < 95);
    assert.equal(testo.value, testo.cappedBy.cap);
  });

  it('caps testosterone and focus when sleep debt accumulates over 7 days', () => {
    const state = createInitialState('2026-12-12');
    state.baseGauges.testosterone = 95;
    state.baseGauges.sleep = 80;
    state.logs['2026-12-12'].entries.sleep_quality = 5; // cible 8 h -> 3 h de dette

    recalculateGauges(state);

    assert.equal(computeSleepDebtHours(state), 3);
    const testo = state.gauges.find(g => g.id === 'testosterone');
    assert.equal(testo.value, 92);
    assert.ok(testo.cappedBy);
    assert.equal(testo.cappedBy.cap, 92);
    assert.match(testo.cappedBy.reason, /Dette de sommeil/);
  });

  it('does not count unlogged sleep days as zero-hour nights', () => {
    const state = createInitialState('2026-12-12');
    rolloverIfNeeded(state, '2026-12-15');
    assert.equal(computeSleepDebtHours(state), 0);
  });

  it('creates and deletes custom gauges and protocols cleanly', () => {
    const state = createInitialState('2026-12-12');
    addCustomGauge(state, { name: 'Hydratation', icon: '💧', baseline: 50 });
    const hydro = state.gauges.find(g => g.name === 'Hydratation');
    assert.ok(hydro);
    assert.equal(state.gauges.find(g => g.id === hydro.id).value, 50);

    addProtocol(state, {
      title: 'Boire 3L eau',
      category: 'Nutrition & Micros',
      type: 'boolean',
      target: 1,
      unit: 'jour',
      impacts: [{ gaugeId: hydro.id, delta: 15 }]
    });
    const proto = state.protocols.find(p => p.title === 'Boire 3L eau');
    assert.ok(proto);

    adjustProtocolEntry(state, proto.id, 1);
    assert.equal(state.gauges.find(g => g.id === hydro.id).value, 65);

    deleteCustomGauge(state, hydro.id);
    assert.equal(state.gauges.find(g => g.id === hydro.id), undefined);
    assert.equal(state.protocols.find(p => p.id === proto.id).impacts.length, 0);

    deleteProtocol(state, proto.id);
    assert.equal(state.protocols.find(p => p.id === proto.id), undefined);
  });

  it('returns history series for trend charts', () => {
    const state = createInitialState('2026-12-10');
    rolloverIfNeeded(state, '2026-12-12');
    const series = getHistorySeries(state, 3);
    assert.equal(series.length, 3);
    assert.equal(series[0].dateKey, '2026-12-10');
    assert.equal(series[2].dateKey, '2026-12-12');
    assert.ok(series[2].snapshot.dopamine >= 0);
  });

  it('syncs new default protocols onto existing saves without restoring deleted ones', () => {
    const state = createInitialState('2026-12-12');
    state.protocols = state.protocols.filter(p => p.id !== 'deep_work_50');
    deleteProtocol(state, 'english_podcasts');

    rolloverIfNeeded(state, '2026-12-12');
    assert.ok(state.protocols.some(p => p.id === 'deep_work_50'));
    assert.equal(state.protocols.some(p => p.id === 'english_podcasts'), false);
  });

  it('parses decimal and duration counter inputs in the protocol unit', () => {
    assert.equal(parseProtocolInput('1,5', { unit: 'h' }), 1.5);
    assert.equal(parseProtocolInput('1.5', { unit: 'h' }), 1.5);
    assert.equal(parseProtocolInput('1h30', { unit: 'h' }), 1.5);
    assert.equal(parseProtocolInput('1 h 30', { unit: 'min' }), 90);
    assert.equal(parseProtocolInput('1:30', { unit: 'min' }), 90);
    assert.equal(parseProtocolInput('90 min', { unit: 'h' }), 1.5);
    assert.equal(parseProtocolInput('90 min', { unit: 'min' }), 90);
    assert.equal(parseProtocolInput('8', { unit: 'h' }), 8);
    assert.equal(parseProtocolInput('10 000', { unit: 'pas' }), 10000);
    assert.equal(parseProtocolInput('abc', { unit: 'h' }), null);
    assert.equal(parseProtocolInput('', { unit: 'h' }), null);
  });

  it('validates decimal targets (1h30 = 1.5) for boolean and counter protocols', () => {
    const state = createInitialState('2026-12-12');
    addProtocol(state, {
      title: 'Cycle Ultrafocus 1h30',
      category: 'Cognition & Langues',
      type: 'boolean',
      target: 1.5,
      unit: 'h',
      step: 0.5,
      impacts: [{ gaugeId: 'focus', delta: 10 }]
    });
    const boolProto = state.protocols.find(p => p.title === 'Cycle Ultrafocus 1h30');

    // L'ancien bouton « Valider » posait 1 : la cible 1,5 n'était jamais atteinte.
    setProtocolEntry(state, boolProto.id, 1);
    assert.equal(isProtocolDone(state, boolProto), false);

    setProtocolEntry(state, boolProto.id, boolProto.target);
    assert.equal(state.logs[state.currentDate].entries[boolProto.id], 1.5);
    assert.equal(isProtocolDone(state, boolProto), true);

    addProtocol(state, {
      title: 'Saisie durée',
      category: 'Cognition & Langues',
      type: 'counter',
      target: 1.5,
      unit: 'h',
      step: 0.5,
      impacts: []
    });
    const counterProto = state.protocols.find(p => p.title === 'Saisie durée');
    setProtocolEntry(state, counterProto.id, '1h30');
    assert.equal(state.logs[state.currentDate].entries[counterProto.id], 1.5);
    assert.equal(isProtocolDone(state, counterProto), true);
  });

  it('avoids floating point drift with small decimal steps', () => {
    const state = createInitialState('2026-12-12');
    addProtocol(state, {
      title: 'Pas de 0,1',
      category: 'Cognition & Langues',
      type: 'counter',
      target: 1.5,
      unit: 'h',
      step: 0.1,
      impacts: []
    });
    const proto = state.protocols.find(p => p.title === 'Pas de 0,1');

    for (let i = 0; i < 15; i++) {
      adjustProtocolEntry(state, proto.id, 0.1);
    }

    assert.equal(state.logs[state.currentDate].entries[proto.id], 1.5);
    assert.equal(isProtocolDone(state, proto), true);
  });
});
