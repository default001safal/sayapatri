// Pre-enrolment for vendors: a blueprint of the business, not a listing. It holds the next founding
// place (free Premium until Shrawan 1; Business for venues), confirmed when they list from Magh 1.
(() => {
  const { ready, rpc, el, chips, CATEGORIES, CITIES, CEREMONIES, source } = window.Saya;
  const page = document.getElementById('page');
  const show = (...kids) => page.replaceChildren(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  const WORK = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['word', 'Word of mouth'], ['planners', 'Planners and other vendors'], ['walkin', 'Walk-ins and phone'], ['website', 'My own website']];
  const PLANS = [
    ['free', 'Free', 'Your page, prices, calendar and requests. Always free.'],
    ['pro', 'Pro · Rs 1,500 a month', 'No photo limit, Mala drafts your replies and quotes, offers on Discover.'],
    ['premium', 'Premium · Rs 4,500 a month', 'Featured in your city, Mala explains your month, reminders to families.'],
    ['business', 'Business · from Rs 9,000 a month', 'More halls, branches, trades and a team of ten.'],
    ['unsure', 'Not sure yet', ''],
  ];

  async function start() {
    let left = null;
    if (ready) left = await rpc('founding_left', {}).catch(() => null);
    const status = el('p', { class: 'small', role: 'status' });
    const capacity = el('label', { hidden: true }, 'How many guests can you hold?', el('input', { name: 'capacity', type: 'number', min: 1, max: 20000, inputmode: 'numeric', placeholder: '500' }));
    const form = el('form', { class: 'card pub-form', novalidate: true },
      el('h2', {}, 'Your business'),
      el('label', {}, 'Business name', el('input', { name: 'name', required: true, maxlength: 80, autocomplete: 'organization' })),
      el('label', {}, 'Your name', el('input', { name: 'person', maxlength: 60, autocomplete: 'name' })),
      el('div', { class: 'row2' },
        el('label', {}, 'Phone or WhatsApp', el('input', { name: 'phone', maxlength: 30, autocomplete: 'tel', inputmode: 'tel', placeholder: '98XXXXXXXX' })),
        el('label', {}, 'Email', el('span', { class: 'hint' }, 'if you have no Nepali number'), el('input', { name: 'email', type: 'email', maxlength: 120, autocomplete: 'email' }))),
      el('label', {}, 'What do you do?', el('select', { name: 'category', required: true, onchange: (e) => { capacity.hidden = !['venue', 'stays'].includes(e.target.value); } },
        el('option', { value: '' }, 'Choose your main trade'), CATEGORIES.map(([v, t]) => el('option', { value: v }, t)))),
      el('fieldset', {}, el('legend', {}, 'Anything else you do?'), chips('more_categories', CATEGORIES)),
      capacity,
      el('div', { class: 'row2' },
        el('label', {}, 'Your city', el('select', { name: 'city', required: true }, el('option', { value: '' }, 'Choose'), CITIES.map((c) => el('option', { value: c }, c)), el('option', { value: 'Other' }, 'Somewhere else'))),
        el('label', {}, 'Other places you work', el('input', { name: 'more_cities', maxlength: 200, placeholder: 'Pokhara, Chitwan' }))),
      el('fieldset', {}, el('legend', {}, 'Ceremonies you work'), chips('ceremonies', CEREMONIES)),
      el('div', { class: 'row2' },
        el('label', {}, 'Your prices start from (Rs)', el('input', { name: 'from_price', type: 'number', min: 0, inputmode: 'numeric', placeholder: '25000' })),
        el('label', {}, 'Per', el('select', { name: 'price_unit' }, [['event', 'event'], ['plate', 'plate'], ['day', 'day'], ['hour', 'hour'], ['piece', 'piece']].map(([v, t]) => el('option', { value: v }, t))))),
      el('div', { class: 'row2' },
        el('label', {}, 'People in your team', el('select', { name: 'team_size' }, el('option', { value: '' }, 'Choose'), ['1', '2-5', '6-15', '16+'].map((v) => el('option', { value: v }, v === '1' ? 'Just me' : v)))),
        el('label', {}, 'Years in business', el('select', { name: 'years' }, el('option', { value: '' }, 'Choose'), [['<1', 'Under a year'], ['1-3', '1 to 3'], ['4-10', '4 to 10'], ['10+', 'More than 10']].map(([v, t]) => el('option', { value: v }, t))))),
      el('fieldset', {}, el('legend', {}, 'Where do your bookings come from today?'), chips('work_from', WORK)),
      el('div', { class: 'row2' },
        el('label', {}, 'Instagram', el('input', { name: 'instagram', maxlength: 120, placeholder: '@yourbusiness' })),
        el('label', {}, 'Facebook page', el('input', { name: 'facebook', maxlength: 200, placeholder: 'facebook.com/…' }))),
      el('fieldset', {}, el('legend', {}, 'Which plan would you consider after your free months?'),
        el('div', { class: 'chips' }, PLANS.map(([v, t, d]) => el('label', { class: 'chip plan-opt' }, el('input', { type: 'radio', name: 'plan_interest', value: v }), el('span', {}, t, d ? el('em', {}, d) : null))))),
      el('label', {}, 'Anything we should know', el('textarea', { name: 'note', maxlength: 600, rows: 3 })),
      el('button', { class: 'pill solid', type: 'submit' }, 'Hold my founding place'),
      status,
      el('p', { class: 'small muted' }, 'This isn’t a listing: nothing goes public. On Magh 1 you sign up in the app with the same number or email, and your page starts from what you write here. Places not used by Falgun 1 go to the next vendor.'),
    );
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const all = (k) => f.getAll(k).map(String);
      const body = {
        name: f.get('name'), person: f.get('person'), phone: f.get('phone'), email: f.get('email'), category: f.get('category'),
        more_categories: all('more_categories'), city: f.get('city') === 'Other' ? (String(f.get('more_cities') || '').split(',')[0].trim() || 'Other') : f.get('city'),
        more_cities: String(f.get('more_cities') || '').split(',').map((s) => s.trim()).filter(Boolean), ceremonies: all('ceremonies'),
        from_price: f.get('from_price'), price_unit: f.get('price_unit'), capacity: f.get('capacity'), team_size: f.get('team_size'), years: f.get('years'),
        work_from: all('work_from'), instagram: f.get('instagram'), facebook: f.get('facebook'), plan_interest: f.get('plan_interest'), note: f.get('note'), source: source(),
      };
      if (!body.category) { status.textContent = 'Choose what you do.'; return; }
      const button = form.querySelector('button[type=submit]');
      button.disabled = true;
      status.textContent = 'Sending…';
      try {
        const r = await rpc('submit_blueprint', { p: body });
        done(r, String(body.name));
      } catch (err) {
        status.textContent = err.message;
        button.disabled = false;
      }
    });
    show(
      el('p', { class: 'eyebrow', lang: 'ne' }, 'माघ १ अघि नै ठाउँ पक्का गर्नुहोस्'),
      el('h1', { class: 'pub-title' }, 'Pre-enrol your business'),
      el('p', {}, 'Vendors open on Magh 1 (15 Jan). The first 1,000 businesses get six months of Premium free, and venues get Business. Tell us about yours now and we’ll hold your place.'),
      left !== null ? el('span', { class: 'counter' }, `${Number(left).toLocaleString('en-IN')} founding places left`) : null,
      el('section', { class: 'pub-section' }, form),
    );
    if (!ready) status.textContent = 'Sayapatri isn’t connected on this site yet. Try again soon.';
  }

  function done(r, name) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    show(
      el('p', { class: 'eyebrow', lang: 'ne' }, r.new ? 'स्वागत छ!' : 'अपडेट भयो'),
      el('h1', { class: 'pub-title' }, r.place ? `${name}, your place is held` : `Thanks, ${name}`),
      r.place ? el('p', { class: 'place' }, `Founding place #${r.place}`) : null,
      el('p', {}, r.place
        ? 'On Magh 1 (15 Jan), get the Sayapatri for Business app and sign up with the same number or email. Your page starts from what you told us, and your free months begin. List by Falgun 1 (13 Feb) to keep the place.'
        : 'Every founding place is held for now. You can still list free on Magh 1, and if a held place isn’t used by Falgun 1, it goes to the next vendor in line.'),
      el('p', { class: 'muted small' }, 'Want to change something? Fill the form again with the same number or email.'),
      el('p', {}, el('a', { class: 'pill quiet', href: '/' }, 'About Sayapatri')),
    );
  }

  start();
})();
