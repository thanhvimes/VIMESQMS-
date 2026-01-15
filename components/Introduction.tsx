
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Video, Loader2, Sparkles, AlertCircle, Building2, Users, Award, HeartPulse, Clock } from 'lucide-react';
import { generateHospitalIntroVideo } from '../services/videoService';

// Define a local interface for the expected AI Studio object structure
interface AIStudioClient {
  hasSelectedApiKey: () => Promise<boolean>;
  openSelectKey: () => Promise<void>;
}

interface IntroductionProps {
  onBack: () => void;
}

const DEFAULT_PROMPT = "Cinematic wide shot of a futuristic, clean, and bright hospital lobby. Patients using digital kiosks. Friendly doctors walking. Sunlight streaming through glass windows. High quality, professional, 4k resolution.";

const Introduction: React.FC<IntroductionProps> = ({ onBack }) => {
  const [loading, setLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);

  // Cleanup object URL on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const handleGenerateVideo = async () => {
    setError(null);
    setStatusText('Đang kiểm tra quyền truy cập...');
    
    // Cast window to any to access aistudio without type conflicts
    const aiStudio = (window as any).aistudio as AIStudioClient | undefined;

    try {
      // 1. Check for API Key (Required for Veo)
      // Only verify via aiStudio if it exists (Google AI Studio environment)
      // In local development, process.env.API_KEY is used directly.
      if (aiStudio && typeof aiStudio.hasSelectedApiKey === 'function') {
          const hasKey = await aiStudio.hasSelectedApiKey();
          if (!hasKey) {
            setStatusText('Vui lòng chọn API Key để tiếp tục...');
            await aiStudio.openSelectKey();
          }
      }

      setLoading(true);
      setStatusText('Đạo diễn AI đang lên kịch bản...');
      
      setStatusText('Đang tạo video giới thiệu bệnh viện (có thể mất 1-2 phút)...');

      const url = await generateHospitalIntroVideo(prompt);
      
      if (url) {
        setVideoUrl(url);
        setStatusText('');
      } else {
        setError('Không thể tạo video lúc này.');
      }
    } catch (err: any) {
      console.error(err);
      // Only handle aiStudio specific errors if aiStudio exists
      if (aiStudio && typeof aiStudio.openSelectKey === 'function' && err.message && err.message.includes("Requested entity was not found")) {
          // Handle race condition or invalid key by asking to select again
          try {
             await aiStudio.openSelectKey();
             setError('Đã cập nhật khóa. Vui lòng thử lại.');
          } catch (e) {
             setError('Có lỗi xảy ra khi xác thực.');
          }
      } else {
          setError('Có lỗi xảy ra trong quá trình tạo video. Vui lòng thử lại sau.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full p-6 max-w-7xl mx-auto w-full">
      <div className="flex items-center mb-6 shrink-0">
        <button onClick={onBack} className="p-3 bg-white rounded-full shadow hover:bg-gray-50 transition-colors mr-4">
          <ArrowLeft size={24} className="text-gray-700" />
        </button>
        <h2 className="text-3xl font-bold text-gray-800">Giới thiệu Bệnh viện</h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pb-8">
            
            {/* Left Column: Descriptive Text & Stats */}
            <div className="space-y-6 animate-fade-in">
                <div className="bg-white p-8 rounded-3xl shadow-lg border border-gray-100">
                    <div className="flex items-center gap-3 mb-4 text-primary">
                        <Building2 size={32} />
                        <h3 className="text-2xl font-bold">Lịch sử & Sứ mệnh</h3>
                    </div>
                    <p className="text-gray-600 leading-relaxed text-lg mb-4 text-justify">
                        Được thành lập từ năm 1995, Bệnh viện Đa khoa chúng tôi tự hào là đơn vị y tế hàng đầu, 
                        mang đến dịch vụ chăm sóc sức khỏe toàn diện với tiêu chuẩn quốc tế. Chúng tôi cam kết 
                        đồng hành cùng người bệnh trong suốt quá trình điều trị.
                    </p>
                    <p className="text-gray-600 leading-relaxed text-lg text-justify">
                        Với phương châm <span className="font-bold text-gray-800">"Tận tâm - Chuyên nghiệp - Hiệu quả"</span>, 
                        chúng tôi không ngừng đầu tư trang thiết bị hiện đại và đội ngũ y bác sĩ đầu ngành 
                        để phục vụ cộng đồng.
                    </p>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white p-6 rounded-2xl shadow-md border-l-4 border-blue-500 hover:shadow-lg transition-shadow">
                        <div className="text-gray-400 mb-2"><Users size={28}/></div>
                        <div className="text-3xl font-bold text-gray-800">500+</div>
                        <div className="text-sm text-gray-500 font-medium">Y Bác sĩ & Nhân viên</div>
                    </div>
                    <div className="bg-white p-6 rounded-2xl shadow-md border-l-4 border-emerald-500 hover:shadow-lg transition-shadow">
                         <div className="text-gray-400 mb-2"><HeartPulse size={28}/></div>
                        <div className="text-3xl font-bold text-gray-800">1M+</div>
                        <div className="text-sm text-gray-500 font-medium">Lượt khám mỗi năm</div>
                    </div>
                    <div className="bg-white p-6 rounded-2xl shadow-md border-l-4 border-amber-500 hover:shadow-lg transition-shadow">
                         <div className="text-gray-400 mb-2"><Clock size={28}/></div>
                        <div className="text-3xl font-bold text-gray-800">30</div>
                        <div className="text-sm text-gray-500 font-medium">Năm kinh nghiệm</div>
                    </div>
                    <div className="bg-white p-6 rounded-2xl shadow-md border-l-4 border-purple-500 hover:shadow-lg transition-shadow">
                         <div className="text-gray-400 mb-2"><Award size={28}/></div>
                        <div className="text-3xl font-bold text-gray-800">ISO</div>
                        <div className="text-sm text-gray-500 font-medium">15189:2012</div>
                    </div>
                </div>
            </div>

            {/* Right Column: AI Video Player */}
            <div className="bg-white rounded-3xl shadow-xl overflow-hidden flex flex-col p-6 border border-gray-100 h-fit sticky top-0 animate-fade-in delay-100">
                <div className="mb-4">
                    <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                        <Video size={24} className="text-fuchsia-600"/>
                        Video Giới thiệu (AI Generated)
                    </h3>
                    <p className="text-gray-500 text-sm mt-1">Sử dụng Google Veo để tạo video giới thiệu theo thời gian thực.</p>
                </div>
                
                <div className="flex-1 flex flex-col items-center justify-center min-h-[300px]">
                    {!videoUrl && !loading && (
                      <div className="w-full">
                         <div className="w-full text-left mb-6 bg-fuchsia-50/50 p-4 rounded-2xl border border-fuchsia-100">
                            <label className="block text-gray-700 font-bold mb-2 flex items-center gap-2 text-sm">
                                <Sparkles size={16} className="text-fuchsia-600"/> 
                                Tùy chỉnh nội dung video
                            </label>
                            <textarea 
                                className="w-full p-3 border border-gray-300 rounded-xl focus:border-fuchsia-500 focus:ring-4 focus:ring-fuchsia-100 outline-none transition-all resize-none text-gray-700 bg-white text-sm"
                                rows={3}
                                value={prompt}
                                onChange={(e) => setPrompt(e.target.value)}
                                placeholder="Nhập mô tả video bạn muốn tạo..."
                            />
                         </div>
                         
                         {error && (
                             <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-4 flex items-center justify-center gap-2 w-full text-sm">
                                 <AlertCircle size={16} />
                                 {error}
                             </div>
                         )}

                         <button 
                           onClick={handleGenerateVideo}
                           className="w-full bg-gradient-to-r from-fuchsia-600 to-pink-600 text-white py-3 rounded-xl text-lg font-bold shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2"
                         >
                           <Sparkles size={20} /> Tạo Video
                         </button>
                      </div>
                    )}

                    {loading && (
                      <div className="flex flex-col items-center py-10">
                        <div className="relative mb-6">
                            <div className="absolute inset-0 bg-fuchsia-200 rounded-full blur-xl opacity-50 animate-pulse"></div>
                            <Loader2 size={64} className="text-fuchsia-600 animate-spin relative z-10" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-800 mb-2">Đang xử lý...</h3>
                        <p className="text-gray-500 text-sm animate-pulse text-center max-w-xs">{statusText}</p>
                      </div>
                    )}

                    {videoUrl && (
                      <div className="w-full flex flex-col items-center">
                        <div className="w-full bg-black rounded-xl shadow-lg overflow-hidden aspect-video relative group mb-4">
                            <video 
                                src={videoUrl} 
                                controls 
                                autoPlay 
                                className="w-full h-full object-contain"
                            />
                        </div>
                        <div className="flex gap-3 w-full">
                            <button 
                              onClick={() => setVideoUrl(null)}
                              className="flex-1 py-2 rounded-lg border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 transition-colors text-sm"
                            >
                               Tạo mới
                            </button>
                            <a 
                                href={videoUrl} 
                                download="medikiosk-intro.mp4"
                                className="flex-1 py-2 rounded-lg bg-primary text-white font-semibold hover:bg-cyan-800 transition-colors shadow-sm text-center text-sm flex items-center justify-center"
                            >
                                Tải về
                            </a>
                        </div>
                      </div>
                    )}
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Introduction;
