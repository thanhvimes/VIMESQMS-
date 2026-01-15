
import React, { useState, useEffect } from 'react';
import { LayoutGrid, UserPlus, FileText, ClipboardList, Star, Video, GitBranch, CheckCircle, Activity, Wallet, MapPin, Hash, Server, Map, ListChecks, Loader2 } from 'lucide-react';
import { AppSettings, Department, Area, Room } from '../../types';
import { apiGetDepartments, apiGetAreas, apiGetRooms } from '../../services/apiService';

interface KioskTabProps {
    settings: AppSettings;
    onUpdate: (settings: AppSettings) => void;
    onPreviewScreensaver?: () => void;
}

const KioskTab: React.FC<KioskTabProps> = ({ settings, onUpdate, onPreviewScreensaver }) => {
    // State danh mục động
    const [departments, setDepartments] = useState<Department[]>([]);
    const [areas, setAreas] = useState<Area[]>([]);
    const [rooms, setRooms] = useState<Room[]>([]);

    // State Loading
    const [isLoadingDepts, setIsLoadingDepts] = useState(false);
    const [isLoadingAreas, setIsLoadingAreas] = useState(false);
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);

    const [enableRoomFilter, setEnableRoomFilter] = useState(false);

    // Tải Khoa và Khu vực khi mount
    useEffect(() => {
        const loadInitialData = async () => {
            setIsLoadingDepts(true);
            setIsLoadingAreas(true);
            try {
                const [deptsData, areasData] = await Promise.all([
                    apiGetDepartments(),
                    apiGetAreas()
                ]);
                setDepartments(deptsData);
                setAreas(areasData);
            } catch (e) {
                console.error("Failed to load kiosk categories", e);
            } finally {
                setIsLoadingDepts(false);
                setIsLoadingAreas(false);
            }
        };
        loadInitialData();
    }, []);

    // Tải danh sách phòng khi areaCode thay đổi
    useEffect(() => {
        if (settings.areaCode) {
            const loadRooms = async () => {
                setIsLoadingRooms(true);
                try {
                    const roomsData = await apiGetRooms(settings.areaCode!);
                    setRooms(roomsData);
                } catch (e) {
                    console.error("Failed to load rooms", e);
                } finally {
                    setIsLoadingRooms(false);
                }
            };
            loadRooms();
        } else {
            setRooms([]);
        }
    }, [settings.areaCode]);

    // Khởi tạo trạng thái bộ lọc phòng dựa trên settings hiện tại
    useEffect(() => {
        if (settings.selectedRooms && settings.selectedRooms.length > 0) {
            setEnableRoomFilter(true);
        }
    }, [settings.selectedRooms]);

    const toggleModule = (key: keyof AppSettings['enabledModules']) => {
        onUpdate({
            ...settings,
            enabledModules: {
                ...settings.enabledModules,
                [key]: !settings.enabledModules[key]
            }
        });
    };

    const handleToggleRoom = (roomCode: string) => {
        const currentSelected = settings.selectedRooms || [];
        let newSelected: string[];

        if (currentSelected.includes(roomCode)) {
            newSelected = currentSelected.filter(c => c !== roomCode);
        } else {
            newSelected = [...currentSelected, roomCode];
        }

        onUpdate({ ...settings, selectedRooms: newSelected });
    };

    const toggleRoomFilter = () => {
        const newState = !enableRoomFilter;
        setEnableRoomFilter(newState);
        if (!newState) {
            onUpdate({ ...settings, selectedRooms: [] });
        }
    };

    return (
        <div className="space-y-6 animate-fade-in max-w-3xl mx-auto">

            {/* --- PHẦN 1: TÙY CHỈNH MENU --- */}
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                <h5 className="font-bold text-gray-800 text-xl mb-4 flex items-center gap-2">
                    <LayoutGrid className="text-purple-600" /> Tùy chỉnh Menu Trang chủ
                </h5>
                <p className="text-sm text-gray-500 mb-6">Bật/tắt các module chức năng hiển thị trên màn hình chính.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-purple-200 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="bg-white p-2.5 rounded-lg text-blue-600 shadow-sm"><UserPlus size={20} /></div>
                            <div>
                                <p className="font-bold text-gray-800">Chức năng chính</p>
                                <p className="text-xs text-gray-500">Đăng ký/Lấy số</p>
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer" checked={settings.enabledModules?.register} onChange={() => toggleModule('register')} />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-purple-200 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="bg-white p-2.5 rounded-lg text-emerald-600 shadow-sm"><FileText size={20} /></div>
                            <div>
                                <p className="font-bold text-gray-800">Thanh toán viện phí</p>
                                <p className="text-xs text-gray-500">Thanh toán viện phí QR Code</p>
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer" checked={settings.enabledModules?.payment} onChange={() => toggleModule('payment')} />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-purple-200 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="bg-white p-2.5 rounded-lg text-emerald-600 shadow-sm"><FileText size={20} /></div>
                            <div>
                                <p className="font-bold text-gray-800">Tra cứu hồ sơ</p>
                                <p className="text-xs text-gray-500">Kết quả & Đơn thuốc</p>
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer" checked={settings.enabledModules?.history} onChange={() => toggleModule('history')} />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-purple-200 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="bg-white p-2.5 rounded-lg text-violet-600 shadow-sm"><ClipboardList size={20} /></div>
                            <div>
                                <p className="font-bold text-gray-800">Danh mục dịch vụ</p>
                                <p className="text-xs text-gray-500">Bảng giá niêm yết</p>
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer" checked={settings.enabledModules?.catalog} onChange={() => toggleModule('catalog')} />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-purple-200 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="bg-white p-2.5 rounded-lg text-amber-500 shadow-sm"><Star size={20} /></div>
                            <div>
                                <p className="font-bold text-gray-800">Đánh giá hài lòng</p>
                                <p className="text-xs text-gray-500">Khảo sát ý kiến</p>
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer" checked={settings.enabledModules?.feedback} onChange={() => toggleModule('feedback')} />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                        </label>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-purple-200 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="bg-white p-2.5 rounded-lg text-fuchsia-500 shadow-sm"><Video size={20} /></div>
                            <div>
                                <p className="font-bold text-gray-800">Giới thiệu</p>
                                <p className="text-xs text-gray-500">Video & Thông tin</p>
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input type="checkbox" className="sr-only peer" checked={settings.enabledModules?.intro} onChange={() => toggleModule('intro')} />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                        </label>
                    </div>
                </div>
            </div>

            {/* --- PHẦN 2: QUY TRÌNH --- */}
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                <h5 className="font-bold text-gray-800 text-xl mb-4 flex items-center gap-2">
                    <GitBranch className="text-indigo-600" /> Quy trình Đăng ký
                </h5>
                <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="flex items-center gap-3">
                            <div className="bg-white p-2.5 rounded-lg text-indigo-600 shadow-sm"><CheckCircle size={20} /></div>
                            <div>
                                <p className="font-bold text-gray-800">Cho phép chọn Chuyên khoa</p>
                                <p className="text-xs text-gray-500">Bệnh nhân tự chọn khoa khám khi đăng ký</p>
                            </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={settings.enableDepartmentSelection}
                                onChange={() => onUpdate({ ...settings, enableDepartmentSelection: !settings.enableDepartmentSelection })}
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                    </div>

                    {/* NEW: Multi-Specialty Selection Option */}
                    {settings.enableDepartmentSelection && (
                        <div className="flex items-center justify-between p-4 bg-cyan-50/50 rounded-xl border border-cyan-200 ml-8 animate-fade-in">
                            <div className="flex items-center gap-3">
                                <div className="bg-white p-2.5 rounded-lg text-cyan-600 shadow-sm"><ListChecks size={20} /></div>
                                <div>
                                    <p className="font-bold text-gray-800">Chọn nhiều chuyên khoa</p>
                                    <p className="text-xs text-gray-500">Cho phép bệnh nhân chọn nhiều chuyên khoa cùng lúc</p>
                                </div>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={settings.enableMultiSpecialtySelection}
                                    onChange={() => onUpdate({ ...settings, enableMultiSpecialtySelection: !settings.enableMultiSpecialtySelection })}
                                />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-600"></div>
                            </label>
                        </div>
                    )}
                </div>
            </div>

            {/* --- PHẦN 3: LOẠI HÌNH KIOSK --- */}
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
                <h5 className="font-bold text-gray-800 text-xl mb-6 flex items-center gap-2">
                    <Activity className="text-blue-600" /> Loại hình Kiosk
                </h5>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <button
                        onClick={() => onUpdate({ ...settings, kioskType: 'REGISTRATION' })}
                        className={`p-6 rounded-2xl border-2 flex flex-col items-center justify-center gap-3 transition-all ${settings.kioskType === 'REGISTRATION' ? 'border-primary bg-cyan-50 text-primary ring-2 ring-primary ring-offset-2' : 'border-gray-100 hover:bg-gray-50 hover:border-gray-300'}`}
                    >
                        <div className={`p-4 rounded-full shadow-sm ${settings.kioskType === 'REGISTRATION' ? 'bg-white text-primary' : 'bg-gray-100 text-gray-400'}`}>
                            <UserPlus size={28} />
                        </div>
                        <div className="text-center">
                            <span className="block font-bold text-lg leading-tight">Lấy số Khám</span>
                            <span className="text-[10px] opacity-70">Sảnh đón tiếp</span>
                        </div>
                    </button>

                    <button
                        onClick={() => onUpdate({ ...settings, kioskType: 'EXECUTION' })}
                        className={`p-6 rounded-2xl border-2 flex flex-col items-center justify-center gap-3 transition-all ${settings.kioskType === 'EXECUTION' ? 'border-primary bg-cyan-50 text-primary ring-2 ring-primary ring-offset-2' : 'border-gray-100 hover:bg-gray-50 hover:border-gray-300'}`}
                    >
                        <div className={`p-4 rounded-full shadow-sm ${settings.kioskType === 'EXECUTION' ? 'bg-white text-primary' : 'bg-gray-100 text-gray-400'}`}>
                            <Activity size={28} />
                        </div>
                        <div className="text-center">
                            <span className="block font-bold text-lg leading-tight">Lấy số CLS</span>
                            <span className="text-[10px] opacity-70">Khu Xét nghiệm</span>
                        </div>
                    </button>

                    <button
                        onClick={() => onUpdate({ ...settings, kioskType: 'PAYMENT' })}
                        className={`p-6 rounded-2xl border-2 flex flex-col items-center justify-center gap-3 transition-all ${settings.kioskType === 'PAYMENT' ? 'border-primary bg-cyan-50 text-primary ring-2 ring-primary ring-offset-2' : 'border-gray-100 hover:bg-gray-50 hover:border-gray-300'}`}
                    >
                        <div className={`p-4 rounded-full shadow-sm ${settings.kioskType === 'PAYMENT' ? 'bg-white text-primary' : 'bg-gray-100 text-gray-400'}`}>
                            <Wallet size={28} />
                        </div>
                        <div className="text-center">
                            <span className="block font-bold text-lg leading-tight">Thanh toán</span>
                            <span className="text-[10px] opacity-70">Quầy Thu ngân</span>
                        </div>
                    </button>

                    <button
                        onClick={() => onUpdate({ ...settings, kioskType: 'DRUG' })}
                        className={`p-6 rounded-2xl border-2 flex flex-col items-center justify-center gap-3 transition-all ${settings.kioskType === 'DRUG' ? 'border-primary bg-cyan-50 text-primary ring-2 ring-primary ring-offset-2' : 'border-gray-100 hover:bg-gray-50 hover:border-gray-300'}`}
                    >
                        <div className={`p-4 rounded-full shadow-sm ${settings.kioskType === 'DRUG' ? 'bg-white text-primary' : 'bg-gray-100 text-gray-400'}`}>
                            <FileText size={28} />
                        </div>
                        <div className="text-center">
                            <span className="block font-bold text-lg leading-tight">Cấp thuốc</span>
                            <span className="text-[10px] opacity-70">Nhà thuốc BN</span>
                        </div>
                    </button>
                </div>
            </div>

            {/* --- PHẦN 4: ĐỊNH DANH & VỊ TRÍ --- */}
            <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 space-y-6">
                <h5 className="font-bold text-gray-800 text-xl mb-4 flex items-center gap-2">
                    <MapPin className="text-blue-600" /> Định danh & Vị trí
                </h5>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                            <Hash size={16} /> Mã Kiosk ID
                        </label>
                        <input
                            type="text"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:border-cyan-500 focus:ring-4 focus:ring-cyan-50 outline-none uppercase font-mono font-bold transition-all"
                            placeholder="VD: KIOSK-N01"
                            value={settings.kioskId}
                            onChange={e => onUpdate({ ...settings, kioskId: e.target.value })}
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                            <Server size={16} /> Khoa / Phòng ban quản lý
                            {isLoadingDepts && <Loader2 size={14} className="animate-spin text-primary ml-auto" />}
                        </label>
                        <div className="relative">
                            <select
                                className="w-full p-3 border border-gray-200 rounded-xl focus:border-cyan-500 focus:ring-4 focus:ring-cyan-50 outline-none appearance-none bg-white font-medium transition-all"
                                value={settings.departmentCode}
                                onChange={e => onUpdate({ ...settings, departmentCode: e.target.value })}
                            >
                                <option value="">-- Chọn Khoa --</option>
                                {departments.map(dept => (
                                    <option key={dept.id} value={dept.id}>{dept.name} ({dept.id})</option>
                                ))}
                            </select>
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-500">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                            </div>
                        </div>
                    </div>

                    {/* --- KHU VỰC & PHÒNG --- */}
                    <div className="col-span-1 md:col-span-2 bg-blue-50/50 p-6 rounded-2xl border border-blue-100 space-y-4">
                        <div className="flex items-center justify-between">
                            <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                                <Map size={16} /> Sử dụng Phân loại Khu vực
                            </label>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="sr-only peer"
                                    checked={settings.useArea}
                                    onChange={() => onUpdate({ ...settings, useArea: !settings.useArea })}
                                />
                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                        </div>

                        {settings.useArea && (
                            <div className="space-y-4 animate-fade-in-up">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wide flex items-center gap-2">
                                        Khu vực {isLoadingAreas && <Loader2 size={12} className="animate-spin text-primary" />}
                                    </label>
                                    <select
                                        className="w-full p-3 border border-blue-200 rounded-xl focus:border-blue-500 outline-none bg-white font-medium"
                                        value={settings.areaCode}
                                        onChange={e => {
                                            onUpdate({
                                                ...settings,
                                                areaCode: e.target.value,
                                                selectedRooms: []
                                            });
                                            setEnableRoomFilter(false);
                                        }}
                                    >
                                        <option value="">-- Chọn Khu vực --</option>
                                        {areas.map(area => (
                                            <option key={area.code} value={area.code}>{area.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="bg-white p-4 rounded-xl border border-blue-100">
                                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                                        <div className="flex items-center gap-2">
                                            <ListChecks size={18} className="text-blue-600" />
                                            <span className="font-bold text-sm text-gray-700">Chọn Phòng/Quầy phục vụ cụ thể</span>
                                            {isLoadingRooms && <Loader2 size={14} className="animate-spin text-primary" />}
                                        </div>
                                        <label className="relative inline-flex items-center cursor-pointer" title="Bật để chọn phòng cụ thể">
                                            <input
                                                type="checkbox"
                                                className="sr-only peer"
                                                checked={enableRoomFilter}
                                                disabled={!settings.areaCode || isLoadingRooms}
                                                onChange={toggleRoomFilter}
                                            />
                                            <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-500 peer-disabled:opacity-50"></div>
                                        </label>
                                    </div>

                                    {enableRoomFilter && settings.areaCode ? (
                                        <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar animate-fade-in">
                                            {rooms.map((room) => {
                                                const isSelected = (settings.selectedRooms || []).includes(room.code);
                                                return (
                                                    <div
                                                        key={room.code}
                                                        onClick={() => handleToggleRoom(room.code)}
                                                        className={`
                                                        flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-all select-none group
                                                        ${isSelected
                                                                ? 'bg-blue-50 border-blue-200 shadow-sm'
                                                                : 'bg-gray-50 border-transparent hover:bg-gray-100'}
                                                    `}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black transition-colors ${isSelected ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-500 group-hover:bg-gray-300'}`}>
                                                                {room.code.substring(0, 3)}
                                                            </div>
                                                            <span className={`text-sm font-bold ${isSelected ? 'text-blue-800' : 'text-gray-600'}`}>
                                                                {room.name}
                                                            </span>
                                                        </div>

                                                        <div className={`relative w-9 h-5 rounded-full transition-colors ${isSelected ? 'bg-blue-500' : 'bg-gray-300'}`}>
                                                            <div className={`absolute top-[2px] left-[2px] bg-white w-4 h-4 rounded-full transition-transform shadow-sm ${isSelected ? 'translate-x-full' : 'translate-x-0'}`}></div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                            {rooms.length === 0 && !isLoadingRooms && (
                                                <p className="text-center text-gray-400 text-xs py-2">Không tìm thấy phòng nào.</p>
                                            )}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-gray-400 italic text-center py-2 bg-gray-50 rounded-lg">
                                            {isLoadingRooms ? "Đang tải dữ liệu..." : settings.areaCode
                                                ? "Kiosk sẽ phục vụ tất cả các phòng trong khu vực này."
                                                : "Vui lòng chọn Khu vực trước."}
                                        </p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="space-y-2 col-span-1 md:col-span-2">
                        <label className="text-sm font-bold text-gray-700">Tên hiển thị (Vị trí đặt Kiosk)</label>
                        <input
                            type="text"
                            className="w-full p-3 border border-gray-200 rounded-xl focus:border-cyan-500 focus:ring-4 focus:ring-cyan-50 outline-none transition-all font-bold text-gray-800"
                            placeholder="VD: Sảnh A - Tầng 1 (Khu khám VIP)"
                            value={settings.kioskName}
                            onChange={e => onUpdate({ ...settings, kioskName: e.target.value })}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default KioskTab;
