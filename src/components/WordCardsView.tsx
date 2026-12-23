import { ArrowLeft, Play, Volume2 } from 'lucide-react';
import { VOCAB_LIST } from '../data/vocab';
import type { GameSettings, SpriteMap } from '../types/game';
import { audioEngine } from '../utils/audio';

interface WordCardsViewProps {
  sprites: SpriteMap;
  settings: GameSettings;
  onToggleChinese: () => void;
  onBack: () => void;
  onStartGame: () => void;
}

export function WordCardsView({
  sprites,
  settings,
  onToggleChinese,
  onBack,
  onStartGame,
}: WordCardsViewProps) {
  const handleSpeak = (text: string, slow = false) => {
    audioEngine.unlock();
    audioEngine.speakText(text, slow);
  };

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
          Christmas Word Cards
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleChinese}
            className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg bg-white/14 hover:bg-white/24 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {settings.showChineseHint ? '中文: 显示' : '中文: 隐藏'}
          </button>
          <button
            type="button"
            onClick={onStartGame}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#c82333] hover:bg-[#9e1b28] text-white font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Play Game
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-7 sm:py-10">
        <div className="text-center mb-8">
          <p className="text-sky-100/90 text-sm sm:text-base max-w-2xl mx-auto">
            Click any card to hear the clear English pronunciation. All 7 illustrations stay the exact same inside the running game and stocking read-aloud challenge.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {VOCAB_LIST.map((item) => (
            <article
              key={item.id}
              onClick={() => handleSpeak(item.spokenText, false)}
              className="group flex flex-col justify-between rounded-3xl bg-white text-[#182235] p-5 shadow-lg hover:shadow-xl transition-transform hover:-translate-y-1 cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-center h-36 rounded-2xl bg-[#f4f8fc] p-3">
                  <img
                    src={sprites[item.id].dataUrl}
                    alt={item.word}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="mt-4">
                  <div className="text-xs font-bold text-slate-400">
                    {item.isCollectible ? 'Collect ×3' : 'Runner Hero'}
                  </div>
                  <h2 className="mt-0.5 font-display text-xl font-bold leading-snug">
                    {item.word}
                  </h2>
                  <div className="text-xs font-semibold text-slate-500 mt-0.5">
                    {item.phonetic}
                  </div>
                  {settings.showChineseHint && (
                    <div className="mt-1 text-sm font-bold text-[#c82333]">
                      {item.chinese}
                    </div>
                  )}
                  <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">
                    {item.sentence}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSpeak(item.spokenText, false);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0e2547] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Listen
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSpeak(item.spokenText, true);
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Slow
                </button>
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
