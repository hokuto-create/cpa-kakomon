import { FreeBadge } from '../components/Badge.jsx';
import { Fold, useFold } from '../components/Fold.jsx';
import { Link } from '../components/Link.jsx';
import { PaidLink, useShowPaid } from '../components/PaidDialog.jsx';
import { ChevronIcon, LockIcon } from '../components/icons.jsx';
import { canUseField } from '../core/access.js';
import { fieldsOf, hasTags, partialNote } from '../core/data.js';
import { path } from '../router.js';
import { useApp } from '../state.jsx';

export function FieldScreen({ subject }) {
  const { dataset, paid } = useApp();
  if (!hasTags(dataset, subject.id)) {
    return (
      <section className="card">
        <h2>分野別は準備中です</h2>
        <p>問題にまだ分野を付けていません。年度別から解いてください。</p>
        <Link to="/year" className="button">
          年度別から解く
        </Link>
      </section>
    );
  }

  const fields = fieldsOf(dataset, subject);
  const canUse = ({ field }) => canUseField(subject, field, paid);
  const firstOpen = fields.find(canUse)?.field;
  const someLocked = !fields.every(canUse);
  const note = partialNote(dataset, subject);

  return (
    <>
      {note && <p className="note">{note}</p>}
      {fields.map((item) =>
        canUse(item) ? (
          <FieldCard key={item.field} {...item} subject={subject} openAtFirst={item.field === firstOpen} />
        ) : (
          <LockedField key={item.field} {...item} />
        ),
      )}
      {someLocked && (
        <>
          <p className="note">鍵の付いた分野は、有料版で解けます。</p>
          <PaidLink />
        </>
      )}
    </>
  );
}

function FieldCard({ subject, field, questions, topics, openAtFirst }) {
  const { paid } = useApp();
  const [open, toggle] = useFold(`field:${subject.id}/${field}`, openAtFirst);
  return (
    <div className="card fold-card">
      <button type="button" className="fold-head" aria-expanded={open} onClick={toggle}>
        <strong>{field}</strong>
        {!paid && <FreeBadge />}
        <span className="count">{questions.length}問</span>
        <ChevronIcon />
      </button>
      <Fold open={open}>
        <div className="fold-body">
          <ul className="topics">
            {topics.map(({ topic, questions: list }) => (
              <li key={topic}>
                <Link to={path('q', list[0].id, 'topic', topic)}>
                  {topic}
                  <span className="count">{list.length}問</span>
                  <ChevronIcon />
                </Link>
              </li>
            ))}
          </ul>
          <Link to={path('q', questions[0].id, 'field')} className="button">
            {field}を解く（{questions.length}問）
          </Link>
        </div>
      </Fold>
    </div>
  );
}

function LockedField({ field, questions }) {
  const showPaid = useShowPaid();
  return (
    <button type="button" className="card locked" onClick={showPaid}>
      <LockIcon />
      <strong>{field}</strong>
      <span className="sr-only">有料版で解けます</span>
      <span className="count">{questions.length}問</span>
    </button>
  );
}
