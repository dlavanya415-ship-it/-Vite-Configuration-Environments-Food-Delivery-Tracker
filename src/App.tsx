import {lazy, Suspense, useCallback, useMemo, useState} from 'react';
import {RotateCw} from 'lucide-react';
import brandMarkUrl from '@assets/brand-mark.svg';
import {ErrorBoundary} from '@components/ErrorBoundary';
import {OrdersView} from '@components/OrdersView';
import {trackerConfig} from '@config/env';
import {seedDeliveries} from '@data/seedDeliveries';
import type {DeliveryStatus, DeliveryZone, SortDirection, SortField} from '@data/types';
import {queryDeliveries} from '@utils/deliveryEngine';

const PerformanceView = lazy(() =>
  import('@components/PerformanceView').then((mod) => ({default: mod.PerformanceView}))
);
const ConfigView = lazy(() =>
  import('@components/ConfigView').then((mod) => ({default: mod.ConfigView}))
);

type ActiveTab = 'orders' | 'performance' | 'config';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('orders');
  const [seedOffset, setSeedOffset] = useState(0);

  const [rawQuery, setRawQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<DeliveryStatus | 'all'>('all');
  const [zoneFilter, setZoneFilter] = useState<DeliveryZone | 'all'>('all');
  const [delayedOnly, setDelayedOnly] = useState(false);
  const [sortField, setSortField] = useState<SortField>('placedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(trackerConfig.defaultPageSize);

  const seeded = useMemo(
    () => seedDeliveries(trackerConfig.datasetSize, trackerConfig.seedValue + seedOffset),
    [seedOffset]
  );

  const queryResult = useMemo(
    () =>
      queryDeliveries(
        seeded.records,
        {
          query: rawQuery,
          status: statusFilter,
          zone: zoneFilter,
          delayedOnly,
          sortField,
          sortDirection,
          page,
          pageSize,
        },
        {
          limits: {
            maxQueryLength: trackerConfig.maxQueryLength,
            defaultPageSize: trackerConfig.defaultPageSize,
            maxPageSize: trackerConfig.maxPageSize,
          },
          budgets: trackerConfig.performanceBudgets,
          seedMs: seeded.seedMs,
        }
      ),
    [seeded, rawQuery, statusFilter, zoneFilter, delayedOnly, sortField, sortDirection, page, pageSize]
  );

  const handleSort = useCallback(
    (field: SortField) => {
      if (field === sortField) {
        setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortField(field);
        setSortDirection(field === 'orderId' || field === 'status' ? 'asc' : 'desc');
      }
      setPage(1);
    },
    [sortField]
  );

  const handleQueryChange = useCallback((value: string) => {
    setRawQuery(value);
    setPage(1);
  }, []);

  const handleStatusChange = useCallback((value: DeliveryStatus | 'all') => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const handleZoneChange = useCallback((value: DeliveryZone | 'all') => {
    setZoneFilter(value);
    setPage(1);
  }, []);

  const handleDelayedOnlyChange = useCallback((value: boolean) => {
    setDelayedOnly(value);
    setPage(1);
  }, []);

  const handlePageSizeChange = useCallback((size: number) => {
    setPageSize(size);
    setPage(1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setRawQuery('');
    setStatusFilter('all');
    setZoneFilter('all');
    setDelayedOnly(false);
    setSortField('placedAt');
    setSortDirection('desc');
    setPage(1);
    setPageSize(trackerConfig.defaultPageSize);
  }, []);

  const handleReseed = useCallback(() => {
    setSeedOffset((prev) => prev + 1);
    setPage(1);
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-zone top bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-6">
          <a
            href="#orders"
            onClick={(event) => {
              event.preventDefault();
              setActiveTab('orders');
            }}
            className="inline-flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <img
              src={brandMarkUrl}
              alt=""
              width={24}
              height={24}
              referrerPolicy="no-referrer"
              className="h-6 w-6 shrink-0"
            />
            <span>RoutePulse</span>
          </a>

          <nav aria-label="Primary navigation" className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`border-b-2 py-5 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'orders'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('performance')}
              className={`border-b-2 py-5 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'performance'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Performance
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('config')}
              className={`border-b-2 py-5 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'config'
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              Configuration
            </button>
          </nav>

          <button
            type="button"
            onClick={handleReseed}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Re-seed {trackerConfig.datasetSize.toLocaleString()}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-6 py-8">
        <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {activeTab === 'orders'
                ? 'Food Delivery Tracker'
                : activeTab === 'performance'
                  ? 'Performance Budgets'
                  : 'Environment & Build Settings'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {trackerConfig.env} · Target {trackerConfig.buildMeta.target} · Seed{' '}
              <span className="font-mono tabular-nums">{trackerConfig.seedValue + seedOffset}</span>
              {' · '}
              <span className="font-mono tabular-nums">{seeded.seedMs.toFixed(1)} ms</span> initial seed
            </p>
          </div>
        </div>

        <ErrorBoundary
          key={activeTab}
          fallbackTitle="Tracker section encountered a render error"
          onReset={() => setActiveTab('orders')}
        >
          <Suspense
            fallback={
              <div className="border border-slate-200 bg-white px-6 py-12 text-sm text-slate-500">
                Loading view module...
              </div>
            }
          >
            {activeTab === 'orders' && (
              <OrdersView
                result={queryResult}
                rawQuery={rawQuery}
                statusFilter={statusFilter}
                zoneFilter={zoneFilter}
                delayedOnly={delayedOnly}
                sortField={sortField}
                sortDirection={sortDirection}
                maxQueryLength={trackerConfig.maxQueryLength}
                allowedPageSizes={trackerConfig.allowedPageSizes}
                maxPageSize={trackerConfig.maxPageSize}
                onQueryChange={handleQueryChange}
                onStatusChange={handleStatusChange}
                onZoneChange={handleZoneChange}
                onDelayedOnlyChange={handleDelayedOnlyChange}
                onSort={handleSort}
                onPageChange={setPage}
                onPageSizeChange={handlePageSizeChange}
                onResetFilters={handleResetFilters}
              />
            )}
            {activeTab === 'performance' && (
              <PerformanceView
                records={seeded.records}
                latestResult={queryResult}
                config={trackerConfig}
              />
            )}
            {activeTab === 'config' && <ConfigView config={trackerConfig} />}
          </Suspense>
        </ErrorBoundary>
      </main>

      <footer className="mx-auto max-w-[1360px] border-t border-slate-200 px-6 py-5 text-xs text-slate-500">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span>RoutePulse Delivery Tracker · Deterministic local dataset</span>
          <span className="font-mono tabular-nums">
            Max query {trackerConfig.maxQueryLength} chars · Max page {trackerConfig.maxPageSize} rows
          </span>
        </div>
      </footer>
    </div>
  );
}
