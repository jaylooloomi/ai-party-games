'use strict';

// Target scenes. Keywords are synonym groups: hitting any word in a group
// counts once, so writing the same idea in Chinese and English does not
// double-count. Keywords stay hidden from players until scoring.
const DECK = [
  {
    "id": "taipei-after-rain",
    "promptEn": "A narrow alley in a Taipei night market after rain. Wet pavement shows the reflection of red lanterns. Outdoor seating, signboards and awnings line the alley. A fluorescent light illuminates a blue wall.",
    "title": "雨後臺北夜市",
    "prompt": "雨後的臺北夜市窄巷，濕亮地面映出燈光反光，路邊擺著桌椅，頭頂掛著紅色燈籠，兩旁有店家招牌與遮雨棚，白色日光燈照亮一面藍色牆面",
    "image": "/prompt-clash-assets/taipei-after-rain.jpg",
    "keywords": [
      ["雨","下雨","雨後","濕漉漉","濕滑","rain","wet"],
      ["夜市","攤販","攤位","路邊攤","night market","food stall"],
      ["反光","倒影","映照","反射","reflection"],
      ["桌椅","桌子","椅子","座椅","板凳","凳子","outdoor seating","chair"],
      ["窄巷","巷弄","小巷","巷子","狹窄街道","alley"],
      ["燈籠","吊燈","掛燈","lantern"],
      ["招牌","看板","店招","signboard"],
      ["遮雨棚","遮陽棚","雨棚","棚架","awning"],
      ["日光燈","燈管","白色長燈","fluorescent light"],
      ["藍色牆面","藍牆","藍色牆","藍色店面","blue wall"]
    ]
  },
  {
    "id": "venice-dusk",
    "promptEn": "A Venice canal at dusk. Buildings with arched windows and warm lights line both banks. A gondola rests beside a mooring post at the dock. The water shows a reflection of pink and purple clouds.",
    "title": "威尼斯暮色運河",
    "prompt": "黃昏時的威尼斯運河，兩岸建築有拱窗，窗內透出暖黃燈光，水面倒影清晰，船停在碼頭邊的木樁旁，天空有粉紫色雲層",
    "image": "/prompt-clash-assets/venice-dusk.jpg",
    "keywords": [
      ["運河","水道","河道","canal"],
      ["黃昏","傍晚","日落","夕陽","暮色","dusk","twilight"],
      ["船","貢多拉","鳳尾舟","gondola","boat"],
      ["兩岸建築","兩側房子","樓房","建築","房屋","房子","民宅","building","facade"],
      ["倒影","反光","映照","反射","reflection"],
      ["雲層","陰天","烏雲","多雲","灰雲","雲朵","cloudy","cloud"],
      ["碼頭","船埠","登船平台","dock","pier"],
      ["木樁","繫纜柱","繫船柱","立樁","mooring post"],
      ["拱窗","拱門","拱形窗","arched window"],
      ["暖黃燈光","亮燈","店燈","燈火","warm lights"]
    ]
  },
  {
    "id": "alaska-camp",
    "promptEn": "An Alaska campsite by a lake. A paddler sits on the grass next to a camping chair and pot. A red kayak rests by the water with forest and clouds behind it.",
    "title": "阿拉斯加湖畔營地",
    "prompt": "阿拉斯加湖畔營地，草地上放著露營椅子和一只鍋子，一位人物坐在旁邊，湖邊停著紅色皮艇，背後是森林，天空有雲層",
    "image": "/prompt-clash-assets/alaska-camp.jpg",
    "keywords": [
      ["營地","露營","野營","campsite","camp"],
      ["湖","lake"],
      ["椅子","座椅","折疊椅","露營椅","躺椅","chair"],
      ["森林","樹林","樹木","大樹","林木","樹蔭","forest","woods","tree"],
      ["皮艇","獨木舟","划艇","小船","划船","kayak","canoe"],
      ["紅色","鮮紅","深紅","紅椅","red"],
      ["鍋子","鍋具","炊具","湯鍋","pot"],
      ["雲層","多雲","陰天","烏雲","cloud"],
      ["人物","有人","划手","人影","paddler"],
      ["草地","草坪","青草","grass"]
    ]
  },
  {
    "id": "dublin-library",
    "promptEn": "A Dublin library with wooden bookshelves reaching the upper level, a vaulted ceiling and marble busts along the aisle. Green ropes and letters mark the shelves as visitors walk past.",
    "title": "都柏林長廊圖書館",
    "prompt": "都柏林古老的長廊圖書館，木質書架排滿兩側直到二樓，上方是拱頂，走道旁有大理石雕像，書架前拉著綠色繩索並標著英文字母，幾位讀者在參觀",
    "image": "/prompt-clash-assets/dublin-library.jpg",
    "keywords": [
      ["圖書館","藏書室","書庫","library"],
      ["書架","書櫃","書牆","bookshelves","bookshelf","shelves"],
      ["長廊","走廊","通道","過道","走道","aisle","corridor"],
      ["雕像","半身像","胸像","塑像","雕塑","石像","bust","statue"],
      ["拱頂","拱形","圓頂","穹頂","vaulted","arched"],
      ["木質","木製","木造","木頭","木地板","木紋","wooden","wood"],
      ["綠色繩索","綠繩","綠色圍繩","綠色攔繩","green rope"],
      ["英文字母","字母標記","字母","letters"],
      ["讀者","遊客","人群","參觀者","visitor"],
      ["二樓","上層","樓中樓","雙層","upper level"]
    ]
  },
  {
    "id": "orbital-cupola",
    "promptEn": "Inside a space station, windows frame Earth and a robotic arm. A laptop displays a world map beside a control panel with tangled cables, green lights and red lights.",
    "title": "太空站觀測艙",
    "prompt": "太空站觀測艙內部，多扇窗外看得到地球與機械手臂，艙內有一台筆電顯示世界地圖，旁邊是控制台與纏繞的電線，室內有綠光與紅光",
    "image": "/prompt-clash-assets/orbital-cupola.jpg",
    "keywords": [
      ["太空艙","太空站","觀測艙","太空船","空間站","space station","cupola"],
      ["多扇窗","舷窗","窗戶","玻璃窗","觀景窗","window"],
      ["筆電","筆記型電腦","筆記本電腦","手提電腦","laptop"],
      ["地球","地平線","地球弧線","earth"],
      ["機械手臂","機械臂","機器手臂","robotic arm","canadarm"],
      ["控制台","控制面板","儀表板","儀表盤","操作台","按鈕","控制臺","control panel","console"],
      ["世界地圖","地圖","map"],
      ["電線","線纜","纜線","電纜","cable"],
      ["綠光","綠色光","綠色燈","green light"],
      ["紅光","紅色光","紅色燈","紅色照明","red light"]
    ]
  }
];

function normalize(text) {
  return String(text || '').normalize('NFKC').toLowerCase().trim();
}

// Negation extends through a list until punctuation or an affirmative clause.
// Fixed vocabulary cannot interpret irony, double negatives or arbitrary paraphrases.
function scorePrompt(prompt, scene) {
  const text = normalize(prompt);
  if (!text || !scene) return { score: 0, hits: [] };
  const positive = text
    .split(/[,。.!！?？;\n]|但是|不過|但|卻|而是|還有|\bbut\b/)
    .map(part => part.split(/沒有|沒見|看不到|沒看見|不含|不見|不帶|不用|不要|不需要|不是|禁止|避免|移除|去掉|排除|無|\b(?:without|not|no)\b/)[0]);
  // Consume the longest Chinese phrase first, so 露營椅 alone is just a chair.
  const covered = new Set();
  const phrases = [];
  for (const group of scene.keywords) {
    for (const word of group) {
      const w = normalize(word);
      if (!w) continue;
      if (/[^\x00-\x7F]/.test(w)) {
        phrases.push({w, group});
      } else {
        const escaped = w.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
        const pattern = new RegExp('\\b' + escaped + '(?:s|es)?\\b');
        if (positive.some(part => pattern.test(part))) covered.add(group);
      }
    }
  }
  phrases.sort((a,b) => b.w.length - a.w.length);
  for (const part of positive) {
    for (let i=0; i<part.length;) {
      const match = phrases.find(({w}) => part.startsWith(w,i));
      if (match) covered.add(match.group);
      i += match ? match.w.length : 1;
    }
  }
  const hits = scene.keywords.filter(group => covered.has(group)).map(group => group[0]);
  const score = hits.length * 100 / scene.keywords.length;
  return { score, hits };
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// URL construction is for the loopback test fixture only.
function generatedImageUrl(prompt, seedKey, template) {
  const clean = String(prompt || 'a mysterious scene').slice(0, 500);
  const seed = hashCode(seedKey + ':' + clean) % 1000000;

  if (template) {
    return template
      .replace('{prompt}', encodeURIComponent(clean))
      .replace('{seed}', String(seed));
  }
  throw new Error('Missing loopback template');
}

// A bot writes a prompt from a random subset of the scene keywords,
// so solo players still have opponents.
function botPrompt(scene, rng = Math.random) {
  const groups = shuffle(scene.keywords, rng);
  const take = 2 + Math.floor(rng() * 3); // 2..4 keyword groups
  const words = groups.slice(0, take).map((g) => g[g.length - 1]);
  const styles = ['photorealistic', 'cinematic lighting', 'ultra detailed', 'vibrant colors'];
  return words.join(', ') + ', ' + styles[Math.floor(rng() * styles.length)];
}

function shuffle(items, rng = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function shuffledDeck(rng = Math.random) { return shuffle(DECK, rng); }

module.exports = { DECK, scorePrompt, generatedImageUrl, botPrompt, shuffledDeck, hashCode, shuffle };
