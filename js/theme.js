// Theme resolution and application. CSS variables live in css/base.css.
export const THEME_COLORS = {
  light: '#F8F3EB',
  dark: '#141210',
};

export function systemPrefersDark() {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

export function resolveTheme(preference = 'system') {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemPrefersDark() ? 'dark' : 'light';
}

export function applyTheme(preference = 'system', { cache = true } = {}) {
  const resolved = resolveTheme(preference);
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[resolved]);
  if (cache) {
    try {
      localStorage.setItem('dt.theme', preference);
    } catch {
      // ignore
    }
  }
  return resolved;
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
