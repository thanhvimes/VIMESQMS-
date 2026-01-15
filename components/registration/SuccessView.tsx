
import React from 'react';
import { CheckCircle, Printer } from 'lucide-react';
import { KioskType } from '../../types';

interface Props {
    ticketNum: string;
    isPriority: boolean;
    printing: boolean;
    kioskType: KioskType;
    onDone: () => void;
}

const SuccessView: React.FC<Props> = ({ ticketNum, isPriority, printing, kioskType, onDone }) => {
    let successMessage = 'Đăng ký thành công!';
    let subMessage = 'Vui lòng nhận phiếu và đến Quầy tiếp đón.';
    
    if (kioskType === 'EXECUTION') {
        successMessage = 'Đã lấy số thực hiện!';
        subMessage = 'Vui lòng nhận phiếu và chờ tại phòng lấy mẫu / CĐHA.';
    } else if (kioskType === 'PAYMENT') {
        successMessage = 'Đã lấy số thanh toán!';
        subMessage = 'Vui lòng nhận phiếu và chờ tại quầy Thu ngân.';
    }

    return (
      <div className="flex flex-col h-full items-center justify-center p-8 text-center animate-fade-in relative z-20">
        <div className="bg-white/80 backdrop-blur-xl p-10 rounded-[3rem] shadow-2xl border border-white/50 max-w-lg w-full">
            <div className="bg-green-100 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                <CheckCircle size={56} className="text-green-600" />
            </div>
            <h2 className="text-3xl font-bold text-gray-800 mb-2">{successMessage}</h2>
            <p className="text-xl text-gray-500 mb-6">Số thứ tự của bạn là:</p> 
            <div className={`font-mono font-bold text-7xl mb-6 py-6 rounded-2xl border-4 border-dashed bg-white ${isPriority ? 'text-red-500 border-red-200' : 'text-primary border-cyan-200'}`}>
                #{ticketNum}
            </div>
            {isPriority && <div className="text-red-500 font-bold uppercase tracking-wider mb-6 animate-pulse">Ưu tiên</div>}

            {printing && (
                <div className="flex items-center justify-center gap-2 text-primary font-bold animate-pulse mb-6 bg-cyan-50 px-4 py-2 rounded-full border border-cyan-100">
                    <Printer size={20} /> Đang in phiếu...
                </div>
            )}

            <p className="text-gray-500 mb-8">{subMessage}</p>

            <button onClick={onDone} className="bg-gray-800 text-white px-8 py-4 rounded-xl text-lg font-bold shadow-lg hover:bg-gray-900 transition-colors w-full">
            Xong
            </button>
        </div>
      </div>
    );
};

export default SuccessView;
