/**
 * Boss-fight banter (Michael, 2026-11-29): during a boss fight the
 * channel is not silent. The boss (RCK directing through his
 * flagship) trades lines with the wingman, and XRPMan himself gets
 * short hero lines in the exchange — entrance, the halfway turn,
 * and the kill. Lines are staged one at a time through the banter
 * queue in Game2A so a conversation reads as a conversation, never
 * a stack. Voice phase: these lines are the first set voiced
 * (RCK wingman + boss + XRPMan), with the wingman on a CB-radio
 * treatment.
 */
export type BanterSpeaker = 'wingman' | 'boss' | 'xrpman';
export interface BanterLine { speaker: BanterSpeaker; text: string }
export type BanterBeat = 'entrance' | 'half' | 'down';

export const BOSS_BANTER: Record<string, Partial<Record<BanterBeat, BanterLine[]>>> = {
  gary_fog: {
    entrance: [
      { speaker: 'boss', text: 'Gary Fog. I hold this lane for the ledger. Turn back.' },
      { speaker: 'wingman', text: "That's him. Foghorn himself. I have your wing." },
      { speaker: 'xrpman', text: "I'm not turning back. Open the lane." },
    ],
    half: [
      { speaker: 'boss', text: 'You scratch paint and call it progress?' },
      { speaker: 'wingman', text: "He's venting. Keep the pressure on!" },
      { speaker: 'xrpman', text: 'Halfway there. Stay on him.' },
    ],
    down: [
      { speaker: 'boss', text: 'The fog... lifts. Impossible.' },
      { speaker: 'wingman', text: 'Guardian down! The lane is clear.' },
      { speaker: 'xrpman', text: 'One step closer to clarity.' },
    ],
  },
  regulatory_behemoth: {
    entrance: [
      { speaker: 'boss', text: 'Behemoth-class. Your little ship is a rounding error.' },
      { speaker: 'wingman', text: 'Big hull, slow heart. We take it apart piece by piece.' },
      { speaker: 'xrpman', text: 'Then we start counting.' },
    ],
    half: [
      { speaker: 'boss', text: 'Hull integrity is a policy. Mine holds.' },
      { speaker: 'wingman', text: "Policy's cracking. I can see daylight through him!" },
      { speaker: 'xrpman', text: 'Keep firing. Truth hits harder.' },
    ],
    down: [
      { speaker: 'boss', text: 'This... was not in the projection.' },
      { speaker: 'wingman', text: "Projection's wrong a lot out here. Down he goes!" },
      { speaker: 'xrpman', text: 'Earth holds. Because we held.' },
    ],
  },
  clarity_destroyer: {
    entrance: [
      { speaker: 'boss', text: 'I am the Destroyer of Clarity. Your signal ends here.' },
      { speaker: 'wingman', text: 'Careful — he hits like a verdict. Stay loose.' },
      { speaker: 'xrpman', text: "My signal doesn't end. It broadcasts." },
    ],
    half: [
      { speaker: 'boss', text: 'Static. Noise. That is all you are.' },
      { speaker: 'wingman', text: "He's rattled — listen to him grasp. Press it!" },
      { speaker: 'xrpman', text: 'Noise to you. Music to Earth.' },
    ],
    down: [
      { speaker: 'boss', text: 'The channel... goes... clear.' },
      { speaker: 'wingman', text: "Destroyer down! The sky is ours again." },
      { speaker: 'xrpman', text: 'Clarity wins. It always does.' },
    ],
  },
  regulatory_warship: {
    entrance: [
      { speaker: 'boss', text: 'Regulatory Warship. You have flown into your own arrest.' },
      { speaker: 'wingman', text: "That's the flagship. Everything he's got is on that hull." },
      { speaker: 'xrpman', text: 'Then we take the flagship.' },
    ],
  },
};

/** Alternate takes (round 15 addendum, living lines): a second
 *  performance of the same beat. bossBanter alternates takes
 *  across encounters, so the same boss fight does not open with
 *  the same words every run — the script breathes. */
export const BOSS_BANTER_ALT: Record<string, Partial<Record<BanterBeat, BanterLine[]>>> = {
  gary_fog: {
    entrance: [
      { speaker: 'boss', text: 'The lane is fog, and the fog is mine. You fly blind here.' },
      { speaker: 'wingman', text: 'Fog on the lane. Instruments, not eyes, boss.' },
      { speaker: 'xrpman', text: 'I have flown blind before. It never saved the fog.' },
    ],
    half: [
      { speaker: 'boss', text: 'The fog does not thin for little ships.' },
      { speaker: 'wingman', text: "It's thinning, boss. I can see his lights!" },
      { speaker: 'xrpman', text: 'Then finish it. Clear sky ahead.' },
    ],
  },
  regulatory_behemoth: {
    half: [
      { speaker: 'boss', text: 'Projections say you should be debris by now.' },
      { speaker: 'wingman', text: 'His own math is arguing with him. Keep hitting!' },
      { speaker: 'xrpman', text: 'Let the projections watch, then.' },
    ],
  },
  clarity_destroyer: {
    entrance: [
      { speaker: 'boss', text: 'Signal found. Signal condemned. Signal ends.' },
      { speaker: 'wingman', text: 'All verdict, no aim. Stay moving, boss.' },
      { speaker: 'xrpman', text: 'You talk like an ending. I fly like a beginning.' },
    ],
  },
  regulatory_warship: {
    entrance: [
      { speaker: 'boss', text: 'Warship on station. Every gun I own knows your name.' },
      { speaker: 'wingman', text: 'Flagship, full spread. This is the whole fight, boss.' },
      { speaker: 'xrpman', text: 'Good. I was tired of the rehearsals.' },
    ],
  },
};

const banterTakeCount = new Map<string, number>();

export function bossBanter(bossKey: string, beat: BanterBeat): BanterLine[] | null {
  const primary = BOSS_BANTER[bossKey]?.[beat] ?? null;
  if (!primary) return null;
  const alt = BOSS_BANTER_ALT[bossKey]?.[beat];
  if (!alt) return primary;
  const key = `${bossKey}|${beat}`;
  const n = banterTakeCount.get(key) ?? 0;
  banterTakeCount.set(key, n + 1);
  return n % 2 === 1 ? alt : primary;
}

/** Mission chatter (round 12, Michael's ask): RCK and XRPMan talk
 * DURING the flight, not just at bosses — when the player takes a
 * real hit the wingman answers, and when the wingman takes hits
 * XRPMan checks on him. Game2A triggers these on cooldowns so the
 * net stays alive without ever getting chatty. */
export const PLAYER_HURT_EXCHANGES: BanterLine[][] = [
  [
    { speaker: 'wingman', text: "You're hit — I'm on my way, boss." },
    { speaker: 'xrpman', text: 'Copy. Still flying. Keep them off me.' },
  ],
  [
    { speaker: 'wingman', text: 'Boss, you are taking fire. Break and I will cover.' },
    { speaker: 'xrpman', text: 'Breaking. You show up right on time, every time.' },
  ],
  [
    { speaker: 'wingman', text: 'That one got through. Talk to me, boss.' },
    { speaker: 'xrpman', text: 'Still here. Still flying. Your turn to worry about them.' },
  ],
  [
    { speaker: 'wingman', text: 'Hull hit. I felt that from over here.' },
    { speaker: 'xrpman', text: 'Then you know I need you close. Stay on me.' },
  ],
];

export const WINGMAN_HURT_EXCHANGES: BanterLine[][] = [
  [
    { speaker: 'xrpman', text: 'RCK, you are smoking. Talk to me.' },
    { speaker: 'wingman', text: "I've got it. Eyes forward — the fleet is watching." },
  ],
  [
    { speaker: 'xrpman', text: 'Wingman, that last one nearly took your tail off.' },
    { speaker: 'wingman', text: 'Nearly is my favorite word up here. I am still flying cover.' },
  ],
];

export const WINGMAN_HURT_EXCHANGE: BanterLine[] = WINGMAN_HURT_EXCHANGES[0];

/** The opening conversation (round 17, Michael's direction):
 *  when the launch settles and before the first battle starts,
 *  RCK and XRPMan talk to each other — the mission briefing the
 *  game used to scroll across the screen as text, carried by
 *  the two voices instead. Played as a talk scene (faces +
 *  names), once per Earth run, then the fight begins. */
export const OPENING_EXCHANGE: BanterLine[] = [
  { speaker: 'xrpman', text: 'Earth is right there, and the lane is still shut.' },
  { speaker: 'wingman', text: 'Regulators closed it after the last run. Permits, manifests, fog — the whole wall.' },
  { speaker: 'xrpman', text: 'I did not come this far to file paperwork.' },
  { speaker: 'wingman', text: 'Did not think so. Guns are live, I am on your wing — and the fog has a keeper. Name of Gary.' },
  { speaker: 'xrpman', text: 'Then we go through Gary. Keep the channel clear.' },
  { speaker: 'wingman', text: 'Copy that. First contact any second now. Stay loose, boss.' },
];

/** Boss asides (round 18, Michael's direction): before the
 *  heroes' entrance exchange, the boss talks to the PLAYER —
 *  a villain beat the heroes never hear. He is up there at the
 *  top of the screen sending out his squads and daring them
 *  in: "they're coming — let me send out some squads... come
 *  get me." Played as the opening line(s) of his entrance talk
 *  scene, in his own voice, under his own face. */
export const BOSS_ASIDES: Record<string, BanterLine[]> = {
  gary_fog: [
    { speaker: 'boss', text: 'Two contacts on my lane. Send out the squads. Then let them come and get me.' },
  ],
  regulatory_behemoth: [
    { speaker: 'boss', text: 'The little ships are coming. Wake the escorts. I will be waiting up here.' },
  ],
  clarity_destroyer: [
    { speaker: 'boss', text: 'They fly for clarity. Launch everything — let them see what waits at the top.' },
  ],
  regulatory_warship: [
    { speaker: 'boss', text: 'All systems, battle order. The lane-breakers are here. Come and take this lane from me.' },
  ],
};
