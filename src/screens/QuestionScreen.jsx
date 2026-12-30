import { Fragment, useEffect, useRef, useState } from 'react';
import { Material, QuestionText } from '../components/Blocks.jsx';
import { CaseSheet } from '../components/CaseSheet.jsx';
import { Choices } from '../components/Choices.jsx';
import { PageLayout, useBack } from '../components/Layout.jsx';
import { PaidLink } from '../components/PaidDialog.jsx';
import { ExplanationCard, ResultBand, RevisedBanner, Statements, TagCard } from '../components/Result.jsx';
import { SaveWarning } from '../components/SaveWarning.jsx';
import { canUseField } from '../core/access.js';
import { ANSWER_NOTE, shortCitation } from '../core/cite.js';
import { questionsOfExam, questionsOfField, questionsOfSubject, questionsOfTopic } from '../core/data.js';
import { wrongQuestions } from '../core/stats.js';
import { findSubject } from '../core/subjects.js';
import { path, redirect } from '../router.js';
import { useApp } from '../state.jsx';

// どの並びで解いているか（題・戻るタブ・問題）。params は URL の「並び」のところ
function findList({ dataset, question, type, topic, savedIds, latest, paid }) {
  const { subject, exam, tag } = question;
  if (tag && (type === 'field' || (type === 'topic' && tag.topics.includes(topic)))) {
    return {
      params: type === 'field' ? ['field'] : ['topic', topic],
      title: type === 'field' ? tag.field : topic,
      back: 'field',
      locked: !canUseField(findSubject(subject), tag.field, paid),
      questions:
        type === 'field'
          ? questionsOfField(dataset, subject, tag.field)
          : questionsOfTopic(dataset, subject, tag.field, topic),
    };
  }
  if (type === 'wrong') {
    // 解き直しの並びは、始めたときのまま変えない（正解すると「まちがえた問題」から外れるため）
    const ids = savedIds ?? wrongQuestions(questionsOfSubject(dataset, subject), latest).map((q) => q.id);
    const questions = ids.map((id) => dataset.byId.get(id)).filter(Boolean);
    return {
      params: ['wrong'],
      title: 'まちがえた問題',
      back: 'record',
      questions: questions.includes(question) ? questions : [question],
    };
  }
  return {
    params: ['exam'],
    title: exam.fullName,
    back: 'year',
    questions: questionsOfExam(dataset, subject, exam.key),
  };
}

export function QuestionScreen({ route }) {
  const { dataset, latest, paid } = useApp();
  const [, id, type, topic] = route.parts;
  const question = dataset.byId.get(id);

  if (!question) {
    return (
      <PageLayout title="問題" back="year">
        <section className="card">
          <h2>問題が見つかりません</h2>
          <p>年度別の一覧から選び直してください。</p>
        </section>
      </PageLayout>
    );
  }

  const list = findList({ dataset, question, type, topic, savedIds: route.state.ids, latest, paid });
  if (list.locked) {
    return (
      <PageLayout title={list.title} back={list.back}>
        <section className="card">
          <h2>有料版で解ける分野です</h2>
          <p>この問題は、年度別からなら無料で解けます。</p>
          <PaidLink />
        </section>
      </PageLayout>
    );
  }
  // 問題が替わるたびに作り直して、選んだ番号と結果を空に戻す
  return <Solve key={question.id} question={question} list={list} />;
}

function Solve({ question, list }) {
  const { addAttempt } = useApp();
  const back = useBack(list.back);
  const [choice, setChoice] = useState(null);
  const [answeredAt, setAnsweredAt] = useState(null);
  const result = useRef(null);
  const answered = answeredAt !== null;

  const index = list.questions.indexOf(question);
  const next = list.questions[index + 1];
  const { exam } = question;
  const [shared, ...headings] = question.cases; // 共通の資料と、その中の小さい見出し（短いので、問題文の上に出す）

  useEffect(() => {
    if (!answered) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    result.current.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  }, [answered]);

  function answer() {
    const at = Date.now();
    setAnsweredAt(at);
    addAttempt({ id: question.id, choice, at });
  }

  function goNext() {
    // 「解答する」を続けて2回押してしまったとき、結果を見ないまま次へ進まないようにする
    if (Date.now() - answeredAt < 500) return;
    if (next) redirect(path('q', next.id, ...list.params));
    else back.go();
  }

  let action = '解答する';
  if (answered) action = next ? '次の問題' : `${back.name}に戻る`;

  return (
    <PageLayout
      title={list.title}
      back={list.back}
      right={`${index + 1} / ${list.questions.length}`}
      bottom={
        <button type="button" className="button" disabled={choice === null} onClick={answered ? goNext : answer}>
          {action}
        </button>
      }
    >
      <p className="question-head">
        {findSubject(question.subject).name}
        {list.params[0] !== 'exam' && `　${exam.fullName}`}　問題{question.no}
      </p>
      <RevisedBanner question={question} />
      {shared && <CaseSheet item={shared} no={question.no} />}
      {headings.map(({ id, text, material }) => (
        <Fragment key={id}>
          <QuestionText text={text} />
          <Material blocks={material} />
        </Fragment>
      ))}
      <QuestionText text={question.text} />
      {question.material && <Material blocks={question.material} />}
      {question.statements && <Statements statements={question.statements} />}
      {question.tail && <Material blocks={question.tail} />}
      <Choices question={question} choice={choice} answered={answered} onChoose={setChoice} />
      {question.after && <Material blocks={question.after} />}

      <div ref={result} role="status">
        {answered && <ResultBand question={question} choice={choice} />}
      </div>
      {answered && (
        <>
          <SaveWarning />
          <ExplanationCard question={question} />
          <TagCard question={question} />
        </>
      )}
      <p className="source">{shortCitation(exam)}</p>
      <p className="source">{ANSWER_NOTE}</p>
    </PageLayout>
  );
}
