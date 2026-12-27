// questions・tags・explanations は id で、exams（回の名前と出典）は年度と回でつなぐ。
// topicLists（topics.json）は、分野ごとの論点の並び。cases は、いくつかの問題に共通の資料（財務会計論の総合問題）。

const SESSION_NAMES = { 1: '第Ⅰ回', 2: '第Ⅱ回' };

export const examKey = ({ year, session }) => `${year}/${session}`;

const indexById = (items) => new Map(items.map((item) => [item.id, item]));

export function joinData({ exams, questions, tags, explanations, topicLists = [], cases = [] }) {
  const tagById = indexById(tags);
  const explanationById = indexById(explanations);
  const caseById = indexById(cases);

  // 問題に共通の資料を、外から内の順に。資料の中の小さい見出し（問題29〜31だけの資料）は、外の資料の id を case に持つ
  const casesOf = ({ case: id }) => (id ? [...casesOf(caseById.get(id)), caseById.get(id)] : []);

  // 画面に出る順＝exams.json に書いた順（新しい回を上に書く）
  const examList = exams.map((exam) => {
    const sessionName = exam.name ?? SESSION_NAMES[exam.session];
    return { ...exam, key: examKey(exam), sessionName, fullName: `${exam.year} ${sessionName}` };
  });
  const examOrder = new Map(examList.map((exam, index) => [exam.key, index]));

  const joined = questions
    .map((question) => ({
      ...question,
      exam: examList[examOrder.get(examKey(question))],
      cases: casesOf(question),
      tag: tagById.get(question.id) ?? null,
      explanation: explanationById.get(question.id) ?? null,
    }))
    .sort((a, b) => examOrder.get(a.exam.key) - examOrder.get(b.exam.key) || a.no - b.no);

  return { exams: examList, questions: joined, byId: indexById(joined), topicLists };
}

// ---- 解答画面で順に解く「問題の並び」 ----

export const questionsOfSubject = (data, subjectId) => data.questions.filter((q) => q.subject === subjectId);

// その科目に、分野の付いた問題があるか（合言葉を入れていない公開版では、どの科目にも付いていない）
export const hasTags = (data, subjectId) => questionsOfSubject(data, subjectId).some((q) => q.tag);

// 分野を付けていない問題が残っている科目で出す文。全部に付いていれば null
export function partialNote(data, subject) {
  const questions = questionsOfSubject(data, subject.id);
  const tagged = questions.filter((q) => q.tag).length;
  if (tagged === questions.length) return null;
  return `${subject.name}は、${questions.length}問のうち${tagged}問に分野を付けています。ほかの問題は準備中です。`;
}

export const questionsOfExam = (data, subjectId, key) =>
  questionsOfSubject(data, subjectId).filter((q) => q.exam.key === key);

export const questionsOfField = (data, subjectId, field) =>
  questionsOfSubject(data, subjectId).filter((q) => q.tag?.field === field);

export const questionsOfTopic = (data, subjectId, field, topic) =>
  questionsOfField(data, subjectId, field).filter((q) => q.tag.topics.includes(topic));

// 年度 → 回。その科目の問題がある回だけ
export function yearsOf(data, subjectId) {
  const years = [];
  for (const exam of data.exams) {
    const questions = questionsOfExam(data, subjectId, exam.key);
    if (questions.length === 0) continue;
    let group = years.find((y) => y.year === exam.year);
    if (!group) years.push((group = { year: exam.year, exams: [] }));
    group.exams.push({ exam, questions });
  }
  return years;
}

// 分野 → 論点。その科目の問題がある分野・論点だけ。
// 並びは、分野が subjects.js の fields の順、論点が topicLists の順（そこにない論点は後ろに、問題に出てきた順）
export function fieldsOf(data, subject) {
  return subject.fields
    .map((field) => {
      const questions = questionsOfField(data, subject.id, field);
      const listed = data.topicLists.find((list) => list.subject === subject.id && list.field === field)?.topics ?? [];
      const topics = [...new Set([...listed, ...questions.flatMap((q) => q.tag.topics)])]
        .map((topic) => ({ topic, questions: questionsOfTopic(data, subject.id, field, topic) }))
        .filter((item) => item.questions.length > 0);
      return { field, questions, topics };
    })
    .filter(({ questions }) => questions.length > 0);
}
