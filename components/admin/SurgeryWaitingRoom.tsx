import React, { useState, useEffect } from 'react';
import { Clock, ChevronLeft, RefreshCw, Activity, CheckCircle2, AlertCircle, Play } from 'lucide-react';
import { apiFetch } from '../../services/apiService';
import { AppSettings } from '../../types';

interface Patient {
  id: string;
  name: string;
  room: string;
  time: string;
  status: 'pre-op' | 'surgery' | 'recovery' | 'finished';
}

interface SurgeryWaitingRoomProps {
  onBack: () => void;
  settings: AppSettings;
}

const SurgeryWaitingRoom: React.FC<SurgeryWaitingRoomProps> = ({ onBack, settings }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch surgery patients
  const fetchPatients = async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/queue/surgery-waiting-list');
      if (Array.isArray(data)) {
        setPatients(data);
        setError(null);
      } else {
        throw new Error('Định dạng dữ liệu không hợp lệ');
      }
    } catch (err: any) {
      console.error('Error fetching surgery waiting list:', err);
      setError('Không thể kết nối đến máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
    const interval = setInterval(fetchPatients, 10000); // Tự động làm mới mỗi 10 giây
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Che tên bệnh nhân để bảo mật thông tin y tế
  const maskName = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length > 1) {
      // Giữ lại họ và chữ lót, che chữ cuối bằng dấu sao
      const lastName = parts[parts.length - 1];
      const maskedLast = lastName.charAt(0) + '*'.repeat(lastName.length - 1);
      return parts.slice(0, -1).join(' ') + ' ' + maskedLast;
    }
    return name;
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case 'pre-op':
        return {
          text: 'CHUẨN BỊ',
          bgColor: 'bg-amber-50 border-amber-200 text-amber-700',
          icon: <AlertCircle className="w-5 h-5 text-amber-500" />
        };
      case 'surgery':
        return {
          text: 'ĐANG PHẪU THUẬT',
          bgColor: 'bg-rose-50 border-rose-200 text-rose-700 animate-pulse',
          icon: <Play className="w-5 h-5 text-rose-500" />
        };
      case 'recovery':
        return {
          text: 'HỒI TỈNH',
          bgColor: 'bg-blue-50 border-blue-200 text-blue-700',
          icon: <Activity className="w-5 h-5 text-blue-500" />
        };
      case 'finished':
        return {
          text: 'ĐÃ VỀ KHOA',
          bgColor: 'bg-emerald-50 border-emerald-200 text-emerald-700',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />
        };
      default:
        return {
          text: 'KHÔNG RÕ',
          bgColor: 'bg-slate-100 border-slate-200 text-slate-600',
          icon: null
        };
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-50 text-slate-800 flex flex-col overflow-hidden font-sans">
      {/* Header */}
      <div className="px-8 py-6 bg-white border-b border-slate-200 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-6">
          <button
            onClick={onBack}
            className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition border border-slate-200 flex items-center justify-center group"
            title="Quay lại Portal"
          >
            <ChevronLeft className="w-6 h-6 text-slate-600 group-hover:text-slate-800 group-hover:-translate-x-0.5 transition-transform" />
          </button>
          
          <div className="p-3 bg-[#2e408a] rounded-xl shadow-lg shadow-blue-500/10">
            <Activity className="w-8 h-8 text-white animate-pulse" />
          </div>
          <div>
            <h1 className="text-3xl font-black uppercase tracking-wider text-[#2e408a]">
              {settings.hospitalName || 'BỆNH VIỆN ĐA KHOA VIMES'}
            </h1>
            <p className="text-lg text-slate-500 mt-0.5 font-bold tracking-wide flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
              KHU VỰC PHÒNG MỔ &bull; BẢNG TRẠNG THÁI NGƯỜI BỆNH
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <button
            onClick={fetchPatients}
            disabled={loading}
            className="p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition border border-slate-200 disabled:opacity-50"
            title="Làm mới dữ liệu"
          >
            <RefreshCw className={`w-5 h-5 text-slate-500 ${loading ? 'animate-spin text-[#2e408a]' : ''}`} />
          </button>

          <div className="text-right border-l border-slate-200 pl-6">
            <div className="text-4xl font-mono font-bold text-[#2e408a] tracking-wide">
              {currentTime.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>
            <div className="text-sm font-semibold text-slate-500 uppercase tracking-widest mt-1">
              {currentTime.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid Content */}
      <div className="flex-1 p-8 overflow-hidden flex flex-col">
        {error ? (
          <div className="flex-1 flex flex-col items-center justify-center bg-white rounded-3xl border border-slate-200 p-8 shadow-xl">
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl mb-4">
              <AlertCircle className="w-12 h-12 text-rose-500" />
            </div>
            <h3 className="text-2xl font-bold text-slate-700 mb-2">Không thể tải thông tin phòng mổ</h3>
            <p className="text-slate-500 max-w-md text-center">{error}</p>
            <button
              onClick={fetchPatients}
              className="mt-6 px-6 py-2.5 bg-[#2e408a] hover:bg-blue-800 text-white rounded-xl font-bold transition shadow-lg shadow-blue-500/10"
            >
              Thử lại ngay
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col bg-white rounded-3xl border border-slate-200 p-6 overflow-hidden shadow-xl">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 text-lg font-black text-[#2e408a] uppercase border-b border-slate-100 pb-4 mb-4 px-6 tracking-wider">
              <div className="col-span-4">Họ và tên người bệnh</div>
              <div className="col-span-3 text-center">Phòng thực hiện</div>
              <div className="col-span-2 text-center">Giờ vào phòng</div>
              <div className="col-span-3 text-center">Trạng thái hiện tại</div>
            </div>

            {/* List Rows */}
            <div className="flex-1 overflow-y-auto pr-2 space-y-3.5 custom-scrollbar">
              {patients.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center py-20">
                  <Activity className="w-16 h-16 text-slate-600 animate-pulse mb-4" />
                  <p className="text-slate-500 text-xl font-medium">Hiện tại chưa có người bệnh trong danh sách phòng mổ.</p>
                </div>
              ) : (
                patients.map((p, index) => {
                  const statusInfo = getStatusDisplay(p.status);
                  return (
                    <div
                      key={p.id || index}
                      className="grid grid-cols-12 gap-4 items-center bg-slate-50/50 hover:bg-[#2e408a]/5 p-5 rounded-2xl border border-slate-100/80 shadow-sm transition-all duration-300 hover:border-[#2e408a]/20 hover:translate-x-1"
                    >
                      {/* Name */}
                      <div className="col-span-4 text-2xl font-bold tracking-wide text-slate-800 truncate px-2">
                        {maskName(p.name)}
                      </div>

                      {/* Room */}
                      <div className="col-span-3 text-xl font-bold font-mono text-[#2e408a] text-center uppercase tracking-wide">
                        {p.room}
                      </div>

                      {/* Time */}
                      <div className="col-span-2 text-xl font-bold font-mono text-slate-600 text-center flex items-center justify-center gap-2">
                        <Clock className="w-5 h-5 text-slate-400" />
                        {p.time}
                      </div>

                      {/* Status */}
                      <div className="col-span-3 flex justify-center">
                        <span className={`px-6 py-2.5 rounded-full text-base font-extrabold border flex items-center gap-2 shadow-inner uppercase tracking-widest min-w-[210px] justify-center ${statusInfo.bgColor}`}>
                          {statusInfo.icon}
                          {statusInfo.text}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer marquee ticker */}
      <div className="bg-slate-100 py-4 border-t border-slate-200 flex items-center overflow-hidden">
        <div className="bg-[#f0a500] text-white font-extrabold px-6 py-1.5 mx-4 rounded-lg uppercase tracking-wider text-sm shadow-md shrink-0">
          LƯU Ý QUAN TRỌNG
        </div>
        <div className="relative flex overflow-x-hidden w-full">
          <div className="animate-marquee whitespace-nowrap text-lg text-slate-600 font-bold tracking-wide">
            Thông tin trên màn hình chỉ mang tính chất tham khảo. Người nhà vui lòng giữ trật tự chung, theo dõi bảng hiển thị hoặc chờ thông báo trực tiếp từ nhân viên y tế tại sảnh chờ. Hotline hỗ trợ khẩn cấp khu vực phòng mổ: {settings.hotline || '1900 1000'} --- VIMES QMS xin cảm ơn!
          </div>
        </div>
      </div>
    </div>
  );
};

export default SurgeryWaitingRoom;
