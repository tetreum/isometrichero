/** Who is speaking picks the portrait; '' is the narrator. */
export type Line = [who: 'hero' | 'myra' | 'ione' | 'oracle' | 'miller' | 'captain' | 'kastor' | '', text: string];
export interface Talk { when?: string; say: Line[]; /** Flag raised once the talk is over. */ set?: string; gives?: string[]; favor?: number }

/** First entry whose condition holds is used, so put the latest part of the story first. */
export const TALK: Record<string, Talk[]> = {
  oracle: [
    { when: 'myra', say: [['oracle', 'It is done, then. The crown is cracked, and the climb begins again for whoever dares.']] },
    { when: 'seal1&seal2&!told-throne', set: 'told-throne', say: [['oracle', 'Both seals. Then the obelisk on the promontory will open.'], ['oracle', 'Hear this first. A year ago you died. She carried you to the crowned one and bought you back.'], ['hero', 'Bought me? With what?'], ['oracle', 'With her own strength. The debt came due in that meadow. He wanted you, or a betrayal. She chose the one you could survive.']] },
    { when: 'seal1&seal2', say: [['oracle', 'North of the wrecked coast. The obelisk. Go and ask her yourself.']] },
    { when: 'seal1&!told-coast', set: 'told-coast', favor: 40, say: [['oracle', 'The first seal! The second lies under the sea, in the Drowned Temple.'], ['oracle', 'Past the Toll Keeper, down the stairs, to the wrecked coast. Captain Nestor knows those waters.']] },
    { when: 'seal1', say: [['oracle', 'The Drowned Temple, beyond the coast. Take care on the pier.']] },
    { when: 'met-oracle', say: [['oracle', 'The Foreman in the quarry guards a mine. The mine leads to Gargoyle Keep. Start there.'], ['oracle', 'And use the shrines. The gods send favour for every one you wake, even while you sleep.']] },
    { set: 'met-oracle', favor: 60, say: [['oracle', 'So you are the one who crawled out of the dirt.'], ['hero', 'Where is she?'], ['oracle', 'Myra? On the Bone Throne, beyond two seals. One is held in Gargoyle Keep, under the quarry.'], ['oracle', 'Take this favour of the gods. Spend it on blessings. And when you want practice, the Hall of Echoes is open to you.']] },
  ],
  ione: [
    { when: 'told-throne', say: [['ione', 'I was locked up for knowing it. She did not betray you for power. Decide what that is worth to you.']] },
    { when: 'ione-home', say: [['ione', 'I keep the shrines clean while you are away. They give more that way.']] },
    { set: 'ione-home', favor: 80, say: [['ione', 'You came back for me. Not many would have.'], ['ione', 'Let me look after the shrines. The gods like a tidy altar.'], ['', 'Ione joins you: every shrine earns 20% more favour.']] },
  ],
  miller: [
    { when: 'mill-done', say: [['miller', 'Hear that? Sails turning. Best sound in the Vale.']] },
    { when: 'm1&m2&m3', set: 'mill-done', favor: 90, gives: ['hoplite-chest', 'hoplite-helm'], say: [['miller', 'All three? With that little sword?'], ['miller', 'The mill is yours to rest at. And take my grandfather\'s armour. It never fitted me.']] },
    { when: 'mill-asked', say: [['miller', 'Three of them, still rattling round my mill. I cannot grind bones into bread.']] },
    { set: 'mill-asked', say: [['miller', 'Keep your voice down. Skeletons, three of them. They stopped my sails.'], ['hero', 'I will move them.'], ['miller', 'Start with the smallest. Everyone forgets to start with the smallest.']] },
  ],
  captain: [
    { when: 'cargo-done', say: [['captain', 'My cargo is home, and the Kraken is short of arms. A good year.']] },
    { when: 'cargo1&cargo2&cargo3', set: 'cargo-done', favor: 150, gives: ['tide-helm'], say: [['captain', 'All three crates! You could have kept them.'], ['hero', 'I did keep what was inside.'], ['captain', 'Ha! An honest thief. Wear this. It has never let the sea in.']] },
    { when: 'cargo-asked', say: [['captain', 'Three crates, spread along this beach. And do not tap the Kraken until you are sure of your number.']] },
    { set: 'cargo-asked', say: [['captain', 'My ship is in four pieces and the Kraken has the pier.'], ['captain', 'Three crates of mine washed up on the sand. Find them and I will make it worth your while.'], ['hero', 'And the temple beyond the pier?'], ['captain', 'Through the Kraken, friend. Three arms. Cut them all.']] },
  ],
};
export const talkFor = (npc: string, holds: (cond?: string) => boolean): Talk | undefined => TALK[npc]?.find((t) => holds(t.when));

export interface Step { text: string; done: string; at?: [map: string, entity: string] }
export interface Quest { id: string; name: string; main?: boolean; /** Appears once this holds. */ begin: string; steps: Step[]; favor: number }
export const QUESTS: Quest[] = [
  { id: 'betrayed', name: 'Betrayed', main: true, begin: '', favor: 50, steps: [
    { text: 'Defeat the Reaper', done: 'reaper300', at: ['gate', 'reaper300'] },
    { text: 'Follow her through the red portal', done: 'in-world', at: ['gate', 'gate-out'] }] },
  { id: 'trail', name: 'Cold Trail', main: true, begin: 'in-world', favor: 60, steps: [
    { text: 'Ask the Oracle where Myra went', done: 'met-oracle', at: ['world', 'oracle'] },
    { text: 'Beat the Foreman in the quarry', done: 'q-brute', at: ['world', 'q-brute'] },
    { text: 'Take the first seal from the Warden', done: 'seal1', at: ['keep', 'seal1'] }] },
  { id: 'sea', name: 'What the Sea Keeps', main: true, begin: 'seal1', favor: 120, steps: [
    { text: 'Beat the Toll Keeper above the coast', done: 'e-warden', at: ['world', 'e-warden'] },
    { text: 'Cut the Kraken\'s three arms', done: 'kraken1&kraken2&kraken3', at: ['world', 'kraken1'] },
    { text: 'Take the second seal from the Drowned Reaper', done: 'seal2', at: ['drowned', 'seal2'] }] },
  { id: 'paid', name: 'What She Paid', main: true, begin: 'seal1&seal2', favor: 300, steps: [
    { text: 'Bring both seals to the Oracle', done: 'told-throne', at: ['world', 'oracle'] },
    { text: 'Clear the guards at the obelisk', done: 't1&t2', at: ['world', 't1'] },
    { text: 'Beat Kastor, her sword', done: 'kastor', at: ['throne', 'kastor'] },
    { text: 'Face Myra', done: 'myra', at: ['throne', 'myra'] }] },
  { id: 'prisoner-q', name: 'The Prisoner', begin: 'gatekeeper', favor: 40, steps: [
    { text: 'Free the prisoner in the Gate of Bones', done: 'prisoner', at: ['gate', 'prisoner'] },
    { text: 'Meet Ione at the camp', done: 'ione-home', at: ['world', 'ione'] }] },
  { id: 'crown-q', name: 'The Number Nine', begin: 'prisoner', favor: 60, steps: [{ text: 'Beat the crowned skull in the Gate of Bones', done: 'skull999', at: ['gate', 'skull999'] }] },
  { id: 'mill', name: 'The Quiet Mill', begin: 'mill-asked|mill-done', favor: 40, steps: [
    { text: 'Clear the skeletons around the mill', done: 'm1&m2&m3', at: ['world', 'm1'] },
    { text: 'Tell the miller', done: 'mill-done', at: ['world', 'miller'] }] },
  { id: 'cargo', name: 'Lost Cargo', begin: 'cargo-asked|cargo-done', favor: 80, steps: [
    { text: 'Find three crates on the beach', done: 'cargo1&cargo2&cargo3', at: ['world', 'cargo1'] },
    { text: 'Report to Captain Nestor', done: 'cargo-done', at: ['world', 'captain'] }] },
  { id: 'shrines', name: 'Three Cold Altars', begin: 'met-oracle', favor: 100, steps: [{ text: 'Wake all three shrines', done: 'sh-home&sh-cliff&sh-coast', at: ['world', 'sh-home'] }] },
  { id: 'echoes', name: 'Echoes', begin: 'met-oracle', favor: 50, steps: [{ text: 'Finish a raid in the Hall of Echoes', done: 'raid-won', at: ['world', 'raid-gate'] }] },
];

export const FINALE: { before: Line[]; revenge: Line[]; mercy: Line[] } = {
  before: [['myra', 'Go on, then. You have the number now.'], ['hero', 'You sold me.'], ['myra', 'I sold everything else first. You were dead. I would do it again.'], ['', 'The crown above the throne waits for one of you to kneel.']],
  revenge: [['hero', 'Then the debt ends here.'], ['myra', 'Good. Stay angry. It suits you better than the dirt did.'], ['', 'Her strength pours into you, all of it. The crown settles on your head and begins to whisper.']],
  mercy: [['hero', 'Get up. We break it together.'], ['myra', 'You do not know what it takes from you.'], ['hero', 'I know what it took from you.'], ['', 'Two blades fall at once. The crown cracks, and somewhere far below, something with golden eyes wakes up.']],
};
