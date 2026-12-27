import { useEffect, useLayoutEffect } from 'react';
import { PageLayout, TabLayout } from './components/Layout.jsx';
import { Loading } from './components/Loading.jsx';
import { PaidDialogProvider } from './components/PaidDialog.jsx';
import { APP_NAME } from './config.js';
import { findSubject, subjectOf } from './core/subjects.js';
import { useRoute } from './router.js';
import { AboutScreen } from './screens/AboutScreen.jsx';
import { FieldScreen } from './screens/FieldScreen.jsx';
import { QuestionScreen } from './screens/QuestionScreen.jsx';
import { RecordScreen } from './screens/RecordScreen.jsx';
import { YearScreen } from './screens/YearScreen.jsx';
import { useApp } from './state.jsx';

const TAB_SCREENS = { year: YearScreen, field: FieldScreen, record: RecordScreen };

export function App() {
  const route = useRoute();
  const { subjectId, loaded, chooseSubject, loadQuestions } = useApp();
  const [name, id = ''] = route.parts;

  // 解答画面では、その問題の科目。ほかの画面では、選んでいる科目
  const subject = (name === 'q' && subjectOf(id)) || findSubject(subjectId);
  const ready = Object.hasOwn(loaded, subject.id);

  useEffect(() => {
    document.title = `${APP_NAME}｜公認会計士試験 ${subject.name}`;
    chooseSubject(subject.id); // 問題の URL を直接開いたときも、戻った先の科目が合うように
    loadQuestions(subject.id);
  }, [subject, chooseSubject, loadQuestions]);

  // 進んだら上から、戻ったら前に見ていた位置から
  useLayoutEffect(() => {
    window.scrollTo(0, route.state.y ?? 0);
  }, [route, ready]);

  return <PaidDialogProvider>{screenFor({ name, route, subject, ready })}</PaidDialogProvider>;
}

function screenFor({ name, route, subject, ready }) {
  if (name === 'about') return <AboutScreen />;
  if (name === 'q') {
    if (ready) return <QuestionScreen route={route} />;
    return (
      <PageLayout title={subject.name} back="year">
        <Loading subject={subject} />
      </PageLayout>
    );
  }
  const tab = Object.hasOwn(TAB_SCREENS, name) ? name : 'year'; // 知らない名前なら最初の画面
  const Screen = TAB_SCREENS[tab];
  return (
    <TabLayout tab={tab} subject={subject}>
      {ready ? <Screen key={subject.id} subject={subject} /> : <Loading subject={subject} />}
    </TabLayout>
  );
}
