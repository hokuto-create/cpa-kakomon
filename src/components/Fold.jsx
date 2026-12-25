import { useState } from 'react';

// 開いている見出しを、画面を行き来しても覚えておく（ページを閉じるまで）
const remembered = new Map();

export function useFold(key, openAtFirst) {
  const [open, setOpen] = useState(() => {
    if (!remembered.has(key)) remembered.set(key, openAtFirst);
    return remembered.get(key);
  });
  function toggle() {
    remembered.set(key, !open);
    setOpen(!open);
  }
  return [open, toggle];
}

// 高さがなめらかに変わる開け閉め。閉じている間は、中のリンクを押せないようにする
export function Fold({ open, children }) {
  return (
    <div className={open ? 'fold open' : 'fold'}>
      <div inert={!open}>{children}</div>
    </div>
  );
}
