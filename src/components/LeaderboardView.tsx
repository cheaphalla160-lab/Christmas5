import { useState } from 'react';
import { ArrowLeft, Play, Trash2, Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '../types/game';
import { formatTimeSec } from '../utils/leaderboard';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onBack: () => void;
  onStartGame: () => void;
}

export function LeaderboardView({
  entries,
  onDeleteEntry,
  onClearAll,
  onBack,
  onStartGame,
}: LeaderboardViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-gradient-to-b from-[#0e2547] via-[#1c4b80] to-[#32679e] text-white">
      <header className="flex items-center justify-between gap-4 px-5 sm:px-8 py-4 border-b border-white/15 bg-[#0e2547]/80">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-bold text-sky-100 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <h1 className="font-display text-xl sm:text-2xl font-bold whitespace-nowrap">
          Class Leaderboard
        </h1>

        <button
          type="button"
          onClick={onStartGame}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#c82333] hover:bg-[#9e1b28] text-white font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          Play Game
        </button>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-8 py-8">
        <div className="rounded-3xl bg-white text-[#182235] shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <Trophy className="w-6 h-6 text-[#e5a000]" />
              <div>
                <h2 className="font-display text-xl font-bold">Top Scores</h2>
                <p className="text-xs font-semibold text-slate-500">
                  Saved on this classroom device · {entries.length} records
                </p>
              </div>
            </div>

            {entries.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="text-xs font-bold text-slate-500 hover:text-[#c82333] transition-colors whitespace-nowrap cursor-pointer"
              >
                Clear All
              </button>
            )}
            {confirmClear && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#c82333]">Clear all scores?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="px-3 py-1 rounded-lg bg-[#c82333] text-white text-xs font-bold cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {entries.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="font-display text-2xl font-bold text-slate-800">
                No scores yet
              </div>
              <p className="mt-2 text-sm text-slate-500">
                Play a round with Santa Claus and read all 7 words aloud to claim #1!
              </p>
              <button
                type="button"
                onClick={onStartGame}
                className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#c82333] hover:bg-[#9e1b28] text-white font-display font-bold text-base transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Start First Round
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-xs font-bold text-slate-500 border-b border-slate-100 bg-slate-50/70">
                    <th className="py-3 pl-6 pr-3">Rank</th>
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3 text-right">Total</th>
                    <th className="py-3 px-3 text-right hidden sm:table-cell">Catch</th>
                    <th className="py-3 px-3 text-right hidden sm:table-cell">Read</th>
                    <th className="py-3 px-3 text-right">Time</th>
                    <th className="py-3 px-3 hidden md:table-cell">Speed</th>
                    <th className="py-3 pl-2 pr-5 text-right w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {entries.map((entry, idx) => (
                    <tr
                      key={entry.id}
                      className={idx === 0 ? 'bg-amber-50/60' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3.5 pl-6 pr-3 font-display font-bold tabular-nums text-slate-700">
                        {idx === 0 ? '1st' : idx === 1 ? '2nd' : idx === 2 ? '3rd' : `#${idx + 1}`}
                      </td>
                      <td className="py-3.5 px-3 font-bold text-[#182235] truncate max-w-[180px]">
                        {entry.playerName}
                      </td>
                      <td className="py-3.5 px-3 text-right font-display font-bold text-[#c82333] tabular-nums">
                        {entry.totalScore}
                      </td>
                      <td className="py-3.5 px-3 text-right text-slate-600 tabular-nums hidden sm:table-cell">
                        {entry.catchScore}
                      </td>
                      <td className="py-3.5 px-3 text-right text-[#1e6b45] font-semibold tabular-nums hidden sm:table-cell">
                        {entry.wordsRead}/7 (+{entry.readingScore})
                      </td>
                      <td className="py-3.5 px-3 text-right text-slate-600 tabular-nums">
                        {formatTimeSec(entry.catchTimeSec)}
                      </td>
                      <td className="py-3.5 px-3 text-slate-500 capitalize hidden md:table-cell">
                        {entry.difficulty}
                      </td>
                      <td className="py-3.5 pl-2 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#c82333] hover:bg-red-50 transition-colors cursor-pointer"
                          aria-label={`Delete ${entry.playerName}'s score`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
