import { store } from '../store.js';
import { todayISO, formatDateLong } from '../dates.js';
import { openModal, icon, showToast } from '../ui.js';
import { bindCloseButtons } from './common.js';
import { esc, debounce } from '../util.js';

const MOOD_LABELS = ['Low', 'Rough', 'Okay', 'Good', 'Great'];
const ENERGY_LABELS = ['Empty', 'Low', 'Medium', 'Good', 'High'];

function scaleButtons(scale, label, labels, current) {
  return `<div class="scale-row" role="group" aria-label="${esc(label)}">
    ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="scale-btn${current === n ? ' is-active' : ''}" data-scale="${scale}" data-value="${n}" aria-pressed="${current === n}" title="${esc(`${n}, ${labels[n - 1]}`)}" aria-label="${esc(`${label} ${n} of 5, ${labels[n - 1]}`)}">${n}</button>`).join('')}
  </div>
  <div class="scale-legend"><span>${esc(labels[0])}</span><span>${esc(labels[4])}</span></div>`;
}

export function openDailyNote(date = todayISO()) {
  const today = todayISO();
  const existing = store.getJournal(date) || null;
  const draft = {
    text: existing?.text || '',
    mood: existing?.mood || null,
    energy: existing?.energy || null,
  };
  let dirty = false;
  const isToday = date === today;
  let title = isToday ? 'A line for today' : 'A reflection';
  let dateLine = formatDateLong(date);
  if (date.slice(0, 4) !== today.slice(0, 4)) dateLine += ` ${date.slice(0, 4)}`;

  const html = `<div class="modal-card note-modal-card">
    <div class="modal-head">
      <div class="note-modal-title">
        <span class="journal-tile journal-tile--daily">${icon('pen')}</span>
        <div><div class="mini-label">${esc(dateLine)}</div><h2>${title}</h2></div>
      </div>
      <button type="button" class="icon-btn modal-close" data-close aria-label="Close">${icon('x')}</button>
    </div>
    <div class="note-modal-body">
      <label class="sr-only" for="dn-text">Reflection</label>
      <textarea id="dn-text" class="note-textarea" rows="5" maxlength="2000" placeholder="How did today feel? What helped, what got in the way? One line is enough.">${esc(draft.text)}</textarea>
      <div class="note-scales">
        <div class="scale-block">
          <div class="scale-head"><span class="field-label">Mood</span><span class="scale-caption">${draft.mood ? esc(MOOD_LABELS[draft.mood - 1]) : 'Optional'}</span></div>
          <div id="dn-mood">${scaleButtons('mood', 'Mood', MOOD_LABELS, draft.mood)}</div>
        </div>
        <div class="scale-block">
          <div class="scale-head"><span class="field-label">Energy</span><span class="scale-caption">${draft.energy ? esc(ENERGY_LABELS[draft.energy - 1]) : 'Optional'}</span></div>
          <div id="dn-energy">${scaleButtons('energy', 'Energy', ENERGY_LABELS, draft.energy)}</div>
        </div>
      </div>
      <p class="note-privacy-hint">${icon('lock')} Autosaves on this device. No account, no cloud, no audience, just you.</p>
    </div>
    <div class="modal-foot">
      <span class="note-save-status" id="dn-status" role="status">${existing ? 'Saved on this device' : 'Autosaves as you type'}</span>
      <span class="foot-spacer"></span>
      <button type="button" class="btn btn-primary" data-close id="dn-done">Done</button>
    </div>
  </div>`;

  return openModal({
    html,
    className: 'modal-note',
    onMount(api) {
      bindCloseButtons(api);
      const textarea = api.dialog.querySelector('#dn-text');
      const statusEl = api.dialog.querySelector('#dn-status');
      const moodWrap = api.dialog.querySelector('#dn-mood');
      const energyWrap = api.dialog.querySelector('#dn-energy');

      function setStatus(text) {
        if (statusEl.isConnected) statusEl.textContent = text;
      }

      async function saveNow() {
        if (!dirty) return;
        dirty = false;
        setStatus('Saving…');
        try {
          await store.saveJournal(date, { text: draft.text, mood: draft.mood, energy: draft.energy });
          const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date());
          if (statusEl.isConnected) statusEl.innerHTML = `${icon('cloud')} Saved locally · ${esc(time)}`;
        } catch (err) {
          dirty = true;
          setStatus('Could not save, keep this open and try again');
          showToast(err?.message || 'Could not save the reflection.', { tone: 'error' });
        }
      }

      const debouncedSave = debounce(saveNow, 380);

      function markDirty() {
        dirty = true;
        setStatus('Saving…');
        debouncedSave();
      }

      function updateScaleDom(scale, value) {
        const wrap = scale === 'mood' ? moodWrap : energyWrap;
        wrap.querySelectorAll('.scale-btn').forEach((b) => {
          const active = Number(b.dataset.value) === value;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const caption = wrap.closest('.scale-block')?.querySelector('.scale-caption');
        if (caption) {
          const labels = scale === 'mood' ? MOOD_LABELS : ENERGY_LABELS;
          caption.textContent = value ? labels[value - 1] : 'Optional';
        }
      }

      [moodWrap, energyWrap].forEach((wrap) => {
        if (!wrap) return;
        wrap.addEventListener('click', (event) => {
          const btn = event.target.closest('.scale-btn');
          if (!btn) return;
          const scale = btn.dataset.scale;
          const value = Number(btn.dataset.value);
          const next = draft[scale] === value ? null : value;
          draft[scale] = next;
          updateScaleDom(scale, next);
          markDirty();
        });
      });

      textarea.addEventListener('input', () => {
        draft.text = textarea.value;
        markDirty();
      });
      textarea.focus({ preventScroll: true });
      if (existing?.text) {
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      }

      api.dialog.addEventListener('close', () => {
        if (dirty) {
          debouncedSave.cancel();
          saveNow();
        }
      });
    },
  });
}
