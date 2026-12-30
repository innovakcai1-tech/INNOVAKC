import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('INNOVAKC AI UI Error:', error.message);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading your workspace.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'Your account does not have permission to access this record.';
      }
      return (
        <div className="min-h-screen bg-[#F7F5F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4DCE7] p-8">
            <h1 className="font-display text-xl font-semibold text-[#2E1F36]">Unable to display view</h1>
            <p className="mt-2 text-sm text-[#56485D] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-4 py-2 text-sm font-medium text-white bg-[#2E1F36] hover:bg-[#3F2B4A] transition-colors rounded-md cursor-pointer"
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
