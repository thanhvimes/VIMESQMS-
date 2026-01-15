import React, { useState, useEffect } from 'react';
import { ArrowLeft, Search, Filter, Stethoscope, Pill } from 'lucide-react';
import { apiGetServices } from '../services/apiService';
import { ServiceType, ServiceItem } from '../types';

interface CatalogProps {
  onBack: () => void;
}

const Catalog: React.FC<CatalogProps> = ({ onBack }) => {
  const [filterType, setFilterType] = useState<ServiceType | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadServices = async () => {
        const data = await apiGetServices();
        setServices(data);
        setLoading(false);
    };
    loadServices();
  }, []);

  const filteredItems = services.filter(item => {
    const matchType = filterType === 'ALL' || item.type === filterType;
    const matchSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchType && matchSearch;
  });

  return (
    <div className="flex flex-col h-full p-6 max-w-6xl mx-auto w-full">
      <div className="flex items-center mb-6">
        <button onClick={onBack} className="p-3 bg-white rounded-full shadow hover:bg-gray-50 transition-colors mr-4">
          <ArrowLeft size={24} className="text-gray-700" />
        </button>
        <h2 className="text-3xl font-bold text-gray-800">Danh mục Dịch vụ & Giá</h2>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        {/* Filter Buttons */}
        <div className="flex bg-gray-200 p-1 rounded-xl shrink-0">
            <button 
                onClick={() => setFilterType('ALL')}
                className={`px-6 py-3 rounded-lg font-medium transition-all ${filterType === 'ALL' ? 'bg-white shadow text-primary' : 'text-gray-600 hover:text-gray-800'}`}
            >
                Tất cả
            </button>
            <button 
                onClick={() => setFilterType(ServiceType.TECHNICAL)}
                className={`px-6 py-3 rounded-lg font-medium transition-all flex items-center gap-2 ${filterType === ServiceType.TECHNICAL ? 'bg-white shadow text-blue-600' : 'text-gray-600 hover:text-gray-800'}`}
            >
               <Stethoscope size={18} /> Dịch vụ KT
            </button>
            <button 
                onClick={() => setFilterType(ServiceType.MEDICINE)}
                className={`px-6 py-3 rounded-lg font-medium transition-all flex items-center gap-2 ${filterType === ServiceType.MEDICINE ? 'bg-white shadow text-emerald-600' : 'text-gray-600 hover:text-gray-800'}`}
            >
               <Pill size={18} /> Thuốc
            </button>
        </div>

        {/* Search */}
        <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input 
                type="text"
                placeholder="Tìm tên dịch vụ, thuốc..."
                className="w-full h-full py-3 pl-12 pr-4 text-lg border-none rounded-xl bg-white shadow-sm focus:ring-2 focus:ring-primary outline-none"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
            />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-white rounded-3xl shadow-xl">
        {loading ? (
             <div className="p-10 text-center text-gray-500">Đang tải dữ liệu...</div>
        ) : (
            <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr>
                        <th className="p-5 font-semibold text-gray-600 border-b">Tên dịch vụ / Thuốc</th>
                        <th className="p-5 font-semibold text-gray-600 border-b w-32">Đơn vị</th>
                        <th className="p-5 font-semibold text-gray-600 border-b w-40 text-right">Giá (VNĐ)</th>
                    </tr>
                </thead>
                <tbody>
                    {filteredItems.length > 0 ? (
                        filteredItems.map((item) => (
                            <tr key={item.id} className="border-b last:border-0 hover:bg-sky-50 transition-colors">
                                <td className="p-5">
                                    <div className="font-semibold text-lg text-gray-800">{item.name}</div>
                                    <div className="text-sm text-gray-500 mt-1">Mã: {item.id} {item.description && `• ${item.description}`}</div>
                                </td>
                                <td className="p-5 text-gray-600">{item.unit}</td>
                                <td className="p-5 text-right font-bold text-primary text-lg">
                                    {item.price.toLocaleString('vi-VN')}
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td colSpan={3} className="p-10 text-center text-gray-500 text-lg">
                                Không tìm thấy kết quả nào.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        )}
      </div>
    </div>
  );
};

export default Catalog;