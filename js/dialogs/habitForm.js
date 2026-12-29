import { store, normalizeReminder } from '../store.js';
import {
  COLORS, DEFAULT_COLOR, DEFAULT_ICON, ICON_CHOICES, TIME_GROUPS, SCHEDULE_CHOICES,
  TYPE_CHOICES, timeGroup,
} from '../templates.js';
import { orderedWeekdays, weekdayShort, timeToMinutes, normalizeTime } from '../dates.js';
import { normalizeSchedule, scheduleLabel } from '../schedule.js';
import { downloadHabitICS } from '../reminders.js';
import { openModal, icon, showToast } from '../ui.js';
import { bindCloseButtons, setFormError } from './common.js';
import { esc, formatNum } from '../util.js';

function previewMarkup({ name, iconName, color, type, target, unit, schedule, timeOfDay, weekStart }) {
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : DEFAULT_COLOR;
  const safeIcon = iconName || DEFAULT_ICON;
  const targetText = type === 'count'
    ? `${formatNum(target)} ${String(unit || 'times').trim() || 'times'}`
    : type === 'duration' ? `${formatNum(target)} min` : 'Yes / no';
  return `<span class="habit-tile habit-tile--md" style="--habit:${esc(safeColor)}" aria-hidden="true">${icon(safeIcon)}</span>
    <span class="hf-preview-copy">
      <b>${esc(name || 'New habit')}</b>
      <span>${esc(scheduleLabel(schedule, weekStart))} · ${esc(targetText)} · ${esc(timeGroup(timeOfDay).label)}</span>
    </span>`;
}

export function openHabitForm(habitId = null) {
  const existing = habitId ? store.getHabit(habitId) : null;
  if (habitId && !existing) {
    showToast('Habit not found.', { tone: 'error' });
    return null;
  }
  const weekStart = store.state.settings.weekStart ?? 1;
  const today = new Date();
  const nowIso = today.toISOString();
  const draft = existing
    ? {
      name: existing.name,
      icon: existing.icon || DEFAULT_ICON,
      color: existing.color || DEFAULT_COLOR,
      type: existing.type || 'check',
      target: Number(existing.target) || 1,
      unit: existing.unit || '',
      minimum: Number(existing.minimum) || 0,
      schedule: normalizeSchedule(existing.schedule),
      timeOfDay: existing.timeOfDay || 'anytime',
      reminder: normalizeReminder(existing.reminder),
    }
    : {
      name: '',
      icon: DEFAULT_ICON,
      color: DEFAULT_COLOR,
      type: 'check',
      target: 1,
      unit: '',
      minimum: 0,
      schedule: normalizeSchedule({ type: 'daily' }),
      timeOfDay: 'anytime',
      reminder: { enabled: false, time: '09:00' },
    };

  const presetMatch = COLORS.find((c) => c.value.toUpperCase() === String(draft.color).toUpperCase());
  const customActiveInitial = !presetMatch;
  const customColorInitial = /^#[0-9a-fA-F]{6}$/.test(draft.color) ? draft.color : DEFAULT_COLOR;
  const chosenPreset = presetMatch ? presetMatch.value : null;
  const weekdays = orderedWeekdays(weekStart);
  const title = existing ? 'Edit habit' : 'New habit';

  const html = `<div class="modal-card habit-form-card">
    <div class="modal-head">
      <div><div class="mini-label">${existing ? 'Tune it gently' : 'Start something small'}</div><h2>${title}</h2></div>
      <button type="button" class="icon-btn modal-close" data-close aria-label="Close">${icon('x')}</button>
    </div>
    <form id="habit-form" class="habit-form" novalidate>
      <div class="hf-preview" id="hf-preview" aria-live="polite"></div>
      <div class="form-error" id="hf-error" role="alert" hidden></div>
      <div class="form-scroll">
        <section class="form-section">
          <div class="field">
            <label class="field-label" for="hf-name">Habit name</label>
            <input class="text-input" id="hf-name" name="name" type="text" maxlength="60" placeholder="e.g. Read 10 pages" value="${esc(draft.name)}" autocomplete="off" required>
          </div>

          <div class="field">
            <div class="field-label">Pick an icon</div>
            <div class="icon-picker" role="radiogroup" aria-label="Habit icon">
              ${ICON_CHOICES.map((c) => `<label class="icon-choice" title="${esc(c.label)}">
                <input class="choice-input" type="radio" name="icon" value="${c.id}" ${draft.icon === c.id ? 'checked' : ''}>
                <span class="icon-choice-tile">${icon(c.id)}<span class="sr-only">${esc(c.label)}</span></span>
              </label>`).join('')}
            </div>
          </div>

          <div class="field">
            <div class="field-label">Color</div>
            <div class="color-picker-row">
              <div class="color-picker" role="radiogroup" aria-label="Habit color">
                ${COLORS.map((c) => `<label class="color-choice" title="${esc(c.name)}">
                  <input class="choice-input" type="radio" name="color" value="${c.value}" ${chosenPreset === c.value && !customActiveInitial ? 'checked' : ''}>
                  <span class="color-dot" style="background:${c.value}"></span>
                  <span class="sr-only">${esc(c.name)}</span>
                </label>`).join('')}
                <label class="color-choice" title="Custom color">
                  <input class="choice-input" type="radio" name="color" value="__custom__" ${customActiveInitial ? 'checked' : ''}>
                  <span class="color-dot color-dot--custom" id="hf-custom-swatch" style="--custom:${customColorInitial}">${icon('plus')}</span>
                  <span class="sr-only">Custom color</span>
                </label>
              </div>
              <label class="custom-color-label" for="hf-custom-color">
                <input type="color" id="hf-custom-color" class="custom-color-input" value="${customColorInitial}" aria-label="Pick a custom color">
                <span>Custom</span>
              </label>
            </div>
          </div>
        </section>

        <section class="form-section">
          <div class="form-section-title">How do you count it?</div>
          <div class="choice-grid choice-grid--3" role="radiogroup" aria-label="Habit type">
            ${TYPE_CHOICES.map((t) => `<label class="choice-card">
              <input class="choice-input" type="radio" name="type" value="${t.id}" ${draft.type === t.id ? 'checked' : ''}>
              <span class="choice-body"><b>${esc(t.label)}</b><small>${esc(t.hint)}</small></span>
            </label>`).join('')}
          </div>
          <div class="form-grid-2" data-type-only="count duration">
            <div class="field">
              <label class="field-label" for="hf-target">Target</label>
              <div class="input-suffix">
                <input class="text-input" id="hf-target" name="target" type="number" min="0.01" step="any" value="${formatNum(draft.target)}" inputmode="decimal">
                <span class="input-suffix-text" id="hf-target-suffix">${draft.type === 'duration' ? 'min' : esc(draft.unit || 'times')}</span>
              </div>
            </div>
            <div class="field" data-type-only="count">
              <label class="field-label" for="hf-unit">Unit</label>
              <input class="text-input" id="hf-unit" name="unit" type="text" maxlength="20" placeholder="glasses, pages, reps…" value="${esc(draft.type === 'count' ? draft.unit : '')}">
            </div>
            <div class="field field--wide" data-type-only="count duration">
              <label class="field-label" for="hf-minimum">Minimum to keep the flame <span class="optional">(optional)</span></label>
              <div class="input-suffix">
                <input class="text-input" id="hf-minimum" name="minimum" type="number" min="0" step="any" value="${formatNum(draft.minimum)}" inputmode="decimal">
                <span class="input-suffix-text" data-min-suffix>${draft.type === 'duration' ? 'min' : esc(draft.unit || '')}</span>
              </div>
              <small class="field-hint">A smaller version counts as a minimum day and keeps your streak alive. Leave 0 for none.</small>
            </div>
          </div>
          <p class="field-hint" data-type-only="check">${icon('info')} For yes / no habits, any check-in counts. You can still log a <b>minimum day</b> from the day sheet on low-energy days.</p>
        </section>

        <section class="form-section">
          <div class="form-section-title">When does it happen?</div>
          <div class="choice-grid choice-grid--2" role="radiogroup" aria-label="Schedule">
            ${SCHEDULE_CHOICES.map((s) => `<label class="choice-card">
              <input class="choice-input" type="radio" name="scheduleType" value="${s.id}" ${draft.schedule.type === s.id ? 'checked' : ''}>
              <span class="choice-body"><b>${esc(s.label)}</b><small>${esc(s.hint)}</small></span>
            </label>`).join('')}
          </div>
          <div class="field" data-schedule-only="weekdays">
            <div class="field-label">Which days?</div>
            <div class="day-picker">
              ${weekdays.map((d) => `<label class="day-chip">
                <input type="checkbox" name="weekdays" value="${d}" ${draft.schedule.weekdays.includes(d) ? 'checked' : ''}>
                <span>${weekdayShort(d)}</span>
              </label>`).join('')}
            </div>
          </div>
          <div class="form-grid-2" data-schedule-only="timesPerWeek interval">
            <div class="field" data-schedule-only="timesPerWeek">
              <label class="field-label" for="hf-perweek">Times per week</label>
              <input class="text-input" id="hf-perweek" name="perweek" type="number" min="1" max="7" step="1" value="${draft.schedule.timesPerWeek}" inputmode="numeric">
              <small class="field-hint">Flexible: any days count. Streaks are counted in weeks.</small>
            </div>
            <div class="field" data-schedule-only="interval">
              <label class="field-label" for="hf-interval">Every how many days?</label>
              <input class="text-input" id="hf-interval" name="interval" type="number" min="1" max="60" step="1" value="${draft.schedule.intervalDays}" inputmode="numeric">
              <small class="field-hint">Counted from the day you start.</small>
            </div>
          </div>
          <div class="field">
            <div class="field-label">Time of day</div>
            <div class="time-pills" role="radiogroup" aria-label="Time of day">
              ${TIME_GROUPS.map((g) => `<label class="time-pill">
                <input class="choice-input" type="radio" name="timeOfDay" value="${g.id}" ${draft.timeOfDay === g.id ? 'checked' : ''}>
                <span>${icon(g.icon)} ${esc(g.label)}</span>
              </label>`).join('')}
            </div>
          </div>
        </section>

        <section class="form-section">
          <div class="form-section-title">Reminder</div>
          <div class="reminder-row">
            <label class="switch">
              <input type="checkbox" id="hf-reminder-enabled" name="reminderEnabled" ${draft.reminder.enabled ? 'checked' : ''} aria-label="Enable reminder">
              <span class="switch-track"><span class="switch-thumb"></span></span>
            </label>
            <div class="reminder-copy">
              <b>A soft nudge at this time</b>
              <small>Browser nudges work while DailyTrack is open. Add it to your calendar for reminders on phone or PC.</small>
            </div>
            <input class="time-input" id="hf-reminder-time" name="reminderTime" type="time" value="${normalizeTime(draft.reminder.time, '09:00')}" aria-label="Reminder time">
          </div>
          <div class="form-inline-note">
            ${existing
              ? `<button class="btn btn-ghost btn-sm" type="button" id="hf-ics">${icon('calendar')} Calendar (.ics) reminder</button><span class="field-hint" id="hf-ics-hint">Recurring, private and works offline.</span>`
              : `<span class="field-hint">${icon('info')} After saving, you can download a calendar (.ics) reminder from the habit page.</span>`}
          </div>
        </section>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" type="button" data-close>Cancel</button>
        <span class="foot-spacer"></span>
        <button class="btn btn-primary" type="submit" id="hf-save">${existing ? 'Save changes' : 'Create habit'}</button>
      </div>
    </form>
  </div>`;

  let saving = false;
  const api = openModal({
    html,
    className: 'modal-habit',
    onMount(modal) {
      bindCloseButtons(modal);
      const form = modal.dialog.querySelector('#habit-form');
      const preview = modal.dialog.querySelector('#hf-preview');
      const errorEl = modal.dialog.querySelector('#hf-error');
      const nameInput = modal.dialog.querySelector('#hf-name');
      const customColorInput = modal.dialog.querySelector('#hf-custom-color');
      const customSwatch = modal.dialog.querySelector('#hf-custom-swatch');
      const reminderEnabled = modal.dialog.querySelector('#hf-reminder-enabled');
      const reminderTime = modal.dialog.querySelector('#hf-reminder-time');
      const unitInput = modal.dialog.querySelector('#hf-unit');
      const targetSuffix = modal.dialog.querySelector('#hf-target-suffix');
      const minSuffix = modal.dialog.querySelector('[data-min-suffix]');
      const icsBtn = modal.dialog.querySelector('#hf-ics');
      const icsHint = modal.dialog.querySelector('#hf-ics-hint');
      const saveBtn = modal.dialog.querySelector('#hf-save');

      const checked = (name) => form.querySelector(`input[name="${name}"]:checked`)?.value || '';
      const customRadio = () => form.querySelector('input[name="color"][value="__custom__"]');

      function currentColor() {
        if (customRadio()?.checked) return customColorInput.value;
        return checked('color') || '#E06A1F';
      }

      function currentSchedule() {
        const scheduleType = checked('scheduleType') || 'daily';
        const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        return normalizeSchedule({
          type: scheduleType,
          weekdays: [...form.querySelectorAll('input[name="weekdays"]:checked')].map((el) => Number(el.value)),
          timesPerWeek: Number(form.querySelector('input[name="perweek"]').value),
          intervalDays: Number(form.querySelector('input[name="interval"]').value),
        });
      }

      function sync() {
        const type = checked('type') || 'check';
        const scheduleType = checked('scheduleType') || 'daily';
        const customOn = !!customRadio()?.checked;
        const color = customOn ? customColorInput.value : (checked('color') || '#E06A1F');
        customSwatch.style.setProperty('--custom', customColorInput.value);

        form.querySelectorAll('[data-type-only]').forEach((el) => {
          el.hidden = !el.dataset.typeOnly.split(' ').includes(type);
        });
        form.querySelectorAll('[data-schedule-only]').forEach((el) => {
          el.hidden = !el.dataset.scheduleOnly.split(' ').includes(scheduleType);
        });
        const suffix = type === 'duration' ? 'min' : (unitInput.value.trim() || 'times');
        if (targetSuffix) targetSuffix.textContent = suffix;
        if (minSuffix) minSuffix.textContent = type === 'duration' ? 'min' : unitInput.value.trim();
        reminderTime.disabled = !reminderEnabled.checked;

        preview.innerHTML = previewMarkup({
          name: nameInput.value.trim(),
          iconName: checked('icon') || DEFAULT_ICON,
          color,
          type,
          target: Number(form.querySelector('input[name="target"]').value) || (type === 'check' ? 1 : 0),
          unit: unitInput.value.trim(),
          schedule: currentSchedule(),
          timeOfDay: checked('timeOfDay') || 'anytime',
          weekStart,
        });

        if (icsBtn) {
          const disabled = scheduleType === 'timesPerWeek';
          icsBtn.disabled = disabled;
          if (icsHint) icsHint.textContent = disabled ? 'Calendar export works for fixed-day schedules.' : 'Recurring, private and works on phone or PC.';
        }
        setFormError(errorEl, '');
      }

      form.addEventListener('input', (event) => {
        if (event.target === customColorInput) {
          const r = customRadio();
          if (r) r.checked = true;
        }
        if (event.target.matches('input[name="color"]') && event.target.value !== '__custom__') {
          // Selecting a preset turns off the custom option automatically via radio group.
        }
        if (event.target === unitInput) {
          // Unit only applies to count habits; harmless for others.
        }
        sync();
      });
      form.addEventListener('change', sync);

      if (icsBtn) {
        icsBtn.addEventListener('click', async () => {
          if (!existing) return;
          const scheduleType = checked('scheduleType') || 'daily';
          if (scheduleType === 'timesPerWeek') {
            showToast('Calendar (.ics) reminders work for daily, weekday, or interval schedules.', { tone: 'error' });
            return;
          }
          const ok = downloadHabitICS({ ...existing, schedule: currentSchedule(), reminder: { enabled: true, time: normalizeTime(reminderTime.value, '09:00') } });
          if (ok) showToast('Calendar reminder downloaded. Open it to add the recurring event.', { tone: 'success' });
        });
      }

      function collect() {
        const fd = new FormData(form);
        const type = String(fd.get('type') || 'check');
        const scheduleType = String(fd.get('scheduleType') || 'daily');
        const name = String(fd.get('name') || '').trim().replace(/\s+/g, ' ');
        const customOn = !!customRadio()?.checked;
        const color = customOn ? customColorInput.value : String(fd.get('color') || '#E06A1F');
        const rawTarget = fd.get('target');
        const rawMinimum = fd.get('minimum');
        return {
          name,
          icon: String(fd.get('icon') || DEFAULT_ICON),
          color,
          type,
          target: type === 'check' ? 1 : Number(rawTarget),
          unit: type === 'count' ? String(fd.get('unit') || '').trim() : (type === 'duration' ? 'min' : ''),
          minimum: type === 'check' ? 1 : Number(rawMinimum || 0),
          schedule: {
            type: scheduleType,
            weekdays: fd.getAll('weekdays').map(Number),
            timesPerWeek: Number(fd.get('perweek') || 0),
            intervalDays: Number(fd.get('interval') || 0),
          },
          timeOfDay: String(fd.get('timeOfDay') || 'anytime'),
          reminder: {
            enabled: reminderEnabled.checked,
            time: normalizeTime(reminderTime.value, '09:00'),
          },
        };
      }

      function validate(data) {
        if (!data.name) return 'Give your habit a name.';
        const duplicate = store.state.habits.find((h) => !h.archivedAt && h.id !== existing?.id && h.name.trim().toLowerCase() === data.name.toLowerCase());
        if (duplicate) return `You already have an active habit named "${duplicate.name}". Try a different name or edit that one.`;
        if (data.type !== 'check') {
          if (!Number.isFinite(data.target) || data.target <= 0) return 'Target must be a positive number.';
          if (data.target > 100000) return 'That target is a little too big. Keep it under 100,000.';
          if (!Number.isFinite(data.minimum) || data.minimum < 0) return 'Minimum must be zero or more.';
          if (data.minimum > data.target) return 'Minimum cannot be greater than the target.';
        }
        if (data.schedule.type === 'weekdays' && data.schedule.weekdays.length === 0) return 'Pick at least one weekday.';
        if (data.schedule.type === 'timesPerWeek') {
          if (!Number.isInteger(data.schedule.timesPerWeek) || data.schedule.timesPerWeek < 1 || data.schedule.timesPerWeek > 7) {
            return 'Times per week must be a whole number from 1 to 7.';
          }
        }
        if (data.schedule.type === 'interval') {
          if (!Number.isInteger(data.schedule.intervalDays) || data.schedule.intervalDays < 1 || data.schedule.intervalDays > 60) {
            return 'Interval must be a whole number of days from 1 to 60.';
          }
        }
        if (data.reminder.enabled && timeToMinutes(data.reminder.time) == null) return 'Pick a valid reminder time.';
        return '';
      }

      sync();
      nameInput.focus({ preventScroll: true });
      if (existing) nameInput.select();

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (saving) return;
        const data = collect();
        const error = validate(data);
        if (error) {
          setFormError(errorEl, error);
          errorEl.scrollIntoView({ block: 'nearest' });
          return;
        }
        saving = true;
        saveBtn.disabled = true;
        const originalLabel = saveBtn.textContent;
        saveBtn.textContent = 'Saving…';
        try {
          if (existing) {
            await store.updateHabit(existing.id, data);
            api.close('saved');
            showToast(`${data.name} updated.`, { tone: 'success' });
          } else {
            await store.createHabit(data);
            api.close('saved');
            showToast(`${data.name} added. Light your flame whenever you're ready.`, { tone: 'success' });
          }
        } catch (err) {
          saving = false;
          saveBtn.disabled = false;
          saveBtn.textContent = originalLabel;
          setFormError(errorEl, err?.message || 'Could not save your habit. Please try again.');
        }
      });
    },
  });
  return api;
}
