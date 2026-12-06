import{expect,it}from'vitest';
import{bindRound,emptyNightBook,expireNight,migrateNightBook,NIGHT_IDLE_MS,nightActivity}from'./nights';
it('migrates history without changing raw results, losing explicit IDs, or assigning recovered games to tonight',()=>{
  const raw=[{roundId:'a',at:100,entries:[{points:1234}]},{roundId:'b',at:200,nightId:'canonical',entries:[{points:-12}]}];
  const before=JSON.stringify(raw),book=migrateNightBook(emptyNightBook(),raw,[{roundId:'interrupted'}],NIGHT_IDLE_MS+1000);
  expect(JSON.stringify(raw)).toBe(before);expect(book.roundNights.b).toBe('canonical');
  expect(book.activeNightId).toBeNull();expect(book.roundNights.interrupted).toBe('recovered-interrupted');
  expect(migrateNightBook(book,raw,[{roundId:'interrupted'}],NIGHT_IDLE_MS+1000)).toEqual(book);
});
it('uses activity rather than foregrounding, and cannot extend an expired game into a fresh night',()=>{
  let b=bindRound(emptyNightBook(),'old',100,'night-one');
  b=nightActivity(b,'old',500);expect(b.nights[0]!.lastActivityAt).toBe(500);
  b=expireNight(b,NIGHT_IDLE_MS+501);b=bindRound(b,'new',NIGHT_IDLE_MS+600,'night-two');
  b=nightActivity(b,'old',NIGHT_IDLE_MS+700);
  expect(b.activeNightId).toBe('night-two');expect(b.roundNights.old).toBe('night-one');
  expect(b.nights[0]!.endedAt).toBe(NIGHT_IDLE_MS+500);
});
