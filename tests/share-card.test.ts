import { describe, expect, it } from 'vitest';
import { CARD_FORMATS, cardFileName, compassXY, fitFontSize, fitText, wrapText } from '../src/shareCard';

// A fake measure: every character is 10px wide.
const m = (s: string) => s.length * 10;

describe('share card text layout', () => {
  it('keeps text that fits and cuts text that does not', () => {
    expect(fitText('Elden Ring', 200, m)).toBe('Elden Ring');
    const cut = fitText('The Legend of Zelda: Breath of the Wild', 120, m);
    expect(cut.endsWith('…')).toBe(true);
    expect(m(cut)).toBeLessThanOrEqual(120);
  });

  it('wraps onto lines and cuts only the last one', () => {
    expect(wrapText('Daring Lone Wanderer', 120, 2, m)).toEqual(['Daring Lone', 'Wanderer']);
    const lines = wrapText('one two three four five six seven', 90, 2, m);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('one two');
    expect(lines[1].endsWith('…')).toBe(true);
  });

  it('steps the font down until the title fits', () => {
    const at = (s: string, size: number) => s.length * size * 0.5;
    const { size, lines } = fitFontSize('Relentless Sandbox Tinkerer', 500, 2, [80, 60, 40], at);
    expect(size).toBe(60);
    expect(lines.every((l) => !l.endsWith('…'))).toBe(true);
  });
});

describe('share card compass and files', () => {
  it('places compass points like the results page, kept off the edge', () => {
    expect(compassXY({ x: 0, y: 0 }, 400)).toEqual({ x: 200, y: 200 });
    expect(compassXY({ x: 50, y: 50 }, 400)).toEqual({ x: 384, y: 16 });
    expect(compassXY({ x: -50, y: -50 }, 400)).toEqual({ x: 16, y: 384 });
  });

  it('makes safe file names', () => {
    expect(cardFileName('Daring Lone Wanderer', 'wide')).toBe('questline-daring-lone-wanderer-wide.png');
    expect(cardFileName('!!!', 'story')).toBe('questline-result-story.png');
  });

  it('uses the standard social sizes', () => {
    expect(CARD_FORMATS.wide).toMatchObject({ w: 1200, h: 675 });
    expect(CARD_FORMATS.square).toMatchObject({ w: 1080, h: 1080 });
    expect(CARD_FORMATS.story).toMatchObject({ w: 1080, h: 1920 });
  });
});
