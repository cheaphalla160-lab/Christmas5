import { useState } from 'react';
import { Check, Play, Trophy } from 'lucide-react';
import { TOTAL_COLLECTIBLE_TARGET, VOCAB_LIST } from '../data/vocab';
import type { LeaderboardEntry, RunStats, SpriteMap } from '../types/game';
import { formatTimeSec } from '../utils/leaderboard';

interface VictoryScreenProps {
  sprites: SpriteMap;
  runStats: RunStats;
  leaderboard: LeaderboardEntry[];
  alreadySaved: boolean;
  onSaveScore: (finalName: string) => void;
  onPlayAgain: () => void;
  onOpenWordCards: () => void;
  onOpenLeaderboard: () => void;
}

export function VictoryScreen({
  sprites,
  runStats,
  leaderboard,
  alreadySaved,
  onSaveScore,
  onPlayAgain,
  onOpenWordCards,
  onOpenLeaderboard,
}: VictoryScreenProps) {
  const [nameInput, setNameInput] = useState(runStats.playerName || '');

  const wordsRead = VOCAB_LIST.filter((v) => runStats.readCompleted[v.id]).length;
  const totalScore = runStats.catchScore + runStats.bonusScore + runStats.readingScore;
  const topFive = leaderboard.slice(0, 5);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (alreadySaved) return;
    onSaveScore(nameInput.trim() || 'Student');
  };

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-b from-[#0e2547] via-[#1c4b80] to-[#3972ab] text-white px-4 sm:px-8 py-8 flex flex-col items-center justify-center">
      <div className="w-full max-w-4xl space-y-6">
        {/* Main Celebration Card */}
        <section className="animate-pop-in rounded-3xl bg-white text-[#182235] shadow-2xl p-6 sm:p-9">
          <div className="flex flex-col md:flex-row items-center gap-7">
            <img
              src={sprites.santa_claus.dataUrl}
              alt="Santa Claus celebrating"
              className="w-36 h-36 sm:w-44 sm:h-44 object-contain shrink-0 animate-gentle-float"
              referrerPolicy="no-referrer"
            />
            <div className="flex-1 text-center md:text-left">
              <div className="text-xs font-bold text-[#1e6b45]">
                Merry Christmas · Round Complete
              </div>
              <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#182235]">
                Fantastic job, {nameInput.trim() || runStats.playerName || 'Student'}!
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                You caught all {TOTAL_COLLECTIBLE_TARGET} Christmas items and read {wordsRead}/7 words aloud.
              </p>

              {/* Score Breakdown Strip */}
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-2xl bg-red-50 px-3 py-3">
                  <div className="text-[11px] font-bold text-slate-500">Total Score</div>
                  <div className="font-display text-2xl font-bold text-[#c82333] tabular-nums">
                    {totalScore}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 px-3 py-3">
                  <div className="text-[11px] font-bold text-slate-500">Catch + Combo</div>
                  <div className="font-display text-2xl font-bold text-[#182235] tabular-nums">
                    {runStats.catchScore + runStats.bonusScore}
                  </div>
                </div>
                <div className="rounded-2xl bg-emerald-50 px-3 py-3">
                  <div className="text-[11px] font-bold text-slate-500">Read Bonus</div>
                  <div className="font-display text-2xl font-bold text-[#1e6b45] tabular-nums">
                    +{runStats.readingScore}
                  </div>
                </div>
                <div className="rounded-2xl bg-amber-50 px-3 py-3">
                  <div className="text-[11px] font-bold text-slate-500">Time</div>
                  <div className="font-display text-2xl font-bold text-[#a36c00] tabular-nums">
                    {formatTimeSec(runStats.catchTimeSec)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Save Score Form */}
          <form
            onSubmit={handleSave}
            className="mt-7 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            {alreadySaved ? (
              <div className="flex-1 inline-flex items-center gap-2 text-sm font-bold text-[#1e6b45]">
                <Check className="w-5 h-5" strokeWidth={3} />
                Saved to Class Leaderboard!
              </div>
            ) : (
              <>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Enter student name for leaderboard"
                  maxLength={24}
                  className="flex-1 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-sm text-[#182235] focus:outline-none focus:ring-2 focus:ring-[#c82333]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#1e6b45] hover:bg-[#165234] text-white font-display font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Trophy className="w-4 h-4" />
                  Save Score
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#c82333] hover:bg-[#9e1b28] text-white font-display font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Play Again
            </button>
            <button
              type="button"
              onClick={onOpenWordCards}
              className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#182235] font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              Word Cards
            </button>
          </form>
        </section>

        {/* Mini Top 5 Leaderboard */}
        <section className="rounded-3xl bg-white/95 text-[#182235] shadow-xl p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg font-bold inline-flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#e5a000]" />
              Class Top 5
            </h2>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="text-xs font-bold text-[#1e4d82] hover:underline cursor-pointer"
            >
              View Full Leaderboard
            </button>
          </div>

          {topFive.length === 0 ? (
            <p className="text-sm text-slate-500">
              Click &ldquo;Save Score&rdquo; above to add this round to the leaderboard!
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {topFive.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 font-display font-bold text-slate-500 tabular-nums shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="font-bold truncate">{entry.playerName}</span>
                  </div>
                  <div className="flex items-center gap-4 tabular-nums shrink-0">
                    <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
                      {entry.wordsRead}/7 read · {formatTimeSec(entry.catchTimeSec)}
                    </span>
                    <span className="font-display font-bold text-[#c82333]">
                      {entry.totalScore} pts
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
