import type { LeaderboardEntry } from '../types/game';

const STORAGE_KEY = 'santas_word_run_leaderboard_v1';
const LAST_NAME_KEY = 'santas_word_run_last_player_v1';
const MAX_ENTRIES = 30;

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is LeaderboardEntry =>
          item &&
          typeof item.id === 'string' &&
          typeof item.playerName === 'string' &&
          typeof item.totalScore === 'number'
      )
      .sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        return a.catchTimeSec - b.catchTimeSec;
      })
      .slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

export function saveLeaderboardEntry(
  entry: Omit<LeaderboardEntry, 'id' | 'dateIso'>
): LeaderboardEntry[] {
  const existing = loadLeaderboard();
  const nextEntry: LeaderboardEntry = {
    ...entry,
    playerName: entry.playerName.trim() || 'Student',
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dateIso: new Date().toISOString(),
  };
  const updated = [...existing, nextEntry]
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return a.catchTimeSec - b.catchTimeSec;
    })
    .slice(0, MAX_ENTRIES);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    localStorage.setItem(LAST_NAME_KEY, nextEntry.playerName);
  } catch {
    // Ignore quota errors in restricted browsing modes
  }
  return updated;
}

export function deleteLeaderboardEntry(id: string): LeaderboardEntry[] {
  const updated = loadLeaderboard().filter((entry) => entry.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
  return updated;
}

export function clearLeaderboard(): LeaderboardEntry[] {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function loadLastPlayerName(): string {
  try {
    return localStorage.getItem(LAST_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function formatTimeSec(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
