/** Platform-independent sharing flow. Claims must be authenticated and idempotent. */
export async function shareSantaLink(
  claim:()=>Promise<string>,
  share:(token:string)=>Promise<boolean>,
  markShared:()=>Promise<void>,
):Promise<void>{
  const token=await claim();
  if(await share(token))await markShared();
}
