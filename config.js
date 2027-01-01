/**
 * ランタイム設定
 * Supabase プロジェクトをデプロイ後、supabaseUrl / supabaseAnonKey を設定すると
 * 自動的に Supabase (PostgreSQL + Realtime + Anonymous Auth) および Edge Function に接続します。
 * 未設定時はローカルキャッシュ + 同一オリジン/ローカル検証サーバー同期で安全に動作します。
 *
 * ※ GEMINI_API_KEY は絶対にここへ書かないこと（Supabase Edge Function の Secrets に設定）
 */
window.KAIMONO_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  recipeFunctionUrl: ''
};
