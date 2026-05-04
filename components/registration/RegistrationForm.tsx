
import React, { useState, useMemo } from 'react';
import { User, CreditCard, Phone, Calendar, MapPin, Building2, ChevronRight, Loader2, Info, Search, X, CheckCircle2, ShieldCheck, AlertTriangle, Baby } from 'lucide-react';
import { AppSettings, Specialty, Province, Ward } from '../../types';

interface RegistrationFormProps {
    formData: any;
    setFormData: (data: any) => void;
    specialties: Specialty[];
    provinces: Province[];
    wards: Ward[];
    isLoadingWards: boolean;
    errors: any;
    isSubmitting: boolean;
    onSubmit: (e: React.FormEvent) => void;
    settings: AppSettings;
    duplicateWarning?: string | null;
}

const RegistrationForm: React.FC<RegistrationFormProps> = ({
    formData, setFormData, specialties, provinces, wards, isLoadingWards, errors, isSubmitting, onSubmit, settings, duplicateWarning
}) => {
    const [showDeptModal, setShowDeptModal] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    // Get all selected specialties
    const selectedSpecialties = useMemo(() =>
        specialties.filter(s => formData.specialtyCodes?.includes(s.id)),
        [specialties, formData.specialtyCodes]);

    const filteredSpecialties = useMemo(() =>
        specialties.filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase())),
        [specialties, searchTerm]);

    // Toggle specialty selection (add or remove)
    const handleToggleSpecialty = (id: string) => {
        if (!settings.enableMultiSpecialtySelection) {
            // Single selection mode: replace with new selection and close modal
            setFormData({ ...formData, specialtyCodes: [id] });
            setShowDeptModal(false);
            setSearchTerm('');
            return;
        }

        // Multi selection mode: toggle
        const current = formData.specialtyCodes || [];
        const newCodes = current.includes(id)
            ? current.filter((c: string) => c !== id)  // Remove if already selected
            : [...current, id];               // Add if not selected
        setFormData({ ...formData, specialtyCodes: newCodes });
    };

    // Remove a specific specialty
    const handleRemoveSpecialty = (id: string) => {
        const newCodes = (formData.specialtyCodes || []).filter((c: string) => c !== id);
        setFormData({ ...formData, specialtyCodes: newCodes });
    };

    // Close modal and clear search
    const handleCloseModal = () => {
        setShowDeptModal(false);
        setSearchTerm('');
    };

    return (
        <div className="lg:flex-1 flex flex-col h-full overflow-hidden animate-fade-in">
            <form onSubmit={onSubmit} className="bg-white/80 backdrop-blur-xl rounded-[2.5rem] shadow-2xl p-8 lg:p-10 border border-white flex-1 overflow-y-auto custom-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">

                    {/* Họ tên */}
                    <div className="space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <User size={16} className="text-primary" /> Họ và tên <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            placeholder="NGUYỄN VĂN A"
                            className={`w-full p-4 bg-white/50 border-2 rounded-2xl text-xl font-bold focus:ring-4 focus:ring-primary/10 outline-none transition-all uppercase ${errors.name ? 'border-red-500 bg-red-50' : 'border-gray-100 focus:border-primary'}`}
                            value={formData.name}
                            onChange={e => setFormData({ ...formData, name: e.target.value.toUpperCase() })}
                        />
                        {errors.name && <p className="text-red-500 text-xs font-bold animate-shake">{errors.name}</p>}
                    </div>

                    {/* Số điện thoại */}
                    <div className="space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <Phone size={16} className="text-primary" /> Số điện thoại <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="tel"
                            placeholder="09xx xxx xxx"
                            className={`w-full p-4 bg-white/50 border-2 rounded-2xl text-xl font-bold focus:ring-4 focus:ring-primary/10 outline-none transition-all ${errors.phone ? 'border-red-500 bg-red-50' : 'border-gray-100 focus:border-primary'}`}
                            value={formData.phone}
                            onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, '') })}
                            maxLength={10}
                        />
                        {errors.phone && <p className="text-red-500 text-xs font-bold animate-shake">{errors.phone}</p>}
                    </div>

                    {/* Ngày sinh */}
                    <div className="space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <Calendar size={16} className="text-primary" /> Ngày sinh <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="date"
                            className={`w-full p-4 bg-white/50 border-2 rounded-2xl text-xl font-bold focus:ring-4 focus:ring-primary/10 outline-none transition-all ${errors.dob ? 'border-red-500 bg-red-50' : 'border-gray-100 focus:border-primary'}`}
                            value={formData.dob}
                            onChange={e => setFormData({ ...formData, dob: e.target.value })}
                        />
                        {errors.dob && <p className="text-red-500 text-xs font-bold animate-shake">{errors.dob}</p>}
                    </div>

                    {/* Giới tính */}
                    <div className="space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <Info size={16} className="text-primary" /> Giới tính
                        </label>
                        <div className="flex bg-gray-100 p-1 rounded-2xl border-2 border-gray-100">
                            <button
                                type="button"
                                onClick={() => setFormData({ ...formData, gender: 'Nam' })}
                                className={`flex-1 py-3 rounded-xl font-black text-lg transition-all ${formData.gender === 'Nam' ? 'bg-white shadow-lg text-primary' : 'text-gray-400'}`}
                            >
                                NAM
                            </button>
                            <button
                                type="button"
                                onClick={() => setFormData({ ...formData, gender: 'Nữ' })}
                                className={`flex-1 py-3 rounded-xl font-black text-lg transition-all ${formData.gender === 'Nữ' ? 'bg-white shadow-lg text-primary' : 'text-gray-400'}`}
                            >
                                NỮ
                            </button>
                        </div>
                    </div>

                    {/* Số CCCD / BHYT */}
                    <div className="space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <CreditCard size={16} className="text-primary" /> Số CCCD
                        </label>
                        <input
                            type="text"
                            placeholder="Nhập số CCCD"
                            className="w-full p-4 bg-white/50 border-2 border-gray-100 rounded-2xl text-xl font-bold focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all"
                            value={formData.identityNumber || formData.insuranceCard}
                            onChange={e => setFormData({ ...formData, identityNumber: e.target.value })}
                            maxLength={12}
                        />
                    </div>

                    {/* Ngày cấp */}
                    <div className="space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <Calendar size={16} className="text-primary" /> Ngày cấp
                        </label>
                        <input
                            type="date"
                            className="w-full p-4 bg-white/50 border-2 border-gray-100 rounded-2xl text-xl font-bold focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all"
                            value={formData.identityDate}
                            onChange={e => setFormData({ ...formData, identityDate: e.target.value })}
                        />
                    </div>

                    <div className="md:col-span-2 h-px bg-gray-100 my-2"></div>

                    {/* Chuyên khoa khám - Multi-select */}
                    {settings.enableDepartmentSelection && (
                        <div className="md:col-span-2 space-y-2">
                            <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                <Building2 size={16} className="text-primary" /> Chuyên khoa khám <span className="text-red-500">*</span>
                            </label>

                            {/* Display selected specialties */}
                            {selectedSpecialties.length > 0 && (
                                <div className="flex flex-wrap gap-2 p-4 bg-cyan-50/50 border-2 border-cyan-100 rounded-2xl">
                                    {selectedSpecialties.map(spec => (
                                        <div key={spec.id} className="flex items-center gap-2 bg-white px-4 py-2 rounded-xl border-2 border-primary/20 shadow-sm">
                                            <Building2 size={16} className="text-primary" />
                                            <span className="font-black text-sm uppercase text-gray-700">{spec.name}</span>
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveSpecialty(spec.id)}
                                                className="ml-1 p-1 hover:bg-red-100 rounded-full text-red-500 transition-colors"
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Button to open modal */}
                            <button
                                type="button"
                                onClick={() => setShowDeptModal(true)}
                                className={`w-full flex items-center justify-between p-5 bg-white/50 border-2 rounded-2xl transition-all hover:bg-white hover:shadow-md ${errors.specialtyCodes ? 'border-red-500 bg-red-50' : 'border-gray-100 focus:border-primary'}`}
                            >
                                <div className="flex items-center gap-4">
                                    <div className={`p-3 rounded-xl ${selectedSpecialties.length > 0 ? 'bg-primary/10 text-primary' : 'bg-gray-100 text-gray-400'}`}>
                                        <Building2 size={24} />
                                    </div>
                                    <div className="text-left">
                                        <p className={`text-xl font-black uppercase ${selectedSpecialties.length > 0 ? 'text-gray-800' : 'text-gray-400'}`}>
                                            {selectedSpecialties.length > 0 ? `ĐÃ CHỌN ${selectedSpecialties.length} CHUYÊN KHOA` : 'CHƯA CHỌN CHUYÊN KHOA'}
                                        </p>
                                        {selectedSpecialties.length > 0 && <p className="text-xs font-bold text-primary tracking-widest mt-0.5">NHẤN ĐỂ CHỈNH SỬA</p>}
                                    </div>
                                </div>
                                <div className="text-primary animate-pulse">
                                    <ChevronRight size={28} />
                                </div>
                            </button>
                            {errors.specialtyCodes && <p className="text-red-500 text-xs font-bold animate-shake">{errors.specialtyCodes}</p>}
                        </div>
                    )}

                    <div className="md:col-span-2 h-px bg-gray-100 my-2"></div>

                    {/* Địa chỉ - Tỉnh/Thành */}
                    <div className="space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <MapPin size={16} className="text-primary" /> Tỉnh / Thành phố
                        </label>
                        <select
                            className="w-full p-4 bg-white/50 border-2 border-gray-100 rounded-2xl text-xl font-bold focus:border-primary outline-none appearance-none cursor-pointer"
                            value={formData.province}
                            onChange={e => setFormData({ ...formData, province: e.target.value, ward: '' })}
                        >
                            <option value="">-- Chọn Tỉnh / Thành --</option>
                            {provinces.map(p => <option key={p.code} value={p.code}>{p.name}</option>)}
                        </select>
                    </div>

                    {/* Địa chỉ - Phường/Xã */}
                    <div className="space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <MapPin size={16} className="text-primary" /> Phường / Xã
                            {isLoadingWards && <Loader2 size={14} className="animate-spin text-primary" />}
                        </label>
                        <select
                            className="w-full p-4 bg-white/50 border-2 border-gray-100 rounded-2xl text-xl font-bold focus:border-primary outline-none appearance-none cursor-pointer disabled:opacity-50"
                            value={formData.ward}
                            onChange={e => setFormData({ ...formData, ward: e.target.value })}
                            disabled={!formData.province || isLoadingWards}
                        >
                            <option value="">-- Chọn Phường / Xã --</option>
                            {wards.map(w => <option key={w.code} value={w.code}>{w.name}</option>)}
                        </select>
                    </div>

                    {/* Địa chỉ chi tiết */}
                    <div className="md:col-span-2 space-y-2">
                        <label className="text-sm font-black text-gray-500 uppercase tracking-widest flex items-center gap-2">
                            <MapPin size={16} className="text-primary" /> Số nhà, tên đường
                        </label>
                        <input
                            type="text"
                            placeholder="Ví dụ: Số 123, đường Láng..."
                            className="w-full p-4 bg-white/50 border-2 border-gray-100 rounded-2xl text-xl font-bold focus:border-primary outline-none"
                            value={formData.detailedAddress}
                            onChange={e => setFormData({ ...formData, detailedAddress: e.target.value })}
                        />
                    </div>
                </div>

                <div className="mt-8 space-y-4">

                    {/* SECTION ƯƠU TIÊN */}
                    <div className={`p-6 rounded-3xl border-2 transition-all ${
                        formData.isPriority
                            ? 'bg-red-50 border-red-200'
                            : 'bg-gray-50/50 border-gray-100'
                    }`}>
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-3">
                                <ShieldCheck size={22} className={formData.isPriority ? 'text-red-500' : 'text-gray-400'} />
                                <div>
                                    <p className={`font-black text-base uppercase tracking-wider ${
                                        formData.isPriority ? 'text-red-700' : 'text-gray-600'
                                    }`}>Ưu tiên khám</p>
                                    <p className="text-xs text-gray-400">Thai phụ, Người cao tuổi (≥70), Người khuyết tật</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setFormData({ ...formData, isPriority: !formData.isPriority, priorityReason: !formData.isPriority ? 'ELDERLY' : '' })}
                                className={`relative w-14 h-7 rounded-full transition-all ${
                                    formData.isPriority ? 'bg-red-500' : 'bg-gray-300'
                                }`}
                            >
                                <div className={`absolute top-[3px] left-[3px] bg-white w-[22px] h-[22px] rounded-full shadow transition-transform ${
                                    formData.isPriority ? 'translate-x-7' : 'translate-x-0'
                                }`} />
                            </button>
                        </div>

                        {formData.isPriority && (
                            <div className="flex gap-3 flex-wrap animate-fade-in">
                                {[
                                    { key: 'PREGNANT', label: 'Thai phụ', icon: <Baby size={16} /> },
                                    { key: 'ELDERLY', label: 'Người cao tuổi', icon: <ShieldCheck size={16} /> },
                                    { key: 'DISABLED', label: 'Người khuyết tật', icon: <ShieldCheck size={16} /> },
                                ].map(({ key, label, icon }) => (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => setFormData({ ...formData, priorityReason: key })}
                                        className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 font-black text-sm transition-all ${
                                            formData.priorityReason === key
                                                ? 'bg-red-500 border-red-500 text-white shadow-lg'
                                                : 'bg-white border-gray-200 text-gray-600 hover:border-red-200'
                                        }`}
                                    >
                                        {icon} {label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Cảnh báo trùng phiếu */}
                    {duplicateWarning && (
                        <div className="flex items-center gap-3 bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 animate-fade-in">
                            <AlertTriangle size={22} className="text-amber-500 shrink-0" />
                            <p className="text-amber-800 font-bold text-sm">{duplicateWarning}</p>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className={`w-full py-6 rounded-3xl text-3xl font-black shadow-2xl hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-4 disabled:opacity-70 disabled:scale-100 ${
                            formData.isPriority
                                ? 'bg-gradient-to-r from-red-500 to-orange-600 text-white shadow-red-200'
                                : 'bg-gradient-to-r from-primary to-blue-700 text-white shadow-primary/30'
                        }`}
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="animate-spin" size={32} />
                                <span>ĐANG XỮ LÝ...</span>
                            </>
                        ) : (
                            <>
                                {formData.isPriority && <ShieldCheck size={28} />}
                                <span>{formData.isPriority ? 'XÁC NHẬN ƯU TIÊN' : 'XÁC NHẬN ĐĂNG KÝ'}</span>
                                <ChevronRight size={32} className="animate-pulse" />
                            </>
                        )}
                    </button>
                    <p className="text-center text-gray-400 font-bold mt-2 uppercase tracking-widest text-xs">
                        Kiểm tra kỹ thông tin trước khi in phiếu
                    </p>
                </div>
            </form>

            {/* DIALOG CHỌN CHUYÊN KHOA - Multi-select */}
            {showDeptModal && (
                <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 md:p-10 animate-fade-in">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={handleCloseModal}></div>
                    <div className="bg-white w-full max-w-5xl h-[85vh] rounded-[3rem] shadow-2xl flex flex-col overflow-hidden relative border border-white/20 animate-slide-in-bottom">

                        {/* Header của Modal */}
                        <div className="p-8 border-b bg-gray-50 flex items-center justify-between shrink-0">
                            <div>
                                <h3 className="text-3xl font-black text-gray-800 uppercase tracking-tighter">Chọn chuyên khoa khám</h3>
                                <p className="text-gray-500 font-bold mt-1">
                                    {selectedSpecialties.length > 0
                                        ? `Đã chọn ${selectedSpecialties.length} chuyên khoa - Có thể chọn thêm`
                                        : 'Vui lòng chọn các khoa quý khách muốn đăng ký'}
                                </p>
                            </div>
                            <button
                                onClick={handleCloseModal}
                                className="p-4 bg-white rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all shadow-sm"
                            >
                                <X size={32} />
                            </button>
                        </div>

                        {/* Thanh tìm kiếm trong Modal */}
                        <div className="p-6 bg-white border-b shrink-0">
                            <div className="relative">
                                <Search className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-400" size={28} />
                                <input
                                    type="text"
                                    placeholder="Tìm tên chuyên khoa (Ví dụ: Nội, Nhi, Sản...)"
                                    className="w-full p-6 pl-16 text-2xl font-black border-2 border-gray-100 rounded-3xl outline-none focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all uppercase shadow-inner"
                                    value={searchTerm}
                                    onChange={e => setSearchTerm(e.target.value)}
                                    autoFocus
                                />
                            </div>
                        </div>

                        {/* Danh sách khoa trong Modal */}
                        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-gray-50/30">
                            {filteredSpecialties.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {filteredSpecialties.map(spec => {
                                        const isSelected = formData.specialtyCodes?.includes(spec.id);
                                        return (
                                            <button
                                                key={spec.id}
                                                type="button"
                                                onClick={() => handleToggleSpecialty(spec.id)}
                                                className={`
                                                    p-6 rounded-[2rem] border-2 text-left transition-all relative group
                                                    ${isSelected
                                                        ? 'border-primary bg-cyan-50 shadow-lg ring-2 ring-primary/20'
                                                        : 'border-white bg-white hover:border-primary/30 hover:shadow-md'}
                                                `}
                                            >
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors ${isSelected ? 'bg-primary text-white' : 'bg-gray-100 text-gray-400 group-hover:bg-primary/10 group-hover:text-primary'}`}>
                                                        <Building2 size={28} />
                                                    </div>
                                                    <div>
                                                        <p className={`font-black text-xl leading-tight uppercase ${isSelected ? 'text-primary' : 'text-gray-700'}`}>
                                                            {spec.name}
                                                        </p>
                                                        <p className="text-[10px] uppercase font-black text-gray-400 mt-1">MÃ SỐ: {spec.id}</p>
                                                    </div>
                                                </div>
                                                {isSelected && (
                                                    <div className="absolute top-4 right-4 text-primary">
                                                        <CheckCircle2 size={24} />
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-gray-400 py-20">
                                    <Search size={64} className="mb-4 opacity-20" />
                                    <p className="text-2xl font-bold">Không tìm thấy chuyên khoa nào</p>
                                    <p>Vui lòng thử từ khóa khác</p>
                                </div>
                            )}
                        </div>

                        {/* Footer with Confirm Button - Only show in multi-select mode */}
                        {settings.enableMultiSpecialtySelection && (
                            <div className="p-6 border-t bg-white shrink-0">
                                <button
                                    type="button"
                                    onClick={handleCloseModal}
                                    className="w-full bg-gradient-to-r from-primary to-blue-700 text-white py-4 rounded-2xl text-xl font-black shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
                                >
                                    <CheckCircle2 size={24} />
                                    <span>XÁC NHẬN ({selectedSpecialties.length} CHUYÊN KHOA)</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default RegistrationForm;
