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
  getHistorySeries
} from '../js/engine.js';

describe('BeBroken Physiological Engine', () => {
  it('initializes with 5 core gauges and user protocols', () => {
    const state = createInitialState('2026-12-12');
    assert.equal(state.gauges.length, 5);
    const ids = state.gauges.map(g => g.id);
    assert.deepEqual(ids, ['dopamine', 'testosterone', 'focus', 'sleep', 'training']);
    assert.ok(state.protocols.some(p => p.id === 'cold_shower'));
    assert.ok(state.protocols.some(p => p.id === 'eggs_4'));
    assert.ok(state.protocols.some(p => p.id === 'steps_10k'));
    assert.ok(state.protocols.some(p => p.id === 'creatine'));
    assert.ok(state.protocols.some(p => p.id === 'deep_work_50'));
  });

  it('toggling a boolean protocol is idempotent (no infinite farming)', () => {
    const state = createInitialState('2026-12-12');
    const initialTesto = state.gauges.find(g => g.id === 'testosterone').value;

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

  it('decays gauges toward baseline on day rollover', () => {
    const state = createInitialState('2026-12-10');
    state.baseGauges.dopamine = 82; // baseline is 42, diff = 40, halfLife = 4
    rolloverIfNeeded(state, '2026-12-14'); // 4 days elapsed -> 42 + 40 * 0.5 = 62
    assert.equal(state.baseGauges.dopamine, 62);
  });

  it('creates and deletes custom gauges and protocols cleanly', () => {
    const state = createInitialState('2026-12-12');
    addCustomGauge(state, { name: 'Hydratation', icon: '💧', baseline: 50, halfLifeDays: 2 });
    const hydro = state.gauges.find(g => g.name === 'Hydratation');
    assert.ok(hydro);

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
});
