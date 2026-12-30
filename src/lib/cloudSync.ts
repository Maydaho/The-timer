import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { makeSafeSolveId, solveFingerprint } from '../core/importSolves';
import {
  ALL_STATS_CARDS,
  getCubeSettings,
  resolveActivePreferences,
  sanitizeCubeSettings,
} from '../core/preferences';
import type {
  CubeSettings,
  Penalty,
  PuzzleEvent,
  SolveRecord,
  StatsCardId,
  UserPreferences,
} from '../types/app';
import { db, handleFirestoreError, OperationType } from './firebase';

const MAX_BATCH_SIZE = 400;
const MIN_TIMESTAMP = 946684800000;
const MAX_TIMESTAMP = 4102444800000;

export interface RemoteUserProfile {
  ownerId: string;
  email: string;
  displayName: string;
  cuberName: string;
  activeEvent: PuzzleEvent;
  cubeSettings: Record<PuzzleEvent, CubeSettings>;
}

function buildStrictCubeSettingsPayload(raw: CubeSettings, event: PuzzleEvent): CubeSettings {
  const safe = sanitizeCubeSettings(raw, event);
  const visibleCards = {} as Record<StatsCardId, boolean>;
  for (const id of ALL_STATS_CARDS) {
    visibleCards[id] = Boolean(safe.stats.visibleCards[id]);
  }
  return {
    theme: safe.theme.slice(0, 24) as CubeSettings['theme'],
    customColors: {
      bg: safe.customColors.bg,
      surface: safe.customColors.surface,
      surfaceMuted: safe.customColors.surfaceMuted,
      border: safe.customColors.border,
      text: safe.customColors.text,
      textMuted: safe.customColors.textMuted,
      accent: safe.customColors.accent,
      accentFg: safe.customColors.accentFg,
      ready: safe.customColors.ready,
      hold: safe.customColors.hold,
      danger: safe.customColors.danger,
    },
    mainCube: safe.mainCube.trim().slice(0, 48) || (event === 'fto' ? 'Primary FTO' : 'Primary 3x3'),
    layoutMode: safe.layoutMode,
    timerFont: safe.timerFont.slice(0, 24) as CubeSettings['timerFont'],
    uiFont: safe.uiFont.slice(0, 24) as CubeSettings['uiFont'],
    timerSizePx: Math.min(180, Math.max(44, Math.round(safe.timerSizePx))),
    timerWeight: safe.timerWeight,
    timerTracking: Math.min(0.08, Math.max(-0.06, safe.timerTracking)),
    scrambleSizePx: Math.min(30, Math.max(14, Math.round(safe.scrambleSizePx))),
    cornerRadiusPx: Math.min(24, Math.max(0, Math.round(safe.cornerRadiusPx))),
    backgroundMotif: safe.backgroundMotif.slice(0, 24) as CubeSettings['backgroundMotif'],
    surfaceStyle: safe.surfaceStyle,
    accentGlowStrength: Math.min(100, Math.max(0, Math.round(safe.accentGlowStrength))),
    panelOpacity: Math.min(100, Math.max(35, Math.round(safe.panelOpacity))),
    decimals: safe.decimals,
    density: safe.density,
    widgets: {
      showScramble: Boolean(safe.widgets.showScramble),
      showScramblePreview: Boolean(safe.widgets.showScramblePreview),
      showStatsRail: Boolean(safe.widgets.showStatsRail),
      showSolveList: Boolean(safe.widgets.showSolveList),
      showGreeting: Boolean(safe.widgets.showGreeting),
      showShortcutHints: Boolean(safe.widgets.showShortcutHints),
      showGeometryArt: Boolean(safe.widgets.showGeometryArt),
    },
    stats: {
      visibleCards,
      cardOrder: safe.stats.cardOrder.slice(0, 10),
      defaultRange: safe.stats.defaultRange,
      distributionBins: safe.stats.distributionBins,
      showMedianLine: Boolean(safe.stats.showMedianLine),
      chartStyle: safe.stats.chartStyle,
      colorScheme: safe.stats.colorScheme,
      columns: safe.stats.columns,
      heatmapWeeks: safe.stats.heatmapWeeks,
      goalMs3x3: Math.min(600000, Math.max(1000, Math.round(safe.stats.goalMs3x3))),
      goalMsFto: Math.min(600000, Math.max(1000, Math.round(safe.stats.goalMsFto))),
    },
    inspectionEnabled: Boolean(safe.inspectionEnabled),
    inspectionAudio: Boolean(safe.inspectionAudio),
    inspectionVoice: Boolean(safe.inspectionVoice),
    solveAudio: Boolean(safe.solveAudio),
    soundVolume: Math.min(1, Math.max(0, safe.soundVolume)),
    holdDelayMs: safe.holdDelayMs,
    hideUiWhileTiming: Boolean(safe.hideUiWhileTiming),
    reducedMotion: Boolean(safe.reducedMotion),
  };
}

function buildStrictSolvePayload(uid: string, solve: SolveRecord) {
  const safeId = makeSafeSolveId(solve.id);
  const safeSession = /^[a-zA-Z0-9_-]{1,64}$/.test(solve.sessionId)
    ? solve.sessionId
    : `default-${solve.event}`;
  const rawMs = Math.min(86400000, Math.max(10, Math.round(solve.rawMs)));
  const ts =
    Number.isFinite(solve.timestamp) && solve.timestamp >= MIN_TIMESTAMP && solve.timestamp <= MAX_TIMESTAMP
      ? Math.round(solve.timestamp)
      : Date.now();
  const base: Record<string, unknown> = {
    ownerId: uid,
    id: safeId,
    event: solve.event === 'fto' ? 'fto' : '3x3',
    sessionId: safeSession,
    rawMs,
    penalty: solve.penalty === '+2' || solve.penalty === 'dnf' ? solve.penalty : 'ok',
    scramble: String(solve.scramble ?? '').slice(0, 600),
    timestamp: ts,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (typeof solve.comment === 'string' && solve.comment.trim().length > 0) {
    base.comment = solve.comment.trim().slice(0, 280);
  }
  return { safeId, payload: base };
}

export function mergeSolves(
  localSolves: ReadonlyArray<SolveRecord>,
  remoteSolves: ReadonlyArray<SolveRecord>,
): { merged: SolveRecord[]; localOnly: SolveRecord[] } {
  const byId = new Map<string, SolveRecord>();
  const remoteFps = new Set<string>();

  for (const r of remoteSolves) {
    byId.set(r.id, r);
    remoteFps.add(solveFingerprint(r));
  }

  const localOnly: SolveRecord[] = [];
  for (const l of localSolves) {
    const safeId = makeSafeSolveId(l.id);
    const normalized = safeId === l.id ? l : { ...l, id: safeId };
    if (byId.has(normalized.id)) continue;
    const fp = solveFingerprint(normalized);
    if (remoteFps.has(fp)) continue;
    byId.set(normalized.id, normalized);
    localOnly.push(normalized);
  }

  const merged = [...byId.values()].sort(
    (a, b) => b.timestamp - a.timestamp || a.id.localeCompare(b.id),
  );
  return { merged, localOnly };
}

export async function loadRemoteProfile(uid: string): Promise<RemoteUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const rawSettings = (data.cubeSettings ?? {}) as Partial<Record<PuzzleEvent, unknown>>;
    return {
      ownerId: String(data.ownerId ?? uid),
      email: String(data.email ?? ''),
      displayName: String(data.displayName ?? ''),
      cuberName: String(data.cuberName ?? '').slice(0, 40),
      activeEvent: data.activeEvent === '3x3' ? '3x3' : 'fto',
      cubeSettings: {
        fto: sanitizeCubeSettings(rawSettings.fto, 'fto'),
        '3x3': sanitizeCubeSettings(rawSettings['3x3'], '3x3'),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function applyRemoteProfileToPreferences(
  current: UserPreferences,
  remote: RemoteUserProfile,
): UserPreferences {
  const nextEvent = current.activeEvent;
  return resolveActivePreferences({
    ...current,
    cuberName: remote.cuberName || current.cuberName,
    activeEvent: nextEvent,
    activeSessionId: `default-${nextEvent}`,
    mainCubeFto: remote.cubeSettings.fto.mainCube,
    mainCube3x3: remote.cubeSettings['3x3'].mainCube,
    cubeSettings: {
      fto: remote.cubeSettings.fto,
      '3x3': remote.cubeSettings['3x3'],
    },
  });
}

export async function upsertRemoteProfile(
  user: User,
  prefs: UserPreferences,
  isCreate: boolean,
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const cubeSettings = {
    fto: buildStrictCubeSettingsPayload(getCubeSettings(prefs, 'fto'), 'fto'),
    '3x3': buildStrictCubeSettingsPayload(getCubeSettings(prefs, '3x3'), '3x3'),
  };
  try {
    if (isCreate) {
      await setDoc(ref, {
        ownerId: user.uid,
        email: (user.email ?? '').slice(0, 254),
        displayName: (user.displayName ?? '').slice(0, 80),
        cuberName: prefs.cuberName.slice(0, 40),
        activeEvent: prefs.activeEvent,
        cubeSettings,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: (user.email ?? '').slice(0, 254),
        displayName: (user.displayName ?? '').slice(0, 80),
        cuberName: prefs.cuberName.slice(0, 40),
        activeEvent: prefs.activeEvent,
        cubeSettings,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function loadRemoteSolves(uid: string): Promise<SolveRecord[]> {
  const path = `users/${uid}/solves`;
  try {
    const q = query(
      collection(db, 'users', uid, 'solves'),
      where('ownerId', '==', uid),
      limit(2000),
    );
    const snap = await getDocs(q);
    const solves: SolveRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (
        typeof d.id === 'string' &&
        (d.event === 'fto' || d.event === '3x3') &&
        typeof d.rawMs === 'number' &&
        (d.penalty === 'ok' || d.penalty === '+2' || d.penalty === 'dnf') &&
        typeof d.timestamp === 'number'
      ) {
        solves.push({
          id: d.id,
          event: d.event,
          sessionId: typeof d.sessionId === 'string' ? d.sessionId : `default-${d.event}`,
          rawMs: d.rawMs,
          penalty: d.penalty,
          scramble: typeof d.scramble === 'string' ? d.scramble : '',
          timestamp: d.timestamp,
          ...(typeof d.comment === 'string' && d.comment ? { comment: d.comment } : {}),
        });
      }
    });
    return solves.sort((a, b) => b.timestamp - a.timestamp || a.id.localeCompare(b.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertRemoteSolvesBatch(
  uid: string,
  solves: ReadonlyArray<SolveRecord>,
): Promise<void> {
  if (solves.length === 0) return;
  const path = `users/${uid}/solves`;
  try {
    for (let i = 0; i < solves.length; i += MAX_BATCH_SIZE) {
      const chunk = solves.slice(i, i + MAX_BATCH_SIZE);
      const batch = writeBatch(db);
      for (const solve of chunk) {
        const { safeId, payload } = buildStrictSolvePayload(uid, solve);
        batch.set(doc(db, 'users', uid, 'solves', safeId), payload);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateRemoteSolvePenalty(
  uid: string,
  solveId: string,
  penalty: Penalty,
): Promise<void> {
  const safeId = makeSafeSolveId(solveId);
  const path = `users/${uid}/solves/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'solves', safeId), {
      penalty,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRemoteSolve(uid: string, solveId: string): Promise<void> {
  const safeId = makeSafeSolveId(solveId);
  const path = `users/${uid}/solves/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'solves', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteRemoteSolvesByIds(
  uid: string,
  solveIds: ReadonlyArray<string>,
): Promise<void> {
  if (solveIds.length === 0) return;
  const path = `users/${uid}/solves`;
  try {
    for (let i = 0; i < solveIds.length; i += MAX_BATCH_SIZE) {
      const chunk = solveIds.slice(i, i + MAX_BATCH_SIZE);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, 'users', uid, 'solves', makeSafeSolveId(id)));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
