import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';

const html = await readFile(new URL('../docs/index.html', import.meta.url), 'utf8');

test('offline document has no external runtime resources', () => {
  assert.match(html, /<!doctype html>/i);
  assert.match(html, /<html lang="kk">/);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=/i);
  assert.doesNotMatch(html, /<link\b[^>]*\brel=["']stylesheet/i);
  assert.doesNotMatch(html, /\.\/assets\//);
  assert.doesNotMatch(html, /<img\b[^>]*\bsrc=["'](?!data:)/i);
  for (const [, doubleQuoted, singleQuoted, bare] of html.matchAll(/url\((?:"([^"]*)"|'([^']*)'|([^"')]*))\)/g)) {
    const url = (doubleQuoted ?? singleQuoted ?? bare).trim();
    assert.ok(url.startsWith('data:') || url.startsWith('#'), `Non-embedded CSS resource: ${url}`);
  }
  assert.match(html, /data:font\/woff2;base64,/);
  assert.match(html, /data:image\/svg\+xml;base64,/);
  assert.match(html, /data:image\/jpeg;base64,/);
  assert.match(html, /data:image\/png;base64,/);
  assert.match(html, /SIL OPEN FONT LICENSE/i);
});

test('offline script compiles as a classic script and retains all questions', () => {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  const script = scripts[0][1];
  assert.doesNotMatch(script, /^\s*(?:import|export)\s/m);
  assert.doesNotMatch(script, /\bimport\s*\(/);
  assert.doesNotMatch(script, /\bfetch\s*\(/);
  assert.doesNotThrow(() => new Script(script, { filename: 'offline-inline.js' }));
  assert.match(script, /id: 15,/);
  assert.match(script, /type: 'order'/);
  assert.match(script, /answer: \[1, 2, 0\]/);
  assert.match(script, /const QUESTIONS = \[/);
  assert.match(script, /const CHAPTERS = \[/);
});
