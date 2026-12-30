import { Fold, useFold } from '../components/Fold.jsx';
import { Link } from '../components/Link.jsx';
import { ChevronIcon } from '../components/icons.jsx';
import { yearsOf } from '../core/data.js';
import { statusOf, summarize } from '../core/stats.js';
import { path } from '../router.js';
import { useApp } from '../state.jsx';

const MARKS = { correct: '○', wrong: '×', new: '–' };
const MARK_NAMES = { correct: '正解', wrong: '不正解', new: 'まだ' };

export function YearScreen({ subject }) {
  const { dataset, latest } = useApp();
  const years = yearsOf(dataset, subject.id);

  // 最初に開いておく回：途中の回。なければ一番上の回
  const exams = years.flatMap((year) => year.exams);
  const inProgress = exams.find(({ questions }) => {
    const { solved, total } = summarize(questions, latest);
    return solved > 0 && solved < total;
  });
  const firstOpen = (inProgress ?? exams[0])?.exam.key;

  return years.map(({ year, exams: list }) => (
    <section key={year}>
      <h2 className="group">{year}</h2>
      {list.map(({ exam, questions }) => (
        <ExamCard
          key={exam.key}
          subject={subject}
          exam={exam}
          questions={questions}
          openAtFirst={exam.key === firstOpen}
        />
      ))}
    </section>
  ));
}

function ExamCard({ subject, exam, questions, openAtFirst }) {
  const { latest } = useApp();
  const [open, toggle] = useFold(`exam:${subject.id}/${exam.key}`, openAtFirst);
  const { total, solved, correct } = summarize(questions, latest);
  const next = questions.find((question) => statusOf(question, latest) === 'new');

  let progress = `${total}問`;
  if (solved === total) progress = `${total}問ずみ・正解 ${correct}`;
  else if (solved > 0) progress = `${total}問中 ${solved}問ずみ`;

  let action = 'もう一度解く';
  if (solved === 0) action = '最初から解く';
  else if (next) action = `続きから解く（問題${next.no}）`;

  return (
    <div className="card fold-card">
      <button type="button" className="fold-head" aria-expanded={open} onClick={toggle}>
        <strong>{exam.sessionName}</strong>
        <span className="count">{progress}</span>
        <ChevronIcon />
      </button>
      <Fold open={open}>
        <div className="fold-body">
          <ol className="tiles">
            {questions.map((question) => {
              const status = statusOf(question, latest);
              return (
                <li key={question.id}>
                  <Link
                    to={path('q', question.id, 'exam')}
                    className={question.revised ? `${status} revised` : status}
                    aria-label={`問題${question.no}　${MARK_NAMES[status]}${question.revised ? '　改正あり' : ''}`}
                  >
                    {question.no}
                    <span>{MARKS[status]}</span>
                    {question.revised && (
                      <i className="tile-revised" aria-hidden="true">
                        改
                      </i>
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
          <Link to={path('q', (next ?? questions[0]).id, 'exam')} className="button">
            {action}
          </Link>
        </div>
      </Fold>
    </div>
  );
}
