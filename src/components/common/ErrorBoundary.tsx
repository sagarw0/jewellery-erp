import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home, ChevronDown, ChevronUp } from 'lucide-react';
import { resolveActiveTenantProfile } from '../../utils/tenantEngine';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    showDetails: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null, showDetails: false };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#faf5ef] text-slate-900 flex flex-col items-center justify-center p-6">
          <div className="max-w-xl w-full bg-white rounded-3xl shadow-xl border border-rose-200/80 p-8 text-center animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600 shadow-inner">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <h1 className="text-xl font-black tracking-tight text-slate-900 font-serif">
              {(() => {
                try {
                  return `${resolveActiveTenantProfile().company_name} ERP`;
                } catch {
                  return 'Swarna ERP';
                }
              })()}
            </h1>
            <p className="text-sm font-semibold text-rose-600 mt-1">
              Application Notice
            </p>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              An unexpected display issue occurred. Your data has been securely preserved in your local laptop storage.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={this.handleReset}
                className="px-5 py-2.5 rounded-xl bg-[#97144d] hover:bg-[#831244] text-white font-bold text-xs shadow-md transition cursor-pointer flex items-center space-x-2"
              >
                <Home className="w-4 h-4" />
                <span>Return to Dashboard</span>
              </button>

              <button
                onClick={this.handleReload}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs border border-slate-300 transition cursor-pointer flex items-center space-x-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload Application</span>
              </button>
            </div>

            {/* Collapsible Error Technical Diagnostics */}
            <div className="mt-6 pt-4 border-t border-slate-100 text-left">
              <button
                onClick={() => this.setState({ showDetails: !this.state.showDetails })}
                className="text-[11px] font-mono text-slate-500 hover:text-slate-800 flex items-center space-x-1 cursor-pointer"
              >
                <span>{this.state.showDetails ? 'Hide Diagnostics' : 'Show Technical Diagnostics'}</span>
                {this.state.showDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {this.state.showDetails && (
                <div className="mt-2 p-3 rounded-xl bg-slate-900 text-rose-300 font-mono text-[10px] overflow-x-auto max-h-48 scrollbar-thin">
                  <div className="font-bold text-rose-200">{this.state.error?.toString()}</div>
                  <pre className="mt-1 whitespace-pre-wrap text-slate-400">
                    {this.state.errorInfo?.componentStack || this.state.error?.stack}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
