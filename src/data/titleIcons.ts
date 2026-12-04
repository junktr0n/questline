import type { AxisId } from '../types';

/**
 * Inner SVG markup (24x24 stroke icons) for every title word, as [left pole, right pole] per axis.
 * Each pole gives one adjective and one noun (see TITLE_WORDS), so one icon covers both.
 */
export const POLE_ICONS: Record<AxisId, [string, string]> = {
  social: [
    // Lone Wanderer: one figure
    '<circle cx="12" cy="7" r="3.2"/><path d="M5.5 20.5c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/>',
    // Social Squadmate: a group of three
    '<circle cx="12" cy="7.5" r="2.8"/><circle cx="5.5" cy="9.5" r="2.2"/><circle cx="18.5" cy="9.5" r="2.2"/><path d="M7 20c0-2.8 2.2-5 5-5s5 2.2 5 5"/><path d="M2 19c0-2.2 1.6-4 3.6-4.3M22 19c0-2.2-1.6-4-3.6-4.3"/>',
  ],
  rivalry: [
    // Loyal Ally: heart
    '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
    // Ruthless Rival: crossed swords
    '<path d="M5 5l9.5 9.5M19 5l-9.5 9.5"/><path d="M12.5 16.5l4-4M7.5 12.5l4 4"/><path d="M15.5 15.5L19 19M8.5 15.5L5 19"/>',
  ],
  narrative: [
    // Hands-on Mechanic: game controller
    '<path d="M7 8h10a4 4 0 0 1 4 4v1.5a3.5 3.5 0 0 1-6.2 2.2L14 15h-4l-.8.7A3.5 3.5 0 0 1 3 13.5V12a4 4 0 0 1 4-4z"/><path d="M7.5 10.5v3M6 12h3"/><circle cx="16" cy="11" r=".7"/><circle cx="17.7" cy="13" r=".7"/>',
    // Storybound Storyteller: open book
    '<path d="M3.5 5.5C6 4 9.5 4 12 6c2.5-2 6-2 8.5-.5V19c-2.5-1.5-6-1.5-8.5.5-2.5-2-6-2-8.5-.5z"/><path d="M12 6v13.5"/>',
  ],
  freedom: [
    // Focused Pathfinder: bullseye
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    // Free-roaming Explorer: compass
    '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  ],
  challenge: [
    // Laid-back Sightseer: sun over the horizon
    '<path d="M3 17h18M6 20.5h12"/><path d="M7 17a5 5 0 0 1 10 0"/><path d="M12 6.5V8.5M5.2 9.2l1.4 1.4M18.8 9.2l-1.4 1.4"/>',
    // Relentless Challenger: flame
    '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.8.2 1.6.9 2.6 1.8 3.1C11 9 11 6 12 3z"/>',
  ],
  art: [
    // Cinematic Realist: film clapperboard
    '<rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M3.5 9l1-4.5 16 0 -1 4.5"/><path d="M8 4.5L6.5 9M13 4.5L11.5 9M18 4.5L16.5 9"/>',
    // Artful Artist: paintbrush
    '<path d="M19.5 4.5l-8 8"/><path d="M11.5 12.5c-2-.5-4 .5-4.5 2.5-.4 1.6-1.3 2.6-3 3 2.6 1.6 6.6 1.4 8-1 1-1.6.7-3.5-.5-4.5z"/><path d="M17.5 3.5l3 3"/>',
  ],
  commitment: [
    // Quick-fire Drifter: stopwatch
    '<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V10M10 3h4M12 3v3.5M18.5 7l1.5-1.5"/>',
    // Devoted Completionist: checklist
    '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M7.5 8.5l1.5 1.5 2.5-2.5M7.5 14.5l1.5 1.5 2.5-2.5"/><path d="M14 9h3M14 15h3"/>',
  ],
  pace: [
    // Lightning Duelist: lightning bolt
    '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    // Calculating Strategist: chess rook
    '<path d="M6.5 20.5h11M7.5 17.5h9M9 17.5l.5-7.5h5l.5 7.5M7.5 10h9V4.5h-2v2h-2v-2h-1v2h-2v-2h-2z"/>',
  ],
  replay: [
    // Fleeting Traveler: suitcase
    '<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2"/><path d="M3.5 12.5h17"/>',
    // Restless Grinder: repeat arrows
    '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 20v-4.5h4.5"/>',
  ],
  modding: [
    // Classic Purist: game cartridge
    '<path d="M5 3.5h14v13l-2 2v2H7v-2l-2-2z"/><rect x="8" y="6.5" width="8" height="6" rx="1"/><path d="M9 18.5v2M12 18.5v2M15 18.5v2"/>',
    // Inventive Tinkerer: wrench
    '<path d="M14.5 5.5a4 4 0 0 0 4.9 4.9L20 11l-9 9-3-3 9-9 .6.6"/><path d="M14.5 5.5L17 3l4 4-2.5 2.5"/><path d="M5 19l-1 1"/>',
  ],
  setting: [
    // Grounded Veteran: globe
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.4 2.4 3.5 5.3 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.3-3.5-8.5s1.1-6.1 3.5-8.5z"/>',
    // Mythic Dreamer: magic wand with sparkles
    '<path d="M4 20L14.5 9.5"/><path d="M16.5 3l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/><path d="M19.5 11.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z"/><path d="M9.5 3.5l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z"/>',
  ],
  mood: [
    // Cozy Homebody: house
    '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5v10h13v-10"/><path d="M10 19.5v-5h4v5"/>',
    // Fearless Thrillseeker: heartbeat
    '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/><path d="M6 12.5h3l1.5-2.5 2 4.5 1.5-2h4"/>',
  ],
};

/** The All-Rounder: a direction pad, ready for anything. */
export const ALL_ROUNDER_ICON =
  '<path d="M9 3.5h6v5.5h5.5v6H15v5.5H9V15H3.5V9H9z"/><circle cx="12" cy="12" r="1.3"/>';

export function titleIcon(paths: string, className = 'title-icon'): string {
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
