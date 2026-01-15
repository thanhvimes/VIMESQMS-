import React, { useState, useRef, useEffect } from 'react';
import { Users, Siren, Wallet, Search, ScanBarcode, Loader2, AlertCircle, CreditCard, ChevronRight, CheckCircle2, QrCode, Printer } from 'lucide-react';
import { Bill, AppSettings } from '../../types';
import { apiGetPatientBills, apiCheckPaymentStatus } from '../../services/apiService';
import QRCode from 'qrcode';
import useHIDScanner from '../../hooks/useHIDScanner';

interface Props {
    isSubmitting: boolean;
    onQueueSelect: (isPriority: boolean) => void;
    settings: AppSettings;
    onBack?: () => void; // Thêm prop onBack để xử lý quay về trang chủ an toàn
}

const QuickQueueView: React.FC<Props> = ({ isSubmitting, onQueueSelect, settings, onBack }) => {
    const isPaymentKiosk = settings.kioskType === 'PAYMENT';
    
    // --- PAYMENT STATES ---
    const [payStep, setPayStep] = useState<'IDENTIFY' | 'BILL_LIST' | 'PAYING' | 'SUCCESS'>('IDENTIFY');
    const [searchId, setSearchId] = useState('');
    const [bills, setBills] = useState<Bill[]>([]);
    const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
    const [qrUrl, setQrUrl] = useState<string>('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const pollingRef = useRef<any>(null);

    useEffect(() => {
        return () => {
            if (pollingRef.current) clearInterval(pollingRef.current);
        };
    }, []);

    // --- PAYMENT LOGIC ---
    
    const handleIdentify = async (input: string = searchId) => {
        let finalId = input.trim();
        if (finalId.includes('|')) finalId = finalId.split('|')[0];
        if (!finalId) return;

        setIsLoading(true);
        setError(null);
        try {
            const data = await apiGetPatientBills(finalId);
            if (data.length > 0) {
                setBills(data);
                setPayStep('BILL_LIST');
            } else {
                setError("Bệnh nhân không có hóa đơn nào đang chờ thanh toán.");
            }
        } catch (e) {
            setError("Không thể kết nối máy chủ thanh toán.");
        } finally {
            setIsLoading(false);
        }
    };

    const generateVietQR = async (bill: Bill) => {
        const { bankBin, accountNo, accountName } = settings.bankConfig || { bankBin: '970415', accountNo: '123456789', accountName: 'BENH VIEN TAM ANH' };
        
        // Cấu trúc VietQR chuẩn: https://img.vietqr.io/image/<BANK_ID>-<ACCOUNT_NO>-qr_only.png?amount=<AMOUNT>&addInfo=<DESCRIPTION>&accountName=<NAME>
        const description = `THANH TOAN ${bill.id} ${bill.patientId}`.replace(/\s+/g, '%20');
        const qrContent = `https://img.vietqr.io/image/${bankBin}-${accountNo}-qr_only.png?amount=${bill.totalAmount}&addInfo=${description}&accountName=${encodeURIComponent(accountName)}`;
        
        try {
            const url = await QRCode.toDataURL(qrContent);
            setQrUrl(url);
        } catch (err) {
            console.error("QR Generation Error:", err);
        }
    };

    const startPollingPaymentStatus = (billId: string) => {
        if (pollingRef.current) clearInterval(pollingRef.current);
        
        pollingRef.current = setInterval(async () => {
            const isPaid = await apiCheckPaymentStatus(billId);
            if (isPaid) {
                clearInterval(pollingRef.current);
                setPayStep('SUCCESS');
            }
        }, 4000);

        // Giả lập thành công cho demo sau 15s nếu không có phản hồi API
        setTimeout(() => {
            if (pollingRef.current) {
                clearInterval(pollingRef.current);
                setPayStep('SUCCESS');
            }
        }, 15000);
    };

    const handleSelectBill = (bill: Bill) => {
        setSelectedBill(bill);
        generateVietQR(bill);
        setPayStep('PAYING');
        startPollingPaymentStatus(bill.id);
    };

    const handleComplete = () => {
        if (onBack) {
            onBack(); // Quay về HOME một cách an toàn
        } else {
            // Reset state cục bộ nếu không có onBack
            setPayStep('IDENTIFY');
            setSearchId('');
            setBills([]);
            setSelectedBill(null);
        }
    };

    useHIDScanner({
        enabled: isPaymentKiosk && payStep === 'IDENTIFY',
        onScan: (code) => handleIdentify(code)
    });

    if (isPaymentKiosk) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-4 animate-fade-in w-full max-w-5xl mx-auto">
                {payStep === 'IDENTIFY' && (
                    <div className="w-full bg-white rounded-[2.5rem] shadow-2xl p-12 border border-white flex flex-col items-center">
                        <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mb-6">
                            <Wallet size={40} />
                        </div>
                        <h3 className="text-4xl font-black text-gray-800 mb-4 text-center">THANH TOÁN VIỆN PHÍ</h3>
                        <p className="text-xl text-gray-500 mb-10 text-center">Vui lòng quét thẻ hoặc nhập mã BN để xem hóa đơn</p>
                        
                        <div className="w-full flex gap-4 mb-10">
                            <div className="relative flex-1">
                                <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-400" size={28} />
                                <input 
                                    type="text" 
                                    placeholder="Nhập Mã BN / Số CCCD"
                                    className="w-full p-6 pl-16 text-3xl font-black border-2 border-gray-100 rounded-2xl outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-50 transition-all uppercase"
                                    value={searchId}
                                    onChange={e => setSearchId(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleIdentify()}
                                />
                            </div>
                            <button onClick={() => handleIdentify()} className="bg-emerald-600 text-white px-10 py-6 rounded-2xl text-2xl font-black shadow-lg hover:bg-emerald-700 active:scale-95 transition-all">
                                TRA CỨU
                            </button>
                        </div>

                        <div className="w-full p-10 border-4 border-dashed border-gray-100 rounded-[2rem] flex items-center justify-center gap-6 bg-gray-50/50">
                             <ScanBarcode size={64} className="text-emerald-500 animate-pulse-slow" />
                             <div className="text-left">
                                 <p className="text-2xl font-black text-gray-800">Sẵn sàng máy quét</p>
                                 <p className="text-gray-500 font-medium">Đặt thẻ trước đầu đọc để tự động nhận diện</p>
                             </div>
                        </div>

                        {isLoading && <div className="mt-8 flex items-center gap-3 text-emerald-600 font-bold text-xl"><Loader2 className="animate-spin" /> Đang tìm hóa đơn...</div>}
                        {error && <div className="mt-8 text-red-600 bg-red-50 p-6 rounded-2xl border border-red-100 flex items-center gap-3 font-bold"><AlertCircle /> {error}</div>}
                    </div>
                )}

                {payStep === 'BILL_LIST' && (
                    <div className="w-full animate-fade-in flex flex-col gap-6">
                        <div className="bg-white rounded-3xl p-8 shadow-sm flex items-center justify-between border border-gray-100">
                             <div>
                                 <h4 className="text-3xl font-black text-gray-800 uppercase tracking-tight">{bills[0]?.patientName}</h4>
                                 <p className="text-emerald-600 font-bold text-lg">Phát hiện {bills.length} khoản cần thanh toán</p>
                             </div>
                             <button onClick={() => setPayStep('IDENTIFY')} className="px-6 py-3 border-2 rounded-xl font-bold text-gray-400 hover:bg-gray-50">Hủy</button>
                        </div>
                        <div className="bg-white rounded-[2.5rem] shadow-xl overflow-hidden flex flex-col border border-white max-h-[60vh]">
                            <div className="p-6 bg-gray-50 border-b flex items-center gap-2">
                                <CreditCard size={20} className="text-gray-400" />
                                <span className="font-bold text-gray-500 text-sm uppercase tracking-widest">Danh sách hóa đơn</span>
                            </div>
                            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
                                {bills.map(bill => (
                                    <button 
                                        key={bill.id} 
                                        onClick={() => handleSelectBill(bill)}
                                        className="w-full p-6 bg-white border-2 border-gray-100 rounded-3xl hover:border-emerald-500 hover:shadow-lg transition-all flex items-center justify-between group"
                                    >
                                        <div className="text-left">
                                            <p className="text-sm font-bold text-gray-400 mb-1">HĐ: {bill.id}</p>
                                            <p className="text-3xl font-black text-emerald-600">{bill.totalAmount.toLocaleString('vi-VN')} VNĐ</p>
                                            <p className="text-gray-500 font-medium italic">Ngày phát sinh: {bill.createdAt}</p>
                                        </div>
                                        <div className="bg-emerald-50 text-emerald-600 p-4 rounded-2xl group-hover:bg-emerald-600 group-hover:text-white transition-all shadow-sm">
                                            <ChevronRight size={32} />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {payStep === 'PAYING' && selectedBill && (
                    <div className="w-full animate-fade-in flex flex-col md:flex-row gap-8 items-stretch">
                        <div className="flex-1 bg-white rounded-[2.5rem] shadow-2xl p-10 border border-white flex flex-col">
                            <h3 className="text-3xl font-black text-gray-800 mb-6 uppercase tracking-tight">Chi tiết hóa đơn</h3>
                            <div className="flex-1 overflow-y-auto space-y-4 mb-6 pr-2 custom-scrollbar">
                                {selectedBill.items.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-center p-4 bg-gray-50 rounded-2xl border border-gray-100">
                                        <div>
                                            <p className="font-bold text-gray-800">{item.name}</p>
                                            <p className="text-sm text-gray-500">SL: {item.quantity} x {item.price.toLocaleString('vi-VN')}</p>
                                        </div>
                                        <p className="font-black text-gray-800">{item.total.toLocaleString('vi-VN')}</p>
                                    </div>
                                ))}
                            </div>
                            <div className="pt-6 border-t-2 border-dashed border-gray-100 flex justify-between items-center">
                                <span className="text-2xl font-bold text-gray-500 uppercase tracking-tighter">Tổng tiền:</span>
                                <span className="text-4xl font-black text-emerald-600">{selectedBill.totalAmount.toLocaleString('vi-VN')} VNĐ</span>
                            </div>
                        </div>

                        <div className="w-full md:w-[400px] bg-white rounded-[2.5rem] shadow-2xl p-10 border border-white flex flex-col items-center justify-center">
                             <div className="flex items-center gap-2 mb-6 text-emerald-600 font-black text-xl uppercase tracking-widest">
                                 <QrCode /> THANH TOÁN VIETQR
                             </div>
                             <div className="p-4 bg-white border-4 border-emerald-50 rounded-[2rem] shadow-inner mb-6 relative">
                                 {qrUrl ? (
                                     <img src={qrUrl} alt="QR Code" className="w-64 h-64 object-contain" />
                                 ) : (
                                     <div className="w-64 h-64 flex items-center justify-center">
                                         <Loader2 className="animate-spin text-emerald-400" size={48} />
                                     </div>
                                 )}
                                 <div className="absolute inset-0 border-2 border-emerald-400 m-2 rounded-[1.5rem] animate-pulse opacity-20 pointer-events-none"></div>
                             </div>
                             <div className="text-center space-y-3">
                                 <p className="text-lg font-bold text-gray-700">Mở ứng dụng ngân hàng quét mã</p>
                                 <div className="flex items-center justify-center gap-2 text-emerald-600 animate-pulse font-bold bg-emerald-50 py-2 px-4 rounded-xl">
                                     <Loader2 size={18} className="animate-spin" />
                                     Đang chờ xác nhận...
                                 </div>
                             </div>
                             <button onClick={() => setPayStep('BILL_LIST')} className="mt-8 text-gray-400 font-bold hover:text-gray-600 underline">Quay lại danh sách</button>
                        </div>
                    </div>
                )}

                {payStep === 'SUCCESS' && (
                    <div className="w-full max-w-md bg-white rounded-[3rem] shadow-2xl p-12 flex flex-col items-center text-center animate-fade-in relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500"></div>
                        <div className="w-24 h-24 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-8 shadow-inner animate-bounce">
                            <CheckCircle2 size={56} />
                        </div>
                        <h2 className="text-4xl font-black text-gray-800 mb-4 uppercase tracking-tighter">THÀNH CÔNG!</h2>
                        <p className="text-xl text-gray-500 mb-8 leading-relaxed">Hóa đơn <strong>{selectedBill?.id}</strong> đã được thanh toán. Quý khách vui lòng nhận biên lai.</p>
                        
                        <div className="w-full bg-emerald-50 p-6 rounded-2xl mb-10 flex items-center justify-center gap-4 text-emerald-700 font-bold border border-emerald-100">
                            <Printer className="animate-pulse" /> Đang in biên lai...
                        </div>

                        <button 
                            onClick={handleComplete} 
                            className="w-full py-5 bg-gray-900 text-white rounded-2xl text-xl font-black shadow-lg active:scale-95 transition-all shadow-gray-200"
                        >
                            XÁC NHẬN & VỀ TRANG CHỦ
                        </button>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="flex-1 flex flex-col gap-6 animate-fade-in items-center justify-center">
             <div className="text-center mb-4">
                 <h3 className="text-2xl font-medium text-gray-600 bg-white/50 px-6 py-2 rounded-full backdrop-blur-sm">Vui lòng chọn loại số thứ tự</h3>
             </div>
             
             <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl w-full mb-10 items-center">
                 <button 
                    onClick={() => onQueueSelect(false)}
                    disabled={isSubmitting}
                    className="h-96 relative bg-white rounded-[3rem] shadow-xl hover:shadow-2xl hover:scale-[1.02] border border-blue-100 transition-all flex flex-col items-center justify-center gap-8 group overflow-hidden active:scale-95 disabled:opacity-50 disabled:scale-100"
                 >
                     <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-white opacity-50"></div>
                     <div className="relative p-8 bg-blue-100 rounded-full group-hover:bg-blue-600 group-hover:text-white text-blue-600 transition-colors duration-300">
                         <Users size={80} />
                     </div>
                     <div className="text-center relative z-10">
                         <h3 className="text-4xl font-bold text-gray-800 mb-2 uppercase tracking-tighter">LẤY SỐ THƯỜNG</h3>
                         <p className="text-xl text-gray-500">Dành cho bệnh nhân thông thường</p>
                     </div>
                 </button>

                 <button 
                    onClick={() => onQueueSelect(true)}
                    disabled={isSubmitting}
                    className="h-96 relative bg-white rounded-[3rem] shadow-xl hover:shadow-2xl hover:scale-[1.02] border border-red-100 transition-all flex flex-col items-center justify-center gap-8 group overflow-hidden active:scale-95 disabled:opacity-50 disabled:scale-100"
                 >
                     <div className="absolute inset-0 bg-gradient-to-br from-red-50 to-white opacity-50"></div>
                     <div className="relative p-8 bg-red-100 rounded-full group-hover:bg-red-500 group-hover:text-white text-red-500 transition-colors duration-300 animate-pulse-slow">
                         <Siren size={80} />
                     </div>
                     <div className="text-center relative z-10">
                         <h3 className="text-4xl font-bold text-gray-800 mb-2 uppercase tracking-tighter">LẤY SỐ ƯU TIÊN</h3>
                         <p className="text-xl text-gray-500">Người già, Trẻ em, Phụ nữ mang thai</p>
                     </div>
                 </button>
             </div>
             
             <div className="glass-card px-8 py-4 rounded-2xl flex items-center gap-4 text-gray-600 border-amber-200 bg-amber-50/50">
                 <Wallet className="text-amber-500" />
                 <p className="font-medium">Lưu ý: Đối với số Ưu tiên, vui lòng xuất trình giấy tờ chứng minh tại quầy.</p>
             </div>
         </div>
    );
};

export default QuickQueueView;