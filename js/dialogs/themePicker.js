import { store } from '../store.js';
import { openModal, icon, showToast } from '../ui.js';
import { bindCloseButtons } from './common.js';
import {
  THEME_MAP, THEME_COLOR_KEYS, themeDisplayName,
} from '../themes.js';
import {
  SORTED_THEMES, resolveTheme, previewThemeColors, applyTheme, normalizeCustomTheme, normalizeThemeName, ensureContrast,
} from '../theme.js';
import { esc } from '../util.js';

const COLOR_LABELS = {
  bg: 'background',
  main: 'main',
  sub: 'sub',
  subAlt: 'sub alt',
  text: 'text',
  caret: 'caret',
  error: 'error',
  errorExtra: 'extra error',
  colorfulError: 'error (colorful)',
  colorfulErrorExtra: 'extra error (colorful)',
};

function bubblesHtml(theme) {
  return `<span class="theme-bubbles" style="--bubble-bg:${esc(theme.bg)};--bubble-main:${esc(theme.main)};--bubble-sub:${esc(theme.sub)};--bubble-text:${esc(theme.text)}" aria-hidden="true"></span>`;
}

export function openThemePicker() {
  let tab = 'presets';
  let query = '';
  let favOnly = false;
  let api = null;
  let dialog = null;
  let saved = false;
  let draft = null;

  function settings() {
    return store.state.settings;
  }

  function activeName() {
    const resolved = resolveTheme(settings());
    return resolved.name;
  }

  function applyPreset(name) {
    const s = settings();
    if (s.autoSwitchTheme) {
      const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      return store.updateSettings(dark ? { themeDark: name, customTheme: null } : { themeLight: name, customTheme: null });
    }
    return store.updateSettings({ theme: name, customTheme: null });
  }

  function toggleFavorite(name) {
    const s = settings();
    const set = new Set(s.favThemes || []);
    if (set.has(name)) set.delete(name);
    else set.add(name);
    return store.updateSettings({ favThemes: [...set] });
  }

  function currentCustomDraft() {
    const s = settings();
    if (s.customTheme) return normalizeCustomTheme(s.customTheme, s.theme);
    const resolved = resolveTheme(s);
    return normalizeCustomTheme(resolved.colors, resolved.name);
  }

  function presetDraft() {
    const s = settings();
    const preset = THEME_MAP.get(normalizeThemeName(s.theme)) || THEME_MAP.get(SORTED_THEMES[0]?.name);
    return normalizeCustomTheme(preset, s.theme);
  }

  function tileHtml(theme) {
    const s = settings();
    const active = !s.customTheme && activeName() === theme.name;
    const fav = (s.favThemes || []).includes(theme.name);
    const label = themeDisplayName(theme.name);
    const tileStyle = `--tile-bg:${esc(theme.bg)};--tile-main:${esc(theme.main)};--tile-sub:${esc(theme.sub)};--tile-text:${esc(ensureContrast(theme.text, theme.bg, 4.5))};--tile-sub-alt:${esc(theme.subAlt)}`;
    return `<div class="theme-tile-wrap${active ? ' is-active' : ''}" style="${tileStyle}">
      <button type="button" class="theme-tile${active ? ' is-active' : ''}" data-theme-pick="${esc(theme.name)}" aria-pressed="${active}" title="${esc(label)}"
        style="${tileStyle}">
        <span class="theme-tile-name">${esc(label)}</span>
        ${bubblesHtml(theme)}
      </button>
      <button type="button" class="theme-star${fav ? ' is-fav' : ''}" data-theme-fav="${esc(theme.name)}" aria-label="${fav ? 'Remove' : 'Add'} ${esc(label)} ${fav ? 'from' : 'to'} favorites" aria-pressed="${fav}">${icon('star')}</button>
    </div>`;
  }

  function gridHtml() {
    const s = settings();
    const q = query.trim().toLowerCase();
    const list = SORTED_THEMES.filter((t) => {
      if (favOnly && !(s.favThemes || []).includes(t.name)) return false;
      return !q || themeDisplayName(t.name).includes(q);
    });
    if (!list.length) {
      return `<p class="theme-empty">No themes match "${esc(query.trim())}". Try another search.</p>`;
    }
    const favs = favOnly ? [] : list.filter((t) => (s.favThemes || []).includes(t.name));
    const rest = favOnly ? list : list.filter((t) => !(s.favThemes || []).includes(t.name));
    const favHtml = favs.length
      ? `<div class="theme-group-label">favorites</div><div class="theme-grid">${favs.map(tileHtml).join('')}</div><div class="theme-separator"></div>`
      : '';
    return `${favHtml}<div class="theme-grid">${rest.map(tileHtml).join('')}</div>`;
  }

  function customHtml() {
    const s = settings();
    if (!draft) draft = currentCustomDraft();
    return `<div class="theme-custom">
      <p class="theme-custom-lead">Pick the ten colors Monkeytype uses for its themes. Changes preview live; save to keep them as your custom theme.</p>
      <div class="theme-custom-grid">
        ${THEME_COLOR_KEYS.map((key) => `<label class="theme-color-row" for="tc-${key}">
          <span class="theme-color-label">${esc(COLOR_LABELS[key] || key)}</span>
          <input class="theme-color-picker" id="tc-${key}" type="color" data-theme-color="${key}" value="${esc(draft[key])}" aria-label="${esc(COLOR_LABELS[key] || key)} color">
          <input class="theme-color-hex" type="text" data-theme-hex="${key}" value="${esc(draft[key])}" maxlength="9" autocomplete="off" spellcheck="false" aria-label="${esc(COLOR_LABELS[key] || key)} hex value">
        </label>`).join('')}
      </div>
      <div class="theme-custom-actions">
        <button type="button" class="btn btn-ghost btn-sm" data-theme-custom="load">${icon('download')} load from preset</button>
        <button type="button" class="btn btn-primary btn-sm" data-theme-custom="save">${icon('check')} save custom theme</button>
      </div>
    </div>`;
  }

  function renderBody() {
    const s = settings();
    const active = activeName();
    const customActive = !!s.customTheme || active === 'custom';
    const activeLabel = customActive ? 'custom theme' : themeDisplayName(active);
    const search = tab === 'presets'
      ? `<div class="theme-toolbar">
          <label class="theme-search" for="theme-search">
            ${icon('search')}
            <span class="sr-only">Search themes</span>
            <input id="theme-search" type="search" placeholder="search themes" autocomplete="off" spellcheck="false" value="${esc(query)}">
          </label>
          <div class="theme-toolbar-actions">
            <button type="button" class="btn btn-ghost btn-sm${favOnly ? ' is-active' : ''}" data-theme-filter="fav" aria-pressed="${favOnly}">${icon('star')} favorites${(s.favThemes || []).length ? ` (${s.favThemes.length})` : ''}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-theme-random>${icon('repeat')} random</button>
          </div>
        </div>`
      : '';
    return `<div class="theme-picker-body">
      <div class="theme-picker-current">
        <span class="theme-current-swatch">${bubblesHtml(customActive ? resolveTheme(s).colors : (THEME_MAP.get(active) || SORTED_THEMES[0]))}</span>
        <span class="theme-current-copy"><span class="mini-label">current theme</span><b id="theme-current-name">${esc(activeLabel)}</b></span>
        <div class="theme-tabs" role="tablist" aria-label="Theme source">
          <button type="button" role="tab" class="seg-btn${tab === 'presets' ? ' is-active' : ''}" data-theme-tab="presets" aria-selected="${tab === 'presets'}">presets</button>
          <button type="button" role="tab" class="seg-btn${tab === 'custom' ? ' is-active' : ''}" data-theme-tab="custom" aria-selected="${tab === 'custom'}">custom</button>
        </div>
      </div>
      ${search}
      <div class="theme-picker-scroll">
        ${tab === 'presets' ? gridHtml() : customHtml()}
      </div>
    </div>`;
  }

  function refresh() {
    if (!dialog) return;
    const body = dialog.querySelector('#theme-picker-root');
    if (!body) return;
    body.innerHTML = renderBody();
    bindBody();
  }

  function updateCurrentLabel() {
    if (!dialog) return;
    const el = dialog.querySelector('#theme-current-name');
    if (!el) return;
    const s = settings();
    const resolved = resolveTheme(s);
    el.textContent = resolved.name === 'custom' ? 'custom theme' : themeDisplayName(resolved.name);
  }

  function handleCustomInput(key, value, { fromPicker = false } = {}) {
    if (!isHexColor(value)) return false;
    draft = { ...(draft || currentCustomDraft()), [key]: value.toUpperCase() };
    previewThemeColors(draft);
    if (fromPicker) {
      const hex = dialog.querySelector(`[data-theme-hex="${key}"]`);
      if (hex) hex.value = draft[key];
    } else {
      const picker = dialog.querySelector(`[data-theme-color="${key}"]`);
      if (picker) picker.value = draft[key];
    }
    return true;
  }

  function bindBody() {
    if (!dialog) return;
    const search = dialog.querySelector('#theme-search');
    if (search) {
      search.addEventListener('input', () => {
        query = search.value;
        const scroll = dialog.querySelector('.theme-picker-scroll');
        const scrollTop = scroll?.scrollTop || 0;
        const grid = dialog.querySelector('.theme-picker-scroll');
        if (grid) grid.innerHTML = gridHtml();
        bindGrid();
        if (grid) grid.scrollTop = scrollTop;
      });
    }
    bindGrid();
    dialog.querySelectorAll('[data-theme-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.dataset.themeTab;
        if (tab === 'presets') applyTheme(settings(), { cache: true });
        refresh();
      });
    });
    dialog.querySelectorAll('[data-theme-color]').forEach((input) => {
      input.addEventListener('input', () => handleCustomInput(input.dataset.themeColor, input.value, { fromPicker: true }));
    });
    dialog.querySelectorAll('[data-theme-hex]').forEach((input) => {
      input.addEventListener('input', () => {
        const ok = handleCustomInput(input.dataset.themeHex, input.value.trim());
        input.classList.toggle('is-invalid', !ok && input.value.trim().length > 0);
      });
      input.addEventListener('blur', () => {
        const key = input.dataset.themeHex;
        input.value = (draft || currentCustomDraft())[key];
        input.classList.remove('is-invalid');
      });
    });
    dialog.querySelectorAll('[data-theme-custom]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const action = btn.dataset.themeCustom;
        if (action === 'load') {
          draft = presetDraft();
          previewThemeColors(draft);
          refresh();
        } else if (action === 'save') {
          const colors = normalizeCustomTheme(draft || currentCustomDraft(), settings().theme);
          draft = colors;
          await store.updateSettings({ customTheme: colors, autoSwitchTheme: false });
          saved = true;
          updateCurrentLabel();
          refresh();
          showToast('Custom theme saved.', { tone: 'success', duration: 2400 });
        }
      });
    });
  }

  function bindGrid() {
    if (!dialog) return;
    dialog.querySelectorAll('[data-theme-pick]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const name = btn.dataset.themePick;
        if (!name) return;
        await applyPreset(name);
        refresh();
      });
    });
    dialog.querySelectorAll('[data-theme-fav]').forEach((btn) => {
      btn.addEventListener('click', async (event) => {
        event.stopPropagation();
        await toggleFavorite(btn.dataset.themeFav);
        refresh();
      });
    });
    dialog.querySelectorAll('[data-theme-filter="fav"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        favOnly = !favOnly;
        refresh();
      });
    });
    dialog.querySelectorAll('[data-theme-random]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pool = SORTED_THEMES.filter((t) => t.name !== activeName());
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (!pick) return;
        await applyPreset(pick.name);
        refresh();
      });
    });
  }

  // Legacy helper name kept local to avoid clashing with imported isHexColor.
  function isHexColor(value) {
    return typeof value === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/i.test(value);
  }

  return openModal({
    className: 'modal-theme',
    html: `<div class="modal-card theme-picker-card" role="document">
      <div class="modal-head theme-picker-head">
        <div>
          <div class="mini-label">Monkeytype theme system</div>
          <h2>themes</h2>
          <p class="modal-sub">${SORTED_THEMES.length} themes. Click a tile to apply it instantly; star your favorites.</p>
        </div>
        <button type="button" class="icon-btn modal-close" data-close aria-label="Close theme picker">${icon('x')}</button>
      </div>
      <div class="modal-card-body" id="theme-picker-root"></div>
    </div>`,
    onMount(mounted) {
      api = mounted;
      dialog = mounted.dialog;
      bindCloseButtons(api);
      draft = currentCustomDraft();
      refresh();
      window.setTimeout(() => dialog?.querySelector('#theme-search')?.focus(), 40);
    },
    onClose() {
      if (!saved) applyTheme(settings(), { cache: true });
    },
  });
}
