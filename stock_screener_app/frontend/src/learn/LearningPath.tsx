import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, GraduationCap, X } from 'lucide-react';
import { useEscapeClose } from '../data/useEscapeClose';
import AutoTerms from '../glossary/AutoTerms';
import Term from '../glossary/Term';
import { termsById } from '../glossary/terms';
import { loadProfile } from '../onboarding/questions';
import { lessons, stageLabels, suggestedStart, type Lang, type Lesson, type TryAction } from './lessons';
import { answer, doneCount, isDone, useProgress } from './progress';
import './learn.css';

interface Props {
  lang: Lang;
  onClose: () => void;
  onTry: (action: TryAction) => void;
  initialLesson?: string | null;
}

/** Nine short lessons, from "what is a stock" to opening an account, each with a short quiz. */
export default function LearningPath({ lang, onClose, onTry, initialLesson }: Props) {
  const he = lang === 'he';
  const overlayRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEscapeClose(overlayRef, onClose);
  const progress = useProgress();
  const [openId, setOpenId] = useState<string | null>(initialLesson ?? null);
  const lesson = lessons.find(l => l.id === openId) ?? null;

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    titleRef.current?.focus();
  }, [openId]);

  const done = doneCount(progress);
  const suggested = suggestedStart(loadProfile()?.answers);
  const next = lessons.find(l => !isDone(progress, l.id));
  const recommended = suggested && !isDone(progress, suggested) ? suggested : next?.id ?? null;

  return (
    <div className="modal-overlay" ref={overlayRef} onClick={onClose}>
      <div className="modal-content learn-modal" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="learn-title">
        <div className="modal-header">
          <h2 id="learn-title" ref={titleRef} tabIndex={-1}>
            <GraduationCap size={22} />
            {lesson ? lesson.title[lang] : he ? 'מסלול למידה' : 'Learning path'}
          </h2>
          <button className="close-btn" onClick={onClose} aria-label={he ? 'סגירה' : 'Close'}><X size={24} /></button>
        </div>
        <div className="modal-body security-body" ref={bodyRef}>
          {lesson ? (
            <LessonView key={lesson.id} lesson={lesson} lang={lang} onBack={() => setOpenId(null)} onOpen={setOpenId} onTry={onTry} />
          ) : (
            <>
              <div className="learn-progress">
                <div className="learn-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={lessons.length} aria-valuenow={done}>
                  <span style={{ width: `${(done / lessons.length) * 100}%` }} />
                </div>
                <span>{he ? `${done} מתוך ${lessons.length} שיעורים` : `${done} of ${lessons.length} lessons`}</span>
              </div>
              <p className="sc-note">
                {he
                  ? 'כל שיעור לוקח כמה דקות ונגמר בשאלה או שתיים. שיעור מסומן כגמור כשעונים נכון על כל השאלות.'
                  : 'Each lesson takes a few minutes and ends with a question or two. A lesson counts as done when every answer is right.'}
              </p>
              {suggested && recommended === suggested && done === 0 && (
                <p className="profile-note">
                  {he
                    ? 'לפי התשובות בשאלון הפתיחה כדאי להתחיל מהשיעור המסומן. הוא עוסק במה שכדאי לסדר לפני שמשקיעים.'
                    : 'Based on your questionnaire answers, start with the marked lesson. It covers what to sort out before investing.'}
                </p>
              )}
              {([1, 2, 3] as const).map(stage => (
                <section key={stage} className="sc-section">
                  <h3 className="sc-title">{he ? `שלב ${stage}: ` : `Stage ${stage}: `}{stageLabels[stage][lang]}</h3>
                  <ol className="lesson-list">
                    {lessons.filter(l => l.stage === stage).map(l => {
                      const d = isDone(progress, l.id);
                      return (
                        <li key={l.id}>
                          <button type="button" className={`lesson-item ${d ? 'done' : ''} ${l.id === recommended ? 'next' : ''}`} onClick={() => setOpenId(l.id)}>
                            <span className="lesson-check" aria-hidden="true">{d ? <Check size={16} /> : lessons.indexOf(l) + 1}</span>
                            <span className="lesson-title">{l.title[lang]}</span>
                            <span className="lesson-meta">
                              {l.id === recommended && !d && <span className="lesson-next">{he ? 'הבא בתור' : 'Up next'}</span>}
                              {he ? `${l.minutes} דק׳` : `${l.minutes} min`}
                              {d && <span className="visually-hidden">{he ? ', הושלם' : ', done'}</span>}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
              <p className="sc-note">
                {he
                  ? 'המידע כללי ונכתב לצורכי לימוד. הוא לא מתחשב במצב האישי שלך ואינו ייעוץ השקעות.'
                  : 'General information written for learning. It does not consider your personal situation and is not investment advice.'}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Fixed option order that moves the right answer around, so it is not always in the same place. */
function displayOrder(seed: number, correct: number, n: number): number[] {
  const target = seed % n;
  const shift = (correct - target + n) % n;
  return Array.from({ length: n }, (_, i) => (i + shift) % n);
}

function LessonView({ lesson, lang, onBack, onOpen, onTry }: {
  lesson: Lesson; lang: Lang; onBack: () => void; onOpen: (id: string) => void; onTry: (a: TryAction) => void;
}) {
  const he = lang === 'he';
  const progress = useProgress();
  const chosen = progress.answers[lesson.id] ?? [];
  const idx = lessons.indexOf(lesson);
  const next = lessons[idx + 1];
  const done = isDone(progress, lesson.id);
  const BackIcon = he ? ArrowRight : ArrowLeft;
  const NextIcon = he ? ArrowLeft : ArrowRight;

  return (
    <article className="lesson">
      <button type="button" className="link-btn lesson-back" onClick={onBack}>
        <BackIcon size={14} /> {he ? 'לכל השיעורים' : 'All lessons'}
      </button>
      <p className="sc-note">
        {he ? `שיעור ${idx + 1} מתוך ${lessons.length} · ${stageLabels[lesson.stage].he} · ${lesson.minutes} דקות קריאה` : `Lesson ${idx + 1} of ${lessons.length} · ${stageLabels[lesson.stage].en} · ${lesson.minutes} min read`}
      </p>

      <div className="lesson-text">
        {lesson.body[lang].map((p, i) => <p key={i}><AutoTerms text={p} /></p>)}
      </div>

      {lesson.terms.length > 0 && (
        <div className="lesson-terms">
          <span className="fact-label">{he ? 'מושגים בשיעור:' : 'Terms in this lesson:'}</span>
          {lesson.terms.map(id => {
            const t = termsById[id];
            return t ? <Term key={id} id={id}>{t.name[lang]}</Term> : null;
          })}
        </div>
      )}

      {lesson.tryIt && (
        <button type="button" className="mini-btn lesson-try" onClick={() => onTry(lesson.tryIt!)}>
          {he ? 'לנסות באתר: ' : 'Try it: '}{lesson.tryIt.label[lang]}
        </button>
      )}

      <section className="sc-section lesson-quiz">
        <h3 className="sc-title">{he ? 'בדיקה קצרה' : 'Quick check'}</h3>
        {lesson.quiz.map((q, qi) => {
          const pick = chosen[qi] ?? null;
          const answered = pick !== null;
          const right = pick === q.correct;
          return (
            <fieldset key={qi} className="quiz-q">
              <legend>{qi + 1}. {q.q[lang]}</legend>
              <div className="quiz-options">
                {displayOrder(idx * 2 + qi + 1, q.correct, q.options.length).map(oi => ({ o: q.options[oi], oi })).map(({ o, oi }) => (
                  <button
                    key={oi}
                    type="button"
                    className={`quiz-opt ${answered && oi === pick ? (right ? 'right' : 'wrong') : ''} ${answered && right && oi === q.correct ? 'right' : ''}`}
                    aria-pressed={oi === pick}
                    disabled={answered && right}
                    onClick={() => answer(lesson.id, qi, oi)}
                  >
                    {o[lang]}
                  </button>
                ))}
              </div>
              {answered && (
                <p className={`quiz-feedback ${right ? 'right' : 'wrong'}`} role="status">
                  <strong>{right ? (he ? 'נכון. ' : 'Correct. ') : he ? 'לא בדיוק. ' : 'Not quite. '}</strong>
                  {right ? <AutoTerms text={q.explain[lang]} /> : he ? 'נסו תשובה אחרת.' : 'Try another answer.'}
                </p>
              )}
            </fieldset>
          );
        })}
        {done && <p className="quiz-done"><Check size={16} /> {he ? 'השיעור הושלם.' : 'Lesson complete.'}</p>}
      </section>

      <div className="lesson-nav">
        {next ? (
          <button type="button" className="primary-btn" onClick={() => onOpen(next.id)}>
            {he ? `לשיעור הבא: ${next.title.he}` : `Next: ${next.title.en}`} <NextIcon size={16} />
          </button>
        ) : (
          <button type="button" className="primary-btn" onClick={onBack}>{he ? 'חזרה לרשימה' : 'Back to the list'}</button>
        )}
      </div>
    </article>
  );
}
