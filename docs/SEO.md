# 検索対策（SEO）のメモ

## このサイトに入っている設定

| 設定 | 場所 | 役割 |
| --- | --- | --- |
| ページの題名と説明文 | `index.html` の `<title>` と `meta name="description"` | 検索結果に出る見出しと説明 |
| SNS カード（OGP / X） | `index.html` の `og:` `twitter:` | LINE や X に貼ったときの写真と文 |
| 正式な住所（canonical） | `index.html` の `link rel="canonical"` | 「このサイトの本当の住所は cancergift.co」と伝える |
| 構造化データ | `index.html` の `application/ld+json` | 「Cancer Gift という団体のサイト」と伝える |
| ページ一覧 | `sitemap.xml` | 検索エンジンに知らせるページ |
| 見てよい範囲 | `robots.txt` | 検索エンジンへのお願い |
| 検索に出さない | `admin/*.html` の `noindex` | 運営サイトは検索に出さない（消さないこと） |

ページを切りかえると、ブラウザのタブの題名も「特集・コラム｜Cancer Gift（キャンサーギフト）」のように変わります。

## サイトの住所を変えるとき

設定はすべて `https://cancergift.co/` を前提に書いています。別の住所にするときは、
`index.html`・`sitemap.xml`・`robots.txt` の中の `https://cancergift.co/` をまとめて置きかえてください。

`robots.txt` と `sitemap.xml` は、サイトが cancergift.co のような独自の住所で公開されてから働きます
（今の `kiyuok00-dot.github.io/cancergift/` の住所では、検索エンジンは読みにいきません）。

## 持ち主がすること（Google Search Console）

cancergift.co への切りかえが終わったら、次の順に進めてください。

1. https://search.google.com/search-console を開き、Google アカウントでログインする
2. 「プロパティを追加」で「ドメイン」を選び、`cancergift.co` と入力する
3. 表示される「TXT レコード」を、ドメインを管理している会社の DNS 設定に追加する（確認できるまで数時間かかることがあります）
4. 左のメニューの「サイトマップ」で `sitemap.xml` と入力して送信する
5. 「URL 検査」に `https://cancergift.co/` を入れて「インデックス登録をリクエスト」を押す

あわせて、Bing Webmaster Tools（https://www.bing.com/webmasters）でも Search Console から読み込んで登録できます。

## 知っておいてほしいこと

- どんな設定をしても「必ず検索の上位に出る」ことはありません。設定は「見つけてもらいやすくする土台」です。
- 順位にいちばん効くのは、読む人の役に立つ記事が増えることと、ほかのサイトから紹介（リンク）されることです。
  特集・コラムを少しずつ増やす、協賛会社さまや関係団体のサイトからリンクしてもらう、SNS で紹介する、などが効果的です。
- 今は特集・コラムの記事も、すべて 1 つのページ（`#article-〜` の住所）の中にあります。
  Google は `#` から後ろを別のページとして扱わないため、記事ごとに検索結果に出ることはまだありません。
  記事ごとに検索に出したいときは、「記事ごとに独立した住所をつくる」作業を別に行います。
