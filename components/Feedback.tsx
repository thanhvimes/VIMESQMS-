import React, { useState } from 'react';
import { ArrowLeft, Frown, Meh, Smile, Heart, Send, Star, AlertCircle } from 'lucide-react';
import { generateFeedbackResponse } from '../services/geminiService';
import { apiSubmitFeedback } from '../services/apiService';

interface FeedbackProps {
  onBack: () => void;
}

const RATING_CONFIG = [
  { value: 1, icon: Frown, label: 'Rất không\nhài lòng', color: 'text-red-500',    fill: 'fill-red-100',    bg: 'bg-red-50 border-red-200' },
  { value: 2, icon: Frown, label: 'Không\nhài lòng',   color: 'text-orange-500', fill: 'fill-orange-100', bg: 'bg-orange-50 border-orange-200' },
  { value: 3, icon: Meh,   label: 'Bình\nthường',       color: 'text-yellow-500', fill: 'fill-yellow-100', bg: 'bg-yellow-50 border-yellow-200' },
  { value: 4, icon: Smile, label: 'Hài lòng',           color: 'text-green-500',  fill: 'fill-green-100',  bg: 'bg-green-50 border-green-200' },
  { value: 5, icon: Heart, label: 'Rất hài\nlòng',      color: 'text-pink-500',   fill: 'fill-pink-100',   bg: 'bg-pink-50 border-pink-200' },
];

const CATEGORIES = [
  { label: 'Thái độ nhân viên', emoji: '👨‍⚕️' },
  { label: 'Thời gian chờ đợi', emoji: '⏱️' },
  { label: 'Cơ sở vật chất',    emoji: '🏥' },
  { label: 'Quy trình khám',    emoji: '📋' },
  { label: 'Vệ sinh',           emoji: '🧹' },
  { label: 'Chi phí',           emoji: '💰' },
];

const Feedback: React.FC<FeedbackProps> = ({ onBack }) => {
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [aiResponse, setAiResponse] = useState('');
  const [loading, setLoading] = useState(false);

  const toggleCategory = (cat: string) => {
    setSelectedCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async () => {
    if (rating === 0) return;
    setLoading(true);
    await apiSubmitFeedback(rating, comment, selectedCategories);
    const response = await generateFeedbackResponse(rating, comment);
    setAiResponse(response);
    setSubmitted(true);
    setLoading(false);
  };

  // ── Màn hình cảm ơn ──────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className="flex flex-col h-full items-center justify-center p-8 text-center animate-fade-in max-w-2xl mx-auto">
        <Heart size={80} className="text-red-500 mb-6 animate-bounce" />
        <h2 className="text-3xl font-bold text-gray-800 mb-4">Chúng tôi đã ghi nhận!</h2>
        <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-100 mb-6 w-full relative">
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
            Phản hồi từ Bệnh viện
          </div>
          <p className="text-xl text-gray-700 italic">"{aiResponse}"</p>
        </div>
        <div className="flex items-center gap-2 mb-8">
          {[1, 2, 3, 4, 5].map(s => (
            <Star
              key={s}
              size={32}
              className={s <= rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'}
            />
          ))}
        </div>
        <button
          onClick={onBack}
          className="bg-primary text-white px-8 py-5 rounded-2xl text-2xl font-bold shadow-lg hover:bg-cyan-800 transition-colors w-full active:scale-95"
        >
          Trở về màn hình chính
        </button>
      </div>
    );
  }

  const currentRating = RATING_CONFIG.find(r => r.value === rating);

  // ── Form đánh giá ────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full p-6 max-w-4xl mx-auto w-full">
      <div className="flex items-center mb-6">
        <button onClick={onBack} className="p-3 bg-white rounded-full shadow hover:bg-gray-50 transition-colors mr-4">
          <ArrowLeft size={24} className="text-gray-700" />
        </button>
        <h2 className="text-3xl font-bold text-gray-800">Đánh giá chất lượng dịch vụ</h2>
      </div>

      <div className="flex-1 bg-white rounded-3xl shadow-xl p-8 overflow-y-auto custom-scrollbar space-y-8">

        {/* ── Rating ───────────────────────────────────────────────────── */}
        <div>
          <p className="text-xl text-gray-600 text-center mb-3 font-semibold">
            Bạn cảm thấy hài lòng với dịch vụ hôm nay không?
          </p>

          {rating === 0 && (
            <div className="flex items-center justify-center gap-2 text-amber-600 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 mb-4 text-sm font-bold animate-fade-in">
              <AlertCircle size={16} /> Vui lòng chọn mức đánh giá để tiếp tục
            </div>
          )}

          <div className="flex justify-center gap-3 mt-4 flex-wrap">
            {RATING_CONFIG.map(({ value, icon: Icon, label, color, fill, bg }) => (
              <button
                key={value}
                onClick={() => setRating(value)}
                className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all transform hover:scale-105 active:scale-95 min-w-[90px] ${
                  rating === value
                    ? `${bg} border-current shadow-lg scale-110`
                    : 'border-gray-100 bg-gray-50 hover:border-gray-200'
                }`}
              >
                <Icon
                  size={52}
                  className={rating === value ? `${color} ${fill}` : 'text-gray-300'}
                  strokeWidth={1.5}
                />
                <span className={`text-xs font-black text-center leading-tight whitespace-pre-line ${rating === value ? color : 'text-gray-400'}`}>
                  {label}
                </span>
              </button>
            ))}
          </div>

          {currentRating && (
            <div className={`mt-5 text-center font-black text-lg px-6 py-3 rounded-2xl border-2 ${currentRating.bg} ${currentRating.color} animate-fade-in`}>
              Bạn đã chọn: {currentRating.label.replace('\n', ' ')}
            </div>
          )}
        </div>

        {/* ── Danh mục + Góp ý — chỉ hiện sau khi chọn rating ─────────── */}
        {rating > 0 && (
          <div className="animate-fade-in space-y-6">
            <div>
              <p className="text-lg font-semibold text-gray-700 mb-4">
                Bạn muốn đánh giá về vấn đề gì?
              </p>
              <div className="flex flex-wrap gap-3">
                {CATEGORIES.map(({ label, emoji }) => (
                  <button
                    key={label}
                    onClick={() => toggleCategory(label)}
                    className={`flex items-center gap-2 px-5 py-3 rounded-xl border-2 text-base font-bold transition-all ${
                      selectedCategories.includes(label)
                        ? 'border-primary bg-sky-50 text-primary shadow-sm'
                        : 'border-gray-200 text-gray-600 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <span>{emoji}</span> {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-lg font-semibold text-gray-700 mb-3">
                Ý kiến đóng góp khác (nếu có)
              </p>
              <textarea
                className="w-full p-4 border-2 border-gray-200 rounded-xl text-lg focus:border-primary focus:ring-4 focus:ring-cyan-100 outline-none h-32 resize-none transition-all"
                placeholder="Nhập nội dung góp ý..."
                value={comment}
                onChange={e => setComment(e.target.value)}
              />
            </div>

            <button
              onClick={handleSubmit}
              disabled={loading || rating === 0}
              className="w-full bg-amber-500 text-white p-5 rounded-2xl text-xl font-bold shadow-lg hover:bg-amber-600 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed disabled:scale-100"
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