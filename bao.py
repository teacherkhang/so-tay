"""Lấy tin cho trang Đọc báo.
  python3 -I bao.py tin            in danh sách tin mới từ RSS (JSON)
  python3 -I bao.py web            ghi tin.json cho bản web, GitHub chạy mỗi sáng
  python3 -I bao.py anh LINK DICH  tải ảnh đại diện của bài báo, thu nhỏ thành DICH (.jpg)"""
import html, json, re, subprocess, sys, tempfile, urllib.request, xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from itertools import zip_longest
from urllib.parse import quote, urlparse

V, T, E, N = 'https://vnexpress.net/rss/', 'https://tuoitre.vn/rss/', 'https://www.espn.com/espn/rss/', 'https://feeds.npr.org/'
FEEDS = [('Giáo dục', V + 'giao-duc.rss'), ('Giáo dục', T + 'giao-duc.rss'), ('Giáo dục', N + '1013/rss.xml'), ('AI', V + 'so-hoa.rss'), ('AI', T + 'nhip-song-so.rss'), ('AI', N + '1019/rss.xml'),
         ('Khoa học', V + 'khoa-hoc-cong-nghe.rss'), ('Khoa học', N + '1007/rss.xml'), ('Bóng đá', V + 'the-thao.rss'), ('Bóng đá', E + 'soccer/news'),
         ('MMA', E + 'mma/news'), ('Du lịch', V + 'du-lich.rss'), ('Giải trí', V + 'giai-tri.rss'), ('Giải trí', 'https://variety.com/feed/'), ('Trung Quốc', 'https://www.sixthtone.com/rss')]
HOSTS = ('vnexpress.net', 'tuoitre.vn', 'npr.org', 'espn.com', 'variety.com', 'sixthtone.com')


def get(url, cap=15_000_000):
    if urlparse(url).scheme != 'https': raise ValueError('chỉ nhận https')
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=20) as r:
        return r.read(cap)


def day(s):
    s = (s or '').strip()
    try: return parsedate_to_datetime(s).date().isoformat()
    except (ValueError, TypeError, IndexError): pass
    for f, t in (('%m/%d/%Y', s.split(' ')[0]), ('%b %d, %Y', s), ('%Y-%m-%d', s[:10])):
        try: return datetime.strptime(t, f).date().isoformat()
        except ValueError: pass
    return ''


def tin():
    old, out = (datetime.now() - timedelta(days=7)).date().isoformat(), []
    def tai(feed):
        try: return ET.fromstring(get(feed))
        except Exception as e: print(f'bỏ qua {feed}: {e}', file=sys.stderr)
    with ThreadPoolExecutor(8) as ex: roots = list(ex.map(tai, [f for _, f in FEEDS]))
    for (topic, _), root in zip(FEEDS, roots):
        if root is None: continue
        n = 0
        for it in root.iter():
            if it.tag.split('}')[-1] != 'item': continue
            v = {c.tag.split('}')[-1]: (c.text or '').strip() for c in it}
            d = day(v.get('pubDate') or v.get('date'))
            if not v.get('link', '').startswith('https://') or d < old: continue
            out.append({'topic': topic, 'title': html.unescape(v.get('title', '')), 'sum': re.sub(r'<[^>]+>', '', html.unescape(v.get('description', ''))).strip()[:260], 'url': quote(v['link'].split('?')[0], safe=':/%'), 'date': d})
            n += 1
            if n == 14: break
    return out


def hinh(link):
    h = urlparse(link).hostname or ''
    if not any(h == x or h.endswith('.' + x) for x in HOSTS): raise SystemExit('trang này không có trong danh sách báo')
    page = get(link, 3_000_000).decode('utf8', 'ignore')
    tag = next((t for t in re.findall(r'<meta[^>]+>', page) if re.search(r'["\']og:image["\']', t)), '')
    m = re.search(r'content=["\']([^"\']+)', tag)
    if not m: raise SystemExit('bài này không có ảnh đại diện')
    return html.unescape(m[1])


def anh(link, dst):
    src = hinh(link)
    with tempfile.NamedTemporaryFile() as f:
        f.write(get(src)); f.flush()
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '55', '-Z', '560', f.name, '--out', dst], check=True, capture_output=True)


def web():
    # tối đa 3 bài mỗi chủ đề, xoay vòng các báo để không dồn vào một nguồn
    g, co = {}, set()
    for x in sorted(tin(), key=lambda x: x['date'], reverse=True):
        chu = x['title'] + ' ' + x['sum']
        if x['url'] in co or x['topic'] == 'AI' and not re.search(r'\bA\.?I\b|trí tuệ nhân tạo|chatbot|ChatGPT|Claude|Gemini', chu) or x['topic'] == 'Bóng đá' and re.search(r'tennis|golf|marathon|pickleball|cầu lông|\bF1\b|bóng rổ|điền kinh|bơi', chu, re.I): continue
        co.add(x['url'])
        g.setdefault(x['topic'], {}).setdefault(urlparse(x['url']).hostname, []).append(x)
    lay = {t: [x for hang in zip_longest(*h.values()) for x in hang if x][:3] for t, h in g.items()}
    out = [x for hang in zip_longest(*lay.values()) for x in hang if x]
    if len(out) < 8: raise SystemExit(f'chỉ lấy được {len(out)} tin, giữ bản cũ')
    def them(x):
        try: u = hinh(x['url']); x['img'] = u if u.startswith('https://') else ''
        except (Exception, SystemExit) as e: print(f"không có ảnh {x['url']}: {e}", file=sys.stderr)
    with ThreadPoolExecutor(3) as ex: list(ex.map(them, out))
    with open('tin.json', 'w') as f: json.dump({'date': (datetime.now(timezone.utc) + timedelta(hours=7)).date().isoformat(), 'list': out}, f, ensure_ascii=False, indent=0)


if __name__ == '__main__': print(json.dumps(tin(), ensure_ascii=False, indent=0)) if sys.argv[1:] == ['tin'] else web() if sys.argv[1:] == ['web'] else anh(sys.argv[2], sys.argv[3]) if len(sys.argv) == 4 and sys.argv[1] == 'anh' else print(__doc__)
