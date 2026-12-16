// Cancer Gift の接続設定（利用者サイト・運営サイトで共通）
// ここに書くのは公開してよいものだけです。service_role キーや secret キー、パスワードは絶対に書かないでください。
window.MAAIQ_CONFIG = {
  // よくある質問・支援メニューを全員で同じ内容にするときの Supabase（未設定ならブラウザの中だけで動くお試しモード）
  SUPABASE_URL: 'https://uiqdqtawhwihbazzwqgx.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_NffjbGjkjdyQZ7tOXvX88A_UzaFBJc_',

  // 応援ギフトのお届け先は、ふだんは上の Supabase に入ります（運営サイトで見る。docs/ORDER_MAIL.md）。
  // Supabase につながらないときだけ使う、予備の Google Apps Script の URL。空のままで大丈夫です。
  ORDER_ENDPOINT: '',

  // true にすると、受付に引き換えコード（運営サイトで発行）が必要になります
  REQUIRE_CODE: false
};
