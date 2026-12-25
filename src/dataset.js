// 問題データの読み込み。@data の場所は vite.config.js で決まる（ふだんは data/sample）
import exams from '@data/exams.json';
import explanations from '@data/explanations.json';
import questions from '@data/questions.json';
import tags from '@data/tags.json';
import { joinData } from './core/data.js';

export const dataset = joinData({ exams, questions, tags, explanations });
