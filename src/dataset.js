// 問題データの読み込み。本試験の問題と出典（data/exam）に、@data のフォルダの5つのファイルを足す。
// @data の場所は vite.config.js で決まる（ふだんは、中身が空の data/extra）
import extraExams from '@data/exams.json';
import explanations from '@data/explanations.json';
import extraQuestions from '@data/questions.json';
import tags from '@data/tags.json';
import topicLists from '@data/topics.json';
import exams from '../data/exam/exams.json';
import questions from '../data/exam/questions.json';
import { joinData } from './core/data.js';

export const dataset = joinData({
  exams: [...exams, ...extraExams],
  questions: [...questions, ...extraQuestions],
  tags,
  explanations,
  topicLists,
});
