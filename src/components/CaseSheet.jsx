import { useEffect, useRef } from 'react';
import { closeSheet, openSheet, useRoute } from '../router.js';
import { Material, QuestionText } from './Blocks.jsx';
import { ChevronIcon } from './icons.jsx';

// 読んでいた位置を、次の問題に進んでも覚えておく（ページを閉じるまで）
const positions = new Map();

// いくつかの問題に共通の資料（財務会計論の総合問題）。長いので、問題に重ねて出し、問題とすぐ行き来できるようにする
export function CaseSheet({ item, no }) {
  const dialog = useRef(null);
  const body = useRef(null);
  const open = useRoute().state.sheet === true;
  const range = `問題${item.from}〜${item.to}`;

  useEffect(() => {
    if (open && !dialog.current.open) {
      dialog.current.showModal();
      body.current.scrollTop = positions.get(item.id) ?? 0;
    }
    if (!open) dialog.current.close();
  }, [open, item.id]);

  return (
    <>
      <button type="button" className="button sub case-button" onClick={openSheet}>
        {range}に共通の資料を見る
        <ChevronIcon />
      </button>
      <dialog
        ref={dialog}
        className="sheet"
        aria-label={`${range}に共通の資料`}
        onCancel={(event) => {
          event.preventDefault(); // 閉じるのは「戻る」にそろえる
          closeSheet();
        }}
      >
        <header className="bar">
          <div className="wrap bar-row">
            <button type="button" className="back" onClick={closeSheet}>
              <ChevronIcon />
              問題{no}
            </button>
            <h2>共通の資料</h2>
            <span className="bar-right">{range}</span>
          </div>
        </header>
        <div ref={body} className="sheet-body" onScroll={() => open && positions.set(item.id, body.current.scrollTop)}>
          <div className="wrap">
            <QuestionText text={item.text} />
            <Material blocks={item.material} />
          </div>
        </div>
      </dialog>
    </>
  );
}
