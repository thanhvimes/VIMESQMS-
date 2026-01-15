
import React from 'react';
import { ScanBarcode, Camera, Lock, CheckCircle, Loader2, Keyboard, Sparkles } from 'lucide-react';

interface Props {
    mode: 'CAMERA' | 'QR_DEVICE' | 'CHIP_READER';
    scanStatus: 'ready' | 'receiving' | 'success' | 'error' | 'scanning';
    permissionDenied: boolean;
    manualMode: boolean;
    videoRef: React.RefObject<HTMLVideoElement>;
    canvasRef: React.RefObject<HTMLCanvasElement>;
    startScanning: () => void;
    onManualInput: () => void;
}

const ScannerView: React.FC<Props> = ({ 
    mode, scanStatus, permissionDenied, manualMode, videoRef, canvasRef, startScanning, onManualInput 
}) => {
    if (manualMode) return null;

    // Xác định màu nền và nội dung dựa trên trạng thái quét
    const isSuccess = scanStatus === 'success';
    const isReceiving = scanStatus === 'receiving';

    return (
        <div className={`
            bg-gray-900 rounded-[2rem] overflow-hidden shadow-2xl relative h-80 shrink-0 border-4 transition-all duration-300
            ${isSuccess ? 'border-emerald-500 scale-[1.02]' : isReceiving ? 'border-cyan-500' : 'border-gray-800'}
        `}>
            {mode === 'CAMERA' ? (
                <>
                   {!permissionDenied ? (
                       <>
                           <video ref={videoRef} className={`w-full h-full object-cover ${isSuccess ? 'opacity-20' : 'opacity-80'}`} muted playsInline />
                           <canvas ref={canvasRef} className="hidden" />
                           <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                               <div className="w-64 h-48 border-2 border-transparent relative">
                                   <div className={`absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 rounded-tl-xl transition-colors ${isSuccess ? 'border-emerald-400' : 'border-cyan-400'}`}></div>
                                   <div className={`absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 rounded-tr-xl transition-colors ${isSuccess ? 'border-emerald-400' : 'border-cyan-400'}`}></div>
                                   <div className={`absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 rounded-bl-xl transition-colors ${isSuccess ? 'border-emerald-400' : 'border-cyan-400'}`}></div>
                                   <div className={`absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 rounded-br-xl transition-colors ${isSuccess ? 'border-emerald-400' : 'border-cyan-400'}`}></div>
                                   {!isSuccess && <div className="absolute inset-x-0 h-0.5 bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.8)] top-0 animate-scan opacity-80"></div>}
                               </div>
                           </div>
                       </>
                   ) : (
                       <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center z-50 bg-gray-900">
                           <Lock size={40} className="text-red-500 mb-4" />
                           <h3 className="text-lg font-bold text-white mb-2">Cần quyền Camera</h3>
                           <button onClick={startScanning} className="px-6 py-2 bg-cyan-600 text-white rounded-full font-bold hover:bg-cyan-500 transition-colors">Cấp quyền</button>
                       </div>
                   )}
                </>
            ) : (
                <div className={`
                    absolute inset-0 flex flex-col items-center justify-center text-white p-4 text-center transition-all duration-500
                    ${isSuccess ? 'bg-emerald-600' : isReceiving ? 'bg-cyan-900' : 'bg-gradient-to-b from-gray-800 to-gray-900'}
                `}>
                    {isSuccess ? (
                        <div className="flex flex-col items-center animate-fade-in">
                            <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mb-4 shadow-xl border-4 border-white/30 animate-bounce">
                                <CheckCircle size={64} className="text-white" />
                            </div>
                            <h3 className="text-3xl font-black tracking-tight mb-2">QUÉT THÀNH CÔNG!</h3>
                            <p className="text-emerald-100 font-medium">Đang cập nhật thông tin...</p>
                        </div>
                    ) : isReceiving ? (
                        <div className="flex flex-col items-center animate-pulse">
                            <div className="relative mb-6">
                                <Loader2 size={80} className="text-cyan-400 animate-spin" />
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Sparkles size={32} className="text-white" />
                                </div>
                            </div>
                            <h3 className="text-2xl font-black text-cyan-200">ĐANG NHẬN DỮ LIỆU...</h3>
                            <p className="text-cyan-400 font-bold mt-2">Vui lòng giữ nguyên thẻ</p>
                        </div>
                    ) : (
                        <div className="animate-fade-in flex flex-col items-center">
                            <div className="p-8 bg-white/5 rounded-full mb-6 border border-white/10 shadow-inner">
                                <ScanBarcode size={80} className="text-cyan-400" />
                            </div>
                            <h3 className="text-2xl font-black mb-2 uppercase tracking-wide">Quét mã QR Code</h3>
                            <p className="text-base text-gray-400 mt-2 px-6">Đưa mã QR trên BHYT hoặc CCCD vào máy quét</p>
                        </div>
                    )}
                </div>
            )}

            {!isSuccess && !isReceiving && (
                <div className="absolute bottom-4 left-0 right-0 flex justify-center animate-fade-in">
                     <button 
                        onClick={onManualInput}
                        className="flex items-center gap-2 bg-white/10 backdrop-blur-md hover:bg-white/20 text-white px-5 py-2.5 rounded-full font-bold text-sm transition-all border border-white/20 shadow-lg"
                     >
                         <Keyboard size={18} /> Nhập thủ công
                     </button>
                </div>
            )}
        </div>
    );
};

export default ScannerView;
