import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Terjadi kesalahan.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#0d1017] text-[#f4efe6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#171c26] border border-[#d4a652]/40 rounded-xl p-6 text-center space-y-4">
            <h2 className="text-xl font-bold text-[#f5c451]">Terjadi Gangguan</h2>
            <p className="text-sm text-[#cbd5e1] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#d4a652] text-[#11151d] font-semibold text-sm hover:bg-[#e5b864] transition-colors cursor-pointer"
            >
              Muat Ulang Permainan
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
