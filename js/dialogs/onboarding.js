import { store } from '../store.js';
import { STARTER_TEMPLATES, timeGroup } from '../templates.js';
import { scheduleLabel } from '../schedule.js';
import { openModal, icon, showToast, logoSvg, tileHtml } from '../ui.js';
import { applyTheme, normalizeThemeName, ensureContrast } from '../theme.js';
import { THEME_MAP, themeDisplayName } from '../themes.js';
import { enableNotifications, notificationsSupported } from '../reminders.js';
import { esc } from '../util.js';

const QUICK_THEMES = ['serika_dark', 'serika', 'dracula', 'nord', 'catppuccin', 'gruvbox_dark', 'rose_pine', 'aether'];

export function openOnboarding() {
  const settings = store.state.settings;
  let step = 0;
  let busy = false;
  let modalApi = null;
  let draftName = settings.name || '';
  const draftWeekStart = settings.weekStart ?? 1;
  let selected = new Set(['read', 'water', 'walk']);
  let draftThemeValue = normalizeThemeName(settings.theme || settings.themeDark || 'serika_dark');
  let draftWeekValue = draftWeekStart;
  let draftNotifications = false;
  const supported = notificationsSupported();

  const aside = `<aside class="ob-aside">
    <div class="ob-brand">
      <span class="brand-lockup brand-lockup--sm">${logoSvg()}<span class="brand-word">dailytrack</span></span>
    </div>
    <div class="ob-mascot-wrap">
      <div class="ob-mascot">${logoSvg()}</div>
    </div>
    <div class="ob-aside-copy">
      <div class="mini-label">Small habits, daily glow</div>
      <h2>Habits, kept on your device.</h2>
      <p>No account. No cloud. Your habits and notes stay in this browser.</p>
    </div>
    <ul class="ob-aside-list">
      <li>${icon('shield')} Private by default</li>
      <li>${icon('cloud')} Works offline on PC &amp; phone</li>
      <li>${icon('flame')} A flame that grows with your streak</li>
    </ul>
  </aside>`;

  const dotsHtml = () => `<div class="ob-dots" aria-hidden="true">${[0, 1, 2].map((i) => `<span class="${i === step ? 'is-active' : ''}${i < step ? ' is-done' : ''}"></span>`).join('')}</div>`;

  function step0Html() {
    return `<div class="mini-label">Welcome</div>
      <h2 class="ob-title">Small habits, tracked on your own device.</h2>
      <p class="ob-lead">DailyTrack keeps your habits, notes and reminders in this browser on your computer and phone. No sign-up and no cloud.</p>
      <div class="field ob-name-field">
        <label class="field-label" for="ob-name">What should we call you? <span class="optional">(optional)</span></label>
        <input class="text-input" id="ob-name" type="text" maxlength="40" placeholder="Your name" value="${esc(draftName)}" autocomplete="given-name">
        <small class="field-hint">Only used for your greeting. Change it any time in Settings.</small>
      </div>
      <div class="ob-pillars">
        <div class="ob-pillar"><span class="ob-pillar-icon">${icon('shield')}</span><b>Private by default</b><small>Everything is stored in this browser on your device.</small></div>
        <div class="ob-pillar"><span class="ob-pillar-icon">${icon('cloud')}</span><b>Works offline</b><small>Install it on PC or phone and check in without internet.</small></div>
        <div class="ob-pillar"><span class="ob-pillar-icon">${icon('flame')}</span><b>Streaks that pause</b><small>Rest days never break your flame. A missed day puts it out; one check-in relights it.</small></div>
      </div>`;
  }

  function step1Html() {
    const cards = STARTER_TEMPLATES.map((t) => `<label class="ob-template${selected.has(t.id) ? ' is-selected' : ''}">
      <input type="checkbox" class="ob-template-input" data-template="${t.id}" ${selected.has(t.id) ? 'checked' : ''}>
      ${tileHtml(t, 'md')}
      <span class="ob-template-copy"><b>${esc(t.name)}</b><small>${esc(t.blurb || scheduleLabel(t.schedule, draftWeekValue))}</small></span>
      <span class="ob-template-check">${icon('check')}</span>
    </label>`).join('');
    return `<div class="mini-label">Starter habits</div>
      <h2 class="ob-title">Pick a few small things to begin.</h2>
      <p class="ob-lead">Pick a few to start with. You can edit, pause, or add your own later.</p>
      <div class="ob-template-grid">${cards}</div>
      <div class="ob-selected-line"><b id="ob-selected-count">${selected.size}</b> selected <span>· ${selected.size === 0 ? 'you can add your own later' : 'each starts today, with a minimum version that still counts'}</span></div>`;
  }

  function themePreview(name) {
    const t = THEME_MAP.get(name) || THEME_MAP.get('serika_dark');
    const active = draftThemeValue === name;
    return `<button type="button" class="theme-tile ob-theme-tile${active ? ' is-active' : ''}" data-ob="theme" data-value="${esc(name)}" aria-pressed="${active}"
      style="--tile-bg:${esc(t.bg)};--tile-main:${esc(t.main)};--tile-sub:${esc(t.sub)};--tile-text:${esc(ensureContrast(t.text, t.bg, 4.5))};--tile-sub-alt:${esc(t.subAlt)}">
      <span class="theme-tile-name">${esc(themeDisplayName(name))}</span>
      <span class="theme-bubbles" style="--bubble-bg:${esc(t.bg)};--bubble-main:${esc(t.main)};--bubble-sub:${esc(t.sub)};--bubble-text:${esc(t.text)}" aria-hidden="true"></span>
    </button>`;
  }

  function step2Html() {
    return `<div class="mini-label">Make it yours</div>
      <h2 class="ob-title">A few preferences before your first check-in.</h2>
      <p class="ob-lead">You can change all of these later in Settings.</p>
      <div class="ob-pref-block">
        <div class="field-label">Theme</div>
        <div class="ob-theme-grid" role="group" aria-label="Theme">
          ${QUICK_THEMES.map(themePreview).join('')}
        </div>
        <p class="field-hint">${QUICK_THEMES.length} starter themes here. Browse all ${THEME_MAP.size} themes in the picker after setup.</p>
      </div>
      <div class="ob-pref-block">
        <div class="field-label">Week starts on</div>
        <div class="segmented" role="group" aria-label="Week starts on">
          <button type="button" class="seg-btn${draftWeekValue === 1 ? ' is-active' : ''}" data-ob="weekstart" data-value="1" aria-pressed="${draftWeekValue === 1}">Monday</button>
          <button type="button" class="seg-btn${draftWeekValue === 0 ? ' is-active' : ''}" data-ob="weekstart" data-value="0" aria-pressed="${draftWeekValue === 0}">Sunday</button>
        </div>
      </div>
      <div class="ob-pref-block">
        <div class="switch-row">
          <div class="switch-copy"><b>Browser nudges</b><span>${supported ? 'Work only while DailyTrack is open.' : 'Not supported in this browser.'}</span></div>
          <label class="switch" title="Browser nudges">
            <input type="checkbox" id="ob-notify" ${draftNotifications ? 'checked' : ''} ${!supported ? 'disabled' : ''} aria-label="Browser nudges">
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </label>
        </div>
        <small class="field-hint">You can set reminder times per habit and download calendar (.ics) reminders after setup.</small>
      </div>`;
  }

  function footerHtml() {
    if (step === 0) {
      return `<button type="button" class="btn btn-text" data-ob="skip">Skip setup</button>
        <span class="foot-spacer"></span>
        <button type="button" class="btn btn-primary" data-ob="next">Get started ${icon('arrowRight')}</button>`;
    }
    if (step === 1) {
      return `<button type="button" class="btn btn-ghost" data-ob="back">${icon('arrowLeft')} Back</button>
        <button type="button" class="btn btn-text" data-ob="skip">Skip setup</button>
        <span class="foot-spacer"></span>
        <button type="button" class="btn btn-primary" data-ob="next">Continue ${icon('arrowRight')}</button>`;
    }
    return `<button type="button" class="btn btn-ghost" data-ob="back">${icon('arrowLeft')} Back</button>
      <button type="button" class="btn btn-text" data-ob="skip">Skip setup</button>
      <span class="foot-spacer"></span>
      <button type="button" class="btn btn-primary" data-ob="next">${icon('flame')} Start my glow</button>`;
  }

  let root = null;

  function render() {
    if (!root) return;
    const body = step === 0 ? step0Html() : step === 1 ? step1Html() : step2Html();
    root.innerHTML = `${aside}
      <section class="ob-main" tabindex="-1">
        <div class="ob-progress"><span class="mini-label">Step ${step + 1} of 3</span>${dotsHtml()}</div>
        <div class="ob-step-body">${body}</div>
        <div class="ob-foot">${footerHtml()}</div>
      </section>`;
    const main = root.querySelector('.ob-main');
    main?.focus({ preventScroll: true });
  }

  function readName() {
    const input = root?.querySelector('#ob-name');
    if (input) draftName = input.value.slice(0, 40);
  }

  function setBusy(on) {
    busy = on;
    root?.querySelectorAll('.ob-foot button, .ob-main input, .ob-main button').forEach((el) => {
      if (on) el.setAttribute('disabled', 'disabled');
      else el.removeAttribute('disabled');
    });
    if (on) {
      const btn = root?.querySelector('.ob-foot [data-ob="next"]');
      if (btn) btn.textContent = 'Setting things up…';
    }
  }

  async function finish() {
    if (busy) return;
    readName();
    setBusy(true);
    let notificationsGranted = false;
    let denied = false;
    if (draftNotifications) {
      const res = await enableNotifications();
      notificationsGranted = res.granted;
      denied = !res.granted;
    }
    try {
      const result = await store.completeOnboarding({
        name: draftName,
        theme: draftThemeValue,
        weekStart: draftWeekValue,
        notificationsEnabled: notificationsGranted,
        templateIds: [...selected],
      });
      applyTheme(store.state.settings, { cache: true });
      modalApi?.close('finish');
      if (location.hash !== '#/today') location.hash = '#/today';
      const n = result.habits.length;
      let msg = n > 0
        ? `${n} habit${n === 1 ? '' : 's'} added. Your first check-in lights the flame.`
        : "You're all set. Add a habit whenever you're ready.";
      if (denied) msg += ' Browser notifications were not allowed, you can enable them later in Settings.';
      showToast(msg, { tone: 'success' });
    } catch (err) {
      console.error(err);
      setBusy(false);
      render();
      showToast(err?.message || 'Could not finish setup. Please try again.', { tone: 'error' });
    }
  }

  async function skip() {
    if (busy) return;
    setBusy(true);
    try {
      applyTheme(store.state.settings, { cache: true });
      await store.updateSettings({ onboardingDone: true });
      modalApi?.close('skip');
      if (location.hash !== '#/today') location.hash = '#/today';
      showToast("You're all set. Add a habit whenever you're ready.", { tone: 'success' });
    } catch (err) {
      console.error(err);
      setBusy(false);
      render();
      showToast(err?.message || 'Could not save your choice. Please try again.', { tone: 'error' });
    }
  }

  return openModal({
    html: '<div class="onboarding-card" id="onboarding-root"></div>',
    className: 'modal-onboarding',
    dismissible: false,
    onMount(api) {
      modalApi = api;
      root = api.dialog.querySelector('#onboarding-root');
      root.addEventListener('input', (event) => {
        if (event.target.id === 'ob-name') draftName = event.target.value.slice(0, 40);
      });
      root.addEventListener('change', (event) => {
        const target = event.target;
        if (target.classList?.contains('ob-template-input')) {
          const id = target.dataset.template;
          if (target.checked) selected.add(id);
          else selected.delete(id);
          target.closest('.ob-template')?.classList.toggle('is-selected', target.checked);
          const count = root.querySelector('#ob-selected-count');
          if (count) count.textContent = String(selected.size);
          const line = root.querySelector('.ob-selected-line span');
          if (line) line.textContent = `· ${selected.size === 0 ? 'you can add your own later' : 'each starts today, with a minimum version that still counts'}`;
        } else if (target.id === 'ob-notify') {
          draftNotifications = target.checked;
        }
      });
      root.addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-ob]');
        if (!btn || busy) return;
        const action = btn.dataset.ob;
        if (action === 'next') {
          if (step === 0) {
            readName();
            step = 1;
            render();
          } else if (step === 1) {
            step = 2;
            render();
          } else {
            await finish();
          }
        } else if (action === 'back') {
          if (step > 0) {
            step -= 1;
            render();
          }
        } else if (action === 'skip') {
          await skip();
        } else if (action === 'theme') {
          draftThemeValue = normalizeThemeName(btn.dataset.value);
          draftNotifications = !!root.querySelector('#ob-notify')?.checked;
          applyTheme({ theme: draftThemeValue, autoSwitchTheme: false }, { cache: false });
          render();
        } else if (action === 'weekstart') {
          draftWeekValue = Number(btn.dataset.value);
          draftNotifications = !!root.querySelector('#ob-notify')?.checked;
          render();
        }
      });
      render();
    },
    onClose(reason) {
      if (reason !== 'finish' && reason !== 'skip') {
        applyTheme(store.state.settings, { cache: false });
      }
    },
  });
}
