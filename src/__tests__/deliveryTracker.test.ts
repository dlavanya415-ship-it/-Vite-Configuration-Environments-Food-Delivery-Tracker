import {describe, expect, it} from 'vitest';
import {resolveRuntimeConfig} from '@config/env';
import {seedDeliveries} from '@data/seedDeliveries';
import {queryDeliveries} from '@utils/deliveryEngine';
import {sanitizeSearchQuery, validateDeliveryQuery} from '@utils/validation';
import {ErrorBoundary} from '@components/ErrorBoundary';
import rawConfig from '../../config/tracker.config.json';

const ENGINE_OPTIONS = {
  limits: {
    maxQueryLength: rawConfig.maxQueryLength,
    defaultPageSize: rawConfig.defaultPageSize,
    maxPageSize: rawConfig.maxPageSize,
  },
  budgets: rawConfig.performanceBudgets,
};

describe('Delivery Tracker — seeding & determinism', () => {
  it('seeds exactly 35,000 deterministic records within seed performance budget', () => {
    const first = seedDeliveries(rawConfig.datasetSize, rawConfig.seedValue);
    const second = seedDeliveries(rawConfig.datasetSize, rawConfig.seedValue);

    expect(first.records).toHaveLength(35_000);
    expect(second.records).toHaveLength(35_000);
    expect(first.records[0].orderId).toBe(second.records[0].orderId);
    expect(first.records[34_999].customerName).toBe(second.records[34_999].customerName);
    expect(first.seedMs).toBeLessThanOrEqual(rawConfig.performanceBudgets.seedMaxMs);
  });

  it('handles zero and negative seed counts gracefully', () => {
    expect(seedDeliveries(0, 123).records).toEqual([]);
    expect(seedDeliveries(-100, 123).records).toEqual([]);
    expect(seedDeliveries(Number.NaN, 123).records).toEqual([]);
  });
});

describe('Delivery Tracker — empty datasets & null/invalid inputs', () => {
  it('returns safe empty page metadata for empty datasets', () => {
    const res = queryDeliveries([], {query: 'pizza', page: 5, pageSize: 25}, ENGINE_OPTIONS);
    expect(res.totalRecords).toBe(0);
    expect(res.totalMatched).toBe(0);
    expect(res.items).toEqual([]);
    expect(res.page).toBe(1);
    expect(res.totalPages).toBe(1);
    expect(res.startIndex).toBe(0);
    expect(res.endIndex).toBe(0);
    expect(res.avgEtaMinutes).toBe(0);
  });

  it('handles null or undefined datasets without throwing', () => {
    const nullRes = queryDeliveries(null, null, ENGINE_OPTIONS);
    const undefRes = queryDeliveries(undefined, undefined, ENGINE_OPTIONS);
    expect(nullRes.totalRecords).toBe(0);
    expect(undefRes.totalRecords).toBe(0);
  });

  it('sanitizes null, undefined, non-string, and control-character queries', () => {
    expect(sanitizeSearchQuery(null, 80)).toEqual({query: '', warning: null});
    expect(sanitizeSearchQuery(undefined, 80)).toEqual({query: '', warning: null});
    expect(sanitizeSearchQuery(42, 80).query).toBe('');
    expect(sanitizeSearchQuery(42, 80).warning).toBeTruthy();
    expect(sanitizeSearchQuery('  hello\u0000world\n  ', 80).query).toBe('hello world');
  });

  it('caps oversized queries exceeding maxQueryLength and emits a warning', () => {
    const oversized = 'A'.repeat(rawConfig.maxQueryLength + 60);
    const result = sanitizeSearchQuery(oversized, rawConfig.maxQueryLength);
    expect(result.query).toHaveLength(rawConfig.maxQueryLength);
    expect(result.warning).toContain(String(rawConfig.maxQueryLength));
  });

  it('treats XSS-like query strings purely as literal text', () => {
    const {records} = seedDeliveries(500, rawConfig.seedValue);
    const xssQuery = '<script>alert("xss")</script>';
    const res = queryDeliveries(records, {query: xssQuery}, ENGINE_OPTIONS);
    expect(res.totalMatched).toBe(0);
    expect(res.query.query).toBe(xssQuery);
  });

  it('clamps out-of-bounds page and pageSize values and resets invalid enums', () => {
    const validated = validateDeliveryQuery(
      {
        status: 'Teleported',
        zone: 'Mars Colony',
        sortField: '__proto__',
        sortDirection: 'sideways',
        page: -10,
        pageSize: 9999,
      },
      ENGINE_OPTIONS.limits
    );

    expect(validated.status).toBe('all');
    expect(validated.zone).toBe('all');
    expect(validated.sortField).toBe('placedAt');
    expect(validated.sortDirection).toBe('desc');
    expect(validated.requestedPage).toBe(1);
    expect(validated.pageSize).toBe(rawConfig.maxPageSize);
    expect(validated.warnings.length).toBeGreaterThanOrEqual(5);
  });

  it('handles NaN and Infinity page inputs cleanly', () => {
    const res = validateDeliveryQuery(
      {page: Number.NaN, pageSize: Number.POSITIVE_INFINITY},
      ENGINE_OPTIONS.limits
    );
    expect(res.requestedPage).toBe(1);
    expect(res.pageSize).toBe(rawConfig.defaultPageSize);
  });
});

describe('Delivery Tracker — 35,000-record filtering, pagination & performance budgets', () => {
  const {records, seedMs} = seedDeliveries(rawConfig.datasetSize, rawConfig.seedValue);

  it('filters and paginates 35,000 records within configured performance budgets', () => {
    const res = queryDeliveries(
      records,
      {
        query: 'Harbor',
        status: 'all',
        zone: 'Downtown Core',
        sortField: 'totalCents',
        sortDirection: 'desc',
        page: 1,
        pageSize: 25,
      },
      {...ENGINE_OPTIONS, seedMs}
    );

    expect(res.totalRecords).toBe(35_000);
    expect(res.totalMatched).toBeGreaterThan(0);
    expect(res.items.length).toBeLessThanOrEqual(25);
    expect(res.timings.filterMs).toBeLessThanOrEqual(rawConfig.performanceBudgets.filterMaxMs);
    expect(res.timings.sortMs).toBeLessThanOrEqual(rawConfig.performanceBudgets.sortMaxMs);
    expect(res.timings.paginateMs).toBeLessThanOrEqual(rawConfig.performanceBudgets.paginateMaxMs);
    expect(res.timings.totalMs).toBeLessThanOrEqual(rawConfig.performanceBudgets.totalQueryMaxMs);
    expect(res.timings.withinTotalBudget).toBe(true);
  });

  it('clamps page numbers past totalPages to the final valid page', () => {
    const res = queryDeliveries(records, {page: 999_999, pageSize: 50}, ENGINE_OPTIONS);
    expect(res.page).toBe(res.totalPages);
    expect(res.items.length).toBeGreaterThan(0);
    expect(res.items.length).toBeLessThanOrEqual(50);
    expect(res.query.warnings.some((w) => w.includes('last available page'))).toBe(true);
  });

  it('guarantees consistent descending sort ordering across page boundaries', () => {
    const res = queryDeliveries(
      records,
      {sortField: 'totalCents', sortDirection: 'desc', page: 1, pageSize: 100},
      ENGINE_OPTIONS
    );
    for (let i = 1; i < res.items.length; i += 1) {
      expect(res.items[i - 1].totalCents).toBeGreaterThanOrEqual(res.items[i].totalCents);
    }
  });
});

describe('Environment config loader & ErrorBoundary', () => {
  it('resolves valid environment modes and rejects unsafe URL schemes', () => {
    const devConfig = resolveRuntimeConfig({
      VITE_APP_ENV: 'development',
      VITE_API_BASE_URL: 'http://localhost:3000/api/',
      VITE_DATASET_SIZE: '35000',
    });
    expect(devConfig.env).toBe('development');
    expect(devConfig.apiBaseUrl).toBe('http://localhost:3000/api');

    const unsafeConfig = resolveRuntimeConfig({
      VITE_APP_ENV: 'production',
      VITE_API_BASE_URL: 'javascript:alert(1)',
      VITE_MAX_PAGE_SIZE: '-5',
    });
    expect(unsafeConfig.apiBaseUrl).toBe('https://api.routepulse.example/v1');
    expect(unsafeConfig.maxPageSize).toBe(rawConfig.maxPageSize);
  });

  it('derives safe fallback state in ErrorBoundary on render error', () => {
    const state = ErrorBoundary.getDerivedStateFromError(new Error('Boom during render'));
    expect(state.hasError).toBe(true);
    expect(state.message).toBe('Boom during render');
  });
});
