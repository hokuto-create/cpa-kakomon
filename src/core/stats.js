import { isCorrect, isVoid } from './grade.js';
import { fieldsOf } from './data.js';

// 記録は { id, choice, at } を解いた順に並べたもの。
// 正誤は保存せず、いまの正解と照らして毎回求める（正解の入力を直したとき、過去の記録も正しくなる）。

// 問題ごとの、最後の解答
export function latestOf(attempts) {
  const latest = new Map();
  for (const attempt of attempts) latest.set(attempt.id, attempt);
  return latest;
}

// その問題の今の状態：'correct'・'wrong'・'new'（まだ解いていない）
export function statusOf(question, latest) {
  const attempt = latest.get(question.id);
  if (!attempt) return 'new';
  return isCorrect(question, attempt.choice) ? 'correct' : 'wrong';
}

export function summarize(questions, latest) {
  const count = { correct: 0, wrong: 0, new: 0 };
  for (const question of questions) count[statusOf(question, latest)] += 1;
  const solved = count.correct + count.wrong;
  return {
    total: questions.length,
    solved,
    correct: count.correct,
    wrong: count.wrong,
    rate: solved === 0 ? null : Math.round((count.correct / solved) * 100),
  };
}

export const wrongQuestions = (questions, latest) => questions.filter((q) => statusOf(q, latest) === 'wrong');

// 苦手分析。「正解なし」の問題は、どれを選んでも正解になり力を測れないので数えない
export function analyze(data, subject, latest) {
  const fields = fieldsOf(data, subject).map(({ field, questions, topics }) => ({
    field,
    ...summarize(questions.filter((q) => !isVoid(q)), latest),
    topics: topics.map(({ topic, questions: list }) => ({
      field,
      topic,
      ...summarize(list.filter((q) => !isVoid(q)), latest),
    })),
  }));

  // 正答率の低い順。まだ解いていない分野は後ろ（元の並びのまま）
  const byWeakness = (a, b) =>
    (a.rate === null) - (b.rate === null) || (a.rate ?? 0) - (b.rate ?? 0) || b.wrong - a.wrong;

  return {
    fields: fields.filter((f) => f.total > 0).sort(byWeakness),
    weakTopics: fields.flatMap((f) => f.topics).filter((t) => t.wrong > 0).sort(byWeakness),
  };
}
