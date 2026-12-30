import type { Penalty, PuzzleEvent, SolveRecord } from '../types/app';

export type ImportFormat =
  | 'octatimer-json'
  | 'cstimer-json'
  | 'csv'
  | 'cstimer-txt'
  | 'plain-list'
  | 'unknown';

export interface ParsedImportResult {
  format: ImportFormat;
  solves: SolveRecord[];
  skippedInvalid: number;
  skippedDuplicates: number;
  warnings: string[];
}

export function formatLabel(format: ImportFormat): string {
  switch (format) {
    case 'octatimer-json':
      return 'OctaTimer JSON';
    case 'cstimer-json':
      return 'csTimer JSON';
    case 'csv':
      return 'CSV';
    case 'cstimer-txt':
      return 'csTimer text';
    case 'plain-list':
      return 'Time list';
    default:
      return 'Unknown format';
  }
}

export function makeSafeSolveId(seed: string): string {
  const cleaned = seed.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96);
  if (cleaned.length > 0) return cleaned;
  return `imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function hashSeed(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

export function solveFingerprint(solve: Pick<SolveRecord, 'event' | 'rawMs' | 'penalty' | 'scramble' | 'timestamp'>): string {
  const secBucket = Math.floor(solve.timestamp / 1000);
  return `${solve.event}|${Math.round(solve.rawMs)}|${solve.penalty}|${solve.scramble.trim()}|${secBucket}`;
}

/**
 * Heuristically detects whether a scramble or session metadata belongs to FTO or 3x3.
 */
export function detectEventFromScramble(scramble: string, hint: string, fallback: PuzzleEvent): PuzzleEvent {
  const hintLower = hint.toLowerCase();
  if (/\bfto\b|octahedron/.test(hintLower)) return 'fto';
  if (/\b3x3\b|333|rubik/.test(hintLower)) return '3x3';
  if (/\b(BR|BL)\b/.test(scramble)) return 'fto';
  if (/\b(R2|L2|U2|D2|F2|B2)\b/.test(scramble)) return '3x3';
  return fallback;
}

/**
 * Parses human time strings like "12.34", "1:05.23", "12.34+", "DNF(12.34)", "DNF".
 */
export function parseTimeToken(raw: string): { rawMs: number; penalty: Penalty } | null {
  const s = raw.trim();
  if (!s) return null;

  let penalty: Penalty = 'ok';
  let body = s;

  const dnfWrap = /^DNF\s*\(([^)]+)\)$/i.exec(body);
  if (dnfWrap) {
    penalty = 'dnf';
    body = dnfWrap[1].trim();
  } else if (/^DNF$/i.test(body)) {
    return { rawMs: 10, penalty: 'dnf' };
  }

  if (body.endsWith('+')) {
    if (penalty === 'ok') penalty = '+2';
    body = body.slice(0, -1).trim();
  }

  // Support h:mm:ss.xx, mm:ss.xx, or ss.xx
  const parts = body.split(':');
  if (parts.length > 3) return null;

  let totalSeconds = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i].trim();
    if (!p || !/^\d+(\.\d+)?$/.test(p)) return null;
    const val = Number.parseFloat(p);
    if (!Number.isFinite(val)) return null;
    const power = parts.length - 1 - i;
    totalSeconds += val * Math.pow(60, power);
  }

  const totalMs = Math.round(totalSeconds * 1000);
  if (!Number.isFinite(totalMs) || totalMs < 10 || totalMs > 86400000) return null;

  // Note: csTimer/plain display shows "14.34+" meaning already includes +2s penalty
  const rawMs = penalty === '+2' && totalMs > 2010 ? totalMs - 2000 : totalMs;
  return { rawMs: Math.max(10, rawMs), penalty };
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',' || ch === ';') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function clampTimestamp(ts: number, fallbackMs: number): number {
  if (!Number.isFinite(ts)) return fallbackMs;
  // Convert Unix seconds -> ms if clearly seconds
  const ms = ts > 0 && ts < 1e11 ? ts * 1000 : ts;
  if (ms < 946684800000 || ms > 4102444800000) return fallbackMs;
  return Math.round(ms);
}

function normalizePenalty(raw: unknown): Penalty {
  if (raw === '+2' || raw === 2000 || raw === '2000') return '+2';
  if (raw === 'dnf' || raw === 'DNF' || raw === -1 || raw === '-1') return 'dnf';
  return 'ok';
}

function normalizeEvent(raw: unknown, fallback: PuzzleEvent): PuzzleEvent {
  if (raw === 'fto' || raw === 'FTO') return 'fto';
  if (raw === '3x3' || raw === '333' || raw === '3X3') return '3x3';
  return fallback;
}

function parseCsTimerJson(
  obj: Record<string, unknown>,
  targetEvent: PuzzleEvent | 'auto',
  defaultEvent: PuzzleEvent,
  nowMs: number,
): { solves: SolveRecord[]; skippedInvalid: number; warnings: string[] } {
  const solves: SolveRecord[] = [];
  let skippedInvalid = 0;
  const warnings: string[] = [];

  // Parse optional session metadata for event detection
  const sessionMeta = new Map<string, { name: string; optType: string }>();
  const props = obj.properties;
  if (props && typeof props === 'object' && !Array.isArray(props)) {
    const rawSessionData = (props as Record<string, unknown>).sessionData;
    if (typeof rawSessionData === 'string') {
      try {
        const parsedMeta = JSON.parse(rawSessionData) as Record<string, Record<string, unknown>>;
        for (const [k, v] of Object.entries(parsedMeta)) {
          if (v && typeof v === 'object') {
            const name = typeof v.name === 'string' ? v.name : '';
            const opt = v.opt && typeof v.opt === 'object' ? String((v.opt as Record<string, unknown>).scrType ?? '') : '';
            sessionMeta.set(`session${k}`, { name, optType: opt });
          }
        }
      } catch {
        warnings.push('Could not parse csTimer session names; used scramble detection.');
      }
    }
  }

  let seq = 0;
  for (const [key, value] of Object.entries(obj)) {
    if (!/^session\d+$/.test(key) || !Array.isArray(value)) continue;
    const meta = sessionMeta.get(key);
    const hint = `${meta?.name ?? ''} ${meta?.optType ?? ''}`;

    for (const entry of value) {
      if (!Array.isArray(entry) || entry.length < 1 || !Array.isArray(entry[0])) {
        skippedInvalid++;
        continue;
      }
      const [penaltyRaw, rawMsCandidate] = entry[0] as unknown[];
      const rawMs = typeof rawMsCandidate === 'number' ? Math.round(rawMsCandidate) : NaN;
      if (!Number.isFinite(rawMs) || rawMs < 10 || rawMs > 86400000) {
        skippedInvalid++;
        continue;
      }
      const penalty = normalizePenalty(penaltyRaw);
      const scramble = typeof entry[1] === 'string' ? entry[1].trim().slice(0, 600) : '';
      const comment = typeof entry[2] === 'string' && entry[2].trim() ? entry[2].trim().slice(0, 280) : undefined;
      const rawTs = typeof entry[3] === 'number' ? entry[3] : nowMs - seq * 1000;
      const timestamp = clampTimestamp(rawTs, nowMs - seq * 1000);
      const event: PuzzleEvent =
        targetEvent === 'auto' ? detectEventFromScramble(scramble, hint, defaultEvent) : targetEvent;
      const id = makeSafeSolveId(`cs-${hashSeed(`${event}|${rawMs}|${penalty}|${scramble}|${timestamp}`)}`);
      solves.push({
        id,
        event,
        sessionId: `default-${event}`,
        rawMs,
        penalty,
        scramble,
        timestamp,
        ...(comment ? { comment } : {}),
      });
      seq++;
    }
  }

  return { solves, skippedInvalid, warnings };
}

function parseOctaTimerJson(
  rawList: unknown[],
  targetEvent: PuzzleEvent | 'auto',
  defaultEvent: PuzzleEvent,
  nowMs: number,
): { solves: SolveRecord[]; skippedInvalid: number } {
  const solves: SolveRecord[] = [];
  let skippedInvalid = 0;

  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      skippedInvalid++;
      return;
    }
    const r = item as Record<string, unknown>;
    const rawMsCandidate =
      typeof r.rawMs === 'number'
        ? r.rawMs
        : typeof r.timeMs === 'number'
          ? r.timeMs
          : typeof r.time === 'number'
            ? r.time
            : NaN;
    const rawMs = Math.round(rawMsCandidate);
    if (!Number.isFinite(rawMs) || rawMs < 10 || rawMs > 86400000) {
      skippedInvalid++;
      return;
    }
    const scramble = typeof r.scramble === 'string' ? r.scramble.trim().slice(0, 600) : '';
    const penalty = normalizePenalty(r.penalty);
    const event =
      targetEvent === 'auto'
        ? normalizeEvent(r.event, detectEventFromScramble(scramble, '', defaultEvent))
        : targetEvent;
    const tsRaw = typeof r.timestamp === 'number' ? r.timestamp : Date.parse(String(r.timestamp ?? ''));
    const timestamp = clampTimestamp(tsRaw, nowMs - idx * 1000);
    const comment = typeof r.comment === 'string' && r.comment.trim() ? r.comment.trim().slice(0, 280) : undefined;
    const rawId = typeof r.id === 'string' ? r.id : `imp-${hashSeed(`${event}|${rawMs}|${penalty}|${scramble}|${timestamp}`)}`;
    const sessionId =
      typeof r.sessionId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(r.sessionId)
        ? r.sessionId
        : `default-${event}`;

    solves.push({
      id: makeSafeSolveId(rawId),
      event,
      sessionId,
      rawMs,
      penalty,
      scramble,
      timestamp,
      ...(comment ? { comment } : {}),
    });
  });

  return { solves, skippedInvalid };
}

function parseCsv(
  text: string,
  targetEvent: PuzzleEvent | 'auto',
  defaultEvent: PuzzleEvent,
  nowMs: number,
): { solves: SolveRecord[]; skippedInvalid: number } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { solves: [], skippedInvalid: 0 };

  const headerCells = splitCsvLine(lines[0]).map((c) => c.trim().toLowerCase());
  const looksLikeHeader =
    headerCells.some((c) =>
      ['time', 'time_ms', 'rawms', 'raw_ms', 'scramble', 'penalty', 'date', 'timestamp', 'event'].includes(c),
    );

  const startIdx = looksLikeHeader ? 1 : 0;
  const col = (names: string[]): number =>
    looksLikeHeader ? headerCells.findIndex((h) => names.includes(h)) : -1;

  const eventCol = col(['event', 'puzzle']);
  const rawMsCol = col(['time_ms', 'rawms', 'raw_ms', 'ms']);
  const timeCol = col(['time', 'result', 'solve']);
  const penaltyCol = col(['penalty']);
  const scrambleCol = col(['scramble']);
  const commentCol = col(['comment', 'note']);
  const dateCol = col(['timestamp', 'date', 'created_at']);

  const solves: SolveRecord[] = [];
  let skippedInvalid = 0;

  for (let i = startIdx; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]).map((c) => c.trim());
    let rawMs: number | null = null;
    let penalty: Penalty = 'ok';

    if (rawMsCol >= 0 && cells[rawMsCol]) {
      const parsedMs = Number.parseFloat(cells[rawMsCol]);
      if (Number.isFinite(parsedMs) && parsedMs >= 10 && parsedMs <= 86400000) {
        rawMs = Math.round(parsedMs);
      }
      if (penaltyCol >= 0) penalty = normalizePenalty(cells[penaltyCol]);
    } else if (timeCol >= 0 && cells[timeCol]) {
      const parsed = parseTimeToken(cells[timeCol]);
      if (parsed) {
        rawMs = parsed.rawMs;
        penalty = penaltyCol >= 0 && cells[penaltyCol] ? normalizePenalty(cells[penaltyCol]) : parsed.penalty;
      }
    } else if (!looksLikeHeader) {
      // Fallback: first parseable cell is time
      for (const cell of cells) {
        const parsed = parseTimeToken(cell);
        if (parsed) {
          rawMs = parsed.rawMs;
          penalty = parsed.penalty;
          break;
        }
      }
    }

    if (rawMs === null) {
      skippedInvalid++;
      continue;
    }

    const scramble = scrambleCol >= 0 ? (cells[scrambleCol] ?? '').slice(0, 600) : '';
    const comment = commentCol >= 0 && cells[commentCol] ? cells[commentCol].slice(0, 280) : undefined;
    const rawEvent = eventCol >= 0 ? cells[eventCol] : undefined;
    const event =
      targetEvent === 'auto'
        ? normalizeEvent(rawEvent, detectEventFromScramble(scramble, '', defaultEvent))
        : targetEvent;

    let timestamp = nowMs - (lines.length - i) * 1000;
    if (dateCol >= 0 && cells[dateCol]) {
      const num = Number(cells[dateCol]);
      if (Number.isFinite(num) && num > 100000) {
        timestamp = clampTimestamp(num, timestamp);
      } else {
        const parsedDate = Date.parse(cells[dateCol]);
        if (Number.isFinite(parsedDate)) timestamp = clampTimestamp(parsedDate, timestamp);
      }
    }

    solves.push({
      id: makeSafeSolveId(`csv-${hashSeed(`${event}|${rawMs}|${penalty}|${scramble}|${timestamp}|${i}`)}`),
      event,
      sessionId: `default-${event}`,
      rawMs,
      penalty,
      scramble,
      timestamp,
      ...(comment ? { comment } : {}),
    });
  }

  return { solves, skippedInvalid };
}

function parseTextLines(
  text: string,
  targetEvent: PuzzleEvent | 'auto',
  defaultEvent: PuzzleEvent,
  nowMs: number,
): { format: ImportFormat; solves: SolveRecord[]; skippedInvalid: number } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const solves: SolveRecord[] = [];
  let skippedInvalid = 0;
  let csTimerMatches = 0;

  // Match csTimer/session text line: "1. 12.34   R U R' U'" or "12.34+  @2025-01-01 12:00:00"
  const lineRegex = /^(?:\d+[\.\)]\s+)?(DNF(?:\([^)]+\))?|\d+(?::\d+)*(?:\.\d+)?\+?)(?:\s+(.*))?$/i;

  lines.forEach((line, idx) => {
    const m = lineRegex.exec(line);
    if (m) {
      const parsed = parseTimeToken(m[1]);
      if (!parsed) {
        skippedInvalid++;
        return;
      }
      let rest = (m[2] ?? '').trim();
      let timestamp = nowMs - (lines.length - idx) * 1000;
      const dateMatch = /@(\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?)/.exec(rest);
      if (dateMatch) {
        const d = Date.parse(dateMatch[1].replace(' ', 'T'));
        if (Number.isFinite(d)) timestamp = clampTimestamp(d, timestamp);
        rest = rest.replace(dateMatch[0], '').trim();
      }
      const scramble = rest.slice(0, 600);
      if (scramble.length > 0 || /^\d+[\.\)]/.test(line)) csTimerMatches++;
      const event =
        targetEvent === 'auto' ? detectEventFromScramble(scramble, '', defaultEvent) : targetEvent;
      solves.push({
        id: makeSafeSolveId(`txt-${hashSeed(`${event}|${parsed.rawMs}|${parsed.penalty}|${scramble}|${timestamp}|${idx}`)}`),
        event,
        sessionId: `default-${event}`,
        rawMs: parsed.rawMs,
        penalty: parsed.penalty,
        scramble,
        timestamp,
      });
      return;
    }

    // Fallback: comma/whitespace-separated bare times on a single line
    const tokens = line.split(/[,\s]+/).filter(Boolean);
    let foundAny = false;
    tokens.forEach((tok, tIdx) => {
      const parsed = parseTimeToken(tok);
      if (!parsed) return;
      foundAny = true;
      const event = targetEvent === 'auto' ? defaultEvent : targetEvent;
      const timestamp = nowMs - (lines.length - idx) * 10000 - tIdx * 1000;
      solves.push({
        id: makeSafeSolveId(`lst-${hashSeed(`${event}|${parsed.rawMs}|${parsed.penalty}|${timestamp}|${idx}|${tIdx}`)}`),
        event,
        sessionId: `default-${event}`,
        rawMs: parsed.rawMs,
        penalty: parsed.penalty,
        scramble: '',
        timestamp,
      });
    });
    if (!foundAny) skippedInvalid++;
  });

  return {
    format: csTimerMatches > 0 ? 'cstimer-txt' : solves.length > 0 ? 'plain-list' : 'unknown',
    solves,
    skippedInvalid,
  };
}

export function parseSolveImport(
  rawText: string,
  options: {
    targetEvent: PuzzleEvent | 'auto';
    defaultEvent: PuzzleEvent;
    existingSolves: ReadonlyArray<SolveRecord>;
    skipDuplicates: boolean;
    nowMs?: number;
  },
): ParsedImportResult {
  const trimmed = rawText.trim();
  const nowMs = options.nowMs ?? Date.now();
  if (!trimmed) {
    return { format: 'unknown', solves: [], skippedInvalid: 0, skippedDuplicates: 0, warnings: [] };
  }

  let format: ImportFormat = 'unknown';
  let parsed: SolveRecord[] = [];
  let skippedInvalid = 0;
  let warnings: string[] = [];

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const json: unknown = JSON.parse(trimmed);
      if (Array.isArray(json)) {
        format = 'octatimer-json';
        const res = parseOctaTimerJson(json, options.targetEvent, options.defaultEvent, nowMs);
        parsed = res.solves;
        skippedInvalid = res.skippedInvalid;
      } else if (json && typeof json === 'object') {
        const obj = json as Record<string, unknown>;
        const hasCsTimerSessions = Object.keys(obj).some((k) => /^session\d+$/.test(k));
        if (hasCsTimerSessions) {
          format = 'cstimer-json';
          const res = parseCsTimerJson(obj, options.targetEvent, options.defaultEvent, nowMs);
          parsed = res.solves;
          skippedInvalid = res.skippedInvalid;
          warnings = res.warnings;
        } else if (Array.isArray(obj.solves)) {
          format = 'octatimer-json';
          const res = parseOctaTimerJson(obj.solves, options.targetEvent, options.defaultEvent, nowMs);
          parsed = res.solves;
          skippedInvalid = res.skippedInvalid;
        } else {
          warnings.push('JSON object does not contain OctaTimer solves or csTimer session arrays.');
        }
      }
    } catch {
      warnings.push('Invalid JSON syntax. Try checking the file contents.');
      return { format: 'unknown', solves: [], skippedInvalid: 0, skippedDuplicates: 0, warnings };
    }
  } else {
    const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
    const firstCells = splitCsvLine(firstLine).map((c) => c.trim());
    const allCellsAreTimes = firstCells.length > 0 && firstCells.every((c) => parseTimeToken(c) !== null);
    const hasHeader = /\b(time_ms|rawms|raw_ms|scramble|penalty|timestamp|event)\b/i.test(firstLine);
    const looksCsv = hasHeader || (!allCellsAreTimes && firstLine.includes(',') && firstCells.length >= 3 && !/^\d+[\.\)]\s/.test(firstLine));
    if (looksCsv) {
      format = 'csv';
      const res = parseCsv(trimmed, options.targetEvent, options.defaultEvent, nowMs);
      parsed = res.solves;
      skippedInvalid = res.skippedInvalid;
    } else {
      const res = parseTextLines(trimmed, options.targetEvent, options.defaultEvent, nowMs);
      format = res.format;
      parsed = res.solves;
      skippedInvalid = res.skippedInvalid;
    }
  }

  let skippedDuplicates = 0;
  const existingKeys = new Set(options.existingSolves.map(solveFingerprint));
  const existingIds = new Set(options.existingSolves.map((s) => s.id));
  const seenKeys = new Set<string>();
  const finalSolves: SolveRecord[] = [];

  for (const s of parsed) {
    const fp = solveFingerprint(s);
    if (options.skipDuplicates && (existingKeys.has(fp) || seenKeys.has(fp) || existingIds.has(s.id))) {
      skippedDuplicates++;
      continue;
    }
    seenKeys.add(fp);
    // Ensure unique safe ID even when skipDuplicates is off
    const id = existingIds.has(s.id)
      ? makeSafeSolveId(`${s.id}-${Math.random().toString(36).slice(2, 6)}`)
      : s.id;
    existingIds.add(id);
    finalSolves.push({ ...s, id });
  }

  // Sort newest-first to match OctaTimer's in-memory solves order
  finalSolves.sort((a, b) => b.timestamp - a.timestamp || a.id.localeCompare(b.id));

  return {
    format,
    solves: finalSolves,
    skippedInvalid,
    skippedDuplicates,
    warnings,
  };
}

export function exportSolvesBackupJson(solves: ReadonlyArray<SolveRecord>): string {
  return JSON.stringify(
    {
      app: 'OctaTimer',
      version: 1,
      exportedAt: new Date().toISOString(),
      solves,
    },
    null,
    2,
  );
}
