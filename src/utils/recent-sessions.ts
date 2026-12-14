import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { getSavedPracticeTiming, type SavedPracticeTiming } from './practice-preferences';

const RECENT_SESSIONS_KEY = '@calmmind/recent_sessions_v1';
const MAX_RECENT_ITEMS = 5;

export type RecentSessionItem = {
  id: string;
  mode: 'breathe' | 'meditate';
  timestamp: number;
};

/** Default starter practice for new installs when no session has been completed yet. */
export const DEFAULT_RECENT_SESSION: RecentSessionItem = {
  id: 'calm',
  mode: 'breathe',
  timestamp: Date.now(),
};

/** Load the list of recently practiced techniques from on-device local storage. */
export async function getRecentSessions(): Promise<RecentSessionItem[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

/** Record a technique as recently used. Deduplicates and keeps the latest up to 5 items. */
export async function saveRecentSession(id: string, mode: 'breathe' | 'meditate'): Promise<void> {
  try {
    const current = await getRecentSessions();
    const filtered = current.filter((item) => item.id !== id);
    const updated: RecentSessionItem[] = [
      { id, mode, timestamp: Date.now() },
      ...filtered,
    ].slice(0, MAX_RECENT_ITEMS);

    await AsyncStorage.setItem(RECENT_SESSIONS_KEY, JSON.stringify(updated));
  } catch {
    // Fail silently without disrupting user session
  }
}

/** Hook to observe the latest recent session on the Home screen. */
export function useRecentSession() {
  const [recentList, setRecentList] = useState<RecentSessionItem[]>([]);
  const [recent, setRecent] = useState<RecentSessionItem>(DEFAULT_RECENT_SESSION);
  const [savedTiming, setSavedTiming] = useState<SavedPracticeTiming | null>(null);
  const [isNewUser, setIsNewUser] = useState(true);
  const [loading, setLoading] = useState(true);
  const requestIdRef = useRef(0);
  const isMountedRef = useRef(true);
  const lastSnapshotKeyRef = useRef<string | null>(null);

  const loadLatest = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    const list = await getRecentSessions();
    const hasHistory = list.length > 0;
    const latest = hasHistory ? list[0] : DEFAULT_RECENT_SESSION;
    const timing = hasHistory ? await getSavedPracticeTiming(latest.id, latest.mode) : null;

    if (!isMountedRef.current || reqId !== requestIdRef.current) return;

    const snapshotKey = [
      hasHistory ? '1' : '0',
      list.map((item) => `${item.mode}:${item.id}:${item.timestamp}`).join('|'),
      timing ? `${timing.isOpenFlow ? 'open' : timing.minutes}` : 'none',
    ].join('::');

    if (lastSnapshotKeyRef.current === snapshotKey) {
      setLoading((prev) => (prev ? false : prev));
      return;
    }
    lastSnapshotKeyRef.current = snapshotKey;

    setRecentList(list);
    setRecent(latest);
    setSavedTiming(timing);
    setIsNewUser(!hasHistory);
    setLoading(false);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void loadLatest();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadLatest]);

  return { recent, recentList, savedTiming, isNewUser, loading, refresh: loadLatest };
}
