// 「特集・コラム」に並べる記事（上から順に並びます）
//
// ふだんは、運営サイトの「特集・コラム」（admin/articles.html）から記事を登録・編集してください。
// そこに1つでも登録があれば、サイトにはそちらが並び、このファイルの内容は使われません。
// このファイルは、データベースにつながらないときや、まだ何も登録していないときの「準備中」の表示用です。
//
//   id        … 記事のアドレスに使う名前（英数字。例：'loop-exercise' → サイトの #article-loop-exercise）
//   category  … 記事の種類（例：'STORY'、'アワード'、'からだを動かす'。なければ ''）
//   title     … 記事のタイトル
//   lead      … ひとことの紹介（一覧のカードと記事の冒頭に出ます）
//   body      … 本文（「## 」で始まる行は小見出し。空の行で段落を分けます）
//   image     … 写真のファイル（assets/articles/ に入れて 'assets/articles/ファイル名.jpg' と書く。なければ ''）
//   link      … 記事の最後に出すボタンの行き先（https:// から始まるURL。なければ ''）
//   linkLabel … そのボタンの文字（例：'応募ページを見る'）
//   sponsor   … 協賛いただいた会社の名前（記事の最後に「協賛：〇〇」と小さく出ます。本文には会社名や商品名を書かないでください。なければ ''）
//   date      … サイトに出す日付（例：'2027-01-15'。なければ ''）
//   ready     … まだ中身ができていない記事は false（「準備中」と表示されます）
//
// ここに書いた文字は、サイトでは文字としてそのまま表示されます（HTML は使えません）。
window.CANCER_GIFT_ARTICLES = [
  {
    id: 'award-wellness-stay',
    category: 'アワード',
    title: 'Cancer Gift アワード ウェルネスステイ部門',
    lead: 'Cancer Gift アワードのウェルネスステイ部門について、ここでご紹介します。',
    body: '',
    image: '',
    link: '',
    linkLabel: '',
    sponsor: '',
    date: '',
    ready: false
  },
  {
    id: 'award-products',
    category: 'アワード',
    title: 'Cancer Gift アワード 商品部門',
    lead: 'Cancer Gift アワードの商品部門について、ここでご紹介します。',
    body: '',
    image: '',
    link: '',
    linkLabel: '',
    sponsor: '',
    date: '',
    ready: false
  },
  {
    id: 'loop-exercise',
    category: 'からだを動かす',
    title: 'ループエクササイズ',
    lead: 'ループ状のバンドを使ったエクササイズを、ここでご紹介します。',
    body: '',
    image: '',
    link: '',
    linkLabel: '',
    sponsor: '',
    date: '',
    ready: false
  }
];
