
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { AppSettings, Specialty, Province, Ward, TicketData, PatientData } from '../../types';
import { apiCreateTicket, apiGetSpecialties, apiGetProvinces, apiGetWards, ApiError } from '../../services/apiService';
import { printTicket } from '../../services/printerService';
import useHIDScanner from '../../hooks/useHIDScanner';

const DEFAULT_FORM_DATA = {
    name: '',
    identityNumber: '', 
    identityDate: '',
    insuranceCard: '',  
    phone: '',
    dob: '',
    gender: 'Nam',
    specialtyCode: '', 
    province: '',
    ward: '',     
    detailedAddress: ''
};

export const useRegistrationLogic = (settings: AppSettings, onBack: () => void, globalPatient?: PatientData | null) => {
    const { kioskType, kioskId, scannerMode, departmentCode } = settings;

    const [formData, setFormData] = useState(DEFAULT_FORM_DATA);
    const [hospitalCode, setHospitalCode] = useState(''); 
    const [specialties, setSpecialties] = useState<Specialty[]>([]);
    const [provinces, setProvinces] = useState<Province[]>([]);
    const [wards, setWards] = useState<Ward[]>([]);
    const [isLoadingWards, setIsLoadingWards] = useState(false);
    
    // Lưu tên xã tạm thời khi quét CCCD để match sau khi wards list được load
    const [pendingWardName, setPendingWardName] = useState<string | null>(null);

    const [scanStatus, setScanStatus] = useState<'ready' | 'receiving' | 'success' | 'error' | 'scanning'>('ready');
    const [isProcessing, setIsProcessing] = useState(false);
    const [scanFeedback, setScanFeedback] = useState<string | null>(null);
    
    const [submitted, setSubmitted] = useState(false);
    const [printing, setPrinting] = useState(false);
    const [ticketNum, setTicketNum] = useState<string>('');
    const [isPriority, setIsPriority] = useState(false);
    const [manualMode, setManualMode] = useState(false);
    const [permissionDenied, setPermissionDenied] = useState(false);
    
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<ApiError | null>(null);
    const [pendingTicketData, setPendingTicketData] = useState<TicketData | null>(null);
    const [errors, setErrors] = useState<any>({});

    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const playBeep = () => {
        try {
            const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(900, audioCtx.currentTime); 
            gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
            oscillator.start();
            oscillator.stop(audioCtx.currentTime + 0.12);
        } catch (e) {}
    };

    useEffect(() => {
        if (departmentCode) {
            apiGetSpecialties(departmentCode).then(setSpecialties);
        }
        apiGetProvinces().then(setProvinces);
    }, [departmentCode]);

    useEffect(() => {
      if (globalPatient) {
        const normalizeDateForInput = (dateStr: string) => {
            if (!dateStr) return '';
            if (dateStr.includes('/')) {
                const [d, m, y] = dateStr.split('/');
                return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
            }
            if (dateStr.length === 8) {
                return `${dateStr.slice(4, 8)}-${dateStr.slice(2, 4)}-${dateStr.slice(0, 2)}`;
            }
            return dateStr;
        };

        setFormData(prev => ({
          ...prev,
          name: globalPatient.name || '',
          identityNumber: globalPatient.identityNumber || '',
          identityDate: normalizeDateForInput(globalPatient.identityDate || ''),
          dob: normalizeDateForInput(globalPatient.dob || ''),
          detailedAddress: globalPatient.address || '',
          gender: globalPatient.gender || 'Nam',
          province: globalPatient.provinceCode || '',
          ward: globalPatient.wardCode || ''
        }));
        setManualMode(true); 
      }
    }, [globalPatient]);

    // Tự động load wards khi province thay đổi
    useEffect(() => {
        if (!formData.province) {
            setWards([]);
            return;
        }
        setIsLoadingWards(true);
        apiGetWards(formData.province).then(data => {
            setWards(data);
            // Nếu đang có tên xã chờ (từ scan CCCD), hãy tìm mã xã ngay
            if (pendingWardName) {
                const matchedWard = data.find(w => 
                    pendingWardName.toLowerCase().includes(w.name.toLowerCase()) || 
                    w.name.toLowerCase().includes(pendingWardName.toLowerCase())
                );
                if (matchedWard) {
                    setFormData(prev => ({ ...prev, ward: matchedWard.code }));
                }
                setPendingWardName(null); // Reset sau khi xử lý
            }
        }).finally(() => setIsLoadingWards(false));
    }, [formData.province, pendingWardName]);

    const tryHexDecode = (input: string): string => {
        if (!input) return '';
        const clean = input.trim().replace(/\s/g, '');
        const isHex = clean.length >= 4 && clean.length % 2 === 0 && /^[0-9A-Fa-f]+$/.test(clean);
        if (!isHex) return input;
        try {
            const bytes = new Uint8Array(clean.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
            return new TextDecoder().decode(bytes);
        } catch (e) { return input; }
    };

    const processCCCDData = (content: string) => {
        const parts = content.split('|');
        if (parts.length < 6) return false;

        const id = parts[0].trim();
        const name = parts[2].trim();
        const dobRaw = parts[3].trim();
        const genderRaw = parts[4].trim();
        const addressRaw = parts[5].trim();        
        const identityDateRaw = parts[6]?.trim() || ''; 

        // Tách địa chỉ: Thường là "Số nhà, Xã, Huyện, Tỉnh"
        const addrParts = addressRaw.split(',').map(s => s.trim());
        const provinceStr = addrParts[addrParts.length - 1] || '';
        const districtStr = addrParts[addrParts.length - 2] || '';
        const wardStr = addrParts[addrParts.length - 3] || '';
        const restAddr = addrParts.slice(0, addrParts.length - 3).join(', ');

        // Tìm Tỉnh
        const matchedProvince = provinces.find(p => {
            const cleanName = p.name.replace('Thành phố ', '').replace('Tỉnh ', '').toLowerCase();
            return provinceStr.toLowerCase().includes(cleanName);
        });

        // Định dạng ngày: DDMMYYYY -> YYYY-MM-DD
        const formatDateForInput = (raw: string) => {
            if (raw && raw.length === 8) {
                return `${raw.slice(4, 8)}-${raw.slice(2, 4)}-${raw.slice(0, 2)}`;
            }
            return raw;
        };

        setFormData(prev => ({
            ...prev,
            identityNumber: id,
            name: name.toUpperCase(),
            dob: formatDateForInput(dobRaw),
            gender: (genderRaw === 'Nam' || genderRaw === '1') ? 'Nam' : 'Nữ',
            detailedAddress: restAddr || addressRaw,
            identityDate: formatDateForInput(identityDateRaw),
            province: matchedProvince?.code || '',
            ward: '' // Phải đợi wards load xong
        }));
        
        // Lưu tên xã để match ở useEffect trên
        if (wardStr) setPendingWardName(wardStr);
        
        setScanFeedback("Đã nhận thông tin CCCD!");
        return true;
    };

    const processBHYTData = (content: string) => {
        const rawParts = content.split('|');
        if (rawParts.length < 5) return false;
        const parts = rawParts.map(p => tryHexDecode(p));

        const cardId = parts[0].replace(/\s/g, '');
        const fullName = parts[1];
        const dobRaw = parts[2];
        const address = parts[4];
        const hospitalInfo = parts[5] || '';

        let formattedDob = '';
        if (dobRaw.includes('/')) {
            const [d, m, y] = dobRaw.split('/');
            formattedDob = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
        }

        setFormData(prev => ({
            ...prev,
            insuranceCard: cardId,
            name: fullName.toUpperCase(),
            dob: formattedDob,
            detailedAddress: address !== '-' ? address : prev.detailedAddress,
        }));
        setHospitalCode(hospitalInfo);
        setScanFeedback("Đã nhận thông tin thẻ BHYT!");
        return true;
    };

    const handleInputStart = useCallback(() => {
        setScanStatus('receiving');
    }, []);

    const handleDataReceived = useCallback(async (raw: string) => {
        if (!raw || isSubmitting) return;
        setIsProcessing(true);
        setScanFeedback("Phân tích dữ liệu...");
        const content = raw.trim();
        const decodedContent = tryHexDecode(content);
        let success = false;
        
        if (decodedContent.includes('|')) {
            const partsCount = decodedContent.split('|').length;
            if (partsCount > 10) {
                success = processBHYTData(decodedContent);
            } else {
                success = processCCCDData(decodedContent);
            }
        }

        if (success) {
            playBeep();
            setScanStatus('success');
            setManualMode(true);
        } else {
            setFormData(prev => ({ ...prev, identityNumber: content }));
            setScanStatus('success');
            setScanFeedback("Đã nhận mã quét!");
        }

        setTimeout(() => {
            setIsProcessing(false);
            setScanFeedback(null);
            setScanStatus('ready');
        }, 1500);
    }, [provinces, isSubmitting]);

    useHIDScanner({
        enabled: scannerMode !== 'CAMERA' && !submitted && kioskType === 'REGISTRATION' && !globalPatient,
        onInputStart: handleInputStart,
        onScan: handleDataReceived
    });

    const startScanning = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
            streamRef.current = stream;
            if (videoRef.current) videoRef.current.srcObject = stream;
            setPermissionDenied(false);
            setScanStatus('scanning');
        } catch (e) {
            console.error("Camera access denied:", e);
            setPermissionDenied(true);
        }
    };

    /**
     * Quy trình tạo ticket và in ấn
     * Sử dụng dữ liệu phản hồi từ API (serverData) để in nhằm đảm bảo thông tin khớp với HIS
     */
    const processTicketCreation = async (ticket: TicketData, forceOffline: boolean = false) => {
        setIsSubmitting(true);
        setSubmitError(null);
        try {
            // Nhận về data đã qua xử lý của HIS (số thứ tự thực, mã BN mới...)
            const result = await apiCreateTicket(ticket, kioskId, forceOffline);
            
            if (result.success) {
                const serverTicket = result.data;
                
                if (settings.printerConfig.enabled) {
                    setPrinting(true);
                    // QUAN TRỌNG: In bằng serverTicket (dữ liệu mới nhất từ API)
                    await printTicket(serverTicket, settings);
                    setPrinting(false);
                }
                
                setTicketNum(serverTicket.ticketNumber);
                setSubmitted(true);
            } else {
                throw new Error("Máy chủ không thể tạo số thứ tự.");
            }
        } catch (err: any) {
            setSubmitError(new ApiError(err.message || "Lỗi mạng", 'NETWORK'));
            setPendingTicketData(ticket);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRegistrationSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        const newErrors: any = {};
        if (!formData.name.trim()) newErrors.name = 'Vui lòng nhập họ tên';
        if (!formData.phone.trim() || formData.phone.length < 10) newErrors.phone = 'Số điện thoại không hợp lệ';
        if (!formData.dob) newErrors.dob = 'Chưa chọn ngày sinh';
        if (settings.enableDepartmentSelection && !formData.specialtyCode) {
            newErrors.specialtyCode = 'Vui lòng chọn chuyên khoa khám';
        }
        
        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            playBeep();
            return;
        }
        setErrors({});

        const selectedSpec = specialties.find(s => s.id === formData.specialtyCode);
        const provinceName = provinces.find(p => p.code === formData.province)?.name || '';
        const wardName = wards.find(w => w.code === formData.ward)?.name || '';
        const fullAddress = [formData.detailedAddress, wardName, provinceName].filter(Boolean).join(', ');

        const ticket: TicketData = {
            ticketNumber: '...', // Sẽ được server ghi đè
            patientName: formData.name.toUpperCase(),
            identityNumber: formData.identityNumber,
            identityDate: formData.identityDate,
            insuranceCard: formData.insuranceCard,
            phone: formData.phone,
            dob: formData.dob,
            gender: formData.gender,
            address: fullAddress,
            provinceCode: formData.province,
            wardCode: formData.ward,
            hospitalCode: hospitalCode,
            kioskDeptCode: departmentCode,
            department: selectedSpec?.name || 'Đăng ký khám',
            specialtyCode: selectedSpec?.id || '0', 
            time: new Date().toLocaleString('vi-VN'),
            type: kioskType,
            isPriority: false
        };
        
        await processTicketCreation(ticket);
    };

    const handleQuickQueue = async (priority: boolean) => {
        const ticket: TicketData = {
            ticketNumber: '...', // Server ghi đè
            patientName: globalPatient?.name || 'KHÁCH HÀNG',
            kioskDeptCode: departmentCode,
            department: 'Tiếp đón nhanh',
            specialtyCode: specialties[0]?.id || '0',
            time: new Date().toLocaleString('vi-VN'),
            type: kioskType,
            isPriority: priority
        };
        await processTicketCreation(ticket);
    };

    return {
        formData, setFormData, specialties, provinces, wards, isLoadingWards,
        submitted, printing, ticketNum, isPriority, scanStatus, manualMode, setManualMode,
        isSubmitting, submitError, pendingTicketData, processTicketCreation, setSubmitError,
        videoRef, handleRegistrationSubmit, handleQuickQueue, handleDataReceived,
        isProcessing, scanFeedback, errors,
        permissionDenied, startScanning
    };
};
