// A vendor's own link: who they are, packages and prices, which coming saait days are free, and
// "Ask for a date", which reaches the vendor's team straight away. No account needed.
(() => {
  const { ready, rest, rpc, bsLabel, bsLabelNe, adLabel, money, slug, el, photo } = window.Saya;
  const page = document.getElementById('page');
  const show = (...kids) => page.replaceChildren(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  const CATEGORY = {
    venue: 'Venue', photo: 'Photo & video', makeup: 'Makeup', mehendi: 'Mehendi', catering: 'Catering', decor: 'Decor', pandit: 'Pandit',
    band: 'Panche baja', planner: 'Planner', astrologer: 'Astrologer', mandap: 'Mandap & tent', flowers: 'Flowers & garlands',
    bridal_wear: 'Bridal wear', groom_wear: 'Daura & suits', jewellery: 'Jewellery', cards: 'Invitation cards', video_invites: 'Video invites',
    gifts: 'Return gifts', dj: 'DJ & sound', singers: 'Live singers', choreography: 'Choreography', emcee: 'Emcee', sweets: 'Mithai',
    photo_booth: 'Photo booth', transport: 'Transport', stays: 'Stays', reels: 'Reels',
  };
  const KINDS = [['wedding', 'Wedding'], ['pasni', 'Pasni'], ['bratabandha', 'Bratabandha'], ['housewarming', 'Griha pravesh'], ['birthday', 'Birthday'], ['puja', 'Puja'], ['rites', 'Rites for someone who has gone'], ['other', 'Something else']];
  const UNIT = { plate: ' a plate', piece: ' each', event: '' };
  const daysAgo = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

  const fail = (text) => show(el('h1', { class: 'pub-title' }, 'This page isn’t here'), el('p', { class: 'muted' }, text), el('p', {}, el('a', { href: '/' }, 'About Sayapatri')));

  async function load() {
    if (!ready) return fail('Sayapatri isn’t connected on this site yet. Try again soon.');
    const s = slug();
    const cols = 'id,slug,name,category,area,place,about,capacity,verified_in,rating,review_count,currency,calendar_updated_at,reply_minutes,' +
      'vendor_packages(name,price,unit,includes,popular,sort),vendor_prices(label,amount,unit,sort),vendor_photos(storage_path,sort)';
    let rows, days;
    try {
      [rows, days] = await Promise.all([rest(`vendors?slug=eq.${encodeURIComponent(s)}&published=is.true&select=${cols}`), rpc('link_days', { p_slug: s, p_count: 12 })]);
    } catch {
      return fail('We couldn’t load it. Check your connection and try again.');
    }
    const v = rows && rows[0];
    if (!v) return fail('The link may be old, or the business isn’t live on Sayapatri yet.');
    document.title = `${v.name} · Sayapatri`;
    render(v, days || []);
  }

  function render(v, days) {
    const bySort = (a, b) => a.sort - b.sort;
    const photos = [...(v.vendor_photos || [])].sort(bySort).slice(0, 6);
    const packages = [...(v.vendor_packages || [])].sort(bySort);
    const prices = [...(v.vendor_prices || [])].sort(bySort);
    const fresh = v.calendar_updated_at ? daysAgo(v.calendar_updated_at) : null;

    show(
      photos.length ? el('div', { class: 'pub-photos' }, photos.map((p, i) => el('img', { src: photo(p.storage_path), alt: i ? '' : `${v.name}`, loading: i ? 'lazy' : 'eager' }))) : null,
      el('p', { class: 'eyebrow' }, CATEGORY[v.category] || 'Ceremony vendor'),
      el('h1', { class: 'pub-title' }, v.name),
      el('p', { class: 'muted' }, [v.place || v.area, v.capacity ? `up to ${v.capacity} guests` : null, v.verified_in ? `Verified ${v.verified_in}` : null,
        v.review_count ? `★ ${Number(v.rating).toFixed(1)} from ${v.review_count} ${v.review_count === 1 ? 'family' : 'families'}` : null].filter(Boolean).join(' · ')),
      v.about ? el('p', {}, v.about) : null,
      el('a', { class: 'pill solid', href: '#ask' }, 'Ask for a date'),

      days.length ? el('section', { class: 'pub-section' },
        el('h2', {}, 'Coming saait days'),
        el('p', { class: 'muted small' }, fresh === null ? 'From their calendar on Sayapatri.' : `Calendar updated ${fresh === 0 ? 'today' : fresh === 1 ? 'yesterday' : `${fresh} days ago`}.`),
        el('ul', { class: 'pub-days' }, days.map((d) => el('li', { class: d.free ? 'free' : 'taken' },
          el('span', { class: 'ne' }, bsLabelNe(d.date_bs)),
          el('strong', {}, bsLabel(d.date_bs)),
          el('span', { class: 'small muted' }, adLabel(d.date_ad)),
          el('span', { class: 'tag' }, d.free ? 'Free' : 'Taken'),
        )))) : null,

      packages.length ? el('section', { class: 'pub-section' },
        el('h2', {}, 'Packages'),
        packages.map((p) => el('div', { class: 'card pub-card' },
          el('div', { class: 'pub-row' }, el('strong', {}, p.name), el('strong', {}, `${money(p.price, v.currency)}${UNIT[p.unit] || ''}`)),
          p.popular ? el('span', { class: 'tag' }, 'Most booked') : null,
          p.includes && p.includes.length ? el('ul', { class: 'small' }, p.includes.map((x) => el('li', {}, x))) : null,
        ))) : null,

      prices.length ? el('section', { class: 'pub-section' },
        el('h2', {}, packages.length ? 'Extras' : 'Prices'),
        el('div', { class: 'card pub-card' }, prices.map((p) => el('div', { class: 'pub-row' }, el('span', {}, p.label), el('span', {}, `${money(p.amount, v.currency)}${UNIT[p.unit] || ''}`))))) : null,

      askForm(v, days),
      reportBox(v),
    );
  }

  function askForm(v, days) {
    const status = el('p', { class: 'small', role: 'status' });
    const free = days.filter((d) => d.free);
    const form = el('form', { class: 'card pub-form', novalidate: true },
      el('label', {}, 'Your name', el('input', { name: 'name', required: true, maxlength: 60, autocomplete: 'name' })),
      el('label', {}, 'Phone or email', el('input', { name: 'contact', required: true, maxlength: 120, autocomplete: 'tel', inputmode: 'tel' })),
      el('label', {}, 'What is it?', el('select', { name: 'kind' }, KINDS.map(([k, t]) => el('option', { value: k }, t)))),
      el('label', {}, 'Which day?', el('select', { name: 'date' },
        el('option', { value: '' }, 'Not fixed yet'),
        free.map((d) => el('option', { value: d.date_bs }, `${bsLabel(d.date_bs)} (${adLabel(d.date_ad)})`)))),
      el('label', {}, 'Guests', el('input', { name: 'guests', type: 'number', min: 1, max: 5000, inputmode: 'numeric', placeholder: '300' })),
      el('label', {}, 'Anything else', el('textarea', { name: 'note', maxlength: 500, rows: 3, placeholder: 'Another date, what you have in mind…' })),
      el('button', { class: 'pill solid', type: 'submit' }, `Ask ${v.name}`),
      status,
      el('p', { class: 'small muted' }, 'They get it on their phone at once and reply to you directly. Your number goes only to them.'),
    );
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const button = form.querySelector('button');
      button.disabled = true;
      status.textContent = 'Sending…';
      try {
        await rpc('ask_from_link', {
          p_slug: v.slug, p_name: String(f.get('name') || '').trim(), p_contact: String(f.get('contact') || '').trim(),
          p_date_bs: f.get('date') || null, p_guests: Number(f.get('guests')) || null, p_kind: f.get('kind'), p_note: String(f.get('note') || ''),
        });
        form.replaceChildren(el('h3', {}, 'Sent'), el('p', {}, `${v.name} has it and will call or message you back${v.reply_minutes ? `, usually within ${v.reply_minutes >= 120 ? `${Math.round(v.reply_minutes / 60)} hours` : `${v.reply_minutes} minutes`}` : ''}.`));
      } catch (err) {
        status.textContent = err.message;
        button.disabled = false;
      }
    });
    return el('section', { class: 'pub-section', id: 'ask' }, el('h2', {}, 'Ask for a date'), form);
  }

  function reportBox(v) {
    const status = el('p', { class: 'small', role: 'status' });
    const form = el('form', { class: 'pub-form' },
      el('label', {}, 'What’s wrong?', el('select', { name: 'reason' },
        el('option', { value: 'wrong' }, 'Something on it isn’t true'), el('option', { value: 'fake' }, 'It isn’t a real business'),
        el('option', { value: 'scam' }, 'They asked for money in a way that felt wrong'), el('option', { value: 'rude' }, 'They were rude or unsafe'),
        el('option', { value: 'other' }, 'Something else'))),
      el('label', {}, 'A few words', el('textarea', { name: 'note', maxlength: 500, rows: 2 })),
      el('button', { class: 'pill quiet', type: 'submit' }, 'Send report'), status);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      try {
        await rpc('report_vendor', { p_vendor: v.id, p_reason: f.get('reason'), p_note: String(f.get('note') || '') || null });
        form.replaceChildren(el('p', {}, 'Thank you. We’ll look at it.'));
      } catch { status.textContent = 'That didn’t go through. Try again.'; }
    });
    return el('details', { class: 'pub-report small muted' }, el('summary', {}, 'Report this listing'), form);
  }

  load();
})();
