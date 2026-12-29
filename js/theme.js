// Theme resolution and application using Monkeytype-style palette variables.
import {
  THEMES, THEME_MAP, THEME_COLOR_KEYS, DEFAULT_LIGHT_THEME, DEFAULT_DARK_THEME,
  isThemeName,
} from './themes.js';

export { THEMES, DEFAULT_LIGHT_THEME, DEFAULT_DARK_THEME };

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const CSS_VARS = {
  bg: '--bg-color',
  main: '--main-color',
  caret: '--caret-color',
  sub: '--sub-color',
  subAlt: '--sub-alt-color',
  text: '--text-color',
  error: '--error-color',
  errorExtra: '--error-extra-color',
  colorfulError: '--colorful-error-color',
  colorfulErrorExtra: '--colorful-error-extra-color',
};
const CACHE_KEY = 'dt.theme';

export function systemPrefersDark() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function hexToRgb(hex) {
  let v = String(hex || '').replace('#', '');
  if (v.length === 3) v = v.split('').map((c) => c + c).join('');
  if (v.length === 8) v = v.slice(0, 6);
  if (v.length !== 6 || /[^0-9a-f]/i.test(v)) return [0, 0, 0];
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
}

export function hexLuminance(hex) {
  const c = hexToRgb(hex).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function isLightPalette(colors) {
  return colors && hexLuminance(colors.bg) > 0.45;
}

function toHex(rgb) {
  return `#${rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`;
}

function mixHex(a, b, amount) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return toHex(ca.map((v, i) => v * (1 - amount) + cb[i] * amount));
}

export function contrastRatio(a, b) {
  const la = hexLuminance(a);
  const lb = hexLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function readableInk(bg) {
  return contrastRatio('#000000', bg) >= contrastRatio('#ffffff', bg) ? '#000000' : '#ffffff';
}

export function ensureContrast(fg, bg, min = 4.5) {
  return ensureContrastOnAll(fg, [bg], min);
}

function ensureContrastOnAll(fg, backgrounds, min = 4.5) {
  if (backgrounds.every((bg) => contrastRatio(fg, bg) >= min)) return fg;
  const targets = ['#000000', '#ffffff'];
  for (const target of targets) {
    for (let i = 1; i <= 20; i += 1) {
      const candidate = mixHex(fg, target, i / 20);
      if (backgrounds.every((bg) => contrastRatio(candidate, bg) >= min)) return candidate;
    }
  }
  return targets.sort((a, b) => (
    Math.min(...backgrounds.map((bg) => contrastRatio(b, bg))) - Math.min(...backgrounds.map((bg) => contrastRatio(a, bg)))
  )).pop();
}

export function readableAccent(main, bg, text, surfaces = []) {
  const backgrounds = [bg, ...surfaces];
  if (backgrounds.every((b) => contrastRatio(main, b) >= 4.5)) return main;
  for (let i = 1; i <= 20; i += 1) {
    const candidate = mixHex(main, text, i / 20);
    if (backgrounds.every((b) => contrastRatio(candidate, b) >= 4.5)) return candidate;
  }
  return ensureContrastOnAll(text, backgrounds, 4.5);
}

// Monkeytype's presets are tuned for their original typing test. Keep their backgrounds,
// surfaces and accent, but lift low-contrast text/sub/error colors just enough for AA.
export function accessiblePalette(colors) {
  const bg = colors.bg;
  const surface = mixHex(bg, colors.subAlt, 0.16);
  const backgrounds = [bg, surface];
  const text = ensureContrastOnAll(colors.text, backgrounds, 4.5);
  const sub = ensureContrastOnAll(colors.sub, backgrounds, 4.5);
  const error = ensureContrastOnAll(colors.error, backgrounds, 4.5);
  const errorExtra = ensureContrastOnAll(colors.errorExtra || error, backgrounds, 4.5);
  const colorfulError = ensureContrastOnAll(colors.colorfulError || error, backgrounds, 4.5);
  const colorfulErrorExtra = ensureContrastOnAll(colors.colorfulErrorExtra || errorExtra, backgrounds, 4.5);
  const accent = readableAccent(colors.main, bg, text, [surface]);
  return {
    ...colors,
    text,
    sub,
    error,
    errorExtra,
    colorfulError,
    colorfulErrorExtra,
    accentOnBg: accent,
    mainContrast: readableInk(colors.main),
    errorContrast: readableInk(error),
  };
}

export const SORTED_THEMES = [...THEMES].sort((a, b) => (
  hexLuminance(b.bg) - hexLuminance(a.bg) || a.name.localeCompare(b.name)
));

export function normalizeThemeName(value) {
  if (isThemeName(value)) return value;
  if (value === 'light') return DEFAULT_LIGHT_THEME;
  if (value === 'dark' || value === 'system') return DEFAULT_DARK_THEME;
  return DEFAULT_DARK_THEME;
}

export function normalizeCustomTheme(input, fallbackName = DEFAULT_DARK_THEME) {
  if (!input || typeof input !== 'object') return null;
  const base = THEME_MAP.get(normalizeThemeName(fallbackName)) || THEME_MAP.get(DEFAULT_DARK_THEME);
  const out = {};
  for (const key of THEME_COLOR_KEYS) {
    const raw = input[key];
    if (typeof raw === 'string' && HEX_RE.test(raw)) out[key] = raw;
    else if (key === 'caret' && typeof input.main === 'string' && HEX_RE.test(input.main)) out[key] = input.main;
    else if (key === 'colorfulError' && out.error) out[key] = out.error;
    else if (key === 'colorfulErrorExtra' && out.errorExtra) out[key] = out.errorExtra;
    else out[key] = base[key];
  }
  return out;
}

export function resolveTheme(settingsOrName) {
  if (typeof settingsOrName === 'string') {
    const name = settingsOrName === 'system'
      ? (systemPrefersDark() ? DEFAULT_DARK_THEME : DEFAULT_LIGHT_THEME)
      : normalizeThemeName(settingsOrName);
    return { name, colors: THEME_MAP.get(name) };
  }
  const s = settingsOrName && typeof settingsOrName === 'object' ? settingsOrName : {};
  if (s.autoSwitchTheme) {
    const name = systemPrefersDark()
      ? normalizeThemeName(s.themeDark || DEFAULT_DARK_THEME)
      : normalizeThemeName(s.themeLight || DEFAULT_LIGHT_THEME);
    return { name, colors: THEME_MAP.get(name) };
  }
  if (s.customTheme) {
    const colors = normalizeCustomTheme(s.customTheme, s.theme);
    if (colors) return { name: 'custom', colors };
  }
  const name = normalizeThemeName(s.theme || DEFAULT_DARK_THEME);
  return { name, colors: THEME_MAP.get(name) };
}

function themeFaviconHref(colors) {
  let bg = colors.bg;
  let main = colors.main;
  if (String(bg).toLowerCase() === String(main).toLowerCase()) {
    bg = '#111111';
    main = '#eeeeee';
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M0 16Q0 0 16 0h32q16 0 16 16v32q0 16-16 16H16Q0 64 0 48Z" fill="${bg}"/><g fill="none" stroke="${main}" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"><path d="M28.4 19.6v25.8"/><circle cx="20.4" cy="37.5" r="8.1"/><path d="M40.4 19.6v18.8a6.3 6.3 0 0 0 6.3 6.3h2.6"/><path d="M35.4 29h14.2"/></g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function paintTheme(resolved, { cache = false } = {}) {
  const root = document.documentElement;
  const safe = accessiblePalette(resolved.colors);
  const favicon = document.getElementById('favicon');
  if (favicon) {
    favicon.setAttribute('href', themeFaviconHref(safe));
    favicon.setAttribute('type', 'image/svg+xml');
  }
  const maskIcon = document.querySelector('link[rel="mask-icon"]');
  if (maskIcon) maskIcon.setAttribute('color', safe.main);
  for (const key of THEME_COLOR_KEYS) {
    root.style.setProperty(CSS_VARS[key], safe[key]);
  }
  const scheme = isLightPalette(resolved.colors) ? 'light' : 'dark';
  root.dataset.theme = scheme;
  root.dataset.themeName = resolved.name;
  root.style.colorScheme = scheme;
  root.style.setProperty('--main-contrast', safe.mainContrast);
  root.style.setProperty('--error-contrast', safe.errorContrast);
  root.style.setProperty('--accent-on-bg', safe.accentOnBg);
  document.querySelectorAll('meta[name="theme-color"], meta[name="msapplication-TileColor"]').forEach((meta) => {
    meta.setAttribute('content', safe.bg);
  });
  if (cache) {
    try {
      const { name, bg, main, caret, sub, subAlt, text, error, errorExtra, colorfulError, colorfulErrorExtra, accentOnBg, mainContrast, errorContrast } = { ...safe, name: resolved.name };
      localStorage.setItem(CACHE_KEY, JSON.stringify({ name, bg, main, caret, sub, subAlt, text, error, errorExtra, colorfulError, colorfulErrorExtra, accentOnBg, mainContrast, errorContrast }));
    } catch {
      // Private mode or storage blocked; the theme still applies for this session.
    }
  }
  return resolved;
}

export function applyTheme(settingsOrName, { cache = true } = {}) {
  return paintTheme(resolveTheme(settingsOrName), { cache });
}

export function previewThemeName(name, { cache = false } = {}) {
  return paintTheme(resolveTheme({ theme: normalizeThemeName(name), autoSwitchTheme: false }), { cache });
}

export function previewThemeColors(colors) {
  return paintTheme({ name: 'custom', colors: normalizeCustomTheme(colors) }, { cache: false });
}

export function watchSystemTheme(onChange) {
  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (event) => onChange(event.matches ? 'dark' : 'light');
    if (mq.addEventListener) mq.addEventListener('change', handler);
    else if (mq.addListener) mq.addListener(handler);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', handler);
      else if (mq.removeListener) mq.removeListener(handler);
    };
  } catch {
    return () => {};
  }
}
