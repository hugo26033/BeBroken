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
  getProtocolTarget,
  isProtocolDone,
  parseProtocolInput,
  updateProfile,
  computeSleepDebtHours,
  toDateKey
} from './js/engine.js';
import { PROTOCOL_CATEGORIES } from './js/presets.js';
import { SCIENCE_REFERENCES, PROFILE_DISCLAIMER, computeAgeYears, getProfileMetrics } from './js/profile.js';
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
let selectedGaugeId = null;
const openScienceIds = new Set();
const openTodoCategories = new Set();

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatNumber(value, digits = 0) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return Number(value).toLocaleString('fr-FR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}

function formatHours(value) {
  if (value === null || value === undefined) return '—';
  return `${formatNumber(value, Number.isInteger(value) ? 0 : 1)} h`;
}

function formatLiters(ml) {
  if (!ml) return '—';
  return `${formatNumber(ml / 1000, 1)} L`;
}

function formatCounterValue(value) {
  const n = Number(value) || 0;
  return String(n).replace('.', ',');
}

function setFieldValue(id, value) {
  const el = document.getElementById(id);
  if (!el || document.activeElement === el) return;
  el.value = value;
}

function activateTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-content').forEach(c => {
    c.classList.toggle('active', c.id === tabId);
  });
  if (tabId === 'tab-trends') renderTrends();
  if (tabId === 'tab-profile') renderProfile();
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
  const strip = document.getElementById('gauge-detail-strip');
  if (!grid) return;

  grid.innerHTML = state.gauges.map(g => {
    const delta = g.todayDelta || 0;
    const deltaCls = delta > 0 ? 'pos' : delta < 0 ? 'neg' : 'zero';
    const deltaStr = delta > 0 ? `+${delta}` : `${delta}`;
    const baselinePos = Math.max(0, Math.min(100, state.baseGauges[g.id] ?? g.baseline ?? 45));
    const isSelected = selectedGaugeId === g.id;

    return `
      <div class="gauge-col ${isSelected ? 'selected' : ''}" data-select-gauge="${escapeHtml(g.id)}" title="${escapeHtml(g.subtitle)} (cliquer pour détail)">
        <div class="gauge-col-top">
          <span class="gauge-value" style="color:${escapeHtml(g.color)}">${g.value}%</span>
          <span class="gauge-delta ${deltaCls}">${deltaStr}</span>
        </div>
        <div class="gauge-vtrack">
          <div class="gauge-vfill" style="height:${g.value}%; background:${escapeHtml(g.color)}"></div>
          <div class="gauge-vbaseline" style="bottom:${baselinePos}%" title="Baseline ${baselinePos}%"></div>
        </div>
        <div class="gauge-col-label">
          <span class="gauge-icon">${escapeHtml(g.icon)}</span>
          <span class="gauge-name">${escapeHtml(g.name)}</span>
          ${g.cappedBy ? `<span class="gauge-cap-dot" title="Plafonné à ${g.cappedBy.cap}%${g.cappedBy.reason ? ` — ${escapeHtml(g.cappedBy.reason)}` : ''}">⚠ ${g.cappedBy.cap}%</span>` : ''}
        </div>
      </div>
    `;
  }).join('');

  if (strip) {
    const sel = state.gauges.find(g => g.id === selectedGaugeId);
    if (!sel) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
    } else {
      strip.classList.remove('hidden');
      const capDetail = sel.cappedBy
        ? (sel.cappedBy.reason
          ? escapeHtml(sel.cappedBy.reason)
          : `${escapeHtml(sel.cappedBy.gaugeName)} (${sel.cappedBy.sourceValue}%)`)
        : '';
      strip.innerHTML = `
        <div>
          <strong>${escapeHtml(sel.icon)} ${escapeHtml(sel.name)}</strong> (${escapeHtml(sel.subtitle)}) — ${escapeHtml(sel.scienceSummary || '')}
          ${sel.cappedBy ? `<span class="gauge-cap-warning"> · Plafonné à ${sel.cappedBy.cap}% par ${capDetail}</span>` : ''}
        </div>
        <button type="button" class="science-toggle" data-select-gauge="${escapeHtml(sel.id)}">✕</button>
      `;
    }
  }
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

  const isDone = (p) => isProtocolDone(state, p);

  const positiveProtos = state.protocols.filter(p => p.active !== false && p.type !== 'friction');
  const doneCount = positiveProtos.filter(isDone).length;
  if (hintEl) hintEl.textContent = `${doneCount} / ${positiveProtos.length} validés`;

  const visible = state.protocols.filter(p => p.active !== false && (activeCategory === 'Toutes' || p.category === activeCategory));
  const todoList = visible.filter(p => !isDone(p));
  const doneList = visible.filter(p => isDone(p));

  const groupByCategory = (list) => {
    const groups = new Map();
    for (const cat of PROTOCOL_CATEGORIES) groups.set(cat, []);
    for (const p of list) {
      const cat = p.category || 'Autres';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(p);
    }
    return [...groups.entries()].filter(([, items]) => items.length > 0);
  };

  const renderTodoBody = (list) => {
    if (list.length === 0) {
      return '<div class="empty-col-msg">Tout est validé pour aujourd\'hui ✓</div>';
    }
    const groups = groupByCategory(list);
    return groups.map(([cat, items]) => {
      const isOpen = activeCategory !== 'Toutes' || openTodoCategories.has(cat);
      const isFrictionCat = cat === 'Friction / Malus';
      return `
        <div class="todo-submenu ${isOpen ? 'open' : ''}">
          <button
            type="button"
            class="todo-submenu-head ${isFrictionCat ? 'friction' : ''}"
            data-toggle-todo-cat="${escapeHtml(cat)}"
            aria-expanded="${isOpen}"
          >
            <span class="todo-submenu-title">
              <span class="todo-submenu-chevron">${isOpen ? '▾' : '▸'}</span>
              <span>${escapeHtml(cat)}</span>
            </span>
            <span class="todo-submenu-count">${items.length}</span>
          </button>
          ${isOpen ? `
            <div class="todo-submenu-body">
              <table class="action-table"><tbody>${items.map(p => renderActionRow(p, entries[p.id] || 0, gaugeById, false)).join('')}</tbody></table>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  };

  const todoGroups = groupByCategory(todoList);
  const allTodoOpen = todoGroups.length > 0 && todoGroups.every(([cat]) => openTodoCategories.has(cat));
  const todoHeaderAction = activeCategory === 'Toutes' && todoGroups.length > 1
    ? `<button type="button" class="btn-board-toggle" data-toggle-all-todo="${allTodoOpen ? 'close' : 'open'}">${allTodoOpen ? 'Tout replier' : 'Tout déplier'}</button>`
    : '';

  const renderDoneBody = (list) => list.length === 0
    ? '<div class="empty-col-msg">Aucune action validée pour l\'instant</div>'
    : `<table class="action-table"><tbody>${list.map(p => renderActionRow(p, entries[p.id] || 0, gaugeById, true)).join('')}</tbody></table>`;

  container.innerHTML = `
    <p class="board-hint">Une tâche passe automatiquement dans « Fait » dès que sa cible est atteinte. Pour les compteurs, tu peux saisir directement ta valeur réelle (ex. 10 000 pas, 1h30 ou 1,5 h).</p>
    <div class="todo-done-board">
      <div class="board-col">
        <div class="board-col-head todo">
          <span>À faire</span>
          <span class="board-head-actions">
            ${todoHeaderAction}
            <span class="board-count">${todoList.length}</span>
          </span>
        </div>
        ${renderTodoBody(todoList)}
      </div>
      <div class="board-col">
        <div class="board-col-head done">
          <span>Fait</span>
          <span class="board-count">${doneList.length}</span>
        </div>
        ${renderDoneBody(doneList)}
      </div>
    </div>
  `;
}

function renderActionRow(p, todayVal, gaugeById, isCompleted = false) {
  const isFriction = p.type === 'friction';
  const target = getProtocolTarget(state, p);
  const today = Number(todayVal) || 0;
  const rollingTotal = p.type === 'rolling_weekly' ? getRollingTotal(state, p.id) : 0;
  const epsilon = 1e-6;
  const step = Number(p.step) > 0 ? Number(p.step) : (Number.isInteger(target) ? 1 : 0.5);
  const rollingBeforeToday = rollingTotal - today;
  const remainingToday = p.type === 'rolling_weekly'
    ? Math.max(0, target - rollingBeforeToday)
    : target;
  const canFillTarget = !isFriction && remainingToday > today + epsilon;

  const impactTags = (p.impacts || []).map(imp => {
    const g = gaugeById[imp.gaugeId];
    if (!g) return '';
    const sign = imp.delta > 0 ? '+' : '';
    return `<span class="impact-tag ${imp.delta < 0 ? 'neg' : ''}">${escapeHtml(g.icon)} ${sign}${imp.delta}</span>`;
  }).join('');

  const rollingTag = p.type === 'rolling_weekly'
    ? `<span class="rolling-inline ${rollingTotal >= target ? 'ok' : ''}">7j: ${formatNumber(rollingTotal, Number.isInteger(rollingTotal) ? 0 : 1)}/${formatNumber(target, Number.isInteger(target) ? 0 : 1)}${escapeHtml(p.unit)}</span>`
    : '';

  let controlsHtml = '';
  if (isCompleted) {
    const badge = isFriction
      ? `<span class="badge-friction-sm">⚠ Écart${today > 1 ? ` ×${today}` : ''}</span>`
      : '<span class="badge-done-sm">✓ Fait</span>';
    const undo = p.type === 'rolling_weekly'
      ? ''
      : `<button type="button" class="btn-undo-sm" data-undo-proto="${escapeHtml(p.id)}" title="Remettre dans À faire">↺</button>`;
    controlsHtml = `<span class="done-actions">${badge}${undo}</span>`;
  } else if (p.type === 'boolean' && target <= 1 + epsilon) {
    controlsHtml = `
      <button type="button" class="btn-check-sm" data-toggle-proto="${escapeHtml(p.id)}">
        Valider
      </button>
    `;
  } else {
    const suffix = isFriction
      ? ''
      : p.type === 'rolling_weekly'
        ? `<span class="counter-suffix">${escapeHtml(p.unit)}</span>`
        : `<span class="counter-target">/ ${formatNumber(target, Number.isInteger(target) ? 0 : 1)} ${escapeHtml(p.unit)}</span>`;

    controlsHtml = `
      <div class="counter-inline">
        <button type="button" class="btn-step-sm" data-step-proto="${escapeHtml(p.id)}" data-delta="${-step}">−</button>
        <span class="counter-main">
          <input
            type="text"
            class="counter-input"
            data-input-proto="${escapeHtml(p.id)}"
            value="${escapeHtml(formatCounterValue(today))}"
            inputmode="decimal"
            enterkeyhint="done"
            autocomplete="off"
            aria-label="Valeur pour ${escapeHtml(p.title)}"
          >
          ${suffix}
        </span>
        <button type="button" class="btn-step-sm" data-step-proto="${escapeHtml(p.id)}" data-delta="${step}">+</button>
        ${canFillTarget ? `<button type="button" class="btn-max-sm" data-set-proto="${escapeHtml(p.id)}" data-val="${remainingToday}" title="Remplir jusqu'à la cible">Cible</button>` : ''}
      </div>
    `;
  }

  const showSci = openScienceIds.has(`p_${p.id}`);

  return `
    <tr class="action-row ${isFriction ? 'friction-row' : ''}">
      <td>
        <div class="action-main">
          <div class="action-title-line">
            <span class="action-title">${escapeHtml(p.title)}</span>
            ${p.scienceNote ? `<button type="button" class="science-toggle" data-toggle-science="p_${escapeHtml(p.id)}" title="Explication scientifique">🧬</button>` : ''}
          </div>
          ${isCompleted ? '' : `<div class="action-meta">${impactTags}${rollingTag}</div>`}
          ${showSci && p.scienceNote ? `<div class="row-science-note">${escapeHtml(p.scienceNote)}</div>` : ''}
        </div>
      </td>
      <td class="action-ctrl-cell">${controlsHtml}</td>
    </tr>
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
    gaugesList.innerHTML = state.gauges.map(g => {
      const todayBase = state.baseGauges?.[g.id] ?? g.baseline;
      return `
        <div class="manage-item">
          <span>${escapeHtml(g.icon)} <strong>${escapeHtml(g.name)}</strong> · Baseline du jour ${todayBase}%</span>
          ${g.isCore ? '<span class="section-hint">Core</span>' : `<button type="button" class="btn-icon-del" data-del-gauge="${escapeHtml(g.id)}" title="Supprimer">✕</button>`}
        </div>
      `;
    }).join('');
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

function renderProfileStrip() {
  const el = document.getElementById('profile-strip');
  if (!el) return;

  const p = state.profile || {};
  const m = getProfileMetrics(p, state.currentDate);
  const hasProfile = Boolean(p.birthDate || p.heightCm || p.weightKg);

  const chips = [];
  if (m.age !== null) chips.push(`${m.age} ans`);
  if (p.sex === 'male') chips.push('Homme');
  else if (p.sex === 'female') chips.push('Femme');
  if (p.heightCm) chips.push(`${formatNumber(p.heightCm, Number.isInteger(p.heightCm) ? 0 : 1)} cm`);
  if (p.weightKg) chips.push(`${formatNumber(p.weightKg, Number.isInteger(p.weightKg) ? 0 : 1)} kg`);
  if (m.bmi !== null) chips.push(`IMC ${formatNumber(m.bmi, 1)}`);
  chips.push(`Sommeil ${formatHours(m.sleepHours)}`);
  chips.push(`Protéines ${formatNumber(m.proteinGrams)} g`);
  chips.push(`Eau ${formatLiters(m.hydrationMl)}`);
  chips.push(`Pas ${formatNumber(m.steps)}`);
  const sleepDebt = computeSleepDebtHours(state);
  if (sleepDebt > 0) chips.push(`Dette sommeil ${formatNumber(sleepDebt, Number.isInteger(sleepDebt) ? 0 : 1)} h`);

  el.innerHTML = `
    <span class="profile-strip-label" title="Chaque jour, les jauges repartent de ta baseline personnalisée (profil), avant les protocoles du jour.">♻️ Reset quotidien</span>
    ${chips.map(c => `<span class="profile-chip">${escapeHtml(c)}</span>`).join('')}
    <button type="button" class="link-btn" data-goto-tab="tab-profile">
      ${hasProfile ? 'Modifier le profil' : 'Compléter le profil'}
    </button>
  `;
}

function renderProfile() {
  const p = state.profile || {};
  const m = getProfileMetrics(p, state.currentDate);

  setFieldValue('profile-birthdate', p.birthDate || '');
  setFieldValue('profile-sex', p.sex || 'unspecified');
  setFieldValue('profile-height', p.heightCm ?? '');
  setFieldValue('profile-weight', p.weightKg ?? '');

  const insightsEl = document.getElementById('profile-insights');
  if (insightsEl) {
    const bmiTone = m.bmi === null ? '' : (m.bmi >= 30 || m.bmi < 18.5 ? 'warn' : m.bmi >= 25 ? 'caution' : 'good');
    const card = (label, value, note, tone = '') => `
      <div class="insight-card ${tone}">
        <span class="insight-label">${escapeHtml(label)}</span>
        <strong class="insight-value">${escapeHtml(value)}</strong>
        ${note ? `<span class="insight-note">${escapeHtml(note)}</span>` : ''}
      </div>
    `;

    const missing = [];
    if (!p.birthDate) missing.push('date de naissance');
    if (!p.heightCm) missing.push('taille');
    if (!p.weightKg) missing.push('poids');

    insightsEl.innerHTML = `
      <div class="insight-grid">
        ${card('Âge', m.age !== null ? `${m.age} ans` : '—', m.age !== null ? 'Date de naissance' : 'Date de naissance requise')}
        ${card('IMC', m.bmi !== null ? formatNumber(m.bmi, 1) : '—', m.bmiCategory || 'Taille + poids requis', bmiTone)}
        ${card('Métabolisme de repos', m.bmr !== null ? `${formatNumber(m.bmr)} kcal` : '—', 'Mifflin-St Jeor')}
        ${card('Dépense estimée', m.tdee !== null ? `${formatNumber(m.tdee)} kcal` : '—', '×1,4 (activité légère)')}
        ${card('Sommeil cible', formatHours(m.sleepHours), 'AASM / SRS')}
        ${card('Protéines', `${formatNumber(m.proteinGrams)} g`, 'ISSN / PROT-AGE')}
        ${card('Eau totale', formatLiters(m.hydrationMl), 'EFSA (boissons + aliments)')}
        ${card('Pas quotidiens', formatNumber(m.steps), 'Paluch 2022')}
        ${card('Caféine', `${m.caffeineCutoffHours} h avant coucher`, 'Marge de sécurité')}
      </div>
      ${missing.length ? `<p class="profile-hint">Complète ${missing.join(', ')} pour affiner les cibles.</p>` : ''}
      <p class="profile-hint">L’IMC ne distingue pas masse musculaire et masse grasse : à interpréter avec prudence.</p>
    `;
  }

  const baselinesEl = document.getElementById('profile-baselines');
  if (baselinesEl) {
    baselinesEl.innerHTML = state.gauges.map(g => {
      const base = state.baseGauges?.[g.id] ?? g.baseline ?? 45;
      const configured = Number(g.baseline) || base;
      const diff = Math.round(base - configured);
      const diffStr = diff === 0
        ? ''
        : `<span class="baseline-diff ${diff > 0 ? 'pos' : 'neg'}">${diff > 0 ? '+' : ''}${diff}</span>`;
      return `
        <div class="baseline-row">
          <span>${escapeHtml(g.icon)} ${escapeHtml(g.name)}</span>
          <span class="baseline-value"><strong>${base}%</strong>${diffStr}</span>
        </div>
      `;
    }).join('');
  }

  const refsEl = document.getElementById('science-references');
  if (refsEl) {
    refsEl.innerHTML = SCIENCE_REFERENCES.map(ref => `
      <li>
        <strong>${escapeHtml(ref.topic)}</strong> — ${escapeHtml(ref.text)}
        <a href="${escapeHtml(ref.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(ref.source)}</a>
      </li>
    `).join('');
  }

  const disclaimerEl = document.getElementById('profile-disclaimer');
  if (disclaimerEl) disclaimerEl.textContent = PROFILE_DISCLAIMER;
}

function renderAll() {
  renderTopbar();
  renderGauges();
  renderProfileStrip();
  renderCategoryFilters();
  renderProtocols();
  renderBuilder();
  renderTrends();
  renderProfile();
}

// --- Événements ---
document.addEventListener('click', (e) => {
  const tabBtn = e.target.closest('.tab-btn');
  if (tabBtn) {
    activateTab(tabBtn.dataset.tab);
    return;
  }

  const gotoBtn = e.target.closest('[data-goto-tab]');
  if (gotoBtn) {
    activateTab(gotoBtn.dataset.gotoTab);
    return;
  }

  const filterBtn = e.target.closest('[data-cat]');
  if (filterBtn) {
    activeCategory = filterBtn.dataset.cat;
    renderCategoryFilters();
    renderProtocols();
    return;
  }

  const todoCatBtn = e.target.closest('[data-toggle-todo-cat]');
  if (todoCatBtn) {
    const cat = todoCatBtn.dataset.toggleTodoCat;
    if (openTodoCategories.has(cat)) openTodoCategories.delete(cat);
    else openTodoCategories.add(cat);
    renderProtocols();
    return;
  }

  const toggleAllTodoBtn = e.target.closest('[data-toggle-all-todo]');
  if (toggleAllTodoBtn) {
    const action = toggleAllTodoBtn.dataset.toggleAllTodo;
    if (action === 'close') {
      openTodoCategories.clear();
    } else {
      for (const p of state.protocols) {
        if (p.active !== false) openTodoCategories.add(p.category || 'Autres');
      }
    }
    renderProtocols();
    return;
  }

  const selGauge = e.target.closest('[data-select-gauge]');
  if (selGauge) {
    const id = selGauge.dataset.selectGauge;
    selectedGaugeId = selectedGaugeId === id ? null : id;
    renderGauges();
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
    const protocol = state.protocols.find(p => p.id === id);
    const target = getProtocolTarget(state, protocol);
    const cur = state.logs[state.currentDate]?.entries?.[id] || 0;
    // Valider pose la vraie cible (et non 1 en dur), pour que les objectifs
    // décimaux (ex. 1h30 = 1,5) puissent aussi passer dans « Fait ».
    setProtocolEntry(state, id, cur + 1e-6 >= target ? 0 : target);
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
    setProtocolEntry(state, setBtn.dataset.setProto, setBtn.dataset.val);
    persist();
    renderAll();
    return;
  }

  const undoBtn = e.target.closest('[data-undo-proto]');
  if (undoBtn) {
    setProtocolEntry(state, undoBtn.dataset.undoProto, 0);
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

// Saisie directe d'un compteur (ex. 10 000 pas, 1h30, 1,5 h)
document.addEventListener('change', (e) => {
  const input = e.target.closest?.('[data-input-proto]');
  if (!input) return;
  const id = input.dataset.inputProto;
  const protocol = state.protocols.find(p => p.id === id);
  const raw = input.value.trim();
  if (raw === '') {
    setProtocolEntry(state, id, 0);
    persist();
    renderAll();
    return;
  }
  const value = parseProtocolInput(raw, protocol);
  if (value === null) {
    renderAll();
    showToast('Valeur invalide — utilise un nombre ou une durée (ex. 1h30)');
    return;
  }
  setProtocolEntry(state, id, value);
  persist();
  renderAll();
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const input = e.target.closest?.('[data-input-proto]');
  if (!input) return;
  e.preventDefault();
  input.blur();
});

document.addEventListener('focusin', (e) => {
  if (e.target.matches?.('[data-input-proto]')) e.target.select();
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
      baseline: document.getElementById('gauge-baseline').value
    });
    e.target.reset();
    document.getElementById('gauge-icon').value = '🧬';
    document.getElementById('gauge-color').value = '#38bdf8';
    document.getElementById('gauge-baseline').value = '45';
    persist();
    renderAll();
    showToast('Nouvelle jauge créée');
  } catch (err) {
    showToast(err.message);
  }
});

// Formulaire profil physiologique
document.getElementById('form-profile')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const birthDate = document.getElementById('profile-birthdate').value || null;
  const sex = document.getElementById('profile-sex').value || 'unspecified';
  const heightCm = document.getElementById('profile-height').value || null;
  const weightKg = document.getElementById('profile-weight').value || null;

  if (birthDate) {
    const age = computeAgeYears(birthDate, state.currentDate);
    if (age === null || age < 10 || age > 110) {
      showToast('Date de naissance invalide (10 à 110 ans)');
      return;
    }
  }

  if (heightCm !== null) {
    const h = Number(heightCm);
    if (!Number.isFinite(h) || h < 100 || h > 250) {
      showToast('Taille invalide (100 à 250 cm)');
      return;
    }
  }

  if (weightKg !== null) {
    const w = Number(weightKg);
    if (!Number.isFinite(w) || w < 20 || w > 300) {
      showToast('Poids invalide (20 à 300 kg)');
      return;
    }
  }

  updateProfile(state, { birthDate, sex, heightCm, weightKg });
  persist();
  renderAll();
  showToast('Profil enregistré · cibles et jauges recalées');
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

document.getElementById('btn-force-update')?.addEventListener('click', async () => {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }

    // Recharge les URLs exactes utilisées par la page en ignorant le cache HTTP
    // (GitHub Pages envoie max-age=600).
    const scriptSrc = document.querySelector('script[type="module"]')?.getAttribute('src');
    const styleHref = document.querySelector('link[rel="stylesheet"]')?.getAttribute('href');
    const assets = [
      scriptSrc,
      styleHref,
      './js/engine.js',
      './js/presets.js',
      './js/storage.js',
      './js/charts.js',
      './js/profile.js'
    ].filter(Boolean);
    await Promise.allSettled(assets.map(url => fetch(url, { cache: 'reload' })));
  } catch {
    // On recharge quand même avec un paramètre anti-cache.
  }
  const url = new URL(location.href);
  url.searchParams.set('v', Date.now().toString(36));
  location.replace(url.toString());
});

document.getElementById('btn-reset')?.addEventListener('click', () => {
  if (!confirm('Réinitialiser toutes les jauges et protocoles aux valeurs par défaut ? Ton profil sera conservé.')) return;
  state = createInitialState(toDateKey(), state.profile);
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
persist(true);

let swRegistration = null;
if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloading) {
      reloading = true;
      window.location.reload();
    }
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => { swRegistration = reg; })
      .catch(() => {});
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    swRegistration?.update().catch(() => {});
    const prevDate = state.currentDate;
    rolloverIfNeeded(state, toDateKey());
    if (state.currentDate !== prevDate) {
      persist();
      renderAll();
      showToast('Nouveau jour · jauges remises à niveau');
    }
  }
});

// Reset quotidien même si l'app reste ouverte au passage de minuit.
setInterval(() => {
  const today = toDateKey();
  if (today === state.currentDate) return;
  rolloverIfNeeded(state, today);
  persist();
  renderAll();
  showToast('Nouveau jour · jauges remises à niveau');
}, 60 * 1000);
