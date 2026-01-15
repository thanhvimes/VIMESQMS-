
import React, { useState, useEffect } from 'react';
import { Clock, MapPin, Phone, Info, ScanBarcode, ChevronRight } from 'lucide-react';
import { AdConfig, PatientData } from '../types';

interface ScreensaverProps {
  onWake: () => void;
  onIdentify: (data: PatientData) => void;
  adConfig: AdConfig;
  hospitalName: string;
  hotline: string;
}

const Screensaver: React.FC<ScreensaverProps> = ({ onWake, onIdentify, adConfig, hospitalName, hotline }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [time, setTime] = useState(new Date());
  const [tickerIndex, setTickerIndex] = useState(0);

  const slides = adConfig.slides.length > 0 ? adConfig.slides : [
      {
        id: 'default',
        title: "HỆ THỐNG KIOSK Y TẾ THÔNG MINH",
        subtitle: "Vui lòng đặt thẻ CCCD vào vùng quét để bắt đầu",
        image: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&q=80&w=2000",
        color: "from-blue-900/90 to-cyan-900/60"
      }
  ];

  const newsTicker = adConfig.newsTicker.length > 0 ? adConfig.newsTicker : [
    "Chào mừng quý khách đến với dịch vụ chăm sóc sức khỏe chất lượng cao.",
    "Giờ làm việc: Sáng từ 07:30 - 12:00 | Chiều từ 13:00 - 16:30 (Thứ 2 - Thứ 7)"
  ];

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const slideTimer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 7000);
    return () => clearInterval(slideTimer);
  }, [slides.length]);

  useEffect(() => {
    const tickerTimer = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % newsTicker.length);
    }, 5000);
    return () => clearInterval(tickerTimer);
  }, [newsTicker.length]);

  return (
    <div 
      className="fixed inset-0 z-[100] bg-black text-white cursor-none overflow-hidden animate-fade-in select-none outline-none"
      onClick={onWake}
    >
      {/* Background Slideshow */}
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          className={`absolute inset-0 transition-all duration-[2500ms] ease-in-out ${
            index === currentSlide ? 'opacity-100 scale-100' : 'opacity-0 scale-110'
          }`}
        >
          <img src={slide.image} alt={slide.title} className="w-full h-full object-cover" />
          <div className={`absolute inset-0 bg-gradient-to-b ${slide.color || 'from-gray-900/80 to-black/50'} mix-blend-multiply opacity-90`} />
        </div>
      ))}

      {/* Content Layer */}
      <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
        
        {/* Top Header Section */}
        <div className="p-8 md:p-12 flex justify-between items-start animate-slide-in-top">
            <div className="bg-white/10 backdrop-blur-xl px-8 py-4 rounded-[2rem] border border-white/20 shadow-2xl">
                <div className="text-6xl md:text-7xl font-black tracking-tighter tabular-nums leading-none">
                    {time.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                </div>
                <div className="text-xl font-bold text-cyan-300 mt-3 flex items-center gap-3">
                    <Clock size={24} />
                    {time.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </div>
            </div>
            <div className="flex flex-col items-end gap-2 bg-black/30 backdrop-blur-md p-6 rounded-3xl border border-white/10">
                <span className="text-gray-400 font-black text-xs uppercase tracking-widest">Đang hoạt động tại</span>
                <h2 className="text-2xl md:text-3xl font-black uppercase text-white tracking-tight text-right">{hospitalName}</h2>
            </div>
        </div>

        {/* Center Text Section */}
        <div className="flex-1 flex flex-col items-center justify-center text-center px-12 relative">
             {slides.map((slide, index) => (
               <div 
                 key={slide.id}
                 className={`transition-all duration-1000 absolute inset-0 flex flex-col items-center justify-center gap-10 px-12 md:px-24 ${
                   index === currentSlide 
                     ? 'opacity-100 translate-y-0' 
                     : 'opacity-0 translate-y-16 pointer-events-none'
                 }`}
               >
                  <div className="space-y-4">
                      <h1 className="text-5xl md:text-7xl font-black leading-[1.1] drop-shadow-[0_10px_30px_rgba(0,0,0,0.5)] uppercase tracking-tighter max-w-5xl mx-auto">
                          {slide.title}
                      </h1>
                      <div className="h-1.5 w-32 bg-cyan-400 mx-auto rounded-full shadow-lg shadow-cyan-500/40"></div>
                  </div>

                  <div className="flex flex-col items-center gap-8">
                      <div className="relative">
                          <div className="absolute inset-0 bg-cyan-500 rounded-full blur-3xl opacity-20 animate-pulse"></div>
                          <div className="p-10 md:p-12 bg-white/10 backdrop-blur-2xl rounded-full border-2 border-white/30 shadow-2xl relative z-10 animate-bounce-slow">
                              {/* Fix: removed md:size prop which is not supported by Lucide icons and used Tailwind classes for responsive sizing instead */}
                              <ScanBarcode size={100} className="text-white drop-shadow-xl md:w-[130px] md:h-[130px]" strokeWidth={1.5} />
                          </div>
                      </div>
                      <div className="space-y-3">
                          <p className="text-3xl md:text-4xl text-white font-black drop-shadow-lg tracking-tight px-4">
                              {slide.subtitle}
                          </p>
                          <div className="flex items-center justify-center gap-2 text-cyan-300 font-bold text-xl md:text-2xl animate-pulse">
                                Chạm màn hình hoặc Quét thẻ để bắt đầu <ChevronRight size={24}/>
                          </div>
                      </div>
                  </div>
               </div>
             ))}
        </div>

        {/* Bottom News Ticker Section */}
        <div className="bg-black/80 backdrop-blur-3xl border-t border-white/10 shadow-[0_-20px_50px_rgba(0,0,0,0.3)] animate-slide-in-bottom">
            <div className="flex items-stretch min-h-[110px] md:h-28">
                <div className="px-8 md:px-12 bg-primary/95 flex flex-col justify-center relative overflow-hidden shrink-0">
                    <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/10 rounded-full blur-xl"></div>
                    <p className="text-[10px] md:text-xs font-black text-cyan-200 uppercase tracking-widest mb-1 relative z-10">Liên hệ hỗ trợ</p>
                    {/* Fix: removed md:size prop which is not supported by Lucide icons and used Tailwind classes for responsive sizing instead */}
                    <p className="text-2xl md:text-3xl font-black flex items-center gap-2 relative z-10 text-white"><Phone size={24} className="md:w-7 md:h-7" strokeWidth={3}/> {hotline}</p>
                </div>
                <div className="flex-1 flex items-center px-6 md:px-12 bg-gradient-to-r from-black/0 to-black/30">
                    <div className="bg-cyan-500/20 p-3 md:p-4 rounded-2xl mr-4 md:mr-8 border border-cyan-500/30">
                        {/* Fix: removed md:size prop which is not supported by Lucide icons and used Tailwind classes for responsive sizing instead */}
                        <Info className="text-cyan-400 md:w-10 md:h-10" size={32} />
                    </div>
                    <div className="overflow-hidden relative h-16 md:h-20 flex-1 flex items-center">
                         <p 
                            key={tickerIndex} 
                            className="text-lg md:text-2xl font-bold text-gray-100 animate-fade-in-up absolute w-full leading-relaxed"
                         >
                            {newsTicker[tickerIndex]}
                         </p>
                    </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Screensaver;
