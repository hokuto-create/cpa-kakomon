import { choiceLayout, isCorrect } from '../core/grade.js';
import { placeCells, widthOf } from '../core/markup.js';
import { RichText } from './Blocks.jsx';

// 選択肢。答えたあとは、正解に○、まちがえて選んだものに×を付ける
export function Choices({ question, choice, answered, onChoose }) {
  const layout = choiceLayout(question);

  function markOf(number) {
    if (!answered) return null;
    if (question.answer.includes(number)) return 'correct';
    if (number !== choice) return null;
    return isCorrect(question, choice) ? 'correct' : 'wrong'; // 正解なしの問題は、選んだものを○にする
  }

  return (
    <fieldset className={`choices ${layout}`} style={sizesOf(question, layout)} disabled={answered}>
      <legend className="sr-only">選択肢</legend>
      {layout === 'columns' && <Head rows={question.head} columns={question.choices[0].length} />}
      {question.choices.map((content, index) => {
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
            <Content layout={layout} content={content} />
            {mark && <span className="choice-mark">{mark === 'correct' ? '○' : '×'}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}

function Content({ layout, content }) {
  const texts = [content].flat().map((text, index) => (
    <span key={index} className="choice-text">
      <RichText text={text} />
    </span>
  ));
  return layout === 'items' ? <span className="choice-items">{texts}</span> : texts;
}

// 欄の見出し。選択肢と同じ欄の幅で、一番上に並べる
function Head({ rows, columns }) {
  return placeCells(rows, columns).map((cells, index) => (
    <div key={index} className="choice-head">
      {cells.map(({ text, column, cs }) => (
        <span key={column} style={{ gridColumn: `${column + 2} / span ${cs}` }}>
          <RichText text={text} />
        </span>
      ))}
    </div>
  ));
}

// 並べる幅を決めるための、字の数（styles.css で使う）
function sizesOf({ choices, head }, layout) {
  if (layout === 'columns') return { '--columns': columnsOf(choices, head) };
  if (['middle', 'items'].includes(layout)) return { '--width': `${Math.max(...choices.flat().map(widthOf))}em` };
  return undefined;
}

// 欄の幅。中身の長さの割合で分ける。狭い画面では「（不利差異）」などの前で折り返すので、その長さはなるべく残す
function columnsOf(choices, head) {
  const share = Math.floor(84 / choices[0].length); // 番号と印のほかを、同じ幅で分けたときの割合（%）
  const heads = placeCells(head, choices[0].length).flat();
  return choices[0]
    .map((_, column) => {
      const texts = choices.map((cells) => cells[column]);
      const title = Math.max(0, ...heads.filter((cell) => cell.column === column && cell.cs === 1).map(({ text }) => widthOf(text)));
      const least = Math.max(...texts.flatMap((text) => text.split(/(?=（)/)).map(widthOf));
      return `minmax(min(${Math.min(least, 7)}em, ${share}%), ${Math.max(...texts.map(widthOf), Math.min(title, 6))}fr)`;
    })
    .join(' ');
}
