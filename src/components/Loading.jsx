import { useApp } from '../state.jsx';

// 科目の問題を読み込んでいる間と、読み込めなかったとき
export function Loading({ subject }) {
  const { failedId } = useApp();
  if (failedId !== subject.id) {
    return (
      <p className="note" role="status">
        問題を読み込んでいます…
      </p>
    );
  }
  return (
    <section className="card">
      <h2>問題を読み込めませんでした</h2>
      <p>通信を確かめて、ページを開き直してください。</p>
      <button type="button" className="button" onClick={() => location.reload()}>
        開き直す
      </button>
    </section>
  );
}
