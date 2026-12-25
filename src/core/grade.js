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
