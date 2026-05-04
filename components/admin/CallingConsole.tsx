import React, { useState, useEffect, useCallback } from 'react';
import { 
  Users, Play, Bell, RefreshCcw, Clock, CheckCircle2, Settings,
  ChevronRight, UserPlus, History, Activity, LogOut, Monitor,
  RotateCcw, SkipForward, Megaphone, MapPin, Search, LayoutDashboard
} from 'lucide-react';
import { apiFetch } from '../../services/apiService';
import { AppSettings, Area, Room } from '../../types';

interface CallingConsoleProps {
  settings: AppSettings;
}

const CallingConsole: React.FC<CallingConsoleProps> = ({ settings }) => {
  // --- STATE QUẢN LÝ QUẦY ---
  const [selectedArea, setSelectedArea] = useState<number | null>(settings.areaId || null);
  const [selectedCounter, setSelectedCounter] = useState<number | null>(null);
  const [isConfigured, setIsConfigured] = useState(false);
  const [counters, setCounters] = useState<any[]>([]);

  // --- STATE DỮ LIỆU ---
  const [activeTab, setActiveTab] = useState<'WAITING' | 'SERVED'>('WAITING');
  const [waitingList, setWaitingList] = useState<any[]>([]);
  const [servedList, setServedList] = useState<any[]>([]);
  const [currentCall, setCurrentCall] = useState<any>(null);
  const [stats, setStats] = useState({ waiting: 0, served: 0, avgWait: 0 });
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showQuickSettings, setShowQuickSettings] = useState(false);
  const [localTemplate, setLocalTemplate] = useState(settings.callingTemplate || 'Mời bệnh nhân {name}, số thứ tự {ticket}, đến {counter}');

  // 1. Khởi tạo: Ưu tiên lấy từ localStorage, nếu không có thì dùng Area từ settings
  useEffect(() => {
    const savedCounter = localStorage.getItem('vimes_console_counter');
    const savedArea = localStorage.getItem('vimes_console_area');

    if (savedCounter) {
      setSelectedCounter(parseInt(savedCounter));
      // Nếu có counter đã lưu, ta coi như đã cấu hình xong
      setIsConfigured(true);
      // Cập nhật Area từ settings nếu nó khác với cái đã lưu (đề phòng đổi Khu ngoài Portal)
      if (settings.areaId) setSelectedArea(settings.areaId);
    } else {
      // Nếu chưa có counter, dùng Area từ settings để load danh sách quầy
      if (settings.areaId) setSelectedArea(settings.areaId);
    }
  }, [settings.areaId]);

  // Load danh sách quầy dựa trên Khu đã chọn
  useEffect(() => {
    if (selectedArea) {
      apiFetch(`/api/public/counters?areaId=${selectedArea}`).then(data => {
         const filtered = data.filter((c: any) => c.area_id === selectedArea);
         setCounters(filtered || []);
      });
    }
  }, [selectedArea]);

  // 2. Logic Lấy dữ liệu thực tế
  const fetchData = useCallback(async () => {
    if (!selectedCounter || isRefreshing) return;
    setIsRefreshing(true);
    try {
      const data = await apiFetch(`/api/queue/counter/${selectedCounter}`);
      if (data) {
        setWaitingList(data.waitingList || []);
        setCurrentCall(data.currentTicket ? { 
          id: data.currentTicketId,
          ticket_number: data.currentTicket, 
          patient_name: data.currentName,
          is_priority: data.isPriority 
        } : null);
        setStats({
          waiting: data.waitingList?.length || 0,
          served: data.servedCount || 0,
          avgWait: data.avgWaitTime || 0
        });
      }
      if (activeTab === 'SERVED') {
         const history = await apiFetch(`/api/queue/history/${selectedCounter}`);
         setServedList(history || []);
      }
    } catch (e) { console.error('Fetch error:', e); } 
    finally { setIsRefreshing(false); }
  }, [selectedCounter, activeTab]);

  // 3. Hệ thống PHÍM TẮT (HOTKEYS)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isConfigured || document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') return;
      switch(e.code) {
        case 'Space': 
          e.preventDefault();
          if (!currentCall) handleCallNext(false); 
          break;
        case 'KeyR': handleRecall(); break;
        case 'KeyC': handleComplete(); break;
        case 'KeyS': handleSkip(); break;
        case 'KeyP': handleCallNext(true); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isConfigured, currentCall]);

  // 4. SSE Real-time cập nhật
  useEffect(() => {
    if (!isConfigured || !selectedCounter) return;
    fetchData();
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    const host = window.location.hostname;
    const port = window.location.port || (window.location.hostname === 'localhost' ? '3001' : '');
    const baseUrl = port ? `${protocol}//${host}:${port}` : `${protocol}//${host}`;
    const eventSource = new EventSource(`${baseUrl}/api/queue/events`);
    eventSource.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data);
        if (event.type === 'NEW_TICKET' || event.type === 'QUEUE_UPDATED' || event.type === 'NEW_CALL') {
          fetchData();
        }
      } catch (err) { console.error(err); }
    };
    return () => eventSource.close();
  }, [isConfigured, selectedCounter, fetchData]);

  // --- ACTIONS ---
  const handleCallNext = async (isPriority: boolean = false) => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await apiFetch('/api/queue/call-next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ counterId: selectedCounter, isPriority })
      });
      if (res.success) fetchData();
      else alert(res.message || 'Hết bệnh nhân trong hàng đợi');
    } catch (e) { alert('Lỗi gọi số'); } 
    finally { setLoading(false); }
  };

  const handleRecall = async () => {
    if (!currentCall || loading) return;
    setLoading(true);
    try {
      await apiFetch('/api/queue/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'CALL_AGAIN',
          ticket: currentCall.ticket_number,
          patientName: currentCall.patient_name,
          counterId: selectedCounter,
          counterName: counters.find(c => c.counter_id === selectedCounter)?.counter_name || `Quầy ${selectedCounter}`,
          areaId: selectedArea
        })
      });
    } catch (e) { alert('Lỗi gọi lại'); } 
    finally { setLoading(false); }
  };

  const handleComplete = async () => {
    if (!currentCall || loading) return;
    setLoading(true);
    try {
      await apiFetch('/api/queue/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: currentCall.id })
      });
      fetchData();
    } catch (e) { alert('Lỗi hoàn tất'); } 
    finally { setLoading(false); }
  };

  const handleSkip = async () => {
    if (!currentCall || loading) return;
    setLoading(true);
    try {
      await apiFetch('/api/queue/skip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: currentCall.id })
      });
      setCurrentCall(null);
      fetchData();
    } catch (e) { alert('Lỗi bỏ qua'); } 
    finally { setLoading(false); }
  };

  const handleSaveConfig = () => {
    if (selectedCounter) {
      localStorage.setItem('vimes_console_counter', selectedCounter.toString());
      if (selectedArea) localStorage.setItem('vimes_console_area', selectedArea.toString());
      setIsConfigured(true);
    }
  };

  // --- GIAO DIỆN CHỌN QUẦY ---
  if (!isConfigured) {
    return (
      <div className="h-full w-full bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-xl w-full bg-white rounded-[3rem] p-10 shadow-2xl animate-in zoom-in duration-500">
           <div className="flex justify-center mb-6">
              <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center text-blue-600 shadow-inner">
                 <Monitor size={40} />
              </div>
           </div>
           
           <h2 className="text-3xl font-black text-slate-900 text-center mb-1 tracking-tight uppercase">Chọn Quầy Làm Việc</h2>
           <p className="text-slate-500 text-center mb-8 font-bold flex items-center justify-center gap-2">
              <MapPin size={16} className="text-blue-500" /> KHU VỰC: <span className="text-blue-600 underline uppercase">{settings.areaName || 'Mặc định'}</span>
           </p>

           <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 max-h-[300px] overflow-y-auto p-2 custom-scrollbar">
                  {counters.length > 0 ? counters.map(counter => (
                      <button 
                        key={counter.counter_id}
                        onClick={() => setSelectedCounter(counter.counter_id)}
                        className={`p-6 rounded-2xl border-2 transition-all text-center relative group ${selectedCounter === counter.counter_id ? 'border-blue-600 bg-blue-600 text-white shadow-xl scale-[1.02]' : 'border-slate-100 hover:border-blue-200 text-slate-600 bg-slate-50'}`}
                      >
                        <p className="font-black text-xl">{counter.counter_name}</p>
                        <p className={`text-[9px] uppercase font-bold tracking-widest mt-1 ${selectedCounter === counter.counter_id ? 'text-blue-100' : 'text-slate-400'}`}>ID: {counter.counter_id}</p>
                        {selectedCounter === counter.counter_id && (
                          <div className="absolute -top-2 -right-2 bg-emerald-500 text-white rounded-full p-1 shadow-lg">
                             <CheckCircle2 size={16} />
                          </div>
                        )}
                      </button>
                  )) : (
                    <div className="col-span-2 py-10 text-center text-slate-400 font-bold uppercase text-xs italic bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                       Không tìm thấy quầy nào thuộc khu vực này
                    </div>
                  )}
              </div>

              <button 
                onClick={handleSaveConfig}
                disabled={!selectedCounter}
                className={`w-full py-5 rounded-2xl font-black text-xl transition-all shadow-2xl flex items-center justify-center gap-4 active:scale-95 ${selectedCounter ? 'bg-blue-600 text-white shadow-blue-500/30 hover:bg-blue-700' : 'bg-slate-100 text-slate-300 cursor-not-allowed'}`}
              >
                 VÀO BÀN ĐIỀU KHIỂN <ChevronRight size={24} />
              </button>
           </div>
        </div>
      </div>
    );
  }

  // --- GIAO DIỆN CHÍNH ---
  return (
    <div className="h-full flex flex-col bg-slate-50 font-sans overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 p-5 shrink-0 shadow-sm relative z-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
             <div className="h-14 w-14 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20">
                <Monitor size={28} />
             </div>
             <div>
               <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-black text-slate-900 tracking-tighter uppercase">
                    {counters.find(c => c.counter_id === selectedCounter)?.counter_name || `Quầy số ${selectedCounter}`}
                  </h2>
                  <button 
                    onClick={() => { setIsConfigured(false); localStorage.removeItem('vimes_console_counter'); }}
                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                    title="Đổi quầy làm việc"
                  >
                    <RefreshCcw size={14} />
                  </button>
               </div>
               <div className="flex items-center gap-2 mt-0.5">
                  <div className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
                  <span className="text-emerald-600 font-black text-[8px] uppercase tracking-widest">{settings.areaName || 'Khu vực làm việc'} • Trực tuyến</span>
               </div>
             </div>
          </div>

          <div className="flex items-center gap-3">
             <div className="hidden lg:flex items-center gap-3 mr-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">
                <div className="flex items-center gap-1.5 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                   <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-800">Space</span> Tiếp
                </div>
                <div className="flex items-center gap-1.5 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                   <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-800">R</span> Gọi lại
                </div>
                <div className="flex items-center gap-1.5 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                   <span className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-800">C</span> Xong
                </div>
             </div>

             <button onClick={fetchData} className={`p-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-blue-100 hover:text-blue-600 transition-all ${isRefreshing ? 'animate-spin' : ''}`}><RefreshCcw size={18} /></button>
             <button onClick={() => setShowQuickSettings(true)} className="px-5 py-2.5 bg-slate-900 text-white rounded-xl font-black uppercase tracking-widest text-[9px] flex items-center gap-2 shadow-lg"><Settings size={14} /> Cài đặt</button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
           <div className="bg-blue-50 p-3 rounded-xl border border-blue-100 flex items-center gap-3">
              <div className="p-2 bg-white rounded-lg text-blue-600 shadow-sm"><Users size={20} /></div>
              <div>
                 <p className="text-blue-900/60 text-[7px] font-black uppercase tracking-widest mb-0.5">Đang chờ</p>
                 <p className="text-xl font-black text-blue-900">{stats.waiting}</p>
              </div>
           </div>
           <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100 flex items-center gap-3">
              <div className="p-2 bg-white rounded-lg text-emerald-600 shadow-sm"><CheckCircle2 size={20} /></div>
              <div>
                 <p className="text-emerald-900/60 text-[7px] font-black uppercase tracking-widest mb-0.5">Đã phục vụ</p>
                 <p className="text-xl font-black text-emerald-900">{stats.served}</p>
              </div>
           </div>
           <div className="bg-purple-50 p-3 rounded-xl border border-purple-100 flex items-center gap-3">
              <div className="p-2 bg-white rounded-lg text-purple-600 shadow-sm"><Clock size={20} /></div>
              <div>
                 <p className="text-purple-900/60 text-[7px] font-black uppercase tracking-widest mb-0.5">Chờ TB</p>
                 <p className="text-xl font-black text-purple-900">{stats.avgWait} <span className="text-xs font-bold">m</span></p>
              </div>
           </div>
           <div className="bg-orange-50 p-3 rounded-xl border border-orange-100 flex items-center gap-3">
              <div className="p-2 bg-white rounded-lg text-orange-600 shadow-sm"><Activity size={20} /></div>
              <div>
                 <p className="text-orange-900/60 text-[7px] font-black uppercase tracking-widest mb-0.5">Trạng thái</p>
                 <p className="text-lg font-black text-orange-900 uppercase">ONLINE</p>
              </div>
           </div>
        </div>
      </div>

      {/* Main Area */}
      <div className="flex-1 flex flex-col md:flex-row gap-5 p-5 overflow-hidden">
        {/* Left: Queue */}
        <div className="flex-[3] bg-white rounded-[2rem] shadow-xl shadow-slate-200/50 border border-slate-200 flex flex-col overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/30 shrink-0">
             <div className="flex gap-1.5 p-1 bg-slate-200/50 rounded-xl">
                {['WAITING', 'SERVED'].map(tab => (
                   <button key={tab} onClick={() => setActiveTab(tab as any)} className={`px-5 py-2 rounded-lg font-black text-[9px] tracking-widest transition-all ${activeTab === tab ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
                     {tab === 'WAITING' ? 'DANH SÁCH CHỜ' : 'ĐÃ PHỤC VỤ'}
                   </button>
                ))}
             </div>
             <button onClick={fetchData} className="text-blue-500 text-[9px] font-black uppercase hover:underline">Làm mới</button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 custom-scrollbar">
             {activeTab === 'WAITING' && waitingList.map((ticket, idx) => (
                <div key={ticket.id || idx} className="group flex items-center justify-between p-3.5 bg-white border border-slate-100 rounded-2xl hover:border-blue-200 hover:bg-blue-50/30 transition-all">
                   <div className="flex items-center gap-5">
                      <div className="text-3xl font-black text-slate-900 w-14 tracking-tighter">{ticket.ticket_number}</div>
                      <div className="h-6 w-[1px] bg-slate-100"></div>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                           <h4 className="font-black text-slate-800 text-base uppercase tracking-tight">{ticket.patient_name || 'Khách vãng lai'}</h4>
                           {ticket.is_priority && (
                             <span className="bg-rose-500 text-white text-[7px] font-black px-1.5 py-0.5 rounded-full uppercase">Ưu tiên</span>
                           )}
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-400">
                           <Clock size={10} />
                           <span className="text-[9px] font-bold uppercase tracking-widest">Lấy số: {new Date(ticket.created_at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</span>
                        </div>
                      </div>
                   </div>
                   <button onClick={() => apiFetch('/api/queue/call-specific', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticketId: ticket.id, counterId: selectedCounter }) }).then(fetchData)} className="p-2.5 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-500/20 hover:bg-blue-700 transition-all flex items-center gap-2 font-black uppercase text-[9px] tracking-widest"><Play size={12} fill="currentColor" /> Gọi số</button>
                </div>
             ))}

             {activeTab === 'SERVED' && servedList.map((ticket, idx) => (
                <div key={ticket.id || idx} className="flex items-center justify-between p-3 bg-slate-50/50 border border-slate-100 rounded-xl">
                   <div className="flex items-center gap-5">
                      <div className="text-2xl font-black text-slate-400 w-14 tracking-tighter">{ticket.ticket_number}</div>
                      <div>
                        <h4 className="font-bold text-slate-500 text-base uppercase tracking-tight">{ticket.patient_name}</h4>
                        <div className="flex items-center gap-1.5 text-slate-400">
                           <CheckCircle2 size={10} />
                           <span className="text-[9px] font-bold uppercase tracking-widest">Xong: {new Date(ticket.served_at || ticket.updated_at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</span>
                        </div>
                      </div>
                   </div>
                   <button onClick={() => apiFetch('/api/queue/call-specific', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticketId: ticket.id, counterId: selectedCounter }) }).then(fetchData)} className="p-2 bg-slate-200 text-slate-600 rounded-lg hover:bg-blue-600 hover:text-white transition-all"><RotateCcw size={12} /></button>
                </div>
             ))}

             {(activeTab === 'WAITING' && waitingList.length === 0) && (
                <div className="h-full flex flex-col items-center justify-center text-slate-300 gap-3 py-10 opacity-30">
                   <Users size={48} />
                   <p className="font-black text-[10px] uppercase tracking-widest">Trống</p>
                </div>
             )}
          </div>
        </div>

        {/* Right: Controller */}
        <div className="flex-[2] flex flex-col gap-5 overflow-hidden">
           <div className="bg-slate-900 rounded-[2rem] p-8 text-white shadow-2xl relative overflow-hidden flex-1 flex flex-col border border-white/5">
              <div className="absolute top-0 right-0 w-40 h-40 bg-blue-500/10 blur-[60px] rounded-full -mr-20 -mt-20"></div>
              <div className="relative z-10 flex flex-col h-full">
                 <div className="mb-4 flex justify-between items-center">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-600/20 text-blue-400 rounded-full text-[7px] font-black uppercase tracking-[0.2em] border border-blue-500/30">
                       <Activity size={10} className="animate-pulse" /> Phục vụ
                    </span>
                    {currentCall?.is_priority && <span className="bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[7px] font-black px-3 py-1 rounded-full uppercase tracking-widest animate-pulse">Ưu tiên</span>}
                 </div>

                 <div className="space-y-1 mb-6">
                    <p className="text-slate-500 font-black uppercase tracking-[0.2em] text-[8px]">Số thứ tự hiện tại</p>
                    <div className="text-[100px] font-black leading-none text-white tracking-tighter drop-shadow-2xl font-mono">
                       {currentCall ? currentCall.ticket_number : '---'}
                    </div>
                 </div>

                 {currentCall ? (
                   <div className="p-5 bg-white/5 rounded-2xl border border-white/10 backdrop-blur-md mb-6">
                      <p className="text-blue-400 text-[7px] font-black uppercase tracking-[0.3em] mb-1.5">Bệnh nhân</p>
                      <h4 className="text-xl font-black uppercase tracking-tight text-white mb-1 truncate">{currentCall.patient_name}</h4>
                      <p className="text-slate-500 font-bold text-[9px] tracking-widest">{currentCall.is_priority ? 'Phân loại: Ưu tiên' : 'Phân loại: Thường'}</p>
                   </div>
                 ) : (
                   <div className="flex-1 flex flex-col items-center justify-center p-5 bg-black/20 rounded-2xl border border-white/5 border-dashed mb-6">
                      <p className="text-slate-600 font-black uppercase tracking-widest text-[9px] text-center italic">Sẵn sàng gọi số mới</p>
                   </div>
                 )}

                 <div className="mt-auto space-y-2.5">
                    {!currentCall ? (
                      <div className="grid grid-cols-1 gap-2.5">
                        <button onClick={() => handleCallNext(true)} disabled={loading} className="w-full py-4 bg-rose-600 text-white rounded-xl font-black text-base hover:bg-rose-700 transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-rose-900/20"><Megaphone size={20} /> ƯU TIÊN (P)</button>
                        <button onClick={() => handleCallNext(false)} disabled={loading} className="w-full py-5 bg-blue-600 text-white rounded-2xl font-black text-xl hover:bg-blue-700 transition-all flex items-center justify-center gap-3 shadow-2xl shadow-blue-500/40 group"><UserPlus size={28} /> TIẾP THEO (Space)</button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        <button onClick={handleRecall} disabled={loading} className="py-4 bg-slate-800 text-white rounded-xl font-black text-xs hover:bg-slate-700 transition-all flex items-center justify-center gap-2"><Bell size={18} /> GỌI LẠI (R)</button>
                        <button onClick={handleComplete} disabled={loading} className="py-4 bg-emerald-600 text-white rounded-xl font-black text-xs hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"><CheckCircle2 size={18} /> XONG (C)</button>
                      </div>
                    )}
                    {currentCall && <button onClick={handleSkip} disabled={loading} className="w-full py-3 bg-white/5 text-slate-500 rounded-lg font-black text-[8px] hover:bg-rose-600/20 hover:text-rose-400 transition-all uppercase tracking-[0.2em] flex items-center justify-center gap-1.5"><SkipForward size={12} /> BỎ QUA (S)</button>}
                 </div>
              </div>
           </div>

           {/* Footer */}
           <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-slate-400"><History size={14} /><span className="text-[8px] font-bold uppercase tracking-widest">Hôm nay: {stats.served}</span></div>
              <button onClick={() => { setIsConfigured(false); localStorage.removeItem('vimes_console_counter'); }} className="text-rose-500 hover:text-rose-600 font-black text-[8px] uppercase tracking-widest flex items-center gap-1.5"><LogOut size={12} /> Đổi quầy</button>
           </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showQuickSettings && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-black text-base text-slate-800 uppercase tracking-tight flex items-center gap-2"><Bell className="text-blue-600" /> Âm thanh</h3>
              <button onClick={() => setShowQuickSettings(false)} className="text-slate-400 hover:text-slate-800"><LogOut size={20} className="rotate-180" /></button>
            </div>
            <div className="p-5 space-y-5">
              <div className="space-y-2">
                <label className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Template gọi số</label>
                <textarea className="w-full h-24 p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-blue-500 transition-all font-bold text-slate-700 text-xs" value={localTemplate} onChange={e => setLocalTemplate(e.target.value)} />
              </div>
              <button onClick={() => { const newSettings = { ...settings, callingTemplate: localTemplate }; localStorage.setItem('medikiosk_settings', JSON.stringify(newSettings)); window.dispatchEvent(new Event('settingsUpdated')); setShowQuickSettings(false); }} className="w-full py-4 bg-blue-600 text-white rounded-xl font-black text-base hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/20">LƯU CÀI ĐẶT</button>
            </div>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.1); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.2); }
      `}} />
    </div>
  );
};

export default CallingConsole;
