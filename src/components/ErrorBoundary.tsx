import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('OctaTimer error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[#140d10] p-6 text-[#f5ecea]">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#1f1519] p-6 text-center">
            <h1 className="text-lg font-semibold">Something went wrong</h1>
            <p className="mt-2 text-xs text-white/70 break-words">
              Your locally saved solves are still safe in your browser.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 h-9 rounded-lg bg-[#d48b99] px-4 text-xs font-semibold text-[#1a0b0e] hover:opacity-90 cursor-pointer"
            >
              Reload OctaTimer
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
