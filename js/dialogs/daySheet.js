import { store } from '../data/store.js';
import {
  todayISO, formatDateLong, formatDateMedium, addDays, diffDays,
} from '../core/dates.js';
import {
  scheduleLabel, isPausedOn, isWeeklyFlexible, targetSummary, minimumSummary,
} from '../core/schedule.js';
import { getStreaks, getFlameInfo, isSuccess } from '../core/stats.js';
import { openModal, icon, tileHtml, showToast, flameSvg } from '../ui/ui.js';
import { bindCloseButtons, setFormError } from './common.js';
import { esc, formatNum, roundTo, clamp } from '../core/util.js';

export function openDaySheet(habitId, date) {
  const habit = store.getHabit(habitId);
  if (!habit) {
    showToast('Habit not found.', { tone: 'error' });
    return null;
  }
  const today = todayISO();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
    showToast('That date is not valid.', { tone: 'error' });
    return null;
  }
  if (date > today) {
    showToast('Future days stay locked. Come back on the day.', { tone: 'error' });
    return null;
  }
  if (date < habit.startDate) {
    showToast('That day is before this habit started.', { tone: 'error' });
    return null;
  }

  const weekStart = store.state.settings.weekStart ?? 1;
  const existing = store.getEntry(habitId, date);
  const previous = existing ? { ...existing } : null;
  const isCheck = habit.type === 'check';
  const target = isCheck ? 1 : Math.max(0.01, Number(habit.target) || 1);
  const minimum = isCheck ? 1 : Math.max(0, Number(habit.minimum) || 0);
  const unitLabel = habit.type === 'duration' ? 'min' : (habit.unit || 'times');
  const step = habit.type === 'duration' ? Math.min(5, target) : 1;
  const isToday = date === today;
  const isPast = date < today;
  const paused = isPausedOn(habit, date);
  const archived = !!habit.archivedAt;
  const draftedStatus = ['done', 'minimum', 'skipped'].includes(existing?.status) ? existing.status : null;
  const draft = {
    status: draftedStatus,
    value: Math.max(0, Number(existing?.value) || 0),
    note: existing?.note || '',
  };
  // If a partial count entry is below the minimum, status stays null.
  if (!isCheck && draft.status && draft.status !== 'skipped') {
    if (draft.value >= target) draft.status = 'done';
    else if (minimum > 0 && draft.value >= minimum) draft.status = 'minimum';
    else draft.status = null;
  }
  const streaks = getStreaks(habit, store.entriesFor(habit.id), today, weekStart);
  const flame = getFlameInfo(streaks.current, streaks.unit);

  const doneSmall = isCheck ? 'Counts toward your flame' : (minimumSummary(habit) ? targetSummary(habit) : targetSummary(habit));
  const minSmall = isCheck ? 'A smaller win, still counts' : (minimum > 0 ? `${formatNum(minimum)} ${unitLabel} still counts` : 'Set a minimum in Edit habit');
  const statusDisabled = minimum <= 0 && !isCheck;

  const html = `<div class="modal-card day-card">
    <div class="modal-head day-head">
      <div class="day-head-main">
        ${tileHtml(habit, 'md')}
        <div>
          <div class="mini-label">${esc(formatDateLong(date))}${isToday ? ' · Today' : ''}</div>
          <h2>${esc(habit.name)}</h2>
          <div class="day-head-sub">
            <span>${esc(scheduleLabel(habit.schedule, weekStart))} · ${esc(targetSummary(habit))}</span>
            <span class="day-flame">${flameSvg(flame, { size: 'xs' })} ${streaks.current > 0 ? `${streaks.current} ${streaks.unit}${streaks.current === 1 ? '' : 's'} · ${esc(flame.name)}` : 'Flame is out'}</span>
          </div>
        </div>
      </div>
      <button type="button" class="icon-btn modal-close" data-close aria-label="Close">${icon('x')}</button>
    </div>
    <form id="day-form" class="day-form" novalidate>
      <div class="form-error" id="ds-error" role="alert" hidden></div>
      <div class="day-body">
        ${isPast && !existing ? `<div class="notice notice-warm notice--compact">${icon('clock')} <div>Backfilling an earlier day. New entries are marked as <b>logged late</b>.</div></div>` : ''}
        ${existing?.late ? `<div class="notice notice-soft notice--compact">${icon('clock')} <div>This entry was logged late. That's okay, showing up still counts.</div></div>` : ''}
        ${paused && !existing ? `<div class="notice notice-info notice--compact">${icon('pause')} <div>This habit is paused on this day. Resume it from the habit page to check in.</div></div>` : ''}
        ${archived ? `<div class="notice notice-info notice--compact">${icon('archive')} <div>This habit is archived. You can still read and tidy its history.</div></div>` : ''}

        <div class="day-section">
          <div class="field-label">What happened?</div>
          <div class="status-grid${isCheck ? ' status-grid--check' : ''}" role="group" aria-label="Status for this day">
            <button type="button" class="status-btn status-btn--done" data-status="done">
              ${icon('check')}<span><b>Done</b><small>${esc(doneSmall)}</small></span>
            </button>
            <button type="button" class="status-btn status-btn--minimum" data-status="minimum" ${statusDisabled ? 'disabled title="Add a minimum in Edit habit to use minimum days"' : ''}>
              ${icon('minus')}<span><b>Minimum day</b><small>${esc(minSmall)}</small></span>
            </button>
            <button type="button" class="status-btn status-btn--none" data-status="none">
              ${icon('circle')}<span><b>Not done</b><small>Clear the status for this day</small></span>
            </button>
            <button type="button" class="status-btn status-btn--skip" data-status="skipped">
              ${icon('leaf')}<span><b>Rest / skip</b><small>No streak penalty</small></span>
            </button>
          </div>
        </div>

        ${!isCheck ? `<div class="day-section" id="ds-value-section">
          <div class="field-label-row">
            <label class="field-label" for="ds-value">Amount logged</label>
            <span class="field-hint-inline">Target: ${esc(targetSummary(habit))}${minimum > 0 ? ` · minimum ${formatNum(minimum)} ${esc(unitLabel)}` : ''}</span>
          </div>
          <div class="stepper">
            <button type="button" class="step-btn" data-step="-1" aria-label="Decrease amount">${icon('minus')}</button>
            <div class="stepper-input">
              <input id="ds-value" name="value" type="number" min="0" step="any" inputmode="decimal" value="${formatNum(draft.value)}" aria-label="Amount logged">
              <span>${esc(unitLabel)}</span>
            </div>
            <button type="button" class="step-btn" data-step="1" aria-label="Increase amount">${icon('plus')}</button>
          </div>
          ${habit.type === 'duration' ? `<div class="timer-box" id="ds-timer">
            <div class="timer-display" id="ds-timer-display" aria-label="Elapsed time">00:00</div>
            <button type="button" class="btn btn-ghost btn-sm" id="ds-timer-toggle">${icon('play')} <span>Start timer</span></button>
            <button type="button" class="btn btn-soft btn-sm" id="ds-timer-add" disabled>${icon('plus')} <span>Add elapsed</span></button>
            <span class="timer-hint">Optional stopwatch, or just type minutes above.</span>
          </div>` : ''}
          <div class="day-status-hint" id="ds-hint"></div>
        </div>` : '<div class="day-status-hint" id="ds-hint"></div>'}

        <div class="day-section">
          <div class="field-label-row">
            <label class="field-label" for="ds-note">A note for this day <span class="optional">(optional)</span></label>
            <span class="char-counter"><span id="ds-count">0</span> / 1000</span>
          </div>
          <textarea id="ds-note" name="note" class="text-area" rows="3" maxlength="1000" placeholder="What helped? What got in the way? One line is enough.">${esc(draft.note)}</textarea>
          <div class="field-hint">${icon('lock')} Stored only on this device. You can find it any time in the Journal.</div>
        </div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <span class="foot-spacer"></span>
        <button type="submit" class="btn btn-primary" id="ds-save">Save day</button>
      </div>
    </form>
  </div>`;

  return openModal({
    html,
    className: 'modal-day',
    onMount(api) {
      bindCloseButtons(api);
      const form = api.dialog.querySelector('#day-form');
      const errorEl = api.dialog.querySelector('#ds-error');
      const valueInput = api.dialog.querySelector('#ds-value');
      const hintEl = api.dialog.querySelector('#ds-hint');
      const noteInput = api.dialog.querySelector('#ds-note');
      const countEl = api.dialog.querySelector('#ds-count');
      const statusButtons = [...api.dialog.querySelectorAll('[data-status]')];
      const saveBtn = api.dialog.querySelector('#ds-save');
      let saving = false;

      function computeStatusFromValue(value) {
        if (value >= target) return 'done';
        if (minimum > 0 && value >= minimum) return 'minimum';
        return null;
      }

      function hintText() {
        if (draft.status === 'done') return 'Done, this keeps your flame alive.';
        if (draft.status === 'minimum') return 'Minimum day, still counts toward your streak and flame.';
        if (draft.status === 'skipped') return 'Rest day, neutral. It will not add to or break your streak.';
        if (!isCheck && draft.status == null && draft.value > 0) {
          const pct = Math.round(clamp(draft.value / target, 0, 1) * 100);
          return `Partial: ${formatNum(draft.value)} of ${formatNum(target)} ${unitLabel} (${pct}%). Not counted as done yet${minimum > 0 ? `, reach the minimum of ${formatNum(minimum)} to keep your flame.` : '.'}`;
        }
        return isCheck ? 'Not marked as done for this day.' : 'Nothing logged for this day yet.';
      }

      function sync({ rewriteValue = false } = {}) {
        statusButtons.forEach((btn) => {
          const key = btn.dataset.status;
          let active = false;
          if (key === 'none') active = !draft.status && (isCheck || draft.value <= 0);
          else active = draft.status === key && (key !== 'skipped' || true);
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        if (valueInput) {
          if (rewriteValue) valueInput.value = formatNum(draft.value);
        }
        if (hintEl) hintEl.textContent = hintText();
        if (countEl) countEl.textContent = String(draft.note.length);
      }

      statusButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          const s = btn.dataset.status;
          if (s === 'none') {
            draft.status = null;
            draft.value = 0;
          } else if (s === 'done') {
            draft.status = 'done';
            draft.value = isCheck ? 1 : target;
          } else if (s === 'minimum') {
            draft.status = 'minimum';
            draft.value = isCheck ? 1 : minimum;
          } else if (s === 'skipped') {
            draft.status = 'skipped';
            draft.value = 0;
          }
          setFormError(errorEl, '');
          sync({ rewriteValue: true });
        });
      });

      if (valueInput) {
        valueInput.addEventListener('input', () => {
          let v = Number(valueInput.value);
          if (!Number.isFinite(v) || v < 0) v = 0;
          draft.value = roundTo(clamp(v, 0, 1000000), 2);
          draft.status = computeStatusFromValue(draft.value);
          setFormError(errorEl, '');
          sync();
        });
        api.dialog.querySelectorAll('[data-step]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const dir = Number(btn.dataset.step) || 0;
            let next = roundTo(Math.max(0, draft.value + dir * step), 2);
            if (next > 1000000) next = 1000000;
            draft.value = next;
            draft.status = computeStatusFromValue(next);
            setFormError(errorEl, '');
            sync({ rewriteValue: true });
          });
        });
      }

      // Optional stopwatch for duration habits.
      const timerBox = api.dialog.querySelector('#ds-timer');
      const timerDisplay = api.dialog.querySelector('#ds-timer-display');
      const timerToggle = api.dialog.querySelector('#ds-timer-toggle');
      const timerAdd = api.dialog.querySelector('#ds-timer-add');
      let timerRunning = false;
      let timerStartedAt = 0;
      let timerAccum = 0;
      let timerInterval = null;
      const timerTotalMs = () => timerAccum + (timerRunning ? Date.now() - timerStartedAt : 0);
      const formatClock = (ms) => {
        const secs = Math.floor(ms / 1000);
        return `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
      };
      function stopTimerTicker() {
        if (timerInterval) {
          clearInterval(timerInterval);
          timerInterval = null;
        }
      }
      function syncTimerUi() {
        if (!timerBox) return;
        const ms = timerTotalMs();
        const mins = ms > 0 ? Math.max(1, Math.round(ms / 60000)) : 0;
        timerDisplay.textContent = formatClock(ms);
        timerToggle.innerHTML = `${icon(timerRunning ? 'pause' : 'play')} <span>${timerRunning ? 'Pause timer' : (ms > 0 ? 'Resume timer' : 'Start timer')}</span>`;
        timerAdd.disabled = ms <= 0;
        timerAdd.innerHTML = `${icon('plus')} <span>${mins > 0 ? `Add ${mins} min` : 'Add elapsed'}</span>`;
      }
      if (timerBox) {
        stopTimerTicker();
        timerRunning = false;
        timerAccum = 0;
        syncTimerUi();
        timerToggle.addEventListener('click', () => {
          if (timerRunning) {
            timerAccum += Date.now() - timerStartedAt;
            timerRunning = false;
            stopTimerTicker();
          } else {
            timerRunning = true;
            timerStartedAt = Date.now();
            timerInterval = setInterval(() => {
              if (!timerDisplay.isConnected) {
                stopTimerTicker();
                timerRunning = false;
                return;
              }
              syncTimerUi();
            }, 1000);
          }
          syncTimerUi();
        });
        timerAdd.addEventListener('click', () => {
          const ms = timerTotalMs();
          if (ms <= 0) return;
          const mins = Math.max(1, Math.round(ms / 60000));
          timerRunning = false;
          stopTimerTicker();
          timerAccum = 0;
          const next = roundTo(Math.min(1000000, draft.value + mins), 2);
          draft.value = next;
          draft.status = computeStatusFromValue(next);
          if (valueInput) valueInput.value = formatNum(next);
          setFormError(errorEl, '');
          sync();
          syncTimerUi();
        });
        api.dialog.addEventListener('close', () => {
          stopTimerTicker();
          timerRunning = false;
        });
      }

      noteInput.addEventListener('input', () => {
        draft.note = noteInput.value;
        sync();
      });

      sync({ rewriteValue: true });
      const focusTarget = api.dialog.querySelector('.status-btn.is-active') || api.dialog.querySelector('.status-btn:not([disabled])');
      focusTarget?.focus({ preventScroll: true });

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (saving) return;
        const note = draft.note.replace(/\s+$/, '');
        let status = draft.status;
        let value = draft.value;
        if (isCheck) {
          value = status === 'done' || status === 'minimum' ? 1 : 0;
        }
        if (status === 'skipped') value = 0;
        else if (habit.type === 'duration' && timerBox) {
          const elapsedMs = timerTotalMs();
          if (elapsedMs > 0) {
            const extra = Math.max(1, Math.round(elapsedMs / 60000));
            value = roundTo(Math.min(1000000, value + extra), 2);
            const fromValue = computeStatusFromValue(value);
            if (fromValue) status = fromValue;
          }
        }
        if (!isCheck && status === 'done' && value < target) status = computeStatusFromValue(value);
        if (!isCheck && value > 1000000) {
          setFormError(errorEl, 'That amount is too large. Keep it under 1,000,000.');
          return;
        }
        saving = true;
        saveBtn.disabled = true;
        const original = saveBtn.textContent;
        saveBtn.textContent = 'Saving…';
        try {
          await store.saveEntry(habit.id, date, { status, value, note });
          api.close('saved');
          const cleared = !status && !note.trim() && !(value > 0);
          showToast(cleared ? `Entry cleared for ${formatDateMedium(date)}.` : `Saved, ${formatDateMedium(date)}.`, {
            actionLabel: 'Undo',
            onAction: async () => {
              await store.replaceEntry(habit.id, date, previous);
              showToast('Change undone.', { tone: 'success' });
            },
          });
        } catch (err) {
          saving = false;
          saveBtn.disabled = false;
          saveBtn.textContent = original;
          setFormError(errorEl, err?.message || 'Could not save this day. Please try again.');
        }
      });
    },
  });
}
