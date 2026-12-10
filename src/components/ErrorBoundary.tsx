import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { PressJamIllustration } from './ds/PressJamIllustration';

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
          className="ds-card-riso p-4 text-left"
        >
          <p className="ds-eyebrow mb-2">Press Jam Notice</p>
          <p className="ds-body text-sm text-[var(--ink-2)]">
            {this.props.regionLabel
              ? `${this.props.regionLabel} could not be displayed.`
              : 'This panel could not be displayed.'}
          </p>
          <button
            type="button"
            onClick={this.handleRecover}
            className="ds-pill-sm mt-4"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={1.75} />
            <span>Reload panel</span>
          </button>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="flex min-h-screen flex-col items-center justify-center bg-[var(--paper)] px-4 py-16 text-center text-[var(--ink)]"
      >
        <div className="ds-card-riso max-w-md p-8">
          <PressJamIllustration kind="spill" className="mb-4" />
          <p className="ds-eyebrow mb-2">Press interruption</p>
          <h1 className="ds-headline-sm mb-4 text-4xl">Something slipped off the plate</h1>
          <p className="ds-body mb-6 text-sm leading-relaxed text-[var(--ink-2)]">
            {this.state.errorMessage}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={this.handleRecover}
              className="ds-pill-button primary"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" strokeWidth={1.75} />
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
