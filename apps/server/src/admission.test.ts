import{expect,it}from'vitest';
import{peerAddress,reserveAdmission}from'./admission';
it('never trusts caller-controlled forwarded headers outside the configured edge boundary',()=>{
  const req=new Request('https://fixture',{headers:{'CF-Connecting-IP':'203.0.113.1','X-Forwarded-For':'198.51.100.2'}});
  expect(peerAddress(req,false)).toBe('unverified-edge');expect(peerAddress(req,true)).toBe('unverified-edge');
  Object.defineProperty(req,'cf',{value:{}});
  expect(peerAddress(req,true)).toBe('203.0.113.1');
});
it('reserves all rate keys together and expires windows without negative/partial counts',()=>{
  const state={windows:{}};
  expect(reserveAdmission(state,['peer','device'],0,1,100)).toBe(true);
  expect(reserveAdmission(state,['peer','new-device'],1,1,100)).toBe(false);
  expect(Object.keys(state.windows)).not.toContain('new-device');
  expect(reserveAdmission(state,['peer','device'],100,1,100)).toBe(true);
});
