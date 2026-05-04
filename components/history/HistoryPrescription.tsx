
import React from 'react';
import { MedicalRecord } from '../../types';

interface Props {
    record: MedicalRecord;
}

const HistoryPrescription: React.FC<Props> = ({ record }) => {
    return (
        <div className="space-y-6 animate-fade-in">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-emerald-50 text-emerald-800 text-sm uppercase">
                        <tr>
                            <th className="p-4 border-b border-emerald-100">STT</th>
                            <th className="p-4 border-b border-emerald-100">Tên thuốc / Hàm lượng</th>
                            <th className="p-4 border-b border-emerald-100 text-center">ĐVT</th>
                            <th className="p-4 border-b border-emerald-100 text-center">Số lượng</th>
                            <th className="p-4 border-b border-emerald-100">Cách dùng</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {record.prescription.length > 0 ? record.prescription.map((item, index) => (
                            <tr key={index} className="hover:bg-gray-50 transition-colors">
                                <td className="p-4 text-gray-500 font-mono">{index + 1}</td>
                                <td className="p-4 font-bold text-gray-800 text-lg">
                                    {item.drug_name}
                                </td>
                                <td className="p-4 text-center text-gray-600">{item.unit}</td>
                                <td className="p-4 text-center font-bold text-primary text-xl">
                                    {item.quantity}
                                </td>
                                <td className="p-4">
                                    <div className="bg-yellow-50 text-yellow-800 px-3 py-2 rounded-lg border border-yellow-100 inline-block text-sm font-medium">
                                        {item.dosage}
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1 italic">{item.instruction}</p>
                                </td>
                            </tr>
                        )) : <tr><td colSpan={5} className="p-6 text-center text-gray-500">Không có đơn thuốc</td></tr>}
                    </tbody>
                </table>
            </div>
            <div className="flex justify-end mt-4">
                <p className="text-gray-500 text-sm italic">Thuốc được cấp tại Nhà thuốc Bệnh viện (Tầng 1)</p>
            </div>
        </div>
    );
};

export default HistoryPrescription;
