import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FTO_FACES,
  FTO_STICKER_SLOTS,
  type FtoFaceName,
  createSolved3x3,
  createSolvedFto,
  generate3x3Scramble,
  generateFtoScramble,
  simulate3x3Scramble,
  simulateFtoScramble,
} from './scramble.ts';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('3x3 scramble avoids same consecutive face and redundant axis triples', () => {
  const axis: Record<string, number> = { U: 0, D: 0, L: 1, R: 1, F: 2, B: 2 };
  const scramble = generate3x3Scramble(200, seededRng(42));
  const tokens = scramble.split(' ');
  assert.equal(tokens.length, 200);
  for (let i = 1; i < tokens.length; i++) {
    assert.notEqual(tokens[i][0], tokens[i - 1][0]);
    if (i >= 2) {
      const sameAxis3 =
        axis[tokens[i][0]] === axis[tokens[i - 1][0]] &&
        axis[tokens[i][0]] === axis[tokens[i - 2][0]];
      assert.equal(sameAxis3, false);
    }
  }
});

test('3x3 simulator satisfies order-4 identity, move inverses, sexy-move order 6, and U direction', () => {
  const solved = createSolved3x3();
  for (const face of ['U', 'D', 'L', 'R', 'F', 'B']) {
    assert.deepEqual(simulate3x3Scramble(`${face} ${face} ${face} ${face}`), solved);
    assert.deepEqual(simulate3x3Scramble(`${face} ${face}'`), solved);
    assert.deepEqual(simulate3x3Scramble(`${face}2 ${face}2`), solved);
  }

  // (R U R' U')^6 must return to solved
  const sexy6 = Array(6).fill("R U R' U'").join(' ');
  assert.deepEqual(simulate3x3Scramble(sexy6), solved);

  // U CW moves Front top row (G) onto Left top row, Right top row (R) onto Front top row
  const afterU = simulate3x3Scramble('U');
  assert.deepEqual(afterU.L.slice(0, 3), ['G', 'G', 'G']);
  assert.deepEqual(afterU.F.slice(0, 3), ['R', 'R', 'R']);
  assert.deepEqual(afterU.R.slice(0, 3), ['B', 'B', 'B']);
  assert.deepEqual(afterU.B.slice(0, 3), ['O', 'O', 'O']);

  const scrambled = simulate3x3Scramble(generate3x3Scramble(25, seededRng(7)));
  const counts: Record<string, number> = {};
  for (const face of Object.values(scrambled)) {
    for (const c of face) counts[c] = (counts[c] ?? 0) + 1;
  }
  assert.equal(Object.keys(counts).length, 6);
  for (const n of Object.values(counts)) assert.equal(n, 9);
});

test('FTO scramble avoids repeating the same face consecutively', () => {
  const scramble = generateFtoScramble(150, seededRng(99));
  const tokens = scramble.split(' ');
  assert.equal(tokens.length, 150);
  const strip = (t: string) => t.replace("'", '');
  for (let i = 1; i < tokens.length; i++) {
    assert.notEqual(strip(tokens[i]), strip(tokens[i - 1]));
  }
});

test('FTO 3D geometry simulator satisfies order-3 identity, inverses, and color conservation', () => {
  const solved = createSolvedFto();
  for (const face of ['U', 'L', 'F', 'R', 'B', 'BL', 'BR', 'D']) {
    assert.deepEqual(simulateFtoScramble(`${face} ${face} ${face}`), solved, `${face}^3 should equal solved`);
    assert.deepEqual(simulateFtoScramble(`${face} ${face}'`), solved, `${face} ${face}' should equal solved`);
    assert.deepEqual(simulateFtoScramble(`${face}' ${face}' ${face}'`), solved, `(${face}')^3 should equal solved`);
  }
  const scrambled = simulateFtoScramble(generateFtoScramble(28, seededRng(13)));
  const counts: Record<string, number> = {};
  for (const face of Object.values(scrambled)) {
    assert.equal(face.length, 9);
    for (const c of face) counts[c] = (counts[c] ?? 0) + 1;
  }
  assert.equal(Object.keys(counts).length, 8);
  for (const n of Object.values(counts)) assert.equal(n, 9);
});

test('FTO single face turn moves exactly 18 outside stickers (5 per edge neighbor, 1 per vertex neighbor, 0 opposite)', () => {
  const solved = createSolvedFto();
  const faceNames: FtoFaceName[] = ['U', 'L', 'F', 'R', 'B', 'BL', 'BR', 'D'];
  const opposites: Record<FtoFaceName, FtoFaceName> = {
    U: 'D',
    D: 'U',
    F: 'B',
    B: 'F',
    R: 'BL',
    BL: 'R',
    L: 'BR',
    BR: 'L',
  };

  for (const move of faceNames) {
    const after = simulateFtoScramble(move);
    const diffCounts: number[] = [];
    for (const f of faceNames) {
      if (f === move) continue;
      let diffs = 0;
      for (let i = 0; i < 9; i++) {
        if (after[f][i] !== solved[f][i]) diffs++;
      }
      if (f === opposites[move]) {
        assert.equal(diffs, 0, `${move} must not touch opposite face ${f}`);
      }
      diffCounts.push(diffs);
    }
    diffCounts.sort((a, b) => a - b);
    // 1 opposite (0), 3 vertex-adjacent (1 corner tip each), 3 edge-adjacent (5 stickers each)
    assert.deepEqual(diffCounts, [0, 1, 1, 1, 5, 5, 5], `${move} slice diff distribution`);
  }

  // Verify BURP CW direction around White U: Blue (B) → Red (R) → Purple (L) → Blue (B)
  const afterU = simulateFtoScramble('U');
  const rDiffColors = afterU.R.filter((c, i) => c !== solved.R[i]);
  assert.ok(rDiffColors.every((c) => c === 'B'), 'U CW should move Blue (B) onto Right (R)');
  const lDiffColors = afterU.L.filter((c, i) => c !== solved.L[i]);
  assert.ok(lDiffColors.every((c) => c === 'R'), 'U CW should move Red (R) onto Left (L)');
  const bDiffColors = afterU.B.filter((c, i) => c !== solved.B[i]);
  assert.ok(bDiffColors.every((c) => c === 'P'), 'U CW should move Purple (L) onto Back (B)');

  // Verify vertex-adjacent faces under U CW: F (Green) ← BR (Gray) ← BL (Orange) ← F (Green)
  const fDiffColors = afterU.F.filter((c, i) => c !== solved.F[i]);
  assert.deepEqual(fDiffColors, ['S'], 'U CW should move Gray (BR) tip onto Front (F)');
  const blDiffColors = afterU.BL.filter((c, i) => c !== solved.BL[i]);
  assert.deepEqual(blDiffColors, ['G'], 'U CW should move Green (F) tip onto Back-Left (BL)');
  const brDiffColors = afterU.BR.filter((c, i) => c !== solved.BR[i]);
  assert.deepEqual(brDiffColors, ['O'], 'U CW should move Orange (BL) tip onto Back-Right (BR)');
});

test('FTO center triangles strictly conserve their 4-color orbits after 60 moves', () => {
  const orbit1Faces = new Set<FtoFaceName>(['U', 'F', 'BL', 'BR']);
  const orbit1Colors = new Set(['W', 'G', 'O', 'S']);
  const orbit2Colors = new Set(['Y', 'B', 'R', 'P']);
  assert.equal(FTO_FACES.length, 8);

  const scrambled = simulateFtoScramble(generateFtoScramble(60, seededRng(2026)));
  let centerCount = 0;
  for (const slot of FTO_STICKER_SLOTS) {
    if (!slot.isCenter) continue;
    centerCount++;
    const color = scrambled[slot.face][slot.slotIndex];
    const allowed = orbit1Faces.has(slot.face) ? orbit1Colors : orbit2Colors;
    assert.ok(allowed.has(color), `Center color ${color} escaped orbit on face ${slot.face}`);
  }
  assert.equal(centerCount, 24);
});
