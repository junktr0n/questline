import type { AxisId, Question, TraitId } from '../types';
import { TRAIT_IDS } from './traits';

const isTrait = (id: AxisId | TraitId): id is TraitId => (TRAIT_IDS as string[]).includes(id);

/** A statement with full weight on its main axis or trait, plus an optional half-weight extra. */
const q = (id: number, text: string, main: AxisId | TraitId, direction: 1 | -1, extra?: [AxisId | TraitId, 1 | -1]): Question => {
  const parts: [AxisId | TraitId, 1 | -1, number][] = [[main, direction, 1], ...(extra ? [[extra[0], extra[1], 0.5] as [AxisId | TraitId, 1 | -1, number]] : [])];
  const effects = parts.filter(([k]) => !isTrait(k)).map(([axis, d, weight]) => ({ axis: axis as AxisId, direction: d, weight }));
  const traits = parts.filter(([k]) => isTrait(k)).map(([trait, d, weight]) => ({ trait: trait as TraitId, direction: d, weight }));
  return traits.length ? { id, text, effects, traits } : { id, text, effects };
};

/** The 30-statement short quiz. direction +1 = agreeing moves toward the axis's right pole. */
export const SHORT_QUIZ: Question[] = [
  q(1, "I'd rather play alone than with other people.", 'social', -1),
  q(2, 'Playing with friends makes almost any game better.', 'social', 1),
  q(3, 'I enjoy meeting and playing with strangers online.', 'social', 1),
  q(4, 'Beating another player feels better than beating the game.', 'rivalry', 1),
  q(5, 'I prefer teaming up against the game over fighting other players.', 'rivalry', -1),
  q(6, "I'd rather watch a cutscene than skip it.", 'narrative', 1),
  q(7, "A game with great mechanics doesn't need a good story.", 'narrative', -1),
  q(8, 'I get attached to game characters like I would to characters in a good show.', 'narrative', 1),
  q(9, 'I love exploring a big world at my own pace.', 'freedom', 1),
  q(10, 'I prefer a clear path to the next objective over wandering around.', 'freedom', -1),
  q(11, 'Building my own base, city or farm sounds fun.', 'freedom', 1, ['replay', 1]),
  q(12, 'I want a game to punish my mistakes.', 'challenge', 1),
  q(13, 'I usually turn the difficulty down so I can just enjoy the game.', 'challenge', -1),
  q(14, 'Beating a hard boss after many tries is my favorite feeling in gaming.', 'challenge', 1),
  q(15, 'Realistic graphics make a game more immersive for me.', 'art', -1),
  q(16, 'I love pixel art, cel-shaded or hand-drawn styles.', 'art', 1),
  q(17, 'I like games I can play in 15-minute bursts.', 'commitment', -1),
  q(18, "I'm happy to sink 100+ hours into a single game.", 'commitment', 1),
  q(19, 'Fast reactions matter more to me than careful planning.', 'pace', -1),
  q(20, 'I enjoy stopping to think through my next move.', 'pace', 1),
  q(21, 'Managing resources, builds or stats is fun, not a chore.', 'pace', 1, ['commitment', 1]),
  q(22, "Once I finish a game, I'm usually done with it.", 'replay', -1),
  q(23, 'I like games that are different every time I play.', 'replay', 1),
  q(24, 'I keep coming back to the same game for years.', 'replay', 1),
  q(25, 'I want to play a game exactly as the developers made it.', 'modding', -1),
  q(26, "I'd enjoy making my own levels, maps or content for a game.", 'modding', 1),
  q(27, 'I prefer settings that feel like the real world or real history.', 'setting', -1),
  q(28, 'Dragons, spaceships and magic beat modern-day settings.', 'setting', 1),
  q(29, 'Calm, ambient music that helps me relax is a big part of why I play.', 'mood', -1),
  q(30, 'Horror, tension and dark themes draw me in.', 'mood', 1),
];

/** 70 more statements. With the short quiz they make the 100-statement long quiz. */
const LONG_EXTRA: Question[] = [
  // Social
  q(31, 'Couch co-op or split-screen nights are some of my best gaming memories.', 'social', 1),
  q(32, 'Gaming is my alone time, a way to recharge.', 'social', -1),
  q(33, "I'd join a guild, clan or Discord community for a game I love.", 'social', 1, ['replay', 1]),
  q(34, "Voice chat with other players is more hassle than it's worth.", 'social', -1),
  // Rivalry
  q(35, 'Climbing a ranked ladder sounds exciting to me.', 'rivalry', 1, ['replay', 1]),
  q(36, "I'd rather help a teammate than top the scoreboard.", 'rivalry', -1),
  q(37, 'Losing to another player makes me want to queue up again right away.', 'rivalry', 1),
  q(38, "Competitive online games stress me out more than they're fun.", 'rivalry', -1),
  q(39, 'I like checking leaderboards to see how I compare to others.', 'rivalry', 1),
  // Narrative
  q(40, 'I read the lore entries, item descriptions and in-game books.', 'narrative', 1),
  q(41, 'Dialogue choices that change the story are a big plus.', 'narrative', 1, ['freedom', 1]),
  q(42, 'I usually skip dialogue to get back to the action.', 'narrative', -1, ['pace', -1]),
  q(43, 'A great ending can make me love a game I only found okay.', 'narrative', 1),
  // Freedom
  q(44, 'Invisible walls and locked-off areas annoy me.', 'freedom', 1),
  q(45, 'Open worlds full of map markers feel overwhelming.', 'freedom', -1),
  q(46, 'I love sandbox games where I set my own goals.', 'freedom', 1, ['replay', 1]),
  q(47, 'A tightly designed linear level beats a huge empty map.', 'freedom', -1),
  // Challenge
  q(48, 'If a game is too easy, I lose interest.', 'challenge', 1),
  q(49, 'I look up a guide as soon as I get stuck.', 'challenge', -1),
  q(50, "I've played, or would play, on the hardest difficulty setting.", 'challenge', 1),
  q(51, 'Losing progress when I die ruins the fun for me.', 'challenge', -1),
  // Art style
  q(52, 'A unique art style matters more to me than cutting-edge graphics.', 'art', 1),
  q(53, "I turn every graphics setting up as high as my system allows.", 'art', -1),
  q(54, "Retro pixel graphics have a charm modern games can't match.", 'art', 1, ['era', -1]),
  q(55, 'Games that look like a real place or a movie impress me most.', 'art', -1),
  q(56, 'Cartoonish or anime-inspired visuals appeal to me.', 'art', 1),
  // Commitment
  q(57, "I like having one big game I'm working through for months.", 'commitment', 1),
  q(58, 'I prefer games I can finish in a weekend.', 'commitment', -1, ['replay', -1]),
  q(59, 'Long tutorials and complex systems put me off.', 'commitment', -1, ['pace', -1]),
  q(60, "Learning a game's deep systems over many hours is part of the fun.", 'commitment', 1, ['pace', 1]),
  q(61, 'I often play for just a few minutes between other things.', 'commitment', -1, ['portable', 1]),
  // Pace
  q(62, 'I enjoy turn-based combat rather than just putting up with it.', 'pace', 1),
  q(63, 'I love fast, twitchy action where every split second counts.', 'pace', -1),
  q(64, 'Strategy games where I plan several moves ahead are my thing.', 'pace', 1),
  q(65, 'Stopping to read menus and stats slows a game down too much.', 'pace', -1),
  // Replay
  q(66, "I'll replay a favorite game just to experience it again.", 'replay', 1),
  q(67, 'Daily quests and seasonal events keep me coming back.', 'replay', 1, ['social', 1]),
  q(68, "I'd rather move on to something new than replay a game.", 'replay', -1),
  q(69, 'Getting every achievement or 100% completion is satisfying.', 'replay', 1, ['commitment', 1]),
  // Modding
  q(70, "I've browsed a mod site like Nexus Mods or the Steam Workshop.", 'modding', 1, ['input', 1]),
  q(71, "I've installed mods, or I'd like to.", 'modding', 1),
  q(72, 'Level editors and creation tools are a reason to buy a game.', 'modding', 1),
  q(73, 'Installing mods or editing config files sounds like a chore.', 'modding', -1),
  q(74, 'Community-made maps, skins or game modes have kept games fresh for me.', 'modding', 1, ['replay', 1]),
  // Setting
  q(75, 'Historical settings like ancient Rome or World War II appeal to me.', 'setting', -1),
  q(76, "I'd rather explore an alien planet than a real city.", 'setting', 1),
  q(77, 'Modern-day military or crime stories are my kind of setting.', 'setting', -1),
  q(78, 'Magic and fantasy creatures make a world more fun to explore.', 'setting', 1),
  q(79, 'Sports and racing games with real leagues and cars are my kind of game.', 'setting', -1, ['rivalry', 1]),
  // Mood (including soundtrack)
  q(80, 'Heavy, pumping music that gets my heart rate up makes a game better.', 'mood', 1),
  q(81, 'Peaceful games like farming or decorating are my favorite way to unwind.', 'mood', -1),
  q(82, 'Jump scares and a creepy atmosphere make a game better.', 'mood', 1),
  q(83, "I'd pick a gentle, wholesome game over a gritty one.", 'mood', -1),
  q(84, 'Soft, ambient soundtracks I could listen to for hours are my favorite.', 'mood', -1),
  q(85, 'High-stakes, brutal fights get me more invested.', 'mood', 1),
  // Input (fun fact only)
  q(86, "I'm more comfortable with a controller than a mouse and keyboard.", 'input', -1),
  q(87, 'Aiming with a mouse feels far better than with thumbsticks.', 'input', 1),
  q(88, 'I play most of my games on a gaming PC.', 'input', 1, ['modding', 1]),
  q(89, "I'd rather lean back on the couch than sit at a desk to play.", 'input', -1),
  q(90, 'Hotkeys and keyboard shortcuts make games better for me.', 'input', 1, ['pace', 1]),
  q(91, "If a PC game supports a controller, I'll plug one in.", 'input', -1),
  // Era (fun fact only)
  q(92, 'Some of my favorite games came out 20 or more years ago.', 'era', -1),
  q(93, 'I like to play new releases soon after they come out.', 'era', 1),
  q(94, "I'd happily dig out an old console or an emulator to play a classic.", 'era', -1),
  q(95, 'Modern quality-of-life features make older games hard to go back to.', 'era', 1),
  q(96, 'Old games hold up better than people give them credit for.', 'era', -1),
  // Screen (fun fact only)
  q(97, 'I play a lot on a handheld like the Switch or Steam Deck.', 'portable', 1),
  q(98, 'A big TV or monitor is a must for me to enjoy a game.', 'portable', -1),
  q(99, 'Being able to play in bed or on the go matters to me.', 'portable', 1),
  q(100, 'I mostly play at a desk or in front of the living-room TV.', 'portable', -1),
];

/** The 100-statement long quiz: the short quiz plus 55 axis and 15 trait statements. */
export const LONG_QUIZ: Question[] = [...SHORT_QUIZ, ...LONG_EXTRA];
