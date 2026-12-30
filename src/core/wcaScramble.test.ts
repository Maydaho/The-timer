import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeScrambleString } from './wcaScramble.ts';

test('normalizeScrambleString accepts valid WCA 3x3 random-state scrambles and rejects malformed tokens', () => {
  const valid = "R2 U' F D2 L B' R U2 F' L2 D B2 R' U D' F2 L' B R2";
  assert.equal(normalizeScrambleString(`  ${valid}  `, '3x3'), valid);
  assert.equal(normalizeScrambleString("R U Rw U'", '3x3'), null);
  assert.equal(normalizeScrambleString("BL R' U", '3x3'), null);
  assert.equal(normalizeScrambleString('R', '3x3'), null);
  assert.equal(normalizeScrambleString('', '3x3'), null);
});

test('normalizeScrambleString accepts valid cs0x7f FTO random-state scrambles and rejects invalid tokens', () => {
  const valid = "U R' L F B' BL BR' D U' L' R F' B BL' BR D'";
  assert.equal(normalizeScrambleString(valid, 'fto'), valid);
  assert.equal(normalizeScrambleString('U2 R F', 'fto'), null);
  assert.equal(normalizeScrambleString('X Y Z', 'fto'), null);
  assert.equal(normalizeScrambleString('U', 'fto'), null);
});
