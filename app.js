import {
  createInitialState,
  rolloverIfNeeded,
  setProtocolEntry,
  adjustProtocolEntry,
  getRollingTotal,
  addCustomGauge,
  deleteCustomGauge,
  addProtocol,
  deleteProtocol,
  getHistorySeries,
  toDateKey
} from './js/engine.js';
import { PROTOCOL_CATEGORIES } from './js/presets.js';
import {
  loadState,
  saveState,
  loadSyncConfig,
  saveSyncConfig,
  pushToGist,
  pullFromGist
} from './js/storage.js';
import { renderTrendsSvg } from './js/charts.js';

let state = loadState();
let syncConfig = loadSyncConfig();
let activeCategory = 'Toutes';
let trendsDays = 7;
const openScienceIds = new Set();

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 2800);
}

let pushTimer = null;
function persist(skipCloud = false) {
  saveState(state);
  if (!skipCloud && syncConfig.gistId && syncConfig.token) {
    setSyncPill('Sync...', '#f59e0b');
    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      try {
        await pushToGist(state, syncConfig);
        setSyncPill('Cloud OK', '#10b981');
      } catch {
        setSyncPill('Erreur Sync', '#fb7185');
      }
    }, 900);
  }
}

function setSyncPill(text, color) {
  const pill = document.getElementById('sync-status-pill');
  if (!pill) return;
  if (!syncConfig.gistId || !syncConfig.token) {
    pill.classList.add('hidden');
    return;
  }
  pill.classList.remove('hidden');
  pill.textContent = text;
  pill.style.borderColor = color || 'var(--border)';
}

function renderTopbar() {
  const dateEl = document.getElementById('current-date-pill');
  const indexEl = document.getElementById('global-index-pill');
  if (dateEl) dateEl.textContent = state.currentDate;
  if (indexEl) {
    const avg = state.gauges.length
      ? Math.round(state.gauges.reduce((s, g) => s + g.value, 0) / state.gauges.length)
      : 0;
    indexEl.innerHTML = `Indice : <strong>${avg}%</strong>`;
  }
}

function renderGauges() {
  const grid = document.getElementById('gauges-grid');
  if (!grid) return;

  grid.innerHTML = state.gauges.map(g => {
    const delta = g.todayDelta || 0;
    const deltaCls = delta > 0 ? 'pos' : delta < 0 ? 'neg' : 'zero';
    const deltaStr = delta > 0 ? `+${delta}` : `${delta}`;
    const baselinePos = Math.max(0, Math.min(100, g.baseline ?? 45));
    const showScience = openScienceIds.has(`g_${g.id}`);

    return `
      <article class="gauge-card">
        <div class="gauge-top">
          <div class="gauge-title-wrap">
            <span class="gauge-icon">${escapeHtml(g.icon)}</span>
            <div>
              <div class="gauge-name">${escapeHtml(g.name)}</div>
              <div class="gauge-sub">${escapeHtml(g.subtitle)}</div>
            </div>
          </div>
          <div class="gauge-value-wrap">
            <span class="gauge-value" style="color:${escapeHtml(g.color)}">${g.value}%</span>
            <span class="gauge-delta ${deltaCls}">${deltaStr} auj.</span>
          </div>
        </div>

        <div class="gauge-bar-track" title="Baseline : ${baselinePos}%">
          <div class="gauge-bar-fill" style="width:${g.value}%; background:${escapeHtml(g.color)}"></div>
          <div class="gauge-baseline-tick" style="left:${baselinePos}%"></div>
        </div>

        ${g.cappedBy ? `<div class="gauge-cap-warning">Plafonné à ${g.cappedBy.cap}% (${escapeHtml(g.cappedBy.gaugeName)} ${g.cappedBy.sourceValue}%)</div>` : ''}

        ${g.scienceSummary ? `
          <button type="button" class="gauge-science-btn" data-toggle-science="g_${escapeHtml(g.id)}">
            ${showScience ? '▾ Masquer mécanisme' : '▸ Mécanisme physio'}
          </button>
          ${showScience ? `<div class="gauge-science-note">${escapeHtml(g.scienceSummary)}</div>` : ''}
        ` : ''}
      </article>
    `;
  }).join('');
}

function renderCategoryFilters() {
  const bar = document.getElementById('category-filters');
  if (!bar) return;
  const cats = ['Toutes', ...PROTOCOL_CATEGORIES];
  bar.innerHTML = cats.map(c => `
    <button type="button" class="filter-chip ${activeCategory === c ? 'active' : ''}" data-cat="${escapeHtml(c)}">
      ${escapeHtml(c)}
    </button>
  `).join('');
}

function renderProtocols() {
  const container = document.getElementById('protocols-container');
  const hintEl = document.getElementById('daily-completion-hint');
  if (!container) return;

  const entries = state.logs[state.currentDate]?.entries || {};
  const gaugeById = Object.fromEntries(state.gauges.map(g => [g.id, g]));

  // Statistiques de complétion (hors frictions)
  const positiveProtos = state.protocols.filter(p => p.active !== false && p.type !== 'friction');
  const doneCount = positiveProtos.filter(p => {
    if (p.type === 'rolling_weekly') {
      return getRollingTotal(state, p.id) >= p.target;
    }
    return (entries[p.id] || 0) >= p.target;
  }).length;
  if (hintEl) hintEl.textContent = `${doneCount} / ${positiveProtos.length} objectifs atteints`;

  const visible = state.protocols.filter(p => p.active !== false && (activeCategory === 'Toutes' || p.category === activeCategory));
  const groups = new Map();
  for (const p of visible) {
    if (!groups.has(p.category)) groups.set(p.category, []);
    groups.get(p.category).push(p);
  }

  if (groups.size === 0) {
    container.innerHTML = `<p class="panel-desc">Aucun protocole dans cette catégorie.</p>`;
    return;
  }

  container.innerHTML = Array.from(groups.entries()).map(([cat, list]) => `
    <div>
      <h3 class="category-group-title">${escapeHtml(cat)}</h3>
      <div class="protocol-list">
        ${list.map(p => renderProtocolCard(p, entries[p.id] || 0, gaugeById)).join('')}
      </div>
    </div>
  `).join('');
}

function renderProtocolCard(p, todayVal, gaugeById) {
  const isFriction = p.type === 'friction';
  const rollingTotal = p.type === 'rolling_weekly' ? getRollingTotal(state, p.id) : 0;
  const isCompleted = p.type === 'rolling_weekly'
    ? rollingTotal >= p.target
    : !isFriction && todayVal >= p.target;

  const cardClasses = [
    'protocol-card',
    isCompleted ? 'completed' : '',
    isFriction ? 'friction' : '',
    isFriction && todayVal > 0 ? 'has-value' : ''
  ].filter(Boolean).join(' ');

  const impactTags = (p.impacts || []).map(imp => {
    const g = gaugeById[imp.gaugeId];
    if (!g) return '';
    const sign = imp.delta > 0 ? '+' : '';
    return `<span class="impact-tag ${imp.delta < 0 ? 'neg' : ''}">${escapeHtml(g.icon)} ${sign}${imp.delta} ${escapeHtml(g.name)}</span>`;
  }).join('');

  let controlsHtml = '';
  if (p.type === 'boolean') {
    const active = todayVal >= 1;
    controlsHtml = `
      <button type="button" class="btn-check ${active ? 'active' : ''}" data-toggle-proto="${escapeHtml(p.id)}">
        ${active ? '✓ Validé aujourd\'hui' : 'Valider'}
      </button>
    `;
  } else if (p.type === 'counter' || p.type === 'rolling_weekly' || p.type === 'friction') {
    const step = p.step || 1;
    const readout = p.type === 'rolling_weekly'
      ? `${todayVal} ${escapeHtml(p.unit)} auj.`
      : isFriction
        ? `${todayVal} ${escapeHtml(p.unit)}`
        : `${todayVal} / ${p.target} ${escapeHtml(p.unit)}`;

    controlsHtml = `
      <div class="counter-controls">
        <button type="button" class="btn-step" data-step-proto="${escapeHtml(p.id)}" data-delta="${-step}">−</button>
        <span class="counter-readout">${readout}</span>
        <button type="button" class="btn-step" data-step-proto="${escapeHtml(p.id)}" data-delta="${step}">+</button>
        ${p.type === 'counter' ? `<button type="button" class="btn-max" data-set-proto="${escapeHtml(p.id)}" data-val="${p.target}">Max</button>` : ''}
      </div>
    `;
  }

  let extraBar = '';
  if (p.type === 'rolling_weekly') {
    const pct = Math.min(100, Math.round((rollingTotal / p.target) * 100));
    extraBar = `
      <div class="rolling-bar-wrap">
        <div class="rolling-bar-label">
          <span>Cumul 7 jours : <strong>${rollingTotal} / ${p.target} ${escapeHtml(p.unit)}</strong></span>
          <span class="${rollingTotal >= p.target ? 'soberg-ok' : ''}">${rollingTotal >= p.target ? 'Seuil actif ✓' : `${pct}%`}</span>
        </div>
        <div class="mini-progress-track">
          <div class="mini-progress-fill ${rollingTotal >= p.target ? 'done' : ''}" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  } else if (p.type === 'counter') {
    const pct = Math.min(100, Math.round((todayVal / p.target) * 100));
    extraBar = `
      <div class="mini-progress-track">
        <div class="mini-progress-fill ${pct >= 100 ? 'done' : ''}" style="width:${pct}%"></div>
      </div>
    `;
  }

  const showSci = openScienceIds.has(`p_${p.id}`);

  return `
    <article class="${cardClasses}">
      <div class="protocol-head">
        <span class="protocol-title">${escapeHtml(p.title)}</span>
        ${p.scienceNote ? `<button type="button" class="science-toggle" data-toggle-science="p_${escapeHtml(p.id)}">🧬</button>` : ''}
      </div>
      <div class="protocol-impacts">${impactTags}</div>
      ${extraBar}
      <div class="protocol-controls">${controlsHtml}</div>
      ${showSci && p.scienceNote ? `<div class="protocol-science">${escapeHtml(p.scienceNote)}</div>` : ''}
    </article>
  `;
}

function renderBuilder() {
  const catSelect = document.getElementById('proto-category');
  if (catSelect && catSelect.options.length === 0) {
    catSelect.innerHTML = PROTOCOL_CATEGORIES.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  }

  const impactsEditor = document.getElementById('proto-impacts-editor');
  if (impactsEditor) {
    impactsEditor.innerHTML = state.gauges.map(g => `
      <div class="impact-input-row">
        <span>${escapeHtml(g.icon)} ${escapeHtml(g.name)}</span>
        <input type="number" step="1" min="-30" max="30" value="0" data-impact-gauge="${escapeHtml(g.id)}">
      </div>
    `).join('');
  }

  const gaugesList = document.getElementById('manage-gauges-list');
  if (gaugesList) {
    gaugesList.innerHTML = state.gauges.map(g => `
      <div class="manage-item">
        <span>${escapeHtml(g.icon)} <strong>${escapeHtml(g.name)}</strong> · Base ${g.baseline}% · ½-vie ${g.halfLifeDays}j</span>
        ${g.isCore ? '<span class="section-hint">Core</span>' : `<button type="button" class="btn-icon-del" data-del-gauge="${escapeHtml(g.id)}" title="Supprimer">✕</button>`}
      </div>
    `).join('');
  }

  const protosList = document.getElementById('manage-protocols-list');
  if (protosList) {
    protosList.innerHTML = state.protocols.map(p => `
      <div class="manage-item">
        <span><strong>${escapeHtml(p.title)}</strong> (${escapeHtml(p.category)})</span>
        <button type="button" class="btn-icon-del" data-del-proto="${escapeHtml(p.id)}" title="Supprimer">✕</button>
      </div>
    `).join('');
  }
}

function renderTrends() {
  const chartEl = document.getElementById('trends-chart');
  const legendEl = document.getElementById('trends-legend');
  if (!chartEl || !legendEl) return;

  const series = getHistorySeries(state, trendsDays);
  renderTrendsSvg(chartEl, series, state.gauges);
  legendEl.innerHTML = state.gauges.map(g => `
    <span class="legend-item">
      <span class="legend-dot" style="background:${escapeHtml(g.color)}"></span>
      ${escapeHtml(g.icon)} ${escapeHtml(g.name)}
    </span>
  `).join('');
}

function renderAll() {
  renderTopbar();
  renderGauges();
  renderCategoryFilters();
  renderProtocols();
  renderBuilder();
  renderTrends();
}

// --- Événements ---
document.addEventListener('click', (e) => {
  const tabBtn = e.target.closest('.tab-btn');
  if (tabBtn) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    tabBtn.classList.add('active');
    document.getElementById(tabBtn.dataset.tab)?.classList.add('active');
    if (tabBtn.dataset.tab === 'tab-trends') renderTrends();
    return;
  }

  const filterBtn = e.target.closest('[data-cat]');
  if (filterBtn) {
    activeCategory = filterBtn.dataset.cat;
    renderCategoryFilters();
    renderProtocols();
    return;
  }

  const sciBtn = e.target.closest('[data-toggle-science]');
  if (sciBtn) {
    const key = sciBtn.dataset.toggleScience;
    if (openScienceIds.has(key)) openScienceIds.delete(key);
    else openScienceIds.add(key);
    renderGauges();
    renderProtocols();
    return;
  }

  const toggleBtn = e.target.closest('[data-toggle-proto]');
  if (toggleBtn) {
    const id = toggleBtn.dataset.toggleProto;
    const cur = state.logs[state.currentDate]?.entries?.[id] || 0;
    setProtocolEntry(state, id, cur >= 1 ? 0 : 1);
    persist();
    renderAll();
    return;
  }

  const stepBtn = e.target.closest('[data-step-proto]');
  if (stepBtn) {
    adjustProtocolEntry(state, stepBtn.dataset.stepProto, Number(stepBtn.dataset.delta));
    persist();
    renderAll();
    return;
  }

  const setBtn = e.target.closest('[data-set-proto]');
  if (setBtn) {
    setProtocolEntry(state, setBtn.dataset.setProto, Number(setBtn.dataset.val));
    persist();
    renderAll();
    return;
  }

  const delGauge = e.target.closest('[data-del-gauge]');
  if (delGauge) {
    deleteCustomGauge(state, delGauge.dataset.delGauge);
    persist();
    renderAll();
    showToast('Jauge supprimée');
    return;
  }

  const delProto = e.target.closest('[data-del-proto]');
  if (delProto) {
    deleteProtocol(state, delProto.dataset.delProto);
    persist();
    renderAll();
    showToast('Protocole supprimé');
    return;
  }

  const rangeBtn = e.target.closest('[data-days]');
  if (rangeBtn) {
    trendsDays = Number(rangeBtn.dataset.days);
    document.querySelectorAll('.range-btn').forEach(b => b.classList.remove('active'));
    rangeBtn.classList.add('active');
    renderTrends();
  }
});

// Formulaire création de jauge
document.getElementById('form-add-gauge')?.addEventListener('submit', (e) => {
  e.preventDefault();
  try {
    addCustomGauge(state, {
      name: document.getElementById('gauge-name').value,
      subtitle: document.getElementById('gauge-subtitle').value,
      icon: document.getElementById('gauge-icon').value,
      color: document.getElementById('gauge-color').value,
      baseline: document.getElementById('gauge-baseline').value,
      halfLifeDays: document.getElementById('gauge-halflife').value
    });
    e.target.reset();
    document.getElementById('gauge-icon').value = '🧬';
    document.getElementById('gauge-color').value = '#38bdf8';
    document.getElementById('gauge-baseline').value = '45';
    document.getElementById('gauge-halflife').value = '4';
    persist();
    renderAll();
    showToast('Nouvelle jauge créée');
  } catch (err) {
    showToast(err.message);
  }
});

// Formulaire création de protocole
document.getElementById('form-add-protocol')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const impacts = [];
  document.querySelectorAll('[data-impact-gauge]').forEach(input => {
    const val = Number(input.value);
    if (val !== 0) {
      impacts.push({ gaugeId: input.dataset.impactGauge, delta: val });
    }
  });

  try {
    addProtocol(state, {
      title: document.getElementById('proto-title').value,
      category: document.getElementById('proto-category').value,
      type: document.getElementById('proto-type').value,
      target: document.getElementById('proto-target').value,
      unit: document.getElementById('proto-unit').value,
      step: document.getElementById('proto-step').value,
      impacts,
      scienceNote: document.getElementById('proto-science').value
    });
    e.target.reset();
    persist();
    renderAll();
    showToast('Protocole ajouté');
  } catch (err) {
    showToast(err.message);
  }
});

// Export / Import / Reset
document.getElementById('btn-export')?.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bebroken-backup-${toDateKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('input-import')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || !Array.isArray(parsed.gauges) || !Array.isArray(parsed.protocols)) {
        throw new Error('Fichier JSON invalide');
      }
      state = rolloverIfNeeded(parsed);
      persist();
      renderAll();
      showToast('Sauvegarde importée');
    } catch (err) {
      showToast(err.message);
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

document.getElementById('btn-reset')?.addEventListener('click', () => {
  if (!confirm('Réinitialiser toutes les jauges et protocoles aux valeurs par défaut ?')) return;
  state = createInitialState();
  persist();
  renderAll();
  showToast('BeBroken réinitialisé');
});

// Synchro Gist
document.getElementById('form-gist')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  syncConfig = saveSyncConfig(
    document.getElementById('gist-id').value,
    document.getElementById('gist-token').value
  );
  if (!syncConfig.gistId || !syncConfig.token) {
    setSyncPill('', '');
    showToast('Configuration Gist effacée');
    return;
  }
  try {
    setSyncPill('Connexion...', '#f59e0b');
    const res = await pullFromGist(syncConfig);
    if (res.ok) {
      state = res.state;
      persist(true);
      renderAll();
      showToast('Données synchronisées depuis Gist');
    } else if (res.reason === 'empty_gist') {
      await pushToGist(state, syncConfig);
      showToast('Gist initialisé avec tes données locales');
    }
    setSyncPill('Cloud OK', '#10b981');
  } catch {
    setSyncPill('Erreur Sync', '#fb7185');
    showToast('Erreur de connexion au Gist');
  }
});

document.getElementById('btn-gist-pull')?.addEventListener('click', async () => {
  try {
    const res = await pullFromGist(syncConfig);
    if (res.ok) {
      state = res.state;
      persist(true);
      renderAll();
      setSyncPill('Cloud OK', '#10b981');
      showToast('Pull Gist réussi');
    }
  } catch {
    setSyncPill('Erreur Sync', '#fb7185');
    showToast('Erreur Pull Gist');
  }
});

// Init
if (syncConfig.gistId) document.getElementById('gist-id').value = syncConfig.gistId;
if (syncConfig.token) document.getElementById('gist-token').value = syncConfig.token;
setSyncPill('Local', 'var(--border)');

renderAll();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    const prevDate = state.currentDate;
    rolloverIfNeeded(state);
    if (state.currentDate !== prevDate) {
      persist();
      renderAll();
    }
  }
});
