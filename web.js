// Bản web: thay kho dữ liệu của Claude bằng bộ nhớ trình duyệt. Dữ liệu không rời khỏi máy đang mở.
// shortcut: mỗi máy một kho riêng, không đồng bộ; cần đồng bộ thì dùng app trên Claude.
{
  const KEY = 'so-tay', L = {}, read = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  let tin = {};
  const snap = c => ({ metadata: { fromCache: false }, docs: Object.entries((c === 'news' ? tin : read()[c]) || {}).map(([id, d]) => ({ id, exists: true, data: () => structuredClone(d) })) });
  const fire = c => (L[c] || []).forEach(f => f(snap(c)));
  const write = (c, fn) => { const m = read(); fn(m[c] ||= {}); try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { throw { code: 'quota_exceeded' }; } fire(c); };
  const news = fetch('tin.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(t => { if (t.date) tin = { [t.date]: { list: t.list } }; }).catch(() => {});
  const db = { collection: p => { const c = p.split('/').pop(); return {
    onSnapshot: f => { (L[c] ||= []).push(f); (c === 'news' ? news : Promise.resolve()).then(() => f(snap(c))); },
    doc: id => ({ set: async d => write(c, x => { x[id] = d; }), delete: async () => write(c, x => { delete x[id]; }) }),
  }; } };
  const save = async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); };
  window.claude = { web: true, use: async n => ({ db, user: { id: async () => 'may-nay' }, downloads: { save } })[n] || null };
  addEventListener('storage', e => { if (e.key === KEY) Object.keys(L).forEach(fire); });

  // Nạp bản sao lưu .json tải từ app trên Claude; tệp chỉ được đọc trong trình duyệt này
  addEventListener('change', async e => {
    if (e.target.id !== 'nap' || !e.target.files[0]) return;
    try {
      const b = JSON.parse(await e.target.files[0].text()), m = read();
      if (!Array.isArray(b.tx) || !Array.isArray(b.set)) throw 0;
      if (Object.keys(m).length && !confirm('Dữ liệu trùng trên máy này sẽ được thay bằng bản sao lưu. Tiếp tục?')) return;
      for (const [c, l] of Object.entries(b)) if (Array.isArray(l) && !['news', 'hot'].includes(c)) for (const { id, ...d } of l) (m[c] ||= {})[id] = d;
      localStorage.setItem(KEY, JSON.stringify(m)); location.reload();
    } catch { alert('Tệp này không phải bản sao lưu của Sổ tay.'); }
  });
}
