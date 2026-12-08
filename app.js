const STORAGE_KEY = 'questlog_save_v1';
const SYNC_CONFIG_KEY = 'questlog_gist_config_v1';
const GIST_FILENAME = 'questlog-save.json';
const SHIELD_COST = 100;
const MAX_LEVEL = 50;
const TESTO_UNLOCK_LEVEL = 10;
const MAX_TESTO_LEVEL = 10;

const TESTO_PERKS_CATALOG = [
  { id: 't_blood', name: '🩸 Sang Chaud', desc: 'Testo Niv. 1+ : +10% dégâts infligés au Boss Hebdomadaire.', check: (s) => s.testoLevel >= 1 },
  { id: 't_alpha', name: '🦁 Présence Alpha', desc: 'Testo Niv. 3+ : +15% XP sur les quêtes Rang B/A/S et journalières Majeures.', check: (s) => s.testoLevel >= 3 },
  { id: 't_rage', name: '⚡ Rage de Fer', desc: 'Testo Niv. 5+ : +15% de chance de Coup Critique supplémentaire sur les quêtes.', check: (s) => s.testoLevel >= 5 },
  { id: 't_titan', name: '🔥 Métabolisme Titan', desc: 'Testo Niv. 7+ : +25% PO sur les quêtes Sport & Code / Tech.', check: (s) => s.testoLevel >= 7 },
  { id: 't_berserk', name: '🌋 Mode Berserk', desc: 'Testo Niv. 10 : +0.50x Multiplicateur global & x2 dégâts au Boss.', check: (s) => s.testoLevel >= 10 }
];

const BOSS_CATALOG = [
  { emoji: '🐉', name: 'Dragon de la Procrastination' },
  { emoji: '🧟', name: 'Liche du Canapé' },
  { emoji: '👹', name: 'Seigneur du Scroll Infini' },
  { emoji: '🕷️', name: 'Hydre des Onglets Ouverts' },
  { emoji: '🤖', name: 'Golem de la Distraction' }
];

const SKINS_CATALOG = [
  { id: 'tier1', name: 'Chasseur Rang E', badge: 'Rang E', unlockLevel: 1, src: './assets/skins/skin_tier1.svg' },
  { id: 'tier2', name: 'Chasseur Éveillé', badge: 'Rang C', unlockLevel: 5, src: './assets/skins/skin_tier2.svg' },
  { id: 'tier3', name: 'Chevalier des Ombres', badge: 'Rang A', unlockLevel: 12, src: './assets/skins/skin_tier3.svg' },
  { id: 'tier4', name: 'Seigneur de Guerre', badge: 'Rang S', unlockLevel: 25, src: './assets/skins/skin_tier4.svg' },
  { id: 'tier5', name: 'Monarque Absolu', badge: 'Monarque', unlockLevel: 40, src: './assets/skins/skin_tier5.svg' }
];

const PERKS_CATALOG = [
  { id: 'start', name: '☕ Caféine IV', desc: '+10% d’efficacité tant que la tasse est chaude.', check: (s) => s.level >= 1 },
  { id: 'first_blood', name: '✅ Syndrome de la case cochée', desc: 'Ressent une poussée de dopamine à chaque validation.', check: (s) => s.completedCount >= 3 },
  { id: 'pouch', name: '🎒 Sacoche d’aventurier', desc: 'Niv. 5+ : +5% PO sur toutes les quêtes et journalières.', gameplay: true, check: (s) => s.level >= 5 },
  { id: 'eternal_flame', name: '🔥 Flamme Éternelle', desc: 'Série globale >= 7 jours : la discipline est devenue un réflexe.', check: (s) => s.globalStreak >= 7 },
  { id: 'routine_master', name: '☀️ Maîtrise de la routine', desc: 'Niv. 10+ : +10% XP sur les tâches journalières.', gameplay: true, check: (s) => s.level >= 10 },
  { id: 'merchant', name: '🪙 Négociant', desc: 'Niv. 15+ : -10% sur tous les prix de la Taverne.', gameplay: true, check: (s) => s.level >= 15 },
  { id: 'crit_strike', name: '💥 Coup Critique', desc: 'Niv. 25+ : 10% de chance de doubler les gains d’une quête.', gameplay: true, check: (s) => s.level >= 25 },
  { id: 'iron_grace', name: '🛡️ Grâce de Discipline', desc: 'Niv. 35+ : -25% sur les malus de Karma Global en cas d’oubli.', gameplay: true, check: (s) => s.level >= 35 },
  { id: 'gym_rat', name: '💪 Souleveur de courses', desc: 'Porte tous les sacs de supermarché en un seul voyage.', check: (s) => s.stats.str >= 3 },
  { id: 'hacker', name: '⌨️ Maître du Ctrl+C / Ctrl+V', desc: 'Résout 80 % des bugs en lisant la documentation.', check: (s) => s.stats.tech >= 3 },
  { id: 'big_brain', name: '🧠 Cerveau Galaxie', desc: 'Comprend enfin ses propres notes de cours.', check: (s) => s.stats.int >= 3 },
  { id: 'iron_will', name: '🛡️ Procrastination vaincue', desc: 'A fait aujourd’hui ce qui pouvait attendre demain.', check: (s) => s.stats.disc >= 4 },
  { id: 'saint', name: '😇 Parangon de Vertu', desc: 'Karma Global >= +100 : même ton réveil te respecte.', check: (s) => s.globalKarma >= 100 },
  { id: 'demon', name: '😈 Seigneur du Chaos', desc: 'Karma Global <= -50 : "Je le ferai demain" est ta devise officielle.', check: (s) => s.globalKarma <= -50 },
  { id: 'giga_chad', name: '🗿 Charisme d’Armoire à Glace', desc: 'Les portes s’ouvrent toutes seules sur ton passage.', check: (s) => s.level >= 6 },
  { id: 'legend', name: '👑 Boss Final de l’Agenda', desc: 'Même les imprévus demandent rendez-vous.', check: (s) => s.level >= 20 }
];

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function createWeeklyBoss(weekKey, level = 1) {
  const weekNum = parseInt(weekKey.split('-W')[1], 10) || 1;
  const template = BOSS_CATALOG[weekNum % BOSS_CATALOG.length];
  const maxHp = 250 + level * 20;
  return {
    weekKey,
    emoji: template.emoji,
    name: template.name,
    maxHp,
    hp: maxHp,
    defeated: false
  };
}

const defaultState = {
  lastModified: 0,
  level: 1,
  prestige: 0,
  selectedSkin: 'auto',
  xp: 0,
  testoLevel: 1,
  testoXp: 0,
  gold: 25,
  globalKarma: 0,
  globalStreak: 0,
  bestGlobalStreak: 0,
  globalStreakCountedToday: false,
  streakShields: 0,
  dailyCombo: 0,
  lastDailyDate: getTodayStr(),
  completedCount: 0,
  bossesDefeated: 0,
  weeklyBoss: createWeeklyBoss(getWeekKey(), 1),
  stats: { str: 1, int: 1, tech: 1, disc: 1 },
  dailies: [
    { id: 201, title: 'Boire 1,5 L d’eau', weight: 5, completedToday: false, streak: 0 },
    { id: 202, title: '30 min de travail profond sans distraction', weight: 10, completedToday: false, streak: 0 }
  ],
  quests: [
    { id: 1, title: 'Configurer la synchro GitHub Gist', category: 'Code / Tech', xp: 35, repeatable: false }
  ],
  rewards: [
    { id: 101, title: '☕ Pause café / thé sans culpabilité', cost: 25 },
    { id: 102, title: '🎮 1h de jeu vidéo ou série', cost: 75 },
    { id: 103, title: '🍕 Repas plaisir au choix', cost: 150 }
  ]
};

let state = loadState();
let syncConfig = loadSyncConfig();
let pushTimeout = null;

function loadSyncConfig() {
  try {
    return JSON.parse(localStorage.getItem(SYNC_CONFIG_KEY)) || { gistId: '', token: '' };
  } catch {
    return { gistId: '', token: '' };
  }
}

function saveSyncConfig(gistId, token) {
  syncConfig = { gistId: gistId.trim(), token: token.trim() };
  localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(syncConfig));
}

function setSyncStatus(text, color = 'var(--text-muted)') {
  const el = document.getElementById('sync-status');
  if (el) {
    el.textContent = text;
    el.style.color = color;
  }
}

function normalizeState(rawObj) {
  const dailies = Array.isArray(rawObj.dailies)
    ? rawObj.dailies.map(d => ({ ...d, streak: typeof d.streak === 'number' ? d.streak : 0 }))
    : structuredClone(defaultState.dailies);

  const quests = Array.isArray(rawObj.quests)
    ? rawObj.quests.map(q => ({ ...q, subtasks: Array.isArray(q.subtasks) ? q.subtasks : [] }))
    : structuredClone(defaultState.quests);

  return {
    ...structuredClone(defaultState),
    ...rawObj,
    lastModified: typeof rawObj.lastModified === 'number' ? rawObj.lastModified : 0,
    level: Math.min(MAX_LEVEL, Math.max(1, typeof rawObj.level === 'number' ? rawObj.level : 1)),
    prestige: typeof rawObj.prestige === 'number' ? rawObj.prestige : 0,
    selectedSkin: typeof rawObj.selectedSkin === 'string' ? rawObj.selectedSkin : 'auto',
    testoLevel: Math.min(MAX_TESTO_LEVEL, Math.max(1, typeof rawObj.testoLevel === 'number' ? rawObj.testoLevel : 1)),
    testoXp: typeof rawObj.testoXp === 'number' ? Math.max(0, rawObj.testoXp) : 0,
    globalKarma: typeof rawObj.globalKarma === 'number' ? rawObj.globalKarma : 0,
    globalStreak: typeof rawObj.globalStreak === 'number' ? rawObj.globalStreak : 0,
    bestGlobalStreak: typeof rawObj.bestGlobalStreak === 'number' ? rawObj.bestGlobalStreak : 0,
    globalStreakCountedToday: Boolean(rawObj.globalStreakCountedToday),
    streakShields: typeof rawObj.streakShields === 'number' ? rawObj.streakShields : 0,
    dailyCombo: typeof rawObj.dailyCombo === 'number' ? rawObj.dailyCombo : 0,
    bossesDefeated: typeof rawObj.bossesDefeated === 'number' ? rawObj.bossesDefeated : 0,
    weeklyBoss: rawObj.weeklyBoss && rawObj.weeklyBoss.weekKey ? rawObj.weeklyBoss : createWeeklyBoss(getWeekKey(), rawObj.level || 1),
    lastDailyDate: rawObj.lastDailyDate || getTodayStr(),
    dailies,
    quests,
    stats: { ...defaultState.stats, ...(rawObj.stats || {}) },
    rewards: rawObj.rewards || structuredClone(defaultState.rewards)
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    return normalizeState(JSON.parse(raw));
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState(skipCloudPush = false) {
  if (!skipCloudPush) {
    state.lastModified = Date.now();
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

  if (!skipCloudPush && syncConfig.gistId && syncConfig.token) {
    scheduleCloudPush();
  }
}

// --- Synchronisation GitHub Gist (Pull & Push) ---
function scheduleCloudPush() {
  setSyncStatus('Enregistrement cloud...', 'var(--gold)');
  clearTimeout(pushTimeout);
  pushTimeout = setTimeout(() => {
    pushToGist();
  }, 1500);
}

async function pushToGist() {
  if (!syncConfig.gistId || !syncConfig.token) return;
  try {
    const res = await fetch(`https://api.github.com/gists/${syncConfig.gistId}`, {
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${syncConfig.token}`,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify(state, null, 2)
          }
        }
      })
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setSyncStatus(`Synchronisé (${timeStr})`, 'var(--xp-bar)');
  } catch (err) {
    console.error('Erreur Push Gist:', err);
    setSyncStatus('Hors ligne (sauvegarde locale active)', 'var(--danger)');
  }
}

async function pullFromGist(manual = false) {
  if (!syncConfig.gistId || !syncConfig.token) return;
  setSyncStatus('Vérification cloud...', 'var(--accent)');

  try {
    // Paramètre anti-cache pour obtenir la dernière révision immédiatement
    const res = await fetch(`https://api.github.com/gists/${syncConfig.gistId}?t=${Date.now()}`, {
      headers: {
        'Authorization': `Bearer ${syncConfig.token}`,
        'Accept': 'application/vnd.github+json'
      }
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const fileObj = data.files && data.files[GIST_FILENAME];

    if (!fileObj || !fileObj.content) {
      throw new Error(`Fichier ${GIST_FILENAME} introuvable dans le Gist`);
    }

    const remoteRaw = JSON.parse(fileObj.content);
    const isRemoteEmpty = !remoteRaw || Object.keys(remoteRaw).length === 0;

    if (isRemoteEmpty) {
      // Premier branchement sur un Gist vierge : on pousse la sauvegarde locale
      await pushToGist();
      if (manual) showToast('Gist initialisé avec ta sauvegarde locale !');
      return;
    }

    const remoteState = normalizeState(remoteRaw);

    if (remoteState.lastModified > state.lastModified) {
      // Le cloud est plus récent : on met à jour l'appareil local
      state = remoteState;
      saveState(true);
      render();
      if (manual) showToast('Progression récupérée depuis le cloud !');
    } else if (state.lastModified > remoteState.lastModified) {
      // L'appareil local a des modifications plus récentes : on pousse vers le cloud
      await pushToGist();
      if (manual) showToast('Modifications locales envoyées vers le cloud !');
    } else if (manual) {
      showToast('Déjà à jour avec le cloud.');
    }

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setSyncStatus(`Synchronisé (${timeStr})`, 'var(--xp-bar)');
  } catch (err) {
    console.error('Erreur Pull Gist:', err);
    setSyncStatus('Échec synchro (vérifie ID/Token ou réseau)', 'var(--danger)');
    if (manual) showToast('Erreur de connexion au Gist GitHub.');
  }
}

// --- Vérification du changement de jour & Bilan de Karma / Séries ---
function checkDailyRollover() {
  const today = getTodayStr();
  if (state.lastDailyDate === today) return;

  const lastDate = new Date(state.lastDailyDate + 'T00:00:00');
  const currentDate = new Date(today + 'T00:00:00');
  const diffDays = Math.max(1, Math.round((currentDate - lastDate) / (1000 * 60 * 60 * 24)));

  let missedPenalty = 0;
  let shieldsUsed = 0;
  const totalMissedDays = (!state.globalStreakCountedToday ? 1 : 0) + (diffDays - 1);
  const protectedByShield = state.dailies.length > 0 && totalMissedDays > 0 && state.streakShields >= totalMissedDays;

  if (protectedByShield) {
    state.streakShields -= totalMissedDays;
    shieldsUsed = totalMissedDays;
  } else if (totalMissedDays > 0 && state.dailies.length > 0) {
    state.globalStreak = 0;
  }

  state.dailies.forEach(d => {
    if (!d.completedToday) {
      missedPenalty += d.weight;
      if (!protectedByShield) d.streak = 0;
    } else if (diffDays > 1 && !protectedByShield) {
      d.streak = 0;
    }
    d.completedToday = false;
    d.lastAwardedXp = 0;
    d.lastAwardedGold = 0;
  });

  if (diffDays > 1 && state.dailies.length > 0) {
    const fullDayTotal = state.dailies.reduce((sum, d) => sum + d.weight, 0);
    missedPenalty += fullDayTotal * (diffDays - 1);
  }

  if (state.level >= 35 && missedPenalty > 0) {
    missedPenalty = Math.round(missedPenalty * 0.75);
  }

  state.globalKarma -= missedPenalty;
  state.globalStreakCountedToday = false;
  state.dailyCombo = 0;
  state.lastDailyDate = today;

  const testoLostLevel = applyTestoDecay(diffDays);
  saveState();

  if (testoLostLevel) {
    setTimeout(() => {
      showToast(`🩸 Érosion de Testo ! Tu es descendu au Testo Niv. ${state.testoLevel}.`);
    }, 900);
  }
  if (shieldsUsed > 0) {
    setTimeout(() => {
      showToast(`🛡️ ${shieldsUsed} Bouclier(s) utilisé(s) ! Tes séries sont sauves.`);
    }, 500);
  } else if (missedPenalty > 0) {
    setTimeout(() => {
      showToast(`🌅 Nouveau jour ! Tâches manquées : -${missedPenalty} Karma Global.`);
    }, 500);
  }
}

function checkWeeklyBossRollover() {
  const currentWeek = getWeekKey();
  if (!state.weeklyBoss || state.weeklyBoss.weekKey !== currentWeek) {
    state.weeklyBoss = createWeeklyBoss(currentWeek, state.level);
    saveState();
  }
}

function damageWeeklyBoss(amount) {
  if (!state.weeklyBoss || state.weeklyBoss.defeated || amount <= 0) return false;
  const finalDmg = Math.round(amount * getBossDamageMultiplier());
  state.weeklyBoss.hp = Math.max(0, state.weeklyBoss.hp - finalDmg);

  if (state.weeklyBoss.hp === 0) {
    state.weeklyBoss.defeated = true;
    state.bossesDefeated = (state.bossesDefeated || 0) + 1;
    const rewardXp = Math.round(state.weeklyBoss.maxHp * 0.6);
    const rewardGold = Math.round(state.weeklyBoss.maxHp * 0.4);
    state.xp += rewardXp;
    state.gold += rewardGold;
    state.streakShields += 1;
    checkLevelUp();
    setTimeout(() => {
      showToast(`🏆 BOSS VAINCU ! Coffre : +${rewardXp} XP, +${rewardGold} PO & +1 🛡️ !`);
    }, 400);
    return true;
  }
  return false;
}

function renderBoss() {
  const boss = state.weeklyBoss;
  if (!boss) return;

  const banner = document.getElementById('boss-banner');
  banner.classList.toggle('defeated', boss.defeated);
  document.getElementById('boss-emoji').textContent = boss.defeated ? '🏆' : boss.emoji;
  document.getElementById('boss-name').textContent = boss.name;
  document.getElementById('boss-week-tag').textContent = boss.defeated ? 'Vaincu !' : 'Boss Hebdo';

  const rewardXp = Math.round(boss.maxHp * 0.6);
  const rewardGold = Math.round(boss.maxHp * 0.4);
  document.getElementById('boss-reward-hint').textContent = boss.defeated
    ? `Coffre récupéré ! Prochain Boss lundi (${state.bossesDefeated || 0} vaincu(s) au total)`
    : `Butin : +${rewardXp} XP · +${rewardGold} PO · +1 🛡️`;

  document.getElementById('boss-hp-text').textContent = boss.defeated
    ? '0 / ' + boss.maxHp + ' PV'
    : `${boss.hp} / ${boss.maxHp} PV`;

  const hpPct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
  document.getElementById('boss-bar').style.width = `${hpPct}%`;
}

function isTestoUnlocked() {
  return state.level >= TESTO_UNLOCK_LEVEL || (state.prestige || 0) > 0;
}

function getTestoXpForNextLevel(tLvl) {
  if (tLvl >= MAX_TESTO_LEVEL) return 0;
  return 100 + (tLvl - 1) * 75;
}

function getDailyTestoDecay(tLvl) {
  return 10 + tLvl * 4;
}

function addTestoXp(amount) {
  if (!isTestoUnlocked() || amount <= 0) return;
  if (state.testoLevel >= MAX_TESTO_LEVEL) {
    state.testoXp = 0;
    return;
  }
  state.testoXp += amount;
  let leveledUp = false;
  let req = getTestoXpForNextLevel(state.testoLevel);
  while (state.testoLevel < MAX_TESTO_LEVEL && state.testoXp >= req) {
    state.testoXp -= req;
    state.testoLevel += 1;
    leveledUp = true;
    req = getTestoXpForNextLevel(state.testoLevel);
  }
  if (state.testoLevel >= MAX_TESTO_LEVEL) {
    state.testoXp = 0;
  }
  if (leveledUp) {
    setTimeout(() => {
      showToast(`🩸 TESTO NIVEAU ${state.testoLevel} ! Nouveau buff débloqué !`);
    }, 300);
  }
}

function applyTestoDecay(days) {
  if (!isTestoUnlocked() || days <= 0) return false;
  const startLevel = state.testoLevel;
  const decay = getDailyTestoDecay(state.testoLevel) * days;
  state.testoXp -= decay;
  while (state.testoXp < 0 && state.testoLevel > 1) {
    state.testoLevel -= 1;
    state.testoXp += getTestoXpForNextLevel(state.testoLevel);
  }
  if (state.testoXp < 0) state.testoXp = 0;
  return state.testoLevel < startLevel;
}

function getBossDamageMultiplier() {
  if (!isTestoUnlocked()) return 1;
  let mult = 1;
  if (state.testoLevel >= 1) mult += 0.10;
  if (state.testoLevel >= 10) mult *= 2;
  return mult;
}

function getMultiplierDetails() {
  const streakBonus = Math.min(1.0, state.globalStreak * 0.10);
  const comboBonus = Math.min(0.5, state.dailyCombo * 0.05);
  const prestigeBonus = (state.prestige || 0) * 0.10;
  const berserkBonus = (isTestoUnlocked() && state.testoLevel >= 10) ? 0.50 : 0;
  const total = Number((1 + streakBonus + comboBonus + prestigeBonus + berserkBonus).toFixed(2));
  return {
    streakPct: Math.round(streakBonus * 100),
    comboPct: Math.round(comboBonus * 100),
    prestigePct: Math.round(prestigeBonus * 100),
    berserkPct: Math.round(berserkBonus * 100),
    total
  };
}

function getDiscountedCost(baseCost) {
  return state.level >= 15 ? Math.max(5, Math.round(baseCost * 0.9)) : baseCost;
}

function toRoman(num) {
  const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let n = num;
  let out = '';
  for (const [val, sym] of map) {
    while (n >= val) { out += sym; n -= val; }
  }
  return out || String(num);
}

function getDailyKarmaScore() {
  return state.dailies.reduce((acc, d) => {
    return acc + (d.completedToday ? d.weight : -d.weight);
  }, 0);
}

function getAlignmentTitle(karma) {
  if (karma >= 40) return 'Parangon';
  if (karma >= 15) return 'Vertueux';
  if (karma > 0) return 'Bienveillant';
  if (karma === 0) return 'Neutre';
  if (karma > -15) return 'Négligent';
  if (karma > -40) return 'Corrompu';
  return 'Chaotique';
}

function getXpForNextLevel(level) {
  if (level >= MAX_LEVEL) return 0;
  return 100 + (level - 1) * 50 + Math.pow(level - 1, 2) * 15;
}

function getRankTitle(level) {
  if (level < 3) return 'Novice';
  if (level < 6) return 'Apprenti';
  if (level < 10) return 'Mercenaire';
  if (level < 15) return 'Opérateur';
  if (level < 20) return 'Chevalier';
  if (level < 25) return 'Champion';
  if (level < 32) return 'Vétéran';
  if (level < 40) return 'Maître';
  if (level < 50) return 'Légende';
  return 'Demi-Dieu';
}

function getDominantStatColor() {
  const entries = [
    ['str', '#ef4444'],
    ['int', '#38bdf8'],
    ['tech', '#a855f7'],
    ['disc', '#10b981']
  ];
  let best = entries[0];
  for (const entry of entries) {
    if ((state.stats[entry[0]] || 0) > (state.stats[best[0]] || 0)) {
      best = entry;
    }
  }
  return best[1];
}

function isSkinUnlocked(skin) {
  return state.level >= skin.unlockLevel || (state.prestige || 0) > 0;
}

function getActiveSkin() {
  if (state.selectedSkin && state.selectedSkin !== 'auto') {
    const chosen = SKINS_CATALOG.find(s => s.id === state.selectedSkin);
    if (chosen && isSkinUnlocked(chosen)) return chosen;
  }
  let best = SKINS_CATALOG[0];
  for (const skin of SKINS_CATALOG) {
    if (isSkinUnlocked(skin)) best = skin;
  }
  return best;
}

// --- Mise à jour visuelle du Skin RPG & des Auras ---
function updateAvatarVisuals() {
  const skin = getActiveSkin();
  const imgEl = document.getElementById('hero-skin-img');
  if (imgEl && imgEl.getAttribute('src') !== skin.src) {
    imgEl.setAttribute('src', skin.src);
  }
  document.getElementById('avatar-tier-pill').textContent = skin.badge;
  document.getElementById('physique-label').textContent = skin.name;

  // Sélecteur de skin (Vestiaire)
  const selectEl = document.getElementById('skin-select');
  if (selectEl) {
    selectEl.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = 'auto';
    autoOpt.textContent = '✨ Auto (Meilleur)';
    selectEl.appendChild(autoOpt);

    SKINS_CATALOG.forEach(s => {
      const unlocked = isSkinUnlocked(s);
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.disabled = !unlocked;
      opt.textContent = unlocked ? `${s.badge} · ${s.name}` : `🔒 Niv. ${s.unlockLevel} · ${s.name}`;
      selectEl.appendChild(opt);
    });
    selectEl.value = state.selectedSkin || 'auto';
  }

  // Aura dynamique sur le cadre (Karma / Testo / Prestige)
  const frameEl = document.getElementById('avatar-frame');
  const alignIcon = document.getElementById('avatar-alignment-icon');
  const effectiveKarma = state.globalKarma + getDailyKarmaScore();

  frameEl.classList.remove('aura-good', 'aura-evil', 'aura-testo', 'aura-prestige');
  if (effectiveKarma >= 15) {
    frameEl.classList.add('aura-good');
    alignIcon.textContent = '😇';
  } else if (effectiveKarma <= -15) {
    frameEl.classList.add('aura-evil');
    alignIcon.textContent = '😈';
  } else if ((state.prestige || 0) > 0) {
    frameEl.classList.add('aura-prestige');
    alignIcon.textContent = '★';
  } else if (isTestoUnlocked() && state.testoLevel >= 3) {
    frameEl.classList.add('aura-testo');
    alignIcon.textContent = '🩸';
  } else {
    alignIcon.textContent = '';
  }
}

function renderKarma() {
  const dailyKarma = getDailyKarmaScore();
  const maxDailyPossible = Math.max(10, state.dailies.reduce((sum, d) => sum + d.weight, 0));

  const globalBadge = document.getElementById('karma-global-badge');
  const globalValEl = document.getElementById('global-karma');
  globalValEl.textContent = state.globalKarma > 0 ? `+${state.globalKarma}` : state.globalKarma;

  globalBadge.classList.remove('positive', 'negative');
  if (state.globalKarma > 0) globalBadge.classList.add('positive');
  else if (state.globalKarma < 0) globalBadge.classList.add('negative');

  const dailyValEl = document.getElementById('daily-karma-val');
  dailyValEl.textContent = dailyKarma > 0 ? `+${dailyKarma}` : dailyKarma;
  document.getElementById('alignment-title').textContent = getAlignmentTitle(dailyKarma);

  const evilBar = document.getElementById('karma-bar-evil');
  const goodBar = document.getElementById('karma-bar-good');

  if (dailyKarma < 0) {
    const pct = Math.min(100, (Math.abs(dailyKarma) / maxDailyPossible) * 100);
    evilBar.style.width = `${pct}%`;
    goodBar.style.width = '0%';
  } else if (dailyKarma > 0) {
    const pct = Math.min(100, (dailyKarma / maxDailyPossible) * 100);
    goodBar.style.width = `${pct}%`;
    evilBar.style.width = '0%';
  } else {
    evilBar.style.width = '0%';
    goodBar.style.width = '0%';
  }
}

function toggleDaily(id) {
  const daily = state.dailies.find(d => d.id === id);
  if (!daily) return;

  daily.completedToday = !daily.completedToday;

  if (daily.completedToday) {
    const mult = getMultiplierDetails().total;
    const alphaBonus = (isTestoUnlocked() && state.testoLevel >= 3 && daily.weight >= 20) ? 0.15 : 0;
    const xpMult = (state.level >= 10 ? mult + 0.10 : mult) + alphaBonus;
    const goldMult = state.level >= 5 ? mult + 0.05 : mult;
    const xpGain = Math.round(daily.weight * 1.5 * xpMult);
    const goldGain = Math.round(daily.weight * goldMult);

    const testoGain = isTestoUnlocked() ? (daily.weight >= 20 ? 15 : daily.weight >= 10 ? 5 : 0) : 0;
    daily.lastAwardedXp = xpGain;
    daily.lastAwardedGold = goldGain;
    daily.lastAwardedTesto = testoGain;
    daily.streak = (daily.streak || 0) + 1;

    state.dailyCombo += 1;
    state.globalKarma += daily.weight;
    state.xp += xpGain;
    state.gold += goldGain;
    addTestoXp(testoGain);
    const bossDmg = daily.weight * 2;
    damageWeeklyBoss(bossDmg);

    let toastMsg = `😇 +${daily.weight} Karma, +${xpGain} XP, +${goldGain} PO${testoGain > 0 ? `, +${testoGain} 🩸` : ''} (-${Math.round(bossDmg * getBossDamageMultiplier())} PV Boss) !`;
    const allDone = state.dailies.length > 0 && state.dailies.every(d => d.completedToday);
    if (allDone && !state.globalStreakCountedToday) {
      state.globalStreak += 1;
      state.globalStreakCountedToday = true;
      state.bestGlobalStreak = Math.max(state.bestGlobalStreak, state.globalStreak);
      toastMsg = `🔥 100% du jour ! Série globale : ${state.globalStreak}j (+${xpGain} XP) !`;
    }

    checkLevelUp();
    showToast(toastMsg);
  } else {
    daily.streak = Math.max(0, (daily.streak || 1) - 1);
    state.dailyCombo = Math.max(0, state.dailyCombo - 1);
    state.globalKarma -= daily.weight;
    state.xp = Math.max(0, state.xp - (daily.lastAwardedXp ?? Math.round(daily.weight * 1.5)));
    state.gold = Math.max(0, state.gold - (daily.lastAwardedGold ?? daily.weight));
    daily.lastAwardedXp = 0;
    daily.lastAwardedGold = 0;
    if (daily.lastAwardedTesto) {
      state.testoXp = Math.max(0, state.testoXp - daily.lastAwardedTesto);
      daily.lastAwardedTesto = 0;
    }
    if (state.weeklyBoss && !state.weeklyBoss.defeated) {
      state.weeklyBoss.hp = Math.min(state.weeklyBoss.maxHp, state.weeklyBoss.hp + daily.weight * 2);
    }

    if (state.globalStreakCountedToday) {
      state.globalStreak = Math.max(0, state.globalStreak - 1);
      state.globalStreakCountedToday = false;
    }
  }

  saveState();
  render();
}

function checkLevelUp() {
  if (state.level >= MAX_LEVEL) {
    state.xp = 0;
    return;
  }
  let leveledUp = false;
  let required = getXpForNextLevel(state.level);
  while (state.level < MAX_LEVEL && state.xp >= required) {
    state.xp -= required;
    state.level += 1;
    leveledUp = true;
    required = getXpForNextLevel(state.level);
  }
  if (state.level >= MAX_LEVEL) {
    state.xp = 0;
  }
  if (leveledUp) {
    const avatarBox = document.getElementById('avatar-box');
    if (avatarBox) {
      avatarBox.classList.remove('level-up-anim');
      void avatarBox.offsetWidth;
      avatarBox.classList.add('level-up-anim');
    }
    if (state.level >= MAX_LEVEL) {
      showToast(`👑 NIVEAU MAX (${MAX_LEVEL}) ATTEINT ! L'Ascension Prestige est disponible !`);
    } else {
      showToast(`🎉 NIVEAU ${state.level} ! Ton avatar évolue !`);
    }
  }
}

function completeQuest(id) {
  const index = state.quests.findIndex(q => q.id === id);
  if (index === -1) return;

  const quest = state.quests[index];
  if (!quest.repeatable) {
    state.quests.splice(index, 1);
  } else if (Array.isArray(quest.subtasks)) {
    quest.subtasks.forEach(st => { st.done = false; });
  }

  const mult = getMultiplierDetails().total;
  const alphaBonus = (isTestoUnlocked() && state.testoLevel >= 3 && quest.xp >= 75) ? 0.15 : 0;
  const titanGoldBonus = (isTestoUnlocked() && state.testoLevel >= 7 && (quest.category === 'Sport' || quest.category === 'Code / Tech')) ? 0.25 : 0;
  const goldMult = (state.level >= 5 ? mult + 0.05 : mult) + titanGoldBonus;

  const baseCrit = state.level >= 25 ? 0.10 : 0;
  const testoCrit = (isTestoUnlocked() && state.testoLevel >= 5) ? 0.15 : 0;
  const isCrit = Math.random() < (baseCrit + testoCrit);
  const critFactor = isCrit ? 2 : 1;

  const xpGained = Math.round(quest.xp * (mult + alphaBonus) * critFactor);
  const goldEarned = Math.round(quest.xp * 0.7 * goldMult * critFactor);

  let testoGain = 0;
  if (isTestoUnlocked()) {
    if (quest.xp >= 300) testoGain = 75;
    else if (quest.xp >= 150) testoGain = 35;
    else if (quest.xp >= 75) testoGain = 15;
    if (quest.category === 'Sport') {
      testoGain = Math.max(10, Math.round(testoGain * 1.5));
    }
  }

  state.xp += xpGained;
  state.gold += goldEarned;
  state.completedCount += 1;
  state.dailyCombo += 1;
  addTestoXp(testoGain);
  damageWeeklyBoss(quest.xp);

  if (quest.category === 'Sport') state.stats.str += 1;
  else if (quest.category === 'Études') state.stats.int += 1;
  else if (quest.category === 'Code / Tech') state.stats.tech += 1;
  else state.stats.disc += 1;

  checkLevelUp();
  saveState();
  render();
  const critLabel = isCrit ? '💥 COUP CRITIQUE ! ' : '';
  const testoLabel = testoGain > 0 ? `, +${testoGain} 🩸` : '';
  showToast(`${critLabel}⚡ ${mult > 1 ? `(${mult.toFixed(2)}x) ` : ''}+${xpGained} XP, +${goldEarned} PO${testoLabel} (-${Math.round(quest.xp * getBossDamageMultiplier())} PV Boss) !`);
}

function toggleSubtask(questId, subtaskId) {
  const quest = state.quests.find(q => q.id === questId);
  if (!quest || !Array.isArray(quest.subtasks)) return;
  const subtask = quest.subtasks.find(st => st.id === subtaskId);
  if (!subtask) return;

  subtask.done = !subtask.done;
  const stepXp = Math.max(5, Math.round(quest.xp * 0.15));
  const stepDmg = Math.max(10, Math.round(quest.xp * 0.2));

  if (subtask.done) {
    state.xp += stepXp;
    damageWeeklyBoss(stepDmg);
    checkLevelUp();

    const allStepsDone = quest.subtasks.length > 0 && quest.subtasks.every(st => st.done);
    if (allStepsDone) {
      completeQuest(questId);
      return;
    }
    saveState();
    render();
    showToast(`✅ Étape validée : +${stepXp} XP & -${stepDmg} PV au Boss !`);
  } else {
    state.xp = Math.max(0, state.xp - stepXp);
    if (state.weeklyBoss && !state.weeklyBoss.defeated) {
      state.weeklyBoss.hp = Math.min(state.weeklyBoss.maxHp, state.weeklyBoss.hp + stepDmg);
    }
    saveState();
    render();
  }
}

function render() {
  checkDailyRollover();
  checkWeeklyBossRollover();

  const isMaxLevel = state.level >= MAX_LEVEL;
  const requiredXp = getXpForNextLevel(state.level);
  const progressPercent = isMaxLevel ? 100 : Math.min(100, (state.xp / requiredXp) * 100);

  document.getElementById('player-level').textContent = state.level;
  document.getElementById('player-rank').textContent = getRankTitle(state.level);

  const prestigeBadge = document.getElementById('prestige-badge');
  if ((state.prestige || 0) > 0) {
    prestigeBadge.textContent = `★ Prestige ${toRoman(state.prestige)}`;
    prestigeBadge.classList.remove('hidden');
  } else {
    prestigeBadge.classList.add('hidden');
  }

  const prestigeBtn = document.getElementById('btn-prestige');
  prestigeBtn.classList.toggle('hidden', !isMaxLevel);

  document.getElementById('player-gold').textContent = state.gold;
  document.getElementById('global-streak').textContent = state.globalStreak;
  document.getElementById('streak-shields').textContent = state.streakShields;

  const streakBadge = document.getElementById('streak-badge');
  streakBadge.classList.toggle('active', state.globalStreak > 0);
  streakBadge.title = `Série globale : ${state.globalStreak}j (Record : ${state.bestGlobalStreak}j)`;

  const mult = getMultiplierDetails();
  document.getElementById('total-multiplier').textContent = `x${mult.total.toFixed(2)}`;
  const prestigeText = mult.prestigePct > 0 ? ` · Prestige +${mult.prestigePct}%` : '';
  const berserkText = mult.berserkPct > 0 ? ` · Berserk +${mult.berserkPct}%` : '';
  document.getElementById('multiplier-breakdown').textContent = `Série +${mult.streakPct}% · Combo du jour ${state.dailyCombo} (+${mult.comboPct}%)${prestigeText}${berserkText}`;

  document.getElementById('quests-completed').textContent = state.completedCount;
  document.getElementById('current-xp').textContent = isMaxLevel ? 'MAX' : state.xp;
  document.getElementById('next-level-xp').textContent = isMaxLevel ? 'MAX' : requiredXp;
  document.getElementById('xp-bar').style.width = `${progressPercent}%`;

  document.getElementById('stat-str').textContent = state.stats.str;
  document.getElementById('stat-int').textContent = state.stats.int;
  document.getElementById('stat-tech').textContent = state.stats.tech;
  document.getElementById('stat-disc').textContent = state.stats.disc;

  renderKarma();
  renderTesto();
  renderBoss();
  updateAvatarVisuals();
  renderPerks();
  renderDailies();
  renderQuests();
  renderRewards();
}

function renderDailies() {
  const listEl = document.getElementById('daily-list');
  listEl.innerHTML = '';

  const doneCount = state.dailies.filter(d => d.completedToday).length;
  document.getElementById('daily-progress-text').textContent = `${doneCount} / ${state.dailies.length} accomplies`;

  if (state.dailies.length === 0) {
    listEl.innerHTML = `<li class="empty-state">Aucune tâche journalière configurée. Ajoutes-en une ci-dessus !</li>`;
    return;
  }

  const mult = getMultiplierDetails().total;

  state.dailies.forEach(daily => {
    const previewXp = Math.round(daily.weight * 1.5 * mult);
    const li = document.createElement('li');
    li.className = `quest-item ${daily.completedToday ? 'daily-done' : ''}`;
    li.innerHTML = `
      <label class="daily-left">
        <input type="checkbox" class="daily-checkbox" data-toggle-daily="${daily.id}" ${daily.completedToday ? 'checked' : ''}>
        <div class="quest-info">
          <span class="quest-title">${escapeHtml(daily.title)}</span>
          <div class="quest-meta">
            <span class="tag tag-streak">🔥 ${daily.streak || 0}j</span>
            ${daily.completedToday
              ? `<span class="tag tag-karma-good">😇 +${daily.weight} Karma validé</span>`
              : `<span class="tag tag-karma-evil">😈 -${daily.weight} Karma si non fait</span>`
            }
            <span class="tag tag-xp">+${previewXp} XP</span>
          </div>
        </div>
      </label>
      <div class="quest-actions">
        <button class="btn-delete" data-del-daily="${daily.id}" title="Supprimer cette habitude">✕</button>
      </div>
    `;
    listEl.appendChild(li);
  });
}

function renderTesto() {
  const lockedEl = document.getElementById('testo-locked');
  const unlockedEl = document.getElementById('testo-unlocked');
  const unlocked = isTestoUnlocked();

  lockedEl.classList.toggle('hidden', unlocked);
  unlockedEl.classList.toggle('hidden', !unlocked);
  if (!unlocked) return;

  const isMax = state.testoLevel >= MAX_TESTO_LEVEL;
  const req = getTestoXpForNextLevel(state.testoLevel);
  const pct = isMax ? 100 : Math.min(100, (state.testoXp / req) * 100);

  document.getElementById('testo-level').textContent = state.testoLevel;
  document.getElementById('testo-decay').textContent = `Érosion : -${getDailyTestoDecay(state.testoLevel)} / jour`;
  document.getElementById('testo-xp').textContent = isMax ? 'MAX' : state.testoXp;
  document.getElementById('testo-next-xp').textContent = isMax ? 'MAX' : req;
  document.getElementById('testo-bar').style.width = `${pct}%`;

  const list = document.getElementById('testo-perks-list');
  list.innerHTML = '';
  TESTO_PERKS_CATALOG.forEach(perk => {
    if (perk.check(state)) {
      const span = document.createElement('span');
      span.className = 'testo-perk-badge';
      span.textContent = perk.name;
      span.title = perk.desc;
      list.appendChild(span);
    }
  });
}

function renderPerks() {
  const container = document.getElementById('perks-list');
  container.innerHTML = '';
  PERKS_CATALOG.forEach(perk => {
    if (perk.check(state)) {
      const span = document.createElement('span');
      span.className = perk.gameplay ? 'perk-badge gameplay' : 'perk-badge';
      span.textContent = perk.name;
      span.title = perk.desc;
      container.appendChild(span);
    }
  });
}

function renderQuests() {
  const filter = document.getElementById('filter-category').value;
  const listEl = document.getElementById('quest-list');
  listEl.innerHTML = '';

  const filtered = filter === 'ALL' ? state.quests : state.quests.filter(q => q.category === filter);
  if (filtered.length === 0) {
    listEl.innerHTML = `<li class="empty-state">Aucune quête active dans cette catégorie.</li>`;
    return;
  }

  const mult = getMultiplierDetails().total;

  filtered.forEach(quest => {
    const previewXp = Math.round(quest.xp * mult);
    const goldReward = Math.round(previewXp * 0.7);
    const subtasks = Array.isArray(quest.subtasks) ? quest.subtasks : [];
    const doneSteps = subtasks.filter(s => s.done).length;
    const subtasksHtml = subtasks.length > 0
      ? `<ul class="subtasks-list">
          ${subtasks.map(st => `
            <li class="subtask-item ${st.done ? 'done' : ''}">
              <label>
                <input type="checkbox" data-subtask-quest="${quest.id}" data-subtask-id="${st.id}" ${st.done ? 'checked' : ''}>
                <span>${escapeHtml(st.title)}</span>
              </label>
            </li>
          `).join('')}
        </ul>`
      : '';

    const li = document.createElement('li');
    li.className = 'quest-item';
    li.innerHTML = `
      <div class="quest-info">
        <span class="quest-title">${escapeHtml(quest.title)}</span>
        <div class="quest-meta">
          <span class="tag">${quest.category}</span>
          <span class="tag tag-xp">+${previewXp} XP</span>
          <span class="tag tag-gold">+${goldReward} PO</span>
          ${subtasks.length > 0 ? `<span class="tag">📋 ${doneSteps}/${subtasks.length}</span>` : ''}
          ${quest.repeatable ? '<span class="tag">↻ Répétable</span>' : ''}
        </div>
        ${subtasksHtml}
      </div>
      <div class="quest-actions">
        <button class="btn-complete" data-id="${quest.id}">Valider</button>
        <button class="btn-delete" data-del="${quest.id}" title="Supprimer">✕</button>
      </div>
    `;
    listEl.appendChild(li);
  });
}

function renderRewards() {
  const shieldCost = getDiscountedCost(SHIELD_COST);
  document.getElementById('shop-shields-count').textContent = state.streakShields;
  document.getElementById('shield-cost-tag').textContent = `Coût : ${shieldCost} PO${state.level >= 15 ? ' (-10%)' : ''}`;
  const buyShieldBtn = document.getElementById('btn-buy-shield');
  buyShieldBtn.disabled = state.gold < shieldCost;

  const listEl = document.getElementById('reward-list');
  listEl.innerHTML = '';

  if (state.rewards.length === 0) {
    listEl.innerHTML = `<li class="empty-state">Ajoute tes propres récompenses IRL ci-dessus !</li>`;
    return;
  }

  state.rewards.forEach(reward => {
    const finalCost = getDiscountedCost(reward.cost);
    const canAfford = state.gold >= finalCost;
    const li = document.createElement('li');
    li.className = 'quest-item';
    li.innerHTML = `
      <div class="quest-info">
        <span class="quest-title">${escapeHtml(reward.title)}</span>
        <div class="quest-meta">
          <span class="tag tag-gold">Coût : ${finalCost} PO${state.level >= 15 ? ' (-10%)' : ''}</span>
        </div>
      </div>
      <div class="quest-actions">
        <button class="btn-buy" data-buy="${reward.id}" ${canAfford ? '' : 'disabled'}>S'offrir</button>
        <button class="btn-delete" data-del-reward="${reward.id}" title="Supprimer">✕</button>
      </div>
    `;
    listEl.appendChild(li);
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// --- Événements DOM ---
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn, .tab-content').forEach(el => el.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

document.getElementById('daily-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const titleInput = document.getElementById('daily-title');
  const weight = parseInt(document.getElementById('daily-weight').value, 10);
  state.dailies.push({
    id: Date.now(),
    title: titleInput.value.trim(),
    weight,
    completedToday: false,
    streak: 0
  });
  titleInput.value = '';
  saveState();
  render();
});

document.getElementById('daily-list').addEventListener('change', (e) => {
  if (e.target.dataset.toggleDaily) {
    toggleDaily(Number(e.target.dataset.toggleDaily));
  }
});

document.getElementById('daily-list').addEventListener('click', (e) => {
  if (e.target.dataset.delDaily) {
    state.dailies = state.dailies.filter(d => d.id !== Number(e.target.dataset.delDaily));
    saveState();
    render();
  }
});

document.getElementById('quest-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const titleInput = document.getElementById('quest-title');
  const subtasksInput = document.getElementById('quest-subtasks');
  const rawLines = subtasksInput.value.split('\n').map(s => s.trim()).filter(Boolean);
  const baseId = Date.now();
  const subtasks = rawLines.map((title, idx) => ({ id: baseId + idx + 1, title, done: false }));

  state.quests.unshift({
    id: baseId,
    title: titleInput.value.trim(),
    category: document.getElementById('quest-category').value,
    xp: parseInt(document.getElementById('quest-difficulty').value, 10),
    repeatable: document.getElementById('quest-repeatable').checked,
    subtasks
  });
  titleInput.value = '';
  subtasksInput.value = '';
  saveState();
  render();
});

document.getElementById('quest-list').addEventListener('change', (e) => {
  if (e.target.dataset.subtaskQuest && e.target.dataset.subtaskId) {
    toggleSubtask(Number(e.target.dataset.subtaskQuest), Number(e.target.dataset.subtaskId));
  }
});

document.getElementById('quest-list').addEventListener('click', (e) => {
  if (e.target.dataset.id) completeQuest(Number(e.target.dataset.id));
  if (e.target.dataset.del) {
    state.quests = state.quests.filter(q => q.id !== Number(e.target.dataset.del));
    saveState();
    render();
  }
});

document.getElementById('btn-prestige').addEventListener('click', () => {
  if (state.level < MAX_LEVEL) return;
  if (confirm(`Ascensionner vers le Prestige ${toRoman((state.prestige || 0) + 1)} ?\nTu reviendras au niveau 1 avec un bonus permanent de +10% XP & PO (tes quêtes, séries, stats et PO sont conservés).`)) {
    state.prestige = (state.prestige || 0) + 1;
    state.level = 1;
    state.xp = 0;
    saveState();
    render();
    showToast(`★ ASCENSION ! Prestige ${toRoman(state.prestige)} atteint (+${state.prestige * 10}% XP/PO permanents) !`);
  }
});

document.getElementById('btn-buy-shield').addEventListener('click', () => {
  const cost = getDiscountedCost(SHIELD_COST);
  if (state.gold >= cost) {
    state.gold -= cost;
    state.streakShields += 1;
    saveState();
    render();
    showToast('🛡️ Bouclier de Série acheté ! Ta série est protégée.');
  }
});

document.getElementById('reward-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const titleInput = document.getElementById('reward-title');
  const costInput = document.getElementById('reward-cost');
  state.rewards.push({
    id: Date.now(),
    title: titleInput.value.trim(),
    cost: parseInt(costInput.value, 10)
  });
  titleInput.value = '';
  saveState();
  render();
});

document.getElementById('reward-list').addEventListener('click', (e) => {
  if (e.target.dataset.buy) {
    const reward = state.rewards.find(r => r.id === Number(e.target.dataset.buy));
    const finalCost = reward ? getDiscountedCost(reward.cost) : 0;
    if (reward && state.gold >= finalCost) {
      state.gold -= finalCost;
      saveState();
      render();
      showToast(`🎁 Récompense débloquée : ${reward.title} !`);
    }
  }
  if (e.target.dataset.delReward) {
    state.rewards = state.rewards.filter(r => r.id !== Number(e.target.dataset.delReward));
    saveState();
    render();
  }
});

document.getElementById('skin-select').addEventListener('change', (e) => {
  state.selectedSkin = e.target.value;
  saveState();
  updateAvatarVisuals();
});

document.getElementById('filter-category').addEventListener('change', render);

// Événements Synchro GitHub Gist
document.getElementById('btn-save-sync').addEventListener('click', () => {
  const gistId = document.getElementById('gist-id').value;
  const token = document.getElementById('gist-token').value;
  saveSyncConfig(gistId, token);
  if (gistId && token) {
    pullFromGist(true);
  } else {
    setSyncStatus('Non configuré (Local uniquement)');
    showToast('Synchronisation cloud désactivée.');
  }
});

document.getElementById('btn-force-sync').addEventListener('click', () => {
  pullFromGist(true);
});

// Export / Import / Reset
document.getElementById('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `questlog-v4-backup-${getTodayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('input-import').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const imported = JSON.parse(event.target.result);
      if (typeof imported.level === 'number' && Array.isArray(imported.quests)) {
        state = normalizeState(imported);
        saveState();
        render();
        showToast('Sauvegarde importée !');
      }
    } catch { showToast('Fichier invalide.'); }
  };
  reader.readAsText(file);
  e.target.value = '';
});

document.getElementById('btn-reset').addEventListener('click', () => {
  if (confirm('Réinitialiser toute ta progression (niveau, XP, karma et quêtes) ?')) {
    state = structuredClone(defaultState);
    saveState();
    render();
  }
});

let toastTimeout;
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.add('hidden'), 3500);
}

// Initialisation
if (syncConfig.gistId) document.getElementById('gist-id').value = syncConfig.gistId;
if (syncConfig.token) document.getElementById('gist-token').value = syncConfig.token;

setInterval(render, 60000);

// Synchronise automatiquement quand on revient sur l'onglet ou l'app mobile
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && syncConfig.gistId && syncConfig.token) {
    pullFromGist(false);
  }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js'));
}

render();
if (syncConfig.gistId && syncConfig.token) {
  pullFromGist(false);
}
