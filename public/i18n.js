'use strict';
(() => {
const labels = {
'已達本機每日上限':'Local daily limit reached','本機已暫停生圖':'Images paused by host','無法更新生圖紀錄':'Image counter unavailable',
'本機生圖已達上限，文字照常計分':'Local image limit reached. Prompt scoring still applies.',
'無法更新生圖紀錄，文字照常計分':'Image counter unavailable. Prompt scoring still applies.',
'全部送出後依文字計分':'Prompts are scored when everyone submits.',
'生圖只使用命中的題庫特徵。原文會在揭曉時顯示給同房玩家。':'Only matched features are used to generate images. Players in this room see the original text at reveal.',
'未命中畫面特徵，略過生圖':'No features matched. Image generation skipped.',
'伺服器重啟，改用文字計分':'Server restarted. Scored by prompt.',
'AI 猜題':'AI guess','AI 預測結果':'AI outcomes',
'生圖服務未啟用或無法使用':'Image generation unavailable','生圖額度已用完':'Image quota exhausted',
'生圖逾時':'Image generation timed out','生圖連線失敗':'Image service unreachable',
'遊戲選單':'Game menu','聲音設定':'Sound settings','背景音樂':'Music','遊戲音效':'Sound effects',
'最終成績':'Final results','全隊成績':'Team score','練習成績':'Practice score','挑戰結束':'Challenge complete','合成成功':'Craft complete','練習結束':'Practice complete','勝出隊伍':'Winning team','並列勝出隊伍':'Winning teams','本場未計分':'Unranked session','本局未計分':'Unranked game','電腦玩家只參加生圖對決':'Lobby bots only play Image Duel.',
'AI 團康遊戲':'AI Party Games','河畔夜祭':'Riverside Festival','像素祭典':'Pixel Arcade',
'主持人暱稱':'Host nickname','玩家暱稱':'Player nickname','主持人':'Host','主持':'Host','玩家':'Player','暱稱':'Nickname',
'建立房間':'Create room','建立新房間':'Create room','加入房間':'Join room','加入':'Join','人已加入':'joined','輸入房內暱稱':'Nickname',
'掃碼加入房間':'Scan to join','掃碼入場券':'Scan to join','複製連結':'Copy link','設暱稱後，等主持人開局':'Pick a name and wait for the host.',
'選擇四款遊戲':'Choose a game','輪播':'Carousel','選擇遊戲':'Choose a game','用左右方向鍵或滑動選遊戲':'Swipe or use arrow keys to choose a game',
'生圖對決':'Image Duel','只有隊友懂':'Only Teammates Know','AI 災難記者會':'AI Disaster Press','造物接力':'Craft Relay',
'上一款':'Previous game','下一款':'Next game','選擇':'Select ','看圖與提示詞':'Image prompts','看同一張圖，用提示詞重現它。':'Recreate the same picture with a prompt.',
'默契猜圖':'Drawing challenge','看同一份線索，看看人和 AI 會怎麼猜。也能和電腦隊友單人練習。':'Can your team outguess AI? Play solo with a virtual teammate.',
'找出 AI':'Spot the AI','寫出荒謬的應變方案，猜猜哪一條是 AI 寫的，再看各方案的下場。':'Pitch a crazy solution, spot the AI entry and see how it ends.',
'配方挑戰':'Recipe challenge','用同樣材料，在三步內造出指定的怪東西。可以單人，也能兩隊接力。':'Build a strange invention in three moves, solo or in teams.',
'等候室':'Lobby','電腦':'Bot','開始遊戲':'Start game','主持人按開始後，所有玩家一起進入遊戲':'Everyone enters together when the host starts.',
'單人練習或直接進入遊戲':'Practice or play directly','玩法研究':'Game notes','等待主持人開始遊戲':'Waiting for the host','重新連線':'Reconnecting','已複製':'Copied',
'複製邀請連結':'Copy invite link','連線中斷，正在重新連線':'Disconnected. Reconnecting','你':'You','房間':'Room','房主':'Host',
'生圖':'Image ','對決':'Duel','一張圖，無限想像。用文字重現眼前的世界。':'One image, endless possibilities. Recreate it in words.',
'題圖來源與授權':'Image credits and licenses','連線失敗':'Connection failed','正在連線':'Connecting','已連線':'Connected','連線中斷，正在重連':'Reconnecting',
'本回合沒有生成圖':'No image this round','載入失敗':'Load failed','看圖、寫 Prompt、':'See it. Describe it. ','比創意':'Get creative.',
'位玩家':'players','支援單人加機器人練習':'Practice solo with bots','你的暱稱':'Your nickname','輸入你的名字':'Enter your name','回合數':'Rounds',
'用中文描述原圖，每項 10 分。本版未開放自由生圖，依文字照常計分。':'Describe the picture in English or Chinese. Each matching detail earns 10 points by default.',
'加入好友':'Join friends','5 碼房間代碼':'5-character room code','向房主取得邀請代碼，加入後等待開局。':'Ask the host for a code, then wait for the game to start.',
'怎麼玩？':'How to play','觀察原圖，限時寫下十項畫面元素。每項只算一次，最後以累計分數決勝。':'Describe ten visible details before time runs out. Each counts once. Highest total wins.',
'請輸入':'Enter ','分':'pts','未投稿':'No entry','無':'None','命中':'Matches','未命中':'Missed','生成圖':'Generated image',
'生圖額度暫時用完，文字照常計分':'image quota reached. Prompt scoring still applies.','生圖失敗或未啟用，文字照常計分':'Image unavailable. Prompt scoring still applies.',
'電腦玩家不生圖，文字照常計分':'Bots only submit text.','排行榜':'Leaderboard','排名':'Rank','勝場':'Wins','累計分數':'Total score',
'大廳':'Lobby','第':'Round','回合':'','離開房間':'Leave room','已送出':'Submitted','撰寫中':'Writing','生成中':'Generating','完成':'Done','生圖失敗':'Image failed','不生圖':'Text only',
'邀請好友加入遊戲':'Invite friends','機器人':'Bot','人':'players','文字命中計分':'Prompt scoring','等待房主開始':'Waiting for host',
'位玩家已送出':'submitted','全部送出就立刻開始生圖':'Generation starts when everyone submits.','原圖':'Reference','重現這張圖':'Recreate this image',
'AI 將比較題目圖與作品圖。若生圖或評分失敗，全員改用文字計分。':'AI compares each image with the reference. If generation or judging fails, everyone gets prompt scores.',
'用中文描述看見的十項元素，同義詞不重複計分。':'Describe ten details in English or Chinese. Synonyms count once.',
'已送出，等待其他玩家':'Submitted. Waiting for others.','你的 Prompt':'Your prompt','描述你看見的畫面':'Describe what you see','字':'characters','送出 Prompt':'Submit prompt','送出':'Submit',
'AI 評分中':'AI judging','正在生成作品':'Generating images','已處理':'processed','稍後公布結果':'Results coming soon','並列冠軍':'Joint winners','冠軍':'Winner',
'回合結果':'results','題目 Prompt':'Reference prompt','題目圖就是用這段 Prompt 生成的。':'English translation of the original Chinese image prompt.',
'本題為實拍照片，這段是對照用的參考描述。':'This is a photo. The prompt is an example description.',
'無人投稿，本輪不計分。':'No entries. Round unranked.','AI 依圖片相似度評分。':'AI scored visual similarity.','AI 評分未完成，全員改用文字計分。':'AI unavailable. Everyone received prompt scores.',
'每項 10 分，圖片不影響名次。':'10 points per match. Images do not affect rank.','回到大廳再玩一局':'Back to lobby','下一回合':'Next round','等待房主繼續':'Waiting for host',
'AI 評分完成':'AI scoring complete','AI 評分失敗':'AI scoring failed','開始投稿':'Submissions open','開始生圖':'Generation started','生圖完成':'Generation complete','文字計分完成':'Prompts scored',
'無有效投稿':'No entries','本回合紀錄':'Round log','診斷編號':'Session ID','未建立':'Not created','狀態更新':'Updated','成功':'Success','失敗':'Failed','先寫一點 Prompt 吧':'Write a prompt first.',
'本局仍在進行，確定離開？':'Leave this game in progress?','秒':'s',
'團康房間':'Party room','返回四款遊戲':'All games','朋友的五碼房間代號':'5-character room code','加入朋友':'Join friends','遊戲紀錄':'Game log',
'在白色方框內畫圖':'Draw in the white box','清空畫布':'Clear drawing','房間代號':'Room code','邀請連結已複製':'Invite link copied','可手動複製的邀請連結':'Invite link',
'可長按複製網址，或請朋友輸入五碼房間代號':'Press and hold to copy, or share your room code.','回首頁／離開':'Leave game','尚未建立':'Not created','開房':'Room created',
'玩家加入':'Player joined','操作完成':'Done','拒絕舊操作':'Outdated action','操作未完成':'Action failed','請求 AI':'AI request','AI 回覆':'AI response','AI 未完成':'AI unavailable',
'到時收卷':'Time up','到時未能收卷':'Timeout failed','本輪畫作':'Drawing','至少需要':'Minimum:','收卷／下一步':'End phase / Next','處理中':'Working',
'目前未連接 AI，請看遊戲內的練習或不計分提示。':'AI offline. Some rounds are practice only.','回遊戲館':'All games','先畫一點線索再送出':'Draw a clue before submitting.',
'請輸入五碼房間代號':'Enter a 5-character room code.','剩下':'Time left:',

'會做簡報的珍珠奶茶':'Bubble tea that gives presentations','先做飲料，再讓它有簡報能力。':'Make the drink first, then give it presentation skills.',
'珍珠':'Tapioca pearls','紅茶':'Black tea','投影片':'Slides','電池':'Battery','冰塊':'Ice','黑糖珍珠':'Brown sugar pearls','珍珠奶茶':'Bubble tea','簡報機':'Projector','冰紅茶':'Iced tea','黑糖奶茶':'Brown sugar milk tea',
'會導航的便當':'A GPS lunchbox','先組午餐，再加上導航。':'Make lunch, then add navigation.','白飯':'Rice','滷蛋':'Braised egg','地圖':'Map','指南針':'Compass','海苔':'Seaweed','便當':'Lunchbox','導航儀':'GPS','飯糰':'Rice ball',
'會報氣象的雨傘':'A weather-reporting umbrella','先完成一把傘，再合成氣象播報器。':'Build the umbrella, then the weather reporter.',
'傘骨':'Frame','防水布':'Waterproof fabric','溫度計':'Thermometer','麥克風':'Mic','貼紙':'Sticker','雨傘':'Umbrella','氣象播報器':'Weather reporter','主持道具':'Stage prop',
'單人練習':'Solo practice','隊':'Team','本步未交卷':'No move','沒有配方':'No recipe','還沒輪到你':'Wait for your turn','請選兩個不同且已在材料庫的物品':'Pick two different items from your inventory.',
'造出：':'Build: ','一人可無限時練習；兩人以上分隊。用同一份材料，三步內造出指定物品。':'Practice solo without a timer or race in teams. Use the same materials to reach the goal in three moves.',
'單人練習：三步內未達標，0 分。':'Solo practice: Out of moves. 0 points.','單人練習：第':'Solo practice: move','步達標，':'complete, ','你的配方歷程':'Your recipes',
'沒有隊伍在三步內達標。':'Neither team finished in three moves.','兩隊同一步達標，並列勝出。':'Both teams finished on the same move. Tie!',
'在第':' wins on move','步達標，獲勝。':'!','步達標':'moves to finish','未完成':'Incomplete','已就緒':'Ready','還在選材料':'Choosing materials',
'你的材料':'Your inventory','配方：':'Recipes: ','還沒有':'None yet','本隊已完成':'Your team finished','本隊已交卷':'Move submitted','這一步由':'Up next:','合成':'crafts',
'你的隊伍':'Your team','材料：':'Materials: ','不限時':'No timer','步。':'. ','材料一':'First item','材料二':'Second item',
'星期一早上':'Monday morning','颱風假':'Typhoon day','等電梯':'Waiting for an elevator','忘帶鑰匙':'Forgot my keys','下班打卡':'Clocking out','排隊買早餐':'Queuing for breakfast','停電':'Power outage','雨傘開花':'Inside-out umbrella','找不到遙控器':'Lost remote','吃火鍋':'Hot pot','捷運坐過站':'Missed my stop',
'假期結束':'Weekend ends','咬得到料':'Chewy drink','不用上班':'No work today','還沒到樓':'Not on my floor yet','門開不了':'Locked out','確認離場':'Leaving work','早起候餐':'Morning food line','突然全黑':'Suddenly dark','骨架外翻':'Flipped by wind','不能轉台':'Cannot change channels','大家圍煮':'Cook together','要往回搭':'Go back one stop',
'你猜中了，加 1 分。':'Correct! +1 pt.','這次沒猜中，得 0 分。':'Missed it. 0 pts.','提示不能直接包含題目或同義答案。':'Do not include the answer in your hint.',
'畫手沒有送出線索，這輪不計分。':'No drawing. Round unranked.','請先提交你的猜測。':'Submit your guess first.','沒有隊友作答，這輪不計分。':'No guesses. Round unranked.',
'隊友和 AI 都猜中，加 1 分。':'Team and AI got it! +1 pt.','隊友猜中、AI 猜錯，加 2 分。':'Team beat AI! +2 pts.','隊友沒有猜中，得 0 分。':'Team missed. 0 pts.',
'AI 沒有完成猜題，這輪不計分。':'AI unavailable. Round unranked.','輪':'rounds','累積':'Total','單人猜預先編好的圖像線索；多人同隊挑戰 AI。每局 3 輪。':'Guess visual clues solo or team up against AI for three rounds.',
'三輪挑戰結束':'Three rounds complete','全隊':'Team ','輪計分':'rounds scored','未計分':'Unranked','只有你看得到這題：':'Your secret word: ','等待畫手':'Waiting for artist',
'畫一張圖，加最多 4 字提示；不要寫出答案。':'Draw a clue and add a hint of up to four characters. Keep the answer secret.','題目暫時不公開。':'The word is hidden.',
'畫圖':'Draw','4 字以內提示':'Hint (up to 4 characters)','電腦隊友':'Virtual teammate','預設題庫':'Preset clues','提示：':'Hint: ','猜猜電腦隊友出了什麼題':'Guess the phrase',
'這是單人題庫，不使用 AI 判讀。':'Solo practice uses preset clues without AI.','猜這一題的答案':'Your guess','答案：':'Answer: ','你的答案':'Your answer',
'同一張圖、同一句提示':'Shared drawing and hint','隊友請猜題':'Guess the drawing','等待主持人鎖答':'Waiting for the host','已有':'Guesses:','位隊友作答。':'submitted.',
'AI 正在猜題':'AI is guessing','猜中':'Correct','AI 的答案':'AI guess','沒有可用判讀':'Unavailable',
'各寫一條荒謬應變方案，猜哪條不是人寫的。猜中才計分，不淘汰。':'Pitch a wild solution, then spot the AI plan. Score for correct guesses. No eliminations.',
'記者會結束':'Press conference over','正式回合猜中一次得一分。同分並列。':'One point per correct guess. Ties are shared.','本場沒有正式計分回合。':'No ranked rounds.',
'單人練習答對':'Practice score:','題':'questions','不算正式分':'unranked','先寫一句自己的應變方案，再挑戰兩張匿名提案卡。':'Write your solution in one sentence, then compare two anonymous plans.',
'用一句話提出方案':'Pitch a plan in one sentence','已交':'Submitted:','份':'plans','交稿後不可修改。':'Submissions are final.','一句應變方案':'Your one-sentence plan','你已交的方案':'Your plan',
'正在整理匿名提案。':'Shuffling anonymous plans.','正在準備揭曉。':'Preparing results.','單人離線練習（兩案皆為預寫）：':'Offline practice with two preset plans. ',
'一案為即時 AI 生成，一案由人預寫。猜哪條是 AI 寫的。':'One human plan and one live AI plan. Which is AI?',
'練習輪：猜哪條是內建示範稿，不列入正式分數。':'Practice: spot the sample plan. No points this round.','猜哪條是 AI 寫的。送出後不能更改。':'Which plan did AI write? Your vote is final.',
'你的':'Yours','選一條提案':'Choose a plan','不到兩份真人投稿，這輪不計分。':'Fewer than two human entries. Unranked.','提案內容重複，這輪不計分。':'Duplicate entries. Unranked.',
'答對了！':'Correct! ','這題沒猜中。':'Incorrect. ','離線練習，不計正式分。':'Offline practice. Unranked.','練習輪，不計正式分。':'Practice only.','你猜中了！+1 分。':'Correct! +1 pt.','本輪沒有得分。':'No points this round.',
'未完成的 AI 後續以固定句呈現。':'Missing AI endings use preset text.','預寫 · 符合題意':'Preset · Match','預寫 · 不符題意':'Preset · Decoy','內建示範稿':'Sample','AI 提案':'AI plan','人工預寫稿':'Human plan',
'記者會已收錄這個提案，沒有額外結局。':'Plan recorded. No extra ending.','你的案子（暖身）':'Your warm-up plan','方案':'Plan',
'會議室的麥克風只會發出鴨叫。你還有三分鐘要主持開場，怎麼辦？':'Your mic only quacks. You open the meeting in three minutes. What do you do?',
'請大家一起拍手，把鴨叫排進開場節拍，接著用白板說明議程。':'Have everyone clap to the quacks, then write the agenda on a whiteboard.',
'辦公室的咖啡機突然只會吐出爆米花。今天的茶水區要怎麼照常開張？':'The office coffee machine only makes popcorn. How do you keep the break room open?',
'把咖啡改成自備，把爆米花裝小杯，茶水區臨時換成電影院風格。':'Ask people to bring coffee and serve popcorn in cups for a cinema theme.',
'團康的獎盃不見了，現場只剩一顆超大的鳳梨。你要怎麼頒獎？':'The trophy is missing. All you have is a giant pineapple. How do you present the award?',
'幫鳳梨戴上紙皇冠，頒獎時把它舉起來，拍完照後再分給大家。':'Crown the pineapple, lift it for photos, then share it.',
'舞台的自動字幕把每句話都變成菜名，你要怎麼介紹下一位表演者？':'The live captions turn every sentence into a dish. How do you introduce the next act?',
'請表演者挑一道菜當代號，主持人用手寫板展示他的真名和表演內容。':'Let the performer choose a dish as a stage name. Use a board for their real name and act.',
'尾牙的倒數畫面停在「還有 999 秒」。沒辦法重開螢幕，怎麼讓大家一起倒數？':'The countdown froze at 999 seconds. How do you count down without restarting the screen?',
'請兩桌輪流舉數字牌，最後請全場一起喊三、二、一。':'Have two tables alternate number cards, then everyone shout three, two, one!',
'哪一案讓觀眾一起拍手配合鴨叫？':'Which plan has the audience clap along to the quacks?',
'先放出預先錄好的議程，再請同事把發言重點寫在白板。':'Play a recorded agenda and have a colleague write the key points.',
'哪一案把服務點改成電影院風格？':'Which plan turns the break room into a cinema?',
'把爆米花分成小包外帶，桌上放飲水機和自備咖啡的提示牌。':'Bag the popcorn, put out water and post a bring-your-own-coffee sign.',
'哪一案要幫鳳梨戴紙皇冠？':'Which plan gives the pineapple a paper crown?',
'把鳳梨放進金色紙袋當獎品，請獲獎者拿著紙卡一起拍照。':'Present the pineapple in a gold bag and give the winner a sign for photos.',
'哪一案讓表演者自己選一道菜當代號？':'Which plan lets the performer choose a dish as an alias?',
'把菜名字幕關掉，主持人用字卡依次介紹表演者與節目。':'Turn off captions and introduce the acts with cue cards.',
'哪一案安排兩桌輪流舉數字牌？':'Which plan has two tables alternate number cards?',
'關掉投影，請主持人帶著全場拍手倒數，再用手電筒提示最後一秒。':'Turn off the projector, clap along with the host and flash a light for the last second.',
'A 隊':'Team A','B 隊':'Team B','未連線隊員':'Offline player','回合結果 ·':'results ·',
'雨後臺北夜市':'Taipei night market after rain','威尼斯暮色運河':'Venice at dusk','阿拉斯加湖畔營地':'Alaska lakeside camp','都柏林長廊圖書館':'Dublin library','太空站觀測艙':'Space station observation deck',
'請輸入暱稱':'Enter a nickname','找不到房間':'Room not found','找不到這個房間代碼':'Invalid room code','找不到這款遊戲的房間':'Room not found','遊戲已開始':'Game already started','房間已關閉':'Room closed','房間已滿':'Room full','房間身分失效':'Session expired','房間登入已失效':'Session expired','暱稱已有人使用':'Nickname taken','這一局已開始':'Game already started',
'至少需要兩位玩家，可以按':'Two players required. Use','加入電腦玩家':'to add a bot','至少':'At least','可以加機器人':'add a bot','阿提示':'Hint Bot','生圖俠':'Pixel Hero','關鍵字王':'Word King','像素君':'Pixel','夢境師':'Dreamer','小P':'Pip',
'請填寫 1–120 字的方案。':'Write 1–120 characters.','請等所有方案送出，或等倒數結束。':'Wait for all entries or the timer.','請等所有人猜完，或等倒數結束。':'Wait for all votes or the timer.',
'提示':'Hint','答案':'Answer','須為':'must be','請填寫':'Enter ','遊戲暫時無法處理':'Game temporarily unavailable','請選擇遊戲':'Choose a game','本回合已結束':'Round over','請使用':'Use ','遊戲房已滿':'Room full','最多':'up to','只有主持人可以操作':'Only the host can do that','只有主持人能操作':'Host only','正在處理，請等目前動作完成':'Please wait for the current action.',
'目前已進入新階段，舊動作沒有送出':'Phase changed. Try again.','尚未達到開局條件':'Not ready to start','伺服器發生錯誤':'Server error','請輸入五碼房間代碼':'Enter the room code',
};

const key='ai-party-games.language';
let english=false;
try { english=localStorage.getItem(key)==='en'; } catch {}
const pattern=new RegExp(Object.keys(labels).sort((a,b)=>b.length-a.length)
  .map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gu');
function translate(value){
  if(!english || !/[\u3400-\u9fff]/u.test(value))return value;
  return value.replace(pattern,word=>labels[word])
    .replaceAll('／','/').replaceAll('（',' (').replaceAll('）',')').replaceAll('。','. ').replaceAll('、',', ')
    .replaceAll('｜',' · ').replaceAll('；','; ').replaceAll('：',': ').replaceAll('，',', ');
}
window.partyText=translate;

// Keep the original strings per node so changing languages never resets forms or drawings.
const originals=new WeakMap();
function localize(item){
  const owner=item.ownerElement||item.parentElement;
  if(!owner||owner.closest('script,style,.prompt,[translate=no]'))return;
  if(owner.matches('textarea')&&item.nodeType===Node.TEXT_NODE)return;
  const prior=originals.get(item);
  const source=prior?.rendered===item.nodeValue?prior.source:item.nodeValue;
  let rendered=source;
  if(english){
    if(owner.dataset.en && item.nodeType===Node.TEXT_NODE)rendered=owner.dataset.en;
    else if(owner.dataset.plan)rendered=source.split('\n').map(line=>Object.hasOwn(labels,line)?labels[line]:line).join('\n');
    else rendered=translate(source);
  }
  if(item.nodeValue!==rendered){
    originals.set(item,{source,rendered});
    item.nodeValue=rendered;
  }
}
function scan(root){
  if(root.nodeType===Node.TEXT_NODE)return localize(root);
  if(root.nodeType!==Node.ELEMENT_NODE)return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  do{
    const n=walker.currentNode;
    if(n.nodeType===Node.TEXT_NODE)localize(n);
    else for(const a of n.attributes)if(['aria-label','aria-roledescription','placeholder','alt','title'].includes(a.name))localize(a);
  }while(walker.nextNode());
}
const toggle=document.createElement('button');
toggle.id='language-switch';
toggle.type='button';
toggle.translate=false;
function apply(){
  document.documentElement.lang=english?'en':'zh-Hant';
  toggle.textContent=english?'繁體中文':'English';
  toggle.setAttribute('aria-label',english?'切換為繁體中文':'Switch to English');
  scan(document.documentElement);
}
toggle.onclick=()=>{
  english=!english;
  try {localStorage.setItem(key,english?'en':'zh-Hant');}catch{}
  apply();
};
(document.getElementById('language')||document.body).prepend(toggle);
apply();
new MutationObserver(changes=>{
  for(const m of changes){
    if(m.type==='attributes')scan(m.target);
    else if(m.type==='characterData')localize(m.target);
    else for(const n of m.addedNodes)scan(n);
  }
}).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,
  attributeFilter:['aria-label','alt','placeholder','title']});
})();
