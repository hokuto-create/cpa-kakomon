// 問題の文と資料。データの形は CLAUDE.md の「データ」、文の中の印と表の読み方は core/markup.js
import { Fragment } from 'react';
import { parseMarkup, placeCells, widthOf } from '../core/markup.js';

const TAGS = {
  u: (text) => <u>{text}</u>,
  sup: (text) => <sup>{text}</sup>,
  box: (text) => <span className="blank">{text}</span>,
  frac(text) {
    const [top, bottom] = text.split('|');
    return (
      <span className="frac">
        <span>{top}</span>
        <span className="sr-only">／</span>
        <span>{bottom}</span>
      </span>
    );
  },
};

export function RichText({ text }) {
  return parseMarkup(text).map((part, index) => (
    <Fragment key={index}>{part.tag ? TAGS[part.tag](part.text) : unbroken(part.text)}</Fragment>
  ));
}

// 空欄のかっこ（「（　ア　）」など）は、途中で折り返さない
function unbroken(text) {
  const parts = text.split(/(（\u3000[^（）]{0,4}）)/);
  return parts.map((part, index) =>
    index % 2 ? (
      <span key={index} className="unbroken">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

// 問題文。記号で始まる行（「・」「①」「（ア）」など）は、折り返した行を字下げする
const MARKED = /^(・|[①-⑳⑴-⒇⒜-⒵]|（[ア-オ]）|\d+．)/;

export const QuestionText = ({ text }) => (
  <div className="question-text">
    {text.split('\n').map((line, index) => (
      <p key={index} className={MARKED.test(line) ? 'marked-line' : undefined}>
        <RichText text={line} />
      </p>
    ))}
  </div>
);

// 問題の資料
export const Material = ({ blocks }) => (
  <div className="material">
    <Blocks blocks={blocks} />
  </div>
);

export function Blocks({ blocks }) {
  return blocks.map((block, index) => <Block key={index} {...block} />);
}

// in は字下げ（字の数）。狭い画面では縮める（styles.css の --step）
function Block({ in: indent = 0, ...block }) {
  if (block.p !== undefined) return <Paragraph indent={indent} {...block} />;
  if (block.rows) return <Table indent={indent} {...block} />;
  const style = { '--in': indent };
  if (block.list) return <WordList words={block.list} style={style} />;
  return (
    <div className={block.box ? 'framed' : 'side-by-side'} style={style}>
      <Blocks blocks={block.box ?? block.row} />
    </div>
  );
}

// hang は2行目からの字下げ。end は、同じ行の右端に置く言葉（単位など）
function Paragraph({ p: text, indent, hang = indent, end, right, mid }) {
  const first = indent - hang; // 1行目の、2行目からのずれ
  const style = {
    '--in': Math.min(indent, hang),
    textIndent: first !== 0 ? `${first}em` : undefined,
    paddingLeft: first < 0 ? `${-first}em` : undefined,
    textAlign: right ? 'right' : mid ? 'center' : undefined,
  };
  return (
    <div className="para" style={style}>
      <RichText text={text} />
      {end && <span className="end">{end}</span>}
    </div>
  );
}

// 語群。同じ幅の欄に並べる
function WordList({ words, style }) {
  const width = Math.max(...words.map(widthOf));
  return (
    <ul className="words" style={{ ...style, '--width': `${width + 1}em` }}>
      {words.map((word) => (
        <li key={word}>
          <RichText text={word} />
        </li>
      ))}
    </ul>
  );
}

const ALIGN = { l: 'left', c: 'center', r: 'right' };

// 数字は折り返さない。ほかは折り返してよいが、欄が細くなりすぎないようにする
function cellClass(text) {
  const width = widthOf(text);
  if (width <= 7 || (/\d/.test(text) && width <= 14)) return 'keep';
  return width <= 30 ? 'label' : 'prose';
}

// al は列ごとの揃え、head は見出しの行の数。罫線は、全部に引くなら line、そうでなければ h（横）と v（縦）
function Table({ indent, rows, al, head = 0, cap, line, h, v }) {
  const columns = al.length;
  const lineAt = (lines, row, column) => lines?.[row]?.[column] === '1';

  const cells = (line) =>
    line.map(({ text, row, column, cs, rs, align }) => {
      const isHead = row < head;
      const Cell = isHead ? 'th' : 'td';
      const lines = [
        lineAt(h, row, column) && 't',
        lineAt(h, row + rs, column) && 'b',
        lineAt(v, row, column) && 'l',
        lineAt(v, row, column + cs) && 'r',
      ];
      return (
        <Cell
          key={column}
          colSpan={cs}
          rowSpan={rs}
          className={[cellClass(text), ...lines].filter(Boolean).join(' ')}
          style={{ textAlign: ALIGN[align ?? (isHead ? 'c' : al[column])] }}
        >
          <RichText text={text} />
        </Cell>
      );
    });

  const placed = placeCells(rows, columns);
  const tr = (line, index) => <tr key={index}>{cells(line)}</tr>;
  return (
    <div className="table" style={{ '--in': indent }}>
      <div className="scroll">
        <table className={line === 'all' ? 'grid' : undefined}>
          {cap && <Caption lines={cap} />}
          {head > 0 && <thead>{placed.slice(0, head).map(tr)}</thead>}
          <tbody>{placed.slice(head).map(tr)}</tbody>
        </table>
      </div>
    </div>
  );
}

// 表の題。1行は［題］［題，単位］［左，題，単位］のどれか
function Caption({ lines }) {
  return (
    <caption>
      {lines.map((parts, index) => {
        const [left, title, right] = parts.length === 3 ? parts : ['', ...parts];
        return (
          <span key={index} className="caption">
            <span>{left}</span>
            <span>
              <RichText text={title} />
            </span>
            <span>{right}</span>
          </span>
        );
      })}
    </caption>
  );
}
