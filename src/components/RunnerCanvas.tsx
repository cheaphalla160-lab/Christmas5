import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Music,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  COLLECTIBLE_IDS,
  createEmptyCaughtCounts,
  TARGET_PER_ITEM,
  TOTAL_COLLECTIBLE_TARGET,
  VOCAB_MAP,
} from '../data/vocab';
import type {
  CollectibleId,
  DifficultySpeed,
  GameSettings,
  SpriteMap,
} from '../types/game';
import { audioEngine } from '../utils/audio';
import { formatTimeSec } from '../utils/leaderboard';

interface FallingItem {
  id: number;
  vocabId: CollectibleId;
  lane: -1 | 0 | 1;
  z: number; // 0 = horizon, 1 = past camera
  swayPhase: number;
  isNeeded: boolean;
  caught: boolean;
}

interface FlyingToStocking {
  vocabId: CollectibleId;
  startX: number;
  startY: number;
  startSize: number;
  t: number; // 0 -> 1
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  shape: 'circle' | 'star';
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Snowflake {
  x: number; // 0..1
  y: number; // 0..1
  r: number;
  speedY: number;
  drift: number;
  alpha: number;
}

interface CatchToast {
  vocabId: CollectibleId;
  word: string;
  count: number;
  bonusText: string;
  justCompletedSet: boolean;
  key: number;
}

interface SpeedConfig {
  itemSpeed: number; // z units per second
  spawnInterval: number; // seconds
  roadSpeed: number;
}

const SPEED_CONFIGS: Record<DifficultySpeed, SpeedConfig> = {
  slow: { itemSpeed: 0.24, spawnInterval: 1.55, roadSpeed: 0.42 },
  normal: { itemSpeed: 0.32, spawnInterval: 1.25, roadSpeed: 0.56 },
  fast: { itemSpeed: 0.41, spawnInterval: 0.98, roadSpeed: 0.72 },
};

interface RunnerCanvasProps {
  sprites: SpriteMap;
  settings: GameSettings;
  playerName: string;
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onToggleWords: () => void;
  onExit: () => void;
  onFinishCatching: (result: {
    caughtCounts: Record<CollectibleId, number>;
    catchScore: number;
    bonusScore: number;
    maxCombo: number;
    catchTimeSec: number;
  }) => void;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  scale: number
) {
  const w = 78 * scale;
  const h = 132 * scale;
  ctx.save();
  ctx.translate(x, baseY);

  // Soft snow shadow on ground
  ctx.fillStyle = 'rgba(18, 42, 74, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 2 * scale, w * 0.42, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(-w * 0.09, -h * 0.16, w * 0.18, h * 0.18);

  // Three lush evergreen tiers with snow caps
  const tiers = [
    { yTop: -h * 0.62, yBot: -h * 0.14, halfW: w * 0.52 },
    { yTop: -h * 0.84, yBot: -h * 0.38, halfW: w * 0.42 },
    { yTop: -h * 1.0, yBot: -h * 0.60, halfW: w * 0.3 },
  ];

  tiers.forEach((tier, idx) => {
    ctx.fillStyle = idx === 2 ? '#237a4e' : idx === 1 ? '#1b6740' : '#145233';
    ctx.beginPath();
    ctx.moveTo(0, tier.yTop);
    ctx.lineTo(tier.halfW, tier.yBot);
    ctx.quadraticCurveTo(0, tier.yBot + 7 * scale, -tier.halfW, tier.yBot);
    ctx.closePath();
    ctx.fill();

    // Snow cap along top slopes
    ctx.fillStyle = '#edf5fc';
    ctx.beginPath();
    ctx.moveTo(0, tier.yTop);
    ctx.lineTo(tier.halfW * 0.56, lerp(tier.yTop, tier.yBot, 0.56));
    ctx.quadraticCurveTo(
      tier.halfW * 0.18,
      lerp(tier.yTop, tier.yBot, 0.44),
      0,
      lerp(tier.yTop, tier.yBot, 0.52)
    );
    ctx.quadraticCurveTo(
      -tier.halfW * 0.18,
      lerp(tier.yTop, tier.yBot, 0.44),
      -tier.halfW * 0.56,
      lerp(tier.yTop, tier.yBot, 0.56)
    );
    ctx.closePath();
    ctx.fill();
  });

  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function RunnerCanvas({
  sprites,
  settings,
  playerName,
  onToggleMusic,
  onToggleSfx,
  onToggleWords,
  onExit,
  onFinishCatching,
}: RunnerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [paused, setPaused] = useState(false);
  const [caughtCounts, setCaughtCounts] = useState<Record<CollectibleId, number>>(
    createEmptyCaughtCounts
  );
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [catchToast, setCatchToast] = useState<CatchToast | null>(null);
  const [finishing, setFinishing] = useState(false);

  // Mutable simulation state kept in a ref for smooth 60fps Canvas loop
  const simRef = useRef({
    targetLane: 0 as -1 | 0 | 1,
    lanePos: 0, // smoothed float -1..1
    jumpY: 0, // 0 on ground, >0 in air
    jumpVel: 0,
    runPhase: 0,
    roadScroll: 0,
    spawnTimer: 0.45,
    elapsed: 0,
    stockingPuff: 0, // 0..1 bounce when catching
    shakeTimer: 0,
    items: [] as FallingItem[],
    nextId: 1,
    flying: [] as FlyingToStocking[],
    particles: [] as Particle[],
    floats: [] as FloatingText[],
    snow: [] as Snowflake[],
    counts: createEmptyCaughtCounts(),
    catchScore: 0,
    bonusScore: 0,
    combo: 0,
    maxCombo: 0,
    lastSpawnLane: 99,
    lastSpawnVocab: '' as string,
    finishing: false,
    finishDelay: 0,
    paused: false,
    stars: [] as { x: number; y: number; r: number; phase: number }[],
    toastCounter: 0,
  });

  // Sync props to ref
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const finishCbRef = useRef(onFinishCatching);
  finishCbRef.current = onFinishCatching;

  useEffect(() => {
    simRef.current.paused = paused;
  }, [paused]);

  // Initialize stars and snow once
  useEffect(() => {
    const snow: Snowflake[] = [];
    for (let i = 0; i < 65; i++) {
      snow.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.5 + Math.random() * 2.8,
        speedY: 0.04 + Math.random() * 0.075,
        drift: (Math.random() - 0.5) * 0.035,
        alpha: 0.45 + Math.random() * 0.45,
      });
    }
    const stars = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.28,
      r: 0.9 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
    }));
    simRef.current.snow = snow;
    simRef.current.stars = stars;
  }, []);

  const resetRun = useCallback(() => {
    const s = simRef.current;
    s.targetLane = 0;
    s.lanePos = 0;
    s.jumpY = 0;
    s.jumpVel = 0;
    s.runPhase = 0;
    s.roadScroll = 0;
    s.spawnTimer = 0.45;
    s.elapsed = 0;
    s.stockingPuff = 0;
    s.items = [];
    s.flying = [];
    s.particles = [];
    s.floats = [];
    s.counts = createEmptyCaughtCounts();
    s.catchScore = 0;
    s.bonusScore = 0;
    s.combo = 0;
    s.maxCombo = 0;
    s.lastSpawnLane = 99;
    s.lastSpawnVocab = '';
    s.finishing = false;
    s.finishDelay = 0;
    s.paused = false;

    setCaughtCounts(createEmptyCaughtCounts());
    setScore(0);
    setCombo(0);
    setElapsedSec(0);
    setCatchToast(null);
    setFinishing(false);
    setPaused(false);
  }, []);

  const moveLane = useCallback((dir: -1 | 1) => {
    const s = simRef.current;
    if (s.paused || s.finishing) return;
    const next = Math.max(-1, Math.min(1, s.targetLane + dir)) as -1 | 0 | 1;
    if (next !== s.targetLane) {
      s.targetLane = next;
      audioEngine.unlock();
      audioEngine.playLaneSfx();
    }
  }, []);

  const setLaneDirect = useCallback((lane: -1 | 0 | 1) => {
    const s = simRef.current;
    if (s.paused || s.finishing) return;
    if (s.targetLane !== lane) {
      s.targetLane = lane;
      audioEngine.unlock();
      audioEngine.playLaneSfx();
    }
  }, []);

  const triggerJump = useCallback(() => {
    const s = simRef.current;
    if (s.paused || s.finishing) return;
    if (s.jumpY <= 2) {
      s.jumpVel = 640;
      audioEngine.unlock();
      audioEngine.playJumpSfx();
    }
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        moveLane(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        moveLane(1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        triggerJump();
      } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        setPaused((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moveLane, triggerJump]);

  // Pointer / touch swipe & direct lane tap
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || finishing) return;
    audioEngine.unlock();
    touchStartRef.current = { x: e.clientX, y: e.clientY };

    // Immediate smartboard/mouse lane tap response
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.37) setLaneDirect(-1);
    else if (relX > 0.63) setLaneDirect(1);
    else setLaneDirect(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!touchStartRef.current || paused || finishing) return;
    const dx = e.clientX - touchStartRef.current.x;
    const dy = e.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      moveLane(dx > 0 ? 1 : -1);
      touchStartRef.current = { x: e.clientX, y: e.clientY };
    } else if (dy < -52 && Math.abs(dy) > Math.abs(dx)) {
      triggerJump();
      touchStartRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handlePointerUp = () => {
    touchStartRef.current = null;
  };

  // Clear catch toast smoothly
  useEffect(() => {
    if (!catchToast) return;
    const t = window.setTimeout(() => {
      setCatchToast((prev) => (prev && prev.key === catchToast.key ? null : prev));
    }, 1550);
    return () => window.clearTimeout(t);
  }, [catchToast]);

  // Main 60fps simulation & canvas render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let uiTimer = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const pickNextVocab = (counts: Record<CollectibleId, number>, lastVocab: string): CollectibleId => {
      const needed = COLLECTIBLE_IDS.filter((id) => counts[id] < TARGET_PER_ITEM);
      if (needed.length === 0) {
        return COLLECTIBLE_IDS[Math.floor(Math.random() * COLLECTIBLE_IDS.length)];
      }
      // Favor items with fewer collected so progress feels balanced and snappy
      const weighted: CollectibleId[] = [];
      for (const id of needed) {
        const remain = TARGET_PER_ITEM - counts[id];
        const weight = remain * (id === lastVocab && needed.length > 1 ? 1 : 2);
        for (let k = 0; k < weight; k++) weighted.push(id);
      }
      return weighted[Math.floor(Math.random() * weighted.length)];
    };

    const spawnParticles = (x: number, y: number, color: string, count = 16) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 70 + Math.random() * 190;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          size: 3.5 + Math.random() * 5,
          color: i % 3 === 0 ? '#ffd54f' : i % 3 === 1 ? '#ffffff' : color,
          shape: i % 2 === 0 ? 'star' : 'circle',
        });
      }
    };

    const frame = (ts: number) => {
      const rawDt = (ts - lastTs) / 1000;
      lastTs = ts;
      const dt = Math.min(rawDt, 0.05);

      const rect = container.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const s = simRef.current;
      const cfg = SPEED_CONFIGS[settingsRef.current.speed];

      // Geometry
      const centerX = w * 0.5;
      const horizonY = h * 0.27;
      const bottomY = h * 0.96;
      const roadHalfBottom = Math.min(w * 0.42, Math.max(195, h * 0.49));
      const roadHalfHorizon = roadHalfBottom * 0.13;

      const project = (laneOffset: number, z: number) => {
        const clamped = Math.max(0, Math.min(1.15, z));
        const p = Math.pow(clamped, 1.92);
        const halfRoad = lerp(roadHalfHorizon, roadHalfBottom, p);
        const laneCenterUnit = laneOffset * 0.66; // -0.66, 0, +0.66 of road half-width
        return {
          x: centerX + laneCenterUnit * halfRoad,
          y: lerp(horizonY, bottomY, p),
          halfRoad,
          scale: lerp(0.16, 1.06, p),
          p,
        };
      };

      const playerZ = 0.855;
      const playerProj = project(s.lanePos, playerZ);
      const santaH = Math.min(185, Math.max(115, w * 0.165, h * 0.24));
      const santaAspect = sprites.santa_claus.width / Math.max(1, sprites.santa_claus.height);
      const santaW = santaH * santaAspect;

      // Update simulation when not paused
      if (!s.paused) {
        if (!s.finishing) {
          s.elapsed += dt;
        }
        s.roadScroll = (s.roadScroll + cfg.roadSpeed * dt * (s.finishing ? 0.4 : 1)) % 1;
        s.runPhase += dt * (s.finishing ? 5 : 10.5);

        // Smooth lane transition (crisp <=160ms response)
        const laneFollow = 1 - Math.exp(-16 * dt);
        s.lanePos += (s.targetLane - s.lanePos) * laneFollow;

        // Jump physics
        if (s.jumpY > 0 || s.jumpVel > 0) {
          s.jumpY += s.jumpVel * dt;
          s.jumpVel -= 1850 * dt;
          if (s.jumpY <= 0) {
            s.jumpY = 0;
            s.jumpVel = 0;
          }
        }

        // Decay stocking puff
        if (s.stockingPuff > 0) {
          s.stockingPuff = Math.max(0, s.stockingPuff - dt * 3.6);
        }

        // Snow drift
        for (const f of s.snow) {
          f.y += f.speedY * dt;
          f.x += f.drift * dt;
          if (f.y > 1.02) {
            f.y = -0.02;
            f.x = Math.random();
          }
          if (f.x < -0.02) f.x = 1.02;
          if (f.x > 1.02) f.x = -0.02;
        }

        // Spawning
        if (!s.finishing) {
          s.spawnTimer -= dt;
          if (s.spawnTimer <= 0) {
            const vocabId = pickNextVocab(s.counts, s.lastSpawnVocab);
            const lanes: (-1 | 0 | 1)[] = [-1, 0, 1];
            const candidateLanes =
              lanes.filter((l) => l !== s.lastSpawnLane).length > 0
                ? lanes.filter((l) => l !== s.lastSpawnLane)
                : lanes;
            const lane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];

            s.items.push({
              id: s.nextId++,
              vocabId,
              lane,
              z: 0.03,
              swayPhase: Math.random() * Math.PI * 2,
              isNeeded: s.counts[vocabId] < TARGET_PER_ITEM,
              caught: false,
            });
            s.lastSpawnLane = lane;
            s.lastSpawnVocab = vocabId;
            s.spawnTimer = cfg.spawnInterval * (0.86 + Math.random() * 0.28);
          }
        }

        // Move falling items & check catch
        const stockingAnchorX = playerProj.x - santaW * 0.29;
        const stockingAnchorY = playerProj.y - santaH * 0.52 - s.jumpY * 0.3;

        for (const item of s.items) {
          if (item.caught) continue;
          item.z += cfg.itemSpeed * dt;
          item.swayPhase += dt * 3.5;

          // Catch window around Santa's stocking depth
          if (!s.finishing && item.z >= 0.77 && item.z <= 0.92) {
            const laneDiff = Math.abs(s.lanePos - item.lane);
            if (laneDiff <= 0.52) {
              item.caught = true;
              const pInfo = project(item.lane, item.z);
              const skyDropT = Math.min(1, item.z / 0.44);
              const skyOffset = (1 - skyDropT * skyDropT) * (h * 0.24);
              const ix = pInfo.x;
              const iy = pInfo.y - skyOffset - 50 * pInfo.scale;

              s.flying.push({
                vocabId: item.vocabId,
                startX: ix,
                startY: iy,
                startSize: 96 * pInfo.scale,
                t: 0,
              });

              const meta = VOCAB_MAP[item.vocabId];
              const prevCount = s.counts[item.vocabId];
              const needed = prevCount < TARGET_PER_ITEM;

              if (needed) {
                const nextCount = prevCount + 1;
                s.counts[item.vocabId] = nextCount;
                s.combo += 1;
                if (s.combo > s.maxCombo) s.maxCombo = s.combo;
                const basePts = 100 + Math.min(s.combo - 1, 6) * 15;
                let bonus = 0;
                const justCompletedSet = nextCount === TARGET_PER_ITEM;
                if (justCompletedSet) {
                  bonus = 50;
                  s.bonusScore += bonus;
                }
                s.catchScore += basePts;
                s.stockingPuff = 1;

                // Update needed flags on remaining items of this type
                if (justCompletedSet) {
                  for (const other of s.items) {
                    if (other.vocabId === item.vocabId) other.isNeeded = false;
                  }
                }

                const totalNow = Object.values(s.counts).reduce((a, b) => a + b, 0);
                spawnParticles(stockingAnchorX, stockingAnchorY, meta.accentColor, justCompletedSet ? 28 : 16);
                s.floats.push({
                  x: stockingAnchorX,
                  y: stockingAnchorY - 28,
                  text: justCompletedSet ? `+${basePts + bonus} Complete!` : `+${basePts}`,
                  color: justCompletedSet ? '#ffd54f' : '#ffffff',
                  life: 0,
                  maxLife: 0.95,
                });

                if (justCompletedSet && totalNow < TOTAL_COLLECTIBLE_TARGET) {
                  audioEngine.playWordCompleteSfx();
                } else {
                  audioEngine.playCatchSfx(s.combo);
                }

                // Speak the caught English word clearly!
                audioEngine.speakText(meta.spokenText, settingsRef.current.voiceSlow);

                s.toastCounter += 1;
                setCatchToast({
                  vocabId: item.vocabId,
                  word: meta.word,
                  count: nextCount,
                  bonusText: justCompletedSet ? '3/3 Done! +50' : `${nextCount}/3`,
                  justCompletedSet,
                  key: s.toastCounter,
                });

                setCaughtCounts({ ...s.counts });
                setScore(s.catchScore + s.bonusScore);
                setCombo(s.combo);

                if (totalNow >= TOTAL_COLLECTIBLE_TARGET) {
                  s.finishing = true;
                  s.finishDelay = 1.25;
                  setFinishing(true);
                  audioEngine.playVictoryFanfare();
                  spawnParticles(w * 0.5, h * 0.42, '#ffd54f', 42);
                  spawnParticles(w * 0.35, h * 0.5, '#ff5252', 26);
                  spawnParticles(w * 0.65, h * 0.5, '#4ade80', 26);
                }
              } else {
                // Extra bonus for catching an already 3/3 item
                s.bonusScore += 15;
                s.stockingPuff = 0.7;
                spawnParticles(stockingAnchorX, stockingAnchorY, '#ffd54f', 10);
                s.floats.push({
                  x: stockingAnchorX,
                  y: stockingAnchorY - 24,
                  text: '+15 Bonus',
                  color: '#ffe082',
                  life: 0,
                  maxLife: 0.75,
                });
                audioEngine.playCatchSfx(1);
                audioEngine.speakText(meta.spokenText, settingsRef.current.voiceSlow);
                setScore(s.catchScore + s.bonusScore);
              }
            }
          }
        }

        // Remove items past camera or caught
        s.items = s.items.filter((it) => !it.caught && it.z < 1.09);

        // Animate flying items into Santa's stocking
        for (const f of s.flying) {
          f.t += dt * 3.4;
        }
        s.flying = s.flying.filter((f) => f.t < 1);

        // Animate particles
        for (const pt of s.particles) {
          pt.life += dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += 320 * dt;
        }
        s.particles = s.particles.filter((pt) => pt.life < pt.maxLife);

        // Animate floating score text
        for (const ft of s.floats) {
          ft.life += dt;
          ft.y -= 52 * dt;
        }
        s.floats = s.floats.filter((ft) => ft.life < ft.maxLife);

        // Finish transition into Read-Aloud Stage
        if (s.finishing) {
          s.finishDelay -= dt;
          if (s.finishDelay <= 0) {
            finishCbRef.current({
              caughtCounts: { ...s.counts },
              catchScore: s.catchScore,
              bonusScore: s.bonusScore,
              maxCombo: s.maxCombo,
              catchTimeSec: s.elapsed,
            });
            return;
          }
        }

        uiTimer += dt;
        if (uiTimer >= 0.25) {
          uiTimer = 0;
          setElapsedSec(s.elapsed);
        }
      }

      // ================= RENDER SCENE =================
      ctx.clearRect(0, 0, w, h);

      // 1. Winter twilight sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
      skyGrad.addColorStop(0, '#0d2244');
      skyGrad.addColorStop(0.45, '#1e4d82');
      skyGrad.addColorStop(0.78, '#4a85bd');
      skyGrad.addColorStop(1, '#f4d39c');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY + 42);

      // Subtle aurora ribbon across upper sky
      ctx.save();
      const auroraGrad = ctx.createLinearGradient(w * 0.15, 0, w * 0.85, horizonY * 0.8);
      auroraGrad.addColorStop(0, 'rgba(110, 231, 183, 0)');
      auroraGrad.addColorStop(0.35, 'rgba(110, 231, 183, 0.11)');
      auroraGrad.addColorStop(0.65, 'rgba(147, 197, 253, 0.12)');
      auroraGrad.addColorStop(1, 'rgba(110, 231, 183, 0)');
      ctx.fillStyle = auroraGrad;
      ctx.beginPath();
      ctx.moveTo(0, horizonY * 0.48);
      ctx.bezierCurveTo(
        w * 0.3,
        horizonY * 0.14 + Math.sin(ts * 0.0005) * 12,
        w * 0.7,
        horizonY * 0.62 + Math.cos(ts * 0.0004) * 12,
        w,
        horizonY * 0.28
      );
      ctx.lineTo(w, horizonY * 0.68);
      ctx.bezierCurveTo(
        w * 0.68,
        horizonY * 0.9,
        w * 0.28,
        horizonY * 0.38,
        0,
        horizonY * 0.75
      );
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Twinkling stars
      for (const st of s.stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(ts * 0.003 + st.phase);
        ctx.fillStyle = `rgba(255, 248, 214, ${twinkle.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm glowing crescent moon
      const moonX = w * 0.81;
      const moonY = horizonY * 0.38;
      const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 72);
      moonGlow.addColorStop(0, 'rgba(255, 244, 198, 0.45)');
      moonGlow.addColorStop(1, 'rgba(255, 244, 198, 0)');
      ctx.fillStyle = moonGlow;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff5cf';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#183f6f';
      ctx.beginPath();
      ctx.arc(moonX + 10, moonY - 5, 20, 0, Math.PI * 2);
      ctx.fill();

      // 2. Distant snowy alpine mountains
      ctx.fillStyle = '#2d5784';
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 8);
      ctx.lineTo(w * 0.12, horizonY - 46);
      ctx.lineTo(w * 0.27, horizonY - 8);
      ctx.lineTo(w * 0.4, horizonY - 56);
      ctx.lineTo(w * 0.56, horizonY - 12);
      ctx.lineTo(w * 0.72, horizonY - 52);
      ctx.lineTo(w * 0.87, horizonY - 16);
      ctx.lineTo(w, horizonY - 40);
      ctx.lineTo(w, horizonY + 18);
      ctx.lineTo(0, horizonY + 18);
      ctx.closePath();
      ctx.fill();

      // Snow ridge highlights
      ctx.fillStyle = 'rgba(236, 246, 255, 0.52)';
      const peaks = [
        [0.12, -46, 0.06, -18, 0.18, -16],
        [0.4, -56, 0.34, -22, 0.46, -24],
        [0.72, -52, 0.65, -20, 0.79, -22],
      ];
      for (const [px, py, lx, ly, rx, ry] of peaks) {
        ctx.beginPath();
        ctx.moveTo(w * px, horizonY + py);
        ctx.lineTo(w * rx, horizonY + ry);
        ctx.lineTo(w * px + 4, horizonY + py + 18);
        ctx.lineTo(w * lx, horizonY + ly);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Snowy ground field below horizon
      const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      groundGrad.addColorStop(0, '#c8dff2');
      groundGrad.addColorStop(0.28, '#e6f1fa');
      groundGrad.addColorStop(1, '#f4f9fd');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      // Cozy village silhouettes along horizon edges
      const cottages = [0.16, 0.24, 0.75, 0.83];
      for (const cxRatio of cottages) {
        const bx = w * cxRatio;
        ctx.fillStyle = '#4a352e';
        ctx.fillRect(bx - 16, horizonY - 12, 32, 16);
        ctx.fillStyle = '#992c34';
        ctx.beginPath();
        ctx.moveTo(bx - 21, horizonY - 11);
        ctx.lineTo(bx, horizonY - 26);
        ctx.lineTo(bx + 21, horizonY - 11);
        ctx.closePath();
        ctx.fill();
        // Snow roof edge
        ctx.strokeStyle = '#f2f7fc';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(bx - 20, horizonY - 11);
        ctx.lineTo(bx, horizonY - 26);
        ctx.lineTo(bx + 20, horizonY - 11);
        ctx.stroke();
        // Warm glowing windows
        ctx.fillStyle = '#ffda6b';
        ctx.fillRect(bx - 9, horizonY - 7, 6, 6);
        ctx.fillRect(bx + 3, horizonY - 7, 6, 6);
      }

      // 4. Temple Run 3-Lane Perspective Road
      const pTopL = centerX - roadHalfHorizon;
      const pTopR = centerX + roadHalfHorizon;
      const pBotL = centerX - roadHalfBottom;
      const pBotR = centerX + roadHalfBottom;

      // Road outer snow curb
      ctx.fillStyle = '#b4cde6';
      ctx.beginPath();
      ctx.moveTo(pTopL - 10, horizonY);
      ctx.lineTo(pTopR + 10, horizonY);
      ctx.lineTo(pBotR + 28, bottomY + 30);
      ctx.lineTo(pBotL - 28, bottomY + 30);
      ctx.closePath();
      ctx.fill();

      // Main warm-lit snowy cobblestone path surface
      const roadGrad = ctx.createLinearGradient(0, horizonY, 0, bottomY);
      roadGrad.addColorStop(0, '#5a7396');
      roadGrad.addColorStop(0.35, '#728dad');
      roadGrad.addColorStop(1, '#4c6788');
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(pTopL, horizonY);
      ctx.lineTo(pTopR, horizonY);
      ctx.lineTo(pBotR, bottomY + 30);
      ctx.lineTo(pBotL, bottomY + 30);
      ctx.closePath();
      ctx.fill();

      // Scrolling stone/plank stripes across the path for thrilling forward speed
      const stripeCount = 12;
      for (let i = 0; i < stripeCount; i++) {
        const z = ((i / stripeCount) + s.roadScroll / stripeCount * 3) % 1;
        const p = Math.pow(z, 1.92);
        const y = lerp(horizonY, bottomY, p);
        const hr = lerp(roadHalfHorizon, roadHalfBottom, p);
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(235, 245, 255, 0.24)' : 'rgba(24, 42, 68, 0.16)';
        const th = Math.max(1.5, 16 * p);
        ctx.fillRect(centerX - hr + 2, y, hr * 2 - 4, th);
      }

      // Highlight the student's active lane softly so spatial alignment is unmistakable
      const activeLaneL = s.targetLane * 0.66 - 0.33;
      const activeLaneR = s.targetLane * 0.66 + 0.33;
      ctx.fillStyle = 'rgba(255, 226, 130, 0.16)';
      ctx.beginPath();
      ctx.moveTo(centerX + activeLaneL * roadHalfHorizon, horizonY);
      ctx.lineTo(centerX + activeLaneR * roadHalfHorizon, horizonY);
      ctx.lineTo(centerX + activeLaneR * roadHalfBottom, bottomY + 30);
      ctx.lineTo(centerX + activeLaneL * roadHalfBottom, bottomY + 30);
      ctx.closePath();
      ctx.fill();

      // Crisp golden dashed lane divider lines
      for (const divUnit of [-0.33, 0.33]) {
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centerX + divUnit * roadHalfHorizon, horizonY);
        ctx.lineTo(centerX + divUnit * roadHalfBottom, bottomY + 30);
        ctx.stroke();
      }

      // Scrolling candy-cane posts + warm string fairy lights + pine trees lining both sides
      const propCount = 7;
      const treeZs: number[] = [];
      for (let i = 0; i < propCount; i++) {
        treeZs.push(((i / propCount) + s.roadScroll) % 1);
      }
      treeZs.sort((a, b) => a - b);

      let prevLeftLight: { x: number; y: number } | null = null;
      let prevRightLight: { x: number; y: number } | null = null;

      for (const z of treeZs) {
        if (z < 0.04) continue;
        const p = Math.pow(z, 1.92);
        const y = lerp(horizonY, bottomY, p);
        const hr = lerp(roadHalfHorizon, roadHalfBottom, p);
        const sc = lerp(0.18, 1.32, p);

        // Background pine trees flanking both sides
        const treeOff = hr + 64 * sc;
        drawPineTree(ctx, centerX - treeOff, y + 6 * sc, sc * 0.95);
        drawPineTree(ctx, centerX + treeOff, y + 6 * sc, sc * 0.95);

        // Candy-cane path border posts
        const postH = 44 * sc;
        const postW = Math.max(2.5, 9 * sc);
        for (const side of [-1, 1]) {
          const px = centerX + side * (hr + 4 * sc);
          ctx.fillStyle = '#fff5f5';
          ctx.fillRect(px - postW / 2, y - postH, postW, postH);
          // Red diagonal candy stripes
          ctx.fillStyle = '#c82333';
          const stripeCountPost = 4;
          for (let st = 0; st < stripeCountPost; st++) {
            const sy = y - postH + (st / stripeCountPost) * postH;
            ctx.fillRect(px - postW / 2, sy, postW, postH / (stripeCountPost * 2.1));
          }
          // Glowing warm bulb on top
          const bulbR = Math.max(2, 6 * sc);
          ctx.fillStyle = '#ffe082';
          ctx.beginPath();
          ctx.arc(px, y - postH, bulbR, 0, Math.PI * 2);
          ctx.fill();

          const pt = { x: px, y: y - postH };
          if (side === -1) {
            if (prevLeftLight) {
              ctx.strokeStyle = 'rgba(255, 224, 130, 0.55)';
              ctx.lineWidth = Math.max(1, 2 * sc);
              ctx.beginPath();
              ctx.moveTo(prevLeftLight.x, prevLeftLight.y);
              ctx.quadraticCurveTo(
                (prevLeftLight.x + pt.x) / 2,
                (prevLeftLight.y + pt.y) / 2 + 16 * sc,
                pt.x,
                pt.y
              );
              ctx.stroke();
            }
            prevLeftLight = pt;
          } else {
            if (prevRightLight) {
              ctx.strokeStyle = 'rgba(255, 224, 130, 0.55)';
              ctx.lineWidth = Math.max(1, 2 * sc);
              ctx.beginPath();
              ctx.moveTo(prevRightLight.x, prevRightLight.y);
              ctx.quadraticCurveTo(
                (prevRightLight.x + pt.x) / 2,
                (prevRightLight.y + pt.y) / 2 + 16 * sc,
                pt.x,
                pt.y
              );
              ctx.stroke();
            }
            prevRightLight = pt;
          }
        }
      }

      // 5. Render Falling Christmas Items (back to front by z)
      const sortedItems = [...s.items].sort((a, b) => a.z - b.z);
      for (const item of sortedItems) {
        const proj = project(item.lane, item.z);
        const sprite = sprites[item.vocabId];
        const meta = VOCAB_MAP[item.vocabId];

        // Smooth arc falling from the sky onto the lane
        const skyDropT = Math.min(1, item.z / 0.44);
        const easeSky = 1 - skyDropT * skyDropT;
        const skyOffset = easeSky * (h * 0.24);
        const hoverBob = Math.sin(item.swayPhase) * (6 * proj.scale);

        // Ground shadow ellipse directly in the target lane so alignment is crystal clear!
        const shadowAlpha = lerp(0.14, 0.34, skyDropT) * (item.isNeeded ? 1 : 0.72);
        const shadowRx = 38 * proj.scale * lerp(0.65, 1.0, skyDropT);
        ctx.fillStyle = `rgba(14, 34, 62, ${shadowAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(proj.x, proj.y - 4 * proj.scale, shadowRx, shadowRx * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();

        // Target lane glow ring when close
        if (item.isNeeded && item.z > 0.35 && item.z < 0.88) {
          ctx.strokeStyle = `rgba(255, 224, 130, ${(0.55 * (1 - Math.abs(item.z - 0.72))).toFixed(2)})`;
          ctx.lineWidth = Math.max(1.5, 3 * proj.scale);
          ctx.beginPath();
          ctx.ellipse(
            proj.x,
            proj.y - 4 * proj.scale,
            shadowRx * 1.15,
            shadowRx * 0.38,
            0,
            0,
            Math.PI * 2
          );
          ctx.stroke();
        }

        const itemH = Math.min(148, 124 * proj.scale);
        const aspect = sprite.width / Math.max(1, sprite.height);
        const itemW = itemH * aspect;
        const drawX = proj.x;
        const drawY = proj.y - skyOffset - itemH * 0.56 + hoverBob;

        // Soft glowing aura halo so every illustration pops brightly against BOTH twilight sky and road
        const auraR = Math.max(itemW, itemH) * 0.68;
        const aura = ctx.createRadialGradient(drawX, drawY, auraR * 0.12, drawX, drawY, auraR);
        if (item.isNeeded) {
          aura.addColorStop(0, 'rgba(255, 252, 232, 0.92)');
          aura.addColorStop(0.58, 'rgba(255, 238, 178, 0.38)');
          aura.addColorStop(1, 'rgba(255, 238, 178, 0)');
        } else {
          aura.addColorStop(0, 'rgba(232, 245, 255, 0.62)');
          aura.addColorStop(1, 'rgba(232, 245, 255, 0)');
        }
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(drawX, drawY, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Draw exact fixed illustration
        ctx.save();
        if (!item.isNeeded) ctx.globalAlpha = 0.85;
        ctx.drawImage(sprite.image, drawX - itemW / 2, drawY - itemH / 2, itemW, itemH);
        ctx.restore();

        // Already-collected checkmark marker if 3/3 done
        if (!item.isNeeded && proj.scale > 0.38) {
          const br = Math.max(9, 13 * proj.scale);
          const bx = drawX + itemW * 0.32;
          const by = drawY - itemH * 0.32;
          ctx.fillStyle = '#1e6b45';
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.5, 2.2 * proj.scale);
          ctx.beginPath();
          ctx.moveTo(bx - br * 0.42, by + br * 0.04);
          ctx.lineTo(bx - br * 0.08, by + br * 0.36);
          ctx.lineTo(bx + br * 0.46, by - br * 0.28);
          ctx.stroke();
        }

        // Crisp readable English word label below approaching item (if enabled)
        if (settingsRef.current.showWordsInGame && item.z > 0.23) {
          const fontSize = Math.round(Math.max(11, Math.min(20, 21 * proj.scale)));
          ctx.font = `700 ${fontSize}px "Fredoka", "Nunito", sans-serif`;
          const label = meta.shortLabel;
          const metrics = ctx.measureText(label);
          const padX = Math.max(7, 11 * proj.scale);
          const plaqueW = metrics.width + padX * 2;
          const plaqueH = fontSize + Math.max(6, 8 * proj.scale);
          const plaqueX = drawX - plaqueW / 2;
          const plaqueY = drawY + itemH * 0.42;

          ctx.fillStyle = item.isNeeded ? 'rgba(255, 255, 255, 0.96)' : 'rgba(232, 240, 248, 0.88)';
          ctx.strokeStyle = item.isNeeded ? meta.accentColor : '#64748b';
          ctx.lineWidth = Math.max(1.5, 2 * proj.scale);
          drawRoundedRect(ctx, plaqueX, plaqueY, plaqueW, plaqueH, plaqueH * 0.45);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#182235';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, drawX, plaqueY + plaqueH / 2 + 0.5);
        }
      }

      // 6. Render Santa Claus with his big open Christmas Stocking
      const bobY = Math.abs(Math.sin(s.runPhase)) * 10;
      const tilt = (s.targetLane - s.lanePos) * 0.14 + Math.sin(s.runPhase * 0.5) * 0.03;
      const puffScale = 1 + Math.sin(s.stockingPuff * Math.PI) * 0.14;

      // Ground contact shadow beneath Santa
      const shScale = Math.max(0.45, 1 - s.jumpY / 380);
      ctx.fillStyle = 'rgba(14, 34, 62, 0.34)';
      ctx.beginPath();
      ctx.ellipse(
        playerProj.x,
        playerProj.y - 6,
        santaW * 0.36 * shScale,
        15 * shScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Subtle warm spotlight beneath Santa
      const santaGlow = ctx.createRadialGradient(
        playerProj.x,
        playerProj.y - santaH * 0.48 - bobY - s.jumpY * 0.3,
        18,
        playerProj.x,
        playerProj.y - santaH * 0.48 - bobY - s.jumpY * 0.3,
        santaH * 0.72
      );
      santaGlow.addColorStop(0, 'rgba(255, 248, 224, 0.36)');
      santaGlow.addColorStop(1, 'rgba(255, 248, 224, 0)');
      ctx.fillStyle = santaGlow;
      ctx.beginPath();
      ctx.arc(
        playerProj.x,
        playerProj.y - santaH * 0.48 - bobY - s.jumpY * 0.3,
        santaH * 0.72,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.save();
      ctx.translate(playerProj.x, playerProj.y - bobY - s.jumpY * 0.3);
      ctx.rotate(tilt);
      ctx.scale(puffScale, 2 - puffScale < 0.9 ? 0.94 : puffScale * 0.98 + 0.02);
      ctx.drawImage(sprites.santa_claus.image, -santaW / 2, -santaH, santaW, santaH);
      ctx.restore();

      // 7. Render items flying in an arc into Santa's open stocking
      const targetX = playerProj.x - santaW * 0.28;
      const targetY = playerProj.y - santaH * 0.56 - bobY - s.jumpY * 0.3;
      for (const fl of s.flying) {
        const sp = sprites[fl.vocabId];
        const t = Math.min(1, fl.t);
        const ease = 1 - Math.pow(1 - t, 3);
        const fx = lerp(fl.startX, targetX, ease);
        const fy = lerp(fl.startY, targetY, ease) - Math.sin(t * Math.PI) * 75;
        const size = lerp(fl.startSize, 26, ease);
        const asp = sp.width / Math.max(1, sp.height);
        ctx.save();
        ctx.globalAlpha = 1 - t * 0.3;
        ctx.translate(fx, fy);
        ctx.rotate(t * 0.6);
        ctx.drawImage(sp.image, (-size * asp) / 2, -size / 2, size * asp, size);
        ctx.restore();
      }

      // 8. Particles & floating score text
      for (const pt of s.particles) {
        const alpha = 1 - pt.life / pt.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.shape === 'star') {
          drawStar(ctx, pt.x, pt.y, pt.size * 1.35, pt.size * 0.55);
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const ft of s.floats) {
        const alpha = 1 - ft.life / ft.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 22px "Fredoka", "Nunito", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(14, 32, 60, 0.85)';
        ctx.lineWidth = 5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // 9. Gentle foreground snowflakes
      for (const f of s.snow) {
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [sprites]);

  const totalCaught = COLLECTIBLE_IDS.reduce((sum, id) => sum + caughtCounts[id], 0);

  return (
    <div className="relative flex flex-col w-full h-[100dvh] overflow-hidden bg-[#0d2244] select-none">
      {/* Compact Unobtrusive Top HUD */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-6 py-2.5 bg-[#0d2244]/92 border-b border-white/15 text-white shrink-0">
        <div className="flex items-center gap-4 min-w-0">
          <div className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            Santa&apos;s Word Run
          </div>
          <div className="hidden sm:flex items-center gap-2 text-sm text-sky-100/90 whitespace-nowrap tabular-nums">
            <span className="truncate max-w-[140px]">{playerName || 'Student'}</span>
            <span aria-hidden="true">·</span>
            <span>Caught {totalCaught}/{TOTAL_COLLECTIBLE_TARGET}</span>
            <span aria-hidden="true">·</span>
            <span>{formatTimeSec(elapsedSec)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2 mr-1 text-sm sm:text-base font-bold text-amber-300 tabular-nums whitespace-nowrap">
            <span>{score} pts</span>
            {combo >= 2 && (
              <span className="text-xs font-semibold text-amber-100">
                · {combo}x
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleWords}
            className="hidden md:inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-bold bg-white/12 hover:bg-white/22 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Toggle word labels on falling items"
          >
            {settings.showWordsInGame ? 'Words: On' : 'Words: Hidden'}
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            className="p-2 rounded-lg bg-white/12 hover:bg-white/22 text-white transition-colors shrink-0 cursor-pointer"
            aria-label={settings.musicEnabled ? 'Mute background music' : 'Play background music'}
            title={settings.musicEnabled ? 'Music On' : 'Music Off'}
          >
            <Music className={`w-4 h-4 ${settings.musicEnabled ? 'text-amber-300' : 'text-white/45'}`} />
          </button>

          <button
            type="button"
            onClick={onToggleSfx}
            className="p-2 rounded-lg bg-white/12 hover:bg-white/22 text-white transition-colors shrink-0 cursor-pointer"
            aria-label={settings.sfxEnabled ? 'Mute voice and sound effects' : 'Enable voice and sound effects'}
            title={settings.sfxEnabled ? 'Voice & SFX On' : 'Voice & SFX Off'}
          >
            {settings.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/45" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="p-2 rounded-lg bg-white/12 hover:bg-white/22 text-white transition-colors shrink-0 cursor-pointer"
            aria-label={paused ? 'Resume game' : 'Pause game'}
            title={paused ? 'Resume' : 'Pause'}
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-lg bg-white/12 hover:bg-red-600/80 text-white transition-colors shrink-0 cursor-pointer"
            aria-label="Back to menu"
            title="Exit to Menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Live Temple-Run Canvas */}
      <div ref={containerRef} className="relative flex-1 w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full h-full touch-none cursor-pointer"
        />

        {/* Crisp Caught Word Callout Banner */}
        {catchToast && !finishing && (
          <div
            key={catchToast.key}
            className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 animate-pop-in flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/96 shadow-xl border-2 border-amber-400"
          >
            <img
              src={sprites[catchToast.vocabId].dataUrl}
              alt={catchToast.word}
              className="w-11 h-11 object-contain shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="leading-tight">
              <div className="font-display text-lg font-bold text-[#182235] whitespace-nowrap">
                {catchToast.word}
              </div>
              <div className="text-xs font-bold text-[#1e6b45] tabular-nums whitespace-nowrap">
                In Stocking · {catchToast.bonusText}
              </div>
            </div>
          </div>
        )}

        {/* Touch/Keyboard Quick Controls (discreet bottom corners) */}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-end justify-between z-10 sm:hidden">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              moveLane(-1);
            }}
            className="pointer-events-auto w-14 h-14 rounded-2xl bg-white/85 active:bg-white text-[#182235] shadow-lg flex items-center justify-center"
            aria-label="Move Left"
          >
            <ChevronLeft className="w-7 h-7" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              moveLane(1);
            }}
            className="pointer-events-auto w-14 h-14 rounded-2xl bg-white/85 active:bg-white text-[#182235] shadow-lg flex items-center justify-center"
            aria-label="Move Right"
          >
            <ChevronRight className="w-7 h-7" />
          </button>
        </div>

        {/* All 18 Caught Celebration Overlay */}
        {finishing && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d2244]/40 backdrop-blur-[2px]">
            <div className="animate-pop-in px-8 py-6 rounded-3xl bg-white shadow-2xl text-center border-2 border-amber-400">
              <div className="font-display text-3xl sm:text-4xl font-bold text-[#c82333]">
                Stocking Full! 18 / 18
              </div>
              <div className="mt-1 text-base font-bold text-[#182235]">
                太棒了！现在打开圣诞袜一起大声朗读吧！
              </div>
            </div>
          </div>
        )}

        {/* Pause Modal */}
        {paused && !finishing && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0d2244]/65 backdrop-blur-sm p-4">
            <div className="animate-pop-in w-full max-w-sm rounded-3xl bg-white p-7 text-center shadow-2xl">
              <h2 className="font-display text-2xl font-bold text-[#182235]">
                Game Paused
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Use ← / → keys or tap any lane to guide Santa&apos;s stocking.
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="w-full py-3 rounded-xl bg-[#c82333] hover:bg-[#9e1b28] text-white font-display font-bold text-base transition-colors cursor-pointer"
                >
                  Resume Running
                </button>
                <button
                  type="button"
                  onClick={resetRun}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#182235] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Restart Round
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="w-full py-2.5 rounded-xl text-slate-600 hover:text-[#182235] font-bold text-sm transition-colors cursor-pointer"
                >
                  Back to Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Stocking Collection Tray — 6 Fixed Vocab Slots (3 each = 18) */}
      <footer className="relative z-20 bg-white border-t-2 border-amber-300/80 px-2 sm:px-5 py-2 shrink-0">
        <div className="max-w-5xl mx-auto grid grid-cols-6 gap-1.5 sm:gap-2.5">
          {COLLECTIBLE_IDS.map((id) => {
            const item = VOCAB_MAP[id];
            const count = caughtCounts[id];
            const done = count >= TARGET_PER_ITEM;
            return (
              <div
                key={item.id}
                className={`relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-2.5 py-1.5 rounded-xl transition-colors ${
                  done
                    ? 'bg-emerald-50 ring-1 ring-emerald-500/50'
                    : 'bg-slate-50 ring-1 ring-slate-200/90'
                }`}
              >
                <img
                  src={sprites[item.id].dataUrl}
                  alt={item.word}
                  className="w-8 h-8 sm:w-10 sm:h-10 object-contain shrink-0"
                  referrerPolicy="no-referrer"
                />
                <div className="min-w-0 text-center sm:text-left leading-tight">
                  <div className="hidden md:block text-xs font-bold text-[#182235] truncate max-w-[92px]">
                    {item.shortLabel}
                  </div>
                  <div
                    className={`text-xs font-extrabold tabular-nums flex items-center justify-center sm:justify-start gap-0.5 ${
                      done ? 'text-[#1e6b45]' : 'text-slate-600'
                    }`}
                  >
                    <span>
                      {count}/{TARGET_PER_ITEM}
                    </span>
                    {done && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={3} />}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
