
import React from 'react';
import { ClipboardList, FileText, Star, Stethoscope, Activity, Video, ChevronRight, Wallet, User, LogOut, Calendar, MapPin } from 'lucide-react';
import { ViewState, AppSettings, PatientData } from '../types';
import AutoKioskMode from './AutoKioskMode';
import QuickNumberMode from './QuickNumberMode';

interface HomeProps {
  onNavigate: (view: ViewState) => void;
  settings: AppSettings;
  patient: PatientData | null;
  onLogout: () => void;
}

const Home: React.FC<HomeProps> = ({ onNavigate, settings, patient, onLogout }) => {
  const { kioskType, enabledModules } = settings;

  // --- AUTO KIOSK MODE CHECK ---
  // If Kiosk is configured as specific execution type, show the Auto Mode (Scanner only)
  if (['EXECUTION', 'PAYMENT', 'DRUG'].includes(kioskType)) {
    return <AutoKioskMode settings={settings} onLogout={onLogout} />;
  }

  // --- REGISTRATION MODE CHECK ---
  // If kioskType is REGISTRATION but mode is not FULL, show simplified modes
  const regMode = settings.registrationMode || 'FULL';
  if (kioskType === 'REGISTRATION' && regMode === 'SCAN_ONLY') {
    // Reuse AutoKioskMode with REGISTRATION type — it will call quick-number via scan
    return <AutoKioskMode settings={settings} onLogout={onLogout} />;
  }
  if (kioskType === 'REGISTRATION' && regMode === 'QUICK_BUTTONS') {
    return <QuickNumberMode settings={settings} onLogout={onLogout} />;
  }

  // --- STANDARD REGISTRATION / MENU MODE ---

  const mainItem = kioskType === 'EXECUTION' ? {
    title: 'Thực hiện CLS',
    subtitle: 'Xét nghiệm & CĐHA',
    icon: <Activity size={56} className="text-white" />,
    bgClass: 'bg-gradient-to-br from-indigo-500 to-violet-600',
    ringClass: 'ring-indigo-200',
    shadowClass: 'shadow-indigo-200/50',
  } : {
    title: 'Đăng ký khám',
    subtitle: 'Lấy số thứ tự nhanh',
    icon: <Stethoscope size={56} className="text-white" />,
    bgClass: 'bg-gradient-to-br from-cyan-500 to-blue-600',
    ringClass: 'ring-cyan-200',
    shadowClass: 'shadow-cyan-200/50',
  };

  const allMenuItems = [
    {
      id: 'REGISTER',
      title: mainItem.title,
      subtitle: mainItem.subtitle,
      icon: mainItem.icon,
      bgClass: mainItem.bgClass,
      view: 'REGISTER' as ViewState,
      enabled: enabledModules.register,
      isPrimary: true
    },
    {
      id: 'PAYMENT',
      title: 'Thanh toán',
      subtitle: 'Viện phí & BHYT',
      icon: <Wallet size={42} className="text-emerald-600" />,
      bgClass: 'bg-white hover:bg-emerald-50',
      view: 'PAYMENT' as ViewState,
      enabled: enabledModules.payment || kioskType === 'PAYMENT'
    },
    {
      id: 'HISTORY',
      title: 'Tra cứu hồ sơ',
      subtitle: 'Kết quả & Đơn thuốc',
      icon: <FileText size={42} className="text-blue-600" />,
      bgClass: 'bg-white hover:bg-blue-50',
      view: 'HISTORY' as ViewState,
      enabled: enabledModules.history
    },
    {
      id: 'CATALOG',
      title: 'Danh mục',
      subtitle: 'Bảng giá dịch vụ',
      icon: <ClipboardList size={42} className="text-violet-600" />,
      bgClass: 'bg-white hover:bg-violet-50',
      view: 'CATALOG' as ViewState,
      enabled: enabledModules.catalog
    },
    {
      id: 'FEEDBACK',
      title: 'Đánh giá',
      subtitle: 'Góp ý chất lượng',
      icon: <Star size={42} className="text-amber-500" />,
      bgClass: 'bg-white hover:bg-amber-50',
      view: 'FEEDBACK' as ViewState,
      enabled: enabledModules.feedback
    },
    {
      id: 'INTRO',
      title: 'Giới thiệu',
      subtitle: 'Video Bệnh viện',
      icon: <Video size={42} className="text-pink-600" />,
      bgClass: 'bg-white hover:bg-pink-50',
      view: 'INTRO' as ViewState,
      enabled: enabledModules.intro
    }
  ];

  const visibleItems = allMenuItems.filter(item => item.enabled);

  return (
    <div className="relative flex flex-col h-full w-full mx-auto overflow-hidden">
      <div className="absolute inset-0 w-full h-full -z-10 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-cyan-200/30 rounded-full mix-blend-multiply filter blur-[80px] opacity-60 animate-blob"></div>
        <div className="absolute top-[-10%] right-[-10%] w-[500px] h-[500px] bg-blue-200/30 rounded-full mix-blend-multiply filter blur-[80px] opacity-60 animate-blob animation-delay-2000"></div>
      </div>

      {/* Patient Profile Card */}
      {patient && (
        <div className="mx-8 mt-6 animate-slide-in-top">
          <div className="bg-white/80 backdrop-blur-xl p-6 rounded-[2rem] shadow-xl border border-white flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="w-20 h-20 bg-primary text-white rounded-3xl flex items-center justify-center font-black text-3xl shadow-lg">
                {patient.name.charAt(0)}
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-primary uppercase tracking-widest bg-cyan-100 px-2 py-0.5 rounded">Bệnh nhân</span>
                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">ID: {patient.identityNumber}</span>
                </div>
                <h2 className="text-3xl font-black text-gray-800 uppercase tracking-tighter">Xin chào, {patient.name}</h2>
                <div className="flex gap-6 text-sm font-medium text-gray-500">
                  <span className="flex items-center gap-1"><Calendar size={14} /> NS: {patient.dob}</span>
                  <span className="flex items-center gap-1"><MapPin size={14} /> {patient.address}</span>
                </div>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 bg-gray-100 hover:bg-red-50 hover:text-red-600 px-6 py-4 rounded-2xl font-black transition-all group"
            >
              <LogOut size={20} className="group-hover:rotate-12 transition-transform" />
              THOÁT
            </button>
          </div>
        </div>
      )}

      {!patient && (
        <div className="text-center pt-8 pb-4 shrink-0 relative z-10 animate-fade-in px-4">
          <h1 className="text-3xl md:text-5xl lg:text-6xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-700 to-blue-800 mb-2 md:mb-3 tracking-tight drop-shadow-sm">
            Xin chào quý khách!
          </h1>
          <p className="text-base md:text-xl text-gray-500 font-medium">Vui lòng chạm vào chức năng bạn cần hỗ trợ</p>
        </div>
      )}

      <div className="flex-1 flex flex-col items-center justify-center relative z-10 min-h-0 w-full px-4 md:px-8 pb-4 overflow-y-auto custom-scrollbar">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 w-full max-w-6xl auto-rows-fr mt-4">
          {visibleItems.map((item, index) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.view)}
              className={`
                relative overflow-hidden group
                ${item.bgClass} 
                rounded-[2rem] shadow-xl transition-all duration-300 ease-out
                flex flex-col items-center justify-center
                border border-white/60 hover:scale-[1.02] active:scale-95
                animate-fade-in-up p-6 md:p-8 min-h-[180px] md:min-h-[220px]
                ${item.isPrimary ? 'col-span-2 md:col-span-2 lg:col-span-2 text-white' : 'col-span-1 text-gray-800'}
              `}
            >
              <div className={`
                  relative z-10 mb-4 p-5 rounded-3xl transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110
                  ${item.isPrimary ? 'bg-white/20 backdrop-blur-sm ring-2 ring-white/30' : 'bg-gray-50 ring-1 ring-gray-100'}
              `}>
                {item.icon}
              </div>
              <div className="relative z-10 text-center w-full px-1">
                <h2 className={`font-bold mb-1 leading-tight ${item.isPrimary ? 'text-2xl md:text-4xl' : 'text-lg md:text-2xl'}`}>
                  {item.title}
                </h2>
                <div className={`flex items-center justify-center gap-1 font-medium opacity-90 ${item.isPrimary ? 'text-lg md:text-xl' : 'text-xs md:text-sm'} ${!item.isPrimary && 'text-gray-500'}`}>
                  <span className="truncate max-w-full">{item.subtitle}</span>
                  {item.isPrimary && <ChevronRight size={24} className="animate-pulse hidden md:block" />}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Home;
