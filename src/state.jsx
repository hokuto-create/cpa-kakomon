// 画面どうしで共有するもの：正誤の記録と、有料版かどうか
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createRecordStore } from './core/records.js';
import { latestOf } from './core/stats.js';
import { loadPaid, savePaid } from './platform/purchase.js';
import { readText, writeText } from './platform/storage.js';

const store = createRecordStore({ readText, writeText });
const AppContext = createContext(null);

export const useApp = () => useContext(AppContext);

export function AppProvider({ children }) {
  const [attempts, setAttempts] = useState(null); // 読み込むまで null
  const [paid, setPaid] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([store.load(), loadPaid()]).then(([records, purchase]) => {
      if (!active) return;
      setAttempts(records.value ?? []);
      setSaveFailed(records.status === 'rejected');
      setPaid(purchase.value ?? false);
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

  const value = useMemo(
    () => ({ attempts, latest: latestOf(attempts ?? []), paid, saveFailed, addAttempt, switchPaid }),
    [attempts, paid, saveFailed, addAttempt, switchPaid],
  );

  if (attempts === null) return null;
  return <AppContext value={value}>{children}</AppContext>;
}
