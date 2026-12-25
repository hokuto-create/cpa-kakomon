// 正誤の判定。answer は「正解として扱う番号」の配列：
//   [2]    ふつうの問題
//   [2, 5] どちらも正解
//   []     正解なし。審査会の扱いに合わせて、どれを選んでも正解にする

export const isVoid = (question) => question.answer.length === 0;

export const isCorrect = (question, choice) => isVoid(question) || question.answer.includes(choice);

// 選択肢が「アイ」のように短いときは中身も添える：2（アウ）
export const isShortChoice = (text) => text.length <= 6;

export function answerText(question) {
  return question.answer
    .map((number) => {
      const text = question.choices[number - 1];
      return isShortChoice(text) ? `${number}（${text}）` : `${number}`;
    })
    .join('または ');
}

export const LETTERS = 'アイウエオカキクケコ'; // 肢の記号

// 肢ごとの○×（○が true）。「アウ」のような組合せを選ぶ問題で、正解の組合せに入っている肢が○。
// 組合せの問題でないときと、正解が1つに決まらないときは null
// （「誤っているものの組合せ」を選ぶ問題は、まだない。足すときは、○×が逆になるので直す）
export function statementMarks({ statements, choices, answer }) {
  const letters = [...LETTERS.slice(0, statements.length)];
  const inPairs = choices.every((choice) => [...choice].every((letter) => letters.includes(letter)));
  if (!inPairs || answer.length !== 1) return null;
  return letters.map((letter) => choices[answer[0] - 1].includes(letter));
}
