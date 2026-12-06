import {
  getGame, type Bracket, type PartyConfig, type PartyState, type Player, type RNG,
} from '@party-night/engine';

export interface Knockout {
  id: string; bracket: Bracket; index: number; attempt: number; players: Player[];
  eliminated?:{id:string;round:number}[];
  rawMatches?:{roundId:string;scores:Record<string,number>;winner:string|null}[];
}
export type KnockoutConfig = PartyConfig & { knockout?: Knockout };

/** Shared settings require >=5 seconds; the reducer owns its separate 3s pick clock. */
export function knockoutMatchState(
  ko: Knockout, items: PartyConfig['items'], lang: PartyConfig['lang'], rng: RNG,
): PartyState {
  const match = ko.bracket.matches[ko.index];
  if (!match?.b || match.winner) throw new Error('Choose an unfinished knockout match');
  const pair = [match.a, match.b].map(id => {
    const player = ko.players.find(p => p.id === id);
    if (!player) throw new Error('Knockout player is missing');
    return player;
  });
  const config: KnockoutConfig = {
    roundId: `${ko.id}-r${ko.bracket.round}-m${ko.index + 1}${ko.attempt ? `-x${ko.attempt}` : ''}`,
    items, seconds: 5, rounds: 1, lang,
    teams: { [match.a]: 'A', [match.b]: 'B' }, knockout: ko,
  };
  return getGame('handcricket').createState(config, pair, rng);
}
