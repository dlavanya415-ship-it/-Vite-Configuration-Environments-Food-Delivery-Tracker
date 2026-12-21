import {Component, type ErrorInfo, type ReactNode} from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface ErrorBoundaryProps {
  readonly children: ReactNode;
  readonly fallbackTitle?: string;
  readonly onReset?: () => void;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const safeMessage =
      error instanceof Error && error.message
        ? error.message.slice(0, 180)
        : 'An unexpected rendering error occurred.';
    return {
      hasError: true,
      message: safeMessage,
    };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Emit structured diagnostics in development/staging without leaking secrets.
    if (import.meta.env.DEV) {
      console.error('[ErrorBoundary]', error.message, info.componentStack);
    }
  }

  private handleReset = (): void => {
    this.setState({hasError: false, message: ''});
    this.props.onReset?.();
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.fallbackTitle ?? 'Tracker view interrupted';

    return (
      <section
        role="alert"
        className="mx-auto my-12 max-w-lg rounded-lg border border-slate-200 bg-white p-8"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-red-50 text-red-700">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{this.state.message}</p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reload View</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }
}
