import { useState } from 'react';
import { Fold, useFold } from '../components/Fold.jsx';
import { PageLayout } from '../components/Layout.jsx';
import { ChevronIcon } from '../components/icons.jsx';
import { EDITOR_NAME } from '../config.js';
import { ANSWER_NOTE, fullCitation } from '../core/cite.js';
import { hasTags } from '../core/data.js';
import { useApp } from '../state.jsx';

export function AboutScreen() {
  const { dataset, unlocked, paid, switchPaid } = useApp();
  const { exams, questions } = dataset; // exams は新しい順
  return (
    <PageLayout title="出典・設定" back="year">
      <section className="card">
        <h2>出典</h2>
        <p>本試験の問題と正解は、公認会計士・監査審査会がウェブサイトで公表したものを、加工して使っています。</p>
        <p>{ANSWER_NOTE}</p>
      </section>
      <SourceList exams={exams} />

      <section className="card">
        <h2>加工した内容</h2>
        <ul>
          <li>問題冊子から文章を取り出し、改行・字の間・数字の全角と半角をそろえました。言い回しは変えていません。</li>
          <li>平成30年 第Ⅰ回 問題18の肢エは、審査会が試験のあとに公表した修正（平成29年12月11日）のとおりに直しました。</li>
          <li>問題文・肢（ア〜エ）・選択肢を、画面に合わせて分けました。</li>
          <li>分野・論点の分類、解説、法改正についての注意は、このアプリで付けたものです。</li>
          <li>加工した人：{EDITOR_NAME}</li>
        </ul>
        <p>このアプリは、公認会計士・監査審査会が作成・監修したものではありません。</p>
      </section>

      <section className="card">
        <h2>いま入っている問題</h2>
        <p>
          本試験の問題は、{exams.at(-1).fullName}から{exams[0].fullName}までの、{exams.length}回・{questions.length}問です。
        </p>
      </section>

      {/* 分野の入ったデータで作るアプリ版には、合言葉はいらない */}
      {(unlocked || !hasTags(dataset)) && <Passphrase />}

      {/* 課金を入れるときは、この切り替えを外す（platform/purchase.js） */}
      <label className="card switch">
        <span>
          <strong>有料版の表示にする</strong>
          <small>開発用。課金ができるまでの代わりです。</small>
        </span>
        <input type="checkbox" role="switch" checked={paid} onChange={(event) => switchPaid(event.target.checked)} />
      </label>
    </PageLayout>
  );
}

const PASS_NOTES = {
  first: 'この端末で覚えるので、入れるのは1回だけです。',
  checking: '確かめています…',
  wrong: '合言葉が違います。',
  failed: '開けませんでした。通信を確かめて、ページを開き直してください。古い端末では、開けないことがあります。',
};

// 公開していないデータ（分野・解説など）を、合言葉を入れた端末でだけ使えるようにする
function Passphrase() {
  const { unlocked, paid, unlock, relock } = useApp();
  const [note, setNote] = useState('first');

  async function submit(event) {
    event.preventDefault();
    const pass = new FormData(event.currentTarget).get('pass');
    setNote('checking');
    try {
      setNote((await unlock(pass)) ? 'first' : 'wrong');
    } catch {
      setNote('failed');
    }
  }

  if (unlocked) {
    return (
      <section className="card">
        <h2>合言葉</h2>
        <p role="status">
          この端末では開いています。
          {paid
            ? '解説・分野別・苦手分析が使えます。'
            : '分野別が使えます。解説・苦手分析と、鍵の付いた分野は、下の「有料版の表示にする」をオンにすると使えます。'}
        </p>
        <button type="button" className="button sub" onClick={relock}>
          この端末で閉じる
        </button>
      </section>
    );
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2>合言葉</h2>
      <p>準備中の解説・分野別・苦手分析は、合言葉を入れた端末でだけ、先に使えます。</p>
      <input
        type="text"
        name="pass"
        aria-label="合言葉"
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        required
      />
      <p className={`small ${note}`} role="status">
        {PASS_NOTES[note]}
      </p>
      <button className="button">開く</button>
    </form>
  );
}

function SourceList({ exams }) {
  const [open, toggle] = useFold('sources', false);
  return (
    <div className="card fold-card">
      <button type="button" className="fold-head" aria-expanded={open} onClick={toggle}>
        <strong>回ごとの出典</strong>
        <span className="count">{exams.length}回</span>
        <ChevronIcon />
      </button>
      <Fold open={open}>
        <div className="fold-body">
          {exams.map((exam) => (
            <Citation key={exam.key} exam={exam} />
          ))}
        </div>
      </Fold>
    </div>
  );
}

function Citation({ exam }) {
  const { sources, suffix } = fullCitation(exam);
  return (
    <p className="cite">
      {sources.map(({ label, url }, index) => (
        <span key={url}>
          {index > 0 && '、'}
          {label}（<a href={url}>{url}</a>）
        </span>
      ))}
      {suffix}
    </p>
  );
}
