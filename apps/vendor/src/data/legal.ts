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
  title: 'Terms for vendors',
  ne: 'सर्तहरू',
  summary: [
    'Couples find you on Sayapatri and ask about their dates. Each booking is an agreement between you and the couple.',
    'Keep your prices, photos and calendar true, and answer requests. Couples plan around what you tell them.',
    'Sayapatri doesn’t charge vendors today. Before that changes, we’ll tell you in the app.',
  ],
  sections: [
    {
      heading: 'What Sayapatri is',
      body: [
        'Sayapatri is an app where couples find wedding vendors in Nepal and for Nepali weddings abroad. Couples see your listing, ask about their dates, chat with you and book.',
        'We are not a party to your bookings. What you’ll do, the price, the advance and your refund terms are agreed between you and the couple.',
      ],
    },
    {
      heading: 'Your account and listing',
      body: [
        'You need to be 18 or older and allowed to act for the business. Only claim a listing with an invite code if the business is yours.',
        'Keep your listing true: your own photos and past work, prices you’ll honour, and a calendar that shows the days you’re really free. You’re responsible for what’s done from your account.',
      ],
    },
    {
      heading: 'Verification',
      body: [
        'Your listing goes live once our team has checked your photos, past weddings, pages and documents. We may ask for more, or say no, and we may check again later.',
        'Documents you send are seen only by our review team.',
      ],
    },
    {
      heading: 'Requests, holds and quotes',
      body: [
        'Answer requests, even to say you can’t. When you hold a date or send a quote, keep it until the day you said. A booking is made when the couple confirms in the app.',
        'Where the app offers it, couples can pay your advance with Khalti or eSewa: it comes to Sayapatri and we pay it on to you. Otherwise couples pay you directly, and you can mark the advance received in the app. Tell couples your advance and refund terms before they pay.',
      ],
    },
    {
      heading: 'Your photos and words',
      body: [
        'They stay yours. You let us show them in Sayapatri and in our own posts that feature your business. Ask us and we’ll stop using them in posts.',
      ],
    },
    {
      heading: 'Reviews',
      body: [
        'After a wedding you were booked for, the couple can review you once. You can reply once, in public. You can’t remove a review, but tell us if one is abusive, shares private details, or isn’t about the booking, and we’ll look at it.',
      ],
    },
    {
      heading: 'Fees',
      body: [
        'Sayapatri doesn’t charge vendors anything today. Before that changes, we’ll tell you in the app, and any fee will only apply to bookings made after it starts.',
      ],
    },
    {
      heading: 'Be decent',
      body: [
        'Don’t use couples’ details for anything but their wedding, don’t spam, and don’t pressure anyone. We may take down listings that mislead couples or don’t keep their word.',
      ],
    },
    {
      heading: 'If something goes wrong',
      body: [
        'We work hard to keep Sayapatri running and correct, but it may sometimes be unavailable or have mistakes in it. As far as the law allows, we aren’t responsible for bookings lost because of that.',
      ],
    },
    {
      heading: 'Changes, and leaving',
      body: [
        'If these terms change in a way that matters, we’ll tell you in the app first.',
        'You can delete your account at any time from Settings: your listing comes down and open requests are answered. These terms are governed by the laws of Nepal.',
        'Questions? Write to us from Help and feedback, or reply to any message from our team.',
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
        'Vendors: how you sign in, the phone number requests go to, and your name; your business details, photos, packages, prices and calendar; your messages and quotes; and what you send for verification (links, past weddings, registration and documents).',
        'Payments: when you pay an advance in the app, the amount, the wallet you used (Khalti or eSewa) and the wallet’s reference for it. We never see your wallet PIN or password.',
        'Everyone: what you write to us from Help, the device token we use for notifications, your language, and a record of steps taken in the app (for example “opened a vendor”, “sent a request”), tied to a random id for your phone. We use that only to see where the app is hard to use.',
      ],
    },
    {
      heading: 'Who sees it',
      body: [
        'When you send a request, that vendor sees your names, who’s planning, the city, the date, your guest count, budget range and message. They never see your email or phone number unless you share it.',
        'Couples see a vendor’s listing once it’s verified. Verification documents are seen only by our review team.',
        'Reviews are public, with the first names on the wedding and the month.',
      ],
    },
    {
      heading: 'Who helps us run it',
      body: [
        'Supabase hosts our database, sign-in and photos. Google signs you in if you choose Google. Brevo sends sign-in codes by email, and a text message provider sends them by text. Expo delivers notifications. Khalti and eSewa handle advances paid in the app.',
        'When you ask Mala, what you type and your wedding’s city, dates, guest count, budget range and needs go to an AI model through OpenRouter, to write your mala. Not your names, email or phone number.',
        'When you ask Mala for help with your business (your page, a reply, your month or a caption), what you type, your business’s name, category, area, ceremonies, packages and prices and, for a reply, the family’s request (ceremony, date, guest count, budget and messages) go to an AI model through OpenRouter, to write a draft. Not your name, email or phone number. Nothing Mala writes goes on your page until you choose to use it.',
        'They handle your details only to provide their service to us. We don’t sell your details, and we don’t show ads.',
      ],
    },
    {
      heading: 'How long we keep it',
      body: [
        'As long as you have an account. The record of steps in the app is deleted after about a year.',
        'When a couple deletes their account, their wedding, requests, messages, bookings and reviews are deleted, including from vendors’ inboxes. When a vendor deletes theirs, the listing comes down, any open requests are answered, and couples keep the conversations they had with the business.',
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
