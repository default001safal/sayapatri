/**
 * Terms and privacy, in plain words. The same privacy policy is in both apps (and docs/PRIVACY.md);
 * the terms differ by side. Have a lawyer in Nepal read them before launch. When they change,
 * change UPDATED and tell people in the app.
 */

export type LegalDoc = {
  title: string;
  ne: string;
  /** Three lines for the sheet on Welcome. */
  summary: string[];
  sections: { heading: string; body: string[] }[];
};

export const UPDATED = '13 November 2026';

export const TERMS: LegalDoc = {
  title: 'Terms',
  ne: 'सर्तहरू',
  summary: [
    'Sayapatri helps you find vendors for a ceremony — a wedding, a pasni, a bratabandha, a puja and the rest. Each booking is an agreement between you and the vendor.',
    'Nothing is booked until you and the vendor both confirm. Prices are the vendor’s own.',
    'Mala, our AI planner, suggests vendors. It can make mistakes, so check details with each vendor.',
  ],
  sections: [
    {
      heading: 'What Sayapatri is',
      body: [
        'Sayapatri is an app for planning a ceremony in Nepal, and for Nepali families abroad: a wedding, a pasni, a bratabandha, a housewarming, a birthday, a puja or the rites for someone who has gone. You find the venues, photographers, caterers, pandits and the rest, see their prices and whether they’re free on your dates, ask them about a date, chat, and book.',
        'We are not the vendor. When you book, the agreement is between you and them: what they’ll do, what it costs, the advance, and what happens if plans change.',
      ],
    },
    {
      heading: 'Your account',
      body: [
        'You need to be 18 or older. You sign in with your email, your Google account or your phone number, and you’re responsible for what’s done from your account.',
        'Tell us the truth about your ceremony: vendors plan their days around your requests.',
      ],
    },
    {
      heading: 'Requests, holds and bookings',
      body: [
        'A request asks a vendor about one date. A vendor may hold a date for you until a set day; after that it’s free for others.',
        'A booking is made when you confirm in the app. Where the app offers it, you can pay the advance with Khalti or eSewa: it goes to Sayapatri and we pass it on to the vendor. Otherwise you pay the advance to the vendor directly. The rest is always paid to the vendor, on their terms. Ask them for their refund terms before you pay.',
      ],
    },
    {
      heading: 'Prices and money',
      body: [
        'Vendors set their own prices. Totals in the app are estimates for your guest count; the vendor’s quote is what counts.',
        'Where we show a price in another currency, it’s converted at a daily rate and marked with ≈. It’s a guide, not what you’ll pay.',
      ],
    },
    {
      heading: 'Verified vendors',
      body: [
        '“Verified” means our team checked the vendor’s photos, past work, social pages and documents in the month shown. It’s a good sign, not a promise: meet them, and agree the details in writing.',
      ],
    },
    {
      heading: 'Mala',
      body: [
        'Mala is an AI planner. It puts together vendors who are free on your date and fit your guests and budget. It can get things wrong, so check prices and details with each vendor before you book.',
      ],
    },
    {
      heading: 'Reviews',
      body: [
        'After the day you can review each vendor you booked, once. Be honest and fair, and write about your own experience.',
        'Reviews show with the first name on your plan and the month. The vendor can reply once. We hide reviews that are abusive, share someone’s private details, or aren’t about the booking.',
      ],
    },
    {
      heading: 'Be decent',
      body: [
        'Don’t send fake requests, spam, harass anyone, or use Sayapatri to collect vendors’ details for something else. We may suspend accounts that do.',
      ],
    },
    {
      heading: 'If something goes wrong',
      body: [
        'If you have a problem with a vendor, tell them first, then tell us from Help and feedback. We’ll look into it and may remove a vendor who doesn’t keep their word, but we can’t pay for a vendor’s mistakes.',
        'We work hard to keep Sayapatri running and correct, but it may sometimes be unavailable or have mistakes in it. As far as the law allows, we aren’t responsible for losses that come from a vendor’s service or from relying on an estimate.',
      ],
    },
    {
      heading: 'Changes, and leaving',
      body: [
        'If these terms change in a way that matters, we’ll tell you in the app first.',
        'You can delete your account at any time from Settings. These terms are governed by the laws of Nepal.',
        'Questions? Write to us from Help and feedback.',
      ],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  title: 'Privacy Policy',
  ne: 'गोपनीयता नीति',
  summary: [
    'We keep your names, dates, city and how you sign in (email, Google or phone) to show you vendors who are free.',
    'Vendors see your request only when you send one, and never your email or phone number. We never sell your details.',
    'You can delete your account and everything in it from Settings at any time.',
  ],
  sections: [
    {
      heading: 'What we keep',
      body: [
        'Couples: how you sign in (your email address, the name and email on your Google account, or your phone number); the names you give for the bride and groom; who’s planning; where you live and where each celebration is; your lagan dates, guest count, budget range and what you still need; your shortlist, requests, messages, bookings, malas and reviews.',
        'Vendors: how you sign in, the phone number requests go to, and your name; your business details, photos, packages, prices and calendar; your messages and quotes; and what you send for verification (links, past work, registration and documents).',
        'Payments: when you pay an advance in the app, the amount, the wallet you used (Khalti or eSewa) and the wallet’s reference for it. We never see your wallet PIN or password.',
        'Everyone: what you write to us from Help, the device token we use for notifications, your language, and a record of steps taken in the app (for example “opened a vendor”, “sent a request”), tied to a random id for your phone. We use that only to see where the app is hard to use.',
      ],
    },
    {
      heading: 'Who sees it',
      body: [
        'When you send a request, that vendor sees your names, who’s planning, the city, the date, your guest count, budget range and message. They never see your email or phone number unless you share it.',
        'Couples see a vendor’s listing once it’s verified. Verification documents are seen only by our review team.',
        'Reviews are public, with the first name on the plan and the month.',
      ],
    },
    {
      heading: 'Who helps us run it',
      body: [
        'Supabase hosts our database, sign-in and photos. Google signs you in if you choose Google. Brevo sends sign-in codes by email, and a text message provider sends them by text. Expo delivers notifications. Khalti and eSewa handle advances paid in the app.',
        'When you ask Mala, what you type and the ceremony’s city, dates, guest count, budget range and needs go to an AI model through OpenRouter, to write your mala. Not your names, email or phone number.',
        'When you ask Mala for help with your business (your page, a reply, your month or a caption), what you type, your business’s name, category, area, ceremonies, packages and prices and, for a reply, the family’s request (ceremony, date, guest count, budget and messages) go to an AI model through OpenRouter, to write a draft. Not your name, email or phone number. Nothing Mala writes goes on your page until you choose to use it.',
        'They handle your details only to provide their service to us. We don’t sell your details, and we don’t show ads.',
      ],
    },
    {
      heading: 'How long we keep it',
      body: [
        'As long as you have an account. The record of steps in the app is deleted after about a year.',
        'When you delete your account, your plans, requests, messages, bookings and reviews are deleted, including from vendors’ inboxes. When a vendor deletes theirs, the listing comes down, any open requests are answered, and families keep the conversations they had with the business.',
        'We keep a short note that an account was deleted (its id and when), so we can show we did it.',
      ],
    },
    {
      heading: 'Your choices',
      body: [
        'You can change your details in the app, turn notifications off in Settings, and delete your account from Settings at any time.',
        'To ask what we hold about you, or to correct it, write to us from Help and feedback.',
      ],
    },
  ],
};
