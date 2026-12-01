import type { AxisId, Question } from '../types';

const q = (id: number, text: string, axis: AxisId, direction: 1 | -1, extra?: [AxisId, 1 | -1]): Question => ({
  id,
  text,
  effects: [
    { axis, direction, weight: 1 },
    ...(extra ? [{ axis: extra[0], direction: extra[1], weight: 0.5 }] : []),
  ],
});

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
  q(13, 'I usually play on easy or normal difficulty.', 'challenge', -1),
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
  q(25, "I've installed mods, or I'd like to.", 'modding', 1),
  q(26, "I'd enjoy making my own levels, maps or content for a game.", 'modding', 1),
  q(27, 'I prefer settings that feel like the real world or real history.', 'setting', -1),
  q(28, 'Dragons, spaceships and magic beat modern-day settings.', 'setting', 1),
  q(29, 'Calm, ambient music that helps me relax is a big part of why I play.', 'mood', -1),
  q(30, 'Horror, tension and dark themes draw me in.', 'mood', 1),
];
