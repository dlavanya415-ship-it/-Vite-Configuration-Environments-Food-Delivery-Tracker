export const DELIVERY_STATUSES = [
  'Placed',
  'Preparing',
  'Picked Up',
  'In Transit',
  'Delivered',
  'Delayed',
  'Cancelled',
] as const;

export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DELIVERY_ZONES = [
  'Downtown Core',
  'North Harbor',
  'Westside Tech',
  'Midtown East',
  'Riverside',
  'Airport Corridor',
  'University District',
  'South Market',
] as const;

export type DeliveryZone = (typeof DELIVERY_ZONES)[number];

export const SORT_FIELDS = [
  'placedAt',
  'etaMinutes',
  'totalCents',
  'distanceKm',
  'orderId',
  'status',
] as const;

export type SortField = (typeof SORT_FIELDS)[number];
export type SortDirection = 'asc' | 'desc';

export interface DeliveryRecord {
  readonly orderId: string;
  readonly customerName: string;
  readonly restaurantName: string;
  readonly cuisine: string;
  readonly courierName: string;
  readonly status: DeliveryStatus;
  readonly zone: DeliveryZone;
  readonly itemCount: number;
  readonly totalCents: number;
  readonly distanceKm: number;
  readonly etaMinutes: number;
  readonly placedAt: number;
  readonly placedIso: string;
  readonly delayed: boolean;
  /** Precomputed normalized search text to keep 35k-record filtering fast. */
  readonly searchIndex: string;
}

export interface DeliveryQueryInput {
  readonly query?: unknown;
  readonly status?: unknown;
  readonly zone?: unknown;
  readonly delayedOnly?: unknown;
  readonly sortField?: unknown;
  readonly sortDirection?: unknown;
  readonly page?: unknown;
  readonly pageSize?: unknown;
}

export interface ValidatedDeliveryQuery {
  readonly query: string;
  readonly status: DeliveryStatus | 'all';
  readonly zone: DeliveryZone | 'all';
  readonly delayedOnly: boolean;
  readonly sortField: SortField;
  readonly sortDirection: SortDirection;
  readonly requestedPage: number;
  readonly pageSize: number;
  readonly warnings: readonly string[];
}

export interface TimingBreakdown {
  readonly seedMs: number;
  readonly filterMs: number;
  readonly sortMs: number;
  readonly paginateMs: number;
  readonly totalMs: number;
  readonly withinFilterBudget: boolean;
  readonly withinSortBudget: boolean;
  readonly withinPaginateBudget: boolean;
  readonly withinTotalBudget: boolean;
}

export interface StatusCounts {
  readonly all: number;
  readonly active: number;
  readonly delivered: number;
  readonly delayed: number;
  readonly cancelled: number;
}

export interface DeliveryPageResult {
  readonly items: readonly DeliveryRecord[];
  readonly totalMatched: number;
  readonly totalRecords: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly avgEtaMinutes: number;
  readonly grossValueCents: number;
  readonly statusCounts: StatusCounts;
  readonly query: ValidatedDeliveryQuery;
  readonly timings: TimingBreakdown;
}
