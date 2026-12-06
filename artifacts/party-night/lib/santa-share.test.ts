import {describe,it,expect,vi} from 'vitest';
import {shareSantaLink} from './santa-share';
describe('recoverable Santa sharing',()=>{
  it('does not mark cancelled sharing and safely retries the same capability',async()=>{
    const claim=vi.fn(async()=>'fixture-token'),mark=vi.fn(async()=>{}),share=vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await shareSantaLink(claim,share,mark);expect(mark).not.toHaveBeenCalled();
    await shareSantaLink(claim,share,mark);expect(mark).toHaveBeenCalledTimes(1);
    expect(share.mock.calls.map(c=>c[0])).toEqual(['fixture-token','fixture-token']);
  });
  it('allows retry after a failed share sheet and never marks that failure',async()=>{
    const claim=vi.fn(async()=>'fixture-token'),mark=vi.fn(async()=>{}),share=vi.fn().mockRejectedValueOnce(Error('share unavailable')).mockResolvedValueOnce(true);
    await expect(shareSantaLink(claim,share,mark)).rejects.toThrow('share unavailable');expect(mark).not.toHaveBeenCalled();
    await shareSantaLink(claim,share,mark);expect(mark).toHaveBeenCalledTimes(1);expect(share.mock.calls[1]![0]).toBe('fixture-token');
  });
  it('does not open sharing when the authenticated claim fails',async()=>{
    const share=vi.fn(),mark=vi.fn();
    await expect(shareSantaLink(async()=>{throw Error('unauthorized');},share,mark)).rejects.toThrow('unauthorized');
    expect(share).not.toHaveBeenCalled();expect(mark).not.toHaveBeenCalled();
  });
});
