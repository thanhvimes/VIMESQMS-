
import { AppSettings, MedicalRecord, ServiceItem, TicketData, Department, Province, Ward, Specialty, Bill, PatientData, Area, Room } from '../types';
import { MOCK_RECORDS, SERVICE_CATALOG } from '../constants';

const getBaseUrl = () => {
  let url = 'http://localhost:3000';
  const saved = localStorage.getItem('medikiosk_settings');
  if (saved) {
    const settings = JSON.parse(saved);
    if (settings.serverUrl && settings.serverUrl.trim() !== '') {
      url = settings.serverUrl.trim();
    }
  }
  return url.replace(/\/$/, '');
};

export class ApiError extends Error {
  type: 'TIMEOUT' | 'NETWORK' | 'SERVER' | 'CLIENT' | 'UNKNOWN';
  constructor(message: string, type: 'TIMEOUT' | 'NETWORK' | 'SERVER' | 'CLIENT' | 'UNKNOWN') {
    super(message);
    this.name = 'ApiError';
    this.type = type;
  }
}

async function fetchWithTimeout(resource: string, options: RequestInit = {}) {
  const { timeout = 15000 } = options as any;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);

  const fullUrl = getBaseUrl().startsWith('http') ? `${getBaseUrl()}${resource}` : `http://${getBaseUrl()}${resource}`;

  try {
    const response = await fetch(fullUrl, { ...options, signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (error: any) {
    clearTimeout(id);
    if (error.name === 'AbortError') throw new ApiError('Kết nối máy chủ quá hạn', 'TIMEOUT');
    throw new ApiError('Lỗi kết nối mạng', 'NETWORK');
  }
}

export const apiGetDepartments = async (): Promise<Department[]> => {
  try {
    const res = await fetchWithTimeout('/api/departments');
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return [
      { id: 'KB', name: 'Khoa Khám Bệnh' },
      { id: 'KBYC', name: 'Khoa Cấp Cứu' }
    ];
  }
};

export const apiGetAreas = async (): Promise<Area[]> => {
  try {
    const res = await fetchWithTimeout('/api/areas');
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return [
      { code: 'AREA_A', name: 'Khu vực A (Sảnh chính)' },
      { code: 'AREA_B', name: 'Khu vực B (Cấp cứu)' }
    ];
  }
};

export const apiGetRooms = async (areaCode: string): Promise<Room[]> => {
  try {
    const res = await fetchWithTimeout(`/api/areas/${areaCode}/rooms`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return [];
  }
};

export const apiGetPatientFromHIS = async (identityNumber: string): Promise<PatientData | null> => {
  try {
    const res = await fetchWithTimeout(`/api/his/patient/${identityNumber}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    return null;
  }
};

export const apiGetPatientBills = async (searchId: string): Promise<Bill[]> => {
  try {
    const res = await fetchWithTimeout(`/api/patient/${searchId}/bills`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return [
      {
        id: 'HĐ-' + Math.floor(Math.random() * 90000 + 10000),
        patientId: searchId,
        patientName: 'NGUYỄN VĂN A',
        totalAmount: 450000,
        status: 'PENDING',
        createdAt: new Date().toLocaleDateString('vi-VN'),
        items: [
          { id: '1', name: 'Khám Nội tổng quát', quantity: 1, price: 150000, total: 150000 },
          { id: '2', name: 'Siêu âm ổ bụng tổng quát', quantity: 1, price: 300000, total: 300000 }
        ]
      }
    ];
  }
};

export const apiCheckPaymentStatus = async (billId: string): Promise<boolean> => {
  try {
    const res = await fetchWithTimeout(`/api/payment/status/${billId}`);
    if (!res.ok) return false;
    const data = await res.json();
    return data.paid === true;
  } catch (e) {
    return false;
  }
};

export const apiGetProvinces = async (): Promise<Province[]> => {
  try {
    const res = await fetchWithTimeout('/api/provinces');
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return [
      { code: '01', name: 'TP. Hà Nội' },
      { code: '79', name: 'TP. Hồ Chí Minh' }
    ];
  }
};

export const apiGetWards = async (provinceCode: string): Promise<Ward[]> => {
  try {
    const res = await fetchWithTimeout(`/api/provinces/${provinceCode}/wards`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return [
      { code: '001', name: 'Phường Bến Nghé', type: 'Phường' },
      { code: '002', name: 'Phường Đa Kao', type: 'Phường' }
    ];
  }
};

export const apiGetSpecialties = async (Specialty: string): Promise<Specialty[]> => {
  try {
    const res = await fetchWithTimeout(`/api/specialties/${Specialty}`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return [
      { id: "1", name: "Khám Nội tổng quát", deptid: ["KB"] },
      { id: "2", name: "Khám Nhi", deptid: ["KB"] }
    ];
  }
};

export const apiGetPatientVisits = async (searchId: string): Promise<MedicalRecord[]> => {
  try {
    const res = await fetchWithTimeout(`/api/patient/${searchId}/visits`);
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return MOCK_RECORDS.filter(r =>
      r.identityNumber === searchId ||
      r.id.toLowerCase() === searchId.toLowerCase()
    );
  }
};

export const apiGetMedicalRecord = async (recordId: string): Promise<MedicalRecord | null> => {
  try {
    const res = await fetchWithTimeout(`/api/records/${recordId}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
    return MOCK_RECORDS.find(r => r.id.toLowerCase() === recordId.toLowerCase()) || null;
  }
};

/**
 * Tạo phiếu đăng ký.
 * Trả về { success: boolean, data: TicketData } (dữ liệu đã được HIS xử lý)
 */
export const apiCreateTicket = async (ticket: TicketData, kioskId: string, forceOffline: boolean = false): Promise<{ success: boolean, data: TicketData }> => {
  if (forceOffline) return { success: true, data: ticket };
  try {
    // Prepare payload with both single and multiple specialty codes
    const payload = {
      ...ticket,
      kioskId,
      specialty_code: ticket.specialtyCode, // Single code for backward compatibility
      specialty_codes: ticket.specialtyCodes // Array of codes for multi-selection
    };

    const res = await fetchWithTimeout('/api/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new ApiError(errorData.message || 'Lỗi máy chủ HIS', 'SERVER');
    }

    const responseData = await res.json();
    console.log('responseData', responseData);
    return {
      success: true,
      data: responseData.data || ticket // Trả về dữ liệu server hoặc fallback data cũ
    };
  } catch (error: any) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(error.message || 'Lỗi kết nối mạng', 'NETWORK');
  }
};

export const apiGetServices = async (): Promise<ServiceItem[]> => {
  try {
    const res = await fetchWithTimeout('/api/services');
    if (!res.ok) throw new Error();
    return await res.json();
  } catch (error) {
    return SERVICE_CATALOG;
  }
};

export const apiSubmitFeedback = async (rating: number, comment: string, categories: string[]): Promise<boolean> => {
  try {
    await fetchWithTimeout('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, comment, categories })
    });
    return true;
  } catch (error) {
    return true;
  }
};
