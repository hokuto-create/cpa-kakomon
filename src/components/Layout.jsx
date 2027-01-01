import { useState } from 'react';
import { APP_NAME } from '../config.js';
import { SUBJECTS } from '../core/subjects.js';
import { goBack, useRoute } from '../router.js';
import { useApp } from '../state.jsx';
import { Link } from './Link.jsx';
import { CalendarIcon, ChartIcon, ChevronIcon, ListIcon } from './icons.jsx';

const TABS = [
  { id: 'year', name: '年度別', icon: CalendarIcon },
  { id: 'field', name: '分野別', icon: ListIcon },
  { id: 'record', name: '記録', icon: ChartIcon },
];

// 3つのタブの画面（年度別・分野別・記録）
export function TabLayout({ tab, subject, children }) {
  const { name } = TABS.find(({ id }) => id === tab);
  const [dir, setDir] = useState(0); // 最後に科目を押して切り替えた向き（右の科目なら 1、左なら -1）。押すまでは 0
  return (
    <div className="screen">
      <header className="cover">
        <div className="wrap">
          <div className="cover-row">
            <span>{APP_NAME}</span>
            <Link to="/about" className="pill">
              出典・設定
            </Link>
          </div>
          <h1>
            {/* 科目を押して切り替えたときだけ、切り替えた向きからふわっと出る（web確認問題と同じ） */}
            <span
              key={subject.id}
              className={dir ? 'title-in' : undefined}
              style={dir ? { '--sw-dx': `${dir * 14}px` } : undefined}
            >
              {subject.name}
            </span>
            <span className="sr-only">　{name}</span>
          </h1>
          <SubjectSwitch current={subject} onMove={setDir} />
        </div>
      </header>
      <main className="wrap main">{children}</main>
      {/* 金の線（.ind）が、選んだ画面へヌルッと滑る */}
      <nav
        className="tabs"
        aria-label="画面の切り替え"
        style={{ '--at': TABS.findIndex(({ id }) => id === tab) }}
      >
        <span className="ind" aria-hidden="true" />
        {TABS.map(({ id, name, icon: Icon }) => (
          <Link key={id} to={`/${id}`} aria-current={id === tab ? 'page' : undefined}>
            <Icon />
            {name}
          </Link>
        ))}
      </nav>
    </div>
  );
}

// 科目の切り替え。金の下地（.ind）が、選んだ科目へヌルッと滑る（web確認問題と同じ）。
// 滑らせるのは押したときだけ（開いたときに、覚えていた科目へ移るところは動かさない）
function SubjectSwitch({ current, onMove }) {
  const { chooseSubject } = useApp();
  const [moved, setMoved] = useState(false);
  return (
    <div
      className={moved ? 'subjects moved' : 'subjects'}
      role="group"
      aria-label="科目の切り替え"
      style={{ '--at': SUBJECTS.indexOf(current) }}
    >
      <span className="ind" aria-hidden="true" />
      {SUBJECTS.map((subject) => (
        <button
          key={subject.id}
          type="button"
          aria-label={subject.name}
          aria-pressed={subject === current}
          onClick={() => {
            if (subject === current) return;
            setMoved(true);
            onMove(Math.sign(SUBJECTS.indexOf(subject) - SUBJECTS.indexOf(current)));
            chooseSubject(subject.id);
          }}
        >
          {subject.short}
        </button>
      ))}
    </div>
  );
}

// 「戻る」の名前と動き。来た画面の名前を出す。URL を直接開いたときは、fallback の画面へ
export function useBack(fallback) {
  const { state } = useRoute();
  const { id, name } = TABS.find((tab) => tab.id === state.from) ?? TABS.find((tab) => tab.id === fallback);
  return { name, go: () => goBack(`/${id}`) };
}

// 上に「戻る」のある画面（解答画面・出典と設定）。back は、URL を直接開いたときに戻るタブ
export function PageLayout({ title, back, right, bottom, children }) {
  const { name, go } = useBack(back);
  return (
    <div className="screen">
      <header className="bar">
        <div className="wrap bar-row">
          <button type="button" className="back" onClick={go}>
            <ChevronIcon />
            {name}
          </button>
          <h1>{title}</h1>
          <span className="bar-right">{right}</span>
        </div>
      </header>
      <main className="wrap main">{children}</main>
      {bottom && (
        <div className="bottom">
          <div className="wrap">{bottom}</div>
        </div>
      )}
    </div>
  );
}
