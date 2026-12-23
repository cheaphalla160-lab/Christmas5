import { Music, Play, Volume2, VolumeX } from 'lucide-react';
import { COLLECTIBLE_VOCAB } from '../data/vocab';
import type { DifficultySpeed, GameSettings, SpriteMap } from '../types/game';
import { audioEngine } from '../utils/audio';

interface TitleScreenProps {
  sprites: SpriteMap;
  playerName: string;
  settings: GameSettings;
  topScore: number | null;
  onChangePlayerName: (name: string) => void;
  onChangeSpeed: (speed: DifficultySpeed) => void;
  onToggleWordsInGame: () => void;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onStartGame: () => void;
  onOpenWordCards: () => void;
  onOpenLeaderboard: () => void;
}

const SNOWFLAKES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.3 + 2) % 98}%`,
  size: 4 + (i % 4) * 2,
  delay: `${-(i * 0.7) % 10}s`,
  duration: `${8 + (i % 5) * 2.2}s`,
  opacity: 0.35 + (i % 4) * 0.14,
}));

export function TitleScreen({
  sprites,
  playerName,
  settings,
  topScore,
  onChangePlayerName,
  onChangeSpeed,
  onToggleWordsInGame,
  onToggleMusic,
  onToggleSfx,
  onStartGame,
  onOpenWordCards,
  onOpenLeaderboard,
}: TitleScreenProps) {
  const speeds: { id: DifficultySpeed; label: string }[] = [
    { id: 'slow', label: 'Slow' },
    { id: 'normal', label: 'Normal' },
    { id: 'fast', label: 'Fast' },
  ];

  return (
    <div className="relative min-h-[100dvh] w-full flex flex-col overflow-hidden bg-gradient-to-b from-[#0d2244] via-[#1f4f85] to-[#4c86bc] text-white">
      {/* Gentle drifting snowfall */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {SNOWFLAKES.map((sf) => (
          <span
            key={sf.id}
            className="snowflake-particle absolute top-0 rounded-full bg-white"
            style={{
              left: sf.left,
              width: `${sf.size}px`,
              height: `${sf.size}px`,
              opacity: sf.opacity,
              animation: `snow-drift ${sf.duration} linear ${sf.delay} infinite`,
            }}
          />
        ))}
      </div>

      {/* Top Bar Contract: Single-line Brand — Clean Text Nav Links — Single Primary Action */}
      <header className="relative z-10 flex items-center justify-between gap-8 px-6 sm:px-10 py-4 border-b border-white/12 bg-[#0d2244]/40">
        <a
          href="#top"
          onClick={(e) => e.preventDefault()}
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Santa&apos;s Word Run
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-bold text-sky-100/90">
          <button
            type="button"
            onClick={onOpenWordCards}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Word Cards
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Leaderboard
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Music className={`w-4 h-4 ${settings.musicEnabled ? 'text-amber-300' : 'text-white/45'}`} />
            {settings.musicEnabled ? 'Music On' : 'Music Off'}
          </button>
          <button
            type="button"
            onClick={onToggleSfx}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/45" />
            )}
            {settings.sfxEnabled ? 'Voice On' : 'Voice Off'}
          </button>
        </nav>

        <button
          type="button"
          onClick={onStartGame}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#c82333] hover:bg-[#9e1b28] text-white font-display font-bold text-sm transition-colors whitespace-nowrap shrink-0 shadow-lg cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          Start Game
        </button>
      </header>

      {/* Main Hero Split */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-6 sm:px-10 py-8 sm:py-10 flex flex-col justify-center gap-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-12 items-center">
          {/* Left Column: Title, Instructions, Controls & Primary Start CTA */}
          <div>
            <p className="text-sm font-bold text-amber-200 tracking-wide">
              Christmas Vocabulary Runner · 圣诞英语闯关
            </p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl lg:text-[54px] font-bold leading-[1.08] text-white [text-wrap:balance]">
              Help Santa fill his stocking &amp; read aloud!
            </h1>
            <p className="mt-4 text-base sm:text-lg text-sky-100/92 leading-relaxed max-w-xl">
              Run down the snowy lane to catch <strong className="text-amber-200">18 Christmas items</strong> (3 of each word) into Santa&apos;s stocking, then read all <strong className="text-amber-200">7 words</strong> aloud to climb the class leaderboard!
            </p>

            {/* Student Name + Speed & Label Controls */}
            <div className="mt-7 p-5 rounded-3xl bg-white text-[#182235] shadow-2xl max-w-xl">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <label
                    htmlFor="student-name"
                    className="block text-xs font-bold text-slate-500 mb-1.5"
                  >
                    Student Name / 学生姓名
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    value={playerName}
                    onChange={(e) => onChangePlayerName(e.target.value)}
                    placeholder="Enter name (e.g. Lily)"
                    maxLength={24}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[#182235] font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#c82333]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-500 mb-1.5">
                    Speed / 速度
                  </span>
                  <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 gap-1">
                    {speeds.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onChangeSpeed(sp.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          settings.speed === sp.id
                            ? 'bg-white text-[#182235] shadow-sm'
                            : 'text-slate-600 hover:text-[#182235]'
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onToggleWordsInGame}
                  className="text-xs font-bold text-slate-700 hover:text-[#182235] transition-colors cursor-pointer"
                >
                  Labels on road:{' '}
                  <span className={settings.showWordsInGame ? 'text-[#1e6b45]' : 'text-[#c82333]'}>
                    {settings.showWordsInGame ? 'Words Shown' : 'Picture Only'}
                  </span>
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenWordCards}
                    className="px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0e2547] font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Word Cards
                  </button>
                  <button
                    type="button"
                    onClick={onStartGame}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#c82333] hover:bg-[#9e1b28] text-white font-display font-bold text-base shadow-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Start Running
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile quick links */}
            <div className="mt-4 flex md:hidden items-center gap-4 text-sm font-bold text-sky-100">
              <button type="button" onClick={onOpenLeaderboard} className="underline underline-offset-4">
                Leaderboard
              </button>
              <button type="button" onClick={onToggleMusic}>
                {settings.musicEnabled ? 'Music On' : 'Music Off'}
              </button>
              <button type="button" onClick={onToggleSfx}>
                {settings.sfxEnabled ? 'Voice On' : 'Voice Off'}
              </button>
            </div>
          </div>

          {/* Right Column: Fixed Santa Claus Runner Hero Artwork */}
          <div className="flex flex-col items-center justify-center">
            <button
              type="button"
              onClick={() => {
                audioEngine.unlock();
                audioEngine.speakText('Santa Claus', false);
              }}
              className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
              title="Click to hear Santa Claus"
            >
              <div className="absolute inset-4 rounded-full bg-amber-200/20 blur-3xl pointer-events-none" />
              <img
                src={sprites.santa_claus.dataUrl}
                alt="Santa Claus running with a red Christmas stocking"
                className="relative w-64 h-64 sm:w-80 sm:h-80 object-contain drop-shadow-[0_18px_32px_rgba(0,0,0,0.35)] animate-gentle-float group-hover:scale-105 transition-transform"
                referrerPolicy="no-referrer"
              />
              <span className="mt-2 font-display text-xl font-bold text-white drop-shadow">
                Santa Claus
              </span>
              <span className="text-xs font-semibold text-sky-100/85">
                Use ← / → or tap lanes to steer the stocking
              </span>
            </button>
          </div>
        </div>

        {/* Fixed 6 Collectible Vocabulary Strip (click any item to hear it!) */}
        <section className="rounded-3xl bg-white/95 text-[#182235] shadow-xl px-4 sm:px-6 py-4">
          <div className="flex items-center justify-between gap-4 mb-3 px-1">
            <div className="text-xs font-bold text-slate-500">
              Catch 3 of each item (18 total) · Click any picture to listen
            </div>
            {topScore !== null && (
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="text-xs font-bold text-[#c82333] hover:underline tabular-nums whitespace-nowrap cursor-pointer"
              >
                Best Score: {topScore} pts
              </button>
            )}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 sm:gap-3">
            {COLLECTIBLE_VOCAB.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  audioEngine.speakText(item.spokenText, false);
                }}
                className="group flex flex-col items-center gap-1.5 p-2.5 rounded-2xl bg-[#f4f8fc] hover:bg-amber-50 transition-colors cursor-pointer"
              >
                <img
                  src={sprites[item.id].dataUrl}
                  alt={item.word}
                  className="w-14 h-14 sm:w-16 sm:h-16 object-contain group-hover:scale-110 transition-transform"
                  referrerPolicy="no-referrer"
                />
                <span className="text-xs font-bold text-[#182235] text-center leading-tight">
                  {item.shortLabel}
                </span>
                <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                  ×3
                </span>
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
