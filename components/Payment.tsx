
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ArrowLeft, Search, Wallet, ScanBarcode, Loader2, AlertCircle, CreditCard, ChevronRight, CheckCircle2, QrCode, Printer, X, ShieldCheck } from 'lucide-react';
import { Bill, AppSettings, PatientData, ReceiptData } from '../types';
import { apiGetPatientBills, apiCheckPaymentStatus, apiGeneratePaymentQR, apiCompletePayment } from '../services/apiService';
import { printReceiptAsImage } from '../services/printerService';
import QRCode from 'qrcode';
import useHIDScanner from '../hooks/useHIDScanner';

interface PaymentProps {
    onBack: () => void;
    settings: AppSettings;
    globalPatient?: PatientData | null;
}

const Payment: React.FC<PaymentProps> = ({ onBack, settings, globalPatient }) => {
    const [payStep, setPayStep] = useState<'IDENTIFY' | 'BILL_LIST' | 'PAYING' | 'SUCCESS'>('IDENTIFY');
    const [searchId, setSearchId] = useState('');
    const [bills, setBills] = useState<Bill[]>([]);
    const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
    const [qrUrl, setQrUrl] = useState<string>('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [autoReturnTimer, setAutoReturnTimer] = useState(20);
    const [currentTransactionId, setCurrentTransactionId] = useState<number | null>(null);
    const [currentQrKey, setCurrentQrKey] = useState<number | null>(null);

    const pollingRef = useRef<any>(null);
    const timerRef = useRef<any>(null);
    const payTimeoutRef = useRef<any>(null);

    const playBeep = () => {
        try {
            const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(900, audioCtx.currentTime);
            gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
            oscillator.start();
            oscillator.stop(audioCtx.currentTime + 0.12);
        } catch (e) { }
    };

    const handleIdentify = useCallback(async (input: string = searchId) => {
        let finalId = input.trim();
        if (finalId.includes('|')) {
            finalId = finalId.split('|')[0];
        }
        if (!finalId) return;

        setSearchId(finalId);
        setIsLoading(true);
        setError(null);

        try {
            const data = await apiGetPatientBills(finalId);
            if (data.length > 0) {
                playBeep();
                setBills(data);
                setPayStep('BILL_LIST');
            } else {
                setError("Bệnh nhân không có hóa đơn nào đang chờ thanh toán.");
            }
        } catch (e) {
            setError("Lỗi kết nối máy chủ thanh toán. Vui lòng thử lại.");
        } finally {
            setIsLoading(false);
        }
    }, [searchId]);

    // Tự động tìm kiếm nếu đã định danh
    useEffect(() => {
        if (globalPatient && payStep === 'IDENTIFY') {
            handleIdentify(globalPatient.identityNumber);
        }
    }, [globalPatient, handleIdentify, payStep]);

    useEffect(() => {
        if (payStep === 'SUCCESS') {
            timerRef.current = setInterval(() => {
                setAutoReturnTimer(prev => {
                    if (prev <= 1) {
                        onBack();
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
        }

        return () => {
            if (pollingRef.current) clearInterval(pollingRef.current);
            if (timerRef.current) clearInterval(timerRef.current);
            if (payTimeoutRef.current) clearTimeout(payTimeoutRef.current);
        };
    }, [payStep, onBack]);

    // Cleanup tất cả timers khi component unmount
    useEffect(() => {
        return () => {
            if (pollingRef.current) clearInterval(pollingRef.current);
            if (timerRef.current) clearInterval(timerRef.current);
            if (payTimeoutRef.current) clearTimeout(payTimeoutRef.current);
        };
    }, []);

    const tryHexDecode = (input: string): string => {
        if (!input) return '';
        const clean = input.trim().replace(/\s/g, '');
        const isHex = clean.length >= 4 && clean.length % 2 === 0 && /^[0-9A-Fa-f]+$/.test(clean);

        if (!isHex) return input;

        try {
            const bytes = new Uint8Array(clean.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
            return new TextDecoder().decode(bytes);
        } catch (e) {
            return input;
        }
    };

    const startPollingPaymentStatus = (billId: string, qrKey?: number) => {
        if (pollingRef.current) clearInterval(pollingRef.current);

        pollingRef.current = setInterval(async () => {
            console.log(`[Payment] Polling status for ${billId}...`);
            const isPaid = await apiCheckPaymentStatus(billId, qrKey || (currentQrKey || undefined));
            console.log(`[Payment] isPaid result:`, isPaid);
            if (isPaid) {
                console.log(`[Payment] Payment Success! Stopping polling.`);
                clearInterval(pollingRef.current);

                // Complete transaction
                if (currentTransactionId) {
                    await apiCompletePayment(currentTransactionId);
                }

                // Auto-print receipt
                // Auto-print receipt (Image Mode)
                if (selectedBill) {
                    const receiptData: ReceiptData = {
                        billId: selectedBill.id,
                        patientName: selectedBill.patientName,
                        patientId: selectedBill.patientId,
                        items: (selectedBill.items || []).map(item => ({
                            name: item.name,
                            quantity: item.quantity,
                            price: item.price,
                            total: item.total
                        })),
                        totalAmount: selectedBill.totalAmount,
                        paymentMethod: 'VietQR',
                        time: new Date().toLocaleString('vi-VN'),
                        transactionId: currentTransactionId ? String(currentTransactionId) : undefined
                    };

                    console.log("Printing receipt...", receiptData);
                    await printReceiptAsImage(receiptData, settings);
                }

                setPayStep('SUCCESS');
            }
        }, 4000);

        // Timeout after 60 seconds — dùng ref để có thể cleanup
        if (payTimeoutRef.current) clearTimeout(payTimeoutRef.current);
        payTimeoutRef.current = setTimeout(() => {
            clearInterval(pollingRef.current);
            setError("Hết thời gian chờ thanh toán (60 giây). Vui lòng thử lại.");
            setPayStep('BILL_LIST');
        }, 60000);
    };

    const handleSelectBill = async (bill: Bill) => {
        setSelectedBill(bill);
        setIsLoading(true);
        setError(null);

        try {
            console.log("Calling apiGeneratePaymentQR...");
            // Call Hospital QR API to generate QR payload
            const result = await apiGeneratePaymentQR({
                billId: bill.id,
                patientId: bill.patientId,
                patientName: bill.patientName,
                amount: bill.totalAmount,
                description: `Thanh toan ${bill.id} - ${bill.patientName}`,
                deptid: bill.department || 'KB',
                userid: 'kiosk',
                qrApiUrl: settings.bankConfig?.paymentApiUrl // Pass custom API URL
            });

            console.log("Result from apiGeneratePaymentQR:", result);

            if (!result.success || !result.qrPayload) {
                setError(result.message || "Không thể tạo QR thanh toán");
                return;
            }

            setCurrentTransactionId(result.transactionId || null);
            if (result.qrKey) setCurrentQrKey(result.qrKey);
            console.log(`[Payment] QR generated - Transaction: ${result.transactionId}, Key: ${result.qrKey}`);

            // Convert QR payload string to QR code image
            const qrImageUrl = await QRCode.toDataURL(result.qrPayload, {
                width: 400,
                margin: 2,
                errorCorrectionLevel: 'M'
            });

            setQrUrl(qrImageUrl);
            setPayStep('PAYING');
            // Polling will be triggered by useEffect
        } catch (err) {
            console.error('[Payment] Error:', err);
            setError("Không thể tạo mã QR thanh toán.");
        } finally {
            setIsLoading(false);
        }
    };

    // Effect to handle polling start/stop based on payStep
    useEffect(() => {
        if (payStep === 'PAYING' && selectedBill) {
            // Determine which ID to use based on backend requirement
            // Backend now checks hfb_key using the billId param, so we pass qrKey as billId
            const pollingId = currentQrKey ? currentQrKey.toString() : selectedBill.id;
            console.log(`[Payment Effect] Starting polling for ${pollingId} with key ${currentQrKey}`);
            startPollingPaymentStatus(pollingId, currentQrKey || undefined);
        }
    }, [payStep, selectedBill, currentQrKey]);


    useHIDScanner({
        enabled: payStep === 'IDENTIFY' && !globalPatient,
        onScan: (code) => {
            handleIdentify(code);
        }
    });

    return (
        <div className="flex flex-col h-full p-6 max-w-7xl mx-auto w-full relative">
            <div className="flex items-center mb-6">
                <button onClick={onBack} className="p-3 bg-white rounded-full shadow hover:bg-gray-100 transition-colors mr-4">
                    <ArrowLeft size={24} className="text-gray-700" />
                </button>
                <h2 className="text-3xl font-bold text-gray-800 tracking-tight">Thanh toán viện phí</h2>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center">
                {payStep === 'IDENTIFY' && (
                    <div className="w-full max-w-4xl bg-white/80 backdrop-blur-xl rounded-[2.5rem] shadow-2xl p-12 border border-white flex flex-col items-center animate-fade-in">
                        <div className="w-24 h-24 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mb-8 shadow-inner">
                            <Wallet size={48} />
                        </div>
                        <h3 className="text-4xl font-black text-gray-800 mb-8 uppercase text-center tracking-tighter">Tra cứu hóa đơn</h3>

                        <div className="w-full flex gap-4 mb-10">
                            <div className="relative flex-1">
                                <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-400" size={28} />
                                <input
                                    type="text"
                                    placeholder="Quét mã hoặc nhập Mã BN / Số CCCD"
                                    className="w-full p-6 pl-16 pr-14 text-3xl font-black border-2 border-gray-100 rounded-2xl outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-50 transition-all uppercase shadow-inner"
                                    value={searchId}
                                    onChange={e => setSearchId(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleIdentify()}
                                />
                                {searchId && (
                                    <button
                                        onClick={() => setSearchId('')}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 p-2"
                                    >
                                        <X size={32} />
                                    </button>
                                )}
                            </div>
                            <button onClick={() => handleIdentify()} className="bg-emerald-600 text-white px-10 py-6 rounded-2xl text-2xl font-black shadow-lg hover:bg-emerald-700 active:scale-95 transition-all">
                                TÌM KIẾM
                            </button>
                        </div>

                        <div className="w-full p-10 border-4 border-dashed border-gray-100 rounded-[2rem] flex items-center justify-center gap-6 bg-gray-50/50">
                            <ScanBarcode size={64} className="text-emerald-500 animate-pulse-slow" />
                            <div className="text-left">
                                <p className="text-2xl font-black text-gray-800">Sẵn sàng nhận diện</p>
                                <p className="text-gray-500 font-medium text-lg">Vui lòng quét thẻ CCCD hoặc phiếu chỉ định</p>
                            </div>
                        </div>

                        {isLoading && <div className="mt-8 flex items-center gap-3 text-emerald-600 font-bold text-xl"><Loader2 className="animate-spin" /> Đang truy xuất dữ liệu...</div>}
                        {error && <div className="mt-8 text-red-600 bg-red-50 p-6 rounded-2xl border border-red-100 flex items-center gap-3 font-bold"><AlertCircle /> {error}</div>}
                    </div>
                )}

                {payStep === 'BILL_LIST' && (
                    <div className="w-full max-w-5xl animate-fade-in flex flex-col gap-6">
                        <div className="bg-white/80 backdrop-blur-md rounded-3xl p-8 shadow-sm flex items-center justify-between border border-white">
                            <div className="flex items-center gap-4">
                                <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center text-white font-black text-3xl uppercase shadow-lg">
                                    {bills[0]?.patientName?.charAt(0) || 'BN'}
                                </div>
                                <div>
                                    <h4 className="text-3xl font-black text-gray-800 uppercase tracking-tight">{bills[0]?.patientName}</h4>
                                    <p className="text-emerald-600 font-bold text-lg">Phát hiện {bills.length} hóa đơn chưa thanh toán</p>
                                </div>
                            </div>
                            {!globalPatient && (
                                <button onClick={() => setPayStep('IDENTIFY')} className="px-6 py-3 border-2 border-gray-200 rounded-xl font-bold text-gray-500 hover:bg-gray-50 transition-colors">Tra cứu khác</button>
                            )}
                        </div>
                        <div className="bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-white max-h-[60vh]">
                            <div className="p-6 bg-gray-50 border-b flex items-center gap-2">
                                <CreditCard size={20} className="text-gray-400" />
                                <span className="font-bold text-gray-400 text-sm uppercase tracking-widest">Danh sách hóa đơn viện phí</span>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                                {bills.map(bill => (
                                    <button
                                        key={bill.id}
                                        onClick={() => handleSelectBill(bill)}
                                        className="w-full p-8 bg-white border-2 border-gray-100 rounded-3xl hover:border-emerald-500 hover:shadow-xl transition-all flex items-center justify-between group"
                                    >
                                        <div className="text-left">
                                            <p className="text-sm font-bold text-gray-400 mb-2 uppercase tracking-tighter">Số HĐ: {bill.id} • BN: {bill.patientId}</p>
                                            <p className="text-4xl font-black text-emerald-600 mb-1">{Number(bill.totalAmount || 0).toLocaleString('vi-VN')} VNĐ</p>
                                            <p className="text-gray-500 font-medium">Ngày lập: {bill.createdAt}</p>
                                        </div>
                                        <div className="bg-emerald-50 text-emerald-600 p-5 rounded-2xl group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-sm">
                                            <ChevronRight size={36} />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {payStep === 'PAYING' && selectedBill && (
                    <div className="w-full max-w-6xl animate-fade-in flex flex-col md:flex-row gap-8 items-stretch h-[70vh]">
                        <div className="flex-1 bg-white rounded-[2.5rem] shadow-2xl p-10 border border-white flex flex-col overflow-hidden">
                            <h3 className="text-3xl font-black text-gray-800 mb-6 uppercase tracking-tighter">Chi tiết hóa đơn</h3>

                            {/* Phân tách BHYT / Tự chi trả */}
                            {((selectedBill as any).bhytAmount > 0 || (selectedBill as any).selfPayAmount > 0) && (
                                <div className="grid grid-cols-2 gap-3 mb-6">
                                    <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 flex items-center gap-3">
                                        <ShieldCheck size={24} className="text-blue-500 shrink-0" />
                                        <div>
                                            <p className="text-xs font-black text-blue-400 uppercase tracking-widest">BHYT chi trả</p>
                                            <p className="text-xl font-black text-blue-700">{Number((selectedBill as any).bhytAmount || 0).toLocaleString('vi-VN')} đ</p>
                                        </div>
                                    </div>
                                    <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 flex items-center gap-3">
                                        <Wallet size={24} className="text-orange-500 shrink-0" />
                                        <div>
                                            <p className="text-xs font-black text-orange-400 uppercase tracking-widest">Bạn thanh toán</p>
                                            <p className="text-xl font-black text-orange-700">{Number((selectedBill as any).selfPayAmount || selectedBill.totalAmount || 0).toLocaleString('vi-VN')} đ</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="flex-1 overflow-y-auto space-y-4 mb-8 pr-2 custom-scrollbar">
                                {selectedBill.items?.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-center p-5 bg-gray-50 rounded-2xl border border-gray-100">
                                        <div>
                                            <p className="font-bold text-xl text-gray-800">{item.name || 'Dịch vụ'}</p>
                                            <p className="text-sm text-gray-500 font-medium">SL: {item.quantity || 1} × {Number(item.price || 0).toLocaleString('vi-VN')} đ</p>
                                        </div>
                                        <p className="font-black text-2xl text-gray-800">{Number(item.total || 0).toLocaleString('vi-VN')}</p>
                                    </div>
                                ))}
                            </div>
                            <div className="pt-6 border-t-4 border-dashed border-gray-100 flex justify-between items-center">
                                <span className="text-xl font-bold text-gray-400 uppercase tracking-widest">Tổng tiền cần trả:</span>
                                <span className="text-5xl font-black text-emerald-600">{Number(selectedBill.totalAmount || 0).toLocaleString('vi-VN')} đ</span>
                            </div>
                        </div>

                        <div className="w-full md:w-[480px] bg-white rounded-[2.5rem] shadow-2xl p-12 border border-white flex flex-col items-center justify-center relative overflow-hidden">
                            <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500"></div>
                            <div className="flex items-center gap-3 mb-8 text-emerald-600 font-black text-3xl uppercase tracking-tighter">
                                <QrCode size={40} /> THANH TOÁN VIETQR
                            </div>

                            <div className="p-8 bg-white border-8 border-emerald-50 rounded-[3rem] shadow-inner mb-8 relative">
                                {qrUrl ? (
                                    <img src={qrUrl} alt="VietQR" className="w-72 h-72 object-contain" />
                                ) : (
                                    <div className="w-72 h-72 flex flex-col items-center justify-center">
                                        <Loader2 className="animate-spin text-emerald-400 mb-2" size={48} />
                                    </div>
                                )}
                                <div className="absolute inset-0 border-4 border-emerald-400 m-4 rounded-[2.5rem] animate-pulse opacity-10 pointer-events-none"></div>
                            </div>

                            <div className="text-center space-y-4 w-full">
                                <p className="text-2xl font-black text-gray-800 leading-tight">Mở App Ngân hàng quét mã</p>
                                <div className="flex items-center justify-center gap-3 text-emerald-600 animate-pulse bg-emerald-50 py-3 rounded-2xl border border-emerald-100 font-bold text-lg">
                                    <Loader2 size={24} className="animate-spin" />
                                    Đang chờ xác nhận giao dịch...
                                </div>
                            </div>

                            <button onClick={() => setPayStep('BILL_LIST')} className="mt-8 text-gray-400 font-bold hover:text-gray-600 underline text-lg transition-all">Quay lại danh sách</button>
                        </div>
                    </div>
                )}

                {payStep === 'SUCCESS' && (
                    <div className="w-full max-w-xl bg-white rounded-[4rem] shadow-2xl p-16 flex flex-col items-center text-center animate-fade-in border border-white relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-3 bg-emerald-500"></div>
                        <div className="w-36 h-36 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-10 shadow-inner animate-bounce">
                            <CheckCircle2 size={84} />
                        </div>
                        <h2 className="text-6xl font-black text-gray-800 mb-6 uppercase tracking-tighter">Hoàn tất!</h2>
                        <p className="text-2xl text-gray-500 mb-10 leading-relaxed font-medium">Giao dịch <strong>{selectedBill?.id}</strong> đã thành công. Hệ thống đang in biên lai thu tiền...</p>

                        <div className="w-full bg-emerald-50 p-8 rounded-[2.5rem] mb-12 flex items-center justify-center gap-4 text-emerald-700 font-black text-3xl shadow-sm border border-emerald-100">
                            <Printer className="animate-pulse" size={40} /> ĐANG IN...
                        </div>

                        <div className="w-full space-y-4">
                            <button
                                onClick={onBack}
                                className="w-full py-7 bg-gray-900 text-white rounded-[2rem] text-3xl font-black shadow-2xl hover:bg-black transition-all active:scale-95"
                            >
                                XÁC NHẬN & VỀ TRANG CHỦ
                            </button>
                            <p className="text-gray-400 font-medium">Tự động quay về sau {autoReturnTimer} giây...</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Payment;
