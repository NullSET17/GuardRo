-- OWNER: Person A (Team Lead & Backend Architect).
-- Synthetic ShopBharat × GuardRO seed dataset matching supabase/schema.sql.
-- Safe to re-run (idempotent INSERT ... ON CONFLICT DO NOTHING). Fictional data only.

-- ============================================================================
-- 1. USERS (Layer 1 — user_402 primary judging user + user_108 + user_315)
-- ============================================================================
insert into public.users (id, full_name, email, phone, address, retention_expires_at)
values
  (
    'user_402',
    'Ananya Kulkarni',
    'vinayss8147@gmail.com',
    '+91 99999 12402',
    '42 Indiranagar 2nd Stage, Bengaluru, KA 560038',
    now() + interval '180 days'
  ),
  (
    'user_108',
    'Rohan Verma',
    'ramogh38@gmail.com',
    '+91 99999 12108',
    '14 Koramangala 4th Block, Bengaluru, KA 560034',
    now() + interval '180 days'
  ),
  (
    'user_315',
    'Meera Nair',
    'vinayakumarkulageri@gmail.com',
    '+91 99999 12315',
    '88 Jayanagar 3rd Block, Bengaluru, KA 560011',
    now() - interval '1 day'
  )
on conflict (id) do nothing;

-- ============================================================================
-- 2. ORDERS (Layer 1 — preserved intact via ON DELETE RESTRICT on PII erasure)
-- ============================================================================
insert into public.orders (order_code, user_id, product_title, amount_inr)
values
  ('#SB-901', 'user_402', 'Filter Coffee Kit',     499),
  ('#SB-904', 'user_402', 'Brass Diya Set',        799),
  ('#SB-812', 'user_108', 'Handloom Cotton Kurta', 1299),
  ('#SB-705', 'user_315', 'Filter Coffee Kit',     499)
on conflict (order_code) do nothing;

-- ============================================================================
-- 3. CONSENTS (Layer 1 — point-by-point bilingual English + Hindi purposes)
-- ============================================================================
insert into public.consents (user_id, field_key, purpose_code, plain_title, plain_description, hindi_summary, granted)
values
  -- user_402 (Ananya Kulkarni): marketing_sms=true, order_fulfillment=true, behavioral_analytics=false
  (
    'user_402',
    'phone',
    'marketing_sms',
    'Promotional SMS',
    'We use your phone number only to send promotional offers. Turning this off never blocks orders.',
    'हम आपका फ़ोन नंबर केवल प्रचार ऑफ़र भेजने के लिए उपयोग करते हैं। इसे बंद करने पर ऑर्डर प्रभावित नहीं होंगे।',
    true
  ),
  (
    'user_402',
    'email, address',
    'order_fulfillment',
    'Order Delivery & Invoices',
    'We use your email and address only to deliver your orders and send invoices.',
    'हम आपका ईमेल और पता केवल आपके ऑर्डर पहुँचाने और चालान भेजने के लिए उपयोग करते हैं।',
    true
  ),
  (
    'user_402',
    'analytics_events',
    'behavioral_analytics',
    'Click Analytics',
    'We record which store actions you click to improve ShopBharat. No ads, no data selling.',
    'स्टोर अनुभव बेहतर बनाने के लिए हम आपके क्लिक रिकॉर्ड करते हैं। कोई विज्ञापन नहीं, कोई डेटा बिक्री नहीं।',
    false
  ),
  -- user_108 (Rohan Verma): all consents withdrawn
  (
    'user_108',
    'phone',
    'marketing_sms',
    'Promotional SMS',
    'We use your phone number only to send promotional offers. Turning this off never blocks orders.',
    'हम आपका फ़ोन नंबर केवल प्रचार ऑफ़र भेजने के लिए उपयोग करते हैं। इसे बंद करने पर ऑर्डर प्रभावित नहीं होंगे।',
    false
  ),
  (
    'user_108',
    'email, address',
    'order_fulfillment',
    'Order Delivery & Invoices',
    'We use your email and address only to deliver your orders and send invoices.',
    'हम आपका ईमेल और पता केवल आपके ऑर्डर पहुँचाने और चालान भेजने के लिए उपयोग करते हैं।',
    false
  ),
  (
    'user_108',
    'analytics_events',
    'behavioral_analytics',
    'Click Analytics',
    'We record which store actions you click to improve ShopBharat. No ads, no data selling.',
    'स्टोर अनुभव बेहतर बनाने के लिए हम आपके क्लिक रिकॉर्ड करते हैं। कोई विज्ञापन नहीं, कोई डेटा बिक्री नहीं।',
    false
  ),
  -- user_315 (Meera Nair): active consents ready for 1-year retention expiry simulation
  (
    'user_315',
    'phone',
    'marketing_sms',
    'Promotional SMS',
    'We use your phone number only to send promotional offers. Turning this off never blocks orders.',
    'हम आपका फ़ोन नंबर केवल प्रचार ऑफ़र भेजने के लिए उपयोग करते हैं। इसे बंद करने पर ऑर्डर प्रभावित नहीं होंगे।',
    true
  ),
  (
    'user_315',
    'email, address',
    'order_fulfillment',
    'Order Delivery & Invoices',
    'We use your email and address only to deliver your orders and send invoices.',
    'हम आपका ईमेल और पता केवल आपके ऑर्डर पहुँचाने और चालान भेजने के लिए उपयोग करते हैं।',
    true
  ),
  (
    'user_315',
    'analytics_events',
    'behavioral_analytics',
    'Click Analytics',
    'We record which store actions you click to improve ShopBharat. No ads, no data selling.',
    'स्टोर अनुभव बेहतर बनाने के लिए हम आपके क्लिक रिकॉर्ड करते हैं। कोई विज्ञापन नहीं, कोई डेटा बिक्री नहीं।',
    true
  )
on conflict (user_id, purpose_code) do nothing;

-- ============================================================================
-- 4. CONSENT HASH LOGS (Layer 1 — genesis SHA-256 chain entries)
-- Formula matches src/lib/guardro-middleware.ts:
--   sha256(userId|purposeCode|action|previousHash|timestamp)
-- Deterministic UUIDs keep seed re-runs idempotent without violating append-only trigger.
-- ============================================================================
insert into public.consent_hash_logs (id, user_id, purpose_code, action, previous_hash, current_hash, created_at)
values
  (
    '00000000-0000-4000-8000-000000000402',
    'user_402',
    'marketing_sms',
    'GRANTED',
    repeat('0', 64),
    encode(
      digest('user_402|marketing_sms|GRANTED|' || repeat('0', 64) || '|2026-12-01T09:00:00.000Z', 'sha256'),
      'hex'
    ),
    '2026-12-01T09:00:00.000Z'::timestamptz
  ),
  (
    '00000000-0000-4000-8000-000000000108',
    'user_108',
    'marketing_sms',
    'WITHDRAWN',
    repeat('0', 64),
    encode(
      digest('user_108|marketing_sms|WITHDRAWN|' || repeat('0', 64) || '|2026-12-05T11:30:00.000Z', 'sha256'),
      'hex'
    ),
    '2026-12-05T11:30:00.000Z'::timestamptz
  ),
  (
    '00000000-0000-4000-8000-000000000315',
    'user_315',
    'order_fulfillment',
    'GRANTED',
    repeat('0', 64),
    encode(
      digest('user_315|order_fulfillment|GRANTED|' || repeat('0', 64) || '|2025-12-18T08:15:00.000Z', 'sha256'),
      'hex'
    ),
    '2025-12-18T08:15:00.000Z'::timestamptz
  )
on conflict (id) do nothing;

-- ============================================================================
-- 5. ACTIVITY CACHE (Layer 2 — 2 seeded telemetry records for user_402)
-- ============================================================================
insert into public.activity_cache (id, user_id, event_type, payload)
values
  (
    '10000000-0000-4000-8000-000000000401',
    'user_402',
    'ORDER_PLACED',
    '{"orderCode":"#SB-901","productTitle":"Filter Coffee Kit","amountInr":499,"storageLayer":"LAYER_2_CACHE"}'::jsonb
  ),
  (
    '10000000-0000-4000-8000-000000000402',
    'user_402',
    'INVOICE_GENERATED',
    '{"orderCode":"#SB-904","productTitle":"Brass Diya Set","amountInr":799,"bucket":"user-artifacts","objectPath":"user_402/session-analytics.json"}'::jsonb
  )
on conflict (id) do nothing;

