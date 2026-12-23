export type VocabId =
  | 'christmas_candle'
  | 'christmas_cake'
  | 'christmas_cookies'
  | 'christmas_bell'
  | 'christmas_tree'
  | 'christmas_gift'
  | 'santa_claus';

export type CollectibleId = Exclude<VocabId, 'santa_claus'>;

export interface VocabItem {
  id: VocabId;
  word: string;
  shortLabel: string;
  spokenText: string;
  phonetic: string;
  chinese: string;
  sentence: string;
  matchKeywords: string[];
  targetCount: number; // 3 for collectibles, 0 for Santa Claus runner
  isCollectible: boolean;
  accentColor: string;
}

export interface SpriteAsset {
  id: VocabId;
  dataUrl: string;
  image: HTMLImageElement;
  width: number;
  height: number;
  ready: boolean;
}

export type SpriteMap = Record<VocabId, SpriteAsset>;

export type AppView =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'READING'
  | 'VICTORY'
  | 'LEADERBOARD'
  | 'WORD_CARDS';

export type DifficultySpeed = 'slow' | 'normal' | 'fast';

export interface GameSettings {
  speed: DifficultySpeed;
  showWordsInGame: boolean;
  showChineseHint: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  voiceSlow: boolean;
}

export interface RunStats {
  playerName: string;
  difficulty: DifficultySpeed;
  caughtCounts: Record<CollectibleId, number>;
  catchScore: number;
  bonusScore: number;
  maxCombo: number;
  catchTimeSec: number;
  readCompleted: Record<VocabId, boolean>;
  readingScore: number;
}

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  totalScore: number;
  catchScore: number;
  readingScore: number;
  wordsRead: number;
  catchTimeSec: number;
  maxCombo: number;
  difficulty: DifficultySpeed;
  dateIso: string;
}
