-- OWNER: Person A. Demo seed (fictional people, example.in emails). Re-runnable.
insert into public.users (id, full_name, email, phone, address, city, retention_expires_at) values
  ('user_402', 'Ananya Kulkarni', 'ananya.k@example.in', '+919800000210', '12 Prabhat Road, Erandwane', 'Pune',    now() + interval '1 year'),
  ('user_108', 'Rohan Verma',     'rohan.v@example.in',  '+919900000108', '44 Hazratganj Lane',         'Lucknow', now() + interval '1 year'),
  ('user_315', 'Meera Nair',      'meera.n@example.in',  null,            '7 MG Road, Ernakulam',       'Kochi',   now() + interval '1 year')
on conflict (id) do nothing;

insert into public.consents (user_id, purpose, fields, granted) values
  ('user_402', 'promotional_sms', array['phone'],            true),
  ('user_402', 'order_delivery',  array['email','address'],  true),
  ('user_402', 'click_analytics', array['analytics_events'], false),
  ('user_108', 'promotional_sms', array['phone'],            true),
  ('user_108', 'order_delivery',  array['email','address'],  true),
  ('user_108', 'click_analytics', array['analytics_events'], true),
  ('user_315', 'promotional_sms', array['phone'],            false),
  ('user_315', 'order_delivery',  array['email','address'],  true),
  ('user_315', 'click_analytics', array['analytics_events'], false)
on conflict (user_id, purpose) do nothing;

-- Ledger rows are NOT seeded in SQL: they must be appended by the API so hashes are computed
-- with the canonical Node algorithm (src/lib/server/hash-chain.ts).
