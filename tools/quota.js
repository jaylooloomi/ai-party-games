'use strict';
const {createQuota,defaultDir}=require('../lib/agy-quota');
const quota=createQuota({dir:defaultDir()});
const args=process.argv.slice(2);

try {
  if(args.length===1 && args[0]==='--unlimited')quota.setLimit(null);
  else if(args.length===2 && args[0]==='--limit' && /^\d+$/.test(args[1]) && Number.isSafeInteger(+args[1])){
    quota.setLimit(Number(args[1]));
  }else if(args.length){
    throw new Error('用法：npm run quota [-- --limit 10 | -- --unlimited]');
  }
  const {used,limit,reason,retryAt}=quota.status();
  if(reason==='provider-quota-storage')throw new Error(reason);
  console.log('今天本機已嘗試生圖 '+used+' 次，每日上限'+(limit===null?'未設定':' '+limit+' 次'));
  if(reason==='provider-quota')console.log('Antigravity 回報額度不足，暫停生圖。');
  if(reason==='provider-daily-limit')console.log(limit===0?'本機已停用生圖。':'已達本機每日上限。');
  if(retryAt)console.log('最快可再試：'+new Date(retryAt).toLocaleString());
  console.log('此計數只包含本專案的呼叫，不代表 Antigravity 帳號餘額。');
} catch(err) {
  console.error(err.code==='provider-quota-storage'?'無法讀寫生圖紀錄，請檢查 '+defaultDir()+'。':err.message);
  process.exitCode=1;
}
