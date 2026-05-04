
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowLeft, Search, Scan, X, AlertCircle, ScanBarcode, Loader2, Calendar, ChevronRight, Clock, User, ClipboardList } from 'lucide-react';
import { MedicalRecord, PatientData } from '../types';
import { apiGetMedicalRecord, apiGetPatientVisits } from '../services/apiService';
import useHIDScanner from '../hooks/useHIDScanner';

import HistoryOverview from './history/HistoryOverview';
import HistoryLabs from './history/HistoryLabs';
import HistoryImaging from './history/HistoryImaging';
import HistoryPrescription from './history/HistoryPrescription';
import HistoryAI from './history/HistoryAI';

interface HistoryProps {
    onBack: () => void;
    scannerMode: 'CAMERA' | 'QR_DEVICE' | 'CHIP_READER';
    globalPatient?: PatientData | null;
}

type TabKey = 'OVERVIEW' | 'LABS' | 'IMAGING' | 'PRESCRIPTION' | 'AI';
type HistoryStep = 'IDENTIFY' | 'VISIT_LIST' | 'DETAIL';

const History: React.FC<HistoryProps> = ({ onBack, scannerMode, globalPatient }) => {
    const [step, setStep] = useState<HistoryStep>('IDENTIFY');
    const [searchId, setSearchId] = useState('');
    const [visitList, setVisitList] = useState<MedicalRecord[]>([]);
    const [selectedRecord, setSelectedRecord] = useState<MedicalRecord | null>(null);

    const [error, setError] = useState<{ message: string, isRetryable: boolean } | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [activeTab, setActiveTab] = useState<TabKey>('OVERVIEW');
    const [isScanning, setIsScanning] = useState(false);

    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const handleIdentifyPatient = useCallback(async (input: string) => {
        if (!input) return;
        let finalId = input.trim();
        if (finalId.includes('|')) {
            finalId = finalId.split('|')[0];
        }

        setIsLoading(true);
        setError(null);
        try {
            const visits = await apiGetPatientVisits(finalId);
            if (visits && visits.length > 0) {
                setVisitList(visits);
                setStep('VISIT_LIST'); // CHUYỂN BƯỚC SANG DANH SÁCH LẦN KHÁM
            } else {
                setStep('IDENTIFY');
                setError({ message: `Không tìm thấy hồ sơ cho ID: ${finalId}`, isRetryable: false });
            }
        } catch (err: any) {
            setStep('IDENTIFY');
            setError({ message: "Lỗi kết nối máy chủ hồ sơ", isRetryable: true });
        } finally {
            setIsLoading(false);
        }
    }, []);

    // TỰ ĐỘNG TRA CỨU: Chỉ chạy 1 lần khi component mount nếu có globalPatient
    useEffect(() => {
        if (globalPatient && globalPatient.identityNumber) {
            handleIdentifyPatient(globalPatient.identityNumber);
        }
    }, []); // Run once on mount

    const tryHexDecode = (input: string): string => {
        const clean = input.trim().replace(/\s/g, '');
        const isHex = clean.length >= 4 && clean.length % 2 === 0 && /^[0-9A-Fa-f]+$/.test(clean);
        if (!isHex) return input;
        try {
            const bytes = new Uint8Array(clean.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
            return new TextDecoder().decode(bytes);
        } catch (e) { return input; }
    };

    const handleSelectVisit = async (recordId: string) => {
        setIsLoading(true);
        try {
            const fullRecord = await apiGetMedicalRecord(recordId);
            if (fullRecord) {
                setSelectedRecord(fullRecord);
                setStep('DETAIL');
                setActiveTab('OVERVIEW');
            }
        } catch (e) {
            setError({ message: "Không thể tải chi tiết hồ sơ", isRetryable: true });
        } finally {
            setIsLoading(false);
        }
    };

    useHIDScanner({
        enabled: scannerMode !== 'CAMERA' && step === 'IDENTIFY' && !globalPatient,
        onScan: (rawCode) => {
            const decoded = tryHexDecode(rawCode);
            handleIdentifyPatient(decoded);
        }
    });

    const startScanning = async () => {
        setIsScanning(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
            streamRef.current = stream;
            if (videoRef.current) videoRef.current.srcObject = stream;
        } catch (e) { setIsScanning(false); }
    };

    const renderIdentify = () => (
        <div className="flex flex-col items-center justify-center flex-1 bg-white/60 backdrop-blur-md rounded-[2.5rem] p-10 shadow-xl relative overflow-hidden border border-white animate-fade-in">
            <div className="w-full max-w-2xl flex flex-col items-center z-10">
                <h3 className="text-3xl font-black text-gray-800 mb-8 uppercase tracking-widest text-center">Tra cứu lịch sử khám bệnh</h3>

                <div className="flex w-full gap-4 mb-10">
                    <div className="relative flex-1">
                        <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400" size={24} />
                        <input
                            type="text"
                            placeholder="Quét thẻ hoặc nhập Mã BN / Số CCCD"
                            className="w-full p-5 pl-14 text-2xl font-bold border-2 border-gray-100 rounded-2xl focus:border-primary focus:ring-4 focus:ring-cyan-50 outline-none uppercase shadow-inner"
                            value={searchId}
                            onChange={e => setSearchId(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleIdentifyPatient(searchId)}
                        />
                    </div>
                    <button onClick={() => handleIdentifyPatient(searchId)} className="bg-primary text-white px-10 py-5 rounded-2xl text-xl font-black shadow-lg hover:bg-cyan-700 transition-all active:scale-95">
                        TÌM KIẾM
                    </button>
                </div>

                <div className="w-full p-12 border-4 border-dashed border-gray-200 rounded-[2.5rem] flex flex-col items-center gap-6 bg-gray-50/50">
                    {scannerMode === 'CAMERA' ? (
                        <button onClick={startScanning} className="flex flex-col items-center gap-4 text-gray-400 hover:text-primary transition-colors">
                            <div className="p-6 bg-white rounded-full shadow-lg"><Scan size={64} className="text-primary" /></div>
                            <span className="font-black text-lg uppercase tracking-wider">Bật Camera quét mã</span>
                        </button>
                    ) : (
                        <>
                            <div className="p-6 bg-white rounded-full shadow-lg animate-pulse-slow"><ScanBarcode size={64} className="text-primary" /></div>
                            <div className="text-center">
                                <p className="text-2xl font-black text-gray-800 mb-2">Đang chờ quét...</p>
                                <p className="text-gray-500 font-medium">Vui lòng quét thẻ CCCD hoặc phiếu cũ vào máy quét</p>
                            </div>
                        </>
                    )}
                </div>

                {error && <div className="mt-8 text-red-600 bg-red-50 p-6 rounded-2xl border-2 border-red-100 flex items-center gap-3 font-bold animate-shake"><AlertCircle /> {error.message}</div>}
            </div>

            {isScanning && (
                <div className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center">
                    <button onClick={() => setIsScanning(false)} className="absolute top-6 right-6 text-white bg-white/20 p-4 rounded-full"><X size={32} /></button>
                    <video ref={videoRef} className="w-full h-full object-cover" autoPlay muted playsInline />
                    <div className="absolute border-4 border-cyan-400 w-72 h-72 rounded-[3rem] animate-pulse"></div>
                </div>
            )}
        </div>
    );

    const renderVisitList = () => (
        <div className="flex-1 flex flex-col animate-fade-in gap-6">
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center text-primary">
                        <User size={28} />
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-gray-800 uppercase">{visitList[0]?.patientName}</h3>
                        <p className="text-gray-500 font-medium">Tìm thấy {visitList.length} lượt khám tại hệ thống</p>
                    </div>
                </div>
                {!globalPatient && (
                    <button onClick={() => setStep('IDENTIFY')} className="px-6 py-3 border-2 border-gray-100 rounded-xl font-bold text-gray-500 hover:bg-gray-50 transition-colors">
                        Tra cứu người khác
                    </button>
                )}
            </div>

            <div className="flex-1 bg-white rounded-[2.5rem] shadow-xl overflow-hidden flex flex-col border border-white">
                <div className="p-6 border-b bg-gray-50 flex items-center gap-2">
                    <ClipboardList size={20} className="text-gray-400" />
                    <h4 className="font-bold text-gray-700 uppercase tracking-wider text-sm">Danh sách các lần khám</h4>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                    <div className="grid grid-cols-1 gap-4">
                        {visitList.map((visit) => (
                            <button
                                key={visit.id}
                                onClick={() => handleSelectVisit(visit.id)}
                                className="group w-full bg-white p-6 rounded-2xl border-2 border-gray-100 hover:border-primary hover:shadow-lg transition-all flex items-center justify-between text-left"
                            >
                                <div className="flex gap-6 items-center">
                                    <div className="bg-gray-50 p-4 rounded-xl group-hover:bg-cyan-50 transition-colors">
                                        <Calendar className="text-gray-400 group-hover:text-primary" size={32} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-3 mb-1">
                                            <span className="text-xl font-black text-gray-800">{visit.visitDate}</span>
                                            <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-bold">{visit.id}</span>
                                        </div>
                                        <div className="flex flex-wrap gap-4 text-gray-500 text-sm font-medium">
                                            <span className="flex items-center gap-1"><Clock size={14} /> {visit.department}</span>
                                            <span className="flex items-center gap-1"><User size={14} /> BS: {visit.doctorName}</span>
                                        </div>
                                        <p className="mt-2 text-gray-700 font-semibold line-clamp-1 italic">"{visit.diagnosis}"</p>
                                    </div>
                                </div>
                                <div className="bg-gray-100 p-3 rounded-full group-hover:bg-primary group-hover:text-white transition-all">
                                    <ChevronRight size={24} />
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );

    const renderDetail = () => (
        <div className="flex-1 flex flex-col bg-white rounded-[2.5rem] shadow-2xl overflow-hidden border border-white animate-fade-in">
            <div className="bg-gradient-to-r from-primary to-blue-700 p-8 text-white flex justify-between items-center shrink-0">
                <div className="flex gap-6 items-center">
                    <button
                        onClick={() => setStep('VISIT_LIST')}
                        className="p-3 bg-white/20 hover:bg-white/30 rounded-2xl transition-colors backdrop-blur-md"
                    >
                        <ArrowLeft size={24} />
                    </button>
                    <div className="w-20 h-20 bg-white/20 backdrop-blur-md text-white rounded-3xl flex items-center justify-center font-black text-3xl uppercase border border-white/30">
                        {selectedRecord?.patientName?.charAt(0) || 'BN'}
                    </div>
                    <div>
                        <h3 className="text-2xl font-black uppercase tracking-tight">{selectedRecord?.patientName}</h3>
                        <div className="flex gap-3 mt-2">
                            <span className="bg-white/20 px-3 py-1 rounded-lg text-xs font-bold uppercase">{selectedRecord?.gender} • {selectedRecord?.age} TUỔI</span>
                            <span className="bg-white/20 px-3 py-1 rounded-lg text-xs font-bold uppercase">Ngày khám: {selectedRecord?.visitDate}</span>
                        </div>
                    </div>
                </div>
                <div className="text-right hidden md:block">
                    <p className="text-xs uppercase font-bold opacity-60">Mã hồ sơ</p>
                    <p className="text-2xl font-black font-mono">{selectedRecord?.id}</p>
                </div>
            </div>

            <div className="bg-white px-8 border-b flex overflow-x-auto gap-8 no-scrollbar shrink-0">
                {['OVERVIEW', 'LABS', 'IMAGING', 'PRESCRIPTION', 'AI'].map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab as TabKey)}
                        className={`py-5 font-black text-sm uppercase border-b-4 transition-all whitespace-nowrap ${activeTab === tab ? 'border-primary text-primary' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                    >
                        {tab === 'OVERVIEW' ? 'Tổng quan' : tab === 'LABS' ? 'Xét nghiệm' : tab === 'IMAGING' ? 'CĐ Hình ảnh' : tab === 'PRESCRIPTION' ? 'Đơn thuốc' : 'Tư vấn AI'}
                    </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-gray-50/30">
                {selectedRecord && (
                    <>
                        {activeTab === 'OVERVIEW' && <HistoryOverview record={selectedRecord} />}
                        {activeTab === 'LABS' && <HistoryLabs record={selectedRecord} />}
                        {activeTab === 'IMAGING' && <HistoryImaging record={selectedRecord} />}
                        {activeTab === 'PRESCRIPTION' && <HistoryPrescription record={selectedRecord} />}
                        {activeTab === 'AI' && <HistoryAI record={selectedRecord} />}
                    </>
                )}
            </div>
        </div>
    );

    return (
        <div className="flex flex-col h-full p-6 max-w-7xl mx-auto w-full relative">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center">
                    <button onClick={onBack} className="p-3 bg-white rounded-full shadow mr-4 hover:bg-gray-100 transition-colors">
                        <ArrowLeft size={24} className="text-gray-700" />
                    </button>
                    <h2 className="text-3xl font-bold text-gray-800 tracking-tight">Hồ sơ sức khỏe điện tử</h2>
                </div>
                {step !== 'IDENTIFY' && !globalPatient && (
                    <button onClick={() => { setStep('IDENTIFY'); setSearchId(''); }} className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl font-bold text-primary shadow-sm hover:shadow-md transition-all">
                        <Search size={18} /> Tra cứu khác
                    </button>
                )}
            </div>

            {isLoading && (
                <div className="flex-1 flex flex-col items-center justify-center bg-white/40 rounded-[2.5rem] backdrop-blur-sm">
                    <div className="relative mb-6">
                        <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl animate-pulse"></div>
                        <Loader2 className="animate-spin text-primary relative z-10" size={80} />
                    </div>
                    <p className="text-3xl font-black text-gray-800 uppercase tracking-tighter">Đang tải hồ sơ</p>
                    <p className="text-gray-500 font-bold mt-2">Vui lòng đợi trong giây lát...</p>
                </div>
            )}

            {!isLoading && step === 'IDENTIFY' && renderIdentify()}
            {!isLoading && step === 'VISIT_LIST' && renderVisitList()}
            {!isLoading && step === 'DETAIL' && renderDetail()}
        </div>
    );
};

export default History;
