import React, { useState, useEffect, useCallback } from 'react';
import { 
  Users, 
  Play, 
  Bell, 
  RefreshCcw, 
  Clock, 
  CheckCircle2, 
  SkipForward, 
  ArrowRightLeft, 
  Monitor,
  Activity,
  UserCheck,
  AlertCircle,
  History,
  MessageSquare,
  Search,
  Settings,
  LogOut,
  ArrowLeft
} from 'lucide-react';
import { apiFetch } from '../../services/apiService';
import { AppSettings, KioskType } from '../../types';

interface OperatorConsoleProps {
  settings: AppSettings;
  counterId: number;
  counterName: string;
  onLogout: () => void;
}

const OperatorConsole: React.FC<OperatorConsoleProps> = ({ settings, counterId, counterName, onLogout }) => {
  const [currentTicket, setCurrentTicket] = useState<any>(null);
  const [waitingList, setWaitingList] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ waiting: 0, served: 0, avgTime: 0 });
  const [activeTab, setActiveTab] = useState<'WAITING' | 'HISTORY' | 'TRANSFER'>('WAITING');
  const [selectedService] = useState<KioskType>(() => {
    return (localStorage.getItem('vimes_selected_service') as KioskType) || 'REGISTRATION';
  });

  // Load Initial Data
  const loadData = useCallback(async () => {
    try {
      const waiting = await apiFetch(`/api/queue/waiting-list/${counterId}?type=${selectedService}`);
      if (Array.isArray(waiting)) setWaitingList(waiting);
      
      const statsData = await apiFetch(`/api/queue/stats/${counterId}?type=${selectedService}`);
      if (statsData) setStats(statsData);

      const historyData = await apiFetch(`/api/queue/history/${counterId}?type=${selectedService}`);
      if (Array.isArray(historyData)) setHistory(historyData);
    } catch (e) {
      console.error('Error loading data:', e);
    }
  }, [counterId, selectedService]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 10000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Operations
  const handleCallNext = async (isPriority = false) => {
    if (loading || currentTicket) return;
    setLoading(true);
    try {
      const res = await apiFetch('/api/queue/call-next', {
        method: 'POST',
        body: JSON.stringify({ counterId, isPriority, type: selectedService })
      });
      if (res && res.data) {
        setCurrentTicket(res.data);
      } else {
        alert("Hết bệnh nhân đang chờ.");
      }
      loadData();
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleComplete = async () => {
    if (!currentTicket) return;
    setLoading(true);
    try {
      await apiFetch('/api/queue/complete', {
        method: 'POST',
        body: JSON.stringify({ ticketId: currentTicket.id, counterId })
      });
      setCurrentTicket(null);
      loadData();
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleRecall = async () => {
    if (!currentTicket) return;
    try {
      await apiFetch('/api/queue/call-again', {
        method: 'POST',
        body: JSON.stringify({ ticketId: currentTicket.id })
      });
    } catch (e) { console.error(e); }
  };

  const handleSkip = async () => {
    if (!currentTicket) return;
    try {
      await apiFetch('/api/queue/skip', {
        method: 'POST',
        body: JSON.stringify({ ticketId: currentTicket.id })
      });
      setCurrentTicket(null);
      loadData();
    } catch (e) { console.error(e); }
  };

  const handleTransfer = async (targetAreaId: number) => {
    if (!currentTicket) return;
    try {
      await apiFetch('/api/queue/transfer', {
        method: 'POST',
        body: JSON.stringify({ ticketId: currentTicket.id, targetAreaId })
      });
      setCurrentTicket(null);
      loadData();
    } catch (e) { console.error(e); }
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); handleCallNext(); }
      if (e.code === 'Enter') { e.preventDefault(); handleComplete(); }
      if (e.key === 'F2') { e.preventDefault(); handleRecall(); }
      if (e.key === 'F3') { e.preventDefault(); handleSkip(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentTicket, loading]);

  return (
    <div className="h-full w-full bg-slate-50 flex overflow-hidden font-sans">
      
      {/* Sidebar: Navigation & Status */}
      <aside className="w-20 bg-slate-900 flex flex-col items-center py-8 gap-8 border-r border-slate-800">
         <button 
           onClick={onLogout}
           title="Quay lại Portal"
           className="h-12 w-12 bg-blue-600 rounded-xl flex items-center justify-center text-white hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 active:scale-95"
         >
            <ArrowLeft size={20} />
         </button>
         
         <div className="flex-1 flex flex-col gap-4">
            <button 
              onClick={() => setActiveTab('WAITING')}
              className={`h-12 w-12 rounded-xl flex items-center justify-center transition-all ${activeTab === 'WAITING' ? 'bg-slate-800 text-blue-400' : 'text-slate-500 hover:text-white hover:bg-slate-800'}`}
            >
               <Users size={20} />
            </button>
            <button 
              onClick={() => setActiveTab('HISTORY')}
              className={`h-12 w-12 rounded-xl flex items-center justify-center transition-all ${activeTab === 'HISTORY' ? 'bg-slate-800 text-blue-400' : 'text-slate-500 hover:text-white hover:bg-slate-800'}`}
            >
               <History size={20} />
            </button>
            <button 
              onClick={() => setActiveTab('TRANSFER')}
              className={`h-12 w-12 rounded-xl flex items-center justify-center transition-all ${activeTab === 'TRANSFER' ? 'bg-slate-800 text-blue-400' : 'text-slate-500 hover:text-white hover:bg-slate-800'}`}
            >
               <ArrowRightLeft size={20} />
            </button>
         </div>

         <button 
           onClick={() => window.location.href = '/'}
           title="Đăng xuất hệ thống"
           className="h-12 w-12 rounded-xl flex items-center justify-center text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 transition-all"
         >
            <LogOut size={20} />
         </button>
      </aside>

      {/* Main Panel */}
      <main className="flex-1 flex flex-col overflow-hidden">
         
         {/* Header */}
         <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-4">
               <div className="h-10 w-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400">
                  <Monitor size={20} />
               </div>
                <div>
                   <div className="flex items-center gap-2 mb-0.5">
                      <h1 className="text-lg font-black text-slate-900 uppercase tracking-tight">{counterName}</h1>
                      <div className="px-2 py-0.5 bg-blue-600 text-white rounded text-[8px] font-black uppercase tracking-widest">
                        {selectedService === 'REGISTRATION' ? 'Đăng ký' : 
                         selectedService === 'EXECUTION' ? 'Chỉ định' : 
                         selectedService === 'PAYMENT' ? 'Thanh toán' : 'Lĩnh thuốc'}
                      </div>
                   </div>
                   <div className="flex items-center gap-2">
                      <span className="h-2 w-2 bg-emerald-500 rounded-full animate-pulse"></span>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Máy chủ HIS đã kết nối</p>
                   </div>
                </div>
            </div>

            <div className="flex items-center gap-6">
               <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                  <Clock size={16} className="text-slate-400" />
                  <span className="text-xs font-black text-slate-600 uppercase">{new Date().toLocaleTimeString()}</span>
               </div>
               <div className="h-8 w-[1px] bg-slate-200"></div>
               <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Nhân viên trực</p>
                  <p className="text-xs font-black text-slate-700">BS. NGUYỄN VĂN A</p>
               </div>
               <div className="h-10 w-10 bg-gradient-to-tr from-slate-700 to-slate-900 rounded-xl flex items-center justify-center text-white font-black text-xs">NA</div>
            </div>
         </header>

         <div className="flex-1 flex overflow-hidden p-6 gap-6">
            
            {/* LEFT: CURRENT CALLING & CONTROLS */}
            <section className="flex-1 flex flex-col gap-6 overflow-y-auto pr-2 custom-scrollbar">
               
               {/* Calling Card */}
               <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                  <div className="bg-slate-900 px-8 py-4 flex items-center justify-between">
                     <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Bệnh nhân hiện tại</span>
                     <div className="px-3 py-1 bg-blue-500/20 text-blue-400 rounded-full text-[9px] font-black uppercase border border-blue-500/30">Đang phục vụ</div>
                  </div>
                  
                  <div className="p-10 flex flex-col items-center text-center">
                     {currentTicket ? (
                        <>
                           <h2 className="text-8xl font-black text-blue-600 tracking-tighter mb-4 font-mono">{currentTicket.ticket_number}</h2>
                           <h3 className="text-3xl font-black text-slate-900 uppercase mb-2 tracking-tight">{currentTicket.patient_name || 'Khách lẻ'}</h3>
                           <div className="flex items-center gap-4 text-slate-400 text-sm font-bold uppercase tracking-widest">
                              <span>Mã HS: {currentTicket.doc_no || 'N/A'}</span>
                              <span className="h-1 w-1 bg-slate-300 rounded-full"></span>
                              <span>{currentTicket.is_priority ? '🔥 Ưu tiên' : 'Tiêu chuẩn'}</span>
                           </div>
                        </>
                     ) : (
                        <div className="py-12 flex flex-col items-center gap-4">
                           <div className="h-20 w-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                              <UserCheck size={40} />
                           </div>
                           <p className="text-slate-400 font-bold uppercase tracking-widest text-sm italic">Hệ thống đang sẵn sàng gọi số</p>
                        </div>
                     )}
                  </div>

                  <div className="p-8 bg-slate-50/50 border-t border-slate-100 flex gap-4">
                     {currentTicket ? (
                        <>
                           <button 
                             onClick={handleComplete}
                             className="flex-1 h-16 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black flex items-center justify-center gap-3 shadow-lg shadow-emerald-600/20 transition-all active:scale-95"
                           >
                              <CheckCircle2 size={24} /> HOÀN TẤT
                           </button>
                           <button 
                             onClick={handleRecall}
                             className="h-16 w-16 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-2xl flex items-center justify-center transition-all shadow-sm active:scale-95"
                             title="Gọi lại (F2)"
                           >
                              <Bell size={24} />
                           </button>
                           <button 
                             onClick={handleSkip}
                             className="h-16 w-16 bg-white border border-slate-200 text-rose-500 hover:bg-rose-50 rounded-2xl flex items-center justify-center transition-all shadow-sm active:scale-95"
                             title="Bỏ qua (F3)"
                           >
                              <SkipForward size={24} />
                           </button>
                        </>
                     ) : (
                        <button 
                          onClick={() => handleCallNext()}
                          disabled={loading}
                          className="flex-1 h-16 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white rounded-2xl font-black flex items-center justify-center gap-4 shadow-xl shadow-blue-600/20 transition-all active:scale-95"
                        >
                           {loading ? <div className="h-6 w-6 border-2 border-white/20 border-t-white rounded-full animate-spin"></div> : <Play size={24} fill="currentColor" />}
                           GỌI SỐ TIẾP THEO <span className="opacity-50 font-medium text-xs tracking-normal">(SPACE)</span>
                        </button>
                     )}
                  </div>
               </div>

               {/* Quick Stats Grid */}
               <div className="grid grid-cols-3 gap-6">
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-5">
                     <div className="h-12 w-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                        <Users size={24} />
                     </div>
                     <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Đang chờ</p>
                        <p className="text-2xl font-black text-slate-900">{waitingList.length}</p>
                     </div>
                  </div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-5">
                     <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                        <CheckCircle2 size={24} />
                     </div>
                     <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Đã gọi</p>
                        <p className="text-2xl font-black text-slate-900">{stats.served || 0}</p>
                     </div>
                  </div>
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-5">
                     <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center">
                        <Clock size={24} />
                     </div>
                     <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Avg Time</p>
                        <p className="text-2xl font-black text-slate-900">{stats.avgTime || 0}m</p>
                     </div>
                  </div>
               </div>

               {/* Patient Details Placeholder */}
               <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 space-y-6">
                  <div className="flex items-center justify-between">
                     <h4 className="text-sm font-black text-slate-900 uppercase tracking-tight">Thông tin chi tiết</h4>
                     <button className="text-blue-600 font-bold text-[10px] uppercase tracking-widest">Xem hồ sơ HIS</button>
                  </div>
                  
                  {currentTicket ? (
                     <div className="grid grid-cols-2 gap-y-6 gap-x-12">
                        <div>
                           <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Giới tính</p>
                           <p className="text-sm font-bold text-slate-700">{currentTicket.gender || 'Chưa xác định'}</p>
                        </div>
                        <div>
                           <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Năm sinh</p>
                           <p className="text-sm font-bold text-slate-700">{currentTicket.dob || 'N/A'}</p>
                        </div>
                        <div className="col-span-2">
                           <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Địa chỉ</p>
                           <p className="text-sm font-bold text-slate-700 leading-relaxed">{currentTicket.address || 'Đang cập nhật...'}</p>
                        </div>
                        <div className="col-span-2 pt-4 border-t border-slate-50">
                           <div className="flex items-center gap-3">
                              <MessageSquare size={16} className="text-slate-400" />
                              <p className="text-xs italic text-slate-400">Không có ghi chú đặc biệt cho bệnh nhân này.</p>
                           </div>
                        </div>
                     </div>
                  ) : (
                     <div className="py-8 text-center text-slate-300 text-xs italic">Vui lòng gọi bệnh nhân để xem chi tiết</div>
                  )}
               </div>

            </section>

            {/* RIGHT: TABBED VIEW (Waiting / History / Transfer) */}
            <aside className="w-96 flex flex-col gap-6">
               
               <div className="bg-white rounded-[2rem] border border-slate-200 shadow-sm overflow-hidden flex-1 flex flex-col">
                  <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                     <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest">
                        {activeTab === 'WAITING' ? 'Hàng chờ hiện tại' : activeTab === 'HISTORY' ? 'Lịch sử phục vụ' : 'Chuyển quầy'}
                     </h3>
                     <div className="h-6 w-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-[10px] font-black">
                        {activeTab === 'WAITING' ? waitingList.length : history.length}
                     </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                     {activeTab === 'WAITING' && (
                        <div className="space-y-3">
                           {waitingList.length === 0 ? (
                              <div className="py-20 text-center flex flex-col items-center gap-4">
                                 <AlertCircle size={32} className="text-slate-200" />
                                 <p className="text-xs text-slate-400 font-bold uppercase italic">Không có ai trong hàng chờ</p>
                              </div>
                           ) : (
                              waitingList.map((t) => (
                                 <div key={t.id} className={`p-4 rounded-2xl border transition-all ${t.is_priority ? 'bg-amber-50 border-amber-100' : 'bg-slate-50 border-slate-100'} hover:border-blue-300 group`}>
                                    <div className="flex justify-between items-start mb-2">
                                       <span className={`text-xl font-black ${t.is_priority ? 'text-amber-600' : 'text-slate-800'}`}>{t.ticket_number}</span>
                                       <span className="text-[9px] font-black text-slate-400 uppercase">{new Date(t.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                       <span className="text-xs font-bold text-slate-600 uppercase line-clamp-1">{t.patient_name || 'Khách lẻ'}</span>
                                       <button className="h-8 w-8 bg-white border border-slate-200 rounded-lg flex items-center justify-center text-slate-400 opacity-0 group-hover:opacity-100 hover:text-blue-600 transition-all">
                                          <Play size={14} fill="currentColor" />
                                       </button>
                                    </div>
                                 </div>
                              ))
                           )}
                        </div>
                     )}

                     {activeTab === 'HISTORY' && (
                        <div className="space-y-3">
                           {history.map((t) => (
                              <div key={t.id} className="p-4 rounded-2xl border border-slate-100 bg-white flex justify-between items-center opacity-60 hover:opacity-100 transition-opacity">
                                 <div>
                                    <div className="font-black text-slate-800 tracking-tight">{t.ticket_number}</div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t.patient_name || 'Khách lẻ'}</div>
                                 </div>
                                 <div className="text-right">
                                    <div className="text-[10px] font-black text-emerald-500 uppercase">Hoàn tất</div>
                                    <div className="text-[9px] text-slate-400">{new Date(t.served_at || t.created_at).toLocaleTimeString()}</div>
                                 </div>
                              </div>
                           ))}
                        </div>
                     )}
                  </div>
               </div>

               {/* Quick Search */}
               <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm flex items-center gap-3">
                  <Search size={18} className="text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Tìm kiếm số / bệnh nhân..." 
                    className="flex-1 bg-transparent text-xs font-bold focus:outline-none placeholder:text-slate-300"
                  />
               </div>

            </aside>
         </div>

      </main>

    </div>
  );
};

export default OperatorConsole;
