import { isCorrect, isShortChoice } from '../core/grade.js';

// 選択肢。答えたあとは、正解に○、まちがえて選んだものに×を付ける
export function Choices({ question, choice, answered, onChoose }) {
  const short = question.choices.every(isShortChoice);

  function markOf(number) {
    if (!answered) return null;
    if (question.answer.includes(number)) return 'correct';
    if (number !== choice) return null;
    return isCorrect(question, choice) ? 'correct' : 'wrong'; // 正解なしの問題は、選んだものを○にする
  }

  return (
    <fieldset className={short ? 'choices short' : 'choices'} disabled={answered}>
      <legend className="sr-only">選択肢</legend>
      {question.choices.map((text, index) => {
        const number = index + 1;
        const mark = markOf(number);
        return (
          <label key={number} className={mark ?? (choice === number ? 'chosen' : undefined)}>
            <input
              type="radio"
              name={question.id}
              className="sr-only"
              checked={choice === number}
              onChange={() => onChoose(number)}
            />
            <span className="choice-no">{number}</span>
            <span className="choice-text">{text}</span>
            {mark && <span className="choice-mark">{mark === 'correct' ? '○' : '×'}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}
