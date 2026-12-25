import { navigate } from '../router.js';

// 画面へのリンク。ふつうに押すとその場で切り替え、新しいタブで開く操作はブラウザにまかせる
export function Link({ to, state, ...props }) {
  function open(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to, state);
  }
  return <a href={`#${to}`} onClick={open} {...props} />;
}
