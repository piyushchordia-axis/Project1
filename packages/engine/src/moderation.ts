// A small, explicit family filter, not a claim of comprehensive language moderation.
// Unicode boundaries avoid masking innocent substrings inside longer words.
const words=['fuck','fucking','shit','bitch','bastard','asshole','chutiya','chutiye','madarchod','behenchod','bhenchod','bhosdike','चूतिया','चूतिये','मादरचोद','बहनचोद','भोसड़ीके'];
const pattern=new RegExp(`(^|[^\\p{L}\\p{M}\\p{N}])(${words.join('|')})(?=$|[^\\p{L}\\p{M}\\p{N}])`,'giu');
export function maskFamilyText(text:string):string{
  return text.normalize('NFKC').replace(pattern,(_match,prefix:string)=>`${prefix}•••`);
}
