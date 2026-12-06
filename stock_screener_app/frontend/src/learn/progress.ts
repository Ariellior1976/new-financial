// Learning progress, kept in this browser and shared with the account's other devices (account/sync.ts).
import { useSyncExternalStore } from 'react';
import { lessons } from './lessons';

export interface Progress {
  /** Chosen option per question, per lesson. */
  answers: Record<string, (number | null)[]>;
}

const KEY = 'alpha-learning-progress';
let current: Progress | null = null;
const listeners = new Set<() => void>();

function read(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (p && typeof p.answers === 'object') return p as Progress;
  } catch {
    /* ignore broken data */
  }
  return { answers: {} };
}

export function getProgress(): Progress {
  if (current === null) current = read();
  return current;
}

function save(p: Progress) {
  current = p;
  localStorage.setItem(KEY, JSON.stringify(p));
  listeners.forEach(l => l());
}

/** Replace the whole progress (used by account sync). */
export function replaceProgress(p: Progress) {
  save(p);
}

export function answer(lessonId: string, qIndex: number, option: number | null) {
  const p = getProgress();
  const n = lessons.find(l => l.id === lessonId)?.quiz.length ?? 0;
  const list = [...(p.answers[lessonId] ?? Array(n).fill(null))];
  list[qIndex] = option;
  save({ ...p, answers: { ...p.answers, [lessonId]: list } });
}

export function resetLesson(lessonId: string) {
  const p = getProgress();
  const answers = { ...p.answers };
  delete answers[lessonId];
  save({ ...p, answers });
}

/** A lesson is done when every question has been answered correctly. */
export function isDone(p: Progress, lessonId: string): boolean {
  const l = lessons.find(x => x.id === lessonId);
  const a = p.answers[lessonId];
  return !!l && !!a && l.quiz.every((q, i) => a[i] === q.correct);
}

export function doneCount(p: Progress) {
  return lessons.filter(l => isDone(p, l.id)).length;
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    l => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getProgress,
    getProgress,
  );
}
