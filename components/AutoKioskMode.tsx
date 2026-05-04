
import React, { useState, useCallback } from 'react';
import { 
  Scan, ArrowRight, User, 
  LogOut, CheckCircle2, Clock, 
  AlertCircle, Sparkles, Loader2, Sparkle
} from 'lucide-react';
import { AppSettings } from '../types';
import { apiQuickNumber } from '../services/apiService';

interface AutoKioskModeProps {
  settings: AppSettings;
  onLogout: () => void;
}

const AutoKioskMode: React.FC<AutoKioskModeProps> = ({ settings, onLogout }) => {
  const [status, setStatus] = useState<'IDLE' | 'PROCESSING' | 'SUCCESS' | 'ERROR'>('IDLE');
  const [lastTicket, setLastTicket] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [recentCount, setRecentCount] = useState(0);
  const [showManual, setShowManual] = useState(false);
  const [manualCode, setManualCode] = useState('');

  const handleScan = useCallback(async (code: string) => {
    if (status === 'PROCESSING') return;
    
    setStatus('PROCESSING');
    setErrorMsg('');

    try {
      const res = await apiQuickNumber({
        kioskId: settings.kioskId,
        kioskDeptCode: settings.departmentCode,
        kioskType: settings.kioskType, // Gửi thêm loại Kiosk
        isPriority: false,
        identityNumber: code.split('|')[0] || code
      });

      if (res.success) {
        setLastTicket(res.data);
        setStatus('SUCCESS');
        setRecentCount(prev => prev + 1);
        
        setTimeout(() => {
          setStatus('IDLE');
          setLastTicket(null);
        }, 10000);
      } else {
        throw new Error((res as any).message || 'Không thể cấp số');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Lỗi hệ thống');
      setStatus('ERROR');
      setTimeout(() => setStatus('IDLE'), 5000);
    }
  }, [status, settings]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      handleScan(manualCode.trim());
      setShowManual(false);
      setManualCode('');
    }
  };

  return (
    <div className="h-full w-full bg-[#f0f9ff] text-slate-800 flex flex-col relative overflow-hidden font-sans">
      
      <main className="flex-1 flex flex-col items-center justify-center p-12 text-center relative z-10">
        {status === 'IDLE' && (
          <div className="space-y-8 animate-fade-in w-full max-w-4xl">
            <div className="space-y-4">
              <h2 className="text-7xl font-black uppercase tracking-tighter text-[#4338ca]">
                {settings.kioskType === 'EXECUTION' ? 'LẤY SỐ XÉT NGHIỆM / CĐHA' : 'CẤP SỐ TỰ ĐỘNG'}
              </h2>
              <p className="text-2xl text-slate-500 font-bold">Vui lòng đặt thẻ CCCD gắn chip hoặc QR BHYT vào đầu đọc</p>
              
              <div className="flex justify-center pt-2">
                <div className="bg-indigo-100 text-indigo-700 px-6 py-2 rounded-full font-black text-sm shadow-sm flex items-center gap-2 border border-indigo-200">
                  <Scan size={16} /> Chế độ: Quét thẻ CCCD
                </div>
              </div>
            </div>

            <div className="relative mt-12">
              <div className="w-[600px] h-[320px] bg-[#1e293b] rounded-[3rem] flex flex-col items-center justify-center mx-auto shadow-2xl border-4 border-white/50 relative overflow-hidden group">
                 {/* Scanner Glow Effect */}
                 <div className="absolute inset-0 bg-blue-500/5 group-hover:bg-blue-500/10 transition-all duration-700"></div>
                 <div className="absolute top-0 left-0 w-full h-1 bg-cyan-400/50 animate-scan"></div>
                 
                 <div className="relative z-10 flex flex-col items-center">
                    <div className="p-6 bg-slate-800 rounded-3xl mb-6 shadow-inner">
                      <Scan size={80} className="text-cyan-400" />
                    </div>
                    <h3 className="text-3xl font-black text-white tracking-widest uppercase mb-2">QUÉT MÃ QR CODE</h3>
                    <p className="text-slate-400 font-bold">Đưa mã QR trên thẻ hoặc điện thoại vào máy quét</p>
                    
                    <button 
                      onClick={() => setShowManual(true)}
                      className="mt-6 flex items-center gap-2 px-6 py-3 bg-slate-700/50 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-sm transition-all border border-slate-600"
                    >
                       <User size={18} /> Nhập thủ công
                    </button>
                 </div>
              </div>
            </div>

            {/* Manual Entry Modal */}
            {showManual && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-6">
                <div className="bg-white rounded-[3rem] w-full max-w-lg p-12 shadow-2xl animate-scale-in">
                  <h3 className="text-3xl font-black uppercase text-slate-800 mb-8">Nhập thông tin</h3>
                  <form onSubmit={handleManualSubmit} className="space-y-6">
                    <div className="text-left">
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Mã BN hoặc CCCD</label>
                      <input 
                        autoFocus
                        type="text"
                        value={manualCode}
                        onChange={(e) => setManualCode(e.target.value)}
                        placeholder="Nhập mã tại đây..."
                        className="w-full px-8 py-5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 font-bold text-2xl"
                      />
                    </div>
                    <div className="flex gap-4 pt-4">
                      <button 
                        type="button"
                        onClick={() => setShowManual(false)}
                        className="flex-1 py-5 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-sm"
                      >
                        Hủy
                      </button>
                      <button 
                        type="submit"
                        className="flex-1 py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase text-sm shadow-lg shadow-indigo-200"
                      >
                        Xác nhận
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            <div className="pt-12 grid grid-cols-2 gap-8 max-w-2xl mx-auto hidden md:grid">
               <div className="p-6 bg-white/60 backdrop-blur-sm rounded-3xl border border-white flex flex-col items-center shadow-sm">
                  <Clock size={32} className="text-indigo-500 mb-2" />
                  <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mb-1">Thời gian chờ</p>
                  <p className="text-2xl font-black text-slate-800">~5 PHÚT</p>
               </div>
               <div className="p-6 bg-white/60 backdrop-blur-sm rounded-3xl border border-white flex flex-col items-center shadow-sm">
                  <User size={32} className="text-emerald-500 mb-2" />
                  <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mb-1">Đã cấp hôm nay</p>
                  <p className="text-2xl font-black text-slate-800">{124 + recentCount}</p>
               </div>
            </div>
          </div>
        )}

        {status === 'PROCESSING' && (
          <div className="space-y-8 animate-fade-in">
             <div className="relative">
                <Loader2 size={120} className="text-indigo-600 animate-spin mx-auto" />
                <Sparkles size={40} className="text-amber-400 absolute top-0 right-0 animate-pulse" />
             </div>
             <h2 className="text-5xl font-black uppercase tracking-tight text-indigo-900">ĐANG XÁC THỰC...</h2>
             <p className="text-2xl text-slate-500 font-bold">Hệ thống đang kiểm tra thông tin trên HIS</p>
          </div>
        )}

        {status === 'SUCCESS' && lastTicket && (
          <div className="w-full max-w-2xl bg-white text-slate-900 rounded-[3.5rem] p-12 shadow-[0_30px_100px_rgba(0,0,0,0.1)] border border-white animate-scale-in">
             <div className="flex justify-center mb-8">
                <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600">
                   <CheckCircle2 size={64} />
                </div>
             </div>
             <h2 className="text-4xl font-black uppercase mb-2 tracking-tighter">ĐĂNG KÝ THÀNH CÔNG!</h2>
             <p className="text-slate-500 font-bold mb-10 text-xl tracking-tight">Vui lòng nhận phiếu và chờ gọi số tại quầy</p>
             
             <div className="bg-slate-50 rounded-[2.5rem] p-10 border-2 border-dashed border-slate-200 mb-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                   <Sparkle size={120} />
                </div>
                <p className="text-slate-400 font-black uppercase tracking-widest text-xs mb-4">SỐ THỨ TỰ CỦA BẠN</p>
                <div className="text-[140px] font-black leading-none text-indigo-600 tracking-tighter mb-8">{lastTicket.ticket_number}</div>
                <div className="h-[2px] bg-slate-200 w-full mb-8"></div>
                <div className="grid grid-cols-1 gap-4 text-left">
                   <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                      <span className="text-slate-400 font-bold uppercase text-xs tracking-widest">Bệnh nhân</span>
                      <span className="font-black uppercase text-lg text-slate-800">{lastTicket.patient_name}</span>
                   </div>
                   <div className="flex justify-between items-center bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                      <span className="text-slate-400 font-bold uppercase text-xs tracking-widest">Phòng thực hiện</span>
                      <span className="font-black uppercase text-lg text-indigo-600">{lastTicket.roomname || lastTicket.department}</span>
                   </div>
                </div>
             </div>

             <button 
               onClick={() => setStatus('IDLE')}
               className="w-full py-6 bg-indigo-600 text-white rounded-2xl font-black text-2xl hover:bg-indigo-700 transition-all active:scale-95 shadow-xl shadow-indigo-200 flex items-center justify-center gap-4"
             >
               HOÀN TẤT <ArrowRight size={28} />
             </button>
          </div>
        )}

        {status === 'ERROR' && (
          <div className="space-y-8 animate-fade-in">
             <div className="w-32 h-32 bg-red-50 rounded-full flex items-center justify-center text-red-500 mx-auto border-4 border-red-100">
                <AlertCircle size={80} />
             </div>
             <h2 className="text-5xl font-black text-red-600 uppercase tracking-tighter">LỖI HỆ THỐNG</h2>
             <p className="text-2xl text-slate-500 font-bold">{errorMsg}</p>
             <button 
               onClick={() => setStatus('IDLE')}
               className="px-16 py-6 bg-slate-900 text-white rounded-2xl font-black text-xl hover:bg-black transition-all shadow-xl"
             >
               THỬ LẠI
             </button>
          </div>
        )}
      </main>

      <footer className="p-6 flex justify-center shrink-0 border-t border-slate-100 bg-white/50">
         <p className="text-slate-300 font-black uppercase tracking-[0.3em] text-[10px] flex items-center gap-3">
            Mode: {settings.kioskType} | ID: {settings.kioskId}
         </p>
      </footer>
    </div>
  );
};

export default AutoKioskMode;
