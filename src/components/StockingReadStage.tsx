import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Mic,
  MicOff,
  Music,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { VOCAB_LIST } from '../data/vocab';
import type { GameSettings, SpriteMap, VocabId } from '../types/game';
import {
  audioEngine,
  isSpeechRecognitionSupported,
  startWordRecognition,
  type SpeechMatchStatus,
} from '../utils/audio';

interface StockingReadStageProps {
  sprites: SpriteMap;
  settings: GameSettings;
  playerName: string;
  catchScore: number;
  bonusScore: number;
  initialReadCompleted: Record<VocabId, boolean>;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onToggleChinese: () => void;
  onCompleteReading: (result: {
    readCompleted: Record<VocabId, boolean>;
    readingScore: number;
  }) => void;
}

export function StockingReadStage({
  sprites,
  settings,
  playerName,
  catchScore,
  bonusScore,
  initialReadCompleted,
  onToggleMusic,
  onToggleSfx,
  onToggleChinese,
  onCompleteReading,
}: StockingReadStageProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [readCompleted, setReadCompleted] = useState<Record<VocabId, boolean>>(
    initialReadCompleted
  );
  const [readingScore, setReadingScore] = useState(0);
  const [attemptsMap, setAttemptsMap] = useState<Record<string, number>>({});
  const [micStatus, setMicStatus] = useState<SpeechMatchStatus | 'idle'>('idle');
  const [lastHeard, setLastHeard] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');
  const [celebrating, setCelebrating] = useState(false);

  const recStopRef = useRef<(() => void) | null>(null);
  const micSupported = isSpeechRecognitionSupported();
  const activeItem = VOCAB_LIST[activeIndex];
  const readCount = VOCAB_LIST.filter((v) => readCompleted[v.id]).length;
  const allRead = readCount === VOCAB_LIST.length;

  // Speak word automatically when changing to a new card
  useEffect(() => {
    setMicStatus('idle');
    setLastHeard('');
    setFeedback('');
    setCelebrating(false);
    const t = window.setTimeout(() => {
      audioEngine.speakText(activeItem.spokenText, settings.voiceSlow);
    }, 220);
    return () => {
      window.clearTimeout(t);
      recStopRef.current?.();
      recStopRef.current = null;
    };
  }, [activeIndex, activeItem.spokenText, settings.voiceSlow]);

  const awardWordSuccess = (vocabId: VocabId, byMic: boolean) => {
    const alreadyDone = readCompleted[vocabId];
    const priorAttempts = attemptsMap[vocabId] || 0;
    const pts = alreadyDone ? 0 : byMic ? (priorAttempts === 0 ? 150 : 120) : 100;

    setReadCompleted((prev) => ({ ...prev, [vocabId]: true }));
    if (pts > 0) {
      setReadingScore((prev) => prev + pts);
    }
    setCelebrating(true);
    setFeedback(
      alreadyDone
        ? 'Great pronunciation!'
        : byMic
          ? `Awesome reading! +${pts} pts`
          : `Well read! +${pts} pts`
    );
    audioEngine.playReadSuccessSfx();

    // Auto-advance to the next unread word after a brief celebratory beat
    const nextUnreadIdx = VOCAB_LIST.findIndex(
      (v, i) => i > activeIndex && !readCompleted[v.id] && v.id !== vocabId
    );
    const wrapUnreadIdx =
      nextUnreadIdx >= 0
        ? nextUnreadIdx
        : VOCAB_LIST.findIndex((v) => !readCompleted[v.id] && v.id !== vocabId);

    if (wrapUnreadIdx >= 0) {
      window.setTimeout(() => {
        setActiveIndex(wrapUnreadIdx);
      }, 1100);
    }
  };

  const handleMicPress = () => {
    audioEngine.unlock();
    if (micStatus === 'listening') {
      recStopRef.current?.();
      recStopRef.current = null;
      setMicStatus('idle');
      return;
    }

    setLastHeard('');
    setFeedback('Listening... Read the word aloud!');
    const handle = startWordRecognition(activeItem, (status, transcript) => {
      setMicStatus(status);
      if (transcript) setLastHeard(transcript);

      if (status === 'matched') {
        awardWordSuccess(activeItem.id, true);
      } else if (status === 'mismatch') {
        setAttemptsMap((prev) => ({
          ...prev,
          [activeItem.id]: (prev[activeItem.id] || 0) + 1,
        }));
        setFeedback('Almost! Listen once and try again.');
        audioEngine.playRetrySfx();
      } else if (status === 'unsupported') {
        setFeedback('Microphone unavailable — click "I Read It!" after reading aloud.');
      } else if (status === 'error') {
        setFeedback('Could not hear clearly. Please try again or use "I Read It!".');
      }
    });
    recStopRef.current = handle.stop;
  };

  const handleListen = (slow: boolean) => {
    audioEngine.unlock();
    audioEngine.speakText(activeItem.spokenText, slow);
  };

  const handleFinish = () => {
    audioEngine.unlock();
    audioEngine.playVictoryFanfare();
    onCompleteReading({
      readCompleted,
      readingScore,
    });
  };

  const totalScoreNow = catchScore + bonusScore + readingScore;

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-gradient-to-b from-[#0e2547] via-[#1c4b80] to-[#3972ab] text-white">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 px-5 sm:px-8 py-3.5 bg-[#0e2547]/80 border-b border-white/15 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-lg sm:text-xl font-bold whitespace-nowrap shrink-0">
            Step 2: Read Your Stocking!
          </span>
          <span className="hidden md:inline text-sm text-sky-100/85 whitespace-nowrap tabular-nums">
            · {playerName || 'Student'} · {readCount}/{VOCAB_LIST.length} Read
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="text-sm sm:text-base font-bold text-amber-300 tabular-nums whitespace-nowrap mr-1">
            {totalScoreNow} pts
          </span>
          <button
            type="button"
            onClick={onToggleChinese}
            className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg bg-white/12 hover:bg-white/22 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {settings.showChineseHint ? '中文: 显示' : '中文: 隐藏'}
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className="p-2 rounded-lg bg-white/12 hover:bg-white/22 transition-colors shrink-0 cursor-pointer"
            aria-label="Toggle music"
          >
            <Music className={`w-4 h-4 ${settings.musicEnabled ? 'text-amber-300' : 'text-white/45'}`} />
          </button>
          <button
            type="button"
            onClick={onToggleSfx}
            className="p-2 rounded-lg bg-white/12 hover:bg-white/22 transition-colors shrink-0 cursor-pointer"
            aria-label="Toggle sound"
          >
            {settings.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/45" />
            )}
          </button>
        </div>
      </header>

      {/* Main Centered Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-5 sm:py-7">
        {/* Progress selector strip across all 7 fixed words */}
        <div className="w-full max-w-4xl mb-5 grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {VOCAB_LIST.map((item, idx) => {
            const done = readCompleted[item.id];
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`relative flex flex-col items-center gap-1 p-1.5 sm:p-2 rounded-2xl transition-all cursor-pointer ${
                  isCurrent
                    ? 'bg-white text-[#182235] shadow-lg ring-2 ring-amber-400 scale-[1.04]'
                    : done
                      ? 'bg-emerald-50/95 text-[#182235] ring-1 ring-emerald-400/70 hover:bg-white'
                      : 'bg-white/16 text-white hover:bg-white/26'
                }`}
                title={item.word}
              >
                <img
                  src={sprites[item.id].dataUrl}
                  alt={item.word}
                  className="w-9 h-9 sm:w-12 sm:h-12 object-contain"
                  referrerPolicy="no-referrer"
                />
                <span className="hidden md:block text-[11px] font-bold truncate max-w-full leading-none">
                  {item.shortLabel}
                </span>
                {done && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#1e6b45] text-white flex items-center justify-center shadow">
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Big Projector-Clear Flashcard */}
        <section
          key={activeItem.id}
          className="animate-pop-in w-full max-w-3xl rounded-3xl bg-white text-[#182235] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[0.95fr_1.05fr]"
        >
          {/* Left: Big Fixed Illustration */}
          <div className="relative flex flex-col items-center justify-center bg-gradient-to-b from-[#f0f6fc] to-[#fff9eb] p-6 sm:p-8 border-b md:border-b-0 md:border-r border-slate-100">
            <img
              src={sprites[activeItem.id].dataUrl}
              alt={activeItem.word}
              className="w-44 h-44 sm:w-56 sm:h-56 object-contain drop-shadow-md animate-gentle-float"
              referrerPolicy="no-referrer"
            />
            <div className="mt-3 text-xs font-bold text-slate-500">
              {activeItem.isCollectible
                ? 'Caught ×3 in your stocking'
                : 'Stocking Runner Hero'}
            </div>
          </div>

          {/* Right: Clear Word + Audio + Speech Practice */}
          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="text-xs font-bold text-slate-500 tabular-nums">
                Word {activeIndex + 1} of {VOCAB_LIST.length}
                {readCompleted[activeItem.id] ? ' · Read ✓' : ''}
              </div>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#182235] leading-tight">
                {activeItem.word}
              </h1>
              <div className="mt-1.5 text-sm sm:text-base font-semibold text-slate-500">
                {activeItem.phonetic}
                {settings.showChineseHint && (
                  <span className="ml-2 text-[#c82333] font-bold">
                    {activeItem.chinese}
                  </span>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleListen(false)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0e2547] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Volume2 className="w-4 h-4 text-[#1e4d82]" />
                  Listen
                </button>
                <button
                  type="button"
                  onClick={() => handleListen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Slow
                </button>
              </div>

              <p className="mt-4 text-sm text-slate-600 leading-relaxed">
                &ldquo;{activeItem.sentence}&rdquo;
              </p>
            </div>

            <div className="mt-6 space-y-3">
              {/* Primary Speaking Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                {micSupported ? (
                  <button
                    type="button"
                    onClick={handleMicPress}
                    className={`flex-1 min-w-[165px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-display font-bold text-base text-white transition-all cursor-pointer whitespace-nowrap ${
                      micStatus === 'listening'
                        ? 'bg-[#c82333] animate-pulse-soft shadow-lg'
                        : 'bg-[#c82333] hover:bg-[#9e1b28] shadow-md'
                    }`}
                  >
                    {micStatus === 'listening' ? (
                      <>
                        <MicOff className="w-5 h-5" />
                        Stop Listening
                      </>
                    ) : (
                      <>
                        <Mic className="w-5 h-5" />
                        Read Aloud
                      </>
                    )}
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => awardWordSuccess(activeItem.id, false)}
                  className={`${
                    micSupported ? 'px-4' : 'flex-1'
                  } py-3 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    readCompleted[activeItem.id]
                      ? 'bg-emerald-100 text-[#1e6b45] hover:bg-emerald-200'
                      : 'bg-[#1e6b45] hover:bg-[#165234] text-white'
                  }`}
                >
                  <Check className="w-4 h-4" strokeWidth={3} />
                  {readCompleted[activeItem.id] ? 'Read Again' : 'I Read It!'}
                </button>
              </div>

              {/* Live Feedback Message */}
              {(feedback || lastHeard) && (
                <div
                  className={`px-3.5 py-2 rounded-xl text-sm font-bold ${
                    celebrating || micStatus === 'matched'
                      ? 'bg-emerald-50 text-[#1e6b45]'
                      : micStatus === 'listening'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <div>{feedback}</div>
                  {lastHeard && (
                    <div className="text-xs font-semibold opacity-80 mt-0.5">
                      Heard: &ldquo;{lastHeard}&rdquo;
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Bottom Action Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {!allRead && activeIndex < VOCAB_LIST.length - 1 && (
            <button
              type="button"
              onClick={() => setActiveIndex((i) => Math.min(VOCAB_LIST.length - 1, i + 1))}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Next Word
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleFinish}
            className={`inline-flex items-center gap-2 px-7 py-3 rounded-xl font-display font-bold text-base transition-all cursor-pointer whitespace-nowrap shadow-lg ${
              allRead
                ? 'bg-amber-400 hover:bg-amber-300 text-[#182235]'
                : 'bg-white text-[#182235] hover:bg-sky-50'
            }`}
          >
            <Trophy className="w-5 h-5" />
            {allRead ? 'See Score & Leaderboard' : `Finish & Save (${readCount}/7)`}
          </button>
        </div>
      </main>
    </div>
  );
}
