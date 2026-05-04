
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Home from './components/Home';
import Registration from './components/Registration';
import History from './components/History';
import Catalog from './components/Catalog';
import Feedback from './components/Feedback';
import Introduction from './components/Introduction';
import Payment from './components/Payment';
import Screensaver from './components/Screensaver';
import SettingsModal from './components/SettingsModal';
import AdminDashboard from './components/admin/AdminDashboard';
import CounterDisplay from './components/admin/CounterDisplay';
import CentralDisplay from './components/admin/CentralDisplay';
import Portal from './components/Portal';
import { ViewState, AppSettings, PatientData } from './types';
import { Phone, CheckCircle, Loader2, Sparkles, AlertCircle, XCircle } from 'lucide-react';
import useHIDScanner from './hooks/useHIDScanner';
import { apiGetPatientFromHIS } from './services/apiService';

const DEFAULT_SETTINGS: AppSettings = {
  hospitalName: 'BỆNH VIỆN ĐA KHOA TÂM ANH',
  hospitalLogo: '/logo.png',
  hotline: '1900 1000',
  scannerMode: 'QR_DEVICE',
  scanInputMode: 'CCCD',
  kioskType: 'REGISTRATION',
  registrationMode: 'FULL',
  kioskId: 'K-01',
  departmentCode: 'KKB',
  useArea: false,
  selectedRooms: [],
  kioskName: 'Kiosk Sảnh Chính',
  ipAddress: '192.168.1.100',
  serverUrl: `http://${window.location.hostname}:3001`,
  enableDepartmentSelection: true,
  enableMultiSpecialtySelection: false,
  enabledModules: {
    register: true,
    payment: true,
    history: true,
    catalog: true,
    feedback: true,
    intro: true
  },
  printerConfig: { enabled: true, type: 'DRIVER', language: 'ESC', printerName: 'Máy in 1', ipAddress: '192.168.1.201', port: 9100, printTemplate: '' },
  adConfig: { screensaverDelaySeconds: 30, slides: [], newsTicker: [] },
  bankConfig: {
    bankBin: '970415',
    accountNo: '123456789',
    accountName: 'BENH VIEN TAM ANH'
  },
  callingTemplate: 'Mời bệnh nhân {name}, số thứ tự {ticket}, đến {counter}'
};

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewState>(() => {
    const path = window.location.pathname;
    const isAdminPath = path.startsWith('/portal') || path.startsWith('/admin') || path.startsWith('/display');
    if (path.startsWith('/portal')) return 'PORTAL';
    if (path.startsWith('/admin')) return 'ADMIN';
    if (path.startsWith('/display')) return 'DISPLAY';
    return 'HOME';
  });
  const [isIdle, setIsIdle] = useState(() => {
    const path = window.location.pathname;
    return !(path.startsWith('/portal') || path.startsWith('/admin') || path.startsWith('/display'));
  });
  const [patient, setPatient] = useState<PatientData | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [isGlobalIdentifying, setIsGlobalIdentifying] = useState(false);
  const [identificationError, setIdentificationError] = useState<string | null>(null);

  const idleTimerRef = useRef<any>(null);
  const errorTimerRef = useRef<any>(null);
  const safetyTimeoutRef = useRef<any>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const lastScanSuccessTimeRef = useRef<number>(0);

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('medikiosk_settings');
    return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
  });

  useEffect(() => {
    const handleUpdate = () => {
      const saved = localStorage.getItem('medikiosk_settings');
      if (saved) {
        setSettings(prev => ({ ...prev, ...JSON.parse(saved) }));
      }
    };
    window.addEventListener('settingsUpdated', handleUpdate);
    return () => window.removeEventListener('settingsUpdated', handleUpdate);
  }, []);

  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    
    // Disable idle reset for Portal, Admin, and Display views
    const isAdminView = ['PORTAL', 'ADMIN', 'DISPLAY', 'CENTRAL_DISPLAY', 'WORK_AREA'].includes(currentView);
    if (showSettings || isGlobalIdentifying || isAdminView) return;

    idleTimerRef.current = setTimeout(() => {
      setIsIdle(true);
      setPatient(null);
      setCurrentView('HOME');
    }, (settings.adConfig.screensaverDelaySeconds || 30) * 1000);
  }, [settings.adConfig.screensaverDelaySeconds, showSettings, isGlobalIdentifying, currentView]);

  useEffect(() => {
    const activityEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    const handleActivity = () => {
      if (isIdle) setIsIdle(false);
      resetIdleTimer();
    };
    activityEvents.forEach(evt => window.addEventListener(evt, handleActivity, true));
    resetIdleTimer();
    return () => {
      activityEvents.forEach(evt => window.removeEventListener(evt, handleActivity, true));
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [resetIdleTimer, isIdle]);

  useEffect(() => {
    const keepFocus = () => {
      if (showSettings) return;
      const activeEl = document.activeElement;
      const isInput = activeEl?.tagName === 'INPUT' || activeEl?.tagName === 'TEXTAREA' || activeEl?.tagName === 'SELECT';
      if (!isInput && hiddenInputRef.current) hiddenInputRef.current.focus();
    };
    const interval = setInterval(keepFocus, 2000);
    return () => clearInterval(interval);
  }, [showSettings]);

  /**
   * Giải mã Hex sang UTF-8 một cách mạnh mẽ (Robust).
   * Có thể xử lý cả chuỗi "bẩn" (chuỗi Hex chứa ký tự rác hoặc bị Android tự sửa dấu).
   */
  const decodeHex = (hex: string): string => {
    // Nếu chuỗi chứa các ký tự đặc biệt do Android tự sửa (Â, Ê...), ta thử loại bỏ hoặc làm sạch
    // Tuy nhiên, cách tốt nhất là chỉ lọc lấy các ký tự là Hex digits [0-9A-Fa-f] và dấu phân cách |
    const segments = hex.split('|');
    const decodedSegments = segments.map(seg => {
      const clean = seg.trim().replace(/[^0-9A-Fa-f]/g, '');
      if (clean.length < 2 || clean.length % 2 !== 0) return seg; // Không phải Hex hoặc quá ngắn

      try {
        const bytes = new Uint8Array(clean.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
        return new TextDecoder('utf-8').decode(bytes);
      } catch (e) {
        return seg;
      }
    });

    return decodedSegments.join('|');
  };

  /**
   * Kiểm tra xem một chuỗi có khả năng là mã Hex hay không.
   * Ta kiểm tra xem tỉ lệ các ký tự Hex có cao không (> 80%)
   */
  const isLikelyHex = (str: string): boolean => {
    const clean = str.trim().replace(/\s/g, '');
    if (clean.length < 10) return false;
    // Kiểm tra xem chuỗi có chứa quá nhiều ký tự Hex không
    const hexChars = clean.replace(/[^0-9A-Fa-f|]/g, '');
    return (hexChars.length / clean.length) > 0.8;
  };

  /**
   * Đảm bảo giải mã cấp 1 (toàn bộ chuỗi)
   */
  const ensureDecoded = (raw: string): string => {
    const clean = raw.trim();
    if (!clean) return "";

    // Nếu chuỗi trông giống Hex, giải mã
    if (isLikelyHex(clean)) {
      console.log("[App] String identified as Hex, decoding...");
      return decodeHex(clean);
    }

    return clean;
  };

  const parseUniversalQR = (raw: string): PatientData | null => {
    try {
      const decoded = ensureDecoded(raw.trim());
      if (!decoded || !decoded.includes('|')) return null;

      const segments = decoded.split('|').map(s => s.trim());

      // 0. NHẬN DIỆN MÃ HỒ SƠ BỆNH NHÂN
      if (segments.length === 1 && /^\d{8,12}$/.test(segments[0])) {
        const id = segments[0];
        return {
          patientId: id,
          name: '',
          identityNumber: id,
          identityDate: '',
          dob: '',
          address: ''
        };
      }

      // 1. NHẬN DIỆN CCCD (Dựa trên ID 12 số)
      // Thử tìm trường có 12 số đầu tiên
      const cccdId = segments[0].replace(/\D/g, ''); // Loại bỏ ký tự không phải số
      if (segments.length >= 5 && (cccdId.length === 12 || /^\d{12}/.test(segments[0]))) {
        const id = cccdId.slice(0, 12);
        const name = segments[2] || segments[1] || '';
        const dobRaw = segments[3] || '';
        const genderRaw = segments[4] || '';
        const address = segments[5] || '';
        const identityDateRaw = segments[6] || '';

        let dob = dobRaw;
        if (dobRaw.length === 8 && !dobRaw.includes('/')) {
          dob = `${dobRaw.slice(0, 2)}/${dobRaw.slice(2, 4)}/${dobRaw.slice(4, 8)}`;
        }

        let identityDate = identityDateRaw;
        if (identityDateRaw.length === 8 && !identityDateRaw.includes('/')) {
          identityDate = `${identityDateRaw.slice(0, 2)}/${identityDateRaw.slice(2, 4)}/${identityDateRaw.slice(4, 8)}`;
        }

        return {
          identityNumber: id,
          identityDate: identityDate,
          name: name.toUpperCase(),
          dob,
          address,
          gender: (genderRaw === 'Nam' || genderRaw === '1') ? 'Nam' : 'Nữ'
        };
      }

      // 2. NHẬN DIỆN BHYT (Cấu trúc nhiều trường)
      // Không giải mã Hex từng trường để tránh sai sót
      /*
      if (segments.length >= 5) {
        const cardId = segments[0];
        const name = segments[1];
        const dob = segments[2];
        const genderRaw = segments[3];
        // Thẻ BHYT thường có địa chỉ ở trường 4 hoặc 15
        const address = segments[14] || segments[4] || '';

        if (!cardId || !name) return null;

        return {
          insuranceNumber: cardId,
          identityNumber: '',
          identityDate: '',
          name: name.toUpperCase(),
          dob,
          address,
          gender: (genderRaw === '1' || genderRaw === 'Nam') ? 'Nam' : 'Nữ'
        };
      }
      */
      return null;

    } catch (e) {
      console.error("Lỗi phân tích QR:", e);
      return null;
    }
  };

  const closeIdentificationOverlay = useCallback(() => {
    setIsGlobalIdentifying(false);
    setIdentificationError(null);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
  }, []);

  const showIdentificationError = (msg: string) => {
    setIdentificationError(msg);
    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => {
      closeIdentificationOverlay();
    }, 5000);
  };

  const handleScanStart = useCallback(() => {
    const now = performance.now();
    if (now - lastScanSuccessTimeRef.current < 2000) return;

    setIdentificationError(null);
    setIsGlobalIdentifying(true);

    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);
    safetyTimeoutRef.current = setTimeout(() => {
      setIsGlobalIdentifying(identifying => {
        if (identifying) {
          showIdentificationError("Hệ thống xử lý quá hạn. Vui lòng quét lại thẻ CCCD/BHYT.");
        }
        return identifying;
      });
    }, 15000);
  }, []);

  const handleScan = useCallback(async (code: string) => {
    const startTime = performance.now();

    // Kiểm tra cooldown lần cuối trước khi xử lý logic scan
    if (startTime - lastScanSuccessTimeRef.current < 2000) {
      console.log(`[App] Scan ignored due to cooldown`);
      return;
    }

    console.log(`[App] Scan received. Processing...`);

    if (safetyTimeoutRef.current) clearTimeout(safetyTimeoutRef.current);

    // 1. Parse locally
    const parseStartTime = performance.now();
    const basicData = parseUniversalQR(code);
    const parseEndTime = performance.now();
    console.log(`[App] Local parsing took ${(parseEndTime - parseStartTime).toFixed(1)}ms`);

    if (basicData) {
      lastScanSuccessTimeRef.current = performance.now(); // Đánh dấu quét thành công

      // HIỂN THỊ NGAY LẬP TỨC: Chuyển sang HOME với dữ liệu từ CCCD
      setPatient(basicData);
      setIsIdle(false);
      setCurrentView('HOME');
      closeIdentificationOverlay();
      resetIdleTimer();

      // 2. CHẠY NGẦM (BACKGROUND): Lấy thêm dữ liệu từ HIS để làm giàu thông tin
      const idToSearch = basicData.identityNumber || basicData.insuranceNumber || '';
      /*
      if (idToSearch) {
        console.log(`[App] Background fetching from HIS for ID: ${idToSearch}`);
        const hisStartTime = performance.now();

        // Không dùng 'await' ở đây để không chặn UI chuyển màn hình
        apiGetPatientFromHIS(idToSearch).then(enrichedData => {
          const hisEndTime = performance.now();
          console.log(`[App] Background HIS API finished in ${(hisEndTime - hisStartTime).toFixed(1)}ms`);

          if (enrichedData) {
            console.log(`[App] Enriched patient data received: ${enrichedData.name}`);
            setPatient(current => {
              // Chỉ cập nhật nếu vẫn là cùng 1 bệnh nhân (tránh race condition)
              if (current && (current.identityNumber === idToSearch || current.insuranceNumber === idToSearch)) {
                return {
                  ...current,
                  ...enrichedData,
                  identityDate: enrichedData.identityDate || current.identityDate,
                  insuranceNumber: enrichedData.insuranceNumber || current.insuranceNumber,
                  dob: enrichedData.dob || current.dob,
                  address: enrichedData.address || current.address
                };
              }
              return current;
            });
          }
        }).catch(err => {
          console.warn("[App] Background HIS enrichment failed:", err);
        });
      }
      */
    } else {
      showIdentificationError("Thẻ không đúng định dạng BHYT hoặc CCCD. Vui lòng kiểm tra lại.");
    }

    const totalTime = performance.now() - startTime;
    console.log(`[App] Initial UI response time: ${totalTime.toFixed(1)}ms`);
  }, [parseUniversalQR, closeIdentificationOverlay, resetIdleTimer]);

  useHIDScanner({
    enabled: true,
    onInputStart: handleScanStart,
    onScan: handleScan
  });

  const handleLogout = () => {
    setPatient(null);
    setIsIdle(true);
  };

  return (
    <div className="h-full bg-background text-gray-800 font-sans relative flex flex-col overflow-hidden">

      {isGlobalIdentifying && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 animate-fade-in">
          <div className="bg-white text-gray-800 rounded-[3rem] p-12 shadow-2xl flex flex-col items-center border-4 border-primary max-w-2xl w-full mx-4 relative overflow-hidden min-h-[400px] justify-center">
            {identificationError ? (
              <div className="flex flex-col items-center text-center animate-fade-in">
                <div className="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center mb-6">
                  <XCircle size={64} className="text-red-500" />
                </div>
                <h3 className="text-4xl font-black mb-2 text-red-600 uppercase tracking-tighter leading-tight">LỖI NHẬN DIỆN</h3>
                <p className="text-2xl text-gray-600 font-bold mb-8 px-4">{identificationError}</p>
                <button
                  onClick={closeIdentificationOverlay}
                  className="px-12 py-5 bg-gray-800 text-white rounded-2xl font-black text-xl hover:bg-black transition-all active:scale-95 shadow-xl"
                >
                  THỬ LẠI
                </button>
              </div>
            ) : (
              <>
                <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center mb-6 shadow-inner">
                  <Sparkles size={64} className="text-primary" />
                </div>
                <h3 className="text-4xl font-black mb-2 text-primary uppercase tracking-tighter text-center leading-tight">ĐANG PHÂN TÍCH THẺ...</h3>
                <p className="text-xl text-gray-500 font-bold mb-6 text-center">Hệ thống đang giải mã và kiểm tra trên HIS</p>
                <div className="flex items-center gap-3 text-gray-400 font-bold text-2xl">
                  <Loader2 className="animate-spin" /> Vui lòng không rút thẻ hoặc chạm màn hình
                </div>
                <div className="absolute bottom-0 left-0 h-2 bg-primary w-full opacity-40"></div>
              </>
            )}
          </div>
        </div>
      )}

      {isIdle && !['PORTAL', 'ADMIN', 'DISPLAY', 'CENTRAL_DISPLAY', 'WORK_AREA'].includes(currentView) ? (
        <Screensaver
          onWake={() => setIsIdle(false)}
          onIdentify={() => { }}
          adConfig={settings.adConfig}
          hospitalName={settings.hospitalName}
          hotline={settings.hotline}
        />
      ) : (
        <>
          <SettingsModal 
            isOpen={showSettings} 
            onClose={() => setShowSettings(false)} 
            currentSettings={settings} 
            onSave={async (s) => { 
                setSettings(s); 
                localStorage.setItem('medikiosk_settings', JSON.stringify(s)); 
            }} 
          />

          {/* Global Header - Hidden for Portal and Admin views to maximize workspace */}
          {!['PORTAL', 'ADMIN', 'DISPLAY', 'CENTRAL_DISPLAY', 'WORK_AREA'].includes(currentView) && (
            <header className="bg-white shadow-sm border-b py-4 px-6 flex justify-between items-center z-50 min-h-[90px]">
              <div className="flex items-center gap-4 cursor-pointer" onClick={() => setShowSettings(true)}>
                <img src={settings.hospitalLogo} alt="Logo" className="w-16 h-16 object-contain" />
                <h1 className="text-xl font-extrabold text-primary uppercase">{settings.hospitalName}</h1>
              </div>
              <div className="text-right flex items-center gap-6">
                <div className="hidden md:block">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1 text-right">Hỗ trợ khẩn cấp</p>
                  <p className="text-xl font-bold text-orange-500 flex items-center gap-1"><Phone size={18} /> {settings.hotline}</p>
                </div>
              </div>
            </header>
          )}

          <main className="flex-1 overflow-hidden relative">
            {currentView === 'HOME' && <Home onNavigate={setCurrentView} settings={settings} patient={patient} onLogout={handleLogout} />}
            {currentView === 'REGISTER' && <Registration onBack={() => setCurrentView('HOME')} settings={settings} globalPatient={patient} />}
            {currentView === 'PAYMENT' && <Payment onBack={() => setCurrentView('HOME')} settings={settings} globalPatient={patient} />}
            {currentView === 'HISTORY' && <History onBack={() => setCurrentView('HOME')} scannerMode={settings.scannerMode} globalPatient={patient} />}
            {currentView === 'CATALOG' && <Catalog onBack={() => setCurrentView('HOME')} />}
            {currentView === 'FEEDBACK' && <Feedback onBack={() => setCurrentView('HOME')} />}
            {currentView === 'INTRO' && <Introduction onBack={() => setCurrentView('HOME')} />}
            {currentView === 'ADMIN' && <AdminDashboard onBack={() => setCurrentView('PORTAL')} settings={settings} />}
            {currentView === 'WORK_AREA' && <AdminDashboard onBack={() => setCurrentView('PORTAL')} settings={settings} initialTab="ZONING" />}
            {currentView === 'DISPLAY' && <CounterDisplay onBack={() => setCurrentView('PORTAL')} settings={settings} />}
            {currentView === 'CENTRAL_DISPLAY' && <CentralDisplay onBack={() => setCurrentView('PORTAL')} settings={settings} />}
            {currentView === 'PORTAL' && <Portal onNavigate={setCurrentView} settings={settings} onLogout={handleLogout} />}
          </main>
        </>
      )}
    </div>
  );
};

export default App;
