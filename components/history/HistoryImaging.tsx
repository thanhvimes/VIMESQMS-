
import React from 'react';
import { ImageIcon } from 'lucide-react';
import { MedicalRecord } from '../../types';

interface Props {
  record: MedicalRecord;
}

const HistoryImaging: React.FC<Props> = ({ record }) => {
  return (
    <div className="space-y-6 animate-fade-in">
        {record.imagingResults.length > 0 ? (
            record.imagingResults.map((img, idx) => (
                <div key={idx} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-6">
                    <div className="flex-1 space-y-4">
                        <h4 className="text-xl font-bold text-gray-800 text-primary">{img.name}</h4>
                        <div>
                            <p className="font-bold text-gray-700 mb-1">Mô tả hình ảnh:</p>
                            <p className="text-gray-600 leading-relaxed text-justify">{img.description}</p>
                        </div>
                        <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                            <p className="font-bold text-blue-800 mb-1">Kết luận:</p>
                            <p className="text-blue-900 font-medium">{img.conclusion}</p>
                        </div>
                    </div>
                    {img.imageUrl && (
                        <div className="w-full md:w-1/3 bg-black rounded-xl overflow-hidden shadow-lg border border-gray-700 relative group cursor-pointer">
                            <img src={img.imageUrl} alt="X-Ray" className="w-full h-full object-contain" />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="text-white border border-white px-4 py-2 rounded-lg">Xem chi tiết</span>
                            </div>
                        </div>
                    )}
                </div>
            ))
        ) : (
             <div className="flex flex-col items-center justify-center p-12 bg-white rounded-2xl border border-dashed border-gray-300">
                 <ImageIcon size={48} className="text-gray-300 mb-4"/>
                 <p className="text-gray-500">Không có chỉ định chẩn đoán hình ảnh trong lần khám này.</p>
             </div>
        )}
    </div>
  );
};

export default HistoryImaging;
