// A ceremony's invitation: the day, the place, the schedule, and an RSVP. After the day, if the
// family said yes, it names the vendors who did the work, each linking to their own page.
(() => {
  const { ready, rpc, bsLabel, bsLabelNe, adLabel, slug, el } = window.Saya;
  const page = document.getElementById('page');
  const show = (...kids) => page.replaceChildren(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  const CATEGORY = { venue: 'Venue', photo: 'Photo & video', makeup: 'Makeup', mehendi: 'Mehendi', catering: 'Catering', decor: 'Decor', pandit: 'Pandit', band: 'Panche baja', mandap: 'Mandap & tent', flowers: 'Flowers', sweets: 'Mithai', cards: 'Cards', dj: 'DJ & sound' };
  const fail = (text) => show(el('h1', { class: 'pub-title' }, 'This invitation isn’t here'), el('p', { class: 'muted' }, text));

  async function load() {
    if (!ready) return fail('Sayapatri isn’t connected on this site yet. Try again soon.');
    let inv;
    try { inv = await rpc('invitation', { p_slug: slug() }); } catch { return fail('We couldn’t load it. Check your connection and try again.'); }
    if (!inv) return fail('The family may have taken it down, or the link is old.');
    document.title = `${inv.title} · Sayapatri`;
    const schedule = Array.isArray(inv.schedule) ? inv.schedule : [];
    show(
      el('p', { class: 'eyebrow', lang: 'ne' }, 'हार्दिक निमन्त्रणा'),
      el('h1', { class: 'pub-title' }, inv.title),
      inv.hosts ? el('p', { class: 'muted' }, `From ${inv.hosts}`) : null,
      el('div', { class: 'card pub-card' },
        inv.date_bs ? el('p', {}, el('strong', {}, `${bsLabel(inv.date_bs)}, ${inv.date_bs.slice(0, 4)}`), ' ', el('span', { class: 'ne' }, `(${bsLabelNe(inv.date_bs)})`), inv.date_ad ? el('span', { class: 'muted' }, ` · ${adLabel(inv.date_ad)}`) : null) : null,
        inv.time ? el('p', {}, inv.time) : null,
        inv.venue ? el('p', {}, inv.venue, inv.map_url ? [' · ', el('a', { href: inv.map_url, target: '_blank', rel: 'noopener' }, 'Map')] : null) : null,
      ),
      inv.message ? el('p', {}, inv.message) : null,
      schedule.length ? el('section', { class: 'pub-section' }, el('h2', {}, 'The day'),
        el('ul', { class: 'pub-schedule' }, schedule.map((s) => el('li', {}, el('strong', {}, s.time || ''), ' ', s.what || '')))) : null,
      inv.credits && inv.credits.length ? el('section', { class: 'pub-section' }, el('h2', {}, 'Who made the day'),
        el('ul', { class: 'pub-credits' }, inv.credits.map((c) => el('li', {}, el('span', { class: 'muted small' }, CATEGORY[c.category] || ''), el('a', { href: `/v/${c.slug}` }, c.name))))) : rsvpForm(),
    );
  }

  function rsvpForm() {
    const status = el('p', { class: 'small', role: 'status' });
    const form = el('form', { class: 'card pub-form' },
      el('label', {}, 'Your name', el('input', { name: 'name', required: true, maxlength: 60, autocomplete: 'name' })),
      el('label', {}, 'Phone or email', el('input', { name: 'contact', required: true, maxlength: 120, autocomplete: 'tel' })),
      el('fieldset', {}, el('legend', {}, 'Coming?'),
        el('label', { class: 'inline' }, el('input', { type: 'radio', name: 'coming', value: 'yes', checked: true }), ' Yes'),
        el('label', { class: 'inline' }, el('input', { type: 'radio', name: 'coming', value: 'no' }), ' Sorry, can’t')),
      el('label', {}, 'How many of you', el('input', { name: 'guests', type: 'number', min: 0, max: 30, value: 1, inputmode: 'numeric' })),
      el('label', {}, 'A note for the family', el('textarea', { name: 'note', maxlength: 300, rows: 2 })),
      el('button', { class: 'pill solid', type: 'submit' }, 'Send'), status);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      try {
        await rpc('rsvp', { p_slug: slug(), p_name: String(f.get('name') || '').trim(), p_contact: String(f.get('contact') || '').trim(),
          p_guests: Number(f.get('guests')) || 0, p_coming: f.get('coming') === 'yes', p_note: String(f.get('note') || '') || null });
        form.replaceChildren(el('h3', {}, 'Thank you'), el('p', {}, 'The family has your answer. Send it again with the same number to change it.'));
      } catch (err) { status.textContent = err.message; }
    });
    return el('section', { class: 'pub-section' }, el('h2', {}, 'Will you come?'), form);
  }

  load();
})();
