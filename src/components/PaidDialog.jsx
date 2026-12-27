import { createContext, useContext, useRef } from 'react';
import { questionsOfSubject } from '../core/data.js';
import { useApp } from '../state.jsx';

const DialogContext = createContext(null);

// 「有料版でできること」の窓を開く
export const useShowPaid = () => useContext(DialogContext);

export function PaidDialogProvider({ children }) {
  const dialog = useRef(null);
  const { dataset, subjectId, switchPaid } = useApp();
  const close = () => dialog.current.close();
  const hasExplanations = questionsOfSubject(dataset, subjectId).some((question) => question.explanation);

  return (
    <DialogContext value={() => dialog.current.showModal()}>
      {children}
      <dialog ref={dialog} className="dialog" aria-labelledby="paid-title" onClick={(event) => event.target === dialog.current && close()}>
        <div className="dialog-in">
          <h2 id="paid-title">有料版でできること</h2>
          <ul>
            <li>すべての分野を、分野別に解く</li>
            <li>解説を読む{!hasExplanations && '（解説は準備中です）'}</li>
            <li>苦手分析（分野ごとの正答率と、先に復習する論点）</li>
          </ul>
          {/* 課金を入れるときは、ここを購入のボタンに替える（platform/purchase.js） */}
          <p className="small">課金の仕組みはまだありません。いまは切り替えだけで、有料版の表示を確かめられます。</p>
          <button
            type="button"
            className="button"
            onClick={() => {
              switchPaid(true);
              close();
            }}
          >
            有料版の表示にする
          </button>
          <button type="button" className="button quiet" onClick={close}>
            閉じる
          </button>
        </div>
      </dialog>
    </DialogContext>
  );
}

export function PaidLink() {
  const showPaid = useShowPaid();
  return (
    <button type="button" className="button sub" onClick={showPaid}>
      有料版でできること
    </button>
  );
}
