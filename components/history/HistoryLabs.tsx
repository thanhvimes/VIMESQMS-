
import React from 'react';
import { MedicalRecord } from '../../types';

interface Props {
    record: MedicalRecord;
}

const HistoryLabs: React.FC<Props> = ({ record }) => {
    return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden animate-fade-in">
            <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 text-gray-500 text-sm uppercase">
                    <tr>
                        <th className="p-4 border-b">Tên xét nghiệm</th>
                        <th className="p-4 border-b text-center">Kết quả</th>
                        <th className="p-4 border-b text-center">Đơn vị</th>
                        <th className="p-4 border-b text-center">Tham chiếu</th>
                        <th className="p-4 border-b text-center">Đánh giá</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {record.labResults.length > 0 ? record.labResults.map((lab, index) => (
                        <tr key={index} className="hover:bg-gray-50 transition-colors">
                            <td className="p-4 font-medium text-gray-800">
                                <span className="text-xs text-gray-400 block mb-1">{lab.category}</span>
                                {lab.name}
                            </td>
                            <td className={`p-4 text-center font-bold text-lg ${lab.is_abnormal ? 'text-red-600' : 'text-gray-800'}`}>
                                {lab.value}
                            </td>
                            <td className="p-4 text-center text-gray-500">{lab.unit}</td>
                            <td className="p-4 text-center text-gray-500 text-sm">{lab.reference_range}</td>
                            <td className="p-4 text-center">
                                {lab.is_abnormal ? (
                                    <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold">Bất thường</span>
                                ) : (
                                    <span className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold">Bình thường</span>
                                )}
                            </td>
                        </tr>
                    )) : <tr><td colSpan={5} className="p-6 text-center text-gray-500">Chưa có kết quả xét nghiệm</td></tr>}
                </tbody>
            </table>
        </div>
    );
};

export default HistoryLabs;
