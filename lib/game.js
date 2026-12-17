'use strict';

// Target scenes. Keywords are synonym groups: hitting any word in a group
// counts once, so writing the same idea in Chinese and English does not
// double-count. Keywords stay hidden from players until scoring.
const DECK = [
  { id: 'cat-window', title: '窗邊的貓', image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=900&q=80&auto=format&fit=crop',
    keywords: [['貓', 'cat', 'kitten'], ['特寫', 'close-up', 'closeup', 'portrait'], ['眼睛', 'eyes'], ['室內', 'indoor'], ['毛', 'fur', 'fluffy']] },
  { id: 'happy-dog', title: '開心的狗', image: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=900&q=80&auto=format&fit=crop',
    keywords: [['狗', 'dog', 'puppy'], ['笑', 'smile', 'happy', 'joyful'], ['舌頭', 'tongue'], ['戶外', 'outdoor'], ['陽光', 'sunny', 'sunlight']] },
  { id: 'mountain', title: '高山', image: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=900&q=80&auto=format&fit=crop',
    keywords: [['山', 'mountain', 'peak'], ['雪', 'snow', 'snowy'], ['天空', 'sky'], ['風景', 'landscape'], ['雲', 'clouds']] },
  { id: 'coffee', title: '咖啡時光', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&q=80&auto=format&fit=crop',
    keywords: [['咖啡', 'coffee'], ['杯', 'cup', 'mug'], ['咖啡豆', 'beans'], ['桌', 'table', 'wooden'], ['早晨', 'morning', 'breakfast']] },
  { id: 'starry-mountain', title: '星空下的山', image: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=900&q=80&auto=format&fit=crop',
    keywords: [['星空', 'stars', 'starry', 'milky way'], ['夜', 'night'], ['山', 'mountain'], ['雪', 'snow'], ['銀河', 'galaxy']] },
  { id: 'beach', title: '海灘', image: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900&q=80&auto=format&fit=crop',
    keywords: [['海灘', 'beach'], ['海', 'ocean', 'sea'], ['沙', 'sand'], ['藍天', 'blue sky'], ['夏天', 'summer', 'tropical']] },
  { id: 'forest', title: '森林', image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=900&q=80&auto=format&fit=crop',
    keywords: [['森林', 'forest'], ['樹', 'trees'], ['綠', 'green'], ['霧', 'fog', 'mist'], ['陽光', 'sunlight', 'rays']] },
  { id: 'tokyo', title: '東京街頭', image: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=900&q=80&auto=format&fit=crop',
    keywords: [['東京', 'tokyo'], ['城市', 'city', 'urban'], ['街', 'street'], ['霓虹', 'neon', 'signs'], ['夜', 'night', 'evening']] },
  { id: 'waterfall', title: '瀑布', image: 'https://images.unsplash.com/photo-1433086966358-54859d0ed716?w=900&q=80&auto=format&fit=crop',
    keywords: [['瀑布', 'waterfall'], ['橋', 'bridge'], ['河', 'river', 'stream'], ['森林', 'forest'], ['岩石', 'rocks']] },
  { id: 'sunrise-hills', title: '日出山丘', image: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=900&q=80&auto=format&fit=crop',
    keywords: [['日出', 'sunrise', 'dawn'], ['山丘', 'hills'], ['霧', 'fog', 'mist'], ['金色', 'golden'], ['風景', 'landscape']] },
  { id: 'valley', title: '山谷陽光', image: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=900&q=80&auto=format&fit=crop',
    keywords: [['山谷', 'valley'], ['山', 'mountain'], ['陽光', 'sunlight', 'sunbeam'], ['草原', 'meadow', 'grass'], ['天空', 'sky']] },
  { id: 'lake-mountain', title: '湖與山', image: 'https://images.unsplash.com/photo-1493246507139-91e8fad9978e?w=900&q=80&auto=format&fit=crop',
    keywords: [['湖', 'lake'], ['山', 'mountain'], ['倒影', 'reflection'], ['藍', 'blue'], ['風景', 'landscape', 'scenery']] },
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

// entries: [{ playerId, promptScore, votes }] -> adds roundPoints + winner flag
function settleRound(entries) {
  const settled = entries.map((e) => ({
    ...e,
    roundPoints: e.promptScore + e.votes * 100,
    winner: false,
  }));
  if (settled.length) {
    const best = Math.max(...settled.map((e) => e.roundPoints));
    for (const e of settled) if (e.roundPoints === best && best > 0) e.winner = true;
  }
  return settled.sort((a, b) => b.roundPoints - a.roundPoints);
}

module.exports = { DECK, scorePrompt, generatedImageUrl, botPrompt, shuffledDeck, settleRound, hashCode, shuffle };
