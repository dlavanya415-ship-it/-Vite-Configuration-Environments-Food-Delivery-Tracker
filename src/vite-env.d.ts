/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_ENV?: 'development' | 'staging' | 'production';
  readonly VITE_APP_TITLE?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DATASET_SIZE?: string;
  readonly VITE_DEFAULT_PAGE_SIZE?: string;
  readonly VITE_MAX_PAGE_SIZE?: string;
  readonly VITE_MAX_QUERY_LENGTH?: string;
  readonly VITE_ENABLE_PERF_OVERLAY?: string;
  readonly VITE_LOG_LEVEL?: 'debug' | 'info' | 'warn' | 'error';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface TrackerBuildMeta {
  readonly mode: 'development' | 'staging' | 'production';
  readonly target: string;
  readonly assetInlineLimitBytes: number;
  readonly chunkSizeWarningLimitKb: number;
  readonly cssCodeSplit: boolean;
  readonly datasetSize: number;
  readonly sourceMapEnabled: boolean;
  readonly minified: boolean;
}

declare const __TRACKER_BUILD_META__: TrackerBuildMeta;
