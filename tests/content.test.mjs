import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../dist/questions.js', import.meta.url), 'utf8');
const { CHAPTERS, QUESTIONS } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

assert.equal(CHAPTERS.length, 3);
assert.deepEqual(CHAPTERS.map(chapter => chapter.id), [0, 1, 2]);
assert.equal(QUESTIONS.length, 15);
assert.equal(new Set(QUESTIONS.map(question => question.id)).size, 15);
assert.deepEqual(QUESTIONS.map(question => question.id), Array.from({ length: 15 }, (_, index) => index + 1));

for (const chapter of CHAPTERS) {
  assert.equal(QUESTIONS.filter(question => question.chapter === chapter.id).length, 5);
  for (const field of ['title', 'subtitle', 'intro', 'years', 'color']) assert.ok(chapter[field]?.trim(), `Missing chapter ${field}`);
}

for (const question of QUESTIONS) {
  assert.ok(CHAPTERS.some(chapter => chapter.id === question.chapter));
  for (const field of ['title', 'explanation', 'fact', 'visual']) assert.ok(question[field]?.trim(), `Question ${question.id}: missing ${field}`);
  assert.ok(question.source.label.trim());
  assert.equal(new URL(question.source.url).protocol, 'https:');
  assert.equal(new Set(question.options).size, question.options.length);
  if (question.type === 'choice') {
    assert.equal(question.options.length, 4);
    assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < 4);
  } else {
    assert.equal(question.id, 15);
    assert.equal(question.type, 'order');
    assert.deepEqual([...question.answer].sort(), [0, 1, 2]);
  }
}

const correct = id => {
  const question = QUESTIONS.find(item => item.id === id);
  return question.options[question.answer];
};
assert.equal(correct(1), '1991 жылғы 16 желтоқсан');
assert.equal(correct(2), '«Қазақстан Республикасының мемлекеттік тәуелсіздігі туралы»');
assert.equal(correct(3), '1990 жылғы 25 қазан');
assert.equal(correct(4), '1991 жылғы 29 тамыз');
assert.equal(correct(5), 'Тоқтар Әубәкіров');
assert.equal(correct(6), 'Шәкен Ниязбеков');
assert.equal(correct(7), 'Шаңырақ');
assert.equal(correct(8), 'Жандарбек Мәлібеков пен Шот-Аман Уәлиханов');
assert.equal(correct(9), 'Шәмші Қалдаяқов');
assert.equal(correct(10), '1993 жылғы 15 қараша');
assert.equal(correct(11), '1992 жылғы 2 наурыз');
assert.match(QUESTIONS[11].title, /1995/);
assert.equal(correct(12), '30 тамыз');
assert.equal(correct(13), 'Болашақ энергиясы');
assert.equal(correct(14), `${2026 - 1991} жыл`);
assert.deepEqual(QUESTIONS[14].answer.map(index => QUESTIONS[14].options[index]), [
  'Тәуелсіздіктің жариялануы',
  'Ту мен Елтаңбаның бекітілуі',
  'Теңгенің енгізілуі',
]);
assert.equal(new Set(QUESTIONS.filter(question => question.type === 'choice').map(question => question.answer)).size, 4);
console.log('Content checks passed: 15 questions, 3 chapters, historical keys and chronology.');
