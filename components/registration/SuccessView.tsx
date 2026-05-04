
import React from 'react';
import { CheckCircle, Printer, ShieldCheck, Timer } from 'lucide-react';
import { KioskType } from '../../types';

interface Props {
    ticketNum: string;
    isPriority: boolean;
    printing: boolean;
    kioskType: KioskType;
    onDone: () => void;
    autoResetTimer?: number;
}

const SuccessView: React.FC<Props> = ({ ticketNum, isPriority, printing, kioskType, onDone, autoResetTimer }) => {
    let successMessage = 'Đăng ký thành công!';
    let subMessage = 'Vui lòng nhận phiếu và đến Quầy tiếp đón.';

    if (kioskType === 'EXECUTION') {
        successMessage = 'Đã lấy số thực hiện!';
        subMessage = 'Vui lòng nhận phiếu và chờ tại phòng lấy mẫu / CĐHA.';
    } else if (kioskType === 'PAYMENT') {
        successMessage = 'Đã lấy số thanh toán!';
        subMessage = 'Vui lòng nhận phiếu và chờ tại quầy Thu ngân.';
    } else if (kioskType === 'DRUG') {
        successMessage = 'Đã lấy số nhận thuốc!';
        subMessage = 'Vui lòng nhận phiếu và chờ gọi tên tại nhà thuốc.';
    }

    return (
        <div className="flex flex-col h-full items-center justify-center p-8 text-center animate-fade-in relative z-20">
            <div className={`bg-white/80 backdrop-blur-xl p-10 rounded-[3rem] shadow-2xl border max-w-lg w-full ${isPriority ? 'border-red-200 ring-4 ring-red-100' : 'border-white/50'}`}>

                {isPriority && (
                    <div className="flex items-center justify-center gap-2 bg-red-500 text-white px-6 py-2 rounded-full font-black text-sm uppercase tracking-widest mb-6 animate-pulse shadow-lg shadow-red-200">
                        <ShieldCheck size={18} /> ƯU TIÊN — ĐƯỢC PHỤC VỤ TRƯỚC
                    </div>
                )}

                <div className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner ${isPriority ? 'bg-red-100' : 'bg-green-100'}`}>
                    <CheckCircle size={56} className={isPriority ? 'text-red-500' : 'text-green-600'} />
                </div>

                <h2 className="text-3xl font-bold text-gray-800 mb-2">{successMessage}</h2>
                <p className="text-xl text-gray-500 mb-6">Số thứ tự của bạn là:</p>

                <div className={`font-mono font-black text-8xl mb-6 py-8 rounded-3xl border-4 border-dashed bg-white transition-all ${isPriority ? 'text-red-500 border-red-300 shadow-red-100 shadow-xl' : 'text-primary border-cyan-200 shadow-cyan-100 shadow-xl'}`}>
                    #{ticketNum}
                </div>

                {printing && (
                    <div className="flex items-center justify-center gap-2 text-primary font-bold animate-pulse mb-6 bg-cyan-50 px-4 py-3 rounded-2xl border border-cyan-100">
                        <Printer size={20} /> Đang in phiếu...
                    </div>
                )}

                <p className="text-gray-500 mb-8 text-lg">{subMessage}</p>

                <button
                    onClick={onDone}
                    className="bg-gray-900 text-white px-8 py-5 rounded-2xl text-xl font-black shadow-xl hover:bg-black transition-all active:scale-95 w-full"
                >
                    Xong / Quét tiếp
                </button>

                {autoResetTimer !== undefined && (
                    <div className="flex items-center justify-center gap-2 mt-4 text-gray-400 font-medium text-sm">
                        <Timer size={14} />
                        Tự động reset sau <span className="font-black text-gray-600 tabular-nums">{autoResetTimer}s</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SuccessView;
