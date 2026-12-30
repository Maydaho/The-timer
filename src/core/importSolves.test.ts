import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectEventFromScramble,
  parseSolveImport,
  parseTimeToken,
} from './importSolves.ts';
import type { SolveRecord } from '../types/app.ts';

test('parseTimeToken handles seconds, minutes, +2, and DNF', () => {
  assert.deepEqual(parseTimeToken('12.34'), { rawMs: 12340, penalty: 'ok' });
  assert.deepEqual(parseTimeToken('1:05.23'), { rawMs: 65230, penalty: 'ok' });
  assert.deepEqual(parseTimeToken('14.50+'), { rawMs: 12500, penalty: '+2' });
  assert.deepEqual(parseTimeToken('DNF(18.12)'), { rawMs: 18120, penalty: 'dnf' });
  assert.deepEqual(parseTimeToken('DNF'), { rawMs: 10, penalty: 'dnf' });
  assert.equal(parseTimeToken('invalid'), null);
});

test('detectEventFromScramble distinguishes FTO and 3x3', () => {
  assert.equal(detectEventFromScramble("U R F BL BR'", '', '3x3'), 'fto');
  assert.equal(detectEventFromScramble("R U2 F' D L2 B'", '', 'fto'), '3x3');
  assert.equal(detectEventFromScramble('U R F', 'Main FTO', '3x3'), 'fto');
  assert.equal(detectEventFromScramble('U R F', '3x3 Practice', 'fto'), '3x3');
});

test('parseSolveImport parses csTimer JSON with penalties, comments, and auto-detect', () => {
  const cs = JSON.stringify({
    session1: [
      [[0, 12340], "R U2 R' U'", 'clean', 1735000000],
      [[2000, 13100], "F BR BL U'", '', 1735000060],
      [[-1, 15000], "R U R' F2", 'pop', 1735000120],
    ],
    properties: {
      sessionData: JSON.stringify({
        1: { name: 'Mixed', opt: {} },
      }),
    },
  });

  const res = parseSolveImport(cs, {
    targetEvent: 'auto',
    defaultEvent: '3x3',
    existingSolves: [],
    skipDuplicates: true,
    nowMs: 1735001000000,
  });

  assert.equal(res.format, 'cstimer-json');
  assert.equal(res.solves.length, 3);
  assert.equal(res.skippedInvalid, 0);
  // Newest-first
  assert.equal(res.solves[0].penalty, 'dnf');
  assert.equal(res.solves[0].event, '3x3');
  assert.equal(res.solves[1].penalty, '+2');
  assert.equal(res.solves[1].event, 'fto');
  assert.equal(res.solves[2].rawMs, 12340);
  assert.equal(res.solves[2].comment, 'clean');
});

test('parseSolveImport parses OctaTimer CSV export and skips duplicates', () => {
  const existing: SolveRecord[] = [
    {
      id: 's1',
      event: '3x3',
      sessionId: 'default-3x3',
      rawMs: 10500,
      penalty: 'ok',
      scramble: "R U R' U'",
      timestamp: Date.parse('2025-12-20T12:00:00.000Z'),
    },
  ];
  const csv = [
    'index,event,time_ms,penalty,effective_ms,scramble,timestamp',
    '2,3x3,10500,ok,10500,"R U R\' U\'",2025-12-20T12:00:00.000Z',
    '1,fto,21450,+2,23450,"U R BR BL F",2025-12-20T12:05:00.000Z',
  ].join('\n');

  const res = parseSolveImport(csv, {
    targetEvent: 'auto',
    defaultEvent: '3x3',
    existingSolves: existing,
    skipDuplicates: true,
  });

  assert.equal(res.format, 'csv');
  assert.equal(res.skippedDuplicates, 1);
  assert.equal(res.solves.length, 1);
  assert.equal(res.solves[0].event, 'fto');
  assert.equal(res.solves[0].penalty, '+2');
});

test('parseSolveImport parses csTimer text and plain time lists', () => {
  const txt = [
    "1. 12.34   R U2 F' L D",
    "2. 11.20+  R U R' U'",
  ].join('\n');
  const r1 = parseSolveImport(txt, {
    targetEvent: '3x3',
    defaultEvent: '3x3',
    existingSolves: [],
    skipDuplicates: true,
    nowMs: 1735000000000,
  });
  assert.equal(r1.format, 'cstimer-txt');
  assert.equal(r1.solves.length, 2);
  assert.equal(r1.solves[1].rawMs, 12340);

  const r2 = parseSolveImport('9.82, 10.45, DNF, 11.01+', {
    targetEvent: '3x3',
    defaultEvent: '3x3',
    existingSolves: [],
    skipDuplicates: true,
    nowMs: 1735000000000,
  });
  assert.equal(r2.format, 'plain-list');
  assert.equal(r2.solves.length, 4);
});
