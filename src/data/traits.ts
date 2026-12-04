import type { Trait, TraitId } from '../types';

/** Side traits asked only in the long quiz. Order matters: it is the order in share codes. */
export const TRAITS: Trait[] = [
  { id: 'input', name: 'Input', left: 'Controller', right: 'Mouse & keyboard' },
  { id: 'era', name: 'Era', left: 'Retro', right: 'Modern' },
  { id: 'portable', name: 'Screen', left: 'Big screen', right: 'Handheld' },
];

export const TRAIT_IDS: TraitId[] = TRAITS.map((t) => t.id);
