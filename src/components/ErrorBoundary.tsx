import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  regionLabel?: string;
  compact?: boolean;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering issue occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Folio ErrorBoundary]', this.props.regionLabel ?? 'root', error, info);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.compact) {
      return (
        <div
          role="alert"
          className="ds-card-riso rounded-2xl p-4 text-left"
        >
          <p className="ds-eyebrow mb-1">Plate notice</p>
          <p className="ds-body text-sm opacity-85">
            {this.props.regionLabel
              ? `${this.props.regionLabel} could not be displayed.`
              : 'This panel could not be displayed.'}
          </p>
          <button
            type="button"
            onClick={this.handleRecover}
            className="ds-pill-button mt-3 min-h-[34px] px-3.5 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reload panel</span>
          </button>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="flex min-h-screen flex-col items-center justify-center bg-[var(--cream)] px-6 py-16 text-center text-[var(--ink)]"
      >
        <div className="ds-card-riso max-w-md rounded-2xl p-8">
          <p className="ds-eyebrow mb-2">Press interruption</p>
          <h1 className="ds-headline-sm mb-3 text-4xl">Something slipped off the plate</h1>
          <p className="ds-body mb-6 text-sm leading-relaxed text-[var(--ink-2)]">
            {this.state.errorMessage}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleRecover}
              className="ds-pill-button"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Try again</span>
            </button>
            <a
              href="/"
              className="ds-pill-button"
            >
              Return home
            </a>
          </div>
        </div>
      </div>
    );
  }
}
