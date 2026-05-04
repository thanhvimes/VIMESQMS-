
import React, { useState } from 'react';
import { 
  Zap, Shield, CheckCircle2, Clock, 
  RefreshCcw, ArrowRight, Sparkles, Sparkle, MapPin
} from 'lucide-react';
import { AppSettings } from '../types';
import { apiQuickNumber } from '../services/apiService';
import { printTicket } from '../services/printerService';

interface QuickNumberModeProps {
  settings: AppSettings;
  onLogout: () => void;
}

const QuickNumberMode: React.FC<QuickNumberModeProps> = ({ settings, onLogout }) => {
  const [loading, setLoading] = useState(false);
  const [successTicket, setSuccessTicket] = useState<any>(null);

  const handleIssueTicket = async (isPriority: boolean) => {
    setLoading(true);
    try {
      const res = await apiQuickNumber({
        kioskId: settings.kioskId,
        kioskDeptCode: settings.departmentCode,
        kioskType: settings.kioskType,
        isPriority: isPriority,
        patientName: isPriority ? 'BỆNH NHÂN ƯU TIÊN' : 'KHÁCH VÃNG LAI'
      });
      if (res.success) {
        setSuccessTicket(res.data);
        
        // --- QUAN TRỌNG: GỌI LỆNH IN PHIẾU CHUẨN ---
        try {
          if (settings.printerConfig.enabled) {
            await printTicket(res.data, settings);
          }
        } catch (printError) {
          console.error("Lỗi máy in:", printError);
        }
      }
    } catch (e: any) {
      alert(`Lỗi cấp số: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (successTicket) {
    return (
      <div className="h-full flex items-center justify-center p-8 bg-[#f0f9ff]">
         <div className="bg-white rounded-[3.5rem] p-12 max-w-2xl w-full text-center shadow-[0_40px_100px_rgba(0,0,0,0.1)] border border-white animate-scale-in">
            <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 mx-auto mb-8">
               <CheckCircle2 size={64} />
            </div>
            <h2 className="text-5xl font-black text-slate-800 mb-2 uppercase tracking-tighter">CẤP SỐ THÀNH CÔNG!</h2>
            <p className="text-slate-500 font-bold mb-10 text-xl">Vui lòng nhận phiếu tại máy in bên dưới</p>
            
            <div className="bg-slate-50 rounded-[2.5rem] p-12 border-4 border-dashed border-slate-200 mb-10 relative overflow-hidden">
               <div className="absolute top-0 right-0 p-6 opacity-[0.03]">
                  <Sparkle size={150} />
               </div>
               <p className="text-slate-400 font-black uppercase tracking-[0.2em] text-xs mb-4">SỐ THỨ TỰ CỦA BẠN</p>
               <div className="text-[140px] font-black text-blue-600 leading-none mb-6 tracking-tighter">
                  {successTicket.ticket_number || successTicket.ticketNumber}
               </div>
               <div className="h-[2px] bg-slate-200 w-full mb-6"></div>
               <p className="text-slate-800 font-black text-2xl uppercase tracking-tight">
                  {successTicket.roomname || successTicket.department || 'Vui lòng chờ gọi số'}
               </p>
            </div>

            <button 
              onClick={() => setSuccessTicket(null)}
              className="w-full py-7 bg-slate-900 text-white rounded-[1.5rem] font-black text-2xl hover:bg-black transition-all active:scale-95 shadow-xl flex items-center justify-center gap-4"
            >
              HOÀN TẤT <ArrowRight size={32} />
            </button>
         </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full bg-[#f0f9ff] flex flex-col overflow-hidden font-sans">
      <main className="flex-1 flex flex-col items-center justify-center p-12 relative">
        {/* Decorative elements */}
        <div className="absolute top-20 left-20 w-64 h-64 bg-blue-400/5 rounded-full blur-3xl"></div>
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-indigo-400/5 rounded-full blur-3xl"></div>

        <div className="max-w-7xl mx-auto w-full text-center z-10">
          <div className="mb-16 space-y-3">
            <h2 className="text-6xl font-black text-[#1e3a8a] tracking-tight uppercase">LẤY SỐ THỨ TỰ</h2>
            <p className="text-xl text-slate-400 font-bold uppercase tracking-widest">Vui lòng chọn loại phiếu bên dưới</p>
            <div className="flex justify-center pt-2">
               <div className="flex items-center gap-2 text-rose-500 font-black bg-rose-50 px-4 py-1 rounded-full text-xs border border-rose-100">
                  <MapPin size={14} /> {settings.kioskName || 'Kiosk Sảnh Chính'}
               </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 px-10 max-w-6xl mx-auto">
            {/* Nút Lấy số nhanh (Thường) */}
            <button
              onClick={() => handleIssueTicket(false)}
              disabled={loading}
              className="group relative h-[420px] bg-gradient-to-br from-cyan-400 to-blue-600 rounded-[3.5rem] shadow-[0_25px_50px_-12px_rgba(37,99,235,0.3)] transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 overflow-hidden"
            >
              <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <div className="flex flex-col items-center justify-center h-full text-white p-10">
                 <div className="w-24 h-24 bg-white/20 rounded-[2rem] flex items-center justify-center mb-8 backdrop-blur-md border border-white/30 group-hover:rotate-12 transition-transform duration-500 shadow-xl">
                    <Zap size={48} fill="white" />
                 </div>
                 <h3 className="text-4xl font-black mb-3 uppercase tracking-tighter">LẤY SỐ NHANH</h3>
                 <p className="text-lg font-bold opacity-80">Số thường — Xếp hàng lần lượt</p>
              </div>
            </button>

            {/* Nút Lấy số ưu tiên */}
            <button
              onClick={() => handleIssueTicket(true)}
              disabled={loading}
              className="group relative h-[420px] bg-gradient-to-br from-rose-400 to-red-600 rounded-[3.5rem] shadow-[0_25px_50px_-12px_rgba(220,38,38,0.3)] transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50 overflow-hidden"
            >
              <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
              <div className="flex flex-col items-center justify-center h-full text-white p-10">
                 <div className="w-24 h-24 bg-white/20 rounded-[2rem] flex items-center justify-center mb-8 backdrop-blur-md border border-white/30 group-hover:scale-110 transition-transform duration-500 shadow-xl">
                    <Shield size={48} fill="white" />
                 </div>
                 <h3 className="text-4xl font-black mb-3 uppercase tracking-tighter">LẤY SỐ ƯU TIÊN</h3>
                 <p className="text-lg font-bold opacity-80">Người cao tuổi, trẻ em, thai phụ...</p>
              </div>
            </button>
          </div>
        </div>
      </main>

      <footer className="p-8 flex justify-center shrink-0">
         <p className="text-slate-300 font-black uppercase tracking-[0.5em] text-[10px] flex items-center gap-2">
            <RefreshCcw size={12} /> Kiosk: {settings.kioskId} | Mode: QUICK_BUTTONS
         </p>
      </footer>
      
      {loading && (
        <div className="fixed inset-0 bg-white/40 backdrop-blur-md z-[200] flex items-center justify-center animate-fade-in">
           <div className="flex flex-col items-center gap-8">
              <div className="relative">
                <RefreshCcw size={100} className="text-blue-600 animate-spin" />
                <Sparkles size={40} className="text-amber-400 absolute -top-2 -right-2 animate-pulse" />
              </div>
              <p className="text-3xl font-black text-slate-800 uppercase tracking-widest animate-pulse">Đang in phiếu...</p>
           </div>
        </div>
      )}
    </div>
  );
};

export default QuickNumberMode;
