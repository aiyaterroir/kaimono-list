/**
 * ランタイム設定（Supabase 本番接続設定済み）
 * ※ supabaseAnonKey は公開可能な Publishable Key（RLS で行レベル保護済み）
 * ※ GEMINI_API_KEY はここには含めず、Supabase Edge Function の Secrets に設定
 */
window.KAIMONO_CONFIG = {
  supabaseUrl: 'https://rpquhleaqtllksqkagza.supabase.co',
  supabaseAnonKey: 'sb_publishable_E_N2WthB2ysjK6GkSB4ABw_VhB7h8we',
  recipeFunctionUrl: 'https://rpquhleaqtllksqkagza.supabase.co/functions/v1/suggest-recipes'
};
