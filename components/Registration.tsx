
import React, { useState } from 'react';
import { ArrowLeft, WifiOff, AlertTriangle, Zap, Loader2, Bug, Database, ChevronDown, ChevronUp } from 'lucide-react';
import { AppSettings, PatientData } from '../types';
import { useRegistrationLogic } from './registration/useRegistrationLogic';
import RegistrationForm from './registration/RegistrationForm';
import ScannerView from './registration/ScannerView';
import SuccessView from './registration/SuccessView';

interface RegistrationProps {
  onBack: () => void;
  settings: AppSettings;
  globalPatient?: PatientData | null;
}

const Registration: React.FC<RegistrationProps> = ({ onBack, settings, globalPatient }) => {
  const logic = useRegistrationLogic(settings, onBack, globalPatient);
  const [showDebug, setShowDebug] = useState(false);

  if (logic.submitted) {
      return <SuccessView ticketNum={logic.ticketNum} isPriority={logic.isPriority} printing={logic.printing} kioskType={settings.kioskType} onDone={onBack} />;
  }

  return (
    <div className="flex flex-col h-full p-6 max-w-7xl mx-auto w-full relative z-10">
      
      {/* Overlay Loading */}
      {logic.isProcessing && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm">
              <div className="bg-white rounded-3xl p-8 flex flex-col items-center shadow-2xl">
                  <Loader2 size={48} className="text-primary animate-spin mb-4" />
                  <h3 className="text-2xl font-black text-gray-800">Đang phân tích CCCD...</h3>
              </div>
          </div>
      )}

      {/* Lỗi máy chủ */}
      {logic.submitError && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
                  <div className="flex flex-col items-center text-center">
                      <WifiOff size={60} className="text-red-500 mb-6" />
                      <h3 className="text-2xl font-bold text-gray-800 mb-2">Lỗi kết nối</h3>
                      <p className="text-gray-600 mb-8">{logic.submitError.message}</p>
                      <button onClick={() => logic.pendingTicketData && logic.processTicketCreation(logic.pendingTicketData, true)} className="w-full py-4 bg-green-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 mb-3">
                          <Zap size={20} /> In phiếu Offline
                      </button>
                      <button onClick={() => logic.setSubmitError(null)} className="w-full py-4 text-gray-500 font-semibold">Thử lại</button>
                  </div>
              </div>
          </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-3 bg-white rounded-full shadow-sm">
                <ArrowLeft size={24} className="text-gray-700" />
            </button>
            <div>
                <h2 className="text-3xl font-extrabold text-gray-800">Đăng ký khám bệnh</h2>
                {logic.formData.isPriority && (
                    <span className="inline-flex items-center gap-1.5 mt-1 text-xs font-black text-red-500 bg-red-50 border border-red-200 px-3 py-1 rounded-full uppercase tracking-wider animate-pulse">
                        🔴 Ưu tiên — {logic.formData.priorityReason === 'PREGNANT' ? 'Thai phụ' : logic.formData.priorityReason === 'DISABLED' ? 'Người khuyết tật' : 'Người cao tuổi'}
                    </span>
                )}
            </div>
        </div>
        
        {/* Nút bật Debug cho kỹ thuật */}
        <button 
          onClick={() => setShowDebug(!showDebug)} 
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all ${showDebug ? 'bg-orange-500 text-white' : 'bg-gray-200 text-gray-500'}`}
        >
          <Bug size={18} /> {showDebug ? 'Ẩn Debug' : 'Hiện Debug'}
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 flex-1 overflow-hidden pb-4">
          <div className={`lg:w-1/3 flex flex-col gap-6 ${logic.manualMode ? 'hidden lg:flex' : ''}`}>
               <ScannerView 
                  mode={settings.scannerMode}
                  scanStatus={logic.scanStatus}
                  permissionDenied={false}
                  manualMode={false}
                  videoRef={null as any}
                  canvasRef={null as any}
                  startScanning={() => {}}
                  onManualInput={() => logic.setManualMode(true)}
               />

               {/* Bảng Debug hiển thị dữ liệu quét */}
               {showDebug && (
                 <div className="bg-slate-900 text-green-400 p-4 rounded-[2rem] font-mono text-xs overflow-hidden flex flex-col h-64 border-4 border-slate-800 animate-fade-in">
                    <div className="flex items-center gap-2 mb-2 border-b border-slate-700 pb-2 text-white">
                      <Database size={14} /> <span>LOG DỮ LIỆU CCCD</span>
                    </div>
                    <div className="flex-1 overflow-y-auto space-y-2">
                        <div>
                          <p className="text-orange-400 font-bold underline">Dữ liệu thô vừa quét:</p>
                          <p className="break-all bg-slate-800 p-2 rounded mt-1">{logic.lastScanRaw || '(Trống)'}</p>
                        </div>
                        <div>
                          <p className="text-blue-400 font-bold underline">Tiến trình xử lý:</p>
                          {logic.debugLogs.map((log, i) => <div key={i}>- {log}</div>)}
                        </div>
                    </div>
                 </div>
               )}
          </div>

          <RegistrationForm 
              formData={logic.formData}
              setFormData={logic.setFormData}
              specialties={logic.specialties}
              provinces={logic.provinces}
              wards={logic.wards}
              isLoadingWards={logic.isLoadingWards}
              errors={logic.errors}
              isSubmitting={logic.isSubmitting}
              onSubmit={logic.handleRegistrationSubmit}
              settings={settings}
              duplicateWarning={logic.duplicateWarning}
          />
      </div>
    </div>
  );
};

export default Registration;
