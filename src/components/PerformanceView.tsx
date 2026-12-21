import {useState} from 'react';
import {Play} from 'lucide-react';
import type {TrackerRuntimeConfig} from '@config/env';
import type {DeliveryPageResult, DeliveryRecord} from '@data/types';
import {queryDeliveries} from '@utils/deliveryEngine';

interface BenchmarkRow {
  readonly label: string;
  readonly matched: number;
  readonly filterMs: number;
  readonly sortMs: number;
  readonly paginateMs: number;
  readonly totalMs: number;
  readonly passed: boolean;
}

interface PerformanceViewProps {
  readonly records: readonly DeliveryRecord[];
  readonly latestResult: DeliveryPageResult;
  readonly config: TrackerRuntimeConfig;
}

export function PerformanceView({records, latestResult, config}: PerformanceViewProps) {
  const [benchmarks, setBenchmarks] = useState<readonly BenchmarkRow[]>([]);
  const {timings} = latestResult;
  const {performanceBudgets} = config;

  const stages = [
    {
      label: 'Seed generation',
      actual: timings.seedMs,
      budget: performanceBudgets.seedMaxMs,
      passed: timings.seedMs <= performanceBudgets.seedMaxMs,
    },
    {
      label: 'Filter & aggregate',
      actual: timings.filterMs,
      budget: performanceBudgets.filterMaxMs,
      passed: timings.withinFilterBudget,
    },
    {
      label: 'Sort matched slice',
      actual: timings.sortMs,
      budget: performanceBudgets.sortMaxMs,
      passed: timings.withinSortBudget,
    },
    {
      label: 'Paginate window',
      actual: timings.paginateMs,
      budget: performanceBudgets.paginateMaxMs,
      passed: timings.withinPaginateBudget,
    },
    {
      label: 'Total query pipeline',
      actual: timings.totalMs,
      budget: performanceBudgets.totalQueryMaxMs,
      passed: timings.withinTotalBudget,
    },
  ];

  const handleRunBenchmarks = () => {
    const scenarios = [
      {label: 'Full dataset scan (no filters)', input: {page: 1, pageSize: 25}},
      {label: 'Text search ("Saffron")', input: {query: 'Saffron', page: 1, pageSize: 25}},
      {label: 'Zone filter ("Downtown Core")', input: {zone: 'Downtown Core', page: 1, pageSize: 50}},
      {label: 'Delayed orders sorted by ETA', input: {delayedOnly: true, sortField: 'etaMinutes', sortDirection: 'desc', page: 1, pageSize: 25}},
      {label: 'Out-of-bounds page & oversized query', input: {query: 'x'.repeat(140), page: 99999, pageSize: 400}},
    ];

    const opts = {
      limits: {
        maxQueryLength: config.maxQueryLength,
        defaultPageSize: config.defaultPageSize,
        maxPageSize: config.maxPageSize,
      },
      budgets: config.performanceBudgets,
      seedMs: timings.seedMs,
    };

    const nextRows = scenarios.map((scenario) => {
      const outcome = queryDeliveries(records, scenario.input, opts);
      return {
        label: scenario.label,
        matched: outcome.totalMatched,
        filterMs: outcome.timings.filterMs,
        sortMs: outcome.timings.sortMs,
        paginateMs: outcome.timings.paginateMs,
        totalMs: outcome.timings.totalMs,
        passed: outcome.timings.withinTotalBudget,
      };
    });

    setBenchmarks(nextRows);
  };

  return (
    <div className="space-y-6">
      <section className="border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Measured Query Timings ({records.length.toLocaleString()} records)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Live timings captured via performance.now() against budgets defined in config/tracker.config.json
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunBenchmarks}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Run Benchmark Suite</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {stages.map((stage) => {
            const pct = Math.min(100, Math.max(2, (stage.actual / stage.budget) * 100));
            return (
              <div key={stage.label} className="grid grid-cols-1 items-center gap-3 px-6 py-4 md:grid-cols-12">
                <div className="md:col-span-3">
                  <p className="text-sm font-medium text-slate-900">{stage.label}</p>
                </div>
                <div className="md:col-span-5">
                  <div className="h-2 w-full overflow-hidden rounded-sm bg-slate-100">
                    <div
                      className={`h-full transition-all ${stage.passed ? 'bg-slate-900' : 'bg-red-600'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4 font-mono text-xs tabular-nums md:col-span-4 md:justify-end">
                  <span className="font-semibold text-slate-900">{stage.actual.toFixed(2)} ms</span>
                  <span className="text-slate-400">/ {stage.budget} ms budget</span>
                  <span className={stage.passed ? 'font-medium text-emerald-700' : 'font-medium text-red-700'}>
                    {stage.passed ? 'Pass' : 'Over'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Benchmark Suite Results</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Executes 5 representative queries synchronously against the seeded in-memory dataset.
          </p>
        </div>

        {benchmarks.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-600">No benchmark run recorded in this session yet.</p>
            <button
              type="button"
              onClick={handleRunBenchmarks}
              className="mt-3 rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-900 hover:bg-slate-50"
            >
              Run 5 Scenarios
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-2.5 pl-6 pr-3">Scenario</th>
                  <th className="px-3 py-2.5 text-right">Matched</th>
                  <th className="px-3 py-2.5 text-right">Filter</th>
                  <th className="px-3 py-2.5 text-right">Sort</th>
                  <th className="px-3 py-2.5 text-right">Slice</th>
                  <th className="px-3 py-2.5 text-right">Total</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Budget</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {benchmarks.map((row) => (
                  <tr key={row.label} className="h-11">
                    <td className="py-2 pl-6 pr-3 font-medium text-slate-900">{row.label}</td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {row.matched.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {row.filterMs.toFixed(2)} ms
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {row.sortMs.toFixed(2)} ms
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {row.paginateMs.toFixed(2)} ms
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {row.totalMs.toFixed(2)} ms
                    </td>
                    <td
                      className={`py-2 pl-3 pr-6 text-right text-xs font-medium ${
                        row.passed ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.passed ? 'Pass' : 'Over'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
