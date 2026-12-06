import {baseView,check,initial,isPlayer,metadata,type PartyGame} from './party';
import {santaAssignments} from './scorers';
import {maskFamilyText} from './moderation';
export const santa:PartyGame={
  meta:metadata('santa','draw',2,20,true),
  createState(c,p,r){check(Object.values(c.wishHints??{}).every(h=>typeof h==='string'&&h.length<=200),'Invalid wish hints');const s=initial(this.meta,{...c,wishHints:Object.fromEntries(Object.entries(c.wishHints??{}).map(([id,h])=>[id,maskFamilyText(h)]))},p,r);s.expansion={kind:'santa',matches:santaAssignments(p,c.exclusions??{},r)};s.phase='private';return s;},
  reduce(state,a,c){const s=JSON.parse(JSON.stringify(state)) as typeof state;if(a.type==='finish'){check(c.actor==='host');s.phase='results';}else throw Error('Read your own assignment');return s;},
  viewFor(s,viewer){const v=baseView(s);v.expansion={kind:'santa'};if(isPlayer(s,viewer)){const target=s.players.find(p=>p.id===s.expansion!.matches![viewer])!;v.secret={text:target.name,role:s.config.wishHints?.[target.id]??''};v.expansion.santaToken=s.expansion!.tokens?.[viewer];}return v;},
  result:s=>s.phase==='results'?{}:null,
};
