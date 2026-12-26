'use strict';

// Credentials stay strictly in browser tab memory (never localStorage/sessionStorage or committed files).
let connectionMode = 'none'; // 'none' | 'telegram' | 'server' | 'preview'
let sessionToken = null;
let apiBase = '';
let tgToken = '';
let tgChatId = '';
let tgBotLabel = '';
let tgLastStatusTs = 0;
let tgLastPhotoId = '';
let tgLocations = [];
let tgCommands = [];
let tgMedia = [];
let activeModalType = null;
let activeCategory = 'all';
let pollTimer = null;
const mediaObjectUrls = new Map();

const els = {
  authScreen: document.getElementById('auth-screen'),
  serverConnectPanel: document.getElementById('server-connect-panel'),
  tabTelegram: document.getElementById('tab-telegram'),
  tabServer: document.getElementById('tab-server'),
  telegramConnectBox: document.getElementById('telegram-connect-box'),
  ownServerConnectBox: document.getElementById('own-server-connect-box'),
  telegramConnectForm: document.getElementById('telegram-connect-form'),
  tgTokenInput: document.getElementById('tg-token-input'),
  tgChatIdInput: document.getElementById('tg-chat-id-input'),
  tgConnectBtn: document.getElementById('tg-connect-btn'),
  serverConnectForm: document.getElementById('server-connect-form'),
  backendUrlInput: document.getElementById('backend-url-input'),
  previewUiBtn: document.getElementById('preview-ui-btn'),
  previewBanner: document.getElementById('preview-banner'),
  exitPreviewBtn: document.getElementById('exit-preview-btn'),
  changeServerBtn: document.getElementById('change-server-btn'),
  setupPanel: document.getElementById('setup-panel'),
  loginPanel: document.getElementById('login-panel'),
  setupForm: document.getElementById('setup-form'),
  loginForm: document.getElementById('login-form'),
  authError: document.getElementById('auth-error'),
  dashboardScreen: document.getElementById('dashboard-screen'),
  connectionSubtitle: document.getElementById('connection-subtitle'),
  onlinePill: document.getElementById('online-pill'),
  pairingBtn: document.getElementById('pairing-btn'),
  refreshBtn: document.getElementById('refresh-btn'),
  logoutBtn: document.getElementById('logout-btn'),
  newKeyBanner: document.getElementById('new-key-banner'),
  newKeyValue: document.getElementById('new-key-value'),
  copyKeyBtn: document.getElementById('copy-key-btn'),
  dismissKeyBtn: document.getElementById('dismiss-key-btn'),
  deviceSelect: document.getElementById('device-select'),
  statModel: document.getElementById('stat-model'),
  statBattery: document.getElementById('stat-battery'),
  statStolen: document.getElementById('stat-stolen'),
  statLastSeen: document.getElementById('stat-lastseen'),
  lsStolen: document.getElementById('ls-stolen'),
  lsApplock: document.getElementById('ls-applock'),
  lsBt: document.getElementById('ls-bt'),
  lsGps: document.getElementById('ls-gps'),
  lsDnd: document.getElementById('ls-dnd'),
  lsRinger: document.getElementById('ls-ringer'),
  capAdmin: document.getElementById('cap-admin'),
  capCam: document.getElementById('cap-cam'),
  capShot: document.getElementById('cap-shot'),
  capDnd: document.getElementById('cap-dnd'),
  cardStolen: document.getElementById('card-stolen'),
  badgeStolen: document.getElementById('badge-stolen'),
  chipStolenOn: document.getElementById('chip-stolen-on'),
  chipStolenOff: document.getElementById('chip-stolen-off'),
  cardApplock: document.getElementById('card-applock'),
  badgeApplock: document.getElementById('badge-applock'),
  chipApplockOn: document.getElementById('chip-applock-on'),
  chipApplockOff: document.getElementById('chip-applock-off'),
  cardLock: document.getElementById('card-lock'),
  badgeLock: document.getElementById('badge-lock'),
  cardCamBack: document.getElementById('card-cam-back'),
  badgeCamBack: document.getElementById('badge-cam-back'),
  cardCamFront: document.getElementById('card-cam-front'),
  badgeCamFront: document.getElementById('badge-cam-front'),
  cardScreenshot: document.getElementById('card-screenshot'),
  badgeScreenshot: document.getElementById('badge-screenshot'),
  cardBt: document.getElementById('card-bt'),
  badgeBt: document.getElementById('badge-bt'),
  chipBtOn: document.getElementById('chip-bt-on'),
  chipBtOff: document.getElementById('chip-bt-off'),
  cardGps: document.getElementById('card-gps'),
  badgeGps: document.getElementById('badge-gps'),
  chipGpsOn: document.getElementById('chip-gps-on'),
  chipGpsOff: document.getElementById('chip-gps-off'),
  cardDnd: document.getElementById('card-dnd'),
  badgeDnd: document.getElementById('badge-dnd'),
  chipDndOn: document.getElementById('chip-dnd-on'),
  chipDndOff: document.getElementById('chip-dnd-off'),
  cardRinger: document.getElementById('card-ringer'),
  badgeRinger: document.getElementById('badge-ringer'),
  chipRingerNormal: document.getElementById('chip-ringer-normal'),
  chipRingerVibrate: document.getElementById('chip-ringer-vibrate'),
  chipRingerSilent: document.getElementById('chip-ringer-silent'),
  cmdSearchInput: document.getElementById('cmd-search-input'),
  customCmdForm: document.getElementById('custom-cmd-form'),
  customCmdInput: document.getElementById('custom-cmd-input'),
  actionToast: document.getElementById('action-toast'),
  outputConsoleTitle: document.getElementById('output-console-title'),
  outputConsoleText: document.getElementById('output-console-text'),
  copyOutputBtn: document.getElementById('copy-output-btn'),
  mapContainer: document.getElementById('map-container'),
  osmLink: document.getElementById('osm-link'),
  locationMeta: document.getElementById('location-meta'),
  locationHistory: document.getElementById('location-history'),
  cmdCount: document.getElementById('cmd-count'),
  commandList: document.getElementById('command-list'),
  mediaCount: document.getElementById('media-count'),
  mediaGallery: document.getElementById('media-gallery'),
  cmdModal: document.getElementById('cmd-modal'),
  cmdModalBackdrop: document.getElementById('cmd-modal-backdrop'),
  cmdModalTitle: document.getElementById('cmd-modal-title'),
  cmdModalDesc: document.getElementById('cmd-modal-desc'),
  cmdModalForm: document.getElementById('cmd-modal-form'),
  cmdModalLabel: document.getElementById('cmd-modal-label'),
  cmdModalInput: document.getElementById('cmd-modal-input'),
  cmdModalCheckWrap: document.getElementById('cmd-modal-check-wrap'),
  cmdModalDryrun: document.getElementById('cmd-modal-dryrun'),
  cmdModalSubmit: document.getElementById('cmd-modal-submit'),
  cmdModalClose: document.getElementById('cmd-modal-close'),
  imageModal: document.getElementById('image-modal'),
  modalTitle: document.getElementById('modal-title'),
  modalImg: document.getElementById('modal-img'),
  modalCaption: document.getElementById('modal-caption'),
  modalCloseBtn: document.getElementById('modal-close-btn'),
};

function clearChildren(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function formatTime(ms) {
  if (!ms) return '—';
  return new Date(ms).toLocaleString();
}

function redactSensitiveCommand(raw) {
  const s = String(raw || '').trim();
  const lower = s.toLowerCase();
  if (lower.startsWith('stolen off ') || lower.startsWith('fmd stolen off ')) {
    return s.replace(/(stolen\s+off\s+)\S+/i, '$1••••••');
  }
  if (lower.startsWith('applock off ') || lower.startsWith('fmd applock off ')) {
    return s.replace(/(applock\s+off\s+)\S+/i, '$1••••••');
  }
  if (lower.startsWith('delete ') || lower.startsWith('fmd delete ')) {
    return s.replace(/(delete\s+)\S+/i, '$1••••••');
  }
  return s;
}

function stripTriggerPrefix(raw) {
  return String(raw || '').trim().replace(/^fmd\s+/i, '').trim();
}

function showToast(text, isError = false) {
  els.actionToast.textContent = text;
  els.actionToast.style.color = isError ? '#fca5a5' : '#6df282';
  els.actionToast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => els.actionToast.classList.add('hidden'), 5000);
}

function setOutputConsole(title, bodyText) {
  els.outputConsoleTitle.textContent = title;
  els.outputConsoleText.textContent = bodyText || '(Empty response)';
}

function updateCapabilityPill(el, label, val) {
  if (typeof val !== 'boolean') {
    el.textContent = `${label}: —`;
    el.className = 'cap-pill';
    return;
  }
  el.textContent = `${label}: ${val ? 'Ready' : 'Off'}`;
  el.className = `cap-pill ${val ? 'ok' : 'warn'}`;
}

function setLiveStateChip(el, text, mode) {
  const valEl = el.querySelector('.ls-value');
  if (valEl) valEl.textContent = text;
  el.className = `live-state-chip${mode ? ` ${mode}` : ''}`;
}

function setCardBadge(badgeEl, text, tone) {
  if (!badgeEl) return;
  badgeEl.textContent = text;
  badgeEl.className = `state-pill ${tone}`;
}

function applyLiveDeviceStates(status) {
  if (!status || typeof status !== 'object') {
    setLiveStateChip(els.lsStolen, '—', '');
    setLiveStateChip(els.lsApplock, '—', '');
    setLiveStateChip(els.lsBt, '—', '');
    setLiveStateChip(els.lsGps, '—', '');
    setLiveStateChip(els.lsDnd, '—', '');
    setLiveStateChip(els.lsRinger, '—', '');
    return;
  }

  // Capabilities & missing-permission highlighting
  updateCapabilityPill(els.capAdmin, 'Device Admin', status.admOk);
  updateCapabilityPill(els.capCam, 'Camera', status.camOk);
  updateCapabilityPill(els.capShot, 'Screenshot Helper', status.shotOk);
  updateCapabilityPill(els.capDnd, 'DND Access', status.dndOk);

  if (typeof status.admOk === 'boolean') {
    els.cardLock.classList.toggle('needs-setup', !status.admOk);
    setCardBadge(els.badgeLock, status.admOk ? 'READY' : 'NEEDS ADMIN', status.admOk ? 'on' : 'warn');
  }
  if (typeof status.camOk === 'boolean') {
    els.cardCamBack.classList.toggle('needs-setup', !status.camOk);
    els.cardCamFront.classList.toggle('needs-setup', !status.camOk);
    setCardBadge(els.badgeCamBack, status.camOk ? 'READY' : 'NEEDS PERM', status.camOk ? 'on' : 'warn');
    setCardBadge(els.badgeCamFront, status.camOk ? 'READY' : 'NEEDS PERM', status.camOk ? 'on' : 'warn');
  }
  if (typeof status.shotOk === 'boolean') {
    els.cardScreenshot.classList.toggle('needs-setup', !status.shotOk);
    setCardBadge(els.badgeScreenshot, status.shotOk ? 'READY' : 'NEEDS HELPER', status.shotOk ? 'on' : 'warn');
  }
  if (typeof status.dndOk === 'boolean') {
    els.cardDnd.classList.toggle('needs-setup', !status.dndOk);
  }

  // Stolen Mode state
  const stolenOn = Boolean(status.stolen);
  setLiveStateChip(els.lsStolen, stolenOn ? 'ACTIVE' : 'Standby', stolenOn ? 'is-danger' : '');
  els.cardStolen.classList.toggle('is-active-danger', stolenOn);
  setCardBadge(els.badgeStolen, stolenOn ? 'ACTIVE' : 'STANDBY', stolenOn ? 'danger' : 'off');
  els.chipStolenOn.className = `chip-btn${stolenOn ? ' is-active-danger' : ''}`;
  els.chipStolenOff.className = `chip-btn${!stolenOn ? ' is-active-off' : ''}`;

  // App Lock state
  if (typeof status.appLock === 'boolean') {
    setLiveStateChip(els.lsApplock, status.appLock ? 'ON' : 'OFF', status.appLock ? 'is-on' : '');
    els.cardApplock.classList.toggle('is-enabled', status.appLock);
    setCardBadge(els.badgeApplock, status.appLock ? 'LOCKED' : 'OFF', status.appLock ? 'on' : 'off');
    els.chipApplockOn.className = `chip-btn${status.appLock ? ' is-active' : ''}`;
    els.chipApplockOff.className = `chip-btn${!status.appLock ? ' is-active-off' : ''}`;
  }

  // Bluetooth state
  if (typeof status.btOn === 'boolean') {
    setLiveStateChip(els.lsBt, status.btOn ? 'ON' : 'OFF', status.btOn ? 'is-on' : '');
    els.cardBt.classList.toggle('is-enabled', status.btOn);
    setCardBadge(els.badgeBt, status.btOn ? 'ON' : 'OFF', status.btOn ? 'on' : 'off');
    els.chipBtOn.className = `chip-btn${status.btOn ? ' is-active' : ''}`;
    els.chipBtOff.className = `chip-btn${!status.btOn ? ' is-active-off' : ''}`;
  }

  // GPS state
  if (typeof status.gpsOn === 'boolean') {
    setLiveStateChip(els.lsGps, status.gpsOn ? 'ON' : 'OFF', status.gpsOn ? 'is-on' : 'is-warn');
    els.cardGps.classList.toggle('is-enabled', status.gpsOn);
    setCardBadge(els.badgeGps, status.gpsOn ? 'ON' : 'OFF', status.gpsOn ? 'on' : 'warn');
    els.chipGpsOn.className = `chip-btn${status.gpsOn ? ' is-active' : ''}`;
    els.chipGpsOff.className = `chip-btn${!status.gpsOn ? ' is-active-warn' : ''}`;
  }

  // DND state
  if (typeof status.dndOn === 'boolean') {
    setLiveStateChip(els.lsDnd, status.dndOn ? 'ON' : 'OFF', status.dndOn ? 'is-warn' : '');
    setCardBadge(
      els.badgeDnd,
      status.dndOk === false ? 'NEEDS PERM' : (status.dndOn ? 'ON' : 'OFF'),
      status.dndOk === false ? 'warn' : (status.dndOn ? 'warn' : 'off')
    );
    els.chipDndOn.className = `chip-btn${status.dndOn ? ' is-active-warn' : ''}`;
    els.chipDndOff.className = `chip-btn${!status.dndOn ? ' is-active-off' : ''}`;
  }

  // Ringer mode
  if (typeof status.ringer === 'string' && status.ringer) {
    const r = status.ringer.toUpperCase();
    const rTone = r === 'NORMAL' ? 'is-on' : (r === 'SILENT' ? 'is-danger' : 'is-warn');
    setLiveStateChip(els.lsRinger, r, rTone);
    setCardBadge(els.badgeRinger, r, r === 'NORMAL' ? 'on' : (r === 'SILENT' ? 'danger' : 'warn'));
    els.chipRingerNormal.className = `chip-btn${r === 'NORMAL' ? ' is-active' : ''}`;
    els.chipRingerVibrate.className = `chip-btn${r === 'VIBRATE' ? ' is-active-warn' : ''}`;
    els.chipRingerSilent.className = `chip-btn${r === 'SILENT' ? ' is-active-danger' : ''}`;
  }
}

// Parse BOTH the new clean human-readable Telegram status card AND legacy STATUS:{json}
function parseTelegramStatusText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;

  // Legacy JSON format fallback
  if (text.startsWith('STATUS:')) {
    try {
      return JSON.parse(text.slice('STATUS:'.length));
    } catch {
      return null;
    }
  }

  // New clean readable card format ("🛡 FMD Live Status")
  if (!text.includes('FMD Live Status')) return null;

  const out = {};
  const batMatch = text.match(/🔋\s*(\d+)%(\s*\(Charging\))?/i);
  if (batMatch) {
    out.bat = Number(batMatch[1]);
    out.chg = Boolean(batMatch[2]);
  }
  const modelMatch = text.match(/📱\s*(.+)/);
  if (modelMatch) out.model = modelMatch[1].trim();

  const stolenMatch = text.match(/Stolen:\s*(ACTIVE|STANDBY)/i);
  out.stolen = stolenMatch ? stolenMatch[1].toUpperCase() === 'ACTIVE' : text.includes('STOLEN MODE');

  const appLockMatch = text.match(/App Lock:\s*(ON|OFF)/i);
  if (appLockMatch) out.appLock = appLockMatch[1].toUpperCase() === 'ON';

  const btMatch = text.match(/BT:\s*(ON|OFF)/i);
  if (btMatch) out.btOn = btMatch[1].toUpperCase() === 'ON';

  const gpsMatch = text.match(/GPS:\s*(ON|OFF)/i);
  if (gpsMatch) out.gpsOn = gpsMatch[1].toUpperCase() === 'ON';

  const dndMatch = text.match(/\bDND:\s*(ON|OFF)/i);
  if (dndMatch) out.dndOn = dndMatch[1].toUpperCase() === 'ON';

  const ringerMatch = text.match(/Ringer:\s*(NORMAL|VIBRATE|SILENT)/i);
  if (ringerMatch) out.ringer = ringerMatch[1].toUpperCase();

  const admMatch = text.match(/Admin:\s*(OK|OFF)/i);
  if (admMatch) out.admOk = admMatch[1].toUpperCase() === 'OK';

  const camMatch = text.match(/Cam:\s*(OK|OFF)/i);
  if (camMatch) out.camOk = camMatch[1].toUpperCase() === 'OK';

  const shotMatch = text.match(/Shot:\s*(OK|OFF)/i);
  if (shotMatch) out.shotOk = shotMatch[1].toUpperCase() === 'OK';

  const dndPermMatch = text.match(/DND-Perm:\s*(OK|OFF)/i);
  if (dndPermMatch) out.dndOk = dndPermMatch[1].toUpperCase() === 'OK';

  const locMatch = text.match(/Location:\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\s*\(±(\d+)m\s*•\s*([^)]+)\)/i);
  if (locMatch) {
    out.lat = Number(locMatch[1]);
    out.lon = Number(locMatch[2]);
    out.acc = Number(locMatch[3]);
    out.prov = locMatch[4].trim();
  }

  const cmdMatch = text.match(/⚡\s*Last:\s*(.+)/);
  if (cmdMatch) out.cmd = cmdMatch[1].trim();

  const resMatch = text.match(/💬\s*([\s\S]*?)(?=\n🕒\s*Updated:|$)/);
  if (resMatch) out.res = resMatch[1].trim();

  const tsMatch = text.match(/ts:(\d{10,16})/);
  if (tsMatch) out.ts = Number(tsMatch[1]);

  const mediaMatch = text.match(/media:([a-z0-9_]+):([A-Za-z0-9_-]+)/i);
  if (mediaMatch) {
    out.photoType = mediaMatch[1];
    out.photoId = mediaMatch[2];
  }
  return out;
}

function showAuthError(msg) {
  els.authError.textContent = msg;
  els.authError.classList.remove('hidden');
}

function hideAuthError() {
  els.authError.classList.add('hidden');
  els.authError.textContent = '';
}

function apiUrl(apiPath) {
  return `${apiBase}${apiPath}`;
}

function validateBackendUrl(raw) {
  let parsed;
  try {
    parsed = new URL(String(raw || '').trim());
  } catch {
    throw new Error('Enter a valid URL starting with https://');
  }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
    throw new Error('Use https:// for hosted servers (http:// allowed only for localhost).');
  }
  return parsed.origin;
}

function validateTelegramCreds(rawToken, rawChatId) {
  const token = String(rawToken || '').trim();
  const chatId = String(rawChatId || '').trim();
  if (!/^\d{5,15}:[A-Za-z0-9_-]{20,}$/.test(token)) {
    throw new Error('Enter a valid Bot Token from @BotFather (format: 123456789:AA...).');
  }
  if (!/^-?\d{4,20}$/.test(chatId)) {
    throw new Error('Enter a valid numeric Chat ID from @userinfobot.');
  }
  return { token, chatId };
}

function tgEndpoint(token, method) {
  return `https://api.telegram.org/bot${token}/${method}`;
}

async function tgApiGet(token, method, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const url = qs ? `${tgEndpoint(token, method)}?${qs}` : tgEndpoint(token, method);
  const res = await fetch(url, { method: 'GET' });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || !data.ok) {
    throw new Error((data && data.description) || `Telegram API error (HTTP ${res.status})`);
  }
  return data.result;
}

async function tgApiPost(token, method, body) {
  const res = await fetch(tgEndpoint(token, method), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || !data.ok) {
    throw new Error((data && data.description) || `Telegram API error (HTTP ${res.status})`);
  }
  return data.result;
}

function selectConnectTab(tab) {
  hideAuthError();
  const isTg = tab === 'telegram';
  els.tabTelegram.classList.toggle('active', isTg);
  els.tabTelegram.setAttribute('aria-selected', String(isTg));
  els.tabServer.classList.toggle('active', !isTg);
  els.tabServer.setAttribute('aria-selected', String(!isTg));
  els.telegramConnectBox.classList.toggle('hidden', !isTg);
  els.ownServerConnectBox.classList.toggle('hidden', isTg);
}

async function apiFetch(url, options = {}) {
  const headers = Object.assign({}, options.headers || {});
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(apiUrl(url), Object.assign({}, options, { headers }));
  if (res.status === 401 && sessionToken) {
    stopDashboard();
    showAuthScreen(false);
    showAuthError('Session expired. Please sign in again.');
    throw new Error('Unauthorized');
  }
  return res;
}

function showServerConnectScreen() {
  els.dashboardScreen.classList.add('hidden');
  els.authScreen.classList.remove('hidden');
  els.serverConnectPanel.classList.remove('hidden');
  els.setupPanel.classList.add('hidden');
  els.loginPanel.classList.add('hidden');
}

function showAuthScreen(setupRequired) {
  els.dashboardScreen.classList.add('hidden');
  els.authScreen.classList.remove('hidden');
  els.serverConnectPanel.classList.add('hidden');
  els.setupPanel.classList.toggle('hidden', !setupRequired);
  els.loginPanel.classList.toggle('hidden', setupRequired);
  els.changeServerBtn.classList.remove('hidden');
}

function showNewKeyBanner(key) {
  els.newKeyValue.textContent = key;
  els.newKeyBanner.classList.remove('hidden');
}

function startServerDashboard() {
  connectionMode = 'server';
  els.previewBanner.classList.add('hidden');
  els.pairingBtn.classList.remove('hidden');
  els.deviceSelect.classList.remove('hidden');
  els.authScreen.classList.add('hidden');
  els.dashboardScreen.classList.remove('hidden');
  refreshState();
  clearInterval(pollTimer);
  pollTimer = setInterval(refreshState, 5000);
}

function startTelegramDashboard() {
  connectionMode = 'telegram';
  els.previewBanner.classList.add('hidden');
  els.newKeyBanner.classList.add('hidden');
  els.pairingBtn.classList.add('hidden');
  els.deviceSelect.classList.add('hidden');
  els.authScreen.classList.add('hidden');
  els.dashboardScreen.classList.remove('hidden');
  els.onlinePill.textContent = 'CONNECTING';
  els.onlinePill.className = 'pill pill-offline';
  els.connectionSubtitle.textContent = `Telegram Bot ${tgBotLabel} • Chat ID ${tgChatId}`;
  els.statModel.textContent = 'Waiting for phone...';
  els.statBattery.textContent = '—';
  els.statStolen.textContent = '—';
  els.statLastSeen.textContent = '—';
  applyLiveDeviceStates(null);
  setOutputConsole(
    'Connected to Telegram Bot',
    'Reading your phone’s single live pinned status card... Tap any of the 21 commands below to control your phone remotely.'
  );
  renderLocations(tgLocations);
  renderCommands(tgCommands);
  renderMedia(tgMedia);
  pollTelegramStatus();
  clearInterval(pollTimer);
  pollTimer = setInterval(pollTelegramStatus, 4000);
}

function startPreviewMode() {
  clearInterval(pollTimer);
  pollTimer = null;
  sessionToken = null;
  connectionMode = 'preview';
  els.authScreen.classList.add('hidden');
  els.dashboardScreen.classList.remove('hidden');
  els.previewBanner.classList.remove('hidden');
  els.pairingBtn.classList.remove('hidden');
  els.deviceSelect.classList.remove('hidden');
  els.newKeyBanner.classList.add('hidden');
  els.onlinePill.textContent = 'PREVIEW MODE';
  els.onlinePill.className = 'pill pill-offline';
  els.connectionSubtitle.textContent = 'Offline preview showing sample ON/OFF indicator styling';
  els.statModel.textContent = 'Preview Device';
  els.statBattery.textContent = '86% (Charging)';
  els.statStolen.textContent = 'Standby';
  els.statLastSeen.textContent = 'Demo';
  applyLiveDeviceStates({
    stolen: false,
    appLock: true,
    btOn: true,
    gpsOn: true,
    dndOn: false,
    ringer: 'NORMAL',
    admOk: true,
    camOk: true,
    shotOk: false,
    dndOk: true,
  });
  renderLocations([]);
  renderCommands([]);
  renderMedia([]);
}

function revokeAllMediaUrls() {
  for (const url of mediaObjectUrls.values()) {
    URL.revokeObjectURL(url);
  }
  mediaObjectUrls.clear();
}

function stopDashboard() {
  clearInterval(pollTimer);
  pollTimer = null;
  sessionToken = null;
  tgToken = '';
  tgChatId = '';
  tgBotLabel = '';
  tgLastStatusTs = 0;
  tgLastPhotoId = '';
  tgLocations = [];
  tgCommands = [];
  tgMedia = [];
  connectionMode = 'none';
  els.previewBanner.classList.add('hidden');
  els.newKeyBanner.classList.add('hidden');
  revokeAllMediaUrls();
}

async function checkAuthStatus() {
  const res = await fetch(apiUrl('/api/auth/status'));
  const contentType = res.headers.get('content-type') || '';
  if (!res.ok || !contentType.includes('application/json')) {
    throw new Error('Backend API not found at this address.');
  }
  const data = await res.json();
  if (typeof data.setupRequired !== 'boolean') {
    throw new Error('Unexpected response from server.');
  }
  return data;
}

async function boot() {
  hideAuthError();
  try {
    const data = await checkAuthStatus();
    showAuthScreen(Boolean(data.setupRequired));
  } catch {
    selectConnectTab('telegram');
    showServerConnectScreen();
  }
}

// Command category tabs & search filtering
function applyCommandFilters() {
  const q = (els.cmdSearchInput.value || '').trim().toLowerCase();
  document.querySelectorAll('.cmd-group').forEach((group) => {
    const cat = group.getAttribute('data-category');
    const catMatches = activeCategory === 'all' || cat === activeCategory;
    let visibleCount = 0;
    group.querySelectorAll('.cmd-card').forEach((card) => {
      const hay = `${card.getAttribute('data-search') || ''} ${card.textContent || ''}`.toLowerCase();
      const show = catMatches && (!q || hay.includes(q));
      card.classList.toggle('hidden', !show);
      if (show) visibleCount++;
    });
    group.classList.toggle('hidden', visibleCount === 0);
  });
}

document.querySelectorAll('.filter-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    activeCategory = tab.getAttribute('data-filter') || 'all';
    document.querySelectorAll('.filter-tab').forEach((t) => t.classList.toggle('active', t === tab));
    applyCommandFilters();
  });
});
els.cmdSearchInput.addEventListener('input', applyCommandFilters);

// Connection tabs & forms
els.tabTelegram.addEventListener('click', () => selectConnectTab('telegram'));
els.tabServer.addEventListener('click', () => selectConnectTab('server'));

els.telegramConnectForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  hideAuthError();
  els.tgConnectBtn.disabled = true;
  els.tgConnectBtn.textContent = 'Connecting...';
  try {
    const { token, chatId } = validateTelegramCreds(els.tgTokenInput.value, els.tgChatIdInput.value);
    const me = await tgApiGet(token, 'getMe');
    await tgApiGet(token, 'getChat', { chat_id: chatId });
    tgToken = token;
    tgChatId = chatId;
    tgBotLabel = me.username ? `@${me.username}` : (me.first_name || 'Bot');
    els.tgTokenInput.value = '';
    startTelegramDashboard();
  } catch (err) {
    tgToken = '';
    tgChatId = '';
    showAuthError(err.message || 'Could not connect Telegram Bot. Open your bot in Telegram and press Start first.');
  } finally {
    els.tgConnectBtn.disabled = false;
    els.tgConnectBtn.textContent = 'Connect Telegram Bot';
  }
});

els.serverConnectForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  hideAuthError();
  try {
    apiBase = validateBackendUrl(els.backendUrlInput.value);
    const data = await checkAuthStatus();
    showAuthScreen(Boolean(data.setupRequired));
  } catch (err) {
    apiBase = '';
    showAuthError(err.message || 'Could not reach backend server. Ensure ALLOWED_ORIGINS includes this site.');
  }
});

els.changeServerBtn.addEventListener('click', () => {
  hideAuthError();
  selectConnectTab('telegram');
  showServerConnectScreen();
});

els.previewUiBtn.addEventListener('click', () => {
  hideAuthError();
  startPreviewMode();
});

els.exitPreviewBtn.addEventListener('click', () => {
  stopDashboard();
  hideAuthError();
  selectConnectTab('telegram');
  showServerConnectScreen();
});

els.setupForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  hideAuthError();
  const pw = document.getElementById('setup-passcode').value;
  const confirmPw = document.getElementById('setup-passcode-confirm').value;
  if (pw !== confirmPw) {
    showAuthError('Passcodes do not match.');
    return;
  }
  try {
    const res = await fetch(apiUrl('/api/auth/setup'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: pw }),
    });
    const data = await res.json();
    if (!res.ok) {
      showAuthError(data.error || 'Setup failed.');
      return;
    }
    sessionToken = data.token;
    if (data.initialDeviceKey) showNewKeyBanner(data.initialDeviceKey);
    startServerDashboard();
  } catch {
    showAuthError('Network error while saving passcode.');
  }
});

els.loginForm.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  hideAuthError();
  const pw = document.getElementById('login-passcode').value;
  try {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: pw }),
    });
    const data = await res.json();
    if (!res.ok) {
      showAuthError(data.error || 'Invalid passcode.');
      return;
    }
    sessionToken = data.token;
    document.getElementById('login-passcode').value = '';
    startServerDashboard();
  } catch {
    showAuthError('Network error while signing in.');
  }
});

els.logoutBtn.addEventListener('click', async () => {
  if (connectionMode === 'server') {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout error
    }
  }
  stopDashboard();
  selectConnectTab('telegram');
  showServerConnectScreen();
});

els.refreshBtn.addEventListener('click', () => {
  if (connectionMode === 'preview') {
    showToast('Preview mode: connect your Telegram Bot to refresh live data.', true);
    return;
  }
  if (connectionMode === 'telegram') {
    pollTelegramStatus();
    showToast('Checked Telegram for latest phone status.');
    return;
  }
  refreshState();
});

els.copyOutputBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(els.outputConsoleText.textContent || '');
    showToast('Copied device response.');
  } catch {
    showToast('Select text manually to copy.', true);
  }
});

els.pairingBtn.addEventListener('click', async () => {
  if (connectionMode !== 'server') {
    showToast('Pairing tokens are only used in Own Server mode.', true);
    return;
  }
  if (!window.confirm('Generate a new device pairing token? The previous token will stop working immediately.')) {
    return;
  }
  try {
    const res = await apiFetch('/api/admin/device-key', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not rotate token.', true);
      return;
    }
    showNewKeyBanner(data.deviceKey);
    showToast('New device pairing token generated.');
  } catch {
    showToast('Failed to generate pairing token.', true);
  }
});

els.copyKeyBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(els.newKeyValue.textContent || '');
    showToast('Pairing token copied to clipboard.');
  } catch {
    showToast('Copy manually from the green banner.', true);
  }
});

els.dismissKeyBtn.addEventListener('click', () => {
  els.newKeyBanner.classList.add('hidden');
  els.newKeyValue.textContent = '';
});

function pulseCardBusy(el) {
  const card = el ? el.closest('.cmd-card') : null;
  if (!card) return;
  card.classList.add('is-busy');
  setTimeout(() => card.classList.remove('is-busy'), 4500);
}

// Wire direct command buttons & chips
document.querySelectorAll('[data-cmd]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const cmd = btn.getAttribute('data-cmd');
    if (cmd) {
      pulseCardBusy(btn);
      enqueueCommand(cmd);
    }
  });
});

// Wire modal-based commands
function openCmdModal(type) {
  activeModalType = type;
  els.cmdModalInput.value = '';
  els.cmdModalCheckWrap.classList.add('hidden');
  els.cmdModalDryrun.checked = true;
  els.cmdModalInput.removeAttribute('min');
  els.cmdModalInput.removeAttribute('max');
  if (type === 'stolen-off') {
    els.cmdModalTitle.textContent = 'Disarm Stolen Mode';
    els.cmdModalDesc.textContent = 'Enter your Stolen Mode recovery password to silence the siren and close the lock alert.';
    els.cmdModalLabel.textContent = 'Recovery password';
    els.cmdModalInput.type = 'password';
    els.cmdModalInput.placeholder = 'Enter recovery password';
    els.cmdModalSubmit.textContent = 'Disarm Stolen Mode';
    els.cmdModalSubmit.className = 'btn btn-primary full';
  } else if (type === 'applock-off') {
    els.cmdModalTitle.textContent = 'Disable FMD App Lock';
    els.cmdModalDesc.textContent = 'Enter your recovery password to allow opening FMD settings without a password prompt.';
    els.cmdModalLabel.textContent = 'Recovery password';
    els.cmdModalInput.type = 'password';
    els.cmdModalInput.placeholder = 'Enter recovery password';
    els.cmdModalSubmit.textContent = 'Disable App Lock';
    els.cmdModalSubmit.className = 'btn btn-primary full';
  } else if (type === 'lock-msg') {
    els.cmdModalTitle.textContent = 'Lock With Custom Message';
    els.cmdModalDesc.textContent = 'Enter the message to splash on your locked screen.';
    els.cmdModalLabel.textContent = 'Lock screen message';
    els.cmdModalInput.type = 'text';
    els.cmdModalInput.placeholder = 'Lost phone — please call owner immediately';
    els.cmdModalSubmit.textContent = 'Lock Device';
    els.cmdModalSubmit.className = 'btn btn-danger full';
  } else if (type === 'say-msg') {
    els.cmdModalTitle.textContent = 'Speak Warning Aloud';
    els.cmdModalDesc.textContent = 'Your phone will speak this message out loud at maximum alarm volume using Text-to-Speech.';
    els.cmdModalLabel.textContent = 'Message to speak';
    els.cmdModalInput.type = 'text';
    els.cmdModalInput.placeholder = 'This phone belongs to its owner. Please return it.';
    els.cmdModalSubmit.textContent = 'Speak Aloud Now';
    els.cmdModalSubmit.className = 'btn btn-primary full';
  } else if (type === 'volume-pct') {
    els.cmdModalTitle.textContent = 'Set Custom Volume (%)';
    els.cmdModalDesc.textContent = 'Enter a volume percentage between 0 and 100 for Alarm, Media, and Ring.';
    els.cmdModalLabel.textContent = 'Volume percentage (0–100)';
    els.cmdModalInput.type = 'number';
    els.cmdModalInput.min = '0';
    els.cmdModalInput.max = '100';
    els.cmdModalInput.placeholder = '80';
    els.cmdModalSubmit.textContent = 'Apply Volume';
    els.cmdModalSubmit.className = 'btn btn-primary full';
  } else if (type === 'delete') {
    els.cmdModalTitle.textContent = 'Factory-Reset Device';
    els.cmdModalDesc.textContent = 'Requires the dedicated wipe password enabled inside General settings. Keep "Safe dry run" checked to test safely first.';
    els.cmdModalLabel.textContent = 'Wipe password';
    els.cmdModalInput.type = 'password';
    els.cmdModalInput.placeholder = 'Enter wipe password';
    els.cmdModalCheckWrap.classList.remove('hidden');
    els.cmdModalSubmit.textContent = 'Send Delete Command';
    els.cmdModalSubmit.className = 'btn btn-danger full';
  }
  els.cmdModal.classList.remove('hidden');
  els.cmdModalInput.focus();
}

function closeCmdModal() {
  activeModalType = null;
  els.cmdModalInput.value = '';
  els.cmdModal.classList.add('hidden');
}

document.querySelectorAll('[data-modal]').forEach((btn) => {
  btn.addEventListener('click', () => openCmdModal(btn.getAttribute('data-modal')));
});
els.cmdModalClose.addEventListener('click', closeCmdModal);
els.cmdModalBackdrop.addEventListener('click', closeCmdModal);

els.cmdModalForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const val = els.cmdModalInput.value.trim();
  if (!val) return;
  if (activeModalType === 'stolen-off') {
    closeCmdModal();
    enqueueCommand(`stolen off ${val}`);
  } else if (activeModalType === 'applock-off') {
    closeCmdModal();
    enqueueCommand(`applock off ${val}`);
  } else if (activeModalType === 'lock-msg') {
    closeCmdModal();
    enqueueCommand(`lock ${val}`);
  } else if (activeModalType === 'say-msg') {
    closeCmdModal();
    enqueueCommand(`say ${val}`);
  } else if (activeModalType === 'volume-pct') {
    const pct = Math.max(0, Math.min(100, Number(val)));
    if (!Number.isFinite(pct)) return;
    closeCmdModal();
    enqueueCommand(`volume ${Math.round(pct)}`);
  } else if (activeModalType === 'delete') {
    const isDryRun = els.cmdModalDryrun.checked;
    if (!isDryRun && !window.confirm('WARNING: This will permanently FACTORY RESET and erase your phone! Continue?')) {
      return;
    }
    closeCmdModal();
    enqueueCommand(isDryRun ? `delete ${val} dryrun` : `delete ${val}`);
  }
});

els.customCmdForm.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const cmd = els.customCmdInput.value.trim();
  if (!cmd) return;
  enqueueCommand(cmd);
  els.customCmdInput.value = '';
});

async function sendTelegramCommand(commandText) {
  const cleaned = stripTriggerPrefix(commandText);
  if (!cleaned) return;
  const displayCmd = redactSensitiveCommand(cleaned);
  const nonce = Date.now().toString(36);
  const payloadText = `CMD:${nonce}:${cleaned}`;

  const entry = {
    id: nonce,
    raw: displayCmd,
    matchKey: cleaned.split(/\s+/).slice(0, 2).join(' ').toLowerCase(),
    status: 'queued',
    deviceId: 'Telegram Bot',
    createdAt: Date.now(),
    result: 'Sending command via Telegram Bot...',
  };
  tgCommands.unshift(entry);
  if (tgCommands.length > 40) tgCommands.pop();
  renderCommands(tgCommands);
  setOutputConsole(`Running "${displayCmd}"`, 'Sending command to your Telegram Bot — your phone will execute and auto-delete the command message shortly...');

  try {
    const msg = await tgApiPost(tgToken, 'sendMessage', {
      chat_id: tgChatId,
      text: payloadText,
      disable_notification: true,
    });
    await tgApiPost(tgToken, 'pinChatMessage', {
      chat_id: tgChatId,
      message_id: msg.message_id,
      disable_notification: true,
    });
    entry.status = 'running';
    entry.result = 'Waiting for phone to execute (usually within 5s)...';
    renderCommands(tgCommands);
    showToast(`Sent: "${displayCmd}"`);
  } catch (err) {
    entry.status = 'error';
    entry.result = err.message || 'Failed to send via Telegram API.';
    renderCommands(tgCommands);
    setOutputConsole(`Error running "${displayCmd}"`, entry.result);
    showToast(entry.result, true);
  }
}

async function pollTelegramStatus() {
  if (connectionMode !== 'telegram' || !tgToken || !tgChatId) return;
  try {
    const chat = await tgApiGet(tgToken, 'getChat', { chat_id: tgChatId });
    const pinnedText = chat && chat.pinned_message && typeof chat.pinned_message.text === 'string'
      ? chat.pinned_message.text.trim()
      : '';
    const status = parseTelegramStatusText(pinnedText);
    if (!status) return;

    const ts = Number(status.ts || 0);
    const isFresh = ts > 0 && Date.now() - ts < 110000;
    if (status.stolen) {
      els.onlinePill.textContent = 'STOLEN MODE';
      els.onlinePill.className = 'pill pill-stolen';
    } else if (isFresh) {
      els.onlinePill.textContent = 'ONLINE';
      els.onlinePill.className = 'pill pill-online';
    } else {
      els.onlinePill.textContent = 'LAST SYNCED';
      els.onlinePill.className = 'pill pill-offline';
    }

    const modelName = String(status.model || 'Android device');
    els.connectionSubtitle.textContent = `Telegram Bot ${tgBotLabel} • Connected: ${modelName}`;
    els.statModel.textContent = modelName;
    els.statBattery.textContent = typeof status.bat === 'number' && status.bat >= 0
      ? `${status.bat}%${status.chg ? ' (Charging)' : ''}`
      : '—';
    els.statStolen.textContent = status.stolen ? 'ACTIVE' : 'Standby';
    els.statLastSeen.textContent = formatTime(ts);

    applyLiveDeviceStates(status);

    // Update live map pin
    const lat = Number(status.lat);
    const lon = Number(status.lon);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat !== 0 || lon !== 0)) {
      const existingTop = tgLocations[0];
      if (!existingTop || existingTop.lat !== lat || existingTop.lon !== lon || existingTop.receivedAt !== ts) {
        tgLocations.unshift({
          lat,
          lon,
          accuracy: Number(status.acc || 0),
          provider: String(status.prov || 'gps'),
          receivedAt: ts || Date.now(),
        });
        if (tgLocations.length > 10) tgLocations.pop();
        renderLocations(tgLocations);
      }
    }

    // Update Live Output Console & Command Log
    if (ts > tgLastStatusTs) {
      tgLastStatusTs = ts;
      const cmdRaw = stripTriggerPrefix(status.cmd || '');
      const cmdDisplay = redactSensitiveCommand(cmdRaw);
      const resText = String(status.res || '').trim();
      const isControlCmd = cmdRaw && cmdRaw !== 'heartbeat' && cmdRaw !== 'startup' && cmdRaw !== 'sync';
      if (isControlCmd && resText) {
        setOutputConsole(`Reply to "${cmdDisplay}" • ${formatTime(ts)}`, resText);
        const key = cmdRaw.split(/\s+/).slice(0, 2).join(' ').toLowerCase();
        const pending = tgCommands.find(
          (c) => c.status !== 'completed' && (
            c.raw.toLowerCase() === cmdDisplay.toLowerCase() ||
            c.matchKey === key
          )
        );
        if (pending) {
          pending.status = 'completed';
          pending.result = resText;
        } else {
          tgCommands.unshift({
            id: String(ts),
            raw: cmdDisplay,
            status: 'completed',
            deviceId: modelName,
            createdAt: ts,
            result: resText,
          });
          if (tgCommands.length > 40) tgCommands.pop();
        }
        renderCommands(tgCommands);
      }
    }

    // Fetch latest photo/screenshot sent via Telegram
    const photoId = typeof status.photoId === 'string' ? status.photoId.trim() : '';
    if (photoId && photoId !== tgLastPhotoId) {
      tgLastPhotoId = photoId;
      const photoType = String(status.photoType || 'camera_back');
      if (!tgMedia.some((m) => m.id === photoId)) {
        tgMedia.unshift({
          id: photoId,
          type: photoType,
          deviceId: modelName,
          caption: status.cmd ? `Via "${redactSensitiveCommand(status.cmd)}"` : 'Captured via Telegram',
          createdAt: ts || Date.now(),
          source: 'telegram',
        });
        if (tgMedia.length > 12) tgMedia.pop();
        await renderMedia(tgMedia);
      }
    }
  } catch {
    // Quiet retry on next interval
  }
}

async function enqueueCommand(commandText) {
  const cleaned = stripTriggerPrefix(commandText);
  if (!cleaned) return;
  if (connectionMode === 'preview') {
    showToast(`Preview mode: "${redactSensitiveCommand(cleaned)}" was not sent. Connect your Telegram Bot to run live.`, true);
    return;
  }
  if (connectionMode === 'telegram') {
    await sendTelegramCommand(cleaned);
    return;
  }
  try {
    const res = await apiFetch('/api/admin/commands', {
      method: 'POST',
      body: JSON.stringify({
        command: cleaned,
        deviceId: els.deviceSelect.value || 'all',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to queue command.', true);
      return;
    }
    showToast(`Queued: "${redactSensitiveCommand(data.command.raw)}"`);
    refreshState();
  } catch {
    showToast('Could not reach server to queue command.', true);
  }
}

async function refreshState() {
  if (connectionMode !== 'server') return;
  try {
    const res = await apiFetch('/api/admin/state');
    if (!res.ok) return;
    const data = await res.json();
    renderDevices(data.devices || []);
    renderLocations(data.locations || []);
    renderCommands(data.commands || []);
    await renderMedia(data.media || []);
  } catch {
    // quiet retry on next interval
  }
}

function renderDevices(devices) {
  const prevSelection = els.deviceSelect.value || 'all';
  clearChildren(els.deviceSelect);

  const allOpt = document.createElement('option');
  allOpt.value = 'all';
  allOpt.textContent = 'All paired devices';
  els.deviceSelect.appendChild(allOpt);

  for (const dev of devices) {
    const opt = document.createElement('option');
    opt.value = dev.deviceId;
    opt.textContent = `${dev.model || dev.deviceId} (${dev.deviceId})`;
    els.deviceSelect.appendChild(opt);
  }
  if (Array.from(els.deviceSelect.options).some((o) => o.value === prevSelection)) {
    els.deviceSelect.value = prevSelection;
  }

  const primary = devices[0];
  if (!primary) {
    els.onlinePill.textContent = 'NO DEVICE';
    els.onlinePill.className = 'pill pill-offline';
    els.connectionSubtitle.textContent = 'Pair your Android app using Device Pairing';
    els.statModel.textContent = '—';
    els.statBattery.textContent = '—';
    els.statStolen.textContent = '—';
    els.statLastSeen.textContent = '—';
    applyLiveDeviceStates(null);
    return;
  }

  const isOnline = Date.now() - (primary.lastSeenAt || 0) < 45000;
  if (primary.stolenModeActive) {
    els.onlinePill.textContent = 'STOLEN MODE';
    els.onlinePill.className = 'pill pill-stolen';
  } else if (isOnline) {
    els.onlinePill.textContent = 'ONLINE';
    els.onlinePill.className = 'pill pill-online';
  } else {
    els.onlinePill.textContent = 'OFFLINE';
    els.onlinePill.className = 'pill pill-offline';
  }

  els.connectionSubtitle.textContent = `Connected device: ${primary.model} (${primary.deviceId})`;
  els.statModel.textContent = primary.model || primary.deviceId;
  els.statBattery.textContent = primary.batteryPct >= 0
    ? `${primary.batteryPct}%${primary.charging ? ' (Charging)' : ''}`
    : '—';
  els.statStolen.textContent = primary.stolenModeActive ? 'ACTIVE' : 'Standby';
  els.statLastSeen.textContent = formatTime(primary.lastSeenAt);
  applyLiveDeviceStates({ stolen: primary.stolenModeActive });
}

function renderLocations(locations) {
  clearChildren(els.locationHistory);
  if (locations.length === 0) {
    clearChildren(els.mapContainer);
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'No GPS fix received yet. Tap fmd locate or fmd pitbull.';
    els.mapContainer.appendChild(p);
    els.mapContainer.removeAttribute('data-coords');
    els.osmLink.classList.add('hidden');
    els.locationMeta.textContent = '';
    return;
  }

  const latest = locations[0];
  const lat = Number(latest.lat);
  const lon = Number(latest.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;

  const delta = 0.005;
  const bbox = `${lon - delta}%2C${lat - delta}%2C${lon + delta}%2C${lat + delta}`;
  const embedSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;
  const mapUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;

  if (els.mapContainer.getAttribute('data-coords') !== `${lat},${lon}`) {
    clearChildren(els.mapContainer);
    const iframe = document.createElement('iframe');
    iframe.title = 'Device live location map';
    iframe.src = embedSrc;
    iframe.loading = 'lazy';
    els.mapContainer.appendChild(iframe);
    els.mapContainer.setAttribute('data-coords', `${lat},${lon}`);
  }

  els.osmLink.href = mapUrl;
  els.osmLink.classList.remove('hidden');
  els.locationMeta.textContent = `${lat.toFixed(6)}, ${lon.toFixed(6)} (±${Math.round(latest.accuracy || 0)}m • ${latest.provider}) • ${formatTime(latest.receivedAt)}`;

  for (const loc of locations.slice(0, 6)) {
    const li = document.createElement('li');
    li.className = 'list-item';
    const top = document.createElement('div');
    top.className = 'list-item-top';
    const coords = document.createElement('span');
    coords.className = 'mono';
    coords.textContent = `${Number(loc.lat).toFixed(5)}, ${Number(loc.lon).toFixed(5)}`;
    const link = document.createElement('a');
    link.href = `https://www.openstreetmap.org/?mlat=${Number(loc.lat)}&mlon=${Number(loc.lon)}#map=16/${Number(loc.lat)}/${Number(loc.lon)}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'small muted';
    link.textContent = 'Map ↗';
    top.append(coords, link);

    const sub = document.createElement('span');
    sub.className = 'muted small';
    sub.textContent = `${loc.provider} • ±${Math.round(loc.accuracy || 0)}m • ${formatTime(loc.receivedAt)}`;
    li.append(top, sub);
    els.locationHistory.appendChild(li);
  }
}

function renderCommands(commands) {
  els.cmdCount.textContent = `${commands.length} command${commands.length === 1 ? '' : 's'}`;
  clearChildren(els.commandList);

  if (commands.length === 0) {
    const li = document.createElement('li');
    li.className = 'list-item muted small';
    li.textContent = 'No commands sent yet.';
    els.commandList.appendChild(li);
    return;
  }

  for (const cmd of commands) {
    const li = document.createElement('li');
    li.className = 'list-item';

    const top = document.createElement('div');
    top.className = 'list-item-top';

    const raw = document.createElement('span');
    raw.className = 'mono';
    raw.textContent = redactSensitiveCommand(cmd.raw);

    const badge = document.createElement('span');
    badge.className = `status-badge status-${cmd.status}`;
    badge.textContent = cmd.status;
    top.append(raw, badge);

    const time = document.createElement('span');
    time.className = 'muted small';
    time.textContent = `Target: ${cmd.deviceId || 'all'} • ${formatTime(cmd.createdAt)}`;
    li.append(top, time);

    if (cmd.result) {
      const result = document.createElement('p');
      result.className = 'small';
      result.style.whiteSpace = 'pre-wrap';
      result.textContent = cmd.result;
      li.appendChild(result);
    }

    els.commandList.appendChild(li);
  }
}

async function fetchMediaBlobUrl(item) {
  if (mediaObjectUrls.has(item.id)) return mediaObjectUrls.get(item.id);
  if (item.source === 'telegram') {
    if (!tgToken) return null;
    const fileInfo = await tgApiGet(tgToken, 'getFile', { file_id: item.id });
    const filePath = String((fileInfo && fileInfo.file_path) || '');
    if (!/^[a-zA-Z0-9._/-]+$/.test(filePath) || filePath.includes('..')) {
      return null;
    }
    const res = await fetch(`https://api.telegram.org/file/bot${tgToken}/${filePath}`);
    if (!res.ok) return null;
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    mediaObjectUrls.set(item.id, objectUrl);
    return objectUrl;
  }

  const res = await apiFetch(`/api/admin/media/${encodeURIComponent(item.id)}`);
  if (!res.ok) return null;
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  mediaObjectUrls.set(item.id, objectUrl);
  return objectUrl;
}

async function renderMedia(items) {
  els.mediaCount.textContent = `${items.length} image${items.length === 1 ? '' : 's'}`;
  const validIds = new Set(items.map((i) => i.id));
  for (const [id, url] of mediaObjectUrls.entries()) {
    if (!validIds.has(id)) {
      URL.revokeObjectURL(url);
      mediaObjectUrls.delete(id);
    }
  }

  clearChildren(els.mediaGallery);
  if (items.length === 0) {
    const p = document.createElement('p');
    p.className = 'muted small';
    p.textContent = 'No camera photos or screenshots uploaded yet.';
    els.mediaGallery.appendChild(p);
    return;
  }

  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'media-card';

    const img = document.createElement('img');
    img.alt = `${item.type} captured at ${formatTime(item.createdAt)}`;
    card.appendChild(img);

    const body = document.createElement('div');
    body.className = 'media-card-body';

    const title = document.createElement('strong');
    title.className = 'small';
    title.textContent = item.type === 'screenshot'
      ? 'Screenshot'
      : item.type === 'camera_front'
        ? 'Front Camera'
        : 'Back Camera';

    const meta = document.createElement('span');
    meta.className = 'muted small';
    meta.textContent = `${item.deviceId} • ${formatTime(item.createdAt)}`;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-ghost small';
    delBtn.textContent = item.source === 'telegram' ? 'Hide' : 'Delete';
    delBtn.addEventListener('click', async () => {
      if (item.source === 'telegram') {
        tgMedia = tgMedia.filter((m) => m.id !== item.id);
        renderMedia(tgMedia);
        return;
      }
      try {
        await apiFetch(`/api/admin/media/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        refreshState();
      } catch {
        showToast('Could not delete image.', true);
      }
    });

    body.append(title, meta);
    if (item.caption) {
      const cap = document.createElement('span');
      cap.className = 'small';
      cap.textContent = item.caption;
      body.appendChild(cap);
    }
    body.appendChild(delBtn);
    card.appendChild(body);
    els.mediaGallery.appendChild(card);

    fetchMediaBlobUrl(item).then((objUrl) => {
      if (!objUrl) return;
      img.src = objUrl;
      img.addEventListener('click', () => {
        els.modalTitle.textContent = title.textContent;
        els.modalImg.src = objUrl;
        els.modalCaption.textContent = `${item.caption || ''} • ${formatTime(item.createdAt)}`;
        els.imageModal.classList.remove('hidden');
      });
    }).catch(() => {});
  }
}

els.modalCloseBtn.addEventListener('click', () => {
  els.imageModal.classList.add('hidden');
  els.modalImg.removeAttribute('src');
});
els.imageModal.querySelector('.modal-backdrop').addEventListener('click', () => {
  els.imageModal.classList.add('hidden');
  els.modalImg.removeAttribute('src');
});

boot();
