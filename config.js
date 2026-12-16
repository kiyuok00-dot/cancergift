// Cancer Gift の接続設定（利用者サイト・運営サイトで共通）
// ここに書くのは公開してよいものだけです。service_role キーや secret キー、パスワードは絶対に書かないでください。
window.MAAIQ_CONFIG = {
  // よくある質問・支援メニューを全員で同じ内容にするときの Supabase（未設定ならブラウザの中だけで動くお試しモード）
  SUPABASE_URL: 'https://uiqdqtawhwihbazzwqgx.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_NffjbGjkjdyQZ7tOXvX88A_UzaFBJc_', // gitleaks:allow（公開してよい publishable キー）

  // 応援ギフトのお届け先のメールを送る Google Apps Script の URL（docs/ORDER_MAIL.md の手順で作ります）
  // 例：'https://script.google.com/macros/s/XXXXXXXX/exec'。空のあいだは、受付の流れを試すだけで、どこにも送られません。
  ORDER_ENDPOINT: '',

  // true にすると、受付に引き換えコード（運営サイトで発行）が必要になります
  REQUIRE_CODE: false
};
