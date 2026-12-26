import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('VeriLane ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{ backgroundColor: 'var(--vl-bg)', color: 'var(--vl-text)' }}
        >
          <div className="vl-card-elevated max-w-md w-full rounded-sm p-8 space-y-4">
            <div className="flex items-center gap-3 text-vl-gold">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="font-display text-2xl font-semibold text-vl-heading">
                Something went wrong
              </h1>
            </div>
            <p className="text-[15px] text-vl-muted leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="vl-btn vl-btn-primary inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-sm text-sm font-medium cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
