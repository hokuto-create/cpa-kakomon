import { SampleBadge } from '../components/Badge.jsx';
import { PageLayout } from '../components/Layout.jsx';
import { EDITOR_NAME } from '../config.js';
import { fullCitation } from '../core/cite.js';
import { dataset } from '../dataset.js';
import { useApp } from '../state.jsx';

const officialExams = dataset.exams.filter((exam) => !exam.sample);
const sampleCount = dataset.questions.filter((question) => question.sample).length;

export function AboutScreen() {
  const { paid, switchPaid } = useApp();
  return (
    <PageLayout title="出典・設定" back="year">
      <section className="card">
        <h2>出典</h2>
        <p>本試験の問題と正解は、公認会計士・監査審査会がウェブサイトで公表したものを使います。</p>
        {officialExams.length === 0 ? (
          <>
            <p>本試験の問題は、まだ入っていません。入れたあとは、ここに回ごとの出典が次の形で並びます。</p>
            <p className="cite">
              例：「令和○年公認会計士試験第○回短答式試験の試験問題」（公認会計士・監査審査会）（ページの
              URL）を加工して作成（○年○月○日に利用）
            </p>
          </>
        ) : (
          officialExams.map((exam) => <Citation key={exam.key} exam={exam} />)
        )}
      </section>

      <section className="card">
        <h2>加工した内容</h2>
        <ul>
          <li>改行と、ア〜エの肢の分け方を、画面に合わせました。</li>
          <li>分野・論点の分類と解説は、このアプリで付けたものです。</li>
          <li>加工した人：{EDITOR_NAME || '未定（本試験の問題を入れるときに書きます）'}</li>
        </ul>
        <p>このアプリは、公認会計士・監査審査会が作成・監修したものではありません。</p>
      </section>

      {sampleCount > 0 && (
        <section className="card">
          <h2>
            いま入っている問題
            <SampleBadge />
          </h2>
          <p>
            {officialExams.length === 0 ? `${sampleCount}問すべてが` : `「サンプル」の印の付いた${sampleCount}問は`}
            、このアプリのために作った仮の問題です。本試験の問題ではありません。
          </p>
        </section>
      )}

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
