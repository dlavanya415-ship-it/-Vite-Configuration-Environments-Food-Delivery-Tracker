import {
  DELIVERY_STATUSES,
  DELIVERY_ZONES,
  SORT_FIELDS,
  type DeliveryQueryInput,
  type DeliveryStatus,
  type DeliveryZone,
  type SortDirection,
  type SortField,
  type ValidatedDeliveryQuery,
} from '@data/types';

export interface ValidationLimits {
  readonly maxQueryLength: number;
  readonly defaultPageSize: number;
  readonly maxPageSize: number;
}

const VALID_STATUS_SET = new Set<string>(DELIVERY_STATUSES);
const VALID_ZONE_SET = new Set<string>(DELIVERY_ZONES);
const VALID_SORT_SET = new Set<string>(SORT_FIELDS);
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/g;

export function sanitizeSearchQuery(
  rawQuery: unknown,
  maxQueryLength: number
): {readonly query: string; readonly warning: string | null} {
  if (rawQuery === null || rawQuery === undefined) {
    return {query: '', warning: null};
  }

  if (typeof rawQuery !== 'string') {
    return {
      query: '',
      warning: 'Non-text search input ignored.',
    };
  }

  const stripped = rawQuery.replace(CONTROL_CHAR_REGEX, ' ').trim();
  if (stripped.length > maxQueryLength) {
    return {
      query: stripped.slice(0, maxQueryLength),
      warning: `Search query capped at ${maxQueryLength} characters.`,
    };
  }

  return {query: stripped, warning: null};
}

export function validateDeliveryQuery(
  input: DeliveryQueryInput | null | undefined,
  limits: ValidationLimits
): ValidatedDeliveryQuery {
  const warnings: string[] = [];
  const safeInput = input ?? {};

  const queryResult = sanitizeSearchQuery(safeInput.query, limits.maxQueryLength);
  if (queryResult.warning) {
    warnings.push(queryResult.warning);
  }

  let status: DeliveryStatus | 'all' = 'all';
  if (safeInput.status !== undefined && safeInput.status !== null && safeInput.status !== 'all') {
    if (typeof safeInput.status === 'string' && VALID_STATUS_SET.has(safeInput.status)) {
      status = safeInput.status as DeliveryStatus;
    } else {
      warnings.push('Unrecognized status filter reset to All.');
    }
  }

  let zone: DeliveryZone | 'all' = 'all';
  if (safeInput.zone !== undefined && safeInput.zone !== null && safeInput.zone !== 'all') {
    if (typeof safeInput.zone === 'string' && VALID_ZONE_SET.has(safeInput.zone)) {
      zone = safeInput.zone as DeliveryZone;
    } else {
      warnings.push('Unrecognized delivery zone reset to All.');
    }
  }

  const delayedOnly = safeInput.delayedOnly === true;

  let sortField: SortField = 'placedAt';
  if (safeInput.sortField !== undefined && safeInput.sortField !== null) {
    if (typeof safeInput.sortField === 'string' && VALID_SORT_SET.has(safeInput.sortField)) {
      sortField = safeInput.sortField as SortField;
    } else {
      warnings.push('Invalid sort field reset to order timestamp.');
    }
  }

  let sortDirection: SortDirection = 'desc';
  if (safeInput.sortDirection !== undefined && safeInput.sortDirection !== null) {
    if (safeInput.sortDirection === 'asc' || safeInput.sortDirection === 'desc') {
      sortDirection = safeInput.sortDirection;
    } else {
      warnings.push('Invalid sort direction reset to descending.');
    }
  }

  let pageSize = limits.defaultPageSize;
  if (safeInput.pageSize !== undefined && safeInput.pageSize !== null) {
    const parsedSize = Number(safeInput.pageSize);
    if (!Number.isFinite(parsedSize) || parsedSize < 1) {
      warnings.push(`Page size below 1 reset to ${limits.defaultPageSize}.`);
      pageSize = limits.defaultPageSize;
    } else if (parsedSize > limits.maxPageSize) {
      warnings.push(`Page size capped at max limit of ${limits.maxPageSize}.`);
      pageSize = limits.maxPageSize;
    } else {
      pageSize = Math.floor(parsedSize);
    }
  }

  let requestedPage = 1;
  if (safeInput.page !== undefined && safeInput.page !== null) {
    const parsedPage = Number(safeInput.page);
    if (!Number.isFinite(parsedPage) || parsedPage < 1) {
      warnings.push('Page index out of bounds; showing page 1.');
      requestedPage = 1;
    } else {
      requestedPage = Math.floor(parsedPage);
    }
  }

  return {
    query: queryResult.query,
    status,
    zone,
    delayedOnly,
    sortField,
    sortDirection,
    requestedPage,
    pageSize,
    warnings,
  };
}

export function formatCurrency(cents: number): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(safeCents / 100);
}
