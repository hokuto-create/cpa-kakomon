import { useState } from 'react';
import { PaidBadge } from '../components/Badge.jsx';
import { Link } from '../components/Link.jsx';
import { PaidLink } from '../components/PaidDialog.jsx';
import { SaveWarning } from '../components/SaveWarning.jsx';
import { LockIcon } from '../components/icons.jsx';
import { canSeeAnalysis } from '../core/access.js';
import { hasTags, partialNote, questionsOfSubject } from '../core/data.js';
import { isCorrect } from '../core/grade.js';
import { analyze, summarize, wrongQuestions } from '../core/stats.js';
import { STORAGE_NOTE } from '../platform/storage.js';
import { path } from '../router.js';
import { useApp } from '../state.jsx';

const PAGE = 10;
const WEAK_TOPICS = 3;

export function RecordScreen({ subject }) {
  const { dataset, attempts, latest } = useApp();
  const questions = questionsOfSubject(dataset, subject.id);
  const summary = summarize(questions, latest);
  const wrongIds = wrongQuestions(questions, latest).map((question) => question.id);

  // 新しい順。いまのデータにない問題の記録は、出さずに残しておく
  const history = attempts
    .map((attempt) => ({ ...attempt, question: dataset.byId.get(attempt.id) }))
    .filter(({ question }) => question?.subject === subject.id)
    .reverse();

  return (
    <>
      <SaveWarning />
      {history.length === 0 ? (
        <section className="card">
          <h2>まだ記録がありません</h2>
          <p>問題を解くと、ここに正誤が残ります。</p>
          <Link to="/year" className="button">
            年度別から解く
          </Link>
        </section>
      ) : (
        <>
          <Stats {...summary} />
          {wrongIds.length > 0 && (
            <Link to={path('q', wrongIds[0], 'wrong')} state={{ ids: wrongIds }} className="button">
              まちがえた問題を解き直す
            </Link>
          )}
        </>
      )}
      <Analysis subject={subject} />
      {history.length > 0 && <History history={history} />}
      <p className="note">{STORAGE_NOTE}</p>
    </>
  );
}

function Stats({ total, solved, wrong, rate }) {
  return (
    <>
      <dl className="stats">
        <div>
          <dt>解いた問題</dt>
          <dd>
            {solved}
            <span> / {total}問</span>
          </dd>
        </div>
        <div>
          <dt>正答率</dt>
          <dd>
            {rate}
            <span> %</span>
          </dd>
        </div>
        <div>
          <dt>まちがい</dt>
          <dd>
            {wrong}
            <span> 問</span>
          </dd>
        </div>
      </dl>
      <p className="note">同じ問題を何度か解いたときは、最後の解答で数えます。</p>
    </>
  );
}

function Analysis({ subject }) {
  const { dataset, latest, paid } = useApp();
  if (!hasTags(dataset, subject.id)) {
    return (
      <section className="card">
        <h2>苦手分析</h2>
        <p>準備中です。問題に分野を付けると、分野ごとの正答率が出ます。</p>
      </section>
    );
  }
  if (!canSeeAnalysis(paid)) {
    return (
      <section className="card">
        <h2>
          苦手分析
          <LockIcon />
        </h2>
        <p>分野ごとの正答率と、先に復習する論点を出します。</p>
        <PaidLink />
      </section>
    );
  }

  const { fields, weakTopics } = analyze(dataset, subject, latest);
  const empty = fields.every(({ solved }) => solved === 0);
  const note = partialNote(dataset, subject);
  return (
    <section className="card">
      <h2>
        苦手分析
        <PaidBadge />
      </h2>
      {empty ? (
        <p>問題を解くと、分野ごとの正答率と、先に復習する論点が出ます。</p>
      ) : (
        <AnalysisResult fields={fields} weakTopics={weakTopics} />
      )}
      {note && <p className="small">{note}</p>}
    </section>
  );
}

function AnalysisResult({ fields, weakTopics }) {
  return (
    <>
      <table className="meters">
        <caption className="sr-only">分野ごとの正答率（低い順）</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">分野</th>
            <th scope="col">正答率</th>
            <th scope="col">正解した数</th>
          </tr>
        </thead>
        <tbody>
          {fields.map(({ field, rate, correct, solved }) => (
            <tr key={field}>
              <th scope="row">{field.replaceAll('・', '・\u200b')}</th>
              <td className="meter" aria-hidden="true">
                <div>
                  <i style={{ width: `${rate ?? 0}%` }} />
                </div>
              </td>
              <td className="value">
                {rate === null ? (
                  <span>まだ</span>
                ) : (
                  <>
                    {rate}% <span>{`${correct} / ${solved}問`}</span>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>先に復習する論点</h3>
      <p>
        {weakTopics.length === 0
          ? 'まちがえたままの論点はありません。'
          : weakTopics
              .slice(0, WEAK_TOPICS)
              .map(({ topic, field }) => `${topic}（${field}）`)
              .join('、')}
      </p>
    </>
  );
}

function History({ history }) {
  const [count, setCount] = useState(PAGE);
  return (
    <section className="card">
      <h2>最近の解答</h2>
      <ul className="history">
        {history.slice(0, count).map(({ question, choice, at }, index) => {
          const correct = isCorrect(question, choice);
          return (
            <li key={history.length - index}>
              <Link to={path('q', question.id, 'exam')}>
                <time dateTime={new Date(at).toISOString()}>{formatDay(at)}</time>
                <span>
                  {question.exam.fullName}{' '}
                  <span className="nowrap">
                    問題{question.no}
                    {question.revised && (
                      <i className="tag-revised" aria-label="改正あり">
                        改
                      </i>
                    )}
                  </span>
                </span>
                <b className={correct ? 'correct' : 'wrong'} aria-label={correct ? '正解' : '不正解'}>
                  {correct ? '○' : '×'}
                </b>
              </Link>
            </li>
          );
        })}
      </ul>
      {history.length > count && (
        <button type="button" className="button sub" onClick={() => setCount(count + PAGE)}>
          もっと見る
        </button>
      )}
    </section>
  );
}

// 12/25。今年でなければ 2025/12/25
function formatDay(at) {
  const date = new Date(at);
  const day = `${date.getMonth() + 1}/${date.getDate()}`;
  return date.getFullYear() === new Date().getFullYear() ? day : `${date.getFullYear()}/${day}`;
}
