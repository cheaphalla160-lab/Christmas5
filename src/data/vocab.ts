import type { CollectibleId, VocabId, VocabItem } from '../types/game';

/**
 * Fixed generated artwork paths — NEVER swapped or varied across screens.
 * Both christmas_tree and christmas_gift come from the clean side-by-side sheet
 * and are split exactly once at boot inside spriteLoader.ts.
 */
export const RAW_IMAGE_PATHS = {
  santa_claus: '/src/assets/images/santa_claus_stocking_1798029213895.jpg',
  christmas_candle: '/src/assets/images/christmas_candle_1798029214383.jpg',
  christmas_cake: '/src/assets/images/christmas_cake_1798029214271.jpg',
  christmas_cookies: '/src/assets/images/christmas_cookies_1798029215506.jpg',
  christmas_bell: '/src/assets/images/christmas_bell_1798029216323.jpg',
  tree_and_gift_sheet: '/src/assets/images/christmas_tree_and_gift_1798029215146.jpg',
} as const;

export const COLLECTIBLE_IDS: CollectibleId[] = [
  'christmas_candle',
  'christmas_cake',
  'christmas_cookies',
  'christmas_bell',
  'christmas_tree',
  'christmas_gift',
];

export const TARGET_PER_ITEM = 3;
export const TOTAL_COLLECTIBLE_TARGET = COLLECTIBLE_IDS.length * TARGET_PER_ITEM; // 18

export const VOCAB_LIST: VocabItem[] = [
  {
    id: 'christmas_candle',
    word: 'Christmas candle',
    shortLabel: 'candle',
    spokenText: 'Christmas candle',
    phonetic: '/ˈkrɪsməs ˈkændəl/',
    chinese: '圣诞蜡烛',
    sentence: 'We light a warm Christmas candle on Christmas Eve.',
    matchKeywords: ['candle', 'candles'],
    targetCount: 3,
    isCollectible: true,
    accentColor: '#c82333',
  },
  {
    id: 'christmas_cake',
    word: 'Christmas cake',
    shortLabel: 'cake',
    spokenText: 'Christmas cake',
    phonetic: '/ˈkrɪsməs keɪk/',
    chinese: '圣诞蛋糕',
    sentence: 'Mom makes a sweet Christmas cake with strawberries.',
    matchKeywords: ['cake', 'cakes'],
    targetCount: 3,
    isCollectible: true,
    accentColor: '#b9384a',
  },
  {
    id: 'christmas_cookies',
    word: 'Christmas cookies',
    shortLabel: 'cookies',
    spokenText: 'Christmas cookies',
    phonetic: '/ˈkrɪsməs ˈkʊkiz/',
    chinese: '圣诞饼干',
    sentence: 'We leave Christmas cookies for Santa Claus.',
    matchKeywords: ['cookie', 'cookies', 'cooky'],
    targetCount: 3,
    isCollectible: true,
    accentColor: '#b86b14',
  },
  {
    id: 'christmas_bell',
    word: 'Christmas bell',
    shortLabel: 'bell',
    spokenText: 'Christmas bell',
    phonetic: '/ˈkrɪsməs bɛl/',
    chinese: '圣诞铃铛',
    sentence: 'Listen to the golden Christmas bell ring!',
    matchKeywords: ['bell', 'bells', 'belle'],
    targetCount: 3,
    isCollectible: true,
    accentColor: '#c48a00',
  },
  {
    id: 'christmas_tree',
    word: 'Christmas tree',
    shortLabel: 'tree',
    spokenText: 'Christmas tree',
    phonetic: '/ˈkrɪsməs triː/',
    chinese: '圣诞树',
    sentence: 'There is a bright star on the Christmas tree.',
    matchKeywords: ['tree', 'trees'],
    targetCount: 3,
    isCollectible: true,
    accentColor: '#1e6b45',
  },
  {
    id: 'christmas_gift',
    word: 'Christmas gift / present',
    shortLabel: 'gift / present',
    spokenText: 'Christmas gift, or present',
    phonetic: '/ˈkrɪsməs ɡɪft · ˈprɛzənt/',
    chinese: '圣诞礼物',
    sentence: 'Thank you for the lovely Christmas gift and present!',
    matchKeywords: ['gift', 'gifts', 'present', 'presents'],
    targetCount: 3,
    isCollectible: true,
    accentColor: '#c82333',
  },
  {
    id: 'santa_claus',
    word: 'Santa Claus',
    shortLabel: 'Santa Claus',
    spokenText: 'Santa Claus',
    phonetic: '/ˈsæntə klɔːz/',
    chinese: '圣诞老人',
    sentence: 'Santa Claus carries a big red stocking full of gifts.',
    matchKeywords: ['santa', 'claus', 'clause', 'clothes', 'father christmas'],
    targetCount: 0,
    isCollectible: false,
    accentColor: '#a61c2b',
  },
];

export const VOCAB_MAP: Record<VocabId, VocabItem> = VOCAB_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<VocabId, VocabItem>
);

export const COLLECTIBLE_VOCAB: VocabItem[] = VOCAB_LIST.filter((v) => v.isCollectible);

export function createEmptyCaughtCounts(): Record<CollectibleId, number> {
  return {
    christmas_candle: 0,
    christmas_cake: 0,
    christmas_cookies: 0,
    christmas_bell: 0,
    christmas_tree: 0,
    christmas_gift: 0,
  };
}

export function createEmptyReadCompleted(): Record<VocabId, boolean> {
  return {
    christmas_candle: false,
    christmas_cake: false,
    christmas_cookies: false,
    christmas_bell: false,
    christmas_tree: false,
    christmas_gift: false,
    santa_claus: false,
  };
}
