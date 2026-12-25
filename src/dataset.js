// 問題データの読み込み。本試験の問題と出典（data/exam）に、足すデータ（5つ）をつなぐ。
// 足すデータは @data のフォルダのもの。場所は vite.config.js で決まる（ふだんは、中身が空の data/extra）。
// 公開したサイトでは、合言葉を入れると、代わりに data/locked.json の中身を足す（unlock.js）
import extraExams from '@data/exams.json';
import explanations from '@data/explanations.json';
import extraQuestions from '@data/questions.json';
import tags from '@data/tags.json';
import topics from '@data/topics.json';
import exams from '../data/exam/exams.json';
import questions from '../data/exam/questions.json';
import { joinData } from './core/data.js';

export const withExtra = (extra) =>
  joinData({
    exams: [...exams, ...extra.exams],
    questions: [...questions, ...extra.questions],
    tags: extra.tags,
    topicLists: extra.topics,
    explanations: extra.explanations,
  });

export const baseDataset = withExtra({ exams: extraExams, questions: extraQuestions, tags, topics, explanations });
