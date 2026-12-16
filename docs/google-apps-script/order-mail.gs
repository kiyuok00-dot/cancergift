/**
 * Cancer Gift 応援ギフトのお届け先を受け取り、運営にメールで知らせるスクリプト
 *
 * 利用者サイトの「応援ギフト」ページから、受付番号・お名前・ふりがな・郵便番号・ご住所・
 * 電話番号・メールアドレス・配達のご希望が届きます（病名や診断書などは届きません）。
 *
 * 1. 運営（NOTIFY_TO）にお届け先のメールを送る
 * 2. このスプレッドシートの「お届け先」シートに1行ずつ残す（発送の管理用）
 * 3. 入力した方に、受付の控えメールを送る
 *
 * 「運営について」ページのお問い合わせフォーム（type: 'contact'）も、このスクリプトで受け取ります。
 * 運営にメールで知らせ、「お問い合わせ」シートに残します（メールに返信すると、お問い合わせした方に届きます）。
 *
 * 受け取るメールアドレスはこのファイルに書かず、
 * Apps Script の「プロジェクトの設定 → スクリプト プロパティ」に NOTIFY_TO として保存してください。
 */

const SHEET_NAME = 'お届け先';
const HEADER = ['受付日時', '受付番号', 'お名前', 'ふりがな', '郵便番号', 'ご住所', '電話番号', 'メールアドレス', '配達のご希望', '引き換えコード', '同じ方の受付（確認用）', '発送状況'];
const LIMITS = { name: 60, kana: 60, postal: 8, address: 200, phone: 20, email: 120, note: 300, order_no: 20, code: 20 };

function doPost(e) {
  const to = PropertiesService.getScriptProperties().getProperty('NOTIFY_TO');
  if (!to) return reply_({ ok: false });

  let o;
  try {
    o = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_({ ok: false });
  }
  if (o && o.type === 'contact') return handleContact_(o, to);

  const v = {};
  Object.keys(LIMITS).forEach(k => { v[k] = clean_(o[k], LIMITS[k]); });
  if (!v.name || !/^\d{3}-\d{4}$/.test(v.postal) || !v.address || !/^[0-9+\-() ]{10,20}$/.test(v.phone)
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) || !/^M\d{8}-\d{4}$/.test(v.order_no)) {
    return reply_({ ok: false });
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let duplicate = '';
  try {
    const sheet = getSheet_();
    const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADER.length).getValues() : [];
    // 同じ受付番号は二重に記録しない（「もう一度送る」を押したときなど）
    if (rows.some(r => r[1] === v.order_no)) return reply_({ ok: true });
    // 1名につき1回のための確認：電話番号・メールアドレス・住所が同じ受付があれば知らせる
    const digits = s => String(s).replace(/[^0-9]/g, '');
    const same = rows.filter(r => digits(r[6]) === digits(v.phone) || String(r[7]).toLowerCase() === v.email.toLowerCase() || String(r[5]) === v.address);
    duplicate = same.length ? `あり（${same.map(r => r[1]).join('、')}）` : '';
    sheet.appendRow([
      Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm'),
      v.order_no, v.name, v.kana, v.postal, v.address, sheetText_(v.phone), v.email, v.note, v.code, duplicate, '未発送'
    ]);
  } finally {
    lock.releaseLock();
  }

  const body = [
    '応援ギフトのお届け先が届きました。',
    '',
    `受付番号：${v.order_no}`,
    `お名前：${v.name}${v.kana ? `（${v.kana}）` : ''}`,
    `郵便番号：${v.postal}`,
    `ご住所：${v.address}`,
    `電話番号：${v.phone}`,
    `メールアドレス：${v.email}`,
    `配達のご希望：${v.note || 'なし'}`,
    v.code ? `引き換えコード：${v.code}` : '',
    duplicate ? `\n※ 同じ電話番号・メールアドレス・住所の受付がすでにあります：${duplicate}` : '',
    '',
    '一覧はスプレッドシートの「お届け先」シートで確認できます。'
  ].filter(line => line !== '').join('\n');
  MailApp.sendEmail({ to: to, subject: `【Cancer Gift】応援ギフトのお届け先 ${v.order_no}`, body: body });

  MailApp.sendEmail({
    to: v.email,
    subject: '【Cancer Gift】応援ギフトのお届け先を受け付けました',
    body: [
      `${v.name} さま`,
      '',
      'Cancer Gift です。お届け先を教えていただき、ありがとうございます。',
      '次の内容で受け付けました。応援メッセージとともにギフトをお届けします。発送の準備ができましたら、あらためてご案内いたします。',
      '',
      `受付番号：${v.order_no}`,
      `お届け先：〒${v.postal} ${v.address}`,
      '',
      '応援ギフトの中身は、その時々に選んだ品物をお届けします。',
      'お心当たりのない場合は、このメールに返信してお知らせください。',
      '',
      'Cancer Gift'
    ].join('\n'),
    replyTo: to,
    name: 'Cancer Gift'
  });

  return reply_({ ok: true });
}

// 「運営について」ページのお問い合わせフォームから届いたもの
const CONTACT_SHEET_NAME = 'お問い合わせ';
const CONTACT_HEADER = ['受付日時', 'お名前', 'メールアドレス', 'お問い合わせの内容', '対応状況'];

function handleContact_(o, to) {
  const name = clean_(o.name, 60);
  const email = clean_(o.email, 120);
  // 内容は改行を残す（ほかの制御文字だけ取り除く）
  const message = String(o.message == null ? '' : o.message).replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim().slice(0, 1500);
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply_({ ok: false });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(CONTACT_SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(CONTACT_SHEET_NAME);
      sheet.appendRow(CONTACT_HEADER);
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([
      Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm'),
      sheetText_(name), sheetText_(email), sheetText_(message), '未対応'
    ]);
  } finally {
    lock.releaseLock();
  }

  MailApp.sendEmail({
    to: to,
    subject: `【Cancer Gift】お問い合わせ（${name} さま）`,
    body: [
      'サイトのお問い合わせフォームから届きました。',
      'このメールに返信すると、お問い合わせした方に届きます。',
      '',
      `お名前：${name}`,
      `メールアドレス：${email}`,
      '',
      '【お問い合わせの内容】',
      message,
      '',
      '一覧はスプレッドシートの「お問い合わせ」シートで確認できます。'
    ].join('\n'),
    replyTo: email,
    name: 'Cancer Gift お問い合わせフォーム'
  });

  return reply_({ ok: true });
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADER);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function clean_(value, max) {
  return String(value == null ? '' : value).replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
}

// スプレッドシートで「=」などから始まる文字が式として動かないようにする
function sheetText_(value) {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
