import React, { useState, useEffect, useRef } from 'react';
import { 
  Volume2, 
  VolumeX, 
  Tv, 
  Monitor, 
  Clock, 
  Calendar, 
  Activity,
  ChevronRight,
  ShieldCheck,
  Stethoscope,
  Info
} from 'lucide-react';
import { apiFetch } from '../../services/apiService';
import { AppSettings } from '../../types';

interface DisplaySystemProps {
  settings: AppSettings;
  mode: 'SINGLE' | 'CENTRAL';
  onBack: () => void;
}

const DisplaySystem: React.FC<DisplaySystemProps> = ({ settings, mode, onBack }) => {
  const [callingList, setCallingList] = useState<any[]>([]);
  const [waitingList, setWaitingList] = useState<any[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [newsTicker, setNewsTicker] = useState<string[]>([]);
  
  const lastCalledId = useRef<number | null>(null);

  // Load Data
  const fetchData = async () => {
    try {
      const endpoint = mode === 'CENTRAL' ? '/api/queue/display/all' : `/api/queue/display/${settings.kioskId}`;
      const data = await apiFetch(endpoint);
      if (Array.isArray(data)) {
        setCallingList(data);
        
        // Phát âm thanh nếu có số mới
        const topTicket = data[0];
        if (topTicket && topTicket.id !== lastCalledId.current && !isMuted) {
           lastCalledId.current = topTicket.id;
           playCallingSound(topTicket);
        }
      }

      // Lấy thêm hàng chờ nếu là màn hình trung tâm
      if (mode === 'CENTRAL') {
        const waiting = await apiFetch('/api/queue/waiting-list/all');
        if (Array.isArray(waiting)) setWaitingList(waiting.slice(0, 10));
      }
    } catch (e) { console.error('Fetch display error:', e); }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000); // 3s update
    const timeInterval = setInterval(() => setCurrentTime(new Date()), 1000);
    
    // Demo news ticker
    setNewsTicker([
      "Bệnh viện đa khoa VIMES chúc quý khách sức khỏe và bình an.",
      "Vui lòng đeo khẩu trang và sát khuẩn tay thường xuyên tại các khu vực công cộng.",
      "Hệ thống đặt lịch khám online qua App VIMES đã chính thức đi vào hoạt động."
    ]);

    return () => {
      clearInterval(interval);
      clearInterval(timeInterval);
    };
  }, [mode, isMuted]);

  const playCallingSound = (ticket: any) => {
    // Logic phát âm thanh AI hoặc File mẫu
    console.log(`Calling: ${ticket.ticket_number} to ${ticket.counter_name}`);
    const utterance = new SpeechSynthesisUtterance(
      `Mời bệnh nhân số ${ticket.ticket_number}, đến ${ticket.counter_name}`
    );
    utterance.lang = 'vi-VN';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="h-full w-full bg-[#0a0f1e] text-white flex flex-col overflow-hidden font-sans select-none">
      
      {/* Header */}
      <header className="h-24 px-12 bg-slate-900/50 backdrop-blur-xl border-b border-white/5 flex items-center justify-between z-10 shadow-2xl">
         <div className="flex items-center gap-8">
            <div className="h-16 w-16 bg-white rounded-2xl p-2 shadow-lg">
               <img src={settings.hospitalLogo} alt="Logo" className="w-full h-full object-contain" />
            </div>
            <div>
               <h1 className="text-3xl font-black tracking-tight uppercase leading-none mb-1">{settings.hospitalName}</h1>
               <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 text-emerald-400">
                     <ShieldCheck size={14} />
                     <span className="text-[10px] font-black uppercase tracking-widest">Tiêu chuẩn JCI</span>
                  </div>
                  <div className="h-3 w-[1px] bg-white/10"></div>
                  <div className="flex items-center gap-2 text-blue-400">
                     <Stethoscope size={14} />
                     <span className="text-[10px] font-black uppercase tracking-widest">Chất lượng quốc tế</span>
                  </div>
               </div>
            </div>
         </div>

         <div className="flex items-center gap-12">
            <div className="text-right flex flex-col items-end">
               <div className="flex items-center gap-3 text-4xl font-black tracking-tighter text-blue-400 font-mono">
                  <Clock size={32} className="text-white/20" />
                  {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
               </div>
               <p className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em] mt-1">
                  {currentTime.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
               </p>
            </div>
            
            <button 
              onClick={() => setIsMuted(!isMuted)}
              className={`h-14 w-14 rounded-2xl flex items-center justify-center transition-all border ${isMuted ? 'bg-rose-500/10 border-rose-500/30 text-rose-500' : 'bg-white/5 border-white/10 text-white/40 hover:text-white hover:bg-white/10'}`}
            >
               {isMuted ? <VolumeX size={28} /> : <Volume2 size={28} />}
            </button>
         </div>
      </header>

      {/* Main Grid */}
      <main className="flex-1 p-8 grid grid-cols-12 gap-8 overflow-hidden">
         
         {/* LEFT PANEL: MAIN CALLING AREA */}
         <section className="col-span-8 flex flex-col gap-8 h-full">
            
            {/* Top Priority / Last Call */}
            <div className="flex-1 bg-gradient-to-br from-blue-600 to-indigo-900 rounded-[3rem] p-10 flex flex-col justify-center items-center relative overflow-hidden shadow-[0_40px_80px_rgba(0,0,0,0.4)] border border-white/10">
               <div className="absolute top-10 left-10 px-6 py-2 bg-white/10 backdrop-blur-md rounded-full border border-white/20 flex items-center gap-3">
                  <Activity size={20} className="text-emerald-400 animate-pulse" />
                  <span className="text-xs font-black uppercase tracking-widest">Đang gọi</span>
               </div>
               
               {callingList.length > 0 ? (
                  <div className="text-center space-y-8 animate-in zoom-in duration-700">
                     <h2 className="text-[16rem] font-black leading-none tracking-tighter text-white drop-shadow-[0_20px_40px_rgba(0,0,0,0.5)] font-mono">
                        {callingList[0].ticket_number}
                     </h2>
                     <div className="space-y-2">
                        <p className="text-6xl font-black uppercase tracking-tight text-emerald-400">{callingList[0].counter_name}</p>
                        <p className="text-2xl font-bold text-white/50 uppercase tracking-widest">{callingList[0].patient_name || 'Mời bệnh nhân vào phòng'}</p>
                     </div>
                  </div>
               ) : (
                  <div className="text-center space-y-6 opacity-20">
                     <Tv size={120} strokeWidth={1} />
                     <p className="text-2xl font-black uppercase tracking-widest italic">Chưa có số nào đang gọi</p>
                  </div>
               )}

               <div className="absolute bottom-0 left-0 right-0 h-2 bg-white/10">
                  <div className="h-full bg-emerald-500 animate-progress-fast"></div>
               </div>
            </div>

            {/* List of Other Calling Numbers */}
            <div className="h-1/3 grid grid-cols-3 gap-6">
               {callingList.slice(1, 4).map((item, idx) => (
                  <div key={idx} className="bg-white/5 border border-white/10 rounded-[2.5rem] p-8 flex flex-col items-center justify-center text-center space-y-2 hover:bg-white/10 transition-colors">
                     <p className="text-5xl font-black text-blue-400 font-mono tracking-tighter">{item.ticket_number}</p>
                     <p className="text-lg font-black text-white uppercase line-clamp-1">{item.counter_name}</p>
                  </div>
               ))}
               {/* Fill empty slots */}
               {Array.from({ length: Math.max(0, 3 - callingList.slice(1, 4).length) }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="bg-white/5 border border-white/5 rounded-[2.5rem] p-8 flex flex-col items-center justify-center opacity-10">
                     <Clock size={40} />
                  </div>
               ))}
            </div>

         </section>

         {/* RIGHT PANEL: SUMMARY / WAITING */}
         <aside className="col-span-4 flex flex-col gap-8 h-full">
            
            <div className="flex-1 bg-slate-900/80 border border-white/5 rounded-[3rem] p-8 flex flex-col shadow-inner">
               <div className="flex items-center justify-between mb-8">
                  <h3 className="text-lg font-black uppercase tracking-widest text-white/40 flex items-center gap-3">
                     <Activity size={20} className="text-blue-500" />
                     Danh sách chuẩn bị
                  </h3>
                  <div className="h-8 w-8 bg-blue-500/20 rounded-full flex items-center justify-center text-blue-400 font-black text-xs">
                     {waitingList.length}
                  </div>
               </div>

               <div className="flex-1 space-y-3 overflow-hidden">
                  {waitingList.length > 0 ? (
                    waitingList.map((t, idx) => (
                       <div key={idx} className="bg-white/5 border border-white/5 p-5 rounded-2xl flex items-center justify-between hover:bg-white/10 transition-all">
                          <div className="flex items-center gap-5">
                             <div className="h-12 w-12 bg-white/5 rounded-xl flex items-center justify-center font-black text-blue-400">
                                {idx + 1}
                             </div>
                             <div>
                                <p className="text-2xl font-black text-white leading-none">{t.ticket_number}</p>
                                <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest mt-1">Sắp đến lượt</p>
                             </div>
                          </div>
                          <ChevronRight size={20} className="text-white/10" />
                       </div>
                    ))
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-white/10 gap-4">
                       <Info size={64} />
                       <p className="font-black uppercase text-xs tracking-widest">Hệ thống đang rỗng</p>
                    </div>
                  )}
               </div>
            </div>

            {/* Video / Info Placeholder */}
            <div className="h-1/3 bg-black rounded-[3rem] border border-white/5 relative overflow-hidden group">
               <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&q=80&w=2053')] bg-cover bg-center opacity-40 group-hover:scale-110 transition-transform duration-[10s]"></div>
               <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent"></div>
               <div className="absolute bottom-8 left-8 right-8">
                  <p className="text-emerald-400 text-[10px] font-black uppercase tracking-widest mb-1">Tin tức & Sự kiện</p>
                  <h4 className="text-lg font-black uppercase tracking-tight leading-tight">Phòng chống dịch bệnh và Chăm sóc sức khỏe gia đình</h4>
               </div>
            </div>

         </aside>

      </main>

      {/* News Ticker */}
      <footer className="h-16 bg-blue-600 flex items-center overflow-hidden border-t border-blue-500 shadow-[0_-10px_40px_rgba(37,99,235,0.2)]">
         <div className="bg-blue-700 h-full px-8 flex items-center z-10">
            <h5 className="text-xs font-black uppercase tracking-widest whitespace-nowrap">Thông báo</h5>
         </div>
         <div className="flex-1 flex items-center">
            <div className="animate-ticker whitespace-nowrap flex items-center gap-16 px-8">
               {newsTicker.map((msg, i) => (
                  <div key={i} className="flex items-center gap-4">
                     <span className="h-2 w-2 bg-white/50 rounded-full"></span>
                     <span className="text-sm font-black uppercase tracking-wider">{msg}</span>
                  </div>
               ))}
               {/* Repeat for continuous loop */}
               {newsTicker.map((msg, i) => (
                  <div key={`dup-${i}`} className="flex items-center gap-4">
                     <span className="h-2 w-2 bg-white/50 rounded-full"></span>
                     <span className="text-sm font-black uppercase tracking-wider">{msg}</span>
                  </div>
               ))}
            </div>
         </div>
      </footer>

      {/* Global CSS for Animations */}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes scan {
          0% { top: 0; }
          100% { top: 100%; }
        }
        @keyframes ticker {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-ticker {
          animation: ticker 40s linear infinite;
        }
        .animate-scan {
          animation: scan 3s ease-in-out infinite alternate;
        }
        @keyframes progress-fast {
          0% { width: 0%; }
          100% { width: 100%; }
        }
        .animate-progress-fast {
          animation: progress-fast 3s linear infinite;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.1);
          border-radius: 10px;
        }
      ` }} />
    </div>
  );
};

export default DisplaySystem;
