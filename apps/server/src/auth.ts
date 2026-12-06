import {createRemoteJWKSet,jwtVerify} from 'jose';
import type {Env} from './worker';
const firebaseKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
export interface AuthEnv{DEV_AUTH:string;FIREBASE_PROJECT_ID?:string;ROOMS?:Env['ROOMS']}
export async function authenticate(token:string,env:AuthEnv):Promise<{uid:string;provider:'development'|'firebase'}>{
  if(/^phone\.[a-f0-9]{64}$/.test(token)){
    if(!env.ROOMS)throw Error('Phone sessions are unavailable');
    const response=await env.ROOMS.getByName('private-phone-auth').fetch(new Request('https://phone-auth/_phone/authenticate',{method:'POST',body:JSON.stringify({token})}));
    if(!response.ok)throw Error('Sign in again');
    const user=await response.json() as {uid:string;provider:'development'|'firebase'};
    return{uid:user.uid,provider:user.provider};
  }
  if(token.startsWith('dev.')){
    if(env.DEV_AUTH!=='true')throw new Error('Development authentication is disabled');
    const uid=token.slice(4);if(!/^[a-f0-9-]{36}$/.test(uid))throw new Error('Invalid development identity');
    return {uid,provider:'development'};
  }
  if(!env.FIREBASE_PROJECT_ID)throw new Error('Firebase is not configured');
  const {payload}=await jwtVerify(token,firebaseKeys,{issuer:`https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,audience:env.FIREBASE_PROJECT_ID,algorithms:['RS256']});
  if(!payload.sub||!payload.iat||Date.now()/1000-payload.iat>3600)throw new Error('Sign in again');
  return {uid:payload.sub,provider:'firebase'};
}
