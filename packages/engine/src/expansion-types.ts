export type Stroke=[number,number][];
export interface ChainStep{kind:'prompt'|'draw'|'text';author:string;text?:string;strokes?:Stroke[]}
export interface Chain{owner:string;steps:ChainStep[]}
export interface ExpansionState{
  kind:string;strokes?:Stroke[];chains?:Chain[];step?:number;steps?:number;cursor?:number;
  submissions?:Record<string,ChainStep>;lost?:boolean;
  picks?:Record<string,number>;innings?:number;runs?:number[];wickets?:number;ball?:number;
  batting?:string[][];bot?:number[];solo?:boolean;last?:{batter:number;bowler:number;runs:number;out:boolean};
  counts?:Record<string,number>;matches?:Record<string,string>;tokens?:Record<string,string>;
  clues?:number;accusations?:Record<string,string>;
}
export interface ExpansionView{
  kind:string;strokes?:Stroke[];chains?:Chain[];step?:number;steps?:number;cursor?:number;
  assignment?:ChainStep;submitted?:boolean;lost?:boolean;
  innings?:number;runs?:number[];wickets?:number;batter?:string;bowler?:string;
  target?:number;ownPick?:number;last?:{batter:number;bowler:number;runs:number;out:boolean};
  batting?:string[][];
  counts?:Record<string,number>;supplies?:string[];santaToken?:string;
  publicClues?:string[];character?:{id:string;name:string;briefing:string};reveal?:string;
}
