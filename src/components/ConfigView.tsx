import {useState} from 'react';
import type {TrackerRuntimeConfig} from '@config/env';

interface ConfigViewProps {
  readonly config: TrackerRuntimeConfig;
}

const ALIAS_ENTRIES: readonly {readonly alias: string; readonly target: string}[] = [
  {alias: '@/*', target: 'src/*'},
  {alias: '@components/*', target: 'src/components/*'},
  {alias: '@config/*', target: 'src/config/*'},
  {alias: '@data/*', target: 'src/data/*'},
  {alias: '@utils/*', target: 'src/utils/*'},
  {alias: '@assets/*', target: 'src/assets/*'},
];

function FaultyComponent(): null {
  throw new Error('Simulated render failure verifying ErrorBoundary recovery.');
}

export function ConfigView({config}: ConfigViewProps) {
  const [triggerCrash, setTriggerCrash] = useState(false);

  if (triggerCrash) {
    return <FaultyComponent />;
  }

  const runtimeRows = [
    {label: 'Active environment', value: config.env},
    {label: 'Compile target', value: config.buildMeta.target},
    {label: 'API base URL (public)', value: config.apiBaseUrl},
    {label: 'Dataset size', value: config.datasetSize.toLocaleString()},
    {label: 'Default / max page size', value: `${config.defaultPageSize} / ${config.maxPageSize}`},
    {label: 'Max query length', value: `${config.maxQueryLength} characters`},
    {label: 'Asset inline threshold', value: `${config.buildMeta.assetInlineLimitBytes.toLocaleString()} bytes`},
    {label: 'Chunk warning limit', value: `${config.buildMeta.chunkSizeWarningLimitKb} kB`},
    {label: 'CSS code splitting', value: config.buildMeta.cssCodeSplit ? 'Enabled' : 'Disabled'},
    {label: 'Source maps', value: config.buildMeta.sourceMapEnabled ? 'Enabled' : 'Disabled'},
    {label: 'Minification', value: config.buildMeta.minified ? 'Enabled (esbuild)' : 'Disabled'},
    {label: 'Deterministic seed', value: String(config.seedValue)},
    {label: 'Log level', value: config.logLevel},
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="border border-slate-200 bg-white lg:col-span-7">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Resolved Build & Environment</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Externalized from .env.{config.env} and config/tracker.config.json (public values only).
          </p>
        </div>
        <dl className="divide-y divide-slate-100 text-sm">
          {runtimeRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 px-6 py-3">
              <dt className="text-slate-600">{row.label}</dt>
              <dd className="truncate font-mono text-xs font-medium text-slate-900 tabular-nums">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="space-y-6 lg:col-span-5">
        <section className="border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">Path Alias Map</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Synchronized across tsconfig.json, vite.config.ts, and vitest.config.ts.
            </p>
          </div>
          <dl className="divide-y divide-slate-100 text-sm">
            {ALIAS_ENTRIES.map((entry) => (
              <div key={entry.alias} className="flex items-center justify-between px-6 py-3">
                <dt className="font-mono text-xs font-semibold text-slate-900">{entry.alias}</dt>
                <dd className="font-mono text-xs text-slate-600">{entry.target}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border border-slate-200 bg-white p-6">
          <h2 className="text-base font-semibold text-slate-900">ErrorBoundary Check</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Verify graceful recovery when a child component throws during rendering. Triggering this
            renders the fallback card with safe text escaping and a reset button.
          </p>
          <button
            type="button"
            onClick={() => setTriggerCrash(true)}
            className="mt-4 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-900 transition-colors hover:bg-slate-50"
          >
            Simulate Render Error
          </button>
        </section>
      </div>
    </div>
  );
}
