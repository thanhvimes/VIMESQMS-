
import React from 'react';
import { Heart, Thermometer, Activity, Scale, Wind, FileText } from 'lucide-react';
import { MedicalRecord } from '../../types';

interface Props {
  record: MedicalRecord;
}

const HistoryOverview: React.FC<Props> = ({ record }) => {
  return (
    <div className="space-y-6 animate-fade-in">
        {/* Vitals Dashboard */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-2">
                <span className="text-xs text-gray-500 uppercase font-bold flex items-center gap-1"><Heart size={12} className="text-red-500"/> Mạch</span>
                <span className="text-2xl font-bold text-gray-800">{record.vitals.pulse || '--'}</span>
                <span className="text-xs text-gray-400">lần/phút</span>
            </div>
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-2">
                <span className="text-xs text-gray-500 uppercase font-bold flex items-center gap-1"><Thermometer size={12} className="text-orange-500"/> Nhiệt độ</span>
                <span className="text-2xl font-bold text-gray-800">{record.vitals.temperature || '--'}°C</span>
            </div>
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-2 col-span-2 md:col-span-1">
                <span className="text-xs text-gray-500 uppercase font-bold flex items-center gap-1"><Activity size={12} className="text-purple-500"/> Huyết áp</span>
                <span className="text-2xl font-bold text-gray-800">{record.vitals.bloodPressure || '--'}</span>
                <span className="text-xs text-gray-400">mmHg</span>
            </div>
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-2">
                <span className="text-xs text-gray-500 uppercase font-bold flex items-center gap-1"><Scale size={12} className="text-blue-500"/> Cân nặng</span>
                <span className="text-2xl font-bold text-gray-800">{record.vitals.weight || '--'}</span>
                <span className="text-xs text-gray-400">kg</span>
            </div>
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col items-center justify-center gap-2">
                <span className="text-xs text-gray-500 uppercase font-bold flex items-center gap-1"><Wind size={12} className="text-cyan-500"/> SpO2</span>
                <span className="text-2xl font-bold text-gray-800">{record.vitals.spo2 || '--'}%</span>
            </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-full">
                <h4 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <FileText className="text-primary" /> Thông tin lâm sàng
                </h4>
                <div className="space-y-4">
                    <div>
                        <p className="text-sm text-gray-500">Lý do khám</p>
                        <p className="font-medium text-gray-800">{record.reason}</p>
                    </div>
                    <div className="border-t pt-3">
                        <p className="text-sm text-gray-500">Tiền sử bệnh</p>
                        <p className="font-medium text-gray-800">Chưa ghi nhận tiền sử dị ứng thuốc.</p>
                    </div>
                </div>
            </div>
            
            <div className="bg-red-50 p-6 rounded-2xl shadow-sm border border-red-100 h-full">
                <h4 className="text-lg font-bold text-red-700 mb-4 flex items-center gap-2">
                    <Activity className="text-red-600" /> Chẩn đoán & Kết luận
                </h4>
                <div className="space-y-4">
                    <div>
                        <p className="text-sm text-red-400 font-bold">Chẩn đoán xác định</p>
                        <p className="font-bold text-xl text-red-800">{record.diagnosis}</p>
                    </div>
                    {record.icd10 && (
                        <div>
                            <p className="text-sm text-red-400 font-bold">Mã ICD-10</p>
                            <span className="bg-white px-3 py-1 rounded border border-red-200 text-red-700 font-mono font-bold">
                                {record.icd10}
                            </span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    </div>
  );
};

export default HistoryOverview;
