import React from 'react';

export function StartupFailure({ message }: { message: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <section className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-violet-700">SaveLah</p>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">The app could not start</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">{message}</p>
        <button
          className="mt-6 rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-800"
          type="button"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </section>
    </main>
  );
}

export class AppErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('SaveLah failed to render:', error, info);
  }

  render() {
    if (this.state.failed) {
      return <StartupFailure message="An unexpected error occurred while loading. Please try again." />;
    }

    return this.props.children;
  }
}
