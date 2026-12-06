import { jasoos,rmcs,wink } from './secret';
import { charades,sarpephone,matbolna,emoji,antakshari,dhamaka,hotseat } from './performance';
import { tod,nhie } from './social';
import type { PartyGame } from './party';
import { mlt,wyr,ttal,quiz,npat,draw } from './room-games';
import { mafia } from './mafia';
import { tambola } from './tambola';
import {poker,teenpatti} from './table';
import {parcel,freeze} from './music';
import {jhootha,punchline,kitna} from './writing';
import {withStatEvents} from './stats';
import {nakli,ulta,handcricket,ekminute,gunguna} from './next-games';
import {mystery} from './mystery';
import {santa} from './santa';
import {recommendationMeta} from './lineup';
export const partyGames:Record<string,PartyGame>=Object.fromEntries(Object.entries({jasoos,rmcs,wink,charades,sarpephone,matbolna,emoji,antakshari,dhamaka,hotseat,tod,nhie,mlt,wyr,ttal,quiz,npat,draw,mafia,tambola,poker,teenpatti,parcel,freeze,jhootha,punchline,kitna,nakli,ulta,handcricket,ekminute,gunguna,mystery,santa}).map(([id,game])=>[id,withStatEvents({...game,meta:recommendationMeta(game.meta)})]));
export function getGame(id:string):PartyGame {const game=partyGames[id];if(!game)throw new Error('Game is not installed');return game;}
