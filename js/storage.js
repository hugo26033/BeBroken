import { createInitialState, rolloverIfNeeded } from './engine.js';

const STORAGE_KEY = 'bebroken_state_v1';
const SYNC_CONFIG_KEY = 'bebroken_gist_config_v1';
const GIST_FILENAME = 'bebroken-save.json';

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState();
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.gauges) || !Array.isArray(parsed.protocols)) {
      return createInitialState();
    }
    return rolloverIfNeeded(parsed);
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function loadSyncConfig() {
  try {
    return JSON.parse(localStorage.getItem(SYNC_CONFIG_KEY)) || { gistId: '', token: '' };
  } catch {
    return { gistId: '', token: '' };
  }
}

export function saveSyncConfig(gistId, token) {
  const cfg = { gistId: (gistId || '').trim(), token: (token || '').trim() };
  localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(cfg));
  return cfg;
}

export async function pushToGist(state, syncConfig) {
  if (!syncConfig?.gistId || !syncConfig?.token) return { ok: false, reason: 'missing_config' };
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
  return { ok: true };
}

export async function pullFromGist(syncConfig) {
  if (!syncConfig?.gistId || !syncConfig?.token) return { ok: false, reason: 'missing_config' };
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
    return { ok: false, reason: 'empty_gist' };
  }
  const parsed = JSON.parse(fileObj.content);
  if (!parsed || !Array.isArray(parsed.gauges) || !Array.isArray(parsed.protocols)) {
    throw new Error('Format de sauvegarde invalide dans le Gist');
  }
  return { ok: true, state: rolloverIfNeeded(parsed) };
}
