/**
 * ハイブリッド型レシピ提案モジュール
 * A. バックエンド (Supabase Edge Function / 検証サーバー) 経由で Gemini API を呼び出す
 * B. 外部レシピサイト（楽天レシピ・クラシル・クックパッド・YouTube・Google）検索リンクを生成
 *    ※ API エラー・オフライン時でも外部検索リンクはそのまま使えるフォールバック設計
 */
(() => {
  // 食品・食材ジャンルのみ自動抽出対象（daily=日用品・消耗品、other=その他は除外）
  const FOOD_CATEGORY_IDS = new Set([
    'produce',
    'meat_fish',
    'dairy_egg',
    'staple_food',
    'seasoning',
    'drink_frozen'
  ]);

  const PREFERENCE_OPTIONS = [
    '子どもも食べやすい',
    '15分時短',
    'あと1品',
    'フライパン1つ',
    'ボリューム満点',
    'お弁当にも'
  ];

  function isFoodCategory(categoryId) {
    return FOOD_CATEGORY_IDS.has(categoryId);
  }

  function extractTodayFoodIngredients(shoppingItems, purchaseLogs, todayStr) {
    const seen = new Set();
    const result = [];

    const addIfFood = (name, categoryId) => {
      const cleanName = String(name || '').trim();
      if (!cleanName || !isFoodCategory(categoryId)) return;
      if (seen.has(cleanName)) return;
      seen.add(cleanName);
      result.push({ name: cleanName, categoryId });
    };

    // 1. 現在「カゴに入れた（bought）」に入っている食品
    (shoppingItems || []).forEach((item) => {
      if (item.status === 'bought') {
        addIfFood(item.name, item.categoryId);
      }
    });

    // 2. 当日に買い物終了でクリアされた食品履歴
    (purchaseLogs || []).forEach((log) => {
      if (log.purchasedDate === todayStr) {
        addIfFood(log.name, log.categoryId);
      }
    });

    return result;
  }

  function buildExternalSearchLinks(rawKeyword) {
    const keyword = String(rawKeyword || '').trim();
    if (!keyword) return [];
    const encoded = encodeURIComponent(keyword);
    const encodedWithRecipe = encodeURIComponent(`${keyword} レシピ`);

    return [
      {
        id: 'rakuten',
        label: '楽天レシピ',
        url: `https://recipe.rakuten.co.jp/search/${encoded}/`,
        className: 'ext-link-rakuten'
      },
      {
        id: 'kurashiru',
        label: 'クラシル',
        url: `https://www.kurashiru.com/search?query=${encoded}`,
        className: 'ext-link-kurashiru'
      },
      {
        id: 'cookpad',
        label: 'クックパッド',
        url: `https://cookpad.com/jp/search/${encoded}`,
        className: 'ext-link-cookpad'
      },
      {
        id: 'youtube',
        label: 'YouTube動画',
        url: `https://www.youtube.com/results?search_query=${encodedWithRecipe}`,
        className: 'ext-link-youtube'
      },
      {
        id: 'google',
        label: 'Google検索',
        url: `https://www.google.com/search?q=${encodedWithRecipe}`,
        className: 'ext-link-google'
      }
    ];
  }

  function resolveRecipeEndpoint() {
    const cfg = window.KAIMONO_CONFIG || {};
    if (cfg.recipeFunctionUrl) {
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.supabaseAnonKey) headers.apikey = cfg.supabaseAnonKey;
      return { url: cfg.recipeFunctionUrl, headers };
    }
    if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
      const base = cfg.supabaseUrl.replace(/\/+$/, '');
      return {
        url: `${base}/functions/v1/suggest-recipes`,
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.supabaseAnonKey
        }
      };
    }
    if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
      return { url: '/api/suggest-recipes', headers: { 'Content-Type': 'application/json' } };
    }
    return null;
  }

  async function fetchRecipeSuggestions({ ingredients, preferences }) {
    if (!navigator.onLine) {
      throw new Error('オフラインのためAI提案を利用できません。下の外部レシピ検索リンクはそのまま使えます。');
    }

    const endpoint = resolveRecipeEndpoint();
    if (!endpoint) {
      throw new Error('AI提案バックエンド（Supabase Edge Function）が未接続です。下の外部レシピ検索リンクからすぐ検索できます。');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);

    try {
      const res = await fetch(endpoint.url, {
        method: 'POST',
        headers: endpoint.headers,
        body: JSON.stringify({ ingredients, preferences }),
        signal: controller.signal
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `レシピ提案APIエラー (HTTP ${res.status})`);
      }

      if (!Array.isArray(data.recipes) || data.recipes.length === 0) {
        throw new Error('レシピ案を取得できませんでした。下の外部レシピ検索リンクをお試しください。');
      }

      return {
        recipes: data.recipes,
        model: data.model || 'gemini-3.5-flash-lite',
        generatedAt: data.generatedAt || new Date().toISOString()
      };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('AI提案がタイムアウトしました。下の外部レシピ検索リンクをご利用ください。');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  window.KAIMONO_RECIPES = {
    FOOD_CATEGORY_IDS,
    PREFERENCE_OPTIONS,
    isFoodCategory,
    extractTodayFoodIngredients,
    buildExternalSearchLinks,
    fetchRecipeSuggestions
  };
})();
