import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, scores, setAward, restoreState } from '../dist/state.js';

test('awards are per question and reversible, including review', () => {
  const s = freshState();
  setAward(s, 0);
  assert.equal(scores(s)[0].score, 0);
  s.answers[0].revealed = true;
  setAward(s, 0);
  assert.equal(scores(s)[0].score, 1);
  setAward(s, 0);
  assert.equal(scores(s)[0].score, 0);
  setAward(s, 0);
  s.index = 1; s.answers[1].revealed = true; setAward(s, 0);
  assert.equal(scores(s)[0].score, 2);
  s.index = 0; setAward(s, 1);
  assert.equal(scores(s)[0].score, 2);
  assert.equal(scores(s)[1].score, 1);
});

test('restore pauses a valid game and rejects corrupted state', () => {
  const s = freshState(); s.screen = 'question'; s.paused = false;
  assert.equal(restoreState(JSON.stringify(s)).paused, true);
  assert.equal(restoreState('broken'), null);
  assert.equal(restoreState(JSON.stringify({ ...s, index: -1 })), null);
  assert.equal(restoreState(JSON.stringify({ ...s, remaining: Infinity })), null);
  const duplicate = freshState(); duplicate.answers[0] = { selected: 0, revealed: true, winners: [0, 0] };
  assert.equal(restoreState(JSON.stringify(duplicate)), null);
  const incomplete = freshState(); incomplete.screen = 'results';
  assert.equal(restoreState(JSON.stringify(incomplete)), null);
});

test('chronology selections survive restore only as a permutation', () => {
  const s = freshState(); s.index = 14; s.remaining = 45;
  s.answers[14].selected = [1, 2, 0];
  assert.deepEqual(restoreState(JSON.stringify(s)).answers[14].selected, [1, 2, 0]);
  s.answers[14].selected = [0, 0, 2];
  assert.equal(restoreState(JSON.stringify(s)), null);
});
