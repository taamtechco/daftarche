import {
  fa,
  fa2,
  JA_MONTHS,
  toJalaali,
  fromJalaali,
  jalaliMonthLength,
  toIsoDate,
  parseIsoDate,
  todayIso,
  formatJalali,
  daysFromToday,
  shiftIsoDays,
} from './jalali.js';

/* ==========================================================================
   Icons (inline SVG, stroke = currentColor)
   ========================================================================== */

const ICONS = {
  user: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.6 3.2-5.6 7-5.6s6.4 2 7 5.6"/>',
  users:
    '<path d="M15.5 19.5v-1.4a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1.4"/><circle cx="9.3" cy="7.8" r="3.2"/><path d="M17 11.2a3 3 0 1 0-1.7-5.5"/><path d="M21 19.5v-1.3a3.8 3.8 0 0 0-2.8-3.6"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="4.2"/><path d="m8.4 12.1 2.5 2.5 4.8-5.2"/>',
  settings:
    '<path d="M4 7h9M18.5 7H20M4 17h1.5M11 17h9"/><circle cx="15.8" cy="7" r="2.4"/><circle cx="8.2" cy="17" r="2.4"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
  chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  phone:
    '<path d="M6.6 4h2.7l1.3 4.2-2 1.3a12 12 0 0 0 5.9 5.9l1.3-2L20 14.7v2.7a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.6 6.2 2 2 0 0 1 6.6 4Z"/>',
  edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M7 7l1 13h8l1-13M10 11v5M14 11v5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3.6"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
  copy:
    '<rect x="8" y="8" width="11" height="11" rx="2.6"/><path d="M16 8V6.6A2.6 2.6 0 0 0 13.4 4h-7A2.4 2.4 0 0 0 4 6.4v7A2.6 2.6 0 0 0 6.6 16H8"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  eyeOff:
    '<path d="m4 4 16 16M10.5 6c.5-.1 1-.2 1.5-.2 6 0 9.5 6.2 9.5 6.2a17 17 0 0 1-2.7 3.5M6.2 7.7A16.8 16.8 0 0 0 2.5 12S6 18.2 12 18.2c1 0 2-.2 2.9-.5M9.8 9.8a3 3 0 0 0 4.4 4.4"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.3v.2"/>',
  flag: '<path d="M6 21V4m0 0h11l-2.2 4L17 12H6"/>',
  logout: '<path d="M10 4.5H6.8A2.3 2.3 0 0 0 4.5 6.8v10.4a2.3 2.3 0 0 0 2.3 2.3H10"/><path d="M9.5 12H21m-4.3-4.2L21 12l-4.3 4.2"/>',
};

function icon(name, extraClass = '') {
  return `<svg class="ic ${extraClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
}

/* ==========================================================================
   Small helpers + state
   ========================================================================== */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
}

const FA_LOCAL = '۰۱۲۳۴۵۶۷۸۹';
const AR_LOCAL = '٠١٢٣٤٥٦٧٨٩';
function toLatinDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String(FA_LOCAL.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_LOCAL.indexOf(d)));
}

function normSearch(value) {
  return toLatinDigits(String(value ?? '').toLowerCase())
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[أإآ]/g, 'ا')
    .replace(/[ۀة]/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/[\u064B-\u065F\u0670\u200c\u200f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const AVATAR_PALETTE = [
  { bg: '#e3f3ed', fg: '#0f5f4d' },
  { bg: '#fdf0df', fg: '#8a5310' },
  { bg: '#e9edfc', fg: '#3346b0' },
  { bg: '#fdeaea', fg: '#a33b33' },
  { bg: '#eef2e0', fg: '#52631b' },
  { bg: '#f3e8fa', fg: '#6d3a91' },
  { bg: '#e2f2f7', fg: '#1e6482' },
];

function avatarColors(name) {
  const text = String(name || '');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function initialOf(name) {
  const clean = String(name || '').trim();
  return clean ? Array.from(clean)[0] : '؟';
}

function avatarStyle(name) {
  const color = avatarColors(name);
  return `--av-bg:${color.bg};--av-fg:${color.fg}`;
}

function formatDateTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  } catch {
    return formatJalali(toIsoDate(date));
  }
}

function telHref(phone) {
  return `tel:${toLatinDigits(phone).replace(/[^\d+]/g, '')}`;
}

function errorSentence(message) {
  const text = String(message || '').trim();
  if (!text) return 'خطایی رخ داد.';
  return /[.!؟?]$/.test(text) ? text : `${text}.`;
}

const SPACE_STORAGE_KEY = 'daftarche.activeSpace';

const state = {
  user: null,
  spaces: [],
  pendingInvites: [],
  activeSpace: 'personal',
  contacts: [],
  tasks: [],
  loadedKey: null,
  loadingKey: null,
  loadError: null,
  tab: 'contacts',
  contactQuery: '',
  taskFilter: 'open',
  editingContactId: null,
  editingTaskId: null,
  taskDraftDue: null,
  calView: { jy: 1404, jm: 1 },
  tokens: [],
  tokensLoaded: false,
  tokensError: null,
  newToken: null,
  teamDetail: null,
  generatedInvite: null,
  inviteEmailDraft: '',
  inviteError: '',
  inviteSubmitting: false,
  inviteToken: null,
  inviteInfo: null,
  authMode: 'login',
  installPrompt: null,
  saving: false,
  lastFocus: null,
  toastTimer: null,
  taskBusy: new Set(),
};

/* ==========================================================================
   Toast, notices, modals
   ========================================================================== */

function hideToast() {
  window.clearTimeout(state.toastTimer);
  const el = $('#toast');
  if (!el) return;
  el.hidden = true;
  const btn = $('#toastAction');
  btn.hidden = true;
  btn.onclick = null;
}

function showToast(message, { actionLabel = null, onAction = null, error = false, duration = 3800 } = {}) {
  window.clearTimeout(state.toastTimer);
  const el = $('#toast');
  const text = $('#toastText');
  const btn = $('#toastAction');
  text.textContent = message;
  el.classList.toggle('is-error', Boolean(error));
  el.hidden = false;
  if (actionLabel && onAction) {
    btn.hidden = false;
    btn.textContent = actionLabel;
    btn.onclick = () => {
      hideToast();
      onAction();
    };
    state.toastTimer = window.setTimeout(hideToast, duration + 3200);
  } else {
    btn.hidden = true;
    btn.onclick = null;
    state.toastTimer = window.setTimeout(hideToast, duration);
  }
}

function announce(message) {
  const el = $('#srLive');
  if (!el) return;
  el.textContent = '';
  window.setTimeout(() => {
    el.textContent = message;
  }, 30);
}

function showAppNotice(message) {
  $('#appNoticeText').textContent = message;
  $('#appNotice').hidden = false;
}

function hideAppNotice() {
  $('#appNotice').hidden = true;
}

function openModal(id) {
  const el = document.getElementById(id);
  if (!el || !el.hidden) return;
  const anyOpen = $$('.modal-backdrop').some((node) => !node.hidden);
  if (!anyOpen) state.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  el.hidden = false;
  document.body.classList.add('modal-open');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el || el.hidden) return;
  if (state.saving && ['contactModal', 'taskModal', 'teamCreateModal'].includes(id)) return;
  el.hidden = true;
  const stillOpen = $$('.modal-backdrop').some((node) => !node.hidden);
  if (stillOpen) return;
  document.body.classList.remove('modal-open');
  if (state.lastFocus && document.contains(state.lastFocus) && state.lastFocus.offsetParent !== null) {
    try {
      state.lastFocus.focus({ preventScroll: true });
    } catch {
      /* focus restore is best effort */
    }
  }
  state.lastFocus = null;
}

function closeAllModals() {
  $$('.modal-backdrop').forEach((node) => {
    node.hidden = true;
  });
  document.body.classList.remove('modal-open');
  state.lastFocus = null;
}

/* ==========================================================================
   Auth screen
   ========================================================================== */

function hideAuthError() {
  const el = $('#authError');
  el.hidden = true;
  el.textContent = '';
}

function showAuthError(message) {
  const el = $('#authError');
  el.textContent = message;
  el.hidden = false;
}

function renderAuthInviteBanner() {
  const box = $('#authInvite');
  if (!state.inviteInfo) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  const info = state.inviteInfo;
  box.hidden = false;
  box.innerHTML = `${icon('users')}<div><strong>دعوت به تیم «${esc(info.team_name)}»</strong><p>${esc(info.invited_by_name)} شما را دعوت کرده است. با ایمیل <span dir="ltr">${esc(info.email)}</span> ${state.authMode === 'register' ? 'ثبت‌نام کنید' : 'وارد شوید'} تا عضو تیم شوید.</p></div>`;
}

function setAuthMode(mode) {
  state.authMode = mode === 'register' ? 'register' : 'login';
  const isRegister = state.authMode === 'register';
  $('#authNameField').hidden = !isRegister;
  $('#authPwHint').hidden = !isRegister;
  $('#authName').required = isRegister;
  $('#authEmail').required = true;
  $('#authPassword').required = true;
  $('#authPassword').setAttribute('autocomplete', isRegister ? 'new-password' : 'current-password');
  $('#authPassword').type = 'password';
  const pwToggle = $('#authPwToggle');
  pwToggle.innerHTML = icon('eye');
  pwToggle.setAttribute('aria-pressed', 'false');
  pwToggle.setAttribute('aria-label', 'نمایش رمز عبور');
  $$('[data-auth-mode]').forEach((btn) => {
    const active = btn.dataset.authMode === state.authMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  const submit = $('#authSubmit');
  if (!submit.disabled) submit.textContent = isRegister ? 'ساخت حساب و شروع' : 'ورود به دفترچه';
  renderAuthInviteBanner();
}

function showAuth(mode = 'login', message = '') {
  const boot = $('#bootScreen');
  if (boot) boot.hidden = true;
  $('#appView').hidden = true;
  $('#authView').hidden = false;
  document.body.classList.remove('modal-open');
  setAuthMode(mode);
  if (state.inviteInfo && !$('#authEmail').value) $('#authEmail').value = state.inviteInfo.email;
  if (message) showAuthError(message);
  else hideAuthError();
  window.scrollTo(0, 0);
}

function handleExpiredSession() {
  closeAllModals();
  hideToast();
  state.user = null;
  state.spaces = [];
  state.pendingInvites = [];
  state.contacts = [];
  state.tasks = [];
  state.loadedKey = null;
  state.loadingKey = null;
  state.tokens = [];
  state.tab = 'contacts';
  state.saving = false;
  showAuth('login', 'نشست شما منقضی شده است. دوباره وارد شوید.');
}

/* ==========================================================================
   API helper
   ========================================================================== */

async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error('ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.');
    err.status = 0;
    throw err;
  }

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/api/auth/')) {
      handleExpiredSession();
      const err = new Error('نشست شما منقضی شده است.');
      err.status = 401;
      err.silent = true;
      throw err;
    }
    const err = new Error((data && data.error) || 'خطایی رخ داد. کمی بعد دوباره امتحان کنید.');
    err.status = res.status;
    err.fields = data && data.fields ? data.fields : null;
    throw err;
  }
  return data;
}

/* ==========================================================================
   Form helpers
   ========================================================================== */

function clearFormErrors(form) {
  $$('[data-error-for]', form).forEach((node) => {
    node.textContent = '';
    node.hidden = true;
    const field = node.closest('.field');
    if (field) field.classList.remove('has-error');
  });
  $$('.form-error', form).forEach((node) => {
    node.textContent = '';
    node.hidden = true;
  });
}

function showFieldError(form, name, message) {
  const node = $$('[data-error-for]', form).find((el) => el.dataset.errorFor === name);
  if (!node) return false;
  node.textContent = message;
  node.hidden = false;
  const field = node.closest('.field');
  if (field) field.classList.add('has-error');
  return true;
}

function showFormError(form, error) {
  let shown = 0;
  if (error.fields) {
    for (const [key, message] of Object.entries(error.fields)) {
      if (showFieldError(form, key, message)) shown += 1;
    }
  }
  const general = $('.form-error', form);
  if (!general) return;
  const fieldCount = error.fields ? Object.keys(error.fields).length : 0;
  if (error.message && (shown === 0 || fieldCount > 1)) {
    general.textContent = error.message;
    general.hidden = false;
  }
}

function setSaving(btn, saving, normalLabel, savingLabel = 'در حال ذخیره…') {
  if (!btn) return;
  btn.disabled = saving;
  btn.textContent = saving ? savingLabel : normalLabel;
}

function currentSpace() {
  return state.spaces.find((space) => space.key === state.activeSpace) || state.spaces[0] || null;
}

function resetListFilters() {
  state.contactQuery = '';
  state.taskFilter = 'open';
  const search = $('#contactSearch');
  if (search) search.value = '';
  const clear = $('#contactSearchClear');
  if (clear) clear.hidden = true;
}

/* ==========================================================================
   Header, tabs, FAB, notices
   ========================================================================== */

function updateHeader() {
  if (!state.user) return;
  const avatar = $('#headerAvatar');
  avatar.textContent = initialOf(state.user.name);
  avatar.style.setProperty('--av-bg', avatarColors(state.user.name).bg);
  avatar.style.setProperty('--av-fg', avatarColors(state.user.name).fg);
  const btn = $('#headerAccountBtn');
  btn.setAttribute('aria-label', `تنظیمات حساب ${state.user.name}`);
  btn.title = state.user.name;
}

function updateFab() {
  const fab = $('#fab');
  if (!fab) return;
  const hidden = state.tab === 'settings' || $('#appView').hidden;
  fab.hidden = hidden;
  if (hidden) return;
  if (state.tab === 'tasks') {
    $('#fabLabel').textContent = 'کار جدید';
    $('#fabIcon').innerHTML = icon('plus');
    fab.setAttribute('aria-label', 'افزودن کار جدید');
  } else {
    $('#fabLabel').textContent = 'مخاطب جدید';
    $('#fabIcon').innerHTML = icon('plus');
    fab.setAttribute('aria-label', 'افزودن مخاطب جدید');
  }
}

function applyTabUI({ scroll = true } = {}) {
  const views = { contacts: 'view-contacts', tasks: 'view-tasks', settings: 'view-settings' };
  for (const [tab, id] of Object.entries(views)) {
    const el = document.getElementById(id);
    if (el) el.hidden = tab !== state.tab;
  }
  $$('.nav-btn').forEach((btn) => {
    const active = btn.dataset.tab === state.tab;
    btn.classList.toggle('is-active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
  updateFab();
  if (scroll) window.scrollTo(0, 0);
}

function setTab(tab, { scroll = true } = {}) {
  if (!['contacts', 'tasks', 'settings'].includes(tab)) return;
  state.tab = tab;
  if (tab !== 'settings') state.newToken = null;
  applyTabUI({ scroll });
  if (tab === 'settings') {
    renderSettingsDynamic();
    loadTokens();
  }
}

/* ==========================================================================
   Bootstrap + spaces
   ========================================================================== */

async function refreshBootstrap() {
  const data = await api('/api/bootstrap');
  state.user = data.user;
  state.spaces = data.spaces;
  state.pendingInvites = data.pending_invites;
  if (!state.spaces.some((space) => space.key === state.activeSpace)) {
    state.activeSpace = 'personal';
  }
  updateHeader();
  return data;
}

function renderSpaceBar() {
  const space = currentSpace();
  const bar = $('#spaceBar');
  const isTeam = Boolean(space && space.type === 'team');
  bar.dataset.type = isTeam ? 'team' : 'personal';
  $('#appView').dataset.spaceType = isTeam ? 'team' : 'personal';
  $('#spaceBarIcon').innerHTML = icon(isTeam ? 'users' : 'user');
  $('#spaceBarName').textContent = isTeam ? `تیم «${space.name}»` : 'فضای شخصی';
  $('#spaceBarMeta').textContent = isTeam ? `${fa(space.member_count)} عضو` : 'فقط خودتان';
  $('#spaceBarChevron').innerHTML = icon('chevronDown');
}

function spaceOptionHtml(space) {
  const active = space.key === state.activeSpace;
  const isTeam = space.type === 'team';
  const name = isTeam ? `تیم «${space.name}»` : 'فضای شخصی';
  let meta = 'فقط خودتان · مخاطبان و کارهای شخصی';
  if (isTeam) {
    meta = `${fa(space.member_count)} عضو · ${space.role === 'owner' ? 'سازنده تیم' : 'عضو تیم'}${active ? ' · فضای فعال' : ''}`;
  }
  return `<button type="button" class="space-option${active ? ' is-active' : ''}" data-action="select-space" data-space-key="${esc(space.key)}" data-type="${isTeam ? 'team' : 'personal'}" aria-pressed="${active}">
    <span class="space-option-icon">${icon(isTeam ? 'users' : 'user')}</span>
    <span class="space-option-text"><span class="space-option-name">${esc(name)}</span><span class="space-option-meta">${esc(meta)}</span></span>
    ${active ? `<span class="space-option-check">${icon('check')}</span>` : ''}
  </button>`;
}

function inviteCardHtml(invite) {
  return `<div class="invite-card">
    <div class="invite-card-text"><strong>دعوت به تیم «${esc(invite.team_name)}»</strong><span>از طرف ${esc(invite.invited_by_name)} · برای ${esc(invite.email)}</span></div>
    <button type="button" class="btn btn-primary btn-small" data-action="accept-invite" data-token="${esc(invite.token)}">پذیرفتن</button>
  </div>`;
}

function renderSpaceModal() {
  $('#spaceList').innerHTML = state.spaces.map(spaceOptionHtml).join('');
  $('#pendingInvitesBox').innerHTML = state.pendingInvites.length
    ? `<div class="sheet-subhead">دعوت‌نامه‌های شما</div>${state.pendingInvites.map(inviteCardHtml).join('')}`
    : '';
  const space = currentSpace();
  $('#spaceTeamManageBox').innerHTML =
    space && space.type === 'team'
      ? `<button type="button" class="btn btn-soft btn-block manage-current-btn" data-action="manage-team" data-team-id="${space.id}">${icon('users')} مدیریت تیم «${esc(space.name)}» و دعوت اعضا</button>`
      : '';
}

function openSpaceModal() {
  renderSpaceModal();
  openModal('spaceModal');
}

function renderLoading() {
  $('#contactsCount').textContent = 'در حال بارگذاری…';
  $('#contactSearchClear').hidden = !state.contactQuery;
  $('#contactsList').innerHTML = Array.from({ length: 3 }, () => '<div class="skeleton-card" aria-hidden="true"></div>').join('');
  $('#tasksSub').textContent = 'در حال بارگذاری…';
  $('#countOpen').textContent = '…';
  $('#countAll').textContent = '…';
  $('#countDone').textContent = '…';
  updateTaskFilterUI();
  $('#tasksList').innerHTML = Array.from({ length: 3 }, () => '<div class="skeleton-card is-task" aria-hidden="true"></div>').join('');
}

async function loadSpace() {
  const key = state.activeSpace;
  state.loadedKey = null;
  state.loadingKey = key;
  state.loadError = null;
  state.contacts = [];
  state.tasks = [];
  renderLoading();
  try {
    const query = `?space=${encodeURIComponent(key)}`;
    const [contactsData, tasksData] = await Promise.all([api(`/api/contacts${query}`), api(`/api/tasks${query}`)]);
    if (state.activeSpace !== key) return;
    state.contacts = contactsData.contacts;
    state.tasks = tasksData.tasks;
    state.loadedKey = key;
    state.loadingKey = null;
    renderContacts();
    renderTasks();
  } catch (error) {
    if (error.silent) return;
    if (state.activeSpace !== key) return;
    state.loadingKey = null;
    state.loadedKey = null;
    state.loadError = error.message;
    renderContacts();
    renderTasks();
  }
}

async function activateSpace(key) {
  if (!state.spaces.some((space) => space.key === key)) return;
  closeModal('spaceModal');
  if (state.activeSpace === key) return;
  state.activeSpace = key;
  try {
    localStorage.setItem(SPACE_STORAGE_KEY, key);
  } catch {
    /* storage can be blocked in private mode */
  }
  resetListFilters();
  hideAppNotice();
  renderSpaceBar();
  await loadSpace();
  const space = currentSpace();
  announce(`${space && space.type === 'team' ? `تیم ${space.name}` : 'فضای شخصی'} انتخاب شد.`);
}

/* ==========================================================================
   Contacts rendering
   ========================================================================== */

function emptyHtml({ iconName = 'people', title, text, action = '', actionLabel = '', error = false }) {
  return `<div class="empty${error ? ' is-error' : ''}">
    <div class="empty-icon" aria-hidden="true">${icon(iconName === 'people' ? 'users' : iconName)}</div>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${action ? `<button type="button" class="btn btn-soft" data-action="${esc(action)}">${esc(actionLabel)}</button>` : ''}
  </div>`;
}

function contactCardHtml(contact) {
  const tags = contact.tags.length
    ? `<div class="tag-row">${contact.tags.map((tag) => `<span class="tag">${esc(tag)}</span>`).join('')}</div>`
    : '';
  const notes = contact.notes ? `<p class="contact-notes">${esc(contact.notes)}</p>` : '';
  const phone = contact.phone
    ? `<a class="call-btn" href="${esc(telHref(contact.phone))}" aria-label="تماس با ${esc(contact.name)}"><span class="call-icon">${icon('phone')}</span><span class="call-number" dir="ltr">${esc(contact.phone)}</span><span class="call-label">تماس</span></a>`
    : `<span class="no-phone">${icon('phone')} شماره‌ای ثبت نشده</span>`;
  return `<article class="contact-card" data-contact-id="${contact.id}">
    <div class="contact-top">
      <div class="avatar" style="${avatarStyle(contact.name)}" aria-hidden="true">${esc(initialOf(contact.name))}</div>
      <div class="contact-info">
        <div class="contact-name-row">
          <h3 class="contact-name">${esc(contact.name)}</h3>
          <button type="button" class="icon-btn contact-edit-btn" data-action="edit-contact" data-contact-id="${contact.id}" aria-label="ویرایش ${esc(contact.name)}">${icon('edit')}</button>
        </div>
        ${contact.company_role ? `<p class="contact-role">${esc(contact.company_role)}</p>` : ''}
        ${phone}
      </div>
    </div>
    ${tags}
    ${notes}
  </article>`;
}

function filterContacts(query) {
  const needle = normSearch(query);
  if (!needle) return state.contacts;
  return state.contacts.filter((contact) =>
    normSearch([contact.name, contact.phone, contact.company_role, contact.notes, contact.tags.join(' ')].join(' ')).includes(needle),
  );
}

function renderContacts() {
  const list = $('#contactsList');
  $('#contactSearchClear').hidden = !state.contactQuery;

  if (state.loadedKey !== state.activeSpace) {
    if (state.loadError) {
      $('#contactsCount').textContent = '—';
      list.innerHTML = emptyHtml({
        iconName: 'alert',
        title: 'دریافت مخاطبان ممکن نشد',
        text: state.loadError,
        action: 'retry-load',
        actionLabel: 'تلاش دوباره',
        error: true,
      });
    }
    return;
  }

  const total = state.contacts.length;
  const query = state.contactQuery.trim();
  const filtered = query ? filterContacts(query) : state.contacts;
  const space = currentSpace();
  const isTeam = Boolean(space && space.type === 'team');

  if (total === 0) $('#contactsCount').textContent = 'هنوز مخاطبی ندارید';
  else if (query) $('#contactsCount').textContent = `${fa(filtered.length)} نتیجه از ${fa(total)} مخاطب`;
  else $('#contactsCount').textContent = `${fa(total)} مخاطب`;

  if (total === 0) {
    list.innerHTML = emptyHtml({
      iconName: 'people',
      title: 'هنوز مخاطبی ندارید',
      text: isTeam
        ? 'اولین مخاطب مشترک این تیم را اضافه کنید تا همه اعضا ببینند و ویرایش کنند.'
        : 'شماره‌ها، شرکت‌ها و یادداشت‌های مهم را یک‌جا و همیشه همراه خود داشته باشید.',
      action: 'add-contact',
      actionLabel: 'افزودن اولین مخاطب',
    });
  } else if (filtered.length === 0) {
    list.innerHTML = emptyHtml({
      iconName: 'search',
      title: 'مخاطبی پیدا نشد',
      text: `برای «${query}» نتیجه‌ای نیست. عبارت دیگری را امتحان کنید یا جست‌وجو را پاک کنید.`,
      action: 'clear-search',
      actionLabel: 'پاک کردن جست‌وجو',
    });
  } else {
    list.innerHTML = filtered.map(contactCardHtml).join('');
  }
}

/* ==========================================================================
   Tasks rendering
   ========================================================================== */

const TASK_STATUS_LABELS = {
  todo: 'برای انجام',
  in_progress: 'در حال انجام',
  waiting: 'در انتظار',
  done: 'انجام‌شده',
  cancelled: 'لغو شده',
};

function taskSortClient(a, b) {
  const aClosed = a.completed || a.status === 'cancelled';
  const bClosed = b.completed || b.status === 'cancelled';
  if (aClosed !== bClosed) return aClosed ? 1 : -1;
  if (aClosed) {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return String(b.completed_at || '').localeCompare(String(a.completed_at || '')) || b.id - a.id;
  }
  if (a.due_date !== b.due_date) {
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return a.due_date.localeCompare(b.due_date);
  }
  return String(b.created_at || '').localeCompare(String(a.created_at || '')) || b.id - a.id;
}

function relativeDueLabel(iso) {
  const diff = daysFromToday(iso);
  if (diff === 0) return 'امروز';
  if (diff === 1) return 'فردا';
  if (diff === -1) return 'دیروز';
  if (diff > 1 && diff <= 7) return `${fa(diff)} روز دیگر`;
  if (diff < -1) return `${fa(-diff)} روز گذشته`;
  const target = toJalaali(parseIsoDate(iso));
  const today = toJalaali(new Date());
  return formatJalali(iso, { withYear: target.jy !== today.jy });
}

function taskCardHtml(task) {
  const isCancelled = task.status === 'cancelled';
  const statusLabel = TASK_STATUS_LABELS[task.status] || task.status || 'برای انجام';
  const statusChip = `<span class="status-badge status-${esc(task.status || 'todo')}">${esc(statusLabel)}</span>`;
  let dueChip = '';
  if (task.due_date) {
    const diff = daysFromToday(task.due_date);
    let dueClass = '';
    if (!task.completed && !isCancelled) {
      if (diff < 0) dueClass = 'due-overdue';
      else if (diff === 0) dueClass = 'due-today';
      else if (diff <= 2) dueClass = 'due-soon';
    }
    dueChip = `<span class="meta-chip ${dueClass}" title="${esc(formatJalali(task.due_date, { withWeekday: true }))}">${icon('calendar')}${esc(relativeDueLabel(task.due_date))}</span>`;
  }
  const contactChip = task.contact_id
    ? `<span class="meta-chip">${icon('user')}مخاطب: ${esc(task.contact_name || 'بدون نام')}</span>`
    : '';
  const assigneeChip = task.assignee ? `<span class="meta-chip">${icon('flag')}مسئول: ${esc(task.assignee)}</span>` : '';
  const checkLabel = isCancelled
    ? `کار لغو شده: ${esc(task.title)}`
    : `${task.completed ? 'بازگرداندن به حالت باز' : 'علامت‌زدن به عنوان انجام‌شده'}: ${esc(task.title)}`;
  return `<article class="task-card${task.completed ? ' is-done' : ''}${isCancelled ? ' is-cancelled' : ''}" data-task-id="${task.id}">
    <button type="button" class="task-check" data-action="toggle-task" data-task-id="${task.id}" aria-pressed="${task.completed ? 'true' : 'false'}" aria-label="${checkLabel}"${isCancelled ? ' disabled' : ''}>${icon('check')}</button>
    <div class="task-main">
      <button type="button" class="task-title-btn" data-action="edit-task" data-task-id="${task.id}">${esc(task.title)}</button>
      <div class="task-meta">${statusChip}${dueChip}${contactChip}${assigneeChip}</div>
    </div>
    <button type="button" class="task-edit-btn" data-action="edit-task" data-task-id="${task.id}" aria-label="ویرایش کار ${esc(task.title)}">${icon('edit')}</button>
  </article>`;
}

function updateTaskFilterUI() {
  $$('#taskFilters [data-task-filter]').forEach((btn) => {
    const active = btn.dataset.taskFilter === state.taskFilter;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function renderTasks() {
  updateTaskFilterUI();
  const list = $('#tasksList');

  if (state.loadedKey !== state.activeSpace) {
    if (state.loadError) {
      $('#tasksSub').textContent = '—';
      $('#countOpen').textContent = '—';
      $('#countAll').textContent = '—';
      $('#countDone').textContent = '—';
      $('#countCancelled').textContent = '—';
      list.innerHTML = emptyHtml({
        iconName: 'alert',
        title: 'دریافت کارها ممکن نشد',
        text: state.loadError,
        action: 'retry-load',
        actionLabel: 'تلاش دوباره',
        error: true,
      });
    }
    return;
  }

  const cancelledCount = state.tasks.filter((task) => task.status === 'cancelled').length;
  const doneCount = state.tasks.filter((task) => task.completed && task.status !== 'cancelled').length;
  const openCount = state.tasks.length - doneCount - cancelledCount;
  const space = currentSpace();
  const isTeam = Boolean(space && space.type === 'team');

  $('#countOpen').textContent = fa(openCount);
  $('#countAll').textContent = fa(state.tasks.length);
  $('#countDone').textContent = fa(doneCount);
  $('#countCancelled').textContent = fa(cancelledCount);
  $('#tasksSub').textContent =
    state.tasks.length === 0
      ? 'هنوز کاری ندارید'
      : openCount > 0
        ? `${fa(openCount)} کار باز${doneCount ? ` · ${fa(doneCount)} انجام‌شده` : ''}${cancelledCount ? ` · ${fa(cancelledCount)} لغو شده` : ''}`
        : doneCount === 0 && cancelledCount > 0
          ? `${fa(cancelledCount)} کار لغو شده`
          : 'همه کارها انجام شده‌اند';

  let visible = state.tasks;
  if (state.taskFilter === 'open') visible = state.tasks.filter((task) => !task.completed && task.status !== 'cancelled');
  else if (state.taskFilter === 'done') visible = state.tasks.filter((task) => task.completed && task.status !== 'cancelled');
  else if (state.taskFilter === 'cancelled') visible = state.tasks.filter((task) => task.status === 'cancelled');

  if (state.tasks.length === 0) {
    list.innerHTML = emptyHtml({
      iconName: 'tasks',
      title: 'هنوز کاری ندارید',
      text: isTeam
        ? 'اولین کار مشترک تیم را اضافه کنید؛ همه اعضا آن را می‌بینند و می‌توانند انجامش دهند.'
        : 'کارهای کوچک و بزرگ را بنویسید، تاریخ بگذارید و وقتی انجام شد تیک بزنید.',
      action: 'add-task',
      actionLabel: 'افزودن اولین کار',
    });
  } else if (visible.length === 0) {
    if (state.taskFilter === 'open') {
      list.innerHTML = emptyHtml({
        iconName: 'check',
        title: 'کار بازی ندارید',
        text: 'همه کارها انجام شده‌اند. کار تازه‌ای اضافه کنید یا کارهای انجام‌شده را ببینید.',
        action: 'show-done',
        actionLabel: 'دیدن کارهای انجام‌شده',
      });
    } else if (state.taskFilter === 'done') {
      list.innerHTML = emptyHtml({
        iconName: 'tasks',
        title: 'هنوز کاری انجام نشده است',
        text: 'وقتی کاری را تمام کردید، تیک کنار آن را بزنید تا اینجا بیاید.',
        action: 'show-open',
        actionLabel: 'دیدن کارهای باز',
      });
    } else if (state.taskFilter === 'cancelled') {
      list.innerHTML = emptyHtml({
        iconName: 'tasks',
        title: 'کار لغو شده‌ای ندارید',
        text: 'برای لغو یک کار، در ویرایش کار وضعیت آن را «لغو شده» بگذارید.',
        action: 'show-open',
        actionLabel: 'دیدن کارهای باز',
      });
    } else {
      list.innerHTML = emptyHtml({
        iconName: 'tasks',
        title: 'کاری در این بخش نیست',
        text: 'کار تازه‌ای اضافه کنید.',
        action: 'add-task',
        actionLabel: 'افزودن کار',
      });
    }
  } else {
    list.innerHTML = visible.map(taskCardHtml).join('');
  }
}

async function setTaskCompleted(taskId, completed, { fromUndo = false } = {}) {
  if (state.taskBusy.has(taskId)) return;
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return;
  if (task.status === 'cancelled') {
    showToast('این کار لغو شده است. برای تغییر وضعیت، کار را ویرایش کنید.');
    return;
  }
  state.taskBusy.add(taskId);
  const button = $(`.task-check[data-task-id="${taskId}"]`);
  if (button) button.disabled = true;
  try {
    const data = await api(`/api/tasks/${taskId}?space=${encodeURIComponent(state.activeSpace)}`, {
      method: 'PATCH',
      body: { completed },
    });
    const index = state.tasks.findIndex((item) => item.id === taskId);
    if (index >= 0) state.tasks[index] = data.task;
    else state.tasks.push(data.task);
    state.tasks.sort(taskSortClient);
    renderTasks();
    if (completed) {
      showToast('کار انجام شد.', {
        actionLabel: 'بازگردانی',
        onAction: () => setTaskCompleted(taskId, false, { fromUndo: true }),
      });
      announce('کار انجام شد.');
    } else {
      if (!fromUndo) showToast('کار به حالت باز برگشت.');
      else showToast('کار به حالت باز برگشت.');
      announce('کار به حالت باز برگشت.');
    }
  } catch (error) {
    if (button) button.disabled = false;
    if (error.silent) return;
    if (error.status === 404) {
      showToast('این کار دیگر وجود ندارد. فهرست به‌روز شد.', { error: true });
      await loadSpace();
    } else {
      showToast(errorSentence(error.message), { error: true });
    }
  } finally {
    state.taskBusy.delete(taskId);
    const currentButton = $(`.task-check[data-task-id="${taskId}"]`);
    if (currentButton) currentButton.disabled = false;
  }
}

/* ==========================================================================
   Contact modal
   ========================================================================== */

function openContactModal(contact = null) {
  const form = $('#contactForm');
  clearFormErrors(form);
  state.editingContactId = contact ? contact.id : null;
  $('#contactModalTitle').textContent = contact ? 'ویرایش مخاطب' : 'مخاطب جدید';
  $('#contactName').value = contact ? contact.name : '';
  $('#contactPhone').value = contact ? contact.phone : '';
  $('#contactRole').value = contact ? contact.company_role : '';
  $('#contactTags').value = contact ? contact.tags.join('، ') : '';
  $('#contactNotes').value = contact ? contact.notes : '';
  $('#contactDelete').hidden = !contact;
  $('#contactDelete').disabled = false;
  const submit = $('#contactSubmit');
  submit.disabled = false;
  submit.textContent = 'ذخیره مخاطب';
  state.saving = false;
  openModal('contactModal');
  if (!contact) {
    window.setTimeout(() => {
      if (!$('#contactModal').hidden) $('#contactName').focus();
    }, 140);
  }
}

async function submitContactForm() {
  if (state.saving) return;
  const form = $('#contactForm');
  clearFormErrors(form);
  const name = $('#contactName').value.trim();
  if (!name) {
    showFieldError(form, 'name', 'نام را وارد کنید.');
    $('#contactName').focus();
    return;
  }
  const payload = {
    name,
    phone: $('#contactPhone').value.trim(),
    company_role: $('#contactRole').value.trim(),
    tags: $('#contactTags')
      .value.split(/[,،]/)
      .map((tag) => tag.trim())
      .filter(Boolean),
    notes: $('#contactNotes').value,
  };
  const id = state.editingContactId;
  const submit = $('#contactSubmit');
  const query = `?space=${encodeURIComponent(state.activeSpace)}`;
  state.saving = true;
  setSaving(submit, true, 'ذخیره مخاطب');
  try {
    if (id) await api(`/api/contacts/${id}${query}`, { method: 'PATCH', body: payload });
    else await api(`/api/contacts${query}`, { method: 'POST', body: payload });
    state.saving = false;
    setSaving(submit, false, 'ذخیره مخاطب');
    closeModal('contactModal');
    await loadSpace();
    showToast(id ? 'مخاطب ویرایش شد.' : 'مخاطب اضافه شد.');
    announce(id ? 'مخاطب ویرایش شد.' : 'مخاطب اضافه شد.');
  } catch (error) {
    state.saving = false;
    setSaving(submit, false, 'ذخیره مخاطب');
    if (error.silent) return;
    if (error.status === 404 && id) {
      closeAllModals();
      await loadSpace();
      showToast('این مخاطب دیگر وجود ندارد. فهرست به‌روز شد.', { error: true });
      return;
    }
    showFormError(form, error);
  }
}

async function deleteContact() {
  const id = state.editingContactId;
  if (!id || state.saving) return;
  if (!window.confirm('این مخاطب حذف شود؟ این کار برگشت‌پذیر نیست.')) return;
  const button = $('#contactDelete');
  state.saving = true;
  button.disabled = true;
  try {
    await api(`/api/contacts/${id}?space=${encodeURIComponent(state.activeSpace)}`, { method: 'DELETE' });
    state.saving = false;
    button.disabled = false;
    closeModal('contactModal');
    await loadSpace();
    showToast('مخاطب حذف شد.');
  } catch (error) {
    state.saving = false;
    button.disabled = false;
    if (error.silent) return;
    if (error.status === 404) {
      closeAllModals();
      await loadSpace();
      showToast('این مخاطب دیگر وجود ندارد. فهرست به‌روز شد.', { error: true });
      return;
    }
    showFormError($('#contactForm'), error);
  }
}

/* ==========================================================================
   Task modal + Jalali date picker
   ========================================================================== */

function updateDueDateUI() {
  const label = $('#dueDateLabel');
  if (state.taskDraftDue) {
    label.textContent = formatJalali(state.taskDraftDue, { withWeekday: true });
    $('#dueDateBtn').classList.add('has-value');
  } else {
    label.textContent = 'بدون تاریخ';
    $('#dueDateBtn').classList.remove('has-value');
  }
}

function toggleDatePicker(open) {
  const picker = $('#datePicker');
  const button = $('#dueDateBtn');
  if (open) {
    const base = state.taskDraftDue ? parseIsoDate(state.taskDraftDue) : new Date();
    const j = toJalaali(base);
    state.calView = { jy: j.jy, jm: j.jm };
    renderCalendar();
    picker.hidden = false;
    button.setAttribute('aria-expanded', 'true');
  } else {
    picker.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  }
}

function renderCalendar() {
  const { jy, jm } = state.calView;
  $('#calTitle').textContent = `${JA_MONTHS[jm - 1]} ${fa(jy)}`;
  const first = fromJalaali(jy, jm, 1);
  const lead = (first.getDay() + 1) % 7; // Saturday = column 0
  const length = jalaliMonthLength(jy, jm);
  const today = toJalaali(new Date());
  const selected = state.taskDraftDue ? toJalaali(parseIsoDate(state.taskDraftDue)) : null;
  let html = '';
  for (let i = 0; i < lead; i += 1) html += '<span class="cal-day is-empty" aria-hidden="true"></span>';
  for (let day = 1; day <= length; day += 1) {
    const column = (lead + day - 1) % 7;
    const isToday = today.jy === jy && today.jm === jm && today.jd === day;
    const isSelected = Boolean(selected && selected.jy === jy && selected.jm === jm && selected.jd === day);
    const iso = toIsoDate(fromJalaali(jy, jm, day));
    const label = formatJalali(iso, { withWeekday: true });
    html += `<button type="button" class="cal-day${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}${column === 6 ? ' is-friday' : ''}" data-day="${day}" aria-label="${esc(label)}" aria-pressed="${isSelected}">${fa(day)}</button>`;
  }
  $('#calGrid').innerHTML = html;
}

function changeCalMonth(delta) {
  let { jy, jm } = state.calView;
  jm += delta;
  if (jm < 1) {
    jm = 12;
    jy -= 1;
  } else if (jm > 12) {
    jm = 1;
    jy += 1;
  }
  state.calView = { jy, jm };
  renderCalendar();
}

function openTaskModal(task = null) {
  const form = $('#taskForm');
  clearFormErrors(form);
  state.editingTaskId = task ? task.id : null;
  state.taskDraftDue = task && task.due_date ? task.due_date : null;
  $('#taskModalTitle').textContent = task ? 'ویرایش کار' : 'کار جدید';
  $('#taskTitle').value = task ? task.title : '';
  $('#taskAssignee').value = task ? task.assignee : '';
  const statusSelect = $('#taskStatus');
  const wantedStatus = task && TASK_STATUS_LABELS[task.status] ? task.status : 'todo';
  statusSelect.value = wantedStatus;
  if (statusSelect.value !== wantedStatus) statusSelect.value = 'todo';

  const select = $('#taskContact');
  const options = ['<option value="">بدون مخاطب</option>'].concat(
    state.contacts.map(
      (contact) =>
        `<option value="${contact.id}">${esc(contact.name)}${contact.company_role ? ` — ${esc(contact.company_role)}` : ''}</option>`,
    ),
  );
  select.innerHTML = options.join('');
  const wanted = task && task.contact_id ? String(task.contact_id) : '';
  select.value = wanted;
  if (select.value !== wanted) select.value = '';

  $('#taskDelete').hidden = !task;
  $('#taskDelete').disabled = false;
  const submit = $('#taskSubmit');
  submit.disabled = false;
  submit.textContent = 'ذخیره کار';
  state.saving = false;
  toggleDatePicker(false);
  updateDueDateUI();
  openModal('taskModal');
  if (!task) {
    window.setTimeout(() => {
      if (!$('#taskModal').hidden) $('#taskTitle').focus();
    }, 140);
  }
}

async function submitTaskForm() {
  if (state.saving) return;
  const form = $('#taskForm');
  clearFormErrors(form);
  const title = $('#taskTitle').value.trim();
  if (!title) {
    showFieldError(form, 'title', 'عنوان کار را وارد کنید.');
    $('#taskTitle').focus();
    return;
  }
  const contactValue = $('#taskContact').value;
  const payload = {
    title,
    due_date: state.taskDraftDue || null,
    contact_id: contactValue ? Number(contactValue) : null,
    assignee: $('#taskAssignee').value.trim(),
    status: $('#taskStatus').value || 'todo',
  };
  const id = state.editingTaskId;
  const submit = $('#taskSubmit');
  const query = `?space=${encodeURIComponent(state.activeSpace)}`;
  state.saving = true;
  setSaving(submit, true, 'ذخیره کار');
  try {
    if (id) await api(`/api/tasks/${id}${query}`, { method: 'PATCH', body: payload });
    else await api(`/api/tasks${query}`, { method: 'POST', body: payload });
    state.saving = false;
    setSaving(submit, false, 'ذخیره کار');
    closeModal('taskModal');
    await loadSpace();
    showToast(id ? 'کار ویرایش شد.' : 'کار اضافه شد.');
    announce(id ? 'کار ویرایش شد.' : 'کار اضافه شد.');
  } catch (error) {
    state.saving = false;
    setSaving(submit, false, 'ذخیره کار');
    if (error.silent) return;
    if (error.status === 404 && id) {
      closeAllModals();
      await loadSpace();
      showToast('این کار دیگر وجود ندارد. فهرست به‌روز شد.', { error: true });
      return;
    }
    showFormError(form, error);
  }
}

async function deleteTask() {
  const id = state.editingTaskId;
  if (!id || state.saving) return;
  if (!window.confirm('این کار حذف شود؟ این کار برگشت‌پذیر نیست.')) return;
  const button = $('#taskDelete');
  state.saving = true;
  button.disabled = true;
  try {
    await api(`/api/tasks/${id}?space=${encodeURIComponent(state.activeSpace)}`, { method: 'DELETE' });
    state.saving = false;
    button.disabled = false;
    closeModal('taskModal');
    await loadSpace();
    showToast('کار حذف شد.');
  } catch (error) {
    state.saving = false;
    button.disabled = false;
    if (error.silent) return;
    if (error.status === 404) {
      closeAllModals();
      await loadSpace();
      showToast('این کار دیگر وجود ندارد. فهرست به‌روز شد.', { error: true });
      return;
    }
    showFormError($('#taskForm'), error);
  }
}

/* ==========================================================================
   Settings: profile, teams, tokens, install
   ========================================================================== */

function renderProfile() {
  const box = $('#settingsProfile');
  if (!state.user) {
    box.innerHTML = '';
    return;
  }
  box.innerHTML = `<div class="avatar" style="${avatarStyle(state.user.name)}" aria-hidden="true">${esc(initialOf(state.user.name))}</div>
    <div class="profile-info"><p class="profile-name">${esc(state.user.name)}</p><p class="profile-email" dir="ltr">${esc(state.user.email)}</p></div>
    <span class="profile-badge">حساب شما</span>`;
}

function renderTeamList() {
  const box = $('#settingsTeams');
  const teams = state.spaces.filter((space) => space.type === 'team');
  let html = '';
  if (!teams.length) {
    html += `<div class="soft-empty">${icon('users')}<span>هنوز تیمی نساخته‌اید. با «تیم جدید» یک فضای مشترک بسازید و دوستتان را با ایمیل دعوت کنید.</span></div>`;
  } else {
    html += teams
      .map((team) => {
        const active = team.key === state.activeSpace;
        return `<div class="card team-row">
          <div class="team-icon" aria-hidden="true">${icon('users')}</div>
          <div class="team-info"><strong>${esc(team.name)}</strong><span>${fa(team.member_count)} عضو · ${team.role === 'owner' ? 'سازنده تیم' : 'عضو تیم'}${active ? ' · فضای فعال' : ''}</span></div>
          <button type="button" class="btn btn-soft btn-small" data-action="manage-team" data-team-id="${team.id}">مدیریت</button>
        </div>`;
      })
      .join('');
  }
  if (state.pendingInvites.length) {
    html += `<div class="sheet-subhead">دعوت‌نامه‌های شما</div>${state.pendingInvites.map(inviteCardHtml).join('')}`;
  }
  box.innerHTML = html;
}

function renderTokens() {
  const box = $('#newTokenBox');
  if (state.newToken) {
    box.hidden = false;
    box.innerHTML = `<p class="new-token-warn">این توکن فقط همین یک بار نمایش داده می‌شود. آن را کپی کنید و در جای امن نگه دارید.</p>
      <div class="token-value"><code dir="ltr">${esc(state.newToken.token)}</code><button type="button" class="btn btn-ghost btn-small" data-action="copy-new-token">${icon('copy')} کپی</button></div>`;
  } else {
    box.hidden = true;
    box.innerHTML = '';
  }

  const list = $('#tokensList');
  if (state.tokensError) {
    list.innerHTML = `<p class="token-empty">${esc(state.tokensError)}</p><button type="button" class="btn btn-soft btn-small" data-action="retry-tokens">تلاش دوباره</button>`;
    return;
  }
  if (!state.tokens.length) {
    list.innerHTML = `<p class="token-empty">${state.tokensLoaded ? 'هنوز توکنی نساخته‌اید. برای اتصال Buffy یک توکن بسازید.' : 'در حال بارگذاری توکن‌ها…'}</p>`;
    return;
  }
  list.innerHTML = state.tokens
    .map(
      (token) => `<div class="token-row">
        <div class="token-info"><strong>${esc(token.name)}</strong><span class="token-prefix">${esc(token.prefix)}…</span><span class="token-meta">${token.last_used_at ? `آخرین استفاده: ${esc(formatDateTime(token.last_used_at))}` : 'هنوز استفاده نشده'} · ساخته‌شده ${esc(formatDateTime(token.created_at))}</span></div>
        <button type="button" class="btn btn-danger-outline btn-small" data-action="revoke-token" data-token-id="${token.id}">لغو</button>
      </div>`,
    )
    .join('');
}

function renderSettingsDynamic() {
  renderProfile();
  renderTeamList();
  renderTokens();
  const base = $('#apiBaseUrl');
  if (base) base.textContent = window.location.origin;
  renderInstallBox();
}

async function loadTokens() {
  state.tokensError = null;
  try {
    const data = await api('/api/tokens');
    state.tokens = data.tokens;
    state.tokensLoaded = true;
  } catch (error) {
    if (error.silent) return;
    state.tokensError = error.message;
  }
  if (state.tab === 'settings') {
    renderTokens();
    renderInstallBox();
  }
}

async function revokeToken(tokenId) {
  const token = state.tokens.find((item) => item.id === tokenId);
  if (!token) return;
  if (!window.confirm(`توکن «${token.name}» لغو شود؟ Buffy دیگر با آن دسترسی نخواهد داشت.`)) return;
  try {
    await api(`/api/tokens/${tokenId}`, { method: 'DELETE' });
    state.tokens = state.tokens.filter((item) => item.id !== tokenId);
    if (state.newToken && state.newToken.token_info.id === tokenId) state.newToken = null;
    renderTokens();
    showToast('توکن لغو شد.');
  } catch (error) {
    if (!error.silent) showToast(errorSentence(error.message), { error: true });
  }
}

async function copyText(text, okMessage = 'کپی شد.') {
  if (!text) return;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      showToast(okMessage);
      return;
    }
  } catch {
    /* fall through to the legacy method */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    area.remove();
    if (ok) {
      showToast(okMessage);
      return;
    }
  } catch {
    /* fall through to prompt */
  }
  window.prompt('این متن را کپی کنید:', text);
}

function renderInstallBox() {
  const button = $('#installBtn');
  const help = $('#installHelp');
  if (!button || !help) return;
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (state.installPrompt) {
    button.hidden = false;
    help.textContent = 'با نصب برنامه، دفترچه از صفحه اصلی گوشی و مثل یک برنامه باز می‌شود.';
  } else {
    button.hidden = true;
    help.textContent = standalone
      ? 'دفترچه روی این دستگاه نصب شده و در حالت برنامه اجرا می‌شود.'
      : 'در آیفون: در سافاری دکمه اشتراک‌گذاری را بزنید و «افزودن به صفحه اصلی» را انتخاب کنید. در اندروید کروم هم گزینه «نصب برنامه» در منو هست.';
  }
}

/* ==========================================================================
   Tokens form + team creation + team management
   ========================================================================== */

async function submitTokenForm() {
  const errorEl = $('#tokenError');
  errorEl.hidden = true;
  errorEl.textContent = '';
  const input = $('#tokenName');
  const button = $('#tokenSubmit');
  const name = input.value.trim() || 'Buffy';
  button.disabled = true;
  button.textContent = 'در حال ساخت…';
  try {
    const data = await api('/api/tokens', { method: 'POST', body: { name } });
    state.newToken = data;
    state.tokens = [data.token_info, ...state.tokens.filter((item) => item.id !== data.token_info.id)];
    state.tokensLoaded = true;
    input.value = '';
    renderTokens();
    showToast('توکن ساخته شد. همین حالا آن را کپی کنید.', { duration: 5000 });
    const tokenBox = $('#newTokenBox');
    if (tokenBox && !tokenBox.hidden) tokenBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (error) {
    if (!error.silent) {
      errorEl.textContent = error.message;
      errorEl.hidden = false;
    }
  } finally {
    button.disabled = false;
    button.textContent = 'ساخت توکن';
  }
}

function openTeamCreate() {
  closeModal('spaceModal');
  const form = $('#teamCreateForm');
  form.reset();
  clearFormErrors(form);
  state.saving = false;
  setSaving($('#teamCreateSubmit'), false, 'ساخت تیم');
  openModal('teamCreateModal');
  window.setTimeout(() => {
    if (!$('#teamCreateModal').hidden) $('#teamName').focus();
  }, 140);
}

async function submitTeamCreate() {
  if (state.saving) return;
  const form = $('#teamCreateForm');
  clearFormErrors(form);
  const name = $('#teamName').value.trim();
  if (!name) {
    showFieldError(form, 'name', 'نام تیم را وارد کنید.');
    $('#teamName').focus();
    return;
  }
  const button = $('#teamCreateSubmit');
  state.saving = true;
  setSaving(button, true, 'ساخت تیم', 'در حال ساخت…');
  try {
    const data = await api('/api/teams', { method: 'POST', body: { name } });
    state.saving = false;
    setSaving(button, false, 'ساخت تیم');
    closeModal('teamCreateModal');
    await refreshBootstrap();
    state.activeSpace = data.space.key;
    try {
      localStorage.setItem(SPACE_STORAGE_KEY, state.activeSpace);
    } catch {
      /* ignore */
    }
    resetListFilters();
    hideAppNotice();
    state.tab = 'contacts';
    applyTabUI();
    renderSpaceBar();
    await loadSpace();
    showToast('تیم ساخته شد. حالا دوستتان را دعوت کنید.', { duration: 4500 });
    await openTeamManage(data.team.id);
  } catch (error) {
    state.saving = false;
    setSaving(button, false, 'ساخت تیم');
    if (error.silent) return;
    showFormError(form, error);
  }
}

async function openTeamManage(teamId) {
  closeModal('spaceModal');
  state.teamDetail = null;
  state.generatedInvite = null;
  state.inviteEmailDraft = '';
  state.inviteError = '';
  state.inviteSubmitting = false;
  $('#teamManageTitle').textContent = 'مدیریت تیم';
  $('#teamManageBody').innerHTML = `<div class="loading-block"><span class="spinner" aria-hidden="true"></span> در حال دریافت اطلاعات تیم…</div>`;
  openModal('teamManageModal');
  try {
    state.teamDetail = await api(`/api/teams/${teamId}`);
    renderTeamManage();
  } catch (error) {
    if (error.silent) return;
    $('#teamManageBody').innerHTML = `<div class="form-error">${esc(error.message)}</div><button type="button" class="btn btn-soft btn-block" data-action="manage-team" data-team-id="${teamId}">تلاش دوباره</button>`;
  }
}

function inviteResultHtml(invite) {
  return `<div class="invite-result">
    <div class="invite-result-head">${icon('check')}<strong>لینک دعوت آماده است</strong></div>
    <p>این لینک را برای <strong dir="ltr">${esc(invite.email)}</strong> بفرستید. تا ۷ روز معتبر است و فقط با همین ایمیل پذیرفته می‌شود. دوست شما باید در دفترچه ثبت‌نام کند یا وارد شود و بعد لینک را باز کند.</p>
    <div class="copy-row"><code dir="ltr">${esc(invite.url)}</code><button type="button" class="btn btn-soft btn-small" data-action="copy-invite-link">${icon('copy')} کپی لینک</button></div>
  </div>`;
}

function inviteRowHtml(invite) {
  return `<div class="invite-row${invite.expired ? ' is-expired' : ''}">
    <div class="invite-row-text"><strong dir="ltr">${esc(invite.email)}</strong><span>${invite.expired ? 'منقضی شده' : 'در انتظار پذیرش'} · ${esc(formatDateTime(invite.expires_at))}</span></div>
    <div class="invite-row-actions">
      <button type="button" class="icon-btn" data-action="copy-invite" data-invite-id="${invite.id}" aria-label="کپی لینک دعوت ${esc(invite.email)}" ${invite.expired ? 'disabled' : ''}>${icon('copy')}</button>
      <button type="button" class="icon-btn danger" data-action="cancel-invite" data-invite-id="${invite.id}" aria-label="لغو دعوت ${esc(invite.email)}">${icon('trash')}</button>
    </div>
  </div>`;
}

function renderTeamManage() {
  const detail = state.teamDetail;
  if (!detail) return;
  $('#teamManageTitle').textContent = `تیم «${detail.team.name}»`;
  const membersHtml = detail.members
    .map(
      (member) => `<div class="tm-member">
        <div class="avatar" style="${avatarStyle(member.name)}" aria-hidden="true">${esc(initialOf(member.name))}</div>
        <div class="tm-member-info"><strong>${esc(member.name)}${state.user && member.id === state.user.id ? ' (شما)' : ''}</strong><span dir="ltr">${esc(member.email)}</span></div>
        <span class="role-badge${member.role === 'owner' ? ' is-owner' : ''}">${member.role === 'owner' ? 'سازنده تیم' : 'عضو'}</span>
      </div>`,
    )
    .join('');
  const generated = state.generatedInvite;
  const pending = detail.invites.filter((invite) => !generated || invite.id !== generated.id);
  let pendingHtml = '';
  if (pending.length) {
    pendingHtml = `<div class="tm-section"><h3>دعوت‌های در انتظار</h3>${pending.map(inviteRowHtml).join('')}</div>`;
  } else if (!generated) {
    pendingHtml = '<p class="tm-empty-invites">هنوز دعوتی در انتظار نیست.</p>';
  }

  $('#teamManageBody').innerHTML = `
    <p class="sheet-desc">${fa(detail.team.member_count)} عضو · هر عضو می‌تواند مخاطبان و کارهای این فضا را ببیند، اضافه یا ویرایش کند. فضای شخصی هر کس جدا می‌ماند.</p>
    <div class="tm-section"><h3>اعضا</h3>${membersHtml}</div>
    <div class="tm-section">
      <h3>دعوت از دوستان</h3>
      <p class="helper tm-invite-help">ایمیل دوستتان را وارد کنید و لینک دعوت را برایش بفرستید. دعوت‌نامه ۷ روز معتبر است و فقط با همان ایمیل پذیرفته می‌شود.</p>
      <form id="inviteForm" class="inline-form" novalidate>
        <input id="inviteEmail" type="email" dir="ltr" inputmode="email" autocomplete="off" spellcheck="false" placeholder="friend@example.com" aria-label="ایمیل دوستتان" value="${esc(state.inviteEmailDraft)}" ${state.inviteSubmitting ? 'disabled' : ''}>
        <button type="submit" class="btn btn-primary" ${state.inviteSubmitting ? 'disabled' : ''}>${state.inviteSubmitting ? 'در حال ساخت…' : 'ساخت لینک دعوت'}</button>
      </form>
      <p id="inviteError" class="field-error" role="alert" ${state.inviteError ? '' : 'hidden'}>${esc(state.inviteError)}</p>
      ${generated ? inviteResultHtml(generated) : ''}
      ${pendingHtml}
    </div>`;
}

async function submitInviteForm() {
  if (state.inviteSubmitting || !state.teamDetail) return;
  const input = $('#inviteEmail');
  const email = (input ? input.value : state.inviteEmailDraft).trim().toLowerCase();
  state.inviteEmailDraft = email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    state.inviteError = 'ایمیل معتبر وارد کنید.';
    renderTeamManage();
    const nextInput = $('#inviteEmail');
    if (nextInput) nextInput.focus();
    return;
  }
  const teamId = state.teamDetail.team.id;
  state.inviteSubmitting = true;
  state.inviteError = '';
  renderTeamManage();
  try {
    const data = await api(`/api/teams/${teamId}/invites`, { method: 'POST', body: { email } });
    if (!state.teamDetail || state.teamDetail.team.id !== teamId) return;
    state.teamDetail.invites = [data.invite, ...state.teamDetail.invites.filter((invite) => invite.email !== data.invite.email)];
    state.generatedInvite = data.invite;
    state.inviteEmailDraft = '';
    state.inviteError = '';
    state.inviteSubmitting = false;
    renderTeamManage();
    showToast('لینک دعوت ساخته شد. آن را برای دوستتان بفرستید.', { duration: 4500 });
    const resultBox = $('.invite-result');
    if (resultBox) resultBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } catch (error) {
    state.inviteSubmitting = false;
    state.inviteError = (error.fields && error.fields.email) || error.message || 'ساخت دعوت‌نامه ممکن نشد.';
    renderTeamManage();
    if (error.silent) return;
  }
}

async function cancelInvite(inviteId) {
  const detail = state.teamDetail;
  if (!detail) return;
  const invite = detail.invites.find((item) => item.id === inviteId);
  if (!invite) return;
  if (!window.confirm(`دعوت‌نامه ${invite.email} لغو شود؟ لینک قبلی دیگر کار نمی‌کند.`)) return;
  try {
    await api(`/api/teams/${detail.team.id}/invites/${inviteId}`, { method: 'DELETE' });
    if (state.teamDetail && state.teamDetail.team.id === detail.team.id) {
      state.teamDetail.invites = state.teamDetail.invites.filter((item) => item.id !== inviteId);
      if (state.generatedInvite && state.generatedInvite.id === inviteId) state.generatedInvite = null;
      renderTeamManage();
    }
    showToast('دعوت‌نامه لغو شد.');
  } catch (error) {
    if (!error.silent) showToast(errorSentence(error.message), { error: true });
  }
}

/* ==========================================================================
   Invite acceptance
   ========================================================================== */

async function acceptPendingInvite(token, { fromLink = false, deferLoad = false } = {}) {
  let data;
  try {
    data = await api(`/api/invites/${encodeURIComponent(token)}/accept`, { method: 'POST' });
  } catch (error) {
    if (error.silent) return false;
    state.inviteToken = null;
    state.inviteInfo = null;
    state.tab = 'contacts';
    applyTabUI({ scroll: false });
    if (fromLink || window.location.pathname.startsWith('/invite/')) history.replaceState({}, '', '/');
    showAppNotice(`دعوت‌نامه پذیرفته نشد: ${errorSentence(error.message)}`);
    if (!deferLoad) showToast('پذیرش دعوت‌نامه ممکن نشد.', { error: true });
    return false;
  }

  state.inviteToken = null;
  state.inviteInfo = null;
  if (window.location.pathname.startsWith('/invite/')) history.replaceState({}, '', '/');
  try {
    await refreshBootstrap();
  } catch (error) {
    if (error.silent) return false;
    showAppNotice(`تیم پیدا شد، اما به‌روزرسانی فهرست تیم‌ها ممکن نشد: ${errorSentence(error.message)}`);
  }
  state.activeSpace = `team:${data.team.id}`;
  try {
    localStorage.setItem(SPACE_STORAGE_KEY, state.activeSpace);
  } catch {
    /* ignore */
  }
  resetListFilters();
  hideAppNotice();
  state.tab = 'contacts';
  state.newToken = null;
  applyTabUI();
  renderSpaceBar();
  renderSettingsDynamic();
  if (!deferLoad) {
    await loadSpace();
    showToast(`به تیم «${data.team.name}» خوش آمدید.`, { duration: 4500 });
  }
  announce(`به تیم ${data.team.name} پیوستید.`);
  return true;
}

/* ==========================================================================
   Enter app / logout / boot
   ========================================================================== */

async function enterApp() {
  $('#bootScreen').hidden = true;
  $('#authView').hidden = true;
  $('#appView').hidden = false;
  state.tab = 'contacts';
  state.tokens = [];
  state.tokensLoaded = false;
  state.tokensError = null;
  state.newToken = null;
  state.loadedKey = null;
  state.loadingKey = null;
  state.loadError = null;
  state.contacts = [];
  state.tasks = [];
  state.saving = false;
  try {
    await refreshBootstrap();
  } catch (error) {
    if (error.silent) return;
    showAuth('login', error.message);
    return;
  }
  let saved = null;
  try {
    saved = localStorage.getItem(SPACE_STORAGE_KEY);
  } catch {
    saved = null;
  }
  state.activeSpace = state.spaces.some((space) => space.key === saved) ? saved : 'personal';
  resetListFilters();
  updateHeader();
  renderSpaceBar();
  applyTabUI({ scroll: false });
  renderSettingsDynamic();
  if (state.inviteToken) {
    await acceptPendingInvite(state.inviteToken, { fromLink: true, deferLoad: true });
  }
  if (!$('#appView').hidden && state.user) await loadSpace();
}

async function logout() {
  const button = $('#logoutBtn');
  button.disabled = true;
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {
    /* Even if the request fails, clear the local screen. */
  }
  button.disabled = false;
  closeAllModals();
  hideToast();
  state.user = null;
  state.spaces = [];
  state.pendingInvites = [];
  state.contacts = [];
  state.tasks = [];
  state.loadedKey = null;
  state.loadingKey = null;
  state.loadError = null;
  state.tokens = [];
  state.tokensLoaded = false;
  state.tokensError = null;
  state.newToken = null;
  state.teamDetail = null;
  state.generatedInvite = null;
  state.inviteToken = null;
  state.inviteInfo = null;
  state.tab = 'contacts';
  state.activeSpace = 'personal';
  state.contactQuery = '';
  state.taskFilter = 'open';
  state.authMode = 'login';
  try {
    localStorage.removeItem(SPACE_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  showAuth('login');
  $('#authEmail').value = '';
  $('#authPassword').value = '';
  $('#authName').value = '';
  showToast('از حساب خارج شدید.');
}

function parseInviteToken() {
  const match = /^\/invite\/([A-Za-z0-9_-]{8,200})\/?$/.exec(window.location.pathname);
  return match ? match[1] : null;
}

async function boot() {
  const token = parseInviteToken();
  let me = null;
  try {
    me = await api('/api/auth/me');
  } catch (error) {
    if (error.status !== 401) {
      showAuth('login', error.message);
      return;
    }
  }
  if (me && me.user) {
    state.user = me.user;
    state.inviteToken = token;
    await enterApp();
    return;
  }
  if (token) {
    state.inviteToken = token;
    try {
      state.inviteInfo = await api(`/api/invites/${encodeURIComponent(token)}`);
    } catch (error) {
      if (error.status === 0) {
        showAuth('login', error.message);
        return;
      }
      state.inviteToken = null;
      state.inviteInfo = null;
      showAuth('login', error.message);
      history.replaceState({}, '', '/');
      return;
    }
  }
  showAuth('login');
}

/* ==========================================================================
   Icons in static HTML + service worker
   ========================================================================== */

function initializeIcons() {
  $('#searchIcon').innerHTML = icon('search');
  $('#navIconContacts').innerHTML = icon('users');
  $('#navIconTasks').innerHTML = icon('tasks');
  $('#navIconSettings').innerHTML = icon('settings');
  $('#dueDateIcon').innerHTML = icon('calendar');
  $('#dueDateChev').innerHTML = icon('chevronDown');
  $('#calPrev').innerHTML = icon('chevronRight');
  $('#calNext').innerHTML = icon('chevronLeft');
  const baseCopy = $('[data-action="copy-base-url"]');
  if (baseCopy) baseCopy.innerHTML = icon('copy');
  // Only icon-only close buttons get the X; text buttons such as «انصراف» keep their label.
  $$('.icon-btn[data-close-modal]').forEach((btn) => {
    btn.innerHTML = icon('x');
  });
  $('#spaceBarChevron').innerHTML = icon('chevronDown');
  updateFab();
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const local = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  if (window.location.protocol !== 'https:' && !local) return;
  const register = () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* The app still works without offline caching. */
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register);
}

/* ==========================================================================
   Event bindings
   ========================================================================== */

function bindEvents() {
  // Auth
  $$('[data-auth-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if ($('#authSubmit').disabled) return;
      hideAuthError();
      setAuthMode(btn.dataset.authMode);
      if (state.inviteInfo && !$('#authEmail').value) $('#authEmail').value = state.inviteInfo.email;
    });
  });

  $('#authPwToggle').addEventListener('click', () => {
    const input = $('#authPassword');
    const toggle = $('#authPwToggle');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.innerHTML = icon(show ? 'eyeOff' : 'eye');
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', show ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور');
  });

  $('#authForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if ($('#authSubmit').disabled) return;
    hideAuthError();
    const mode = state.authMode;
    const name = $('#authName').value.trim();
    const email = $('#authEmail').value.trim();
    const password = $('#authPassword').value;
    if (mode === 'register' && !name) {
      showAuthError('نام خود را وارد کنید.');
      $('#authName').focus();
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAuthError('ایمیل معتبر وارد کنید.');
      $('#authEmail').focus();
      return;
    }
    if (mode === 'register' && password.length < 8) {
      showAuthError('رمز عبور باید حداقل ۸ کاراکتر باشد.');
      $('#authPassword').focus();
      return;
    }
    if (!password) {
      showAuthError('رمز عبور را وارد کنید.');
      $('#authPassword').focus();
      return;
    }
    const submit = $('#authSubmit');
    submit.disabled = true;
    submit.textContent = 'کمی صبر کنید…';
    try {
      const data = await api(mode === 'register' ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        body: mode === 'register' ? { name, email, password } : { email, password },
      });
      state.user = data.user;
      $('#authPassword').value = '';
      await enterApp();
    } catch (error) {
      if (!error.silent) showAuthError(error.message);
    } finally {
      submit.disabled = false;
      submit.textContent = mode === 'register' ? 'ساخت حساب و شروع' : 'ورود به دفترچه';
    }
  });

  // Header, space bar, nav, FAB
  $('#headerAccountBtn').addEventListener('click', () => setTab('settings'));
  $('#spaceBar').addEventListener('click', openSpaceModal);
  $('#spaceNewTeam').addEventListener('click', openTeamCreate);
  $('#settingsNewTeam').addEventListener('click', openTeamCreate);
  $$('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });
  $('#fab').addEventListener('click', () => {
    if (state.tab === 'tasks') openTaskModal(null);
    else openContactModal(null);
  });
  $('#appNoticeClose').addEventListener('click', hideAppNotice);

  // Contacts search + list
  const searchInput = $('#contactSearch');
  const onSearch = () => {
    state.contactQuery = searchInput.value;
    $('#contactSearchClear').hidden = !searchInput.value;
    renderContacts();
  };
  searchInput.addEventListener('input', onSearch);
  searchInput.addEventListener('search', onSearch);
  $('#contactSearchClear').addEventListener('click', () => {
    state.contactQuery = '';
    searchInput.value = '';
    $('#contactSearchClear').hidden = true;
    renderContacts();
    searchInput.focus();
  });
  $('#contactsList').addEventListener('click', (event) => {
    if (event.target.closest('a, button')) return;
    const top = event.target.closest('.contact-top');
    if (!top) return;
    const card = top.closest('.contact-card');
    if (!card) return;
    const contact = state.contacts.find((item) => item.id === Number(card.dataset.contactId));
    if (contact) openContactModal(contact);
  });

  // Tasks filter
  $('#taskFilters').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-task-filter]');
    if (!btn) return;
    state.taskFilter = btn.dataset.taskFilter;
    renderTasks();
  });

  // Contact form
  $('#contactForm').addEventListener('submit', (event) => {
    event.preventDefault();
    submitContactForm();
  });
  $('#contactDelete').addEventListener('click', deleteContact);

  // Task form
  $('#taskForm').addEventListener('submit', (event) => {
    event.preventDefault();
    submitTaskForm();
  });
  $('#taskDelete').addEventListener('click', deleteTask);
  $('#dueDateBtn').addEventListener('click', () => toggleDatePicker($('#datePicker').hidden));
  $('#calPrev').addEventListener('click', () => changeCalMonth(-1));
  $('#calNext').addEventListener('click', () => changeCalMonth(1));
  $('#calGrid').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-day]');
    if (!btn) return;
    const { jy, jm } = state.calView;
    state.taskDraftDue = toIsoDate(fromJalaali(jy, jm, Number(btn.dataset.day)));
    updateDueDateUI();
    toggleDatePicker(false);
  });
  $('.cal-quick').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-date-quick]');
    if (!btn) return;
    const quick = btn.dataset.dateQuick;
    if (quick === 'today') state.taskDraftDue = todayIso();
    else if (quick === 'tomorrow') state.taskDraftDue = shiftIsoDays(todayIso(), 1);
    else state.taskDraftDue = null;
    updateDueDateUI();
    toggleDatePicker(false);
  });

  // Team create + manage
  $('#teamCreateForm').addEventListener('submit', (event) => {
    event.preventDefault();
    submitTeamCreate();
  });
  $('#teamManageBody').addEventListener('submit', (event) => {
    if (event.target && event.target.id === 'inviteForm') {
      event.preventDefault();
      submitInviteForm();
    }
  });

  // Tokens / install / logout
  $('#tokenForm').addEventListener('submit', (event) => {
    event.preventDefault();
    submitTokenForm();
  });
  $('#installBtn').addEventListener('click', async () => {
    if (!state.installPrompt) return;
    const prompt = state.installPrompt;
    state.installPrompt = null;
    try {
      prompt.prompt();
      await prompt.userChoice;
    } catch {
      /* ignore dismissed prompt */
    }
    renderInstallBox();
  });
  $('#logoutBtn').addEventListener('click', logout);

  // Delegated actions (dynamic buttons)
  document.addEventListener('click', async (event) => {
    const backdrop = event.target.classList && event.target.classList.contains('modal-backdrop') ? event.target : null;
    if (backdrop) {
      closeModal(backdrop.id);
      return;
    }
    const closer = event.target.closest('[data-close-modal]');
    if (closer) {
      closeModal(closer.dataset.closeModal);
      return;
    }
    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    try {
      switch (action) {
        case 'select-space':
          await activateSpace(actionEl.dataset.spaceKey);
          break;
        case 'add-contact':
          openContactModal(null);
          break;
        case 'edit-contact': {
          const contact = state.contacts.find((item) => item.id === Number(actionEl.dataset.contactId));
          if (contact) openContactModal(contact);
          break;
        }
        case 'add-task':
          openTaskModal(null);
          break;
        case 'edit-task': {
          const task = state.tasks.find((item) => item.id === Number(actionEl.dataset.taskId));
          if (task) openTaskModal(task);
          break;
        }
        case 'toggle-task': {
          const task = state.tasks.find((item) => item.id === Number(actionEl.dataset.taskId));
          if (task && task.status !== 'cancelled') await setTaskCompleted(task.id, !task.completed);
          break;
        }
        case 'clear-search':
          state.contactQuery = '';
          searchInput.value = '';
          $('#contactSearchClear').hidden = true;
          renderContacts();
          break;
        case 'show-done':
          state.taskFilter = 'done';
          renderTasks();
          break;
        case 'show-open':
          state.taskFilter = 'open';
          renderTasks();
          break;
        case 'retry-load':
          await loadSpace();
          break;
        case 'accept-invite': {
          const button = actionEl;
          button.disabled = true;
          const accepted = await acceptPendingInvite(button.dataset.token);
          closeModal('spaceModal');
          if (!accepted) button.disabled = false;
          break;
        }
        case 'manage-team':
          await openTeamManage(Number(actionEl.dataset.teamId));
          break;
        case 'copy-invite-link':
          if (state.generatedInvite) await copyText(state.generatedInvite.url, 'لینک دعوت کپی شد.');
          break;
        case 'copy-invite': {
          const invite = state.teamDetail && state.teamDetail.invites.find((item) => item.id === Number(actionEl.dataset.inviteId));
          if (invite) await copyText(invite.url, 'لینک دعوت کپی شد.');
          break;
        }
        case 'cancel-invite':
          await cancelInvite(Number(actionEl.dataset.inviteId));
          break;
        case 'revoke-token':
          await revokeToken(Number(actionEl.dataset.tokenId));
          break;
        case 'copy-new-token':
          if (state.newToken) await copyText(state.newToken.token, 'توکن کپی شد.');
          break;
        case 'copy-base-url':
          await copyText(window.location.origin, 'آدرس پایه API کپی شد.');
          break;
        case 'retry-tokens':
          await loadTokens();
          break;
        default:
          break;
      }
    } catch (error) {
      if (!error.silent) {
        console.error(error);
        showToast('خطای غیرمنتظره‌ای رخ داد. دوباره تلاش کنید.', { error: true });
      }
    }
  });

  // Escape closes the open sheet; Tab stays inside it.
  document.addEventListener('keydown', (event) => {
    const openSheets = $$('.modal-backdrop').filter((node) => !node.hidden);
    if (!openSheets.length) return;
    const top = openSheets[openSheets.length - 1];
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal(top.id);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusables = $$(
      'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      top,
    ).filter((node) => node.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (!top.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

/* ==========================================================================
   Install prompt listeners + init
   ========================================================================== */

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  state.installPrompt = event;
  renderInstallBox();
});

window.addEventListener('appinstalled', () => {
  state.installPrompt = null;
  renderInstallBox();
  showToast('دفترچه روی گوشی نصب شد.');
});

function init() {
  initializeIcons();
  bindEvents();
  registerServiceWorker();
  renderInstallBox();
  boot();
}

init();
