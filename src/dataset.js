// 問題データの読み込み。本試験の問題と出典（data/exam）に、足すデータ（5つ）をつなぐ。
// 本試験の問題は大きいので、科目ごとに、開いたときにだけ読み込む。
// 足すデータは @data のフォルダのもの。場所は vite.config.js で決まる（ふだんは、中身が空の data/extra）。
// 公開したサイトでは、合言葉を入れると、代わりに data/locked.json の中身を足す（unlock.js）
import extraExams from '@data/exams.json';
import explanations from '@data/explanations.json';
import extraQuestions from '@data/questions.json';
import tags from '@data/tags.json';
import topics from '@data/topics.json';
import exams from '../data/exam/exams.json';
import { joinData } from './core/data.js';

const FILES = {
  law: () => import('../data/exam/law.json'),
  mgmt: () => import('../data/exam/mgmt.json'),
  audit: () => import('../data/exam/audit.json'),
  fin: () => import('../data/exam/fin.json'),
};

// 1科目分の { questions, cases }。cases は、いくつかの問題に共通の資料（財務会計論だけ）
export const loadSubject = async (id) => (await FILES[id]()).default;

const builtIn = { exams: extraExams, questions: extraQuestions, tags, topics, explanations };

// はじめから分野と解説が入っているか（アプリ版）。入っていれば、合言葉はいらない
export const hasBuiltIn = tags.length > 0;

// loaded は、読み込んだ科目の一覧。extra は、合言葉で開いたデータ
export const makeDataset = (loaded, extra) => {
  const added = extra ?? builtIn;
  return joinData({
    exams: [...exams, ...added.exams],
    questions: [...loaded.flatMap((item) => item.questions), ...added.questions],
    cases: loaded.flatMap((item) => item.cases ?? []),
    tags: added.tags,
    topicLists: added.topics,
    explanations: added.explanations,
  });
};
