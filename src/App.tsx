import { useEffect, useState } from 'react';
import { LeaderboardView } from './components/LeaderboardView';
import { RunnerCanvas } from './components/RunnerCanvas';
import { StockingReadStage } from './components/StockingReadStage';
import { TitleScreen } from './components/TitleScreen';
import { VictoryScreen } from './components/VictoryScreen';
import { WordCardsView } from './components/WordCardsView';
import { createEmptyCaughtCounts, createEmptyReadCompleted, VOCAB_LIST } from './data/vocab';
import type {
  AppView,
  CollectibleId,
  DifficultySpeed,
  GameSettings,
  LeaderboardEntry,
  RunStats,
  SpriteMap,
  VocabId,
} from './types/game';
import { audioEngine } from './utils/audio';
import {
  clearLeaderboard,
  deleteLeaderboardEntry,
  loadLastPlayerName,
  loadLeaderboard,
  saveLeaderboardEntry,
} from './utils/leaderboard';
import { loadFixedSprites } from './utils/spriteLoader';

export default function App() {
  const [sprites, setSprites] = useState<SpriteMap | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<AppView>('TITLE_MENU');

  const [playerName, setPlayerName] = useState<string>(() => loadLastPlayerName());
  const [settings, setSettings] = useState<GameSettings>({
    speed: 'normal',
    showWordsInGame: true,
    showChineseHint: true,
    musicEnabled: true,
    sfxEnabled: true,
    voiceSlow: false,
  });

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [runStats, setRunStats] = useState<RunStats>({
    playerName: '',
    difficulty: 'normal',
    caughtCounts: createEmptyCaughtCounts(),
    catchScore: 0,
    bonusScore: 0,
    maxCombo: 0,
    catchTimeSec: 0,
    readCompleted: createEmptyReadCompleted(),
    readingScore: 0,
  });
  const [scoreSavedForRun, setScoreSavedForRun] = useState(false);

  // Load and process the 7 fixed Christmas sprites ONCE on startup
  useEffect(() => {
    let active = true;
    loadFixedSprites()
      .then((map) => {
        if (active) setSprites(map);
      })
      .catch(() => {
        if (active) setLoadError('Could not load Christmas illustrations. Please refresh.');
      });
    return () => {
      active = false;
      audioEngine.pauseMusic();
    };
  }, []);

  // Keep audio engine synced with toggles
  useEffect(() => {
    audioEngine.setMusicEnabled(settings.musicEnabled);
  }, [settings.musicEnabled]);

  useEffect(() => {
    audioEngine.setSfxEnabled(settings.sfxEnabled);
  }, [settings.sfxEnabled]);

  // Play cheerful Christmas BGM during active play & reading stages
  useEffect(() => {
    if (view === 'PLAYING' || view === 'READING') {
      audioEngine.startMusic();
    } else {
      audioEngine.pauseMusic();
    }
  }, [view]);

  const handleToggleMusic = () => {
    audioEngine.unlock();
    setSettings((s) => ({ ...s, musicEnabled: !s.musicEnabled }));
  };

  const handleToggleSfx = () => {
    audioEngine.unlock();
    setSettings((s) => ({ ...s, sfxEnabled: !s.sfxEnabled }));
  };

  const handleToggleWords = () => {
    setSettings((s) => ({ ...s, showWordsInGame: !s.showWordsInGame }));
  };

  const handleToggleChinese = () => {
    setSettings((s) => ({ ...s, showChineseHint: !s.showChineseHint }));
  };

  const handleChangeSpeed = (speed: DifficultySpeed) => {
    setSettings((s) => ({ ...s, speed }));
  };

  const handleStartGame = () => {
    audioEngine.unlock();
    setScoreSavedForRun(false);
    setRunStats({
      playerName: playerName.trim() || 'Student',
      difficulty: settings.speed,
      caughtCounts: createEmptyCaughtCounts(),
      catchScore: 0,
      bonusScore: 0,
      maxCombo: 0,
      catchTimeSec: 0,
      readCompleted: createEmptyReadCompleted(),
      readingScore: 0,
    });
    setView('PLAYING');
  };

  const handleFinishCatching = (res: {
    caughtCounts: Record<CollectibleId, number>;
    catchScore: number;
    bonusScore: number;
    maxCombo: number;
    catchTimeSec: number;
  }) => {
    setRunStats((prev) => ({
      ...prev,
      ...res,
      readCompleted: createEmptyReadCompleted(),
      readingScore: 0,
    }));
    setView('READING');
  };

  const handleCompleteReading = (res: {
    readCompleted: Record<VocabId, boolean>;
    readingScore: number;
  }) => {
    setRunStats((prev) => ({
      ...prev,
      readCompleted: res.readCompleted,
      readingScore: res.readingScore,
    }));
    setScoreSavedForRun(false);
    setView('VICTORY');
  };

  const handleSaveScore = (finalName: string) => {
    const cleanName = finalName.trim() || 'Student';
    setPlayerName(cleanName);
    const wordsRead = VOCAB_LIST.filter((v) => runStats.readCompleted[v.id]).length;
    const totalScore = runStats.catchScore + runStats.bonusScore + runStats.readingScore;
    const updated = saveLeaderboardEntry({
      playerName: cleanName,
      totalScore,
      catchScore: runStats.catchScore + runStats.bonusScore,
      readingScore: runStats.readingScore,
      wordsRead,
      catchTimeSec: runStats.catchTimeSec,
      maxCombo: runStats.maxCombo,
      difficulty: runStats.difficulty,
    });
    setLeaderboard(updated);
    setScoreSavedForRun(true);
  };

  const handleDeleteEntry = (id: string) => {
    setLeaderboard(deleteLeaderboardEntry(id));
  };

  const handleClearAll = () => {
    setLeaderboard(clearLeaderboard());
  };

  if (loadError) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#0e2547] text-white p-6 text-center">
        <div>
          <h1 className="font-display text-2xl font-bold">{loadError}</h1>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 px-5 py-2.5 rounded-xl bg-[#c82333] font-bold text-sm cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  if (!sprites) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-gradient-to-b from-[#0d2244] via-[#1f4f85] to-[#3c74aa] text-white p-6">
        <div className="w-12 h-12 rounded-full border-4 border-white/25 border-t-amber-300 animate-spin" />
        <p className="mt-4 font-display text-xl font-bold">
          Preparing Santa&apos;s Christmas Village...
        </p>
      </div>
    );
  }

  if (view === 'PLAYING') {
    return (
      <RunnerCanvas
        sprites={sprites}
        settings={settings}
        playerName={playerName.trim() || 'Student'}
        onToggleMusic={handleToggleMusic}
        onToggleSfx={handleToggleSfx}
        onToggleWords={handleToggleWords}
        onExit={() => setView('TITLE_MENU')}
        onFinishCatching={handleFinishCatching}
      />
    );
  }

  if (view === 'READING') {
    return (
      <StockingReadStage
        sprites={sprites}
        settings={settings}
        playerName={runStats.playerName}
        catchScore={runStats.catchScore}
        bonusScore={runStats.bonusScore}
        initialReadCompleted={runStats.readCompleted}
        onToggleMusic={handleToggleMusic}
        onToggleSfx={handleToggleSfx}
        onToggleChinese={handleToggleChinese}
        onCompleteReading={handleCompleteReading}
      />
    );
  }

  if (view === 'VICTORY') {
    return (
      <VictoryScreen
        sprites={sprites}
        runStats={runStats}
        leaderboard={leaderboard}
        alreadySaved={scoreSavedForRun}
        onSaveScore={handleSaveScore}
        onPlayAgain={handleStartGame}
        onOpenWordCards={() => setView('WORD_CARDS')}
        onOpenLeaderboard={() => setView('LEADERBOARD')}
      />
    );
  }

  if (view === 'WORD_CARDS') {
    return (
      <WordCardsView
        sprites={sprites}
        settings={settings}
        onToggleChinese={handleToggleChinese}
        onBack={() => setView('TITLE_MENU')}
        onStartGame={handleStartGame}
      />
    );
  }

  if (view === 'LEADERBOARD') {
    return (
      <LeaderboardView
        entries={leaderboard}
        onDeleteEntry={handleDeleteEntry}
        onClearAll={handleClearAll}
        onBack={() => setView('TITLE_MENU')}
        onStartGame={handleStartGame}
      />
    );
  }

  return (
    <TitleScreen
      sprites={sprites}
      playerName={playerName}
      settings={settings}
      topScore={leaderboard.length > 0 ? leaderboard[0].totalScore : null}
      onChangePlayerName={setPlayerName}
      onChangeSpeed={handleChangeSpeed}
      onToggleWordsInGame={handleToggleWords}
      onToggleMusic={handleToggleMusic}
      onToggleSfx={handleToggleSfx}
      onStartGame={handleStartGame}
      onOpenWordCards={() => setView('WORD_CARDS')}
      onOpenLeaderboard={() => setView('LEADERBOARD')}
    />
  );
}
