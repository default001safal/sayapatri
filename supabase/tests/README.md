# Database tests

Every migration in `../migrations`, applied in order to a throwaway Postgres 17, then tests of
who can see and change what. Nothing touches the hosted project.

```bash
cd supabase/tests
npm install
npm test               # everything
npm test -- B2         # only tests whose name contains "B2"
```

`shim.sql` stands in for the parts of Supabase the migrations lean on: the `anon`,
`authenticated` and `service_role` roles, `auth.users` and `auth.uid()`, the storage tables and
the realtime publication. A test becomes a signed-in user with `t.as(uid, sql)`; see the top of
`run.mjs` for the rest. `fixtures.mjs` builds two couples, a vendor with a live and a draft
listing, a stranger and an admin.

Each test runs in a transaction that is rolled back, so they can't leak into each other. CI runs
them on every push.
