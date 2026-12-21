import rawConfig from '../../config/tracker.config.json';

export type AppEnvironment = 'development' | 'staging' | 'production';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface PerformanceBudgets {
  readonly seedMaxMs: number;
  readonly filterMaxMs: number;
  readonly sortMaxMs: number;
  readonly paginateMaxMs: number;
  readonly totalQueryMaxMs: number;
}

export interface TrackerRuntimeConfig {
  readonly appName: string;
  readonly appTitle: string;
  readonly env: AppEnvironment;
  readonly apiBaseUrl: string;
  readonly datasetSize: number;
  readonly defaultPageSize: number;
  readonly maxPageSize: number;
  readonly allowedPageSizes: readonly number[];
  readonly maxQueryLength: number;
  readonly seedValue: number;
  readonly enablePerfOverlay: boolean;
  readonly logLevel: LogLevel;
  readonly performanceBudgets: PerformanceBudgets;
  readonly buildMeta: TrackerBuildMeta;
}

export interface EnvSource {
  readonly VITE_APP_ENV?: string;
  readonly VITE_APP_TITLE?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DATASET_SIZE?: string;
  readonly VITE_DEFAULT_PAGE_SIZE?: string;
  readonly VITE_MAX_PAGE_SIZE?: string;
  readonly VITE_MAX_QUERY_LENGTH?: string;
  readonly VITE_ENABLE_PERF_OVERLAY?: string;
  readonly VITE_LOG_LEVEL?: string;
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    return fallback;
  }
  if (parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

function resolveEnvName(raw: string | undefined): AppEnvironment {
  if (raw === 'development' || raw === 'staging' || raw === 'production') {
    return raw;
  }
  return 'production';
}

function resolveLogLevel(raw: string | undefined): LogLevel {
  if (raw === 'debug' || raw === 'info' || raw === 'warn' || raw === 'error') {
    return raw;
  }
  return 'warn';
}

function resolveSafeApiUrl(raw: string | undefined): string {
  const fallback = 'https://api.routepulse.example/v1';
  if (!raw || typeof raw !== 'string') {
    return fallback;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().replace(/\/$/, '');
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function resolveRuntimeConfig(envSource: EnvSource): TrackerRuntimeConfig {
  const maxPageSize = parsePositiveInt(
    envSource.VITE_MAX_PAGE_SIZE,
    rawConfig.maxPageSize,
    10,
    500
  );
  const defaultPageSize = Math.min(
    parsePositiveInt(envSource.VITE_DEFAULT_PAGE_SIZE, rawConfig.defaultPageSize, 1, maxPageSize),
    maxPageSize
  );
  const datasetSize = parsePositiveInt(
    envSource.VITE_DATASET_SIZE,
    rawConfig.datasetSize,
    0,
    250_000
  );
  const maxQueryLength = parsePositiveInt(
    envSource.VITE_MAX_QUERY_LENGTH,
    rawConfig.maxQueryLength,
    10,
    256
  );
  const env = resolveEnvName(envSource.VITE_APP_ENV);

  const fallbackMeta: TrackerBuildMeta = {
    mode: env,
    target: rawConfig.targets[env],
    assetInlineLimitBytes: rawConfig.assetInlineLimitBytes,
    chunkSizeWarningLimitKb: rawConfig.chunkSizeWarningLimitKb,
    cssCodeSplit: rawConfig.cssCodeSplit,
    datasetSize,
    sourceMapEnabled: rawConfig.environments[env].enableSourceMap,
    minified: rawConfig.environments[env].minify,
  };

  const buildMeta =
    typeof __TRACKER_BUILD_META__ !== 'undefined' ? __TRACKER_BUILD_META__ : fallbackMeta;

  return {
    appName: rawConfig.appName,
    appTitle: envSource.VITE_APP_TITLE?.trim() || rawConfig.appName,
    env,
    apiBaseUrl: resolveSafeApiUrl(envSource.VITE_API_BASE_URL),
    datasetSize,
    defaultPageSize,
    maxPageSize,
    allowedPageSizes: rawConfig.allowedPageSizes.filter((size) => size <= maxPageSize),
    maxQueryLength,
    seedValue: rawConfig.seedValue,
    enablePerfOverlay: envSource.VITE_ENABLE_PERF_OVERLAY !== 'false',
    logLevel: resolveLogLevel(envSource.VITE_LOG_LEVEL),
    performanceBudgets: rawConfig.performanceBudgets,
    buildMeta,
  };
}

export const trackerConfig: TrackerRuntimeConfig = resolveRuntimeConfig(import.meta.env);
