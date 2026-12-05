import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleCheck, ClipboardList, Compass, Globe, OctagonAlert, TriangleAlert, X } from 'lucide-react';
import {
  type Answers,
  type Lang,
  type StoredProfile,
  SKIP_KEY,
  evaluate,
  profileText,
  questions,
  readinessText,
  saveProfile,
  sectionLabels,
} from './questions';
import './onboarding.css';
import AutoTerms from '../glossary/AutoTerms';

interface Props {
  lang: Lang;
  onToggleLang: () => void;
  // An existing profile opens straight on its results screen.
  existing?: StoredProfile | null;
  onDone: (profile: StoredProfile | null) => void;
}

const ui = {
  he: {
    introTitle: 'לפני שמתחילים: כמה שאלות קצרות',
    introBody:
      'שמונה שאלות, בערך שתי דקות. הן בודקות אם הבסיס הכלכלי שלך מוכן להשקעה בבורסה, ועד כמה ירידות בשוק יהיו נוחות לך. בסוף מקבלים סיכום והסבר במילים פשוטות.',
    introPrivacy: 'התשובות נשמרות רק בדפדפן הזה ולא נשלחות לשום מקום.',
    start: 'בואו נתחיל',
    skip: 'דילוג בינתיים',
    question: 'שאלה',
    of: 'מתוך',
    why: 'למה זה חשוב?',
    next: 'הבא',
    back: 'חזרה',
    finish: 'לתוצאות',
    resultTitle: 'הסיכום שלך',
    profileLabel: 'פרופיל סיכון',
    badYear: 'איך נראית שנה רעה',
    learn: 'מה כדאי ללמוד',
    notesTitle: 'נקודות לתשומת לב',
    nextTitle: 'צעדים הבאים',
    profileAfter: 'הפרופיל הזה רלוונטי אחרי שהצעדים למעלה יושלמו.',
    disclaimer:
      'המידע כאן כללי ולימודי. הוא אינו ייעוץ השקעות ואינו מותאם לנתונים ולצרכים של אדם מסוים. לפני החלטה כדאי להתייעץ עם יועץ השקעות בעל רישיון מרשות ניירות ערך.',
    toDashboard: 'למסך הראשי',
    retake: 'למלא מחדש',
    close: 'סגירה',
    langToggle: 'EN',
    dialogLabel: 'שאלון היכרות למשקיע',
  },
  en: {
    introTitle: 'Before you start: a few short questions',
    introBody:
      'Eight questions, about two minutes. They check whether your finances are ready for investing, and how comfortable you would be with market drops. At the end you get a plain-language summary.',
    introPrivacy: 'Your answers stay in this browser and are not sent anywhere.',
    start: "Let's start",
    skip: 'Skip for now',
    question: 'Question',
    of: 'of',
    why: 'Why does this matter?',
    next: 'Next',
    back: 'Back',
    finish: 'See results',
    resultTitle: 'Your summary',
    profileLabel: 'Risk profile',
    badYear: 'What a bad year looks like',
    learn: 'Worth learning about',
    notesTitle: 'Points to note',
    nextTitle: 'Next steps',
    profileAfter: 'This profile becomes relevant once the steps above are done.',
    disclaimer:
      'This is general, educational information. It is not investment advice and is not tailored to any individual. Before deciding, consider consulting an investment adviser licensed by the Israel Securities Authority.',
    toDashboard: 'Go to dashboard',
    retake: 'Retake',
    close: 'Close',
    langToggle: 'HE',
    dialogLabel: 'Investor onboarding questionnaire',
  },
};

const RESULT_STEP = questions.length + 1;

export default function Onboarding({ lang, onToggleLang, existing, onDone }: Props) {
  const t = ui[lang];
  const rtl = lang === 'he';
  // step 0 = intro, 1..N = questions, N+1 = result
  const [step, setStep] = useState(existing ? RESULT_STEP : 0);
  const [answers, setAnswers] = useState<Answers>(existing?.answers ?? {});
  const [saved, setSaved] = useState<StoredProfile | null>(existing ?? null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const question = step >= 1 && step <= questions.length ? questions[step - 1] : null;
  const evaluation = useMemo(() => (step === RESULT_STEP ? evaluate(answers) : null), [step, answers]);

  // Move focus to the new heading on every step so screen readers announce it.
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const close = () => {
    if (saved) {
      onDone(saved);
    } else {
      localStorage.setItem(SKIP_KEY, '1');
      onDone(null);
    }
  };

  // Escape closes the dialog (skip on intro/questions, done on results).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const goNext = () => {
    if (step === questions.length) {
      const ev = evaluate(answers);
      setSaved(saveProfile(answers, ev));
    }
    setStep(s => Math.min(s + 1, RESULT_STEP));
  };

  const goBack = () => setStep(s => Math.max(s - 1, 0));

  const restart = () => {
    setAnswers({});
    setSaved(null);
    setStep(1);
  };

  const NextIcon = rtl ? ArrowLeft : ArrowRight;
  const BackIcon = rtl ? ArrowRight : ArrowLeft;

  return (
    <div className="onb-overlay" dir={rtl ? 'rtl' : 'ltr'}>
      <div className="onb-dialog" role="dialog" aria-modal="true" aria-label={t.dialogLabel}>
        <div className="onb-topbar">
          <button type="button" className="onb-icon-btn" onClick={onToggleLang} aria-label="Language">
            <Globe size={16} /> <span>{t.langToggle}</span>
          </button>
          <button type="button" className="onb-icon-btn" onClick={close} aria-label={t.close}>
            <X size={18} />
          </button>
        </div>

        {question && (
          <div
            className="onb-progress"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={questions.length}
            aria-valuenow={step}
            aria-label={`${t.question} ${step} ${t.of} ${questions.length}`}
          >
            <div className="onb-progress-fill" style={{ width: `${(step / questions.length) * 100}%` }} />
          </div>
        )}

        <div className="onb-body" key={step}>
          {step === 0 && (
            <div className="onb-intro">
              <div className="onb-intro-icon" aria-hidden="true">
                <ClipboardList size={36} />
              </div>
              <h2 ref={headingRef} tabIndex={-1} className="onb-title">
                {t.introTitle}
              </h2>
              <p className="onb-text">{t.introBody}</p>
              <p className="onb-small">{t.introPrivacy}</p>
              <div className="onb-actions">
                <button type="button" className="onb-btn primary" onClick={() => setStep(1)}>
                  {t.start} <NextIcon size={18} />
                </button>
                <button type="button" className="onb-btn ghost" onClick={close}>
                  {t.skip}
                </button>
              </div>
            </div>
          )}

          {question && (
            <form
              className="onb-question"
              onSubmit={e => {
                e.preventDefault();
                if (answers[question.id]) goNext();
              }}
            >
              <div className="onb-meta">
                <span className="onb-section">{sectionLabels[question.section][lang]}</span>
                <span className="onb-count">
                  {t.question} {step} {t.of} {questions.length}
                </span>
              </div>
              <fieldset className="onb-fieldset">
                <legend className="onb-legend">
                  <h2 ref={headingRef} tabIndex={-1} className="onb-title">
                    {question.title[lang]}
                  </h2>
                </legend>
                <div className="onb-options">
                  {question.options.map(opt => {
                    const checked = answers[question.id] === opt.value;
                    return (
                      <label key={opt.value} className={`onb-option ${checked ? 'checked' : ''}`}>
                        <input
                          type="radio"
                          name={question.id}
                          value={opt.value}
                          checked={checked}
                          onChange={() => setAnswers(prev => ({ ...prev, [question.id]: opt.value }))}
                        />
                        <span className="onb-radio" aria-hidden="true" />
                        <span>{opt.label[lang]}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <details className="onb-why">
                <summary>{t.why}</summary>
                <p><AutoTerms text={question.why[lang]} /></p>
              </details>
              <div className="onb-actions spread">
                <button type="button" className="onb-btn ghost" onClick={goBack}>
                  <BackIcon size={18} /> {t.back}
                </button>
                <button type="submit" className="onb-btn primary" disabled={!answers[question.id]}>
                  {step === questions.length ? t.finish : t.next} <NextIcon size={18} />
                </button>
              </div>
            </form>
          )}

          {evaluation && (
            <div className="onb-result">
              <h2 ref={headingRef} tabIndex={-1} className="onb-title">
                {t.resultTitle}
              </h2>

              <div className={`onb-readiness ${evaluation.readiness}`}>
                <div className="onb-readiness-icon" aria-hidden="true">
                  {evaluation.readiness === 'ready' && <CircleCheck size={28} />}
                  {evaluation.readiness === 'caution' && <TriangleAlert size={28} />}
                  {evaluation.readiness === 'notYet' && <OctagonAlert size={28} />}
                </div>
                <div>
                  <h3>{readinessText[evaluation.readiness].title[lang]}</h3>
                  <p>{readinessText[evaluation.readiness].body[lang]}</p>
                </div>
              </div>

              {evaluation.notes.length > 0 && (
                <section className="onb-block">
                  <h3 className="onb-block-title">{t.notesTitle}</h3>
                  <ul className="onb-notes">
                    {evaluation.notes.map((n, i) => (
                      <li key={i} className={`onb-note ${n.severity}`}>
                        <AutoTerms text={n.text[lang]} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className={`onb-profile ${evaluation.readiness === 'notYet' ? 'muted' : ''}`}>
                <div className="onb-profile-head">
                  <Compass size={20} aria-hidden="true" />
                  <span className="onb-profile-label">{t.profileLabel}:</span>
                  <strong className="onb-profile-name">{profileText[evaluation.profile].name[lang]}</strong>
                </div>
                <div className="onb-scale" aria-hidden="true">
                  {(['conservative', 'balanced', 'growth'] as const).map(p => (
                    <div key={p} className={`onb-scale-seg ${p === evaluation.profile ? 'active' : ''}`}>
                      {profileText[p].name[lang]}
                    </div>
                  ))}
                </div>
                <p className="onb-text"><AutoTerms text={profileText[evaluation.profile].desc[lang]} /></p>
                <div className="onb-profile-grid">
                  <div className="onb-card">
                    <h4>{t.badYear}</h4>
                    <p><AutoTerms text={profileText[evaluation.profile].badYear[lang]} /></p>
                  </div>
                  <div className="onb-card">
                    <h4>{t.learn}</h4>
                    <p><AutoTerms text={profileText[evaluation.profile].learn[lang]} /></p>
                  </div>
                </div>
                {evaluation.readiness === 'notYet' && <p className="onb-small">{t.profileAfter}</p>}
              </section>

              {evaluation.nextSteps.length > 0 && (
                <section className="onb-block">
                  <h3 className="onb-block-title">{t.nextTitle}</h3>
                  <ol className="onb-steps">
                    {evaluation.nextSteps.map((s, i) => (
                      <li key={i}><AutoTerms text={s[lang]} /></li>
                    ))}
                  </ol>
                </section>
              )}

              <p className="onb-disclaimer">{t.disclaimer}</p>

              <div className="onb-actions spread">
                <button type="button" className="onb-btn ghost" onClick={restart}>
                  {t.retake}
                </button>
                <button type="button" className="onb-btn primary" onClick={close}>
                  {t.toDashboard} <NextIcon size={18} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
