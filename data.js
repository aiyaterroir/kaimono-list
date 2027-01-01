/**
 * 日本の家庭向け 定番アイテム・ジャンル初期データ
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
  buildDefaultStaples
};
