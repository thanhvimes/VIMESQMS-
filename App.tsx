
import React, { useState, useEffect, useCallback } from 'react';
import SettingsModal from './components/SettingsModal';
import AdminDashboard from './components/admin/AdminDashboard';
import CounterDisplay from './components/admin/CounterDisplay';
import CentralDisplay from './components/admin/CentralDisplay';
import Portal from './components/Portal';
import Kiosk from './components/qms/Kiosk';
import OperatorConsole from './components/qms/OperatorConsole';
import DisplaySystem from './components/qms/DisplaySystem';
import AdminConfig from './components/qms/AdminConfig';
import SurgeryWaitingRoom from './components/admin/SurgeryWaitingRoom';
import { ViewState, AppSettings } from './types';

const DEFAULT_SETTINGS: AppSettings = {
  hospitalName: 'BỆNH VIỆN ĐA KHOA VIMES',
  hospitalLogo: '/logo.png',
  hotline: '1900 1000',
  scannerMode: 'QR_DEVICE',
  scanInputMode: 'CCCD',
  kioskType: 'REGISTRATION',
  registrationMode: 'FULL',
  kioskId: 'QMS-01',
  departmentCode: 'KKB',
  useArea: false,
  selectedRooms: [],
  kioskName: 'Hệ thống QMS',
  ipAddress: '127.0.0.1',
  serverUrl: `http://${window.location.hostname}:3001`,
  enableDepartmentSelection: true,
  enableMultiSpecialtySelection: false,
  enabledModules: {
    register: false,
    payment: false,
    history: false,
    catalog: false,
    feedback: false,
    intro: false
  },
  printerConfig: { enabled: true, type: 'DRIVER', language: 'ESC', printerName: 'Máy in 1', ipAddress: '127.0.0.1', port: 9100, printTemplate: '' },
  adConfig: { screensaverDelaySeconds: 30, slides: [], newsTicker: [] },
  displayTemplateId: 'airport-dark',
  bankConfig: {
    bankBin: '970415',
    accountNo: '123456789',
    accountName: 'BENH VIEN VIMES'
  },
  callingTemplate: 'Mời bệnh nhân {name}, số thứ tự {ticket}, đến {counter}'
};

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewState>(() => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) return 'ADMIN';
    if (path.startsWith('/display')) return 'DISPLAY';
    if (path.startsWith('/central')) return 'CENTRAL_DISPLAY';
    if (path.startsWith('/surgery')) return 'SURGERY_DISPLAY';
    return 'PORTAL';
  });
  
  const [showSettings, setShowSettings] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('vimesqms_settings');
    return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
  });

  useEffect(() => {
    const handleUpdate = () => {
      const saved = localStorage.getItem('vimesqms_settings');
      if (saved) {
        setSettings(prev => ({ ...prev, ...JSON.parse(saved) }));
      }
    };
    window.addEventListener('settingsUpdated', handleUpdate);
    return () => window.removeEventListener('settingsUpdated', handleUpdate);
  }, []);

  const handleLogout = () => {
    setCurrentView('PORTAL');
  };

  return (
    <div className="h-full bg-background text-gray-800 font-sans relative flex flex-col overflow-hidden">
      <SettingsModal 
        isOpen={showSettings} 
        onClose={() => setShowSettings(false)} 
        currentSettings={settings} 
        onSave={async (s) => { 
            setSettings(s); 
            localStorage.setItem('vimesqms_settings', JSON.stringify(s)); 
        }} 
      />

      <main className="flex-1 overflow-hidden relative">
        {currentView === 'PORTAL' && <Portal onNavigate={setCurrentView} settings={settings} onLogout={handleLogout} />}
        {currentView === 'KIOSK' && <Kiosk settings={settings} onBack={() => setCurrentView('PORTAL')} />}
        {currentView === 'OPERATOR' && (
          <OperatorConsole 
            settings={settings} 
            counterId={settings.counterId || 1} 
            counterName={settings.counterName || 'Quầy số 1'} 
            onLogout={() => setCurrentView('PORTAL')} 
          />
        )}
        {currentView === 'CENTRAL_DISPLAY' && (
          <CentralDisplay 
            settings={settings} 
            onBack={() => setCurrentView('PORTAL')} 
          />
        )}
        {currentView === 'DISPLAY' && (
          <CounterDisplay 
            settings={settings} 
            onBack={() => setCurrentView('PORTAL')} 
          />
        )}
        {currentView === 'SETTINGS_ADMIN' && (
          <AdminConfig 
            settings={settings} 
            onSave={async (s) => { 
                setSettings(s); 
                localStorage.setItem('vimesqms_settings', JSON.stringify(s)); 
            }} 
            onBack={() => setCurrentView('PORTAL')} 
          />
        )}
        {currentView === 'SURGERY_DISPLAY' && (
          <SurgeryWaitingRoom 
            settings={settings} 
            onBack={() => setCurrentView('PORTAL')} 
          />
        )}
        
        {/* Legacy routes for compatibility */}
        {currentView === 'ADMIN' && <AdminDashboard onBack={() => setCurrentView('PORTAL')} settings={settings} />}
        {currentView === 'WORK_AREA' && <AdminDashboard onBack={() => setCurrentView('PORTAL')} settings={settings} initialTab="ZONING" />}
      </main>
    </div>
  );
};

export default App;

