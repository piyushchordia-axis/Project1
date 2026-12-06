import {getGamePack,validateGamePack,type GamePack} from './party';
import type {ContentLang as Lang,Level} from './schema';
import {validatePack,type Pack} from './schema';
export interface PackStorage {get(key:string):Promise<string|null>;set(key:string,value:string):Promise<void>}
export interface PackFetch { (id:string):Promise<unknown> }
export interface PackLoad {pack:GamePack;source:'remote'|'cache'|'bundled';warning?:string}
/** Reject malformed updates; preserve the last validated pack for offline play. */
export class RemotePackCache{
  constructor(private storage:PackStorage,private fetchPack:PackFetch){}
  async load(gameId:string,lang:Lang,level:Level,remoteId?:string,premium=false):Promise<PackLoad>{
    const bundled=getGamePack(gameId,lang,level),key=`pn.pack.v1.${remoteId??bundled.id}`;
    if(level==='spicy')return {pack:bundled,source:'bundled'};
    const accepts=(raw:unknown)=>{
      const p=validateGamePack(raw);
      if(p.gameId!==gameId||p.lang!==lang||p.level!==level||(remoteId&&p.id!==remoteId))throw new Error('Remote pack does not match the request');
      if(p.tier==='premium'&&!premium)throw new Error('A lifetime unlock is required');
      return p;
    };
    let cached:GamePack|null=null;
    try{const raw=await this.storage.get(key);if(raw)cached=accepts(JSON.parse(raw));}catch{/* A corrupt cached pack is not used. */}
    try{
      const pack=accepts(await this.fetchPack(remoteId??bundled.id));
      if(cached&&pack.version<cached.version)throw new Error('The remote pack is older than the cached version');
      await this.storage.set(key,JSON.stringify(pack));return {pack,source:'remote'};
    }catch{
      if(cached)return {pack:cached,source:'cache',warning:'Remote content unavailable; using your validated offline copy.'};
      return {pack:bundled,source:'bundled',warning:'Remote content unavailable; using the bundled starter pack.'};
    }
  }
}
export class RemoteImposterCache{
  constructor(private storage:PackStorage,private fetchPack:PackFetch){}
  async load(bundled:Pack,remoteId?:string,premium=false):Promise<{pack:Pack;source:PackLoad['source'];warning?:string}>{
    if(bundled.level==='spicy')return {pack:bundled,source:'bundled'};
    const key=`pn.pack.v1.${remoteId??bundled.id}`;
    const accepts=(raw:unknown)=>{
      const pack=validatePack(raw);
      if(pack.lang!==bundled.lang||pack.level!==bundled.level||(remoteId&&pack.id!==remoteId)||!pack.items.length||(pack.tier==='premium'&&!premium))throw new Error('Remote pack does not match this request');
      return pack;
    };
    let cached:Pack|null=null;
    try{const raw=await this.storage.get(key);if(raw)cached=accepts(JSON.parse(raw));}catch{/* Never use corrupt content. */}
    try{
      const pack=accepts(await this.fetchPack(remoteId??bundled.id));
      if(cached&&pack.version<cached.version)throw new Error('Pack downgrade');
      await this.storage.set(key,JSON.stringify(pack));return {pack,source:'remote'};
    }catch{return {pack:cached??bundled,source:cached?'cache':'bundled',warning:'Using validated offline Imposter content.'};}
  }
}
