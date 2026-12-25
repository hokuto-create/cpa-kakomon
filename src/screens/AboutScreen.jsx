import { Fold, useFold } from '../components/Fold.jsx';
import { PageLayout } from '../components/Layout.jsx';
import { ChevronIcon } from '../components/icons.jsx';
import { EDITOR_NAME } from '../config.js';
import { ANSWER_NOTE, fullCitation } from '../core/cite.js';
import { dataset } from '../dataset.js';
import { useApp } from '../state.jsx';

const officialExams = dataset.exams.filter((exam) => !exam.sample); // 新しい順
const sampleCount = dataset.questions.filter((question) => question.sample).length;
const officialCount = dataset.questions.length - sampleCount;

export function AboutScreen() {
  const { paid, switchPaid } = useApp();
  return (
    <PageLayout title="出典・設定" back="year">
      <section className="card">
        <h2>出典</h2>
        <p>本試験の問題と正解は、公認会計士・監査審査会がウェブサイトで公表したものを、加工して使っています。</p>
        <p>{ANSWER_NOTE}</p>
      </section>
      <SourceList />

      <section className="card">
        <h2>加工した内容</h2>
        <ul>
          <li>問題冊子から文章を取り出し、改行・字の間・数字の全角と半角をそろえました。言い回しは変えていません。</li>
          <li>問題文・肢（ア〜エ）・選択肢を、画面に合わせて分けました。</li>
          <li>分野・論点の分類、解説、法改正についての注意は、このアプリで付けたものです。</li>
          <li>加工した人：{EDITOR_NAME}</li>
        </ul>
        <p>このアプリは、公認会計士・監査審査会が作成・監修したものではありません。</p>
      </section>

      <section className="card">
        <h2>いま入っている問題</h2>
        <p>
          本試験の問題は、{officialExams.at(-1).fullName}から{officialExams[0].fullName}までの、{officialExams.length}回・
          {officialCount}問です。
        </p>
        {sampleCount > 0 && (
          <p>「サンプル」の印の付いた{sampleCount}問は、このアプリのために作った仮の問題です。本試験の問題ではありません。</p>
        )}
      </section>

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

function SourceList() {
  const [open, toggle] = useFold('sources', false);
  return (
    <div className="card fold-card">
      <button type="button" className="fold-head" aria-expanded={open} onClick={toggle}>
        <strong>回ごとの出典</strong>
        <span className="count">{officialExams.length}回</span>
        <ChevronIcon />
      </button>
      <Fold open={open}>
        <div className="fold-body">
          {officialExams.map((exam) => (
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
