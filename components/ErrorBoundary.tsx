import React, { ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

// Fix: Explicitly use React.Component to ensure props/state typing is correctly inherited
class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    // Trong production, bạn nên gửi error này về logging service (VD: Sentry)
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center font-sans">
          <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl border border-red-100 max-w-lg w-full relative overflow-hidden">
            {/* Background Decoration */}
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-red-400 to-orange-500"></div>
            
            <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
              <AlertTriangle size={48} className="text-red-500" />
            </div>
            
            <h1 className="text-3xl font-extrabold text-gray-800 mb-2">Rất tiếc, đã có lỗi xảy ra!</h1>
            <p className="text-gray-500 mb-8 text-lg">
              Hệ thống gặp sự cố không mong muốn. Dữ liệu của bạn vẫn an toàn. Vui lòng thử tải lại.
            </p>

            <div className="space-y-3">
              <button
                onClick={this.handleReload}
                className="w-full bg-red-500 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-red-200 hover:bg-red-600 transition-all flex items-center justify-center gap-2 active:scale-95"
              >
                <RefreshCw size={20} /> Tải lại ứng dụng
              </button>
              
              <button
                onClick={this.handleGoHome}
                className="w-full bg-white text-gray-600 py-4 rounded-xl font-bold text-lg border-2 border-gray-100 hover:bg-gray-100 transition-all flex items-center justify-center gap-2"
              >
                <Home size={20} /> Về màn hình chính
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100">
                <p className="text-xs text-gray-400 font-mono text-left bg-gray-50 p-3 rounded-lg overflow-auto max-h-20">
                    {this.state.error?.toString()}
                </p>
            </div>
          </div>
          
          <p className="mt-8 text-gray-400 text-sm font-medium">MediKiosk System v1.0 • Hỗ trợ kỹ thuật: 1900 6868</p>
        </div>
      );
    }

    // Fix: Using this.props correctly via React.Component inheritance
    return this.props.children || null;
  }
}

export default ErrorBoundary;