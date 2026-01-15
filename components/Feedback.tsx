import React, { useState } from 'react';
import { ArrowLeft, Frown, Meh, Smile, Heart, ThumbsUp, Send } from 'lucide-react';
import { generateFeedbackResponse } from '../services/geminiService';
import { apiSubmitFeedback } from '../services/apiService';

interface FeedbackProps {
  onBack: () => void;
}

const Feedback: React.FC<FeedbackProps> = ({ onBack }) => {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [aiResponse, setAiResponse] = useState('');
  const [loading, setLoading] = useState(false);

  const categories = [
    'Thái độ nhân viên',
    'Thời gian chờ đợi',
    'Cơ sở vật chất',
    'Quy trình khám',
    'Vệ sinh',
    'Chi phí'
  ];

  const toggleCategory = (cat: string) => {
    if (selectedCategories.includes(cat)) {
      setSelectedCategories(selectedCategories.filter(c => c !== cat));
    } else {
      setSelectedCategories([...selectedCategories, cat]);
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    
    // 1. Submit to Backend
    await apiSubmitFeedback(rating, comment, selectedCategories);
    
    // 2. Generate AI response based on sentiment (Client side AI)
    const response = await generateFeedbackResponse(rating, comment);
    
    setAiResponse(response);
    setSubmitted(true);
    setLoading(false);
  };

  if (submitted) {
    return (
      <div className="flex flex-col h-full items-center justify-center p-8 text-center animate-fade-in max-w-2xl mx-auto">
        <Heart size={80} className="text-red-500 mb-6 animate-bounce" />
        <h2 className="text-3xl font-bold text-gray-800 mb-4">Chúng tôi đã ghi nhận!</h2>
        <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-100 mb-8 w-full relative">
             <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                 Phản hồi từ Bệnh viện
             </div>
            <p className="text-xl text-gray-700 italic">"{aiResponse}"</p>
        </div>
        <button 
          onClick={onBack}
          className="bg-primary text-white px-8 py-4 rounded-xl text-xl font-semibold shadow-lg hover:bg-cyan-800 transition-colors w-full"
        >
          Trở về màn hình chính
        </button>
      </div>
    );
  }

  const getEmojiColor = (index: number) => {
      if (rating === 0) return 'text-gray-300';
      if (rating === index) {
          if (index <= 2) return 'text-red-500 fill-red-100';
          if (index === 3) return 'text-yellow-500 fill-yellow-100';
          return 'text-green-500 fill-green-100';
      }
      return 'text-gray-300';
  };

  return (
    <div className="flex flex-col h-full p-6 max-w-4xl mx-auto w-full">
      <div className="flex items-center mb-6">
        <button onClick={onBack} className="p-3 bg-white rounded-full shadow hover:bg-gray-50 transition-colors mr-4">
          <ArrowLeft size={24} className="text-gray-700" />
        </button>
        <h2 className="text-3xl font-bold text-gray-800">Đánh giá chất lượng dịch vụ</h2>
      </div>

      <div className="flex-1 bg-white rounded-3xl shadow-xl p-8 overflow-y-auto">
        <p className="text-xl text-gray-600 text-center mb-8">Bạn cảm thấy hài lòng với dịch vụ hôm nay không?</p>
        
        {/* Rating Stars/Emojis */}
        <div className="flex justify-center gap-6 mb-12">
           {[1, 2, 3, 4, 5].map((star) => (
             <button 
                key={star} 
                onClick={() => setRating(star)}
                className="transform transition-transform hover:scale-110 focus:outline-none"
             >
                {star === 1 && <Frown size={64} className={`${getEmojiColor(1)}`} strokeWidth={1.5} />}
                {star === 2 && <Frown size={64} className={`${getEmojiColor(2)}`} strokeWidth={1.5} />}
                {star === 3 && <Meh size={64} className={`${getEmojiColor(3)}`} strokeWidth={1.5} />}
                {star === 4 && <Smile size={64} className={`${getEmojiColor(4)}`} strokeWidth={1.5} />}
                {star === 5 && <Heart size={64} className={`${getEmojiColor(5)}`} strokeWidth={1.5} />}
                <p className={`text-center mt-2 font-medium ${rating === star ? 'text-gray-800' : 'text-gray-300'}`}>
                    {star === 1 ? 'Rất tệ' : star === 3 ? 'Bình thường' : star === 5 ? 'Tuyệt vời' : ''}
                </p>
             </button>
           ))}
        </div>

        {rating > 0 && (
            <div className="animate-fade-in space-y-8">
                <div>
                    <p className="text-lg font-semibold text-gray-700 mb-4">Bạn muốn đánh giá về vấn đề gì?</p>
                    <div className="flex flex-wrap gap-3">
                        {categories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => toggleCategory(cat)}
                                className={`px-5 py-3 rounded-xl border-2 text-lg transition-all ${selectedCategories.includes(cat) ? 'border-primary bg-sky-50 text-primary font-bold' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <p className="text-lg font-semibold text-gray-700 mb-4">Ý kiến đóng góp khác (nếu có)</p>
                    <textarea 
                        className="w-full p-4 border-2 border-gray-200 rounded-xl text-lg focus:border-primary focus:ring-4 focus:ring-cyan-100 outline-none h-32 resize-none"
                        placeholder="Nhập nội dung góp ý..."
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                    />
                </div>

                <button 
                    onClick={handleSubmit}
                    disabled={loading}
                    className="w-full bg-amber-500 text-white p-5 rounded-2xl text-xl font-bold shadow-lg hover:bg-amber-600 transition-all flex items-center justify-center gap-3 active:scale-95"
                >
                    {loading ? 'Đang gửi...' : <><Send /> Gửi đánh giá</>}
                </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default Feedback;