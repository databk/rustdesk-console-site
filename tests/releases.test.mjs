import assert from 'node:assert/strict';
import test from 'node:test';
import { matches, compatible } from '../scripts/releases.mjs';
test('accepts only stable versions and explicit conjunctions', () => {
  assert.ok(matches('1.10.0', '>=1.9.0 <2.0.0'));
  for (const range of ['^1.10.0', '<1.10.0', '*', '', '1.10', '1.10.0 || 2.0.0', '01.10.0'])
    assert.equal(matches('1.10.0', range), false);
  assert.equal(matches('1.10.0-rc', '>=1.0.0'), false);
});
test('both ranges and all protocols must match', () => {
  const a = { version: '1.15.0', peer: '>=1.10.0 <2.0.0', protocol: [1, 1, 1] };
  const b = { version: '1.10.0', peer: '>=1.15.0 <2.0.0', protocol: [1, 1, 1] };
  assert.ok(compatible(a, b));
  assert.equal(compatible(a, { ...b, peer: '>1.15.0' }), false);
  assert.equal(compatible({ ...a, protocol: [1, 2, 1] }, b), false);
});
