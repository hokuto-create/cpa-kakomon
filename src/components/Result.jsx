import { canReadExplanation, canUseField } from '../core/access.js';
import { EXPLANATION_NOTES } from '../core/cite.js';
import { LETTERS, answerText, isCorrect, isVoid, statementMarks } from '../core/grade.js';
import { findSubject } from '../core/subjects.js';
import { useApp } from '../state.jsx';
import { Blocks, RichText } from './Blocks.jsx';
import { PaidLink } from './PaidDialog.jsx';
import { LockIcon } from './icons.jsx';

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
          {explanation.statements && <Statements statements={explanation.statements} marks={statementMarks(question)} />}
          {explanation.text && <p className="lines">{explanation.text}</p>}
          <p className="small">{EXPLANATION_NOTES[question.subject]}</p>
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

// 肢ア〜エ。問題文と、肢ごとの解説の両方で使う。marks（statementMarks）があれば、記号の横に○×を付ける。
// 1つの肢は、文（文字列）か、表の入ったもの（Blocks.jsx の一覧）
export function Statements({ statements, marks }) {
  return (
    <ol className={marks ? 'statements marked' : 'statements'}>
      {statements.map((content, index) => (
        <li key={LETTERS[index]}>
          <span className="letter">
            {LETTERS[index]}
            {marks && <b className={marks[index] ? 'correct' : 'wrong'}>{marks[index] ? '○' : '×'}</b>}
          </span>
          {typeof content === 'string' ? (
            <span className="lines">
              <RichText text={content} />
            </span>
          ) : (
            <div>
              <Blocks blocks={content} />
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
