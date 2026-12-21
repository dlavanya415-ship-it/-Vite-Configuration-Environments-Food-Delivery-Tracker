import {DELIVERY_STATUSES, DELIVERY_ZONES, type DeliveryRecord, type DeliveryStatus, type DeliveryZone} from '@data/types';

const FIRST_NAMES = [
  'Aarav', 'Maya', 'Liam', 'Sofia', 'Noah', 'Priya', 'Ethan', 'Hana',
  'Lucas', 'Zara', 'Mateo', 'Chloe', 'Arjun', 'Elena', 'Julian', 'Nadia',
  'Owen', 'Tessa', 'Daniel', 'Amira', 'Isaac', 'Rina', 'Caleb', 'Sora',
] as const;

const LAST_NAMES = [
  'Patel', 'Kim', 'Rivera', 'Chen', 'Okafor', 'Bennett', 'Silva', 'Haddad',
  'Nakamura', 'Morales', 'Singh', 'Kowalski', 'Alvarez', 'Brooks', 'Ibrahim', 'Park',
  'Foster', 'Nair', 'Gomez', 'Wright', 'Takahashi', 'Diaz', 'Campbell', 'Mehta',
] as const;

const RESTAURANTS: readonly {readonly name: string; readonly cuisine: string}[] = [
  {name: 'Harbor Noodle House', cuisine: 'Ramen'},
  {name: 'Saffron Oven', cuisine: 'Indian'},
  {name: 'Cedar & Ember Grill', cuisine: 'Mediterranean'},
  {name: 'Bistro Marais', cuisine: 'French'},
  {name: 'Kanso Sushi Bar', cuisine: 'Japanese'},
  {name: 'Mercato Trattoria', cuisine: 'Italian'},
  {name: 'Greenleaf Bowl Co.', cuisine: 'Salads'},
  {name: 'Verdant Taqueria', cuisine: 'Mexican'},
  {name: 'Copper Kettle Pho', cuisine: 'Vietnamese'},
  {name: 'Boulangerie Nord', cuisine: 'Bakery'},
  {name: 'Seoul Street Kitchen', cuisine: 'Korean'},
  {name: 'Stone Mill Pizza', cuisine: 'Pizza'},
  {name: 'Spice Route Dumplings', cuisine: 'Chinese'},
  {name: 'Coastline Poke', cuisine: 'Hawaiian'},
  {name: 'Tamarind Table', cuisine: 'Thai'},
  {name: 'Ironworks Smokehouse', cuisine: 'Barbecue'},
];

const COURIER_FIRST = [
  'Devon', 'Mina', 'Carlos', 'Freya', 'Tariq', 'Grace', 'Jules', 'Ravi',
  'Nora', 'Samir', 'Ellie', 'Kieran', 'Yuki', 'Victor', 'Leila', 'Marco',
] as const;

const COURIER_LAST = [
  'Reed', 'Cho', 'Vargas', 'Lind', 'Farid', 'Hayes', 'Mendes', 'Sharma',
  'Vega', 'Dutta', 'Quinn', 'Osei', 'Sato', 'Rojas', 'Katz', 'Bauer',
] as const;

// Weighted distribution mirrors typical active food-delivery platform states.
const STATUS_POOL: readonly DeliveryStatus[] = [
  'Delivered', 'Delivered', 'Delivered', 'Delivered', 'Delivered',
  'In Transit', 'In Transit', 'In Transit',
  'Picked Up', 'Picked Up',
  'Preparing', 'Preparing',
  'Placed',
  'Delayed', 'Delayed',
  'Cancelled',
];

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeedResult {
  readonly records: readonly DeliveryRecord[];
  readonly seedMs: number;
}

const REFERENCE_TIMESTAMP_MS = Date.UTC(2026, 11, 21, 12, 0, 0);
const WINDOW_MS = 72 * 60 * 60 * 1000;

function formatCompactIso(timestampMs: number): string {
  const iso = new Date(timestampMs).toISOString();
  return iso.slice(0, 16).replace('T', ' ');
}

export function seedDeliveries(count: number, seedValue: number): SeedResult {
  const safeCount = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  const start = performance.now();

  if (safeCount === 0) {
    return {
      records: [],
      seedMs: Number((performance.now() - start).toFixed(2)),
    };
  }

  const rng = createMulberry32(seedValue);
  const records = new Array<DeliveryRecord>(safeCount);

  for (let i = 0; i < safeCount; i += 1) {
    const orderNumber = 100000 + i;
    const orderId = `RP-${orderNumber}`;
    const first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
    const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
    const customerName = `${first} ${last}`;

    const restaurant = RESTAURANTS[Math.floor(rng() * RESTAURANTS.length)];
    const courierFirst = COURIER_FIRST[Math.floor(rng() * COURIER_FIRST.length)];
    const courierLast = COURIER_LAST[Math.floor(rng() * COURIER_LAST.length)];
    const courierName = `${courierFirst} ${courierLast}`;

    const status = STATUS_POOL[Math.floor(rng() * STATUS_POOL.length)];
    const zone: DeliveryZone = DELIVERY_ZONES[Math.floor(rng() * DELIVERY_ZONES.length)];

    const itemCount = 1 + Math.floor(rng() * 6);
    const totalCents = 1150 + itemCount * (550 + Math.floor(rng() * 900));
    const distanceKm = Number((0.6 + rng() * 14.4).toFixed(1));
    const baseEta = Math.round(12 + distanceKm * 2.8 + itemCount * 1.5);
    const delayed = status === 'Delayed' || (status === 'In Transit' && baseEta > 48);
    const etaMinutes =
      status === 'Delivered' || status === 'Cancelled'
        ? 0
        : status === 'Delayed'
          ? baseEta + 14 + Math.floor(rng() * 20)
          : baseEta;

    const placedAt = REFERENCE_TIMESTAMP_MS - Math.floor(rng() * WINDOW_MS);
    const placedIso = formatCompactIso(placedAt);

    records[i] = {
      orderId,
      customerName,
      restaurantName: restaurant.name,
      cuisine: restaurant.cuisine,
      courierName,
      status,
      zone,
      itemCount,
      totalCents,
      distanceKm,
      etaMinutes,
      placedAt,
      placedIso,
      delayed,
      searchIndex: `${orderId} ${customerName} ${restaurant.name} ${restaurant.cuisine} ${courierName} ${zone} ${status}`.toLowerCase(),
    };
  }

  return {
    records,
    seedMs: Number((performance.now() - start).toFixed(2)),
  };
}

export {DELIVERY_STATUSES, DELIVERY_ZONES};
