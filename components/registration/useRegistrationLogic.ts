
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
    specialtyCodes: [] as string[],
    province: '',
    ward: '',
    detailedAddress: '',
    isPriority: false,
    priorityReason: '' // 'PREGNANT' | 'ELDERLY' | 'DISABLED' | ''
};

// Hàm hỗ trợ chuyển đổi DD/MM/YYYY sang YYYY-MM-DD để input date hiển thị được
const formatToInputDate = (dateStr: string | undefined): string => {
    if (!dateStr) return '';
    if (dateStr.includes('-') && dateStr.split('-')[0].length === 4) return dateStr; // Đã là YYYY-MM-DD
    const parts = dateStr.split('/');
    if (parts.length === 3) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
    return '';
};

export const useRegistrationLogic = (settings: AppSettings, onBack: () => void, globalPatient?: PatientData | null) => {
    const { kioskType, kioskId, scannerMode, departmentCode } = settings;

    const [formData, setFormData] = useState(DEFAULT_FORM_DATA);
    const [specialties, setSpecialties] = useState<Specialty[]>([]);
    const [provinces, setProvinces] = useState<Province[]>([]);
    const [wards, setWards] = useState<Ward[]>([]);
    const [isLoadingWards, setIsLoadingWards] = useState(false);

    const [lastScanRaw, setLastScanRaw] = useState<string>('');
    const [debugLogs, setDebugLogs] = useState<string[]>([]);

    const [pendingWardCode, setPendingWardCode] = useState<string | null>(null);
    const [pendingWardName, setPendingWardName] = useState<string | null>(null);

    const [scanStatus, setScanStatus] = useState<'ready' | 'receiving' | 'success' | 'error' | 'scanning'>('ready');
    const [isProcessing, setIsProcessing] = useState(false);

    const [submitted, setSubmitted] = useState(false);
    const [printing, setPrinting] = useState(false);
    const [ticketNum, setTicketNum] = useState<string>('');
    const [isPriority, setIsPriority] = useState(false);
    const [manualMode, setManualMode] = useState(false);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<ApiError | null>(null);
    const [pendingTicketData, setPendingTicketData] = useState<TicketData | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

    const addLog = (msg: string) => {
        setDebugLogs(prev => [msg, ...prev].slice(0, 10));
        console.log(`[DEBUG LOG] ${msg}`);
    };

    useEffect(() => {
        if (departmentCode) apiGetSpecialties(departmentCode).then(setSpecialties);
        apiGetProvinces().then(setProvinces);
    }, [departmentCode]);

    useEffect(() => {
        if (globalPatient && provinces.length > 0) {
            addLog(`Đồng bộ BN: ${globalPatient.name}`);

            let matchedProvinceCode = globalPatient.provinceCode || '';
            if (!matchedProvinceCode && globalPatient.address) {
                const addrParts = globalPatient.address.split(',').map(s => s.trim());
                const provinceStr = addrParts[addrParts.length - 1] || '';
                const found = provinces.find(p => {
                    const cleanP = p.name.toLowerCase().replace(/(tỉnh|thành phố|tp.)\s+/g, '').trim();
                    const cleanI = provinceStr.toLowerCase().replace(/(tỉnh|thành phố|tp.)\s+/g, '').trim();
                    return cleanP.includes(cleanI) || cleanI.includes(cleanP);
                });
                if (found) matchedProvinceCode = found.code;
            }

            setFormData(prev => ({
                ...prev,
                name: globalPatient.name || prev.name,
                identityNumber: globalPatient.identityNumber || prev.identityNumber,
                insuranceCard: globalPatient.insuranceNumber || prev.insuranceCard,
                phone: globalPatient.phone || prev.phone,
                dob: formatToInputDate(globalPatient.dob) || prev.dob,
                identityDate: formatToInputDate(globalPatient.identityDate) || prev.identityDate,
                gender: globalPatient.gender || prev.gender,
                detailedAddress: globalPatient.address || prev.detailedAddress,
                province: matchedProvinceCode,
                ward: ''
            }));

            if (globalPatient.wardCode) {
                setPendingWardCode(globalPatient.wardCode);
            } else if (globalPatient.address) {
                const addrParts = globalPatient.address.split(',').map(s => s.trim());
                const wardStr = addrParts[addrParts.length - 3] || '';
                if (wardStr) setPendingWardName(wardStr);
            }
            setManualMode(true);
        }
    }, [globalPatient, provinces]);

    useEffect(() => {
        if (formData.province) {
            setIsLoadingWards(true);
            apiGetWards(formData.province).then(data => {
                setWards(data);
                setIsLoadingWards(false);
            });
        } else {
            setWards([]);
        }
    }, [formData.province]);

    useEffect(() => {
        if (!isLoadingWards && wards.length > 0) {
            if (pendingWardCode) {
                const found = wards.find(w => w.code === pendingWardCode);
                if (found) { setFormData(prev => ({ ...prev, ward: found.code })); setPendingWardCode(null); }
            } else if (pendingWardName) {
                const cleanPending = pendingWardName.toLowerCase().replace(/(xã|phường|thị trấn)\s+/g, '').trim();
                const matched = wards.find(w => {
                    const cleanW = w.name.toLowerCase().replace(/(xã|phường|thị trấn)\s+/g, '').trim();
                    return cleanW.includes(cleanPending) || cleanPending.includes(cleanW);
                });
                if (matched) { setFormData(prev => ({ ...prev, ward: matched.code })); setPendingWardName(null); }
            }
        }
    }, [wards, isLoadingWards, pendingWardCode, pendingWardName]);

    const validateForm = () => {
        const newErrors: Record<string, string> = {};
        if (!formData.name.trim()) newErrors.name = 'Họ tên không được để trống';
        if (!formData.phone || formData.phone.length < 10) newErrors.phone = 'Số điện thoại không hợp lệ (10 số)';
        if (!formData.dob) newErrors.dob = 'Ngày sinh không được để trống';
        if (settings.enableDepartmentSelection && (!formData.specialtyCodes || formData.specialtyCodes.length === 0)) {
            newErrors.specialtyCodes = 'Vui lòng chọn ít nhất một chuyên khoa khám';
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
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
        const formatDate = (raw: string) => (raw && raw.length === 8) ? `${raw.slice(4, 8)}-${raw.slice(2, 4)}-${raw.slice(0, 2)}` : '';
        const addrParts = addressRaw.split(',').map(s => s.trim());
        const provinceStr = addrParts[addrParts.length - 1] || '';
        const wardStr = addrParts[addrParts.length - 3] || '';
        const matchedProvince = provinces.find(p => {
            const cleanP = p.name.toLowerCase().replace(/(tỉnh|thành phố|tp.)\s+/g, '').trim();
            const cleanI = provinceStr.toLowerCase().replace(/(tỉnh|thành phố|tp.)\s+/g, '').trim();
            return cleanP.includes(cleanI) || cleanI.includes(cleanP);
        });

        setFormData({
            ...DEFAULT_FORM_DATA,
            identityNumber: id,
            name: name.toUpperCase(),
            dob: formatDate(dobRaw),
            gender: (genderRaw === 'Nam' || genderRaw === '1') ? 'Nam' : 'Nữ',
            detailedAddress: addressRaw,
            identityDate: formatDate(identityDateRaw),
            province: matchedProvince?.code || '',
            ward: ''
        });
        if (wardStr) setPendingWardName(wardStr);
        setManualMode(true);
        return true;
    };

    const handleDataReceived = useCallback(async (raw: string) => {
        if (!raw || isSubmitting) return;
        setLastScanRaw(raw);
        setIsProcessing(true);
        const content = raw.trim();
        let success = false;
        if (content.includes('|')) success = processCCCDData(content);
        else {
            try {
                const clean = content.replace(/\s/g, '');
                const bytes = new Uint8Array(clean.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
                const decoded = new TextDecoder('utf-8').decode(bytes);
                if (decoded.includes('|')) success = processCCCDData(decoded);
            } catch (e) { }
        }
        setScanStatus(success ? 'success' : 'error');
        setTimeout(() => { setIsProcessing(false); setScanStatus('ready'); }, 1200);
    }, [provinces, isSubmitting]);

    useHIDScanner({ enabled: !submitted && kioskType === 'REGISTRATION', onScan: handleDataReceived });

    const processTicketCreation = async (ticket: TicketData, forceOffline: boolean = false) => {
        setSubmitError(null);
        setIsSubmitting(true);
        console.log(`[Registration] Starting creation. Force Offline: ${forceOffline}`);

        try {
            if (forceOffline) {
                console.log(`[Registration] Processing Offline Print...`);
                setPrinting(true);
                if (settings.printerConfig.enabled) await printTicket(ticket, settings);
                setPrinting(false);
                setTicketNum(ticket.ticketNumber || "OFF-01");
                setSubmitted(true);
                return;
            }

            console.log(`[Registration] Sending to HIS API: /api/queue`);
            const result = await apiCreateTicket(ticket, kioskId, false);
            console.log(`[Registration] HIS API Result:`, result);

            if (result.success) {
                // Đảm bảo lấy được ticketNumber bất kể server trả về camelCase hay snake_case
                const responseData = result.data || {};
                const extractedTicketNum = responseData.ticketNumber || (responseData as any).ticket_number || (ticket.ticketNumber !== '...' ? ticket.ticketNumber : 'T-' + Math.floor(Math.random() * 900 + 100));

                setTicketNum(extractedTicketNum);
                console.log(`[Registration] Success! Ticket: ${extractedTicketNum}. Printing...`);

                // Hợp nhất dữ liệu: Ưu tiên dữ liệu từ server, nhưng chỉ lấy nếu không rỗng
                const roomnameServer = (responseData as any).roomname || (responseData as any).room_name || '';
                const finalTicketForPrinting: TicketData = {
                    ...ticket,
                    ...responseData,
                    ticketNumber: extractedTicketNum,
                    roomname: roomnameServer.trim() !== '' ? roomnameServer : ticket.department,
                    docNo: (responseData as any).doc_no || (responseData as any).docNo || '',
                    patientId: (responseData as any).patient_id || (responseData as any).patientId || ticket.patientId
                };

                // Chuyển sang màn hình thành công trước khi bắt đầu in
                setSubmitted(true);
                console.log(`[Registration] Printing Status:`, settings.printerConfig.enabled);

                if (settings.printerConfig.enabled) {
                    setPrinting(true);
                    try {
                        console.log(`[Registration] Calling printTicket with:`, finalTicketForPrinting.patientName);
                        await printTicket(finalTicketForPrinting, settings);
                        console.log(`[Registration] PrintTicket completed.`, finalTicketForPrinting);
                    } catch (printErr) {
                        console.error(`[Registration] Printing Error:`, printErr);
                    } finally {
                        setPrinting(false);
                    }
                }
            }
        } catch (err: any) {
            console.error(`[Registration] Error:`, err);
            setSubmitError(new ApiError(err.message, 'NETWORK'));
            setPendingTicketData(ticket);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRegistrationSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        console.log(`[Registration] Form submitted.`);
        if (!validateForm()) {
            console.warn(`[Registration] Validation failed:`, errors);
            return;
        }

        setIsSubmitting(true);
        setDuplicateWarning(null);

        try {
            // Get all selected specialties
            const selectedSpecs = specialties.filter(s => formData.specialtyCodes?.includes(s.id));
            const provName = provinces.find(p => p.code === formData.province)?.name || '';
            const wardName = wards.find(w => w.code === formData.ward)?.name || '';
            const apiDob = formData.dob.split('-').reverse().join('/');
            const apiIdDate = formData.identityDate ? formData.identityDate.split('-').reverse().join('/') : '';
            const fullAddress = `${formData.detailedAddress}, ${wardName}, ${provName}`;

            console.log(`[Registration] Creating ${selectedSpecs.length} ticket(s) for specialties:`, selectedSpecs.map(s => s.name));

            let lastTicketNum = '';
            const failedSpecs: string[] = [];

            // Loop through each selected specialty and create a ticket
            for (let i = 0; i < selectedSpecs.length; i++) {
                const spec = selectedSpecs[i];
                console.log(`[Registration] Processing specialty ${i + 1}/${selectedSpecs.length}: ${spec.name}`);

                const ticket: TicketData = {
                    ticketNumber: '...',
                    patientName: formData.name,
                    identityNumber: formData.identityNumber,
                    insuranceCard: formData.insuranceCard,
                    phone: formData.phone,
                    dob: apiDob,
                    gender: formData.gender,
                    address: fullAddress,
                    department: spec.name,
                    specialtyCode: spec.id,
                    specialtyCodes: [spec.id],
                    kioskDeptCode: departmentCode,
                    time: new Date().toLocaleString('vi-VN'),
                    type: kioskType,
                    identityDate: apiIdDate,
                    provinceCode: formData.province,
                    wardCode: formData.ward,
                    isPriority: formData.isPriority
                };

                try {
                    const result = await apiCreateTicket(ticket, kioskId, false);
                    console.log(`[Registration] API Result for ${spec.name}:`, result);

                    if (result.success) {
                        const responseData = result.data || {};
                        const extractedTicketNum = responseData.ticketNumber ||
                            (responseData as any).ticket_number ||
                            `T-${spec.id}-${Math.floor(Math.random() * 900 + 100)}`;

                        console.log(`[Registration] Success! Ticket for ${spec.name}: ${extractedTicketNum}`);

                        // Check duplicate warning from server
                        if ((responseData as any).isDuplicate || (responseData as any).is_duplicate) {
                            setDuplicateWarning(`Bạn đã có phiếu hẹn tại ${spec.name}. Đã in phiếu cũ.`);
                        }

                        const roomnameServer = (responseData as any).roomname || (responseData as any).room_name || '';
                        const finalTicketForPrinting: TicketData = {
                            ...ticket,
                            ...responseData,
                            ticketNumber: extractedTicketNum,
                            roomname: roomnameServer.trim() !== '' ? roomnameServer : ticket.department,
                            docNo: (responseData as any).doc_no || (responseData as any).docNo || '',
                            patientId: (responseData as any).patient_id || (responseData as any).patientId || ticket.patientId,
                            department: spec.name,
                            isPriority: formData.isPriority
                        };

                        if (settings.printerConfig.enabled) {
                            setPrinting(true);
                            try {
                                console.log(`[Registration] Printing ticket ${i + 1}/${selectedSpecs.length} for ${spec.name}`);
                                await printTicket(finalTicketForPrinting, settings);
                            } catch (printErr) {
                                console.error(`[Registration] Printing Error for ${spec.name}:`, printErr);
                            } finally {
                                setPrinting(false);
                            }
                        }

                        lastTicketNum = extractedTicketNum;
                    } else {
                        failedSpecs.push(spec.name);
                        console.warn(`[Registration] Failed for ${spec.name}`);
                    }
                } catch (specErr: any) {
                    failedSpecs.push(spec.name);
                    console.error(`[Registration] Error for ${spec.name}:`, specErr);
                }
            }

            // Đặt kết quả cuối
            if (lastTicketNum) {
                setTicketNum(lastTicketNum);
                setIsPriority(formData.isPriority);
                setSubmitted(true);
                if (failedSpecs.length > 0) {
                    console.warn(`[Registration] Some specialties failed:`, failedSpecs);
                }
            } else {
                throw new Error(`Không tạo được phiếu cho bất kỳ chuyên khoa nào.`);
            }

        } catch (err: any) {
            console.error(`[Registration] Error during ticket creation:`, err);
            setSubmitError(new ApiError(err.message, 'NETWORK'));
        } finally {
            // Đảm bảo isSubmitting luôn được reset
            setIsSubmitting(false);
        }
    };

    return {
        formData, setFormData, specialties, provinces, wards, isLoadingWards,
        submitted, printing, ticketNum, isPriority, scanStatus, manualMode, setManualMode,
        isSubmitting, submitError, pendingTicketData, processTicketCreation, setSubmitError,
        handleRegistrationSubmit, isProcessing, errors, debugLogs, lastScanRaw, duplicateWarning
    };
};
