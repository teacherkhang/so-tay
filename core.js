// Phần tính toán thuần, không đụng giao diện. Kiểm tra: node test.cjs
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const add = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
const wd = s => pd(s).getDay();
const monday = s => add(s, -((wd(s) + 6) % 7));
const diff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
const addMonths = (s, n) => {
  const d = pd(s), t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  t.setDate(Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
  return iso(t);
};
const DOW = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const DS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const dm = s => s.slice(8) + '/' + s.slice(5, 7);
const dmy = s => dm(s) + '/' + s.slice(0, 4);
const vnd = n => Math.round(n).toLocaleString('vi-VN') + 'đ';
const short = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '').replace('.', ',') + 'tr' : Math.round(n / 1e3) + 'k';

// "ăn trưa 85k" → {amt:85000, note:'ăn trưa'}; hiểu k, nghìn, tr, triệu, 2tr5, 100.000
function parseQuick(text) {
  const re = /(\d[\d.,]*)\s*(nghìn|ngàn|triệu|tr|k)?(\d)?(?:đ|vnđ|vnd)?(?![\p{L}\d])/giu;
  let best = null;
  for (const m of text.matchAll(re)) {
    const raw = m[1].replace(/[.,]+$/, ''), u = (m[2] || '').toLowerCase();
    const grouped = /^\d{1,3}([.,]\d{3})+$/.test(raw);
    let v = u && !grouped ? parseFloat(raw.replace(',', '.')) : Number(raw.replace(/[.,]/g, ''));
    if (u && m[3]) v += Number(m[3]) / 10;
    v *= /^tr/.test(u) ? 1e6 : u ? 1e3 : 1;
    if (!best || (u && !best.u) || (!!u === !!best.u && v > best.amt)) best = { amt: Math.round(v), u, s: m[0] };
  }
  if (!best || !best.amt || (!best.u && best.amt < 1000)) return null;
  return { amt: best.amt, note: text.replace(best.s, ' ').replace(/\s+/g, ' ').trim() };
}
const CHI = ['Ăn uống', 'Quần áo', 'Phí giao lưu', 'Y tế', 'Giáo dục', 'Đi lại', 'Phí liên lạc', 'Tiền cho ba mẹ', 'Love', 'Dâng hiến', 'Du lịch', 'Học Thạc', 'GYM', 'AI', 'Đá banh'];
const THU = ['Tiền lương', 'Tiền dạy lớp riêng', 'Tiền thưởng', 'Thu nhập phụ', 'Đầu tư', 'Thu nhập tạm thời'];
const KW = [
  ['Ăn uống', /ăn|uống|cơm|phở|bún|cà phê|cafe|trà|nước/i], ['Đi lại', /xăng|grab|xe|taxi|gửi xe/i],
  ['AI', /claude|chatgpt|gpt|\bAI\b|elevenlabs|canva/i], ['GYM', /gym|tập/i], ['Phí liên lạc', /4g|5g|điện thoại|wifi|internet/i],
  ['Tiền cho ba mẹ', /ba mẹ|bố mẹ|\bmẹ\b|\bba\b/i], ['Học Thạc', /thạc|học phí|k37/i], ['Dâng hiến', /dâng/i],
  ['Du lịch', /du lịch|vé máy bay|khách sạn/i], ['Quần áo', /áo|quần|giày/i], ['Đá banh', /đá banh|sân bóng|bóng đá/i],
  ['Y tế', /thuốc|khám|bệnh|nha khoa|bác sĩ/i], ['Phí giao lưu', /giao lưu|nhậu|sinh nhật|phim|vé/i], ['Giáo dục', /sách|khóa học/i]];
const guessCat = note => (KW.find(([, re]) => re.test(note)) || [''])[0];

const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const PART = { S: ['07:30', '11:30'], C: ['13:30', '17:30'] };

// Mọi việc có giờ trong một ngày: lớp dạy, buổi bù, học thạc sĩ, ngày thi
function eventsOn(date, { classes = [], extra = [], att = [], study = [] }) {
  const out = [], mark = Object.fromEntries(att.filter(a => a.date === date).map(a => [a.id, a.st]));
  for (const c of classes) if (!c.off && (!c.from || c.from <= date) && (!c.to || date <= c.to))
    c.slots.forEach((s, i) => { if (s.d === wd(date)) { const id = `${date}_${c.id}_${i}`; out.push({ id, k: 'day', cid: c.id, t: s.who || c.name, s: s.s, e: s.e, st: mark[id] || '' }); } });
  for (const x of extra) if (x.date === date) {
    const c = classes.find(c => c.id === x.cid), id = `${date}_${x.cid}_x${x.id}`;
    out.push({ id, k: 'day', bu: x.id, cid: x.cid, t: (c ? c.name : 'Lớp cũ') + ' (bù)', s: x.s, e: x.e, st: mark[id] || '' });
  }
  for (const u of study) if ((u.dates || []).includes(date)) {
    const [s, e] = u.kind === 'exam' ? ['07:30', '17:30'] : PART[u.part];
    out.push({ id: date + '_' + u.id, k: u.kind === 'exam' ? 'thi' : 'hoc', t: u.name, s, e, room: u.room || '', st: '' });
  }
  return out.sort((a, b) => mins(a.s) - mins(b.s));
}
const clash = ev => {
  const l = ev.filter(e => e.st !== 'vang' && e.st !== 'nghi'), r = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++)
    if (mins(l[i].s) < mins(l[j].e) && mins(l[j].s) < mins(l[i].e)) r.push([l[i], l[j]]);
  return r;
};
const rate = c => c.fee / c.per;
// Giá và cách tính được lưu lúc điểm danh, nên sửa lớp không làm sai tháng cũ.
// Trọn tháng: có ít nhất một buổi "Có" thì tính đủ học phí một lần, ghi vào ngày dạy đầu tiên của tháng.
// Đổi cách tính giữa tháng: cả tháng theo buổi được chấm "Có" gần nhất.
function salaryRows(att) {
  const g = {};
  for (const a of att) if (a.st === 'co') (g[a.cid + a.date.slice(0, 7)] ||= []).push(a);
  return Object.values(g).flatMap(l => {
    l.sort((a, b) => a.date.localeCompare(b.date));
    const row = (a, amt, note) => ({ id: a.id, cid: a.cid, name: a.name, date: a.date, type: 'thu', cat: 'Tiền dạy lớp riêng', amt, note, auto: true }), z = l.at(-1);
    return z.pay === 'thang' ? [row(l[0], z.fee, `${z.name}, trọn tháng ${+z.date.slice(5, 7)}`)] : l.map(a => row(a, a.rate, a.name));
  });
}

// Sổ học phí từng lớp: phải thu (từ điểm danh), đã thu, còn nợ. Âm nghĩa là thu trước. Bỏ month để cộng mọi tháng.
function feeRows(att, pays, month) {
  const g = {}, out = {}, at = (cid, m, name) => g[m + cid] ||= { cid, m, name, due: 0, paid: 0 };
  for (const r of salaryRows(att)) at(r.cid, r.date.slice(0, 7), r.name).due += r.amt;
  for (const p of pays) at(p.cid, p.month, p.name).paid += p.amt;
  for (const x of Object.values(g)) if (!month || x.m === month) {
    const o = out[x.cid] ||= { cid: x.cid, name: x.name, due: 0, paid: 0, left: 0 };
    o.due += Math.round(x.due); o.paid += x.paid; o.left = o.due - o.paid;
  }
  return Object.values(out);
}

function range(p, a) {
  const y = a.slice(0, 4), m = a.slice(0, 7);
  if (p === 'ngay') return { from: a, to: a, label: `${DOW[wd(a)]}, ${dmy(a)}`, prev: add(a, -1), next: add(a, 1) };
  if (p === 'tuan') { const f = monday(a); return { from: f, to: add(f, 6), label: `Tuần ${dm(f)} – ${dmy(add(f, 6))}`, prev: add(a, -7), next: add(a, 7) }; }
  if (p === 'thang') return { from: m + '-01', to: add(addMonths(m + '-01', 1), -1), label: `Tháng ${m.slice(5)}/${y}`, prev: addMonths(m + '-01', -1), next: addMonths(m + '-01', 1) };
  return { from: y + '-01-01', to: y + '-12-31', label: `Năm ${y}`, prev: (y - 1) + '-01-01', next: (+y + 1) + '-01-01' };
}
// base.months = số tổng từng tháng lấy từ app cũ. Ở tháng đó chỉ cộng thêm khoản ghi từ ngày chốt asOf, để không tính trùng
function totals(rows, p, a, base) {
  const r = range(p, a), B = p === 'nam' || p === 'thang' ? base?.months || {} : {};
  const old = Object.entries(B).filter(([m]) => m + '-01' >= r.from && m + '-01' <= r.to);
  const list = rows.filter(t => t.date >= r.from && t.date <= r.to && !(B[t.date.slice(0, 7)] && t.date < base.asOf));
  const cat = {}; let thu = 0, chi = 0;
  const pay = (k, v) => { chi += v; cat[k] = (cat[k] || 0) + v; };
  for (const [, m] of old) { thu += m.thu; for (const [k, v] of Object.entries(m.cats)) pay(k, v); }
  for (const t of list) if (t.type === 'thu') thu += t.amt; else pay(t.cat, t.amt);
  return { ...r, list, thu, chi, con: thu - chi, cat, old };
}
const perMonth = s => s.price / ({ thang: 1, quy: 3, nam: 12 })[s.cycle];
const nextPay = s => addMonths(s.next, ({ thang: 1, quy: 3, nam: 12 })[s.cycle]);

function mailScore(t, words = []) {
  const m = t.messages?.[0] || t, L = m.labelIds || [], txt = `${m.subject || ''} ${m.snippet || ''} ${m.sender || ''}`.toLowerCase();
  let n = 0; const why = [];
  const hit = (ok, v, w) => { if (ok) { n += v; if (w) why.push(w); } };
  hit(L.includes('IMPORTANT'), 2, 'Gmail đánh dấu quan trọng');
  hit(L.includes('STARRED'), 4, 'Bạn đã gắn sao');
  hit(/k37|hvch|học phần|thạc sĩ|đại học|hcmue|deadline|hạn chót|lịch thi/.test(txt), 4, 'Việc học');
  hit(/hóa đơn|hoá đơn|phiếu tính tiền|thanh toán|gia hạn|receipt|invoice|renewal|payment/.test(txt), 3, 'Hóa đơn, thanh toán');
  hit(/bảo mật|security alert|cảnh báo|đăng nhập lạ|unusual/.test(txt), 3, 'Bảo mật');
  hit(words.some(w => w && txt.includes(w.toLowerCase())), 5, 'Từ khóa của bạn');
  hit(/sale|ưu đãi|khuyến mãi|deals|giảm giá|jobalert|news@|privacy policy/.test(txt), -4);
  return { n, why };
}
const HOSTS = {
  VN: ['vnexpress.net', 'tuoitre.vn', 'thanhnien.vn', 'nhandan.vn', 'vietnamplus.vn', 'vtv.vn'],
  CN: ['news.cn', 'xinhuanet.com', 'people.com.cn', 'people.cn', 'cctv.com', 'chinadaily.com.cn', 'thepaper.cn', 'caixin.com', 'caixinglobal.com', 'sixthtone.com'],
  US: ['apnews.com', 'npr.org', 'nytimes.com', 'washingtonpost.com', 'cnn.com', 'wsj.com', 'espn.com', 'science.org', 'edweek.org', 'variety.com']
};
const hostOf = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.hostname : ''; } catch { return ''; } };
const country = u => { const h = hostOf(u); return h && Object.keys(HOSTS).find(k => HOSTS[k].some(d => h === d || h.endsWith('.' + d))) || ''; };

if (typeof module !== 'undefined') module.exports = { CHI, THU, KW, iso, add, wd, monday, diff, addMonths, parseQuick, guessCat, eventsOn, clash, rate, salaryRows, feeRows, range, totals, perMonth, nextPay, mailScore, country };
