/** A hand-picked, varied sample of covers from public/games.json for the home page. */
export const SHOWCASE_GAMES: { name: string; cover: string }[] = [
  { name: 'Stardew Valley', cover: 'coa93h' },
  { name: 'Elden Ring', cover: 'co4jni' },
  { name: 'Hades', cover: 'cob9kr' },
  { name: 'The Witcher 3: Wild Hunt', cover: 'coaarl' },
  { name: 'Portal 2', cover: 'co1rs4' },
  { name: 'Hollow Knight', cover: 'cobfzp' },
  { name: "Baldur's Gate III", cover: 'co670h' },
  { name: 'Rocket League', cover: 'cocyri' },
  { name: 'Disco Elysium', cover: 'co1sfj' },
  { name: 'Red Dead Redemption 2', cover: 'co1q1f' },
  { name: 'Celeste', cover: 'cob9dh' },
  { name: 'Factorio', cover: 'co1tfy' },
].map((g) => ({ ...g, cover: `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover}.jpg` }));
