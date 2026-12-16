// MAAIQ がん特化版の接続設定（利用者・人事・運営の3つのサイトで共通）
// がん版専用の Supabase プロジェクトを作ったら、その URL と公開してよいキー（publishable キー／anon キー）をここに書きます。
// まだ設定していないので、いまはブラウザの中だけで動く「お試しモード」です（元の MAAIQ のデータには一切つながりません）。
// service_role キーや secret キーは絶対に書かないでください。
window.MAAIQ_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: 'YOUR_SUPABASE_ANON_KEY'
};
