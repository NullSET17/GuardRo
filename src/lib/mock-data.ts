import type {
  BreachIncident,
  ConsentPurpose,
  CustomerId,
  GovernanceSnapshot,
  LedgerEntry,
  LedgerEventType,
  MarketingActionResult,
  Product,
  PurposeKey,
} from "@/types/domain";

/**
 * OWNER: Person C (UI reads from here). Stage Demo Fallback data used by Person B when the
 * network/API is unavailable. Ledger hashes below are REAL SHA-256 links computed with the exact
 * algorithm in src/lib/server/hash-chain.ts — verifyChain() returns valid for every sample.
 * Contains NO real personal data.
 */

export const DISCLAIMERS = {
  guidanceOnly: "Guidance tool only — does not certify legal compliance.",
  scopeLimitation:
    "Scope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.",
} as const;

export const BLOCKED_MESSAGE = "403 Blocked by GuardRO Middleware";

export interface SignatureProduct {
  displaySku: string;
  orderSku: Product["sku"];
  name: string;
  nameHi: string;
  nameKn: string;
  category: string;
  categoryHi: string;
  categoryKn: string;
  description: string;
  descriptionHi: string;
  descriptionKn: string;
  priceInr: number;
  imageUrl: string;
}

export const SIGNATURE_PRODUCTS: readonly SignatureProduct[] = [
  {
    displaySku: "SB-COFFEE-499",
    orderSku: "SB-COFFEE-499",
    name: "South Indian Filter Coffee Kit",
    nameHi: "साउथ इंडियन फ़िल्टर कॉफ़ी किट",
    nameKn: "ದಕ್ಷಿಣ ಭಾರತೀಯ ಫಿಲ್ಟರ್ ಕಾಫಿ ಕಿಟ್",
    category: "Artisanal Pantry",
    categoryHi: "आर्टिसनल पैंट्री",
    categoryKn: "ಕಲಾತ್ಮಕ ಪ್ಯಾಂಟ್ರಿ",
    description: "Chikmagalur roast blend with brass South Indian decoction brewer.",
    descriptionHi: "चिकमगलूर रोस्ट कॉफ़ी और पारंपरिक पीतल फ़िल्टर सेट।",
    descriptionKn: "ಚಿಕ್ಕಮಗಳೂರು ರೋಸ್ಟ್ ಕಾಫಿ ಮತ್ತು ಸಾಂಪ್ರದಾಯಿಕ ಹಿತ್ತಾಳೆ ಫಿಲ್ಟರ್.",
    priceInr: 499,
    imageUrl: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&q=80",
  },
  {
    displaySku: "SB-KURTA-1299",
    orderSku: "SB-KURTA-1299",
    name: "Handloom Cotton Kurta",
    nameHi: "हथकरघा सूती कुर्ता",
    nameKn: "ಕೈಮಗ್ಗದ ಹತ್ತಿ ಕುರ್ತಾ",
    category: "Handcrafted Apparel",
    categoryHi: "हस्तनिर्मित परिधान",
    categoryKn: "ಕೈಮಗ್ಗದ ಉಡುಪು",
    description: "Breathable handspun cotton tailored for all-season everyday wear.",
    descriptionHi: "हर मौसम के लिए आरामदायक शुद्ध हथकरघा सूती कुर्ता।",
    descriptionKn: "ಎಲ್ಲಾ ಋತುಗಳಿಗೆ ಸೂಕ್ತವಾದ ಶುದ್ಧ ಕೈಮಗ್ಗದ ಹತ್ತಿ ಕುರ್ತಾ.",
    priceInr: 1299,
    imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
  },
  {
    displaySku: "SB-DIYA-799",
    orderSku: "SB-DIYA-799",
    name: "Handcrafted Brass Diya Set",
    nameHi: "हस्तनिर्मित पीतल दीया सेट",
    nameKn: "ಕೈಯಿಂದ ಮಾಡಿದ ಹಿತ್ತಾಳೆ ದೀಪಗಳ ಸೆಟ್",
    category: "Home & Festive",
    categoryHi: "होम और फेस्टिव",
    categoryKn: "ಮನೆ ಮತ್ತು ಹಬ್ಬ",
    description: "Set of 4 handcrafted Moradabad brass lamps for festive evenings.",
    descriptionHi: "त्योहारों के लिए मुरादाबाद कारीगरों द्वारा निर्मित 4 पीतल के दीये।",
    descriptionKn: "ಹಬ್ಬದ ಸಂಜೆಗಳಿಗಾಗಿ ಕುಶಲಕರ್ಮಿಗಳು ತಯಾರಿಸಿದ 4 ಹಿತ್ತಾಳೆ ದೀಪಗಳು.",
    priceInr: 799,
    imageUrl: "https://images.unsplash.com/photo-1605810230434-7631ac76ec81?w=800&q=80",
  },
  {
    displaySku: "SB-CHAI-599",
    orderSku: "SB-COFFEE-499",
    name: "Terracotta Chai Kulhad Set",
    nameHi: "टेराकोटा चाय कुल्हड़ सेट",
    nameKn: "ಟೆರಾಕೋಟಾ ಚಹಾ ಕುಲ್ಹಡ್ ಸೆಟ್",
    category: "Artisanal Pantry",
    categoryHi: "आर्टिसनल पैंट्री",
    categoryKn: "ಕಲಾತ್ಮಕ ಪ್ಯಾಂಟ್ರಿ",
    description: "Earthy kulhad-inspired cup and saucer set fired by Jaipur artisans.",
    descriptionHi: "जयपुर कारीगरों द्वारा तैयार मिट्टी के पारंपरिक चाय कुल्हड़ सेट।",
    descriptionKn: "ಜೈಪುರ ಕುಶಲಕರ್ಮಿಗಳು ತಯಾರಿಸಿದ ಸಾಂಪ್ರದಾಯಿಕ ಮಣ್ಣಿನ ಚಹಾ ಕಪ್ ಸೆಟ್.",
    priceInr: 599,
    imageUrl: "https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=800&q=80",
  },
];

export const KANNADA_CONSENT_COPY: Readonly<
  Record<PurposeKey, { title: string; plainLanguage: string }>
> = {
  promotional_sms: {
    title: "ಪ್ರಚಾರ ಎಸ್‌ಎಂಎಸ್",
    plainLanguage:
      "ನಿಮಗೆ ರಿಯಾಯಿತಿ ಕೊಡುಗೆಗಳನ್ನು ಕಳುಹಿಸಲು ಮಾತ್ರ ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆಯನ್ನು ಬಳಸುತ್ತೇವೆ. ಇದನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಲ್ಲಿಸಬಹುದು — ಆರ್ಡರ್‌ಗಳಿಗೆ ತೊಂದರೆಯಾಗುವುದಿಲ್ಲ.",
  },
  order_delivery: {
    title: "ಆರ್ಡರ್ ಡೆಲಿವರಿ ಮತ್ತು ರಸೀದಿಗಳು",
    plainLanguage:
      "ನಿಮ್ಮ ಆರ್ಡರ್‌ಗಳನ್ನು ತಲುಪಿಸಲು ಮತ್ತು ರಸೀದಿಗಳನ್ನು ಕಳುಹಿಸಲು ಮಾತ್ರ ನಿಮ್ಮ ಇಮೇಲ್ ಮತ್ತು ವಿಳಾಸವನ್ನು ಬಳಸುತ್ತೇವೆ.",
  },
  click_analytics: {
    title: "ಬ್ರೌಸಿಂಗ್ ಮತ್ತು ಕ್ಲಿಕ್ ವಿಶ್ಲೇಷಣೆ",
    plainLanguage:
      "ಸ್ಟೋರ್ ಅನುಭವವನ್ನು ಸುಧಾರಿಸಲು ನೀವು ಕ್ಲಿಕ್ ಮಾಡುವ ಕ್ರಿಯೆಗಳನ್ನು ಮಾತ್ರ ದಾಖಲಿಸುತ್ತೇವೆ. ಜಾಹೀರಾತುಗಳಿಲ್ಲ, ಡೇಟಾ ಮಾರಾಟವಿಲ್ಲ.",
  },
};

export const PRODUCTS: readonly Product[] = [
  {
    sku: "SB-COFFEE-499",
    name: "South Indian Filter Coffee Kit",
    nameHi: "साउथ इंडियन फ़िल्टर कॉफ़ी किट",
    priceInr: 499,
    imageUrl: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&q=80",
  },
  {
    sku: "SB-KURTA-1299",
    name: "Handloom Cotton Kurta",
    nameHi: "हथकरघा सूती कुर्ता",
    priceInr: 1299,
    imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
  },
  {
    sku: "SB-DIYA-799",
    name: "Handcrafted Brass Diya Set",
    nameHi: "हस्तनिर्मित पीतल दीया सेट",
    priceInr: 799,
    imageUrl: "https://images.unsplash.com/photo-1605810230434-7631ac76ec81?w=800&q=80",
  },
];

export const CONSENT_PURPOSES: readonly ConsentPurpose[] = [
  {
    key: "promotional_sms",
    fields: ["phone"],
    title: { en: "Promotional SMS", hi: "प्रचार एसएमएस" },
    plainLanguage: {
      en: "We use your phone number only to text you offers. Turn this off any time — orders still work.",
      hi: "हम आपका फ़ोन नंबर केवल ऑफ़र भेजने के लिए उपयोग करते हैं। इसे कभी भी बंद करें — ऑर्डर फिर भी चलते रहेंगे।",
    },
  },
  {
    key: "order_delivery",
    fields: ["email", "address"],
    title: { en: "Order Delivery & Invoices", hi: "ऑर्डर डिलीवरी और चालान" },
    plainLanguage: {
      en: "We use your email and address only to deliver your orders and send invoices.",
      hi: "हम आपका ईमेल और पता केवल आपके ऑर्डर पहुँचाने और चालान भेजने के लिए उपयोग करते हैं।",
    },
  },
  {
    key: "click_analytics",
    fields: ["analytics_events"],
    title: { en: "Click Analytics", hi: "क्लिक एनालिटिक्स" },
    plainLanguage: {
      en: "We record which buttons you click to improve the store. No ads, no selling.",
      hi: "स्टोर बेहतर बनाने के लिए हम रिकॉर्ड करते हैं कि आप कौन से बटन दबाते हैं। कोई विज्ञापन नहीं, कोई बिक्री नहीं।",
    },
  },
];

const GENESIS = "0".repeat(64);

function entry(
  id: number,
  userId: CustomerId,
  eventType: LedgerEventType,
  purpose: PurposeKey,
  payloadText: string,
  hashedAt: string,
  previousHash: string,
  currentHash: string,
): LedgerEntry {
  return { id, userId, eventType, purpose, payloadText, hashedAt, previousHash, currentHash };
}

const P_DELIVERY = '{"fields":["email","address"],"via":"consent_card"}';
const P_SMS = '{"fields":["phone"],"via":"consent_card"}';
const P_ANALYTICS = '{"fields":["analytics_events"],"via":"consent_card"}';
const P_BLOCKED = '{"action":"marketing_sms","outcome":"403 Blocked by GuardRO Middleware"}';

const H = {
  a1: "d31f0f9815d51c00278c7a95d1546643c2285381a8a00a049a4020ce8b6fd351",
  a2: "cdfa6e4faf6c84c2d9f7c73069aba0ddd18ba3be989977334080757e5d49ad8a",
  a3: "6a7e98db3b58ff0f8c50fd27cbe5a71ac6eb4332dab927f316b7d27e1d1cc458",
  a4: "e4fc7abf5f866f0d54da14c27d3fb6871cd2b2ad3531e02bdfdc9e8294463185",
  b1: "e6d93c23e545e6b1c1e5f5fae63d16d2ed221c78a623a321765c2ce79f3c68e3",
  b2: "e450ef8ac040d9ea93673da820c153fb86ddbe1aed22ad4c78bd94888da6d3e0",
  b3: "e656dd53d9b77762ad6dd7227410d184038cf65827c8b6c5274b9aff9560d326",
  c1: "be9f918ae6483aeb0269be4679433cd312c2fcc8a0482d571f65dcc7cad35d7b",
  c2: "5bc4df1c09d56a0aed6795c0560b977b0a23de0d0cca491621d8d754fb5f3aec",
} as const;

export interface DemoSample {
  id: CustomerId;
  /** Chip label (Empty state shows 3 clickable demo chips). */
  label: string;
  snapshot: GovernanceSnapshot;
  fallbackMarketing: MarketingActionResult;
}

export const DEMO_SAMPLES: readonly DemoSample[] = [
  {
    id: "user_402",
    label: "user_402 — Ananya Kulkarni",
    snapshot: {
      customer: {
        id: "user_402",
        displayName: "Ananya Kulkarni",
        fullName: "Ananya Kulkarni",
        maskedEmail: "vinayss8147@gmail.com",
        maskedPhone: "+91 98•••••210",
        city: "Pune",
        isAnonymized: false,
        erasedAt: null,
        anonymizedLabel: null,
        retentionExpiresAt: "2027-12-01T09:00:00.000Z",
      },
      consents: [
        { purpose: "promotional_sms", granted: false, updatedAt: "2026-12-10T14:30:00.000Z" },
        { purpose: "order_delivery", granted: true, updatedAt: "2026-12-01T09:00:00.000Z" },
        { purpose: "click_analytics", granted: false, updatedAt: "2026-12-01T09:00:00.000Z" },
      ],
      ledger: [
        entry(1, "user_402", "GRANTED", "order_delivery", P_DELIVERY, "2026-12-01T09:00:00.000Z", GENESIS, H.a1),
        entry(2, "user_402", "GRANTED", "promotional_sms", P_SMS, "2026-12-01T09:00:05.000Z", H.a1, H.a2),
        entry(3, "user_402", "WITHDRAWN", "promotional_sms", P_SMS, "2026-12-10T14:30:00.000Z", H.a2, H.a3),
        entry(4, "user_402", "BLOCKED_ACTION", "promotional_sms", P_BLOCKED, "2026-12-10T14:31:12.000Z", H.a3, H.a4),
      ],
      chainValid: true,
      lineage: {
        layer1Postgres: "present",
        layer2Storage: "present",
        storageObjectCount: 3,
        activityCacheRows: 12,
        intactOrdersCount: 2,
      },
      activeOrdersCount: 2,
      orders: [
        {
          id: 1,
          orderNumber: "SB-901",
          userId: "user_402",
          productSku: "SB-COFFEE-499",
          productName: "Filter Coffee Kit",
          amountInr: 499,
          createdAt: "2026-12-05T10:15:00.000Z",
        },
        {
          id: 2,
          orderNumber: "SB-904",
          userId: "user_402",
          productSku: "SB-DIYA-799",
          productName: "Brass Diya Set",
          amountInr: 799,
          createdAt: "2026-12-10T14:20:00.000Z",
        },
      ],
      artifacts: [
        { id: "art-402-1", path: "user_402/session-analytics.json", deleted: false },
        { id: "art-402-2", path: "user_402/invoices/SB-901.json", deleted: false },
        { id: "art-402-3", path: "user_402/invoices/SB-904.json", deleted: false },
      ],
    },
    fallbackMarketing: { allowed: false, message: BLOCKED_MESSAGE, ledgerEntry: null },
  },
  {
    id: "user_108",
    label: "user_108 — Rohan Verma",
    snapshot: {
      customer: {
        id: "user_108",
        displayName: "Rohan Verma",
        fullName: "Rohan Verma",
        maskedEmail: "ramogh38@gmail.com",
        maskedPhone: "+91 99•••••108",
        city: "Lucknow",
        isAnonymized: false,
        erasedAt: null,
        anonymizedLabel: null,
        retentionExpiresAt: "2027-11-20T11:00:00.000Z",
      },
      consents: [
        { purpose: "promotional_sms", granted: true, updatedAt: "2026-11-20T11:00:04.000Z" },
        { purpose: "order_delivery", granted: true, updatedAt: "2026-11-20T11:00:00.000Z" },
        { purpose: "click_analytics", granted: true, updatedAt: "2026-11-20T11:00:09.000Z" },
      ],
      ledger: [
        entry(5, "user_108", "GRANTED", "order_delivery", P_DELIVERY, "2026-11-20T11:00:00.000Z", GENESIS, H.b1),
        entry(6, "user_108", "GRANTED", "promotional_sms", P_SMS, "2026-11-20T11:00:04.000Z", H.b1, H.b2),
        entry(7, "user_108", "GRANTED", "click_analytics", P_ANALYTICS, "2026-11-20T11:00:09.000Z", H.b2, H.b3),
      ],
      chainValid: true,
      lineage: {
        layer1Postgres: "present",
        layer2Storage: "present",
        storageObjectCount: 5,
        activityCacheRows: 21,
        intactOrdersCount: 1,
      },
      activeOrdersCount: 1,
      orders: [
        {
          id: 1,
          orderNumber: "SB-812",
          userId: "user_108",
          productSku: "SB-KURTA-1299",
          productName: "Handloom Cotton Kurta",
          amountInr: 1299,
          createdAt: "2026-11-22T12:00:00.000Z",
        },
      ],
      artifacts: [
        { id: "art-108-1", path: "user_108/session-analytics.json", deleted: false },
        { id: "art-108-2", path: "user_108/invoices/SB-812.json", deleted: false },
        { id: "art-108-3", path: "user_108/clickstream/2026-11.json", deleted: false },
        { id: "art-108-4", path: "user_108/support/ticket-108.txt", deleted: false },
        { id: "art-108-5", path: "user_108/cache/prefs.json", deleted: false },
      ],
    },
    fallbackMarketing: { allowed: true, message: "Simulated SMS queued (consent: GRANTED)", ledgerEntry: null },
  },
  {
    id: "user_315",
    label: "user_315 — Meera Nair",
    snapshot: {
      customer: {
        id: "user_315",
        displayName: "Meera Nair",
        fullName: "Meera Nair",
        maskedEmail: "vinayakumarkulageri@gmail.com",
        maskedPhone: null,
        city: "Kochi",
        isAnonymized: false,
        erasedAt: null,
        anonymizedLabel: null,
        retentionExpiresAt: "2027-10-05T08:15:00.000Z",
      },
      consents: [
        { purpose: "promotional_sms", granted: false, updatedAt: "2026-10-05T08:15:00.000Z" },
        { purpose: "order_delivery", granted: true, updatedAt: "2026-10-05T08:15:00.000Z" },
        { purpose: "click_analytics", granted: false, updatedAt: "2026-10-06T19:45:00.000Z" },
      ],
      ledger: [
        entry(8, "user_315", "GRANTED", "order_delivery", P_DELIVERY, "2026-10-05T08:15:00.000Z", GENESIS, H.c1),
        entry(9, "user_315", "WITHDRAWN", "click_analytics", P_ANALYTICS, "2026-10-06T19:45:00.000Z", H.c1, H.c2),
      ],
      chainValid: true,
      lineage: {
        layer1Postgres: "present",
        layer2Storage: "present",
        storageObjectCount: 1,
        activityCacheRows: 4,
        intactOrdersCount: 3,
      },
      activeOrdersCount: 3,
      orders: [
        {
          id: 1,
          orderNumber: "SB-705",
          userId: "user_315",
          productSku: "SB-COFFEE-499",
          productName: "Filter Coffee Kit",
          amountInr: 499,
          createdAt: "2026-10-05T09:10:00.000Z",
        },
        {
          id: 2,
          orderNumber: "SB-709",
          userId: "user_315",
          productSku: "SB-DIYA-799",
          productName: "Brass Diya Set",
          amountInr: 799,
          createdAt: "2026-10-12T18:30:00.000Z",
        },
        {
          id: 3,
          orderNumber: "SB-714",
          userId: "user_315",
          productSku: "SB-KURTA-1299",
          productName: "Handloom Cotton Kurta",
          amountInr: 1299,
          createdAt: "2026-10-20T11:45:00.000Z",
        },
      ],
      artifacts: [
        { id: "art-315-1", path: "user_315/session-analytics.json", deleted: false },
      ],
    },
    fallbackMarketing: { allowed: false, message: BLOCKED_MESSAGE, ledgerEntry: null },
  },
];

/** Verified deterministic fallback for POST /api/breach/simulate (used when Gemini is unavailable). */
export const FALLBACK_INCIDENT: BreachIncident = {
  id: "INC-DEMO-0001",
  scenario: "bulk_export",
  rule: "Bulk Read > 50 user rows",
  rowsRead: 187,
  exposedUserIds: ["user_402", "user_108", "user_315"],
  exposedCustomerCount: 187,
  exposedFields: ["email", "phone", "address"],
  severity: "high",
  detectedAt: "2026-12-15T22:04:31.000Z",
  userAlert:
    "We detected an unusual bulk download of customer records at NammaCart. Your email, phone number and delivery address may have been viewed. Your payment details were not part of this data. Please be careful with calls or messages asking for OTPs. Guidance tool only — does not certify legal compliance.",
  regulatorDraft:
    "DRAFT — Personal Data Breach Intimation\nData Fiduciary: NammaCart (demo)\nDetected: 2026-12-15 22:04 UTC by GuardRO rule 'Bulk Read > 50 user rows'\nNature: Unauthorized bulk read/export of 187 customer rows\nPersonal data categories: email, phone, address\nAffected Data Principals: 187\nContainment: offending credential revoked; export endpoint rate-limited\nNotification to Data Principals: plain-language alert prepared\nScope limitation: Cannot remotely erase data copies already transferred to external third parties prior to revocation.\nGuidance tool only — does not certify legal compliance.",
  source: "fallback",
  latencyMs: 0,
};

export type UiState = "empty" | "loading" | "populated" | "error";

export function resolveUiState(params: {
  isLoading: boolean;
  error: string | null;
  hasData: boolean;
}): UiState {
  if (params.isLoading) return "loading";
  if (params.error) return "error";
  if (!params.hasData) return "empty";
  return "populated";
}

