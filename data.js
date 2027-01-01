/**
 * 日本の家庭向け 定番アイテム・ジャンル初期データ + ひらがな検索用読み辞書
 * 売り場を回りやすい順（野菜 → 肉・魚 → 乳製品・卵 → パン・主食 → 調味料 → 飲み物・冷凍 → 日用品 → その他）
 */
const DEFAULT_CATEGORIES = [
  { id: 'produce', label: '野菜・果物', icon: '🥬', color: '#2F6F4E' },
  { id: 'meat_fish', label: '肉・魚', icon: '🥩', color: '#C04A3A' },
  { id: 'dairy_egg', label: '卵・乳製品・大豆', icon: '🥛', color: '#3B7EA1' },
  { id: 'staple_food', label: 'パン・麺・お米', icon: '🍚', color: '#B87A2B' },
  { id: 'seasoning', label: '調味料・乾物・缶詰', icon: '🧂', color: '#8A5A44' },
  { id: 'drink_frozen', label: '飲み物・お菓子・冷凍', icon: '☕', color: '#6E5A9E' },
  { id: 'daily', label: '日用品・消耗品', icon: '🧻', color: '#3E6B89' },
  { id: 'other', label: 'その他', icon: '📝', color: '#6B7280' }
];

const DEFAULT_STAPLES_RAW = {
  produce: [
    '玉ねぎ', 'にんじん', 'じゃがいも', 'キャベツ', 'レタス',
    'トマト', 'ミニトマト', 'きゅうり', 'もやし', '長ねぎ',
    'ほうれん草', '小松菜', 'ピーマン', 'ブロッコリー', '大根',
    '白菜', 'なす', 'しめじ', 'えのき', 'しょうが',
    'にんにく', 'バナナ', 'りんご'
  ],
  meat_fish: [
    '豚こま肉', '豚バラ肉', '鶏もも肉', '鶏むね肉', '合いびき肉',
    'ベーコン', 'ウインナー', 'ハム', '鮭', 'サバ', 'ちくわ'
  ],
  dairy_egg: [
    '卵', '牛乳', 'ヨーグルト', 'バター', 'スライスチーズ',
    'ピザ用チーズ', '豆腐', '納豆', '油揚げ', '厚揚げ'
  ],
  staple_food: [
    '食パン', 'お米', 'うどん', '焼きそば', 'パスタ',
    'そうめん', 'シリアル'
  ],
  seasoning: [
    '醤油', 'みりん', '料理酒', '砂糖', '塩',
    'マヨネーズ', 'ケチャップ', 'サラダ油', 'ごま油', 'オリーブオイル',
    '味噌', 'だしの素', 'コンソメ', '鶏ガラスープ', 'めんつゆ',
    '小麦粉', '片栗粉', 'カレールー', 'ツナ缶', '海苔'
  ],
  drink_frozen: [
    'お茶', 'コーヒー', '水', 'ジュース', 'お菓子',
    'アイス', '冷凍うどん', '冷凍野菜'
  ],
  daily: [
    'トイレットペーパー', 'ティッシュ', 'キッチンペーパー', 'ゴミ袋',
    '食品用ラップ', 'アルミホイル', 'ジッパー袋', '食器用洗剤',
    'スポンジ', '洗濯洗剤', '柔軟剤', '漂白剤',
    'ハンドソープ', 'ボディソープ', 'シャンプー', 'リンス',
    '歯磨き粉', '歯ブラシ', '綿棒', 'ウェットティッシュ'
  ],
  other: []
};

// 初期定番のひらがな読み（スペース区切りで別名・よく使う略称も併記）
const STAPLE_READINGS = {
  '玉ねぎ': 'たまねぎ ねぎ',
  '長ねぎ': 'ながねぎ ねぎ',
  'ほうれん草': 'ほうれんそう',
  '小松菜': 'こまつな',
  '大根': 'だいこん',
  '白菜': 'はくさい',
  '豚こま肉': 'ぶたこまにく ぶたにく ぶたこま',
  '豚バラ肉': 'ぶたばらにく ぶたにく ぶたばら',
  '鶏もも肉': 'とりももにく とりにく とりもも',
  '鶏むね肉': 'とりむねにく とりにく とりむね',
  '合いびき肉': 'あいびきにく ひきにく',
  '鮭': 'さけ しゃけ',
  '卵': 'たまご らん',
  '牛乳': 'ぎゅうにゅう みるく',
  'ピザ用チーズ': 'ぴざようちーず ちーず',
  '豆腐': 'とうふ',
  '納豆': 'なっとう',
  '油揚げ': 'あぶらあげ あげ',
  '厚揚げ': 'あつあげ あげ',
  '食パン': 'しょくぱん ぱん',
  'お米': 'おこめ こめ まい',
  '焼きそば': 'やきそば',
  '醤油': 'しょうゆ',
  '料理酒': 'りょうりしゅ さけ',
  '砂糖': 'さとう',
  '塩': 'しお',
  'サラダ油': 'さらだあぶら あぶら',
  'ごま油': 'ごまあぶら あぶら',
  '味噌': 'みそ',
  'だしの素': 'だしのもと だし',
  '鶏ガラスープ': 'とりがらすーぷ がらすーぷ',
  '小麦粉': 'こむぎこ',
  '片栗粉': 'かたくりこ',
  'ツナ缶': 'つなかん つな',
  '海苔': 'のり',
  'お茶': 'おちゃ ちゃ',
  '水': 'みず おみず',
  'お菓子': 'おかし かし',
  '冷凍うどん': 'れいとううどん うどん',
  '冷凍野菜': 'れいとうやさい やさい',
  'トイレットペーパー': 'といれっとぺーぱー とれぺ',
  'ゴミ袋': 'ごみぶくろ ふくろ',
  '食品用ラップ': 'しょくひんようらっぷ らっぷ',
  'ジッパー袋': 'じっぱーぶくろ じっぷろっく ふくろ',
  '食器用洗剤': 'しょっきようせんざい せんざい',
  '洗濯洗剤': 'せんたくせんざい せんざい',
  '柔軟剤': 'じゅうなんざい',
  '漂白剤': 'ひょうはくざい',
  '歯磨き粉': 'はみがきこ はみがき',
  '歯ブラシ': 'はぶらし',
  '綿棒': 'めんぼう'
};

// カスタム追加品でもよくある食材・日用品漢字をひらがな検索できるようにする補助辞書
const COMMON_KANJI_READINGS = [
  ['無調整', 'むちょうせい'],
  ['調整', 'ちょうせい'],
  ['豆乳', 'とうにゅう'],
  ['牛乳', 'ぎゅうにゅう'],
  ['牛肉', 'ぎゅうにく'],
  ['豚肉', 'ぶたにく'],
  ['鶏肉', 'とりにく'],
  ['挽肉', 'ひきにく'],
  ['ひき肉', 'ひきにく'],
  ['野菜', 'やさい'],
  ['果物', 'くだもの'],
  ['冷凍', 'れいとう'],
  ['洗剤', 'せんざい'],
  ['石鹸', 'せっけん'],
  ['猫砂', 'ねこすな'],
  ['玄米', 'げんまい'],
  ['白米', 'はくまい'],
  ['醤油', 'しょうゆ'],
  ['味噌', 'みそ'],
  ['砂糖', 'さとう'],
  ['玉子', 'たまご'],
  ['卵', 'たまご'],
  ['豆腐', 'とうふ'],
  ['納豆', 'なっとう'],
  ['大根', 'だいこん'],
  ['白菜', 'はくさい'],
  ['人参', 'にんじん'],
  ['胡瓜', 'きゅうり'],
  ['玉葱', 'たまねぎ'],
  ['長葱', 'ながねぎ'],
  ['海苔', 'のり'],
  ['鮭', 'さけ'],
  ['鯖', 'さば'],
  ['米', 'こめ'],
  ['茶', 'ちゃ'],
  ['肉', 'にく'],
  ['魚', 'さかな'],
  ['油', 'あぶら'],
  ['塩', 'しお'],
  ['水', 'みず'],
  ['酒', 'さけ'],
  ['袋', 'ふくろ'],
  ['紙', 'かみ'],
  ['粉', 'こ'],
  ['缶', 'かん'],
  ['用', 'よう']
];

function normalizeJapaneseText(text) {
  return String(text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '');
}

function buildFallbackReading(name) {
  let out = String(name || '');
  for (const [kanji, kana] of COMMON_KANJI_READINGS) {
    if (out.includes(kanji)) {
      out = out.split(kanji).join(kana);
    }
  }
  return normalizeJapaneseText(out);
}

function getStapleSearchKeys(staple) {
  const name = staple && staple.name ? staple.name : '';
  const keys = [normalizeJapaneseText(name)];

  const dictReading = STAPLE_READINGS[name];
  if (dictReading) {
    dictReading.split(/\s+/).forEach((part) => {
      if (part) keys.push(normalizeJapaneseText(part));
    });
  }

  if (staple && staple.reading) {
    keys.push(normalizeJapaneseText(staple.reading));
  }

  const fallback = buildFallbackReading(name);
  if (fallback && !keys.includes(fallback)) {
    keys.push(fallback);
  }

  return keys;
}

function matchesStapleQuery(staple, rawQuery) {
  const q = normalizeJapaneseText(rawQuery);
  if (!q) return true;
  return getStapleSearchKeys(staple).some((key) => key.includes(q));
}

function isExactStapleMatch(staple, rawQuery) {
  const q = normalizeJapaneseText(rawQuery);
  if (!q) return false;
  return getStapleSearchKeys(staple).some((key) => key === q);
}

function buildDefaultStaples() {
  const list = [];
  for (const cat of DEFAULT_CATEGORIES) {
    const names = DEFAULT_STAPLES_RAW[cat.id] || [];
    names.forEach((name, idx) => {
      list.push({
        id: `staple_${cat.id}_${idx}`,
        name,
        categoryId: cat.id,
        isCustom: false
      });
    });
  }
  return list;
}

window.KAIMONO_DATA = {
  DEFAULT_CATEGORIES,
  STAPLE_READINGS,
  normalizeJapaneseText,
  matchesStapleQuery,
  isExactStapleMatch,
  buildDefaultStaples
};
