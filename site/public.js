// Shared by the vendor link page (v.html) and the invitation page (i.html): talking to the
// database with the publishable key, Nepali dates and money, and small DOM helpers.
(() => {
  const cfg = window.SAYAPATRI || {};
  const ready = Boolean(cfg.url && cfg.key);
  const headers = { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' };

  async function rest(path) {
    const res = await fetch(`${cfg.url}/rest/v1/${path}`, { headers });
    if (!res.ok) throw new Error('load');
    return res.json();
  }
  async function rpc(name, body) {
    const res = await fetch(`${cfg.url}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && data.message) || 'Something went wrong. Try again.');
    return data;
  }

  const MONTHS = ['Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Ashwin', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];
  const MONTHS_NE = ['बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कात्तिक', 'मंसिर', 'पुस', 'माघ', 'फागुन', 'चैत'];
  const neDigits = (s) => String(s).replace(/\d/g, (d) => '०१२३४५६७८९'[d]);
  /** "Falgun 16" from "2083-11-16". */
  const bsLabel = (key) => { const [, m, d] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${d}`; };
  const bsLabelNe = (key) => { const [, m, d] = key.split('-').map(Number); return `${MONTHS_NE[m - 1]} ${neDigits(d)}`; };
  const adLabel = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const money = (n, cur = 'NPR') => (cur === 'NPR' ? `Rs ${Number(n).toLocaleString('en-IN')}` : new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n));
  const slug = () => decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '').replace(/^@/, '');

  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid.nodeType ? kid : String(kid));
    return n;
  };

  window.Saya = { ready, rest, rpc, bsLabel, bsLabelNe, adLabel, money, slug, el, neDigits, photo: (path) => `${cfg.url}/storage/v1/object/public/vendor-photos/${path}` };
})();

// Lists both forms share.
window.Saya.CATEGORIES = [
  ['venue', 'Venue'], ['catering', 'Catering'], ['photo', 'Photo & video'], ['pandit', 'Pandit'], ['decor', 'Decor'], ['makeup', 'Makeup'],
  ['mehendi', 'Mehendi'], ['band', 'Panche baja'], ['mandap', 'Mandap & tent'], ['flowers', 'Flowers & garlands'], ['sweets', 'Mithai & cakes'],
  ['planner', 'Planner'], ['astrologer', 'Astrologer'], ['bridal_wear', 'Bridal wear'], ['groom_wear', 'Daura & suits'], ['jewellery', 'Jewellery'],
  ['cards', 'Invitation cards'], ['video_invites', 'Video invites'], ['gifts', 'Return gifts'], ['dj', 'DJ & sound'], ['singers', 'Live singers'],
  ['choreography', 'Choreography'], ['emcee', 'Emcee'], ['photo_booth', 'Photo booth'], ['transport', 'Transport'], ['stays', 'Stays'], ['reels', 'Reels'],
];
window.Saya.CITIES = ['Kathmandu', 'Lalitpur', 'Bhaktapur', 'Pokhara', 'Chitwan', 'Butwal', 'Biratnagar', 'Birgunj', 'Dharan', 'Janakpur'];
window.Saya.CEREMONIES = [['wedding', 'Wedding', 'बिहे'], ['pasni', 'Pasni', 'पास्नी'], ['bratabandha', 'Bratabandha', 'ब्रतबन्ध'], ['housewarming', 'Griha pravesh', 'गृहप्रवेश'], ['birthday', 'Birthday', 'जन्मदिन'], ['puja', 'Puja', 'पूजा'], ['rites', 'Rites', 'काजकिरिया']];
/** Checkbox chips: a fieldset of labelled boxes that read as pills. */
window.Saya.chips = (name, items, checked = [], type = 'checkbox') => {
  const { el } = window.Saya;
  return el('div', { class: 'chips' }, items.map(([value, label, ne]) =>
    el('label', { class: 'chip' }, el('input', { type, name, value, checked: checked.includes(value) }), el('span', {}, label, ne ? el('small', { class: 'ne' }, ` ${ne}`) : null))));
};
window.Saya.source = () => new URLSearchParams(location.search).get('utm_source') || (document.referrer ? new URL(document.referrer).hostname : '') || 'direct';
