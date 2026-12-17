'use strict';

// Target scenes. Keywords are synonym groups: hitting any word in a group
// counts once, so writing the same idea in Chinese and English does not
// double-count. Keywords stay hidden from players until scoring.
const DECK = [
  {
    "id": "taipei-after-rain",
    "title": "雨後臺北夜市",
    "image": "/prompt-clash-assets/taipei-after-rain.jpg",
    "keywords": [
      [
        "雨",
        "rain",
        "wet"
      ],
      [
        "夜市",
        "night market",
        "food stall"
      ],
      [
        "反光",
        "reflection",
        "puddles"
      ],
      [
        "桌椅",
        "outdoor seating",
        "chairs"
      ],
      [
        "窄巷",
        "alley",
        "perspective"
      ]
    ]
  },
  {
    "id": "venice-dusk",
    "title": "威尼斯暮色運河",
    "image": "/prompt-clash-assets/venice-dusk.jpg",
    "keywords": [
      [
        "運河",
        "canal"
      ],
      [
        "黃昏",
        "dusk",
        "twilight"
      ],
      [
        "船",
        "gondola",
        "boat"
      ],
      [
        "兩側房子",
        "buildings",
        "facades"
      ],
      [
        "倒影",
        "reflections",
        "water"
      ]
    ]
  },
  {
    "id": "alaska-camp",
    "title": "阿拉斯加湖畔營地",
    "image": "/prompt-clash-assets/alaska-camp.jpg",
    "keywords": [
      [
        "營地",
        "campsite",
        "camp"
      ],
      [
        "湖",
        "lake"
      ],
      [
        "椅子",
        "chairs"
      ],
      [
        "森林",
        "forest",
        "woods"
      ],
      [
        "皮艇",
        "kayak",
        "paddle"
      ]
    ]
  },
  {
    "id": "dublin-library",
    "title": "都柏林長廊圖書館",
    "image": "/prompt-clash-assets/dublin-library.jpg",
    "keywords": [
      [
        "圖書館",
        "library"
      ],
      [
        "書架",
        "bookshelves",
        "shelves"
      ],
      [
        "長廊",
        "aisle",
        "corridor"
      ],
      [
        "雕像",
        "busts",
        "statues"
      ],
      [
        "拱頂",
        "vaulted",
        "ceiling"
      ]
    ]
  },
  {
    "id": "orbital-cupola",
    "title": "太空站觀測艙",
    "image": "/prompt-clash-assets/orbital-cupola.jpg",
    "keywords": [
      [
        "太空艙",
        "space station",
        "cupola"
      ],
      [
        "多扇窗",
        "windows"
      ],
      [
        "筆電",
        "laptop"
      ],
      [
        "地球",
        "earth"
      ],
      [
        "機械手臂",
        "robotic arm",
        "canadarm"
      ]
    ]
  }
];

function normalize(text) {
  return String(text || '').normalize('NFKC').toLowerCase().trim();
}

// Returns { score: 0..100, hits: [matched group first-words] }
function scorePrompt(prompt, scene) {
  const text = normalize(prompt);
  if (!text || !scene) return { score: 0, hits: [] };
  const hits = [];
  for (const group of scene.keywords) {
    if (group.some((word) => {
      const w = normalize(word);
      if (/[^\x00-\x7F]/.test(w)) return text.includes(w);
      const escaped = w.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
      return new RegExp('\\b' + escaped + '(?:s|es)?\\b', 'i').test(text);
    })) hits.push(group[0]);
  }
  const score = Math.round((hits.length / scene.keywords.length) * 100);
  return { score, hits };
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// Image generation provider. Default: Pollinations (free, no API key).
// Override with IMAGE_URL_TEMPLATE containing {prompt} and {seed}.
function generatedImageUrl(prompt, seedKey) {
  const clean = String(prompt || 'a mysterious scene').slice(0, 500);
  const seed = hashCode(seedKey + ':' + clean) % 1000000;
  const template = process.env.IMAGE_URL_TEMPLATE;
  if (template) {
    return template
      .replace('{prompt}', encodeURIComponent(clean))
      .replace('{seed}', String(seed));
  }
  const full = clean + ', detailed, high quality, vivid';
  if(process.env.POLLINATIONS_API_KEY){
    return 'https://gen.pollinations.ai/image/'+encodeURIComponent(full)+'?width=768&height=768&seed='+seed+'&model='+encodeURIComponent(process.env.POLLINATIONS_IMAGE_MODEL||'flux');
  }
  return 'https://image.pollinations.ai/prompt/' + encodeURIComponent(full) +
    '?width=768&height=768&seed=' + seed + '&nologo=true&model=flux';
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
