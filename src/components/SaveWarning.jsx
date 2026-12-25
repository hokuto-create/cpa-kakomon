import { useApp } from '../state.jsx';

export function SaveWarning() {
  const { saveFailed } = useApp();
  if (!saveFailed) return null;
  return (
    <p className="warning" role="alert">
      記録をこの端末に保存できません。プライベートブラウズを切るか、端末の空きを増やしてください。このまま閉じると、いま解いた分の記録は残りません。
    </p>
  );
}
