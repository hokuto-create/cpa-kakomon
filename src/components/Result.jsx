import { canReadExplanation, canUseField } from '../core/access.js';
import { answerText, isCorrect, isVoid } from '../core/grade.js';
import { findSubject } from '../core/subjects.js';
import { useApp } from '../state.jsx';
import { PaidLink } from './PaidDialog.jsx';
import { LockIcon } from './icons.jsx';

const LETTERS = 'アイウエオカキクケコ';

export function ResultBand({ question, choice }) {
  const correct = isCorrect(question, choice);
  return (
    <div className={correct ? 'result correct' : 'result wrong'}>
      <span className="result-mark" aria-hidden="true">
        {correct ? '○' : '×'}
      </span>
      <div>
        <strong>{isVoid(question) ? '正解なし' : correct ? '正解' : '不正解'}</strong>
        <p>{isVoid(question) ? '全員正解の扱い' : `正解は ${answerText(question)}`}</p>
        {question.note && <p className="small">{question.note}</p>}
      </div>
    </div>
  );
}

// 解説がまだ無い問題は、無料版でも有料版でも「準備中」と出す（中身がないのに有料と出さない）
export function ExplanationCard({ question }) {
  const { paid } = useApp();
  const { explanation } = question;
  const locked = explanation && !canReadExplanation(paid);
  return (
    <section className="card">
      <h2>
        解説
        {locked && <LockIcon />}
      </h2>
      {!explanation && <p>解説は準備中です。</p>}
      {locked && (
        <>
          <p>解説は有料版で読めます。</p>
          <PaidLink />
        </>
      )}
      {explanation && !locked && (
        <>
          <p className="lines">{explanation.text}</p>
          {explanation.statements && <Statements statements={explanation.statements} />}
        </>
      )}
    </section>
  );
}

// 分野・論点。その分野を分野別で解ける人にだけ出す
export function TagCard({ question }) {
  const { paid } = useApp();
  const { tag } = question;
  if (!tag || !canUseField(findSubject(question.subject), tag.field, paid)) return null;
  return (
    <section className="card">
      <h2>分野・論点</h2>
      <p>
        {tag.field} ・ {tag.topics.join('、')}
      </p>
    </section>
  );
}

// 肢ア〜エ。問題文と、肢ごとの解説の両方で使う
export function Statements({ statements }) {
  return (
    <ol className="statements">
      {statements.map((text, index) => (
        <li key={LETTERS[index]}>
          <span className="letter">{LETTERS[index]}</span>
          <span className="lines">{text}</span>
        </li>
      ))}
    </ol>
  );
}
