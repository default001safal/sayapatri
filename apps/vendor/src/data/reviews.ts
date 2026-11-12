/**
 * SAMPLE DATA, demo mode only: what three couples said about the sample garden venue, so the
 * reviews screen has something in it. Real reviews come from the database (api.loadReviews).
 */
import type { CoupleReview } from '@/data/api';

export const SAMPLE_REVIEWS: CoupleReview[] = [
  {
    id: 'rv-sushma', authorName: 'Sushma & Bikash', weddingMonth: 'Kartik 2083', rating: 5,
    body: 'The lawn looked beautiful in the evening and the food was still hot at ten. Suman dai sorted the mandap the morning of, without any fuss.',
    reply: 'Thank you both! It was a lovely evening. Wishing you a long, happy life together.', repliedAt: '2026-11-08T09:00:00Z', createdAt: '2026-11-06T10:00:00Z',
  },
  {
    id: 'rv-nisha', authorName: 'Nisha & Prabin', weddingMonth: 'Kartik 2083', rating: 5,
    body: 'Parking was easy for 300 guests and the bridal room was a blessing. Would book again.',
    reply: null, repliedAt: null, createdAt: '2026-11-03T08:00:00Z',
  },
  {
    id: 'rv-rekha', authorName: 'Rekha & Sanjay', weddingMonth: 'Jestha 2083', rating: 4,
    body: 'Great venue and staff. The sound system cut out once during the speeches, but they fixed it quickly.',
    reply: null, repliedAt: null, createdAt: '2026-06-02T08:00:00Z',
  },
];
