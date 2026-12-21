import type {PerformanceBudgets} from '@config/env';
import type {
  DeliveryPageResult,
  DeliveryQueryInput,
  DeliveryRecord,
  SortDirection,
  SortField,
  StatusCounts,
} from '@data/types';
import {validateDeliveryQuery, type ValidationLimits} from '@utils/validation';

function compareRecords(
  a: DeliveryRecord,
  b: DeliveryRecord,
  field: SortField,
  direction: SortDirection
): number {
  let diff = 0;
  switch (field) {
    case 'placedAt':
      diff = a.placedAt - b.placedAt;
      break;
    case 'etaMinutes':
      diff = a.etaMinutes - b.etaMinutes;
      break;
    case 'totalCents':
      diff = a.totalCents - b.totalCents;
      break;
    case 'distanceKm':
      diff = a.distanceKm - b.distanceKm;
      break;
    case 'orderId':
      diff = a.orderId < b.orderId ? -1 : a.orderId > b.orderId ? 1 : 0;
      break;
    case 'status':
      diff = a.status < b.status ? -1 : a.status > b.status ? 1 : 0;
      break;
  }
  return direction === 'asc' ? diff : -diff;
}

export interface EngineOptions {
  readonly limits: ValidationLimits;
  readonly budgets: PerformanceBudgets;
  readonly seedMs?: number;
}

export function queryDeliveries(
  dataset: readonly DeliveryRecord[] | null | undefined,
  rawInput: DeliveryQueryInput | null | undefined,
  options: EngineOptions
): DeliveryPageResult {
  const safeDataset = Array.isArray(dataset) ? dataset : [];
  const validated = validateDeliveryQuery(rawInput, options.limits);
  const needle = validated.query.toLowerCase();
  const hasNeedle = needle.length > 0;

  const totalStart = performance.now();

  // Single-pass filter + status summary aggregation avoids scanning 35k rows multiple times.
  const filterStart = performance.now();
  const matched: DeliveryRecord[] = [];
  let active = 0;
  let delivered = 0;
  let delayed = 0;
  let cancelled = 0;
  let etaSum = 0;
  let etaCount = 0;
  let grossValueCents = 0;

  for (let i = 0; i < safeDataset.length; i += 1) {
    const record = safeDataset[i];
    if (record.status === 'Delivered') {
      delivered += 1;
    } else if (record.status === 'Cancelled') {
      cancelled += 1;
    } else {
      active += 1;
    }
    if (record.delayed) {
      delayed += 1;
    }

    if (validated.status !== 'all' && record.status !== validated.status) {
      continue;
    }
    if (validated.zone !== 'all' && record.zone !== validated.zone) {
      continue;
    }
    if (validated.delayedOnly && !record.delayed) {
      continue;
    }
    if (hasNeedle && !record.searchIndex.includes(needle)) {
      continue;
    }

    matched.push(record);
    grossValueCents += record.totalCents;
    if (record.etaMinutes > 0) {
      etaSum += record.etaMinutes;
      etaCount += 1;
    }
  }
  const filterMs = performance.now() - filterStart;

  const sortStart = performance.now();
  matched.sort((a, b) => compareRecords(a, b, validated.sortField, validated.sortDirection));
  const sortMs = performance.now() - sortStart;

  const paginateStart = performance.now();
  const totalMatched = matched.length;
  const totalPages = Math.max(1, Math.ceil(totalMatched / validated.pageSize));
  const warnings = [...validated.warnings];

  let page = validated.requestedPage;
  if (page > totalPages) {
    page = totalPages;
    if (totalMatched > 0) {
      warnings.push(`Page adjusted to last available page (${totalPages}).`);
    }
  }

  const startIndex = totalMatched === 0 ? 0 : (page - 1) * validated.pageSize;
  const endIndex = totalMatched === 0 ? 0 : Math.min(startIndex + validated.pageSize, totalMatched);
  const items = matched.slice(startIndex, endIndex);
  const paginateMs = performance.now() - paginateStart;

  const totalMs = performance.now() - totalStart;
  const seedMs = options.seedMs ?? 0;

  const statusCounts: StatusCounts = {
    all: safeDataset.length,
    active,
    delivered,
    delayed,
    cancelled,
  };

  return {
    items,
    totalMatched,
    totalRecords: safeDataset.length,
    page,
    pageSize: validated.pageSize,
    totalPages,
    startIndex: totalMatched === 0 ? 0 : startIndex + 1,
    endIndex,
    avgEtaMinutes: etaCount === 0 ? 0 : Math.round(etaSum / etaCount),
    grossValueCents,
    statusCounts,
    query: {
      ...validated,
      warnings,
    },
    timings: {
      seedMs: Number(seedMs.toFixed(2)),
      filterMs: Number(filterMs.toFixed(2)),
      sortMs: Number(sortMs.toFixed(2)),
      paginateMs: Number(paginateMs.toFixed(2)),
      totalMs: Number(totalMs.toFixed(2)),
      withinFilterBudget: filterMs <= options.budgets.filterMaxMs,
      withinSortBudget: sortMs <= options.budgets.sortMaxMs,
      withinPaginateBudget: paginateMs <= options.budgets.paginateMaxMs,
      withinTotalBudget: totalMs <= options.budgets.totalQueryMaxMs,
    },
  };
}
