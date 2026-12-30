import { PuzzleEvent } from '../types/app';
import { generateScramble } from './scramble';

// Valid move regexes matching exact 3x3 WCA notation and cs0x7f FTO notation
const MOVE_3X3_RE = /^[UDLRFB]['2]?$/;
const MOVE_FTO_RE = /^(BL|BR|[ULFRBD])'?$/;

const EVENT_ID_MAP: Record<PuzzleEvent, '333' | 'fto'> = {
  '3x3': '333',
  fto: 'fto',
};

export function normalizeScrambleString(raw: string, event: PuzzleEvent): string | null {
  const tokens = raw
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length < 2) return null;
  const moveRe = event === 'fto' ? MOVE_FTO_RE : MOVE_3X3_RE;
  for (const token of tokens) {
    if (!moveRe.test(token)) return null;
  }
  return tokens.join(' ');
}

const QUEUE_TARGET = 2;
const queues: Record<PuzzleEvent, string[]> = {
  '3x3': [],
  fto: [],
};
const filling: Record<PuzzleEvent, boolean> = {
  '3x3': false,
  fto: false,
};

let scramblerLoader: Promise<typeof import('cubing/scramble')> | null = null;

function loadCubingScramble() {
  if (!scramblerLoader) {
    scramblerLoader = import('cubing/scramble');
  }
  return scramblerLoader;
}

export async function generateRealRandomStateScramble(event: PuzzleEvent): Promise<string> {
  try {
    const { randomScrambleForEvent } = await loadCubingScramble();
    const alg = await randomScrambleForEvent(EVENT_ID_MAP[event]);
    const normalized = normalizeScrambleString(alg.toString(), event);
    if (normalized) return normalized;
  } catch {
    // Fall back to local random-move generator if worker/WASM cannot run
  }
  return generateScramble(event);
}

/**
 * Keeps a small sequential background buffer of real random-state scrambles ready
 * so pressing New Scramble or finishing a solve is instantaneous without hammering CPU.
 */
export function primeScrambleQueue(event: PuzzleEvent, target = QUEUE_TARGET): void {
  if (typeof window === 'undefined') return;
  if (filling[event] || queues[event].length >= target) return;
  filling[event] = true;
  generateRealRandomStateScramble(event)
    .then((scramble) => {
      if (queues[event].length < target + 1) {
        queues[event].push(scramble);
      }
    })
    .finally(() => {
      filling[event] = false;
      if (queues[event].length < target) {
        window.setTimeout(() => primeScrambleQueue(event, target), 150);
      }
    });
}

/**
 * Returns a pre-generated real random-state scramble immediately if available,
 * and triggers background refill. Returns null if the buffer is still warming up.
 */
export function popCachedScramble(event: PuzzleEvent): string | null {
  const next = queues[event].shift() ?? null;
  primeScrambleQueue(event);
  return next;
}
