// 特集・コラムの記事ごとのページ（article/<id>/index.html）と sitemap.xml を作るスクリプト
//
// 記事は 1 つのページ（index.html の #article-〜）の中にあると、検索エンジンに別のページとして扱われません。
// そこで記事から、記事ごとに独立した住所のページを作ります。
//
// 記事の出どころはサイトと同じ決まりです：運営サイト（admin）で登録した記事が Supabase に 1 つでもあればそれを、
// なければ articles.js を使います。
//
// ふだんは GitHub Actions（.github/workflows/article-pages.yml）が 1 時間ごとに自動で実行するので、手で動かす必要はありません。
//   手で作り直す：node tools/build-articles.mjs
//   確かめるだけ（作り直しが必要なら失敗）：node tools/build-articles.mjs --check
//
// サイトの住所を変えるときは、下の SITE_URL と index.html などの https://cancergift.co/ を置きかえる（docs/SEO.md）。
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const SITE_URL = "https://cancergift.co/";
const SITE_NAME = "Cancer Gift（キャンサーギフト）";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");

// ---- 材料を読む ----
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(join(ROOT, "articles.js"), "utf8"), sandbox);
vm.runInNewContext(readFileSync(join(ROOT, "config.js"), "utf8"), sandbox);
const CONFIG = sandbox.window.MAAIQ_CONFIG || {};
const SUPABASE_URL = String(CONFIG.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = String(CONFIG.SUPABASE_ANON_KEY || "");

// 運営サイトで登録した、公開中の記事を読む（公開用のキーで読めるものだけ。秘密のキーは使わない）
// 返り値：記事の配列（0 件なら []）。通信できなかったときは null
async function fetchDbArticles() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/cg_articles?select=*&visible=eq.true&order=sort_order.asc`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 404) return []; // 記事の表がまだない
    if (!res.ok) return null;
    const rows = await res.json();
    if (!Array.isArray(rows)) return null;
    return rows.map((r) => ({
      id: r.id, category: r.category || "", title: r.title || "", lead: r.lead || "", body: r.body || "",
      image: r.image_url || "", link: r.link_url || "", linkLabel: r.link_label || "",
      sponsor: r.sponsor || "", date: r.published_on || "", ready: true,
    }));
  } catch {
    return null;
  }
}

// --local のときは Supabase を見ずに articles.js だけで作る（ネットにつながらない場所で試すとき）
const dbArticles = process.argv.includes("--local") ? [] : await fetchDbArticles();
if (dbArticles === null) {
  console.warn("Supabase から記事を読めませんでした（通信の問題）。");
  if (CHECK) { console.log("確かめるのをやめます（失敗にはしません）"); process.exit(0); }
  console.warn("いまのページはそのまま残して、終わります。");
  process.exit(0);
}
const source = dbArticles.length ? dbArticles : sandbox.window.CANCER_GIFT_ARTICLES || [];
console.log(`記事の出どころ：${dbArticles.length ? "運営サイト（Supabase）" : "articles.js"}`);
const articles = source.filter(
  (a) => a && /^[A-Za-z0-9_-]+$/.test(String(a.id || "")) && a.ready !== false && String(a.title || "").trim()
);
const indexHtml = readFileSync(join(ROOT, "index.html"), "utf8");

// ---- 文字の扱い（index.html と同じ決まり） ----
const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeUrl = (u) => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || "").trim()) ? String(u).trim() : "");
// 写真は assets/articles/ のファイルか、運営サイトから Supabase に入れたものだけ使う（index.html と同じ）
const articleImage = (p) => {
  const s = String(p || "");
  if (/^assets\/articles\/[A-Za-z0-9_.\-]+$/.test(s)) return s;
  if (SUPABASE_URL && s.startsWith(SUPABASE_URL + "/storage/v1/object/public/cg-articles/") && /^[A-Za-z0-9_.:\/\-]+$/.test(s)) return s;
  return "";
};
const isAbs = (p) => /^https:\/\//.test(p);
const imgSrc = (p, up) => escapeHtml(isAbs(p) ? p : up + p);
const absUrl = (p) => (isAbs(p) ? p : SITE_URL + p);
const articleDate = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ""));
  return m ? `${m[1]}.${m[2]}.${m[3]}` : "";
};
const isoDate = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) ? String(d).slice(0, 10) : "");
const linkifyText = (text) =>
  String(text || "")
    .split(/(https:\/\/[^\s"'<>「」（）、。]+)/)
    .map((part, n) =>
      n % 2 === 1 && safeUrl(part)
        ? `<a href="${escapeHtml(part)}" target="_blank" rel="noopener noreferrer">${escapeHtml(part)}</a>`
        : escapeHtml(part)
    )
    .join("");
const bodyLines = (a) => (Array.isArray(a.body) ? a.body.join("\n") : String(a.body || ""));
const shorten = (s, n) => {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};

function articleBodyHtml(body, up) {
  const blocks = [];
  let para = [];
  const flush = () => {
    if (para.length) blocks.push(`<p>${linkifyText(para.join("\n"))}</p>`);
    para = [];
  };
  String(body || "").replace(/\r\n?/g, "\n").split("\n").forEach((line) => {
    const ph = /^\s*\[写真\]\s*(\S+)\s*(.*)$/.exec(line);
    if (ph && articleImage(ph[1])) {
      flush();
      blocks.push(`<figure class="journal-figure"><img src="${imgSrc(articleImage(ph[1]), up)}" alt="${escapeHtml(ph[2])}" loading="lazy">${ph[2] ? `<figcaption>${escapeHtml(ph[2])}</figcaption>` : ""}</figure>`);
      return;
    }
    const h = /^\s*(?:##|＃＃)\s*(.+)$/.exec(line);
    if (h) { flush(); blocks.push(`<h2>${escapeHtml(h[1].trim())}</h2>`); return; }
    if (!line.trim()) { flush(); return; }
    para.push(line);
  });
  flush();
  return blocks.join("\n");
}

function articleMeta(a) {
  const date = articleDate(a.date);
  if (!a.category && !date) return "";
  return `<div class="journal-meta">${a.category ? `<span class="journal-cat">${escapeHtml(a.category)}</span>` : ""}${date ? `<time datetime="${isoDate(a.date)}">${escapeHtml(date)}</time>` : ""}</div>`;
}

function articleCard(a, up) {
  const img = articleImage(a.image);
  return `<a class="item-card is-link journal-card-link" href="${up}article/${a.id}/">
          <div class="item-photo journal-photo">${img ? `<img src="${imgSrc(img, up)}" alt="" loading="lazy"${/\.png$/i.test(img) ? ' class="is-cutout"' : ""}>` : "<span>Cancer Gift</span>"}</div>
          <div class="item-body">
            ${articleMeta(a)}
            <h3>${escapeHtml(a.title)}</h3>
          </div>
        </a>`;
}

// ---- index.html のヘッダーとフッターを、リンクに作りかえて使う ----
function pick(re, label) {
  const m = re.exec(indexHtml);
  if (!m) throw new Error(`index.html から ${label} が見つかりません`);
  return m[0];
}
function toLinks(html, up) {
  return html
    .replace(/<button class="nav-btn[^"]*" data-page="([a-z]+)" onclick="navigateTo\('[a-z]+'\)">([^<]*)<\/button>/g,
      (_, page, label) => `<a class="nav-btn${page === "articles" ? " active" : ""}" href="${up}${page === "top" ? "" : "#" + page}">${label}</a>`)
    .replace(/<a([^>]*) onclick="navigateTo\('([a-z]+)'\)">/g, (_, attrs, page) => `<a${attrs} href="${up}${page === "top" ? "" : "#" + page}">`)
    .replace(/\bsrc="assets\//g, `src="${up}assets/`);
}
const headerHtml = (up) => toLinks(pick(/<header>[\s\S]*?<\/header>/, "<header>"), up);
const footerHtml = (up) => toLinks(pick(/<footer>[\s\S]*?<\/footer>/, "<footer>"), up);
const fontLinks = pick(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">[\s\S]*?rel="stylesheet">/, "フォントの読み込み");

// ---- 見た目：index.html の <style> をそのまま使う ----
const styleCss =
  `/* このファイルは tools/build-articles.mjs が index.html の <style> から作ります。直接書きかえないでください。 */\n` +
  pick(/<style>([\s\S]*?)<\/style>/, "<style>").replace(/^<style>|<\/style>$/g, "").replace(/url\('assets\//g, "url('../assets/") +
  `\n/* 記事ページだけの調整（ボタンだったメニューをリンクにしたため） */\n` +
  `a.nav-btn, .footer-links a, .feature-crumb a { text-decoration: none; }\n` +
  `a.nav-btn { display: inline-block; }\n`;

// ---- 記事のページ ----
function articlePage(a) {
  const up = "../../";
  const url = `${SITE_URL}article/${a.id}/`;
  const img = articleImage(a.image);
  const imgUrl = img ? absUrl(img) : SITE_URL + "assets/cancergift-intro-poster.jpg";
  const link = safeUrl(a.link);
  const title = `${a.title}｜${SITE_NAME}`;
  const desc = shorten(a.lead || bodyLines(a).replace(/\[写真\][^\n]*|##/g, ""), 120);
  const others = articles.filter((o) => o.id !== a.id);
  const published = isoDate(a.date);
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": url + "#article",
        headline: a.title,
        description: desc,
        image: [imgUrl],
        ...(published ? { datePublished: published, dateModified: published } : {}),
        inLanguage: "ja",
        ...(a.category ? { articleSection: a.category } : {}),
        mainEntityOfPage: url,
        author: { "@type": "Organization", name: "Cancer Gift", url: SITE_URL },
        publisher: { "@type": "Organization", "@id": SITE_URL + "#organization", name: "Cancer Gift", logo: { "@type": "ImageObject", url: SITE_URL + "assets/cancer-gift-logo.png" } },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "トップ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "特集・コラム", item: SITE_URL + "#articles" },
          { "@type": "ListItem", position: 3, name: a.title, item: url },
        ],
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <!-- このファイルは tools/build-articles.mjs が articles.js から作ります。直接書きかえず、articles.js を直してから作り直してください。 -->
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${url}" />
  <meta name="theme-color" content="#84BB3F" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
  <meta property="og:locale" content="ja_JP" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${escapeHtml(a.title)}" />
  <meta property="og:description" content="${escapeHtml(desc)}" />
  <meta property="og:image" content="${escapeHtml(imgUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(a.title)}" />
  <meta name="twitter:description" content="${escapeHtml(desc)}" />
  <meta name="twitter:image" content="${escapeHtml(imgUrl)}" />
  ${published ? `<meta property="article:published_time" content="${published}" />\n  ` : ""}<script type="application/ld+json">
${JSON.stringify(ld, null, 2).replace(/</g, "\\u003c")}
  </script>
  ${fontLinks}
  <link rel="stylesheet" href="../site.css" />
</head>
<body>
  <div class="page-frame">
    ${headerHtml(up)}

    <main>
      <article class="page-view active">
        <nav class="feature-crumb" aria-label="現在の場所">
          <a href="${up}">トップ</a> ／ <a href="${up}#articles">特集・コラム</a> ／ ${escapeHtml(a.title)}
        </nav>

        ${img ? `<div class="feature-hero-photo"><img src="${imgSrc(img, up)}" alt="${escapeHtml(a.title)}"${/\.png$/i.test(img) ? ' class="is-cutout"' : ""}></div>` : ""}

        <div class="feature-head journal-head">
          ${articleMeta(a)}
          <h1>${escapeHtml(a.title)}</h1>
          <div class="section-line"></div>
          ${a.lead ? `<p class="journal-lead">${escapeHtml(a.lead)}</p>` : ""}
        </div>

        <div class="journal-body">
${articleBodyHtml(bodyLines(a), up)}
        </div>

        ${link ? `<div class="journal-link">
          <a class="btn-pill primary" href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.linkLabel || "くわしく見る")}</a>
          <p>新しいタブで開きます。</p>
        </div>` : ""}

        ${a.sponsor ? `<p class="journal-sponsor">協賛：${escapeHtml(a.sponsor)}</p>` : ""}

        ${a.hideNote ? "" : '<p class="journal-note">※ここに書かれているのは一般的な情報です。体を動かすことなど、体調に関わることは、その日の体調に合わせて無理のない範囲で行い、治療中の方や不安のある方は担当医にご相談ください。</p>'}

        ${others.length ? `<div class="section-head section-subhead">
          <span class="section-subhead-jp">ほかの記事も読む</span>
          <div class="section-line"></div>
        </div>
        <div class="feature-others">
        ${others.map((o) => articleCard(o, up)).join("\n        ")}
        </div>` : ""}

        <div class="item-cta">
          <a class="btn-pill" href="${up}#articles">特集・コラムの一覧へ</a>
        </div>
      </article>
    </main>

    ${footerHtml(up)}
  </div>
</body>
</html>
`;
}

// ---- サイトマップ ----
function sitemap() {
  const urls = [{ loc: SITE_URL, lastmod: "" }].concat(
    articles.map((a) => ({ loc: `${SITE_URL}article/${a.id}/`, lastmod: isoDate(a.date) }))
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- このファイルは tools/build-articles.mjs が作ります。サイトの住所を変えるときは、スクリプトの SITE_URL を置きかえて作り直す（docs/SEO.md） -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ""}\n  </url>`).join("\n")}
</urlset>
`;
}

// ---- 書き出す（--check のときは、ちがいがあれば失敗） ----
const outputs = new Map();
outputs.set("article/site.css", styleCss);
for (const a of articles) outputs.set(`article/${a.id}/index.html`, articlePage(a));
outputs.set("sitemap.xml", sitemap());
// サイトの一覧から、記事ごとのページがある記事だけをリンクにするための一覧
outputs.set(
  "article/pages.js",
  `// このファイルは tools/build-articles.mjs が作ります。直接書きかえないでください。\n` +
    `// 記事ごとのページ（article/<id>/）ができている記事の id。ここにない記事は、サイトの中（#article-〜）で開きます。\n` +
    `window.CANCER_GIFT_ARTICLE_PAGES = ${JSON.stringify(articles.map((a) => a.id))};\n`
);

const stale = [];
for (const [rel, content] of outputs) {
  const file = join(ROOT, rel);
  const current = existsSync(file) ? readFileSync(file, "utf8") : null;
  if (current === content) continue;
  // 見た目（site.css）は index.html の CSS が変わるたびにずれるので、確かめるだけのときは見逃す（作り直すときに追いつく）
  if (CHECK && rel === "article/site.css" && current !== null) continue;
  stale.push(rel);
  if (!CHECK) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}
// articles.js から消えた記事のページを消す
const articleDir = join(ROOT, "article");
if (existsSync(articleDir)) {
  for (const d of readdirSync(articleDir, { withFileTypes: true })) {
    if (d.isDirectory() && !outputs.has(`article/${d.name}/index.html`)) {
      stale.push(`article/${d.name}/（削除）`);
      if (!CHECK) rmSync(join(articleDir, d.name), { recursive: true });
    }
  }
}

if (CHECK) {
  if (stale.length) {
    console.error("記事のページが記事の内容と合っていません。node tools/build-articles.mjs を実行してください:");
    for (const s of stale) console.error("  - " + s);
    process.exit(1);
  }
  console.log(`✓ 記事のページ ${articles.length} 件は最新です`);
} else {
  console.log(stale.length ? `作り直しました: ${stale.join(", ")}` : "変更はありません");
}
