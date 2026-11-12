/**
 * SAMPLE DATA, demo mode only: what couples said about the sample garden venue (the same three
 * the vendor app's demo shows). Real reviews come from the database (api.loadVendorReviews).
 */
import type { VendorReview } from '@/data/api';

export const SAMPLE_REVIEWS: Record<string, VendorReview[]> = {
  'garden-lawn': [
    {
      id: 'rv-sushma', authorName: 'Sushma & Bikash', weddingMonth: 'Kartik 2083', rating: 5,
      body: 'The lawn looked beautiful in the evening and the food was still hot at ten. Suman dai sorted the mandap the morning of, without any fuss.',
      reply: 'Thank you both! It was a lovely evening. Wishing you a long, happy life together.',
    },
    {
      id: 'rv-nisha', authorName: 'Nisha & Prabin', weddingMonth: 'Kartik 2083', rating: 5,
      body: 'Parking was easy for 300 guests and the bridal room was a blessing. Would book again.', reply: null,
    },
    {
      id: 'rv-rekha', authorName: 'Rekha & Sanjay', weddingMonth: 'Jestha 2083', rating: 4,
      body: 'Great venue and staff. The sound system cut out once during the speeches, but they fixed it quickly.', reply: null,
    },
  ],
};
