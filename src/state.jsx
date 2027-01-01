// 画面どうしで共有するもの：選んでいる科目、問題データ、正誤の記録、有料版かどうか
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createRecordStore } from './core/records.js';
import { latestOf } from './core/stats.js';
import { DEFAULT_SUBJECT, findSubject } from './core/subjects.js';
import { loadSubject, makeDataset } from './dataset.js';
import { loadPaid, savePaid } from './platform/purchase.js';
import { readText, writeText } from './platform/storage.js';
import { forgetKey, openSaved, openWith } from './unlock.js';

const SUBJECT_KEY = 'subject';
const store = createRecordStore({ readText, writeText });
const AppContext = createContext(null);

export const useApp = () => useContext(AppContext);

export function AppProvider({ children }) {
  const [subjectId, setSubjectId] = useState(DEFAULT_SUBJECT);
  const [loaded, setLoaded] = useState({}); // 読み込んだ科目の問題（科目の id ごと）
  const [failedId, setFailedId] = useState(null); // 読み込めなかった科目
  const [extra, setExtra] = useState(null); // 合言葉で開いたデータ
  const [attempts, setAttempts] = useState(null); // 読み込むまで null
  const [paid, setPaid] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.allSettled([store.load(), loadPaid(), openSaved(), readText(SUBJECT_KEY)]).then(
      ([records, purchase, opened, chosen]) => {
        if (!active) return;
        setAttempts(records.value ?? []);
        setSaveFailed(records.status === 'rejected');
        setPaid(purchase.value ?? false);
        setExtra(opened.value ?? null);
        if (findSubject(chosen.value)) setSubjectId(chosen.value);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  // 科目を選ぶ。次に開いたときも、その科目から始める
  const chooseSubject = useCallback((id) => {
    setSubjectId(id);
    writeText(SUBJECT_KEY, id).catch(() => {}); // 覚えられない端末では、毎回 DEFAULT_SUBJECT から
  }, []);

  const loadQuestions = useCallback((id) => {
    loadSubject(id).then(
      (data) => setLoaded((all) => (all[id] ? all : { ...all, [id]: data })),
      () => setFailedId(id),
    );
  }, []);

  const dataset = useMemo(() => makeDataset(Object.values(loaded), extra), [loaded, extra]);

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
    const opened = await openWith(pass);
    if (opened) setExtra(opened);
    return opened !== null;
  }, []);

  const relock = useCallback(() => {
    setExtra(null);
    forgetKey().catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      subjectId,
      loaded,
      failedId,
      dataset,
      unlocked: extra !== null,
      attempts,
      latest: latestOf(attempts ?? []),
      paid,
      saveFailed,
      chooseSubject,
      loadQuestions,
      addAttempt,
      switchPaid,
      unlock,
      relock,
    }),
    [subjectId, loaded, failedId, dataset, extra, attempts, paid, saveFailed, chooseSubject, loadQuestions, addAttempt, switchPaid, unlock, relock],
  );

  if (attempts === null) return null;
  return <AppContext value={value}>{children}</AppContext>;
}
