import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090a0d] p-6 text-white">
          <div className="max-w-lg rounded-xl border border-rose-500/40 bg-[#12141b] p-6 shadow-2xl">
            <h2 className="font-display text-xl font-bold uppercase tracking-wider text-rose-500">
              System Recovery
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              A synchronization or rendering error occurred. Your session can be safely reloaded.
            </p>
            <pre className="mt-3 max-h-40 overflow-auto rounded bg-black/50 p-3 text-xs text-slate-400">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
            >
              Reload Street Racing
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
