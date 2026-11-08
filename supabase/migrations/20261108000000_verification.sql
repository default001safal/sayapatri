-- Verification is done online, not in person: a vendor sends photos, social pages, a website,
-- past weddings and (optionally) registration documents; our team reviews them and sets the badge.

create type public.verification_status as enum ('draft', 'submitted', 'needs_more', 'approved', 'rejected');

create table public.vendor_verifications (
  vendor_id uuid primary key references public.vendors (id) on delete cascade,
  status public.verification_status not null default 'draft',
  instagram text,
  facebook text,
  tiktok text,
  website text,
  -- Up to three past weddings: [{ "date_bs": "2083-08-12", "couple": "Sita & Nabin", "photos": ["path", …], "contact": "+977…" }]
  past_work jsonb not null default '[]',
  registration_no text,          -- company / PAN / VAT number, optional
  document_paths text[] not null default '{}',   -- in the private 'vendor-docs' bucket
  reviewer_note text,            -- what's missing when status = needs_more
  badge_month text,              -- BS month shown on the badge, e.g. 'Mangsir 2083'; set by the reviewer
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

alter table public.vendor_verifications enable row level security;

-- The vendor sees and edits their own, but cannot approve themselves.
create policy "vendor reads own verification" on public.vendor_verifications for select
  using (public.is_vendor_owner(vendor_id) or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));
create policy "vendor starts verification" on public.vendor_verifications for insert
  with check (public.is_vendor_owner(vendor_id) and status in ('draft', 'submitted'));
create policy "vendor edits until approved" on public.vendor_verifications for update
  using (public.is_vendor_owner(vendor_id) and status in ('draft', 'submitted', 'needs_more'))
  with check (status in ('draft', 'submitted'));
create policy "admin reviews" on public.vendor_verifications for update
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));

-- Approval stamps the badge month on the vendor and publishes them.
create function public.on_verification_approved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    update public.vendors
       set verified_in = coalesce(new.badge_month, verified_in), published = true
     where id = new.vendor_id;
    new.reviewed_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger verification_reviewed before update on public.vendor_verifications
  for each row execute function public.on_verification_approved();

-- Private bucket for registration documents; vendor uploads into their own folder, admins read.
insert into storage.buckets (id, name, public) values ('vendor-docs', 'vendor-docs', false) on conflict do nothing;
create policy "vendor docs upload" on storage.objects for insert with check (
  bucket_id = 'vendor-docs' and public.is_vendor_owner(((storage.foldername(name))[1])::uuid)
);
create policy "vendor docs read" on storage.objects for select using (
  bucket_id = 'vendor-docs' and (
    public.is_vendor_owner(((storage.foldername(name))[1])::uuid)
    or exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  )
);
