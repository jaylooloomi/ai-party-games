const test=require('node:test'),assert=require('node:assert/strict');
const {command,accept,distinct,prompts}=require('../tools/agy-local.cjs');
const {DECK,scorePrompt}=require('../lib/game');
const {randomUUID}=require('node:crypto');
test('only two fixed prompts, no extra privileges',()=>{
  assert.deepEqual(prompts.map(p=>scorePrompt(p,DECK[0]).hits.length),[6,5]);
  assert.throws(()=>command('run shell'));assert.throws(()=>command(2));
  for(const i of [0,1]){
    const args=command(i);
    assert.equal(args[0],'-p');
    assert.doesNotMatch(args[1],/generate_image|invoke_subagent/);
    assert.deepEqual(args.slice(2),['--output-format','json','--sandbox','--print-timeout','75s','--disable-slash-commands']);
  }
});
test('receipt bound to one slot and conversation, rejects malformed and replayed results',()=>{
  const seen=new Set(),ok={slot:1,status:'SUCCESS',conversation_id:randomUUID()};
  for(const conversation_id of [undefined,'../x','',ok.conversation_id+'/../other'])
    assert.throws(()=>accept({...ok,conversation_id},1,seen));
  assert.throws(()=>accept(ok,2,seen));
  assert.throws(()=>accept({...ok,status:'FAILED'},1,seen));
  accept(ok,1,seen);
  assert.throws(()=>accept({...ok,slot:2},2,seen));
});
test('duplicate bytes or decoded pixels rejected',()=>{
  const records=[{sha256:'a',pixels:'b'}];
  assert.throws(()=>distinct(records,{sha256:'a',pixels:'c'}));
  assert.throws(()=>distinct(records,{sha256:'c',pixels:'b'}));
});

test('operator refuses expired, closed and out of order slots',()=>{
  const {active}=require('../tools/agy-slot.cjs');
  const waiting={slot:1,phase:'awaiting-approval',ready:5};
  active([waiting],1,10);
  assert.throws(()=>active([waiting],1,600005));
  assert.throws(()=>active([waiting,{slot:1,phase:'revealed'}],1,10));
  assert.throws(()=>active([{...waiting,slot:2}],2,10));
});
