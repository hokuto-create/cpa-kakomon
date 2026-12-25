// 正誤の記録の読み書き。どこに保存するかは platform/storage.js にまかせる。
// 形：{ version: 1, attempts: [{ id, choice, at }] }（解いた順。at は時刻のミリ秒）

const KEY = 'records';
const VERSION = 1;

function parse(text) {
  const stored = JSON.parse(text);
  if (stored?.version !== VERSION || !Array.isArray(stored.attempts)) throw new Error('知らない形の記録');
  return stored.attempts;
}

export function createRecordStore({ readText, writeText }) {
  let queue = Promise.resolve();

  async function load() {
    const text = await readText(KEY);
    if (text === null) return [];
    try {
      return parse(text);
    } catch {
      // 読めない記録も消さない。別の名前で残してから、空で始める
      const backup = `${KEY}-unreadable`;
      if ((await readText(backup)) === null) await writeText(backup, text);
      return [];
    }
  }

  // 書く前に読み直して足す（別のタブで解いた記録を消さないため）。続けて呼ばれても1つずつ書く
  function append(attempt) {
    const task = queue.then(async () => {
      const attempts = [...(await load()), attempt];
      await writeText(KEY, JSON.stringify({ version: VERSION, attempts }));
      return attempts;
    });
    queue = task.catch(() => {}); // 1回失敗しても、次の記録は試す
    return task;
  }

  return { load, append };
}
