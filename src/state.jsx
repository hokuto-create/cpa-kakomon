// 画面どうしで共有するもの：問題データ、正誤の記録、有料版かどうか
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createRecordStore } from './core/records.js';
import { latestOf } from './core/stats.js';
import { baseDataset, withExtra } from './dataset.js';
import { loadPaid, savePaid } from './platform/purchase.js';
import { readText, writeText } from './platform/storage.js';
import { forgetKey, openSaved, openWith } from './unlock.js';

const store = createRecordStore({ readText, writeText });
const AppContext = createContext(null);

export const useApp = () => useContext(AppContext);

export function AppProvider({ children }) {
  const [dataset, setDataset] = useState(baseDataset);
  const [attempts, setAttempts] = useState(null); // 読み込むまで null
  const [paid, setPaid] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([store.load(), loadPaid(), openSaved()]).then(([records, purchase, extra]) => {
      if (!active) return;
      setAttempts(records.value ?? []);
      setSaveFailed(records.status === 'rejected');
      setPaid(purchase.value ?? false);
      if (extra.value) setDataset(withExtra(extra.value));
    });
    return () => {
      active = false;
    };
  }, []);

  // 画面にはすぐ出して、保存は後ろで行う。保存できなければ知らせる（SaveWarning）
  const addAttempt = useCallback((attempt) => {
    setAttempts((list) => [...list, attempt]);
    store.append(attempt).then(
      () => setSaveFailed(false),
      () => setSaveFailed(true),
    );
  }, []);

  const switchPaid = useCallback((on) => {
    setPaid(on);
    savePaid(on).catch(() => {}); // 開発用のスイッチなので、保存できなくても困らない
  }, []);

  // 合言葉で開く。開けたら true、合言葉が違えば false
  const unlock = useCallback(async (pass) => {
    const extra = await openWith(pass);
    if (extra) setDataset(withExtra(extra));
    return extra !== null;
  }, []);

  const relock = useCallback(() => {
    setDataset(baseDataset);
    forgetKey().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      dataset,
      unlocked: dataset !== baseDataset,
      attempts,
      latest: latestOf(attempts ?? []),
      paid,
      saveFailed,
      addAttempt,
      switchPaid,
      unlock,
      relock,
    }),
    [dataset, attempts, paid, saveFailed, addAttempt, switchPaid, unlock, relock],
  );

  if (attempts === null) return null;
  return <AppContext value={value}>{children}</AppContext>;
}
