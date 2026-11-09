-- Nineteen more kinds of vendor, from wedding cards to guest stays (27 in all).
-- On its own because Postgres can't use a new enum value in the transaction that adds it; the
-- next migration (abroad) uses them.

alter type public.category add value if not exists 'planner';
alter type public.category add value if not exists 'astrologer';
alter type public.category add value if not exists 'mandap';
alter type public.category add value if not exists 'flowers';
alter type public.category add value if not exists 'bridal_wear';
alter type public.category add value if not exists 'groom_wear';
alter type public.category add value if not exists 'jewellery';
alter type public.category add value if not exists 'cards';
alter type public.category add value if not exists 'video_invites';
alter type public.category add value if not exists 'gifts';
alter type public.category add value if not exists 'dj';
alter type public.category add value if not exists 'singers';
alter type public.category add value if not exists 'choreography';
alter type public.category add value if not exists 'emcee';
alter type public.category add value if not exists 'sweets';
alter type public.category add value if not exists 'photo_booth';
alter type public.category add value if not exists 'transport';
alter type public.category add value if not exists 'stays';
alter type public.category add value if not exists 'reels';
