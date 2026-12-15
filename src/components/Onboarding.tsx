import { useState } from 'preact/hooks';
import '../styles/modules.css';
import { Modal } from './ui';
import { Icon } from './Icon';
import { saveProfile, loadProfile, profile } from '../lib/profile';

const BANDS = [5.5, 6, 6.5, 7, 7.5, 8, 8.5];
const SKILLS: [string, string][] = [['reading', 'Reading'], ['listening', 'Listening'], ['writing', 'Writing'], ['speaking', 'Speaking']];

/** First run: target band, exam date, weakest skill. Twenty seconds, skippable. */
export function Onboarding() {
  const [step, setStep] = useState(0), [band, setBand] = useState(profile.value?.target_band || 7), [date, setDate] = useState(''), [weak, setWeak] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const done = async (skip = false) => {
    setBusy(true);
    await saveProfile(skip ? { onboarded: true } : { target_band: band, exam_date: date || null, weakest_skill: weak, onboarded: true }).catch(() => {});
    await loadProfile();
  };
  const min = new Date().toISOString().slice(0, 10);
  return <Modal label="Set up your desk" onClose={() => done(true)} class="onb">
    <div class="mhead">
      <div class="stepdots" aria-hidden="true">{[0, 1, 2].map(i => <i key={i} class={i <= step ? 'on' : ''} />)}</div>
      <p class="eyebrow pen">Set up · {step + 1} of 3</p>
      <h2>{step === 0 ? 'What band are you aiming for?' : step === 1 ? 'When is your exam?' : 'Which skill worries you most?'}</h2>
    </div>
    <div class="mbody">
      {step === 0 && <div class="bands" role="group" aria-label="Target band">{BANDS.map(b => <button key={b} aria-pressed={band === b} onClick={() => setBand(b)}>{b.toFixed(1)}</button>)}</div>}
      {step === 1 && <div class="field"><label for="ed">Exam date (optional)</label><input id="ed" type="date" min={min} value={date} onInput={e => setDate(e.currentTarget.value)} />
        <span class="small muted">We count down and switch from foundation work to drills to full mocks as it gets closer.</span></div>}
      {step === 2 && <div class="opts" role="group" aria-label="Weakest skill">{SKILLS.map(([k, l]) => <button key={k} aria-pressed={weak === k} onClick={() => setWeak(k)}><Icon name={k} />{l}</button>)}</div>}
      <div class="row" style="margin-top:20px;justify-content:space-between;align-items:center">
        <button class="link small" onClick={() => done(true)} disabled={busy}>Skip for now</button>
        <div class="row">
          {step > 0 && <button class="btn ghost" onClick={() => setStep(step - 1)}>Back</button>}
          {step < 2 ? <button class="btn" onClick={() => setStep(step + 1)}>Next</button> : <button class="btn pen" disabled={busy} onClick={() => done()}>{busy ? 'Setting up…' : 'Build my desk'}</button>}
        </div>
      </div>
    </div>
  </Modal>;
}
