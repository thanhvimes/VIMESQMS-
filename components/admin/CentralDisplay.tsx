import React, { useState, useEffect, useRef } from 'react';
import { 
  Volume2, 
  VolumeX, 
  Settings,
  X,
  ChevronRight,
  Check,
  Activity
} from 'lucide-react';
import { apiFetch } from '../../services/apiService';
import { AppSettings } from '../../types';

interface CounterState {
  counter_id: number;
  counter_name: string;
  is_priority: boolean;
  area_id: number;
  area_name: string;
  current_ticket: string | null;
  current_name: string | null;
}

interface CentralDisplayProps {
  onBack?: () => void;
  settings?: AppSettings;
}

const CentralDisplay: React.FC<CentralDisplayProps> = ({ onBack, settings }) => {
  const [counters, setCounters] = useState<CounterState[]>([]);
  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const [isMuted, setIsMuted] = useState(() => localStorage.getItem('vimes_central_muted') === 'true');

  const [hasInteracted, setHasInteracted] = useState(false);
  const [callingCounterId, setCallingCounterId] = useState<number | null>(null);
  const [clock, setClock] = useState(new Date());
  const [showSettings, setShowSettings] = useState(false);
  const [gridCols, setGridCols] = useState(() => {
    const saved = localStorage.getItem('vimes_central_cols');
    return parseInt(saved || '2');
  });
  const [selectedCounterIds, setSelectedCounterIds] = useState<number[]>(() => {
    const saved = localStorage.getItem('vimes_central_selected_counters');
    return saved ? JSON.parse(saved) : [];
  });
  const selectedArea = JSON.parse(localStorage.getItem('vimes_selected_area') || 'null');

  // Queue for voice announcements using Refs to avoid race conditions
  const voiceQueueRef = useRef<any[]>([]);
  const isSpeakingRef = useRef(false);
  const [isSpeakingUI, setIsSpeakingUI] = useState(false); // For UI flashing only
  const isMutedRef = useRef(isMuted);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (isMuted) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      // Reset speaking state if muted
      isSpeakingRef.current = false;
      setIsSpeakingUI(false);
    }
  }, [isMuted]);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    audioRef.current = new Audio();

    const handleAudioEnded = () => {
      console.log('[CentralAudio] Finished playing, checking queue...');
      isSpeakingRef.current = false;
      setIsSpeakingUI(false);
      
      processNextInQueue();
    };

    audioRef.current.addEventListener('ended', handleAudioEnded);
    return () => {
      audioRef.current?.removeEventListener('ended', handleAudioEnded);
    };
  }, []);

  useEffect(() => {
    fetchInitialData();

    // SSE for real-time updates
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    const host = window.location.hostname;
    const port = window.location.port || (window.location.hostname === 'localhost' ? '3001' : '');
    const baseUrl = port ? `${protocol}//${host}:${port}` : `${protocol}//${host}`;
    const eventSource = new EventSource(`${baseUrl}/api/queue/events`);

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('[CentralDisplay SSE] Event received:', data);
        
        if (data.type === 'QUEUE_UPDATED' || data.type === 'NEW_CALL' || data.type === 'CALL_AGAIN') {
            // Re-fetch current states for all active counters
            fetchInitialData();
            
            if (data.type === 'NEW_CALL' || data.type === 'CALL_AGAIN') {
               // Only queue if this counter is one of our selected counters
               const eventCounterId = Number(data.counterId);
               if (selectedCounterIds.length === 0 || selectedCounterIds.includes(eventCounterId)) {
                  handleNewCall(data);
               }
            }
        }
      } catch (e) {
        console.error('[SSE] Error parsing data:', e);
      }
    };

    // Live clock
    const clockInterval = setInterval(() => setClock(new Date()), 1000);

    return () => { eventSource.close(); clearInterval(clockInterval); };
  }, [selectedCounterIds]);

  const processNextInQueue = () => {
    if (isSpeakingRef.current || voiceQueueRef.current.length === 0) return;

    const nextCall = voiceQueueRef.current.shift();
    if (!nextCall) return;

    isSpeakingRef.current = true;
    setIsSpeakingUI(true);
    setCallingCounterId(Number(nextCall.counterId));
    
    const getTicketNumber = (call: any) => {
        if (!call) return '---';
        const fromTicket = call.ticket?.ticket_number || call.ticket?.ticketNumber || call.ticket?.ticket_no || call.ticket?.number;
        if (fromTicket) return String(fromTicket);
        const topLevel = call.ticketNumber || call.ticket_number || call.ticket_no;
        if (topLevel) return String(topLevel);
        if (call.ticket && (typeof call.ticket === 'string' || typeof call.ticket === 'number')) return String(call.ticket);
        return '---';
      };
    
    const ticketNum = getTicketNumber(nextCall);
    const pName = nextCall.ticket?.patient_name || nextCall.patientName || 'Bệnh nhân';
    
    // Phát âm thanh Ding-dong
    playDingDong();
    
    setTimeout(() => {
      console.log('[CentralAudio] Triggering speech for:', pName);
      speakPatient(ticketNum, pName, nextCall.counterName || 'quầy phục vụ');
    }, 1500);
  };

  const fetchInitialData = async () => {
     try {
        const url = selectedArea 
           ? `/api/queue/central?areaId=${selectedArea.area_id || selectedArea.id}`
           : '/api/queue/central';
        const data = await apiFetch(url);
        
        // Filter by selectedCounterIds if configured
        let activeCounters = data.counters || [];
        if (selectedCounterIds.length > 0) {
           activeCounters = activeCounters.filter((c: any) => selectedCounterIds.includes(c.counter_id));
        }
        
        setCounters(activeCounters);
     } catch (e) {
        console.error('[CentralDisplay] Fetch error:', e);
     }
  };

  const handleNewCall = (data: any) => {
    console.log('[CentralAudio] New Call added to queue Ref:', data);
    voiceQueueRef.current.push(data);
    processNextInQueue();
  };

  const playDingDong = () => {
    if (isMutedRef.current) return;

    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const playTone = (freq: number, startTime: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + startTime);
        gain.gain.setValueAtTime(0, ctx.currentTime + startTime);
        gain.gain.linearRampToValueAtTime(0.4, ctx.currentTime + startTime + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + startTime);
        osc.stop(ctx.currentTime + startTime + duration);
      };
      playTone(659.25, 0, 0.6); // E5
      playTone(523.25, 0.4, 0.8); // C5
    } catch (e) {
      console.error('Audio error:', e);
    }
  };

  const parseCallingTemplate = (template: string | undefined, name: string, ticket: string, counter: string) => {
    const defaultTpl = 'Mời bệnh nhân {name}, số thứ tự {ticket}, đến {counter}';
    const tpl = template || defaultTpl;
    return tpl
      .replace(/{name}/g, name)
      .replace(/{ticket}/g, ticket)
      .replace(/{number}/g, ticket)
      .replace(/{counter}/g, counter);
  };

  const speakPatient = (ticket: string, name: string, counterName: string) => {
    if (isMutedRef.current) {
      isSpeakingRef.current = false;
      setIsSpeakingUI(false);
      setCallingCounterId(null);
      processNextInQueue();
      return;
    }

    const doLocalTTS = () => {
        if (!window.speechSynthesis) {
            isSpeakingRef.current = false;
            setIsSpeakingUI(false);
            setCallingCounterId(null);
            processNextInQueue();
            return;
        }
        window.speechSynthesis.cancel();
        
        let safeTicket = String(ticket || '0');
        if (/^\d+$/.test(safeTicket)) {
            safeTicket = String(parseInt(safeTicket, 10)); // 06 -> 6
        } else {
            safeTicket = safeTicket.split('').join(' '); // A01 -> A 0 1
        }
        const offlineText = `Mời bệnh nhân có số thứ tự, ${safeTicket}, đến, ${counterName}`;
        
        const utterance = new SpeechSynthesisUtterance(offlineText);
        utterance.lang = 'vi-VN';
        utterance.rate = 0.9;
        
        const voices = window.speechSynthesis.getVoices();
        const viVoice = voices.find(v => v.lang.toLowerCase().includes('vi') || v.name.toLowerCase().includes('vietnam'));
        if (viVoice) utterance.voice = viVoice;
        
        utterance.onend = () => {
            isSpeakingRef.current = false;
            setIsSpeakingUI(false);
            setCallingCounterId(null);
            processNextInQueue();
        };
        utterance.onerror = () => {
            isSpeakingRef.current = false;
            setIsSpeakingUI(false);
            setCallingCounterId(null);
            processNextInQueue();
        };
        window.speechSynthesis.speak(utterance);
    };

    if (isOfflineMode) {
        doLocalTTS();
        return;
    }
    
    const text = parseCallingTemplate(settings?.callingTemplate, name, ticket, counterName);
    
    const port = window.location.port || (window.location.hostname === 'localhost' ? '3001' : '');
    const baseUrl = port ? `${window.location.protocol}//${window.location.hostname}:${port}` : `${window.location.protocol}//${window.location.hostname}`;
    const audioUrl = `${baseUrl}/api/tts?text=${encodeURIComponent(text)}`;
    
    if (audioRef.current) {
        audioRef.current.src = audioUrl;
        audioRef.current.play().catch(e => {
          console.warn('[Audio] Proxy TTS failed, switching to Offline Mode.');
          setIsOfflineMode(true); // Bật cờ Offline
          setTimeout(() => setIsOfflineMode(false), 60000); // Thử lại Online sau 1 phút
          doLocalTTS();
        });
    }
  };

  return (
    <div className="h-screen w-screen bg-white flex flex-col overflow-hidden font-sans">
      
      {/* Header */}
      <div className="h-24 bg-[#2e408a] flex items-center px-8 shrink-0 relative">
        {/* Left: Back + Area */}
        <div className="flex items-center gap-6 w-1/3">
           <button 
             onClick={onBack}
             className="p-3 bg-white/10 hover:bg-white/20 rounded-xl transition-all opacity-40 hover:opacity-100"
           >
             <ChevronRight className="rotate-180 text-white" size={24} />
           </button>
           <div className="text-left">
              <p className="text-blue-200 text-[10px] font-black uppercase tracking-[0.2em] mb-1">Khu vực</p>
              <p className="text-white text-lg font-bold uppercase">{selectedArea?.area_name || selectedArea?.name || 'Tất cả'}</p>
           </div>
        </div>

        {/* Center: Title */}
        <div className="flex-1 text-center">
           <h1 className="text-4xl font-black uppercase text-white tracking-tighter">
             BẢNG ĐIỀU KHIỂN TRUNG TÂM
           </h1>
        </div>

        {/* Right: Clock + Settings */}
        <div className="flex items-center justify-end gap-6 w-1/3">
           <div className="text-right">
              <p className="text-white text-3xl font-black tabular-nums leading-none">
                 {clock.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </p>
              <p className="text-blue-200 text-[10px] font-bold uppercase tracking-widest mt-1">
                 {clock.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
              </p>
           </div>
           <div className="h-12 w-[1px] bg-white/20"></div>
           <div className="flex gap-2">
               <button 
                onClick={() => {
                  const newMuted = !isMuted;
                  setIsMuted(newMuted);
                  localStorage.setItem('vimes_central_muted', String(newMuted));
                }}
                className={`p-3 rounded-xl transition-all ${isMuted ? 'bg-red-500/20 text-red-200' : 'bg-white/10 text-white hover:bg-white/20'}`}
              >
                {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
              </button>
              <button 
                onClick={() => setShowSettings(true)}
                className="p-3 bg-white/10 hover:bg-white/20 rounded-xl transition-all"
              >
                <Settings size={24} className="text-white" />
              </button>
           </div>
        </div>
      </div>

      {/* Grid Content */}
      <div className="flex-1 overflow-hidden p-1 bg-black/10">
              {counters.length > 0 ? (
                 <div className={`grid h-full gap-1 ${
                    gridCols === 2 ? 'grid-cols-2' : 
                    gridCols === 3 ? 'grid-cols-3' : 
                    gridCols === 4 ? 'grid-cols-4' : 'grid-cols-2'
                 }`}>
                   {counters.map((counter, index) => {
                     const isThisCalling = isSpeakingUI && String(callingCounterId) === String(counter.counter_id);
                     console.log(`[Display] Counter ${counter.counter_id} calling status:`, isThisCalling);
                     // Blue for normal, Red for priority
                     const bgColor = counter.is_priority ? 'bg-[#ed1c24]' : 'bg-[#2e408a]';
                     
                     return (
                       <div 
                         key={counter.counter_id}
                         className={`flex flex-col border-2 border-black/20 relative ${bgColor} ${isThisCalling ? 'animate-call-flash ring-inset ring-[20px] ring-white z-50 scale-105 shadow-2xl' : ''}`}
                       >
                         <div className="h-16 flex items-center justify-center border-b-2 border-white/20">
                            <h2 className="text-3xl font-extrabold text-white uppercase">{counter.counter_name}</h2>
                         </div>
                         <div className="flex-1 flex items-center justify-center">
                            <div className="font-black text-white leading-none tabular-nums drop-shadow-lg" style={{fontSize: 'clamp(6rem, 18vw, 16rem)'}}>
                               {counter.current_ticket || '0'}
                            </div>
                         </div>
                       </div>
                     );
                   })}
                 </div>
              ) : (
                 <div className="h-full flex flex-col items-center justify-center bg-white/50 text-slate-400 p-20 text-center">
                    <Activity size={100} className="mb-8 opacity-20" />
                    <h2 className="text-4xl font-black uppercase mb-4">Chưa chọn quầy hiển thị</h2>
                    <p className="text-xl font-bold max-w-xl">Vui lòng bấm vào biểu tượng bánh răng ở góc trên bên phải để chọn các quầy bạn muốn theo dõi.</p>
                 </div>
              )}
      </div>

      {/* Lớp phủ kích hoạt âm thanh (Để vượt qua chính sách Autoplay) */}
      {!hasInteracted && !isMuted && (
        <div className="absolute inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center">
          <button 
            onClick={() => {
              setHasInteracted(true);
              playDingDong(); // Kích hoạt AudioContext
              
              // Mở khóa Audio HTML5 bằng cách phát một file rỗng
              if (audioRef.current) {
                 audioRef.current.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
                 audioRef.current.play().catch(()=>{});
              }
            }}
            className="bg-yellow-400 hover:bg-yellow-500 text-black px-12 py-8 rounded-[3rem] font-black text-4xl shadow-2xl flex items-center gap-6 animate-bounce"
          >
            <Volume2 size={60} /> BẤM ĐỂ BẬT ÂM THANH GỌI SỐ
          </button>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
         <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] flex items-center justify-center p-12">
            <div className="bg-white rounded-[3rem] w-full max-w-4xl p-12 shadow-2xl flex flex-col max-h-[90vh]">
               <div className="flex items-center justify-between mb-10 shrink-0">
                  <div>
                     <h2 className="text-3xl font-black text-slate-800 uppercase">Cấu hình bảng trung tâm</h2>
                     <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1">Tùy chỉnh quầy và lưới hiển thị</p>
                  </div>
                  <button onClick={() => setShowSettings(false)} className="p-3 hover:bg-slate-100 rounded-full transition-all"><X size={40}/></button>
               </div>
               
               <div className="flex-1 overflow-y-auto pr-4 custom-scrollbar">
                  <div className="mb-10">
                     <p className="text-sm font-black text-slate-900 uppercase tracking-widest mb-6 border-l-4 border-blue-600 pl-4">1. Số cột hiển thị</p>
                     <div className="grid grid-cols-3 gap-4">
                        {[2, 3, 4].map(cols => (
                           <button
                              key={cols}
                              onClick={() => {
                                 setGridCols(cols);
                                 localStorage.setItem('vimes_central_cols', String(cols));
                              }}
                              className={`py-8 rounded-2xl border-4 font-black text-2xl transition-all ${
                                 gridCols === cols 
                                 ? 'border-[#2e408a] bg-[#2e408a] text-white shadow-xl scale-105' 
                                 : 'border-slate-100 text-slate-400 hover:border-slate-200 bg-slate-50'
                              }`}
                           >
                              {cols} CỘT
                           </button>
                        ))}
                     </div>
                  </div>

                  <div>
                     <p className="text-sm font-black text-slate-900 uppercase tracking-widest mb-6 border-l-4 border-blue-600 pl-4">2. Chọn các quầy hiển thị</p>
                     <CounterPicker 
                        areaId={selectedArea?.area_id || selectedArea?.id} 
                        selectedIds={selectedCounterIds}
                        onToggle={(id) => {
                           const newIds = selectedCounterIds.includes(id) 
                              ? selectedCounterIds.filter(x => x !== id)
                              : [...selectedCounterIds, id];
                           setSelectedCounterIds(newIds);
                           localStorage.setItem('vimes_central_selected_counters', JSON.stringify(newIds));
                        }}
                     />
                  </div>
               </div>
               
               <div className="mt-10 pt-8 border-t border-slate-100 flex justify-end shrink-0">
                  <button 
                     onClick={() => {
                        setShowSettings(false);
                        fetchInitialData();
                     }}
                     className="px-12 py-5 bg-[#2e408a] text-white rounded-2xl font-black text-lg uppercase shadow-xl hover:scale-105 active:scale-95 transition-all"
                  >
                     Áp dụng cấu hình
                  </button>
               </div>
            </div>
         </div>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800;900&display=swap');
        body { font-family: 'Be Vietnam Pro', sans-serif; overflow: hidden; }
        
        @keyframes call-flash {
          0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(251, 191, 36, 0.7); }
          50% { transform: scale(1.03); box-shadow: 0 0 60px 20px rgba(251, 191, 36, 0.6); border-color: #fbbf24; }
          100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(251, 191, 36, 0.7); }
        }
        .animate-call-flash {
          animation: call-flash 1.2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          border: 6px solid #fbbf24 !important;
          border-radius: 1.5rem !important;
          z-index: 100 !important;
          overflow: hidden;
        }
      `}} />
    </div>
  );
};

const CounterPicker: React.FC<{ areaId?: number | null, selectedIds: number[], onToggle: (id: number) => void }> = ({ areaId, selectedIds, onToggle }) => {
   const [allCounters, setAllCounters] = useState<any[]>([]);
   const [loading, setLoading] = useState(true);

   useEffect(() => {
      apiFetch('/api/public/counters').then(data => {
         const filtered = areaId 
            ? data.filter((c: any) => String(c.area_id) === String(areaId))
            : data;
         setAllCounters(filtered);
         setLoading(false);
      });
   }, [areaId]);

   if (loading) return <div className="p-10 text-center font-bold text-slate-400 animate-pulse uppercase tracking-widest">Đang tải danh sách quầy...</div>;

   return (
      <div className="grid grid-cols-2 gap-3">
         {allCounters.map(counter => {
            const isSelected = selectedIds.includes(counter.counter_id);
            return (
               <button
                  key={counter.counter_id}
                  onClick={() => onToggle(counter.counter_id)}
                  className={`flex items-center gap-4 p-5 rounded-2xl border-2 transition-all text-left ${
                     isSelected 
                     ? 'border-blue-600 bg-blue-50' 
                     : 'border-slate-100 hover:border-slate-200 bg-white'
                  }`}
               >
                  <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-all ${
                     isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-transparent'
                  }`}>
                     <Check size={18} strokeWidth={4} />
                  </div>
                  <div>
                     <p className="text-sm font-black text-slate-800 uppercase leading-none">{counter.counter_name}</p>
                     <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{counter.area_name}</p>
                  </div>
               </button>
            );
         })}
      </div>
   );
};

export default CentralDisplay;
