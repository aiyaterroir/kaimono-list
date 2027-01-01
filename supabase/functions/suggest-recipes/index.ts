import "jsr:@supabase/functions-js/edge-runtime.d.ts";

// Supabase Edge Function: suggest-recipes
// Gemini API をバックエンド経由で呼び出し、構造化された献立提案 (2〜3品) を返す。
// フロントエンドに API キーを一切露出させない構成。

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

interface SuggestRequest {
  ingredients: string[];
  preferences?: string[];
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    recipes: {
      type: 'ARRAY',
      minItems: 2,
      maxItems: 3,
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING', description: '料理名（日本語）' },
          timeMinutes: { type: 'INTEGER', description: '調理時間の目安（分）' },
          usedIngredients: {
            type: 'ARRAY',
            items: { type: 'STRING' },
            description: '今回買った食材のうちこの料理で使うもの'
          },
          seasonings: {
            type: 'ARRAY',
            items: { type: 'STRING' },
            description: '家にある前提の基本調味料・油など'
          },
          steps: {
            type: 'ARRAY',
            minItems: 3,
            maxItems: 5,
            items: { type: 'STRING' },
            description: '簡単な調理手順（3〜5ステップ）'
          },
          searchKeywords: {
            type: 'STRING',
            description: '外部レシピサイト検索用の短いキーワード（例: 鶏もも肉 キャベツ 照り焼き）'
          }
        },
        required: [
          'title',
          'timeMinutes',
          'usedIngredients',
          'seasonings',
          'steps',
          'searchKeywords'
        ]
      }
    }
  },
  required: ['recipes']
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
    });
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  const primaryModel = Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash-lite';

  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'GEMINI_API_KEY がサーバーに設定されていません。Supabase Secrets に登録してください。' }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  }

  let body: SuggestRequest;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
    });
  }

  const ingredients = Array.isArray(body.ingredients)
    ? body.ingredients.map((s) => String(s).trim()).filter(Boolean).slice(0, 25)
    : [];
  const preferences = Array.isArray(body.preferences)
    ? body.preferences.map((s) => String(s).trim()).filter(Boolean).slice(0, 10)
    : [];

  if (ingredients.length === 0) {
    return new Response(JSON.stringify({ error: '食材を1つ以上選んでください。' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
    });
  }

  const prefText = preferences.length > 0 ? preferences.join('、') : '特になし（家庭で作りやすい定番料理）';
  const prompt = [
    'あなたは日本の家庭料理が得意な料理アドバイザーです。',
    '今日スーパーで買った以下の食材を中心に使い、家庭で手軽に作れるおすすめレシピを2〜3品提案してください。',
    '',
    `【今回買った食材】${ingredients.join('、')}`,
    `【希望・条件】${prefText}`,
    '',
    'ルール:',
    '- 買った食材をなるべく活かしてください（全部を1品に無理に入れなくてOK）。',
    '- 調味料は日本の家庭によくある基本調味料（醤油・みりん・酒・砂糖・塩・こしょう・マヨネーズ・ケチャップ・味噌・油・だし等）を中心に。',
    '- steps は3〜5ステップで簡潔にわかりやすく。',
    '- searchKeywords は楽天レシピ・クラシル・クックパッドで検索しやすい「主な食材＋料理名」の短いスペース区切り文字列にしてください。'
  ].join('\n');

  const candidateModels = Array.from(new Set([primaryModel, 'gemini-2.5-flash-lite', 'gemini-2.5-flash']));

  try {
    let lastError = '';
    for (const model of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA
          }
        })
      });

      if (geminiRes.status === 404) {
        lastError = `Model ${model} not found`;
        continue;
      }

      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        return new Response(
          JSON.stringify({ error: 'Gemini API request failed', status: geminiRes.status, detail: errText.slice(0, 300) }),
          { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
        );
      }

      const data = await geminiRes.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        return new Response(
          JSON.stringify({ error: 'Empty response from Gemini API' }),
          { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
        );
      }

      const parsed = JSON.parse(rawText);
      const recipes = Array.isArray(parsed.recipes) ? parsed.recipes : [];

      return new Response(
        JSON.stringify({
          recipes,
          model,
          generatedAt: new Date().toISOString()
        }),
        { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'No available Gemini model succeeded', detail: lastError }),
      { status: 502, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: 'Failed to generate recipes', detail: String(err) }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  }
});
