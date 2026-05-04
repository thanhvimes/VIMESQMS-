
import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Monitor, 
  LogOut, 
  ChevronRight, 
  Tv,
  MapPin,
  Command,
  ShieldCheck,
  Activity,
  ChevronDown,
  Building2,
  Check
} from 'lucide-react';
import { ViewState, AppSettings } from '../types';
import { apiFetch } from '../services/apiService';

interface PortalProps {
  onNavigate: (view: ViewState) => void;
  settings: AppSettings;
  onLogout: () => void;
}

const Portal: React.FC<PortalProps> = ({ onNavigate, settings, onLogout }) => {
  const [areas, setAreas] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedArea, setSelectedArea] = useState<any>(() => {
    const saved = localStorage.getItem('vimes_selected_area');
    return saved ? JSON.parse(saved) : null;
  });
  const [selectedDept, setSelectedDept] = useState<string>(() => {
    return localStorage.getItem('vimes_selected_dept') || '';
  });

  useEffect(() => {
    fetchAreas();
    fetchDepartments();
  }, []);

  const fetchAreas = async () => {
    try {
      const data = await apiFetch('/api/zoning/areas');
      setAreas(data);
    } catch (e) {
      console.error('Fetch areas error:', e);
    }
  };

  const fetchDepartments = async () => {
    try {
      const data = await apiFetch('/api/departments');
      setDepartments(data);
    } catch (e) {
      console.error('Fetch departments error:', e);
    }
  };

  const filteredAreas = selectedDept 
    ? areas.filter(a => String(a.dept_id) === String(selectedDept))
    : areas;

  const handleSelectArea = (areaId: string) => {
    const area = areas.find(a => String(a.area_id || a.id) === areaId);
    if (area) {
      localStorage.setItem('vimes_selected_area', JSON.stringify(area));
      setSelectedArea(area);
    }
  };

  const handleSelectDept = (dept: string) => {
    setSelectedDept(dept);
    localStorage.setItem('vimes_selected_dept', dept);
    // Tự động xóa khu vực nếu khu vực cũ không thuộc khoa mới chọn
    if (selectedArea && (selectedArea.dept_code || 'Chưa phân khoa') !== dept && dept !== '') {
        setSelectedArea(null);
        localStorage.removeItem('vimes_selected_area');
    }
  };

  const portalItems = [
    {
      id: 'ADMIN',
      title: 'Bàn Điều Khiển',
      subtitle: 'Vận hành Dịch vụ',
      icon: <LayoutDashboard size={40} className="text-slate-700" />,
      bgClass: 'bg-white hover:border-slate-800',
      description: 'Gọi số và tiếp nhận bệnh nhân tại ' + (selectedArea ? selectedArea.name : 'các khu vực') + '.',
      view: 'ADMIN' as ViewState
    },
    {
      id: 'CENTRAL_DISPLAY',
      title: 'Màn hình Trung tâm',
      subtitle: 'Giám sát & Thống kê',
      icon: <Tv size={40} className="text-blue-600" />,
      bgClass: 'bg-white hover:border-blue-500',
      description: 'Hiển thị hàng chờ tổng quát của ' + (selectedArea ? selectedArea.name : 'khu vực') + '.',
      view: 'CENTRAL_DISPLAY' as ViewState
    },
    {
      id: 'DISPLAY',
      title: 'Màn Hình LCD',
      subtitle: 'Thông báo Bệnh nhân',
      icon: <Monitor size={40} className="text-emerald-600" />,
      bgClass: 'bg-white hover:border-emerald-500',
      description: 'Giao diện hiển thị tại quầy dành cho bệnh nhân theo dõi trực tiếp.',
      view: 'DISPLAY' as ViewState
    }
  ];

  return (
    <div className="h-full w-full bg-[#f8fafc] flex flex-col items-center justify-center p-12 relative overflow-hidden font-sans">
      
      {/* Decorative Top Bar */}
      <div className="absolute top-0 left-0 w-full h-1 bg-slate-200"></div>

      {/* Global Header & Area Selector */}
      <div className="absolute top-0 right-0 p-8 flex items-center gap-12 z-20">
         
         {/* DEPARTMENT & AREA SELECTOR */}
         <div className="flex gap-4">
            <div className="flex flex-col gap-1.5 min-w-[200px]">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Chọn Khoa làm việc</p>
                <div className="relative group">
                    <select 
                        value={selectedDept}
                        onChange={(e) => handleSelectDept(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 appearance-none shadow-sm group-hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer"
                    >
                        <option value="">--- Tất cả Khoa ---</option>
                        {departments.map(dept => (
                            <option key={dept.id} value={dept.id}>{dept.name}</option>
                        ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                        <ChevronDown size={18} />
                    </div>
                </div>
            </div>

            <div className="flex flex-col gap-1.5 min-w-[280px]">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Chọn Khu vực</p>
                <div className="relative group">
                   <select 
                     value={selectedArea?.area_id || selectedArea?.id || ''}
                     onChange={(e) => handleSelectArea(e.target.value)}
                     className="w-full bg-white border border-slate-200 rounded-xl px-5 py-3 text-sm font-bold text-slate-700 appearance-none shadow-sm group-hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all cursor-pointer"
                   >
                     <option value="" disabled>--- Chọn khu vực làm việc ---</option>
                     {filteredAreas.map((area) => (
                       <option key={area.area_id || area.id} value={area.area_id || area.id}>
                         {area.area_name || area.name}
                       </option>
                     ))}
                   </select>
                   <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <ChevronDown size={18} />
                   </div>
                </div>
            </div>
         </div>

         <div className="flex items-center gap-4">
            <div className="text-right">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Hệ thống quản trị</p>
               <p className="text-sm font-bold text-slate-600 uppercase">{settings.hospitalName}</p>
            </div>
            <div className="h-10 w-10 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center">
               <ShieldCheck size={20} className="text-blue-600" />
            </div>
         </div>
      </div>

      <div className="max-w-6xl w-full z-10">
        <div className="mb-16">
          <div className="flex items-center gap-4 mb-4">
             <div className="h-12 w-12 bg-slate-900 rounded-2xl flex items-center justify-center text-white shadow-xl">
                <Command size={24} />
             </div>
             <div>
                <h1 className="text-3xl font-black text-slate-900 uppercase tracking-tight">TRUNG TÂM <span className="text-blue-600">ĐIỀU HÀNH VIMES</span></h1>
                <p className="text-slate-400 font-bold text-xs uppercase tracking-[0.4em]">Cổng Quản lý Vận hành</p>
             </div>
          </div>
          <div className="h-[1px] w-full bg-gradient-to-r from-slate-200 via-slate-200 to-transparent"></div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {portalItems.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.view)}
              className={`group relative p-10 rounded-[2.5rem] shadow-sm transition-all duration-300 border border-slate-200 ${item.bgClass} flex flex-col items-start text-left hover:shadow-2xl hover:shadow-slate-200/50 active:scale-95 h-[400px]`}
            >
              <div className="mb-8 p-6 bg-slate-50 rounded-2xl group-hover:bg-transparent transition-colors duration-500">
                {item.icon}
              </div>
              <h2 className="text-2xl font-black text-slate-900 mb-1 uppercase tracking-tight">{item.title}</h2>
              <p className="text-slate-400 font-bold text-[10px] mb-6 uppercase tracking-widest">{item.subtitle}</p>
              <p className="text-slate-500 text-sm leading-relaxed mb-10">
                {item.description}
              </p>
              
              <div className="mt-auto flex items-center gap-2 text-slate-300 font-black text-[10px] tracking-[0.2em] group-hover:text-slate-900 transition-colors uppercase">
                Truy cập <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </div>

              {/* Status Indicator */}
              {selectedArea && (
                <div className="absolute top-8 right-8 h-2 w-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.5)]"></div>
              )}
            </button>
          ))}
        </div>

        <div className="mt-20 flex items-center justify-between border-t border-slate-200 pt-8">
           <div className="flex items-center gap-6">
              <div className="flex items-center gap-2 text-slate-400 font-bold text-[10px] uppercase tracking-widest">
                 <Activity size={14} className="text-emerald-500" /> Máy chủ Trực tuyến
              </div>
              <div className="h-4 w-[1px] bg-slate-200"></div>
              <div className="text-slate-300 font-bold text-[10px] uppercase tracking-widest">
                 VIMES QMS v2026.04.25
              </div>
           </div>

           <button 
             onClick={onLogout}
             className="flex items-center gap-3 px-10 py-4 bg-slate-900 text-white rounded-xl font-black text-[10px] tracking-[0.2em] hover:bg-red-600 transition-all active:scale-95 shadow-lg"
           >
             <LogOut size={16} /> THOÁT HỆ THỐNG
           </button>
        </div>
      </div>
    </div>
  );
};

export default Portal;
