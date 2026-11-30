import React from 'react';
import { AlertOctagon, RotateCcw, Home } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-[400px] flex items-center justify-center p-6 bg-slate-50/60">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-rose-200 shadow-lg p-6 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-4">
              <AlertOctagon className="w-7 h-7" aria-hidden="true" />
            </div>

            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Terjadi Kendala Teknis pada Tampilan
            </h3>
            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              Komponen aplikasi mengalami kesalahan yang tidak terduga. Data Anda di server tetap aman dan tidak terpengaruh.
            </p>

            {import.meta.env.DEV && this.state.error && (
              <div className="mb-5 text-left bg-slate-100 rounded-xl p-3 border border-slate-200 text-xs font-mono text-rose-700 overflow-x-auto max-h-32">
                {this.state.error.toString()}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#155ea3] hover:bg-[#0f3d6b] rounded-xl shadow-xs transition cursor-pointer"
              >
                <Home className="w-4 h-4" aria-hidden="true" />
                Muat Ulang Halaman
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
