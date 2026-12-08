// The family waitlist: first in when families open on Falgun 1. City, ceremony and month help
// vendors get ready; they only ever see counts.
(() => {
  const { ready, el, chips, CITIES, CEREMONIES } = window.Saya;
  const page = document.getElementById('page');
  const cfg = window.SAYAPATRI || {};
  const show = (...kids) => page.replaceChildren(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  // From Poush 2083 to Shrawan 2084: the months families on the list are likely to plan for.
  const MONTHS = [['2083-09', 'Poush 2083'], ['2083-10', 'Magh'], ['2083-11', 'Falgun'], ['2083-12', 'Chaitra'], ['2084-01', 'Baisakh 2084'], ['2084-02', 'Jestha'], ['2084-03', 'Asar'], ['2084-04', 'Shrawan'], ['later', 'Later']];

  const status = el('p', { class: 'small', role: 'status' });
  const form = el('form', { class: 'card pub-form', novalidate: true },
    el('label', {}, 'Phone or email', el('input', { name: 'contact', required: true, maxlength: 120, autocomplete: 'tel', placeholder: '98XXXXXXXX or you@email.com' })),
    el('label', {}, 'City', el('select', { name: 'city' }, el('option', { value: '' }, 'Choose'), CITIES.map((c) => el('option', { value: c }, c)), el('option', { value: 'Abroad' }, 'I live abroad'))),
    el('fieldset', {}, el('legend', {}, 'What are you planning?'), chips('ceremony', CEREMONIES, [], 'radio')),
    el('fieldset', {}, el('legend', {}, 'Around when?'), chips('month', MONTHS, [], 'radio')),
    el('button', { class: 'pill solid', type: 'submit' }, 'Join the waitlist'),
    status,
    el('p', { class: 'small muted' }, 'We’ll tell you once, when families open. Vendors only see how many families are planning, never who.'),
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const contact = String(f.get('contact') || '').trim().toLowerCase();
    if (!/@.+\./.test(contact) && contact.replace(/\D/g, '').length < 9) { status.textContent = 'Add a phone number or an email.'; return; }
    const month = String(f.get('month') || '');
    status.textContent = 'Sending…';
    try {
      const res = await fetch(`${cfg.url}/rest/v1/launch_list`, {
        method: 'POST',
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ contact, city: f.get('city') || null, app: 'couple', ceremony: f.get('ceremony') || null, month: /^\d{4}-\d{2}$/.test(month) ? month : null }),
      });
      // Already on the list counts as on the list.
      if (!res.ok && res.status !== 409) throw new Error();
      show(el('p', { class: 'eyebrow', lang: 'ne' }, 'धन्यवाद!'), el('h1', { class: 'pub-title' }, 'You’re on the list'),
        el('p', {}, 'Families open on Falgun 1 (13 Feb). We’ll let you know that day, with the vendors free on your saait.'),
        el('p', {}, el('a', { class: 'pill quiet', href: '/' }, 'About Sayapatri')));
    } catch {
      status.textContent = 'That didn’t go through. Try again.';
    }
  });
  show(
    el('p', { class: 'eyebrow', lang: 'ne' }, 'फागुन १ मा पहिलो पालो तपाईंको'),
    el('h1', { class: 'pub-title' }, 'Join the waitlist'),
    el('p', {}, 'Sayapatri opens to families on Falgun 1 (13 Feb). Pasni, bratabandha, weddings, pujas: see who’s free on your saait, their prices upfront, and ask in one tap.'),
    el('section', { class: 'pub-section' }, form),
  );
  if (!ready) status.textContent = 'Sayapatri isn’t connected on this site yet. Try again soon.';
})();
