
import React, { useState } from 'react';
import { BrainCircuit, Sparkles, Activity } from 'lucide-react';
import { MedicalRecord } from '../../types';
import { explainMedicalRecord } from '../../services/geminiService';

interface Props {
  record: MedicalRecord;
}

const HistoryAI: React.FC<Props> = ({ record }) => {
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);

  const handleAiExplain = async () => {
    if (!record) return;
    setLoadingAI(true);
    const explanation = await explainMedicalRecord(record);
    setAiExplanation(explanation);
    setLoadingAI(false);
  };

  return (
    <div className="flex flex-col items-center justify-center h-full animate-fade-in">
         {!aiExplanation ? (
             <div className="text-center max-w-lg">
                 <div className="w-24 h-24 bg-gradient-to-br from-violet-500 to-fuchsia-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl shadow-fuchsia-200">
                     <BrainCircuit size={48} className="text-white"/>
                 </div>
                 <h3 className="text-2xl font-bold text-gray-800 mb-2">Trợ lý Y tế AI</h3>
                 <p className="text-gray-500 mb-8">
                     Hệ thống AI sẽ phân tích toàn bộ hồ sơ khám, kết quả xét nghiệm và chẩn đoán của bác sĩ để giải thích cho bạn bằng ngôn ngữ dễ hiểu nhất.
                 </p>
                 <button 
                    onClick={handleAiExplain}
                    disabled={loadingAI}
                    className="bg-gray-900 text-white px-8 py-4 rounded-xl font-bold shadow-lg hover:shadow-xl hover:scale-105 transition-all flex items-center gap-3 mx-auto disabled:opacity-70 disabled:scale-100"
                 >
                    {loadingAI ? <span className="animate-spin"><Activity/></span> : <Sparkles />}
                    {loadingAI ? 'Đang phân tích dữ liệu...' : 'Bắt đầu phân tích'}
                 </button>
             </div>
         ) : (
             <div className="w-full max-w-3xl bg-white p-8 rounded-3xl shadow-xl border border-gray-100 relative overflow-hidden">
                 <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-violet-500 to-fuchsia-500"></div>
                 <div className="flex items-center gap-3 mb-6">
                     <Sparkles className="text-fuchsia-500" size={32} />
                     <h3 className="text-2xl font-bold text-gray-800">Phân tích hồ sơ sức khỏe</h3>
                 </div>
                 <div className="prose prose-lg text-gray-700 leading-relaxed whitespace-pre-line">
                     {aiExplanation}
                 </div>
                 <div className="mt-8 flex justify-center">
                     <button 
                        onClick={() => setAiExplanation(null)}
                        className="text-gray-500 hover:text-gray-700 underline text-sm"
                     >
                         Phân tích lại
                     </button>
                 </div>
             </div>
         )}
    </div>
  );
};

export default HistoryAI;
