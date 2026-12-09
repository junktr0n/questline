export type AxisId =
  | 'social' | 'rivalry' | 'narrative' | 'freedom' | 'challenge' | 'art'
  | 'commitment' | 'pace' | 'replay' | 'modding' | 'setting' | 'mood';

export interface Axis {
  id: AxisId;
  name: string;
  /** Pole at 0%. */
  left: string;
  /** Pole at 100%. */
  right: string;
  description: string;
}

/** Strongly disagree = -2 ... Strongly agree = +2; null = "Not sure" (skipped). */
export type AnswerValue = -2 | -1 | 0 | 1 | 2 | null;

export interface QuestionEffect {
  axis: AxisId;
  /** +1 if agreeing moves toward the right pole, -1 toward the left. */
  direction: 1 | -1;
  weight: number;
}

/** Side traits only the long quiz asks about. They feed results fun facts, not game matching. */
export type TraitId = 'input' | 'era' | 'portable';

export interface Trait {
  id: TraitId;
  name: string;
  /** Pole at 0%. */
  left: string;
  /** Pole at 100%. */
  right: string;
}

export interface TraitEffect {
  trait: TraitId;
  /** +1 if agreeing moves toward the right pole, -1 toward the left. */
  direction: 1 | -1;
  weight: number;
}

export interface Question {
  id: number;
  text: string;
  /** Axis effects. Empty for a trait-only statement. */
  effects: QuestionEffect[];
  traits?: TraitEffect[];
}

/** 0-100 toward the right pole of each trait; a missing key means unanswered. */
export type TraitScores = Partial<Record<TraitId, number>>;

/** 0-100 toward the right pole of each axis. */
export type AxisScores = Record<AxisId, number>;

export interface Game {
  id: number;
  name: string;
  slug: string;
  year: number | null;
  cover: string | null;
  /** IGDB image id of a landscape artwork or screenshot. */
  art?: string | null;
  genres: string[];
  /** IGDB platform ids (see src/data/platforms.json). */
  platforms?: number[];
  /** The platforms it launched on, without later ports and re-releases (subset of platforms). */
  launch?: number[];
  series: string | null;
  ratingCount: number;
  /** Where to buy the game, or read about it when it is no longer sold. */
  link?: GameLink;
  axes: AxisScores;
  /** 0-1 per axis: how much tag evidence backs the score. */
  confidence: AxisScores;
}

export interface PlatformInfo {
  name: string;
  short: string;
  /** Console generation, for consoles and handhelds. */
  generation: number | null;
  /** IGDB platform type: 1 console, 4 operating system, 5 portable console, 6 computer... */
  type: number | null;
}

export type LinkSite = 'steam' | 'gog' | 'epic' | 'itch' | 'nintendo' | 'playstation' | 'xbox' | 'fandom' | 'wiki' | 'wikipedia' | 'official' | 'igdb';

export interface GameLink {
  /** store: still sold there; wiki: read about it; info: official site or IGDB page. */
  kind: 'store' | 'wiki' | 'info';
  site: LinkSite;
  url: string;
}
