import type { GameId, GamePlayRecord, GameTrackId, Track } from '../types';

/** 3 hours (10,800 seconds) of cumulative playtime unlocks a game's music card */
export const GAME_UNLOCK_SECONDS = 3 * 60 * 60;

/** Shared across all https://amapchiba-png.github.io/* GitHub Pages apps */
export const GAME_CARDS_STORAGE_KEY = 'melosync_game_cards_v1';

export interface GameTrackDef {
  gameTrackId: GameTrackId;
  title: string;
  subtitle: string;
  duration: number;
  accentIndex: number;
}

export interface GameCardDef {
  id: GameId;
  name: string;
  japaneseName: string;
  tagline: string;
  playUrl: string;
  repoUrl: string;
  emoji: string;
  badgeLabel: string;
  coverImage: string;
  cardGradient: string;
  glowClass: string;
  tracks: GameTrackDef[];
}

export const GAME_CARDS: GameCardDef[] = [
  {
    id: 'axolotl-gunfight',
    name: 'AXOLOTL GUNFIGHT',
    japaneseName: 'ウーパールーパー銃撃戦',
    tagline: 'ゆるキャラウーパールーパーたちのスプラ風タクティカルインクバトル！',
    playUrl: 'https://amapchiba-png.github.io/axolotl-gunfight/',
    repoUrl: 'https://github.com/amapchiba-png/axolotl-gunfight',
    emoji: '🔫',
    badgeLabel: 'INK BATTLE',
    coverImage: './cards/axolotl-gunfight.jpg',
    cardGradient: 'from-pink-500 via-fuchsia-500 to-cyan-500',
    glowClass: 'shadow-pink-500/25',
    tracks: [
      {
        gameTrackId: 'axolotl-gunfight-battle',
        title: 'Ink Splash Battle!',
        subtitle: 'バトルBGM（オリジナル再現アレンジ）',
        duration: 48,
        accentIndex: 4,
      },
      {
        gameTrackId: 'axolotl-gunfight-title',
        title: 'Yuru-Chara Marimba',
        subtitle: 'タイトル画面 癒しマリンバBGM',
        duration: 44,
        accentIndex: 3,
      },
    ],
  },
  {
    id: 'backrooms',
    name: 'Backrooms',
    japaneseName: 'バックルームズ',
    tagline: '無限に続く黄色い廊下と幻想的なプールルームを探索する3Dサバイバル',
    playUrl: 'https://amapchiba-png.github.io/backrooms/',
    repoUrl: 'https://github.com/amapchiba-png/backrooms',
    emoji: '🚪',
    badgeLabel: 'LIMINAL 3D',
    coverImage: './cards/backrooms.jpg',
    cardGradient: 'from-amber-500 via-yellow-500 to-teal-500',
    glowClass: 'shadow-amber-500/25',
    tracks: [
      {
        gameTrackId: 'backrooms-level0',
        title: 'Level 0 — Fluorescent Drift',
        subtitle: 'Level 0 蛍光灯ハム＆ローファイシンセ',
        duration: 48,
        accentIndex: 2,
      },
      {
        gameTrackId: 'backrooms-poolrooms',
        title: 'Level 37 — Poolrooms Oasis',
        subtitle: 'プールルーム 幻想アンビエント',
        duration: 48,
        accentIndex: 1,
      },
    ],
  },
  {
    id: 'level52-defense',
    name: 'LEVEL 52 DEFENSE',
    japaneseName: 'パーティーぷーぱー vs パーティーゴア',
    tagline: 'ゲートを守り抜け！パーティーぷーぱーたちの白熱防衛アクション',
    playUrl: 'https://amapchiba-png.github.io/level52-defense/',
    repoUrl: 'https://github.com/amapchiba-png/level52-defense',
    emoji: '🛡️',
    badgeLabel: 'TOWER DEFENSE',
    coverImage: './cards/level52-defense.jpg',
    cardGradient: 'from-violet-600 via-purple-600 to-rose-500',
    glowClass: 'shadow-violet-500/25',
    tracks: [
      {
        gameTrackId: 'level52-defense-theme',
        title: "Party Pooper's Last Stand",
        subtitle: 'LEVEL 52 防衛バトル・チップチューン',
        duration: 46,
        accentIndex: 0,
      },
    ],
  },
  {
    id: 'axolotl-big-adventure',
    name: 'Axolotl Big Adventure',
    japaneseName: 'ウーパールーパー大冒険',
    tagline: '不思議な水中世界と惑星を旅する幻想的3DアドベンチャーRPG',
    playUrl: 'https://amapchiba-png.github.io/axolotl-big-adventure/',
    repoUrl: 'https://github.com/amapchiba-png/axolotl-big-adventure',
    emoji: '🌊',
    badgeLabel: 'WATER RPG',
    coverImage: './cards/axolotl-big-adventure.jpg',
    cardGradient: 'from-cyan-500 via-blue-500 to-indigo-600',
    glowClass: 'shadow-cyan-500/25',
    tracks: [
      {
        gameTrackId: 'axolotl-adventure-overture',
        title: 'Abyssal Axolotl Overture',
        subtitle: '幻想水中RPG 冒険オーバーチュア',
        duration: 48,
        accentIndex: 5,
      },
    ],
  },
];

export const GAME_CARD_BY_ID = new Map<GameId, GameCardDef>(
  GAME_CARDS.map((card) => [card.id, card])
);

interface StoredGameCardsPayload {
  version: 1;
  records: Partial<Record<GameId, GamePlayRecord>>;
}

export function isGameUnlocked(record?: GamePlayRecord): boolean {
  if (!record) return false;
  return Boolean(record.unlockedAt) || record.playSeconds >= GAME_UNLOCK_SECONDS;
}

export function loadGamePlayRecordsFromStorage(): Partial<Record<GameId, GamePlayRecord>> {
  try {
    const raw = localStorage.getItem(GAME_CARDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<StoredGameCardsPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.records) return {};

    const normalized: Partial<Record<GameId, GamePlayRecord>> = {};
    for (const card of GAME_CARDS) {
      const rec = parsed.records[card.id];
      if (!rec || typeof rec !== 'object') continue;
      const playSeconds = Math.max(0, Math.floor(Number(rec.playSeconds) || 0));
      const unlockedAt =
        typeof rec.unlockedAt === 'number' && Number.isFinite(rec.unlockedAt)
          ? rec.unlockedAt
          : playSeconds >= GAME_UNLOCK_SECONDS
            ? Date.now()
            : undefined;
      normalized[card.id] = {
        gameId: card.id,
        playSeconds,
        unlockedAt,
        lastPlayedAt:
          typeof rec.lastPlayedAt === 'number' && Number.isFinite(rec.lastPlayedAt)
            ? rec.lastPlayedAt
            : undefined,
      };
    }
    return normalized;
  } catch {
    return {};
  }
}

export function saveGamePlayRecordsToStorage(
  records: Partial<Record<GameId, GamePlayRecord>>
): void {
  try {
    const payload: StoredGameCardsPayload = {
      version: 1,
      records,
    };
    localStorage.setItem(GAME_CARDS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function mergeGamePlayRecords(
  a?: Partial<Record<GameId, GamePlayRecord>>,
  b?: Partial<Record<GameId, GamePlayRecord>>
): Partial<Record<GameId, GamePlayRecord>> {
  const merged: Partial<Record<GameId, GamePlayRecord>> = {};
  for (const card of GAME_CARDS) {
    const ra = a?.[card.id];
    const rb = b?.[card.id];
    if (!ra && !rb) continue;

    const playSeconds = Math.max(ra?.playSeconds ?? 0, rb?.playSeconds ?? 0);
    const unlockedCandidates = [ra?.unlockedAt, rb?.unlockedAt].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    const unlockedAt =
      unlockedCandidates.length > 0
        ? Math.min(...unlockedCandidates)
        : playSeconds >= GAME_UNLOCK_SECONDS
          ? Date.now()
          : undefined;

    const lastPlayedCandidates = [ra?.lastPlayedAt, rb?.lastPlayedAt].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    const lastPlayedAt =
      lastPlayedCandidates.length > 0 ? Math.max(...lastPlayedCandidates) : undefined;

    merged[card.id] = {
      gameId: card.id,
      playSeconds,
      unlockedAt,
      lastPlayedAt,
    };
  }
  return merged;
}

export function getGameTrackId(gameTrackId: GameTrackId): string {
  return `game:${gameTrackId}`;
}

export function buildTrackFromGameCard(
  card: GameCardDef,
  trackDef: GameTrackDef,
  unlockedAt: number
): Track {
  return {
    id: getGameTrackId(trackDef.gameTrackId),
    title: trackDef.title,
    artist: `${card.name} OST`,
    album: `${card.name} 音楽カード`,
    duration: trackDef.duration,
    fileName: `${trackDef.gameTrackId}.wav`,
    mimeType: 'audio/wav',
    size: trackDef.duration * 44100 * 4,
    accentIndex: trackDef.accentIndex,
    createdAt: unlockedAt,
    gameId: card.id,
    gameTrackId: trackDef.gameTrackId,
  };
}

export function formatPlayDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;

  if (hours > 0) {
    return `${hours}時間 ${mins}分`;
  }
  if (mins > 0) {
    return `${mins}分 ${remSec}秒`;
  }
  return `${remSec}秒`;
}
