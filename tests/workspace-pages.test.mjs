import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readWorkspacePages} from '../lib/workspacePages.ts';

for (const cap of [1000, 200, 75]) {
  test(`all 2,407 leads arrive once with server cap ${cap}`,async()=>{
    const records=Array.from({length:2407},(_,id)=>id);
    const observed=[], requests=[];
    await readWorkspacePages(100,new AbortController().signal,async(offset,size)=>{
      requests.push([offset,size]);
      return records.slice(offset,offset+Math.min(size,cap));
    },batch=>observed.push(...batch));
    assert.deepEqual(observed,records);
    assert.deepEqual(requests[0],[0,100]);
    if (cap===1000) assert.equal(requests.length,6);
  });
}
test('an aborted page cannot publish into the next session',async()=>{
  const controller=new AbortController();
  const observed=[];
  await readWorkspacePages(100,controller.signal,async()=>{controller.abort();return [1];},rows=>observed.push(...rows));
  assert.deepEqual(observed,[]);
});
