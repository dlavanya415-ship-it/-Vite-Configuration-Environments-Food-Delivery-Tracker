import {useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  X,
} from 'lucide-react';
import {
  DELIVERY_STATUSES,
  DELIVERY_ZONES,
  type DeliveryPageResult,
  type DeliveryRecord,
  type DeliveryStatus,
  type DeliveryZone,
  type SortDirection,
  type SortField,
} from '@data/types';
import {formatCurrency} from '@utils/validation';

interface OrdersViewProps {
  readonly result: DeliveryPageResult;
  readonly rawQuery: string;
  readonly statusFilter: DeliveryStatus | 'all';
  readonly zoneFilter: DeliveryZone | 'all';
  readonly delayedOnly: boolean;
  readonly sortField: SortField;
  readonly sortDirection: SortDirection;
  readonly maxQueryLength: number;
  readonly allowedPageSizes: readonly number[];
  readonly maxPageSize: number;
  readonly onQueryChange: (value: string) => void;
  readonly onStatusChange: (value: DeliveryStatus | 'all') => void;
  readonly onZoneChange: (value: DeliveryZone | 'all') => void;
  readonly onDelayedOnlyChange: (value: boolean) => void;
  readonly onSort: (field: SortField) => void;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (size: number) => void;
  readonly onResetFilters: () => void;
}

const STATUS_TEXT_CLASS: Record<DeliveryStatus, string> = {
  Delivered: 'text-emerald-700',
  'In Transit': 'text-slate-900',
  'Picked Up': 'text-slate-700',
  Preparing: 'text-slate-700',
  Placed: 'text-slate-600',
  Delayed: 'text-amber-700',
  Cancelled: 'text-red-700',
};

function SortIcon({
  field,
  activeField,
  direction,
}: {
  readonly field: SortField;
  readonly activeField: SortField;
  readonly direction: SortDirection;
}) {
  if (field !== activeField) {
    return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />;
  }
  return direction === 'asc' ? (
    <ArrowUp className="h-3.5 w-3.5 text-slate-900" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 text-slate-900" aria-hidden="true" />
  );
}

export function OrdersView({
  result,
  rawQuery,
  statusFilter,
  zoneFilter,
  delayedOnly,
  sortField,
  sortDirection,
  maxQueryLength,
  allowedPageSizes,
  maxPageSize,
  onQueryChange,
  onStatusChange,
  onZoneChange,
  onDelayedOnlyChange,
  onSort,
  onPageChange,
  onPageSizeChange,
  onResetFilters,
}: OrdersViewProps) {
  const [selectedOrder, setSelectedOrder] = useState<DeliveryRecord | null>(null);
  const [jumpInput, setJumpInput] = useState('');

  const hasActiveFilters =
    rawQuery.length > 0 || statusFilter !== 'all' || zoneFilter !== 'all' || delayedOnly;

  const handleJumpSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = Number(jumpInput);
    onPageChange(parsed);
    setJumpInput('');
  };

  return (
    <div className="space-y-6">
      {/* KPI summary row */}
      <section aria-label="Delivery summary metrics" className="grid grid-cols-2 border border-slate-200 bg-white lg:grid-cols-4">
        <div className="border-b border-r border-slate-200 p-5 lg:border-b-0">
          <p className="text-xs font-medium text-slate-500">Total Records</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {result.statusCounts.all.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {result.totalMatched.toLocaleString()} matched
          </p>
        </div>
        <div className="border-b border-slate-200 p-5 lg:border-b-0 lg:border-r">
          <p className="text-xs font-medium text-slate-500">Active In Queue</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {result.statusCounts.active.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {result.statusCounts.delivered.toLocaleString()} delivered
          </p>
        </div>
        <div className="border-r border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Delayed Shipments</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-amber-700 tabular-nums">
            {result.statusCounts.delayed.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {result.statusCounts.cancelled.toLocaleString()} cancelled
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Mean Active ETA</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {result.avgEtaMinutes > 0 ? `${result.avgEtaMinutes} min` : '—'}
          </p>
          <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
            Query {result.timings.totalMs.toFixed(2)} ms
          </p>
        </div>
      </section>

      {/* Filter & search controls */}
      <section aria-label="Order filters" className="border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1 lg:max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={rawQuery}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Search order ID, customer, restaurant, courier..."
              aria-label="Search deliveries"
              className="h-10 w-full rounded-md border border-slate-200 bg-slate-50 pl-9 pr-16 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/10"
            />
            <span
              className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs tabular-nums ${
                rawQuery.length > maxQueryLength ? 'text-amber-700' : 'text-slate-400'
              }`}
            >
              {rawQuery.length}/{maxQueryLength}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="sr-only" htmlFor="status-filter">
              Filter by status
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(event) => onStatusChange(event.target.value as DeliveryStatus | 'all')}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="all">All statuses</option>
              {DELIVERY_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <label className="sr-only" htmlFor="zone-filter">
              Filter by delivery zone
            </label>
            <select
              id="zone-filter"
              value={zoneFilter}
              onChange={(event) => onZoneChange(event.target.value as DeliveryZone | 'all')}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-slate-900 focus:outline-none"
            >
              <option value="all">All zones</option>
              {DELIVERY_ZONES.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onDelayedOnlyChange(!delayedOnly)}
              aria-pressed={delayedOnly}
              className={`h-10 rounded-md border px-3.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                delayedOnly
                  ? 'border-amber-700 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Delayed only
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="h-10 rounded-md px-3 text-sm font-medium text-slate-600 whitespace-nowrap shrink-0 hover:bg-slate-100 hover:text-slate-900"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Upfront validation warnings */}
        {result.query.warnings.length > 0 && (
          <div
            role="status"
            className="border-t border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
          >
            <span className="font-semibold">Input adjusted:</span>{' '}
            {result.query.warnings.join(' ')}
          </div>
        )}

        {/* High-density delivery table */}
        <div className="overflow-x-auto border-t border-slate-200">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-2.5 pl-4 pr-3">
                  <button
                    type="button"
                    onClick={() => onSort('orderId')}
                    className="inline-flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                  >
                    <span>Order</span>
                    <SortIcon field="orderId" activeField={sortField} direction={sortDirection} />
                  </button>
                </th>
                <th className="px-3 py-2.5">Customer & Restaurant</th>
                <th className="px-3 py-2.5">Zone / Courier</th>
                <th className="px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onSort('status')}
                    className="inline-flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                  >
                    <span>Status</span>
                    <SortIcon field="status" activeField={sortField} direction={sortDirection} />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => onSort('etaMinutes')}
                    className="ml-auto inline-flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                  >
                    <span>ETA</span>
                    <SortIcon field="etaMinutes" activeField={sortField} direction={sortDirection} />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => onSort('distanceKm')}
                    className="ml-auto inline-flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                  >
                    <span>Dist</span>
                    <SortIcon field="distanceKm" activeField={sortField} direction={sortDirection} />
                  </button>
                </th>
                <th className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => onSort('totalCents')}
                    className="ml-auto inline-flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                  >
                    <span>Total</span>
                    <SortIcon field="totalCents" activeField={sortField} direction={sortDirection} />
                  </button>
                </th>
                <th className="py-2.5 pl-3 pr-4 text-right">
                  <button
                    type="button"
                    onClick={() => onSort('placedAt')}
                    className="ml-auto inline-flex items-center gap-1 whitespace-nowrap hover:text-slate-900"
                  >
                    <span>Placed (UTC)</span>
                    <SortIcon field="placedAt" activeField={sortField} direction={sortDirection} />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-14 text-center">
                    <p className="text-sm font-medium text-slate-900">No deliveries match your current filters</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try clearing your search query or switching the status and zone filters.
                    </p>
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Clear Filters
                    </button>
                  </td>
                </tr>
              ) : (
                result.items.map((record) => (
                  <tr
                    key={record.orderId}
                    onClick={() => setSelectedOrder(record)}
                    className="h-11 cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap py-2 pl-4 pr-3 font-mono text-xs font-medium text-slate-900 tabular-nums">
                      {record.orderId}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-900">{record.customerName}</div>
                      <div className="text-xs text-slate-500">
                        {record.restaurantName} · {record.cuisine}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="text-slate-700">{record.zone}</div>
                      <div className="text-xs text-slate-500">{record.courierName}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs font-medium">
                      <span className={STATUS_TEXT_CLASS[record.status]}>{record.status}</span>
                      {record.delayed && record.status !== 'Delayed' && (
                        <span className="text-amber-700"> · Late risk</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {record.etaMinutes > 0 ? `${record.etaMinutes}m` : '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {record.distanceKm.toFixed(1)} km
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-xs font-medium text-slate-900 tabular-nums">
                      {formatCurrency(record.totalCents)}
                    </td>
                    <td className="whitespace-nowrap py-2 pl-3 pr-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {record.placedIso}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3 tabular-nums">
            <span>
              Showing <strong className="font-semibold text-slate-900">{result.startIndex.toLocaleString()}</strong>–
              <strong className="font-semibold text-slate-900">{result.endIndex.toLocaleString()}</strong> of{' '}
              <strong className="font-semibold text-slate-900">{result.totalMatched.toLocaleString()}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              |
            </span>
            <label className="inline-flex items-center gap-1.5">
              <span>Rows</span>
              <select
                value={result.pageSize}
                onChange={(event) => onPageSizeChange(Number(event.target.value))}
                aria-label="Rows per page"
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-900"
              >
                {allowedPageSizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <span className="text-slate-400">(max {maxPageSize})</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleJumpSubmit} className="mr-1 inline-flex items-center gap-1.5">
              <label htmlFor="page-jump" className="text-slate-500">
                Page
              </label>
              <input
                id="page-jump"
                type="number"
                value={jumpInput}
                onChange={(event) => setJumpInput(event.target.value)}
                placeholder={String(result.page)}
                className="h-8 w-16 rounded border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none"
              />
              <span className="font-mono text-slate-500 tabular-nums">
                / {result.totalPages.toLocaleString()}
              </span>
            </form>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onPageChange(1)}
                disabled={result.page <= 1}
                aria-label="First page"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onPageChange(result.page - 1)}
                disabled={result.page <= 1}
                aria-label="Previous page"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onPageChange(result.page + 1)}
                disabled={result.page >= result.totalPages}
                aria-label="Next page"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onPageChange(result.totalPages)}
                disabled={result.page >= result.totalPages}
                aria-label="Last page"
                className="inline-flex h-8 w-8 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronsRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Detail drawer (strictly user-triggered on row click) */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-900/25"
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.orderId} details`}
          onClick={() => setSelectedOrder(null)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs text-slate-500">{selectedOrder.orderId}</p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">
                  {selectedOrder.customerName}
                </h2>
                <p className={`mt-1 text-sm font-medium ${STATUS_TEXT_CLASS[selectedOrder.status]}`}>
                  {selectedOrder.status}
                  {selectedOrder.delayed && selectedOrder.status !== 'Delayed'
                    ? ' · Delayed risk'
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <dl className="mt-5 divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Restaurant</dt>
                <dd className="text-right font-medium text-slate-900">{selectedOrder.restaurantName}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Cuisine</dt>
                <dd className="text-slate-900">{selectedOrder.cuisine}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Delivery Zone</dt>
                <dd className="text-slate-900">{selectedOrder.zone}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Courier</dt>
                <dd className="text-slate-900">{selectedOrder.courierName}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Items</dt>
                <dd className="font-mono text-slate-900 tabular-nums">{selectedOrder.itemCount}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Distance</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {selectedOrder.distanceKm.toFixed(1)} km
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Estimated Arrival</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {selectedOrder.etaMinutes > 0 ? `${selectedOrder.etaMinutes} min` : 'Completed / Closed'}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Order Total</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(selectedOrder.totalCents)}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Placed (UTC)</dt>
                <dd className="font-mono text-slate-900 tabular-nums">{selectedOrder.placedIso}</dd>
              </div>
            </dl>

            <div className="mt-auto border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-full rounded-md border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
