/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AccountModal, type SyncStatus } from './components/AccountModal';
import { ImportSolvesModal } from './components/ImportSolvesModal';
import { LivingPuzzleStage } from './components/LivingPuzzleStage';
import { ScramblePreviewModal } from './components/ScramblePreviewModal';
import { SeamNavRail } from './components/SeamNavRail';
import { SessionCubePicker } from './components/SessionCubePicker';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SpaceTravelStage } from './components/SpaceTravelStage';
import { SplitThemeBackdrop } from './components/SplitThemeBackdrop';
import { StudioDrawer } from './components/StudioDrawer';
import { SettingsView } from './components/views/SettingsView';
import { StatsShellView } from './components/views/StatsShellView';
import { TimerPhase, TimerShellView } from './components/views/TimerShellView';
import { TrainerShellView } from './components/views/TrainerShellView';
import { exportSolvesBackupJson } from './core/importSolves';
import {
  applyRemoteProfileToPreferences,
  deleteRemoteSolve,
  deleteRemoteSolvesByIds,
  loadRemoteProfile,
  loadRemoteSolves,
  mergeSolves,
  updateRemoteSolvePenalty,
  upsertRemoteProfile,
  upsertRemoteSolvesBatch,
} from './lib/cloudSync';
import { auth, googleProvider } from './lib/firebase';
import { cancelInspectionSpeech, playTimerCue, speakInspectionCue } from './core/audio';
import {
  advanceOrbitState,
  getRoomLightShift,
  INITIAL_ORBIT_STATE,
  OrbitState,
} from './core/orbit';
import {
  applyCubeSettingsPatch,
  createDefaultCubeSettings,
  getCubeSettings,
  loadPreferences,
  resolveActivePreferences,
  savePreferences,
  SESSION_CUBE_PICKED_KEY,
} from './core/preferences';
import { generateScramble } from './core/scramble';
import {
  generateRealRandomStateScramble,
  popCachedScramble,
  primeScrambleQueue,
} from './core/wcaScramble';
import { resolveGlobalShortcut } from './core/shortcuts';
import {
  computeSessionStats,
  filterEventSolves,
  loadSolves,
  saveSolves,
} from './core/stats';
import {
  getActiveColors,
  getOppositeModeTheme,
  getThemeMode,
  getTimerFontFamily,
  getUiFontFamily,
} from './core/themes';
import {
  AppView,
  CubeSettings,
  Penalty,
  PuzzleEvent,
  SolveRecord,
  StatsPreferences,
  UserPreferences,
} from './types/app';

function shouldShowSessionPicker(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_CUBE_PICKED_KEY) === null;
  } catch {
    return true;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('timer');
  const [orbit, setOrbit] = useState<OrbitState>(INITIAL_ORBIT_STATE);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importBanner, setImportBanner] = useState<string | null>(null);
  const [showSessionPicker, setShowSessionPicker] = useState<boolean>(() => shouldShowSessionPicker());
  const [hoveredSessionPuzzle, setHoveredSessionPuzzle] = useState<PuzzleEvent | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [expandedScramble, setExpandedScramble] = useState<string | null>(null);

  // Firebase Auth & Cloud Sync state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const userRef = useRef<User | null>(null);
  const profileHydratedRef = useRef(false);
  const lastSavedPrefsJsonRef = useRef('');
  const syncDebounceRef = useRef<number | null>(null);
  userRef.current = user;

  // Persisted solves (newest-first) & per-event active scrambles
  const [solves, setSolves] = useState<SolveRecord[]>(() => loadSolves());
  const [scrambles, setScrambles] = useState<Record<PuzzleEvent, string>>(() => ({
    fto: generateScramble('fto'),
    '3x3': generateScramble('3x3'),
  }));
  const [lastSolveId, setLastSolveId] = useState<string | null>(null);

  // Full timer engine state
  const [timerPhase, setTimerPhase] = useState<TimerPhase>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [inspectionElapsedMs, setInspectionElapsedMs] = useState(0);
  const [inspectionPenalty, setInspectionPenalty] = useState<Penalty>('ok');

  const timerPhaseRef = useRef<TimerPhase>('idle');
  const holdTimerRef = useRef<number | null>(null);
  const runRafRef = useRef<number | null>(null);
  const inspectRafRef = useRef<number | null>(null);
  const runStartMsRef = useRef<number>(0);
  const inspectStartMsRef = useRef<number>(0);
  const inspectPenaltyRef = useRef<Penalty>('ok');
  const inspectCuesRef = useRef<{ c8: boolean; c12: boolean; p2: boolean; dnf: boolean }>({
    c8: false,
    c12: false,
    p2: false,
    dnf: false,
  });
  const stopGuardRef = useRef(false);
  const pendingInspectRef = useRef(false);
  const prefsRef = useRef(preferences);
  const scramblesRef = useRef(scrambles);
  const solvesRef = useRef(solves);

  prefsRef.current = preferences;
  scramblesRef.current = scrambles;
  solvesRef.current = solves;

  const setPhase = useCallback((next: TimerPhase) => {
    timerPhaseRef.current = next;
    setTimerPhase(next);
  }, []);

  const padState: 'idle' | 'holding' | 'ready' =
    timerPhase === 'holding' ? 'holding' : timerPhase === 'ready' ? 'ready' : 'idle';

  const ftoSolves = useMemo(() => filterEventSolves(solves, 'fto'), [solves]);
  const cubeSolves = useMemo(() => filterEventSolves(solves, '3x3'), [solves]);
  const ftoStats = useMemo(() => computeSessionStats(ftoSolves), [ftoSolves]);
  const cubeStats = useMemo(() => computeSessionStats(cubeSolves), [cubeSolves]);

  const eventSolves = preferences.activeEvent === 'fto' ? ftoSolves : cubeSolves;
  const sessionStats = preferences.activeEvent === 'fto' ? ftoStats : cubeStats;

  const ftoSettings = getCubeSettings(preferences, 'fto');
  const cubeSettings = getCubeSettings(preferences, '3x3');
  const activeCubeSettings = preferences.activeEvent === 'fto' ? ftoSettings : cubeSettings;

  // Persist solves whenever updated
  useEffect(() => {
    saveSolves(solves);
  }, [solves]);

  const stopLoops = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (runRafRef.current !== null) {
      cancelAnimationFrame(runRafRef.current);
      runRafRef.current = null;
    }
    if (inspectRafRef.current !== null) {
      cancelAnimationFrame(inspectRafRef.current);
      inspectRafRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      stopLoops();
      cancelInspectionSpeech();
    },
    [stopLoops],
  );

  // Warm up real WCA / cs0x7f random-state scramble queues sequentially so startup stays responsive
  const initialScramblesReplacedRef = useRef<{ fto: boolean; '3x3': boolean }>({
    fto: false,
    '3x3': false,
  });
  useEffect(() => {
    let active = true;
    const activeEv = prefsRef.current.activeEvent;
    const otherEv: PuzzleEvent = activeEv === 'fto' ? '3x3' : 'fto';
    const warmEvent = async (ev: PuzzleEvent) => {
      const realScramble = await generateRealRandomStateScramble(ev);
      if (!active) return;
      if (
        !initialScramblesReplacedRef.current[ev] &&
        (timerPhaseRef.current === 'idle' || timerPhaseRef.current === 'stopped')
      ) {
        initialScramblesReplacedRef.current[ev] = true;
        setScrambles((prev) => ({ ...prev, [ev]: realScramble }));
      }
      primeScrambleQueue(ev, 1);
    };
    const timer = window.setTimeout(() => {
      void warmEvent(activeEv).then(() => {
        if (!active) return;
        return warmEvent(otherEv);
      });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const nextScrambleFor = useCallback((event: PuzzleEvent, onReady?: (scramble: string) => void) => {
    initialScramblesReplacedRef.current[event] = true;
    const cached = popCachedScramble(event);
    if (cached) {
      setScrambles((prev) => ({ ...prev, [event]: cached }));
      onReady?.(cached);
      return;
    }
    const immediate = generateScramble(event);
    setScrambles((prev) => ({ ...prev, [event]: immediate }));
    onReady?.(immediate);
    void generateRealRandomStateScramble(event).then((real) => {
      if (timerPhaseRef.current === 'idle' || timerPhaseRef.current === 'stopped') {
        setScrambles((prev) => (prev[event] === immediate ? { ...prev, [event]: real } : prev));
        onReady?.(real);
      }
    });
  }, []);

  const clearImportBannerTimerRef = useRef<number | null>(null);

  const showTransientNotice = useCallback((msg: string) => {
    setImportBanner(msg);
    if (clearImportBannerTimerRef.current !== null) {
      window.clearTimeout(clearImportBannerTimerRef.current);
    }
    clearImportBannerTimerRef.current = window.setTimeout(() => {
      setImportBanner(null);
      clearImportBannerTimerRef.current = null;
    }, 4000);
  }, []);

  const syncWithCloud = useCallback(async (activeUser: User) => {
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const remoteProfile = await loadRemoteProfile(activeUser.uid);
      if (!remoteProfile) {
        await upsertRemoteProfile(activeUser, prefsRef.current, true);
      } else {
        const mergedPrefs = applyRemoteProfileToPreferences(prefsRef.current, remoteProfile);
        setPreferences(mergedPrefs);
        lastSavedPrefsJsonRef.current = JSON.stringify({
          cuberName: mergedPrefs.cuberName,
          activeEvent: mergedPrefs.activeEvent,
          cubeSettings: mergedPrefs.cubeSettings,
        });
      }

      const remoteSolves = await loadRemoteSolves(activeUser.uid);
      const { merged, localOnly } = mergeSolves(solvesRef.current, remoteSolves);
      if (localOnly.length > 0) {
        await upsertRemoteSolvesBatch(activeUser.uid, localOnly);
      }
      setSolves(merged);
      profileHydratedRef.current = true;
      setSyncStatus('synced');
      setLastSyncedAt(Date.now());
    } catch (err) {
      console.error('Cloud sync failed:', err);
      setSyncStatus('error');
      setSyncError('Could not sync with your account. Your local solves are still saved.');
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        profileHydratedRef.current = false;
        setSyncStatus('idle');
        setSyncError(null);
        setLastSyncedAt(null);
        return;
      }
      void syncWithCloud(nextUser);
    });
    return () => unsub();
  }, [syncWithCloud]);

  // Debounced settings sync to Firestore when signed in & hydrated
  useEffect(() => {
    if (!user || !profileHydratedRef.current) return;
    const signature = JSON.stringify({
      cuberName: preferences.cuberName,
      activeEvent: preferences.activeEvent,
      cubeSettings: preferences.cubeSettings,
    });
    if (signature === lastSavedPrefsJsonRef.current) return;

    if (syncDebounceRef.current !== null) {
      window.clearTimeout(syncDebounceRef.current);
    }
    syncDebounceRef.current = window.setTimeout(() => {
      syncDebounceRef.current = null;
      const activeUser = userRef.current;
      if (!activeUser) return;
      lastSavedPrefsJsonRef.current = signature;
      setSyncStatus('syncing');
      upsertRemoteProfile(activeUser, preferences, false)
        .then(() => {
          setSyncStatus('synced');
          setLastSyncedAt(Date.now());
          setSyncError(null);
        })
        .catch(() => {
          setSyncStatus('error');
          setSyncError('Settings saved locally; cloud sync will retry next change.');
        });
    }, 1500);

    return () => {
      if (syncDebounceRef.current !== null) {
        window.clearTimeout(syncDebounceRef.current);
      }
    };
  }, [user, preferences]);

  const handleSignIn = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      setSyncError('Google sign-in could not complete. Please try again.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setSyncError(null);
    try {
      await signOut(auth);
      showTransientNotice('Signed out. Local solves remain saved.');
    } catch {
      setSyncError('Could not sign out right now.');
    }
  }, [showTransientNotice]);

  const handleImportSolves = useCallback(
    (imported: SolveRecord[]) => {
      if (imported.length === 0) return;
      setSolves((prev) =>
        [...imported, ...prev].sort((a, b) => b.timestamp - a.timestamp || a.id.localeCompare(b.id)),
      );
      showTransientNotice(
        `Imported ${imported.length} ${imported.length === 1 ? 'solve' : 'solves'}.`,
      );
      const activeUser = userRef.current;
      if (activeUser && profileHydratedRef.current) {
        setSyncStatus('syncing');
        upsertRemoteSolvesBatch(activeUser.uid, imported)
          .then(() => {
            setSyncStatus('synced');
            setLastSyncedAt(Date.now());
          })
          .catch(() => {
            setSyncStatus('error');
            setSyncError('Imported locally; cloud sync failed.');
          });
      }
    },
    [showTransientNotice],
  );

  const handleExportBackup = useCallback(() => {
    const blob = new Blob([exportSolvesBackupJson(solvesRef.current)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `octatimer-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, []);

  const togglePenalty = useCallback((id: string, penalty: '+2' | 'dnf') => {
    let nextPenalty: Penalty = 'ok';
    setSolves((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        nextPenalty = s.penalty === penalty ? 'ok' : penalty;
        return { ...s, penalty: nextPenalty };
      }),
    );
    const activeUser = userRef.current;
    if (activeUser && profileHydratedRef.current) {
      updateRemoteSolvePenalty(activeUser.uid, id, nextPenalty)
        .then(() => setLastSyncedAt(Date.now()))
        .catch(() => setSyncStatus('error'));
    }
  }, []);

  const deleteSolve = useCallback((id: string) => {
    setSolves((prev) => prev.filter((s) => s.id !== id));
    setLastSolveId((cur) => (cur === id ? null : cur));
    const activeUser = userRef.current;
    if (activeUser && profileHydratedRef.current) {
      deleteRemoteSolve(activeUser.uid, id)
        .then(() => setLastSyncedAt(Date.now()))
        .catch(() => setSyncStatus('error'));
    }
  }, []);

  const clearEventSolves = useCallback((event: PuzzleEvent) => {
    const toRemove = solvesRef.current.filter((s) => s.event === event).map((s) => s.id);
    setSolves((prev) => prev.filter((s) => s.event !== event));
    setLastSolveId(null);
    const activeUser = userRef.current;
    if (activeUser && profileHydratedRef.current && toRemove.length > 0) {
      deleteRemoteSolvesByIds(activeUser.uid, toRemove)
        .then(() => setLastSyncedAt(Date.now()))
        .catch(() => setSyncStatus('error'));
    }
  }, []);

  const startInspection = useCallback(() => {
    stopLoops();
    inspectStartMsRef.current = performance.now();
    inspectPenaltyRef.current = 'ok';
    inspectCuesRef.current = { c8: false, c12: false, p2: false, dnf: false };
    setInspectionElapsedMs(0);
    setInspectionPenalty('ok');
    setElapsedMs(0);
    setPhase('inspecting');

    const tick = () => {
      if (
        timerPhaseRef.current !== 'inspecting' &&
        timerPhaseRef.current !== 'holding' &&
        timerPhaseRef.current !== 'ready'
      ) {
        return;
      }
      const p = prefsRef.current;
      const dt = performance.now() - inspectStartMsRef.current;
      setInspectionElapsedMs(dt);

      const cues = inspectCuesRef.current;
      if (dt >= 8000 && !cues.c8) {
        cues.c8 = true;
        if (p.inspectionVoice) speakInspectionCue('inspect-8', p.soundVolume);
        if (p.inspectionAudio) playTimerCue('inspect-8', p.soundVolume);
      }
      if (dt >= 12000 && !cues.c12) {
        cues.c12 = true;
        if (p.inspectionVoice) speakInspectionCue('inspect-12', p.soundVolume);
        if (p.inspectionAudio) playTimerCue('inspect-12', p.soundVolume);
      }
      if (dt >= 15000 && !cues.p2) {
        cues.p2 = true;
        inspectPenaltyRef.current = '+2';
        setInspectionPenalty('+2');
        if (p.inspectionVoice) speakInspectionCue('inspect-plus2', p.soundVolume);
        if (p.inspectionAudio) playTimerCue('inspect-plus2', p.soundVolume);
      }
      if (dt >= 17000 && !cues.dnf) {
        cues.dnf = true;
        inspectPenaltyRef.current = 'dnf';
        setInspectionPenalty('dnf');
        if (p.inspectionVoice) speakInspectionCue('inspect-dnf', p.soundVolume);
        if (p.inspectionAudio) playTimerCue('inspect-dnf', p.soundVolume);
      }

      if (
        timerPhaseRef.current === 'inspecting' ||
        timerPhaseRef.current === 'holding' ||
        timerPhaseRef.current === 'ready'
      ) {
        inspectRafRef.current = requestAnimationFrame(tick);
      }
    };
    inspectRafRef.current = requestAnimationFrame(tick);
  }, [setPhase, stopLoops]);

  const startRunning = useCallback(() => {
    cancelInspectionSpeech();
    if (inspectRafRef.current !== null) {
      cancelAnimationFrame(inspectRafRef.current);
      inspectRafRef.current = null;
    }
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    runStartMsRef.current = performance.now();
    setElapsedMs(0);
    setPhase('running');

    const p = prefsRef.current;
    if (p.solveAudio) playTimerCue('start', p.soundVolume);

    const tick = () => {
      if (timerPhaseRef.current !== 'running') return;
      setElapsedMs(performance.now() - runStartMsRef.current);
      runRafRef.current = requestAnimationFrame(tick);
    };
    runRafRef.current = requestAnimationFrame(tick);
  }, [setPhase]);

  const stopRunning = useCallback(() => {
    const rawMs = Math.max(10, Math.round(performance.now() - runStartMsRef.current));
    if (runRafRef.current !== null) {
      cancelAnimationFrame(runRafRef.current);
      runRafRef.current = null;
    }
    const p = prefsRef.current;
    const penalty: Penalty = inspectPenaltyRef.current;
    const activeEvent = p.activeEvent;
    const solveScramble = scramblesRef.current[activeEvent];

    const record: SolveRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      event: activeEvent,
      sessionId: `default-${activeEvent}`,
      rawMs,
      penalty,
      scramble: solveScramble,
      timestamp: Date.now(),
    };

    const prevBest = computeSessionStats(filterEventSolves(solvesRef.current, activeEvent)).best;
    const eff = penalty === 'dnf' ? null : penalty === '+2' ? rawMs + 2000 : rawMs;
    const isPb = eff !== null && (prevBest === null || eff < prevBest);

    setSolves((prev) => [record, ...prev]);
    setLastSolveId(record.id);
    setElapsedMs(rawMs);
    setInspectionElapsedMs(0);
    setInspectionPenalty('ok');
    inspectPenaltyRef.current = 'ok';
    setPhase('stopped');
    nextScrambleFor(activeEvent);

    const activeUser = userRef.current;
    if (activeUser && profileHydratedRef.current) {
      upsertRemoteSolvesBatch(activeUser.uid, [record])
        .then(() => setLastSyncedAt(Date.now()))
        .catch(() => setSyncStatus('error'));
    }

    if (p.solveAudio) {
      playTimerCue(isPb ? 'pb' : 'stop', p.soundVolume);
    }
  }, [nextScrambleFor, setPhase]);

  const cancelTiming = useCallback(() => {
    stopLoops();
    cancelInspectionSpeech();
    pendingInspectRef.current = false;
    setInspectionElapsedMs(0);
    setInspectionPenalty('ok');
    inspectPenaltyRef.current = 'ok';
    setElapsedMs(0);
    setPhase('idle');
  }, [setPhase, stopLoops]);

  const startHold = useCallback(() => {
    if (stopGuardRef.current) return;
    const phase = timerPhaseRef.current;
    const p = prefsRef.current;

    if (phase === 'running') {
      stopGuardRef.current = true;
      stopRunning();
      return;
    }

    if (p.inspectionEnabled && (phase === 'idle' || phase === 'stopped')) {
      pendingInspectRef.current = true;
      return;
    }

    if (phase === 'holding' || phase === 'ready') return;

    const returningFromInspect = phase === 'inspecting';
    if (p.holdDelayMs === 0) {
      setPhase('ready');
      if (p.solveAudio) playTimerCue('ready', p.soundVolume);
      return;
    }

    setPhase('holding');
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      if (timerPhaseRef.current === 'holding') {
        setPhase('ready');
        if (prefsRef.current.solveAudio) {
          playTimerCue('ready', prefsRef.current.soundVolume);
        }
      }
    }, returningFromInspect ? Math.min(p.holdDelayMs, 300) : p.holdDelayMs);
  }, [setPhase, stopRunning]);

  const endHold = useCallback(() => {
    if (stopGuardRef.current) {
      stopGuardRef.current = false;
      return;
    }

    if (pendingInspectRef.current) {
      pendingInspectRef.current = false;
      startInspection();
      return;
    }

    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    const phase = timerPhaseRef.current;
    if (phase === 'ready') {
      startRunning();
    } else if (phase === 'holding') {
      setPhase(inspectRafRef.current !== null ? 'inspecting' : lastSolveId ? 'stopped' : 'idle');
    }
  }, [lastSolveId, setPhase, startInspection, startRunning]);

  const updateCubeSettings = useCallback((patch: Partial<CubeSettings>) => {
    setPreferences((prev) => applyCubeSettingsPatch(prev, prev.activeEvent, patch));
  }, []);

  const updateStatsPreferences = useCallback((patch: Partial<StatsPreferences>) => {
    setPreferences((prev) => {
      const current = getCubeSettings(prev, prev.activeEvent);
      return applyCubeSettingsPatch(prev, prev.activeEvent, {
        stats: { ...current.stats, ...patch },
      });
    });
  }, []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const nextEvent = patch.activeEvent ?? prev.activeEvent;
      let next: UserPreferences = {
        ...prev,
        ...(patch.activeEvent !== undefined ? { activeEvent: nextEvent } : {}),
        ...(patch.activeSessionId !== undefined
          ? { activeSessionId: patch.activeSessionId }
          : patch.activeEvent !== undefined
            ? { activeSessionId: `default-${nextEvent}` }
            : {}),
        ...(patch.cuberName !== undefined ? { cuberName: patch.cuberName } : {}),
      };

      // Route all cube-scoped fields ONLY into the target cube's independent CubeSettings
      const cubePatch: Partial<CubeSettings> = {};
      const cubeKeys: ReadonlyArray<keyof CubeSettings> = [
        'theme',
        'customColors',
        'layoutMode',
        'timerFont',
        'uiFont',
        'timerSizePx',
        'timerWeight',
        'timerTracking',
        'scrambleSizePx',
        'cornerRadiusPx',
        'backgroundMotif',
        'surfaceStyle',
        'accentGlowStrength',
        'panelOpacity',
        'decimals',
        'density',
        'widgets',
        'stats',
        'inspectionEnabled',
        'inspectionAudio',
        'inspectionVoice',
        'solveAudio',
        'soundVolume',
        'holdDelayMs',
        'hideUiWhileTiming',
        'reducedMotion',
      ];
      for (const key of cubeKeys) {
        if (patch[key as keyof UserPreferences] !== undefined) {
          (cubePatch as Record<string, unknown>)[key] = patch[key as keyof UserPreferences];
        }
      }

      if (patch.mainCubeFto !== undefined) {
        next = applyCubeSettingsPatch(next, 'fto', { mainCube: patch.mainCubeFto });
      }
      if (patch.mainCube3x3 !== undefined) {
        next = applyCubeSettingsPatch(next, '3x3', { mainCube: patch.mainCube3x3 });
      }

      if (Object.keys(cubePatch).length > 0) {
        next = applyCubeSettingsPatch(next, prev.activeEvent, cubePatch);
      }

      return resolveActivePreferences(next);
    });
  }, []);

  const switchActiveEvent = useCallback((event: PuzzleEvent) => {
    setPreferences((prev) => {
      if (prev.activeEvent === event) return prev;
      return resolveActivePreferences({
        ...prev,
        activeEvent: event,
        activeSessionId: `default-${event}`,
      });
    });
    setLastSolveId(null);
  }, []);

  const handlePickSessionCube = useCallback((event: PuzzleEvent) => {
    try {
      window.sessionStorage.setItem(SESSION_CUBE_PICKED_KEY, event);
    } catch {
      // Ignore storage errors
    }
    setPreferences((prev) =>
      resolveActivePreferences({
        ...prev,
        activeEvent: event,
        activeSessionId: `default-${event}`,
      }),
    );
    setActiveView('timer');
    setLastSolveId(null);
    setHoveredSessionPuzzle(null);
    setShowSessionPicker(false);
  }, []);

  const updateCuberName = useCallback((name: string) => {
    setPreferences((prev) => ({ ...prev, cuberName: name.slice(0, 40) }));
  }, []);

  const resetActiveCubeSettings = useCallback(() => {
    setPreferences((prev) =>
      applyCubeSettingsPatch(prev, prev.activeEvent, createDefaultCubeSettings(prev.activeEvent)),
    );
  }, []);

  const navigateToView = useCallback(
    (nextView: AppView) => {
      if (nextView === 'trainer' && preferences.activeEvent === '3x3') return;
      if (
        nextView !== 'timer' &&
        timerPhaseRef.current !== 'idle' &&
        timerPhaseRef.current !== 'stopped'
      ) {
        cancelTiming();
      }
      setActiveView((prevView) => {
        if (prevView === nextView) return prevView;
        setOrbit((prevOrbit) =>
          advanceOrbitState(prevOrbit, nextView, preferences.activeEvent, prevView),
        );
        return nextView;
      });
    },
    [cancelTiming, preferences.activeEvent],
  );

  // Reset active timer readout whenever switching between FTO and 3x3
  const prevActiveEventRef = useRef<PuzzleEvent>(preferences.activeEvent);
  useEffect(() => {
    if (prevActiveEventRef.current !== preferences.activeEvent) {
      prevActiveEventRef.current = preferences.activeEvent;
      stopLoops();
      pendingInspectRef.current = false;
      stopGuardRef.current = false;
      setInspectionElapsedMs(0);
      setInspectionPenalty('ok');
      inspectPenaltyRef.current = 'ok';
      setElapsedMs(0);
      setLastSolveId(null);
      setPhase('idle');
    }
  }, [preferences.activeEvent, setPhase, stopLoops]);

  // If user switches to 3x3 while on Trainer (which is FTO-only), smoothly return to Timer
  useEffect(() => {
    if (preferences.activeEvent === '3x3' && activeView === 'trainer') {
      setActiveView('timer');
      setOrbit((prevOrbit) => advanceOrbitState(prevOrbit, 'timer', '3x3', 'trainer'));
    }
  }, [preferences.activeEvent, activeView]);

  const ftoColors = getActiveColors(ftoSettings.theme, ftoSettings.customColors);
  const cubeColors = getActiveColors(cubeSettings.theme, cubeSettings.customColors);
  const colors = getActiveColors(activeCubeSettings.theme, activeCubeSettings.customColors);
  const mode = getThemeMode(activeCubeSettings.theme, activeCubeSettings.customColors);

  // Sync live custom CSS variables onto <html> from active cube's independent settings
  useEffect(() => {
    const root = document.documentElement;

    root.setAttribute('data-theme', activeCubeSettings.theme);
    root.setAttribute('data-surface', activeCubeSettings.surfaceStyle);
    root.setAttribute('data-reduced-motion', String(activeCubeSettings.reducedMotion));
    root.setAttribute('data-density', activeCubeSettings.density);

    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    root.style.setProperty('--ot-bg', colors.bg);
    root.style.setProperty('--ot-surface', colors.surface);
    root.style.setProperty('--ot-surface-muted', colors.surfaceMuted);
    root.style.setProperty('--ot-border', colors.border);
    root.style.setProperty('--ot-text', colors.text);
    root.style.setProperty('--ot-text-muted', colors.textMuted);
    root.style.setProperty('--ot-text-subtle', colors.textMuted);
    root.style.setProperty('--ot-accent', colors.accent);
    root.style.setProperty('--ot-accent-hover', colors.accent);
    root.style.setProperty('--ot-accent-fg', colors.accentFg);
    root.style.setProperty('--ot-ready', colors.ready);
    root.style.setProperty('--ot-hold', colors.hold);
    root.style.setProperty('--ot-danger', colors.danger);

    root.style.setProperty('--ot-ui-font', getUiFontFamily(activeCubeSettings.uiFont));
    root.style.setProperty('--ot-timer-font', getTimerFontFamily(activeCubeSettings.timerFont));
    root.style.setProperty('--ot-radius', `${activeCubeSettings.cornerRadiusPx}px`);
    root.style.setProperty(
      '--ot-glow-opacity',
      String((activeCubeSettings.accentGlowStrength / 100) * 0.28),
    );
    root.style.setProperty('--ot-panel-opacity', String(activeCubeSettings.panelOpacity / 100));

    savePreferences(preferences);
  }, [preferences, activeCubeSettings, colors, mode]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (showSessionPicker) return;

      const target = event.target as HTMLElement | null;
      const isTyping =
        target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName.toUpperCase());

      if (timerPhaseRef.current === 'running' && activeView === 'timer') {
        if (event.key === 'Escape') {
          event.preventDefault();
          cancelTiming();
          return;
        }
        if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key) && !event.repeat) {
          event.preventDefault();
          stopGuardRef.current = true;
          stopRunning();
          return;
        }
        return;
      }

      if (event.key === 'Escape' && timerPhaseRef.current === 'inspecting') {
        event.preventDefault();
        cancelTiming();
        return;
      }

      if (
        event.code === 'Space' &&
        activeView === 'timer' &&
        !isTyping &&
        !shortcutsOpen &&
        !studioOpen &&
        !accountOpen &&
        !importOpen &&
        expandedScramble === null
      ) {
        event.preventDefault();
        if (!event.repeat) startHold();
        return;
      }

      const action = resolveGlobalShortcut({
        key: event.key,
        code: event.code,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        targetTag: target?.tagName,
        activeEvent: preferences.activeEvent,
      });

      if (!action) return;

      switch (action.type) {
        case 'navigate':
          event.preventDefault();
          setShortcutsOpen(false);
          setStudioOpen(false);
          navigateToView(action.view);
          break;
        case 'toggle-event':
          event.preventDefault();
          switchActiveEvent(prefsRef.current.activeEvent === '3x3' ? 'fto' : '3x3');
          break;
        case 'toggle-theme':
          event.preventDefault();
          setPreferences((prev) => {
            const cur = getCubeSettings(prev, prev.activeEvent);
            const nextTheme = getOppositeModeTheme(cur.theme, cur.customColors);
            return applyCubeSettingsPatch(prev, prev.activeEvent, { theme: nextTheme });
          });
          break;
        case 'toggle-focus':
          event.preventDefault();
          setPreferences((prev) => {
            const cur = getCubeSettings(prev, prev.activeEvent);
            return applyCubeSettingsPatch(prev, prev.activeEvent, {
              layoutMode: cur.layoutMode === 'focus' ? 'standard' : 'focus',
            });
          });
          break;
        case 'toggle-shortcuts':
          event.preventDefault();
          setStudioOpen(false);
          setShortcutsOpen((open) => !open);
          break;
        case 'next-scramble':
          event.preventDefault();
          nextScrambleFor(prefsRef.current.activeEvent);
          break;
        case 'toggle-plus2': {
          event.preventDefault();
          const latest = filterEventSolves(solvesRef.current, prefsRef.current.activeEvent)[0];
          if (latest) togglePenalty(latest.id, '+2');
          break;
        }
        case 'toggle-dnf': {
          event.preventDefault();
          const latest = filterEventSolves(solvesRef.current, prefsRef.current.activeEvent)[0];
          if (latest) togglePenalty(latest.id, 'dnf');
          break;
        }
        case 'delete-latest': {
          event.preventDefault();
          const latest = filterEventSolves(solvesRef.current, prefsRef.current.activeEvent)[0];
          if (latest) deleteSolve(latest.id);
          break;
        }
        case 'close-modal':
          setShortcutsOpen(false);
          setStudioOpen(false);
          setAccountOpen(false);
          setImportOpen(false);
          setExpandedScramble(null);
          break;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (showSessionPicker) return;
      if (event.code === 'Space') {
        endHold();
      } else if (stopGuardRef.current && timerPhaseRef.current !== 'running') {
        stopGuardRef.current = false;
      }
    };

    const handleBlur = () => {
      stopGuardRef.current = false;
      pendingInspectRef.current = false;
      if (timerPhaseRef.current === 'holding' || timerPhaseRef.current === 'ready') {
        endHold();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [
    showSessionPicker,
    activeView,
    preferences.activeEvent,
    shortcutsOpen,
    studioOpen,
    accountOpen,
    importOpen,
    expandedScramble,
    startHold,
    endHold,
    stopRunning,
    cancelTiming,
    nextScrambleFor,
    togglePenalty,
    deleteSolve,
    navigateToView,
    switchActiveEvent,
  ]);

  const roomLightShift = getRoomLightShift(orbit.step);
  const isZenRunning =
    activeCubeSettings.hideUiWhileTiming && timerPhase === 'running' && activeView === 'timer';

  const renderView = useCallback(
    (view: AppView) => {
      switch (view) {
        case 'timer':
          return (
            <TimerShellView
              preferences={preferences}
              padState={padState}
              timerPhase={timerPhase}
              elapsedMs={elapsedMs}
              inspectionElapsedMs={inspectionElapsedMs}
              inspectionPenalty={inspectionPenalty}
              scramble={scrambles[preferences.activeEvent]}
              eventSolves={eventSolves}
              sessionStats={sessionStats}
              lastSolveId={lastSolveId}
              onHoldStart={startHold}
              onHoldEnd={endHold}
              onNextScramble={() => nextScrambleFor(preferences.activeEvent)}
              onTogglePenalty={togglePenalty}
              onDeleteSolve={deleteSolve}
              onUpdatePreferences={updatePreferences}
              onNavigate={navigateToView}
              onExpandScramble={setExpandedScramble}
              onOpenAccount={() => setAccountOpen(true)}
              accountSignedIn={user !== null}
              accountInitial={user ? (user.displayName || user.email || 'O').trim().slice(0, 1).toUpperCase() : null}
            />
          );
        case 'stats':
          return (
            <StatsShellView
              activeEvent={preferences.activeEvent}
              decimals={activeCubeSettings.decimals}
              eventSolves={eventSolves}
              statsPreferences={activeCubeSettings.stats}
              onUpdateStatsPreferences={updateStatsPreferences}
              onTogglePenalty={togglePenalty}
              onDeleteSolve={deleteSolve}
              onClearEventSolves={clearEventSolves}
              onNavigate={navigateToView}
              onExpandScramble={setExpandedScramble}
              onOpenImport={() => setImportOpen(true)}
            />
          );
        case 'trainer':
          return <TrainerShellView />;
        case 'settings':
          return (
            <SettingsView
              activeEvent={preferences.activeEvent}
              cuberName={preferences.cuberName}
              settings={activeCubeSettings}
              onChangeEvent={switchActiveEvent}
              onUpdateCuberName={updateCuberName}
              onUpdateSettings={updateCubeSettings}
              onResetCubeSettings={resetActiveCubeSettings}
              onOpenShortcuts={() => setShortcutsOpen(true)}
              onOpenAccount={() => setAccountOpen(true)}
              onOpenImport={() => setImportOpen(true)}
              accountSignedIn={user !== null}
            />
          );
      }
    },
    [
      preferences,
      activeCubeSettings,
      user,
      padState,
      timerPhase,
      elapsedMs,
      inspectionElapsedMs,
      inspectionPenalty,
      scrambles,
      eventSolves,
      sessionStats,
      lastSolveId,
      startHold,
      endHold,
      nextScrambleFor,
      togglePenalty,
      deleteSolve,
      clearEventSolves,
      updatePreferences,
      updateStatsPreferences,
      updateCubeSettings,
      updateCuberName,
      switchActiveEvent,
      resetActiveCubeSettings,
      navigateToView,
    ],
  );

  return (
    <MotionConfig reducedMotion={activeCubeSettings.reducedMotion ? 'always' : 'user'}>
      <div
        className="ot-canvas-backdrop relative flex h-[100dvh] w-full flex-col overflow-hidden text-[var(--ot-text)]"
        data-motif={showSessionPicker ? 'clean' : activeCubeSettings.backgroundMotif}
        data-view={activeView}
        data-event={preferences.activeEvent}
      >
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        {showSessionPicker ? (
          <SplitThemeBackdrop
            ftoSettings={ftoSettings}
            cubeSettings={cubeSettings}
            hoveredPuzzle={hoveredSessionPuzzle}
          />
        ) : (
          <>
            {/* Volumetric corner ambient glow shifting gently as the world orbits */}
            <div
              aria-hidden="true"
              className="ot-ps5-light"
              style={{
                transform: activeCubeSettings.reducedMotion
                  ? 'none'
                  : `translate3d(${roomLightShift.x}px, ${roomLightShift.y}px, 0) scale(1.06)`,
              }}
            />
            {activeCubeSettings.backgroundMotif !== 'clean' && (
              <div aria-hidden="true" className="ot-ps5-ray" style={{ opacity: 0.85 }} />
            )}

            {activeCubeSettings.backgroundMotif !== 'clean' && (
              <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                {[
                  { x: '9%', y: '14%', s: 2.5, dur: '13s', delay: '0s' },
                  { x: '18%', y: '24%', s: 1.8, dur: '17s', delay: '-4s' },
                  { x: '27%', y: '11%', s: 2, dur: '15s', delay: '-7s' },
                  { x: '14%', y: '38%', s: 1.5, dur: '19s', delay: '-2s' },
                  { x: '34%', y: '28%', s: 2.2, dur: '16s', delay: '-9s' },
                  { x: '22%', y: '46%', s: 1.6, dur: '14s', delay: '-5s' },
                ].map((m, idx) => (
                  <span
                    key={idx}
                    className="ot-mote absolute rounded-full"
                    style={{
                      left: m.x,
                      top: m.y,
                      width: `${m.s}px`,
                      height: `${m.s}px`,
                      backgroundColor: 'var(--ot-accent)',
                      boxShadow: '0 0 8px var(--ot-accent)',
                      ['--mote-dur' as string]: m.dur,
                      ['--mote-delay' as string]: m.delay,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Atmospheric perimeter vignette */}
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-[2]"
              style={{
                boxShadow: 'inset 0 0 110px color-mix(in srgb, var(--ot-bg) 56%, transparent)',
              }}
            />
          </>
        )}

        {/* Living Three.js 3D Stage — shows both cubes on session welcome, active cube only afterwards */}
        <LivingPuzzleStage
          activeView={activeView}
          orbitStep={orbit.step}
          activeEvent={preferences.activeEvent}
          studioThemeScope={preferences.activeEvent}
          accentHex={colors.accent}
          ftoAccentHex={ftoColors.accent}
          cubeAccentHex={cubeColors.accent}
          bgHex={colors.bg}
          secondaryHex={colors.ready}
          mode={mode}
          glowStrength={activeCubeSettings.accentGlowStrength}
          visible={activeCubeSettings.widgets.showGeometryArt}
          padState={padState}
          reducedMotion={activeCubeSettings.reducedMotion}
          pickerMode={showSessionPicker}
        />

        {/* First-time-each-session Dual-Cube Picker */}
        {showSessionPicker ? (
          <SessionCubePicker
            cuberName={preferences.cuberName}
            ftoSettings={ftoSettings}
            cubeSettings={cubeSettings}
            ftoStats={ftoStats}
            cubeStats={cubeStats}
            hoveredPuzzle={hoveredSessionPuzzle}
            onHoverPuzzle={setHoveredSessionPuzzle}
            onSelectPuzzle={handlePickSessionCube}
          />
        ) : (
          <>
            <main
              id="main-content"
              tabIndex={-1}
              className="relative z-10 flex flex-1 min-h-0 flex-col overflow-hidden"
            >
              <SpaceTravelStage
                activeView={activeView}
                activeEvent={preferences.activeEvent}
                orbitStep={orbit.step}
                reducedMotion={activeCubeSettings.reducedMotion}
                renderView={renderView}
              />
            </main>

            <div
              className={`fixed inset-x-0 bottom-3 z-30 flex justify-center pointer-events-none transition-opacity duration-200 ${
                isZenRunning ? 'opacity-0' : 'opacity-100'
              }`}
              style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
            >
              <div className={isZenRunning ? 'pointer-events-none' : 'pointer-events-auto'}>
                <SeamNavRail
                  activeView={activeView}
                  activeEvent={preferences.activeEvent}
                  onSelectView={navigateToView}
                />
              </div>
            </div>
          </>
        )}

        <StudioDrawer
          open={studioOpen}
          preferences={preferences}
          onUpdatePreferences={updatePreferences}
          onResetPreferences={resetActiveCubeSettings}
          onClose={() => setStudioOpen(false)}
        />

        <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

        <AccountModal
          open={accountOpen}
          authReady={authReady}
          user={user}
          syncStatus={syncStatus}
          syncError={syncError}
          lastSyncedAt={lastSyncedAt}
          ftoCount={ftoSolves.length}
          cubeCount={cubeSolves.length}
          onClose={() => setAccountOpen(false)}
          onSignIn={() => { void handleSignIn(); }}
          onSignOut={() => { void handleSignOut(); }}
          onSyncNow={() => { if (user) void syncWithCloud(user); }}
          onOpenImport={() => setImportOpen(true)}
          onExportBackup={handleExportBackup}
        />

        <ImportSolvesModal
          open={importOpen}
          defaultEvent={preferences.activeEvent}
          decimals={activeCubeSettings.decimals}
          existingSolves={solves}
          isSignedIn={user !== null}
          onClose={() => setImportOpen(false)}
          onConfirmImport={handleImportSolves}
        />

        {importBanner && (
          <div
            role="status"
            data-testid="import-toast"
            className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-[var(--ot-border)] px-4 py-2 text-xs font-semibold text-[var(--ot-text)] shadow-lg"
            style={{ backgroundColor: 'var(--ot-surface-panel)' }}
          >
            {importBanner}
          </div>
        )}

        <ScramblePreviewModal
          open={expandedScramble !== null}
          event={preferences.activeEvent}
          scramble={expandedScramble ?? scrambles[preferences.activeEvent]}
          timerFontFamily={getTimerFontFamily(activeCubeSettings.timerFont)}
          onClose={() => setExpandedScramble(null)}
          onNextScramble={
            activeView === 'timer' && expandedScramble === scrambles[preferences.activeEvent]
              ? () => {
                  let lastShown = expandedScramble;
                  nextScrambleFor(preferences.activeEvent, (fresh) => {
                    const prevShown = lastShown;
                    lastShown = fresh;
                    setExpandedScramble((curr) => (curr === prevShown ? fresh : curr));
                  });
                }
              : undefined
          }
        />
      </div>
    </MotionConfig>
  );
}
