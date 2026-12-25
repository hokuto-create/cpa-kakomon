import { useEffect, useLayoutEffect } from 'react';
import { TabLayout } from './components/Layout.jsx';
import { PaidDialogProvider } from './components/PaidDialog.jsx';
import { APP_NAME } from './config.js';
import { SUBJECTS } from './core/subjects.js';
import { useRoute } from './router.js';
import { AboutScreen } from './screens/AboutScreen.jsx';
import { FieldScreen } from './screens/FieldScreen.jsx';
import { QuestionScreen } from './screens/QuestionScreen.jsx';
import { RecordScreen } from './screens/RecordScreen.jsx';
import { YearScreen } from './screens/YearScreen.jsx';

const TAB_SCREENS = { year: YearScreen, field: FieldScreen, record: RecordScreen };

// いまは企業法だけ。科目が増えたら、ここを選べるようにする
const subject = SUBJECTS[0];

export function App() {
  const route = useRoute();
  const [name] = route.parts;

  useEffect(() => {
    document.title = `${APP_NAME}｜公認会計士試験 ${subject.name}`;
  }, []);

  // 進んだら上から、戻ったら前に見ていた位置から
  useLayoutEffect(() => {
    window.scrollTo(0, route.state.y ?? 0);
  }, [route]);

  return <PaidDialogProvider>{screenFor(name, route)}</PaidDialogProvider>;
}

function screenFor(name, route) {
  if (name === 'q') return <QuestionScreen route={route} />;
  if (name === 'about') return <AboutScreen />;
  const tab = Object.hasOwn(TAB_SCREENS, name) ? name : 'year'; // 知らない名前なら最初の画面
  const Screen = TAB_SCREENS[tab];
  return (
    <TabLayout tab={tab} subject={subject}>
      <Screen subject={subject} />
    </TabLayout>
  );
}
