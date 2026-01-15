import { TicketData, AppSettings } from "../types";

/**
 * Generate HTML template for ticket printing
 * Optimized for 80mm thermal printer (576px width at 72 DPI)
 * Uses Google Fonts for Vietnamese character support
 */
export const generateTicketHTML = (data: TicketData, settings: AppSettings): string => {
    const hospitalName = settings.hospitalName.toUpperCase();
    const patientName = data.patientName.toUpperCase();
    const department = data.department;
    const ticketNumber = data.ticketNumber;
    const time = data.time;

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap" rel="stylesheet">
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        body {
            font-family: 'Roboto', 'Arial', sans-serif;
            background: white;
        }
        .ticket {
            width: 576px;
            background: white;
            padding: 20px;
            color: #000;
        }
        .center {
            text-align: center;
        }
        .left {
            text-align: left;
        }
        .bold {
            font-weight: 700;
        }
        .hospital-name {
            font-size: 20px;
            font-weight: 700;
            margin-bottom: 5px;
        }
        .divider {
            margin: 10px 0;
            font-size: 14px;
        }
        .title {
            font-size: 18px;
            font-weight: 700;
            margin: 10px 0;
        }
        .ticket-number {
            font-size: 48px;
            font-weight: 700;
            margin: 15px 0;
            letter-spacing: 2px;
        }
        .info-row {
            margin: 8px 0;
            font-size: 16px;
            line-height: 1.5;
        }
        .label {
            font-weight: 700;
        }
        .footer {
            margin-top: 15px;
            font-size: 14px;
            line-height: 1.6;
        }
    </style>
</head>
<body>
    <div class="ticket">
        <!-- Header -->
        <div class="center hospital-name">${hospitalName}</div>
        <div class="center divider">================================</div>
        
        <!-- Title -->
        <div class="center title">PHIẾU ĐĂNG KÝ KHÁM</div>
        
        <!-- Ticket Number -->
        <div class="center ticket-number">${ticketNumber}</div>
        <div class="center divider">================================</div>
        
        <!-- Patient Info -->
        <div class="left info-row">
            <span class="label">BỆNH NHÂN:</span> ${patientName}
        </div>
        <div class="left info-row">
            <span class="label">PHÒNG KHÁM:</span> ${department}
        </div>
        <div class="left info-row">
            <span class="label">THỜI GIAN:</span> ${time}
        </div>
        
        <!-- Footer -->
        <div class="center divider">================================</div>
        <div class="center footer">
            Vui lòng đợi tới lượt.<br>
            Cảm ơn quý khách!
        </div>
    </div>
</body>
</html>
    `.trim();
};

/**
 * Encode string for Libre Barcode 128 (Google Fonts)
 * Implements Code 128 Subset B encoding
 */
export const encodeCode128 = (input: string): string => {
    if (!input) return "";

    // Code 128B start character is ASCII 204
    let checksum = 104;
    let encoded = String.fromCharCode(204);

    for (let i = 0; i < input.length; i++) {
        const char = input.charCodeAt(i);
        const code = char - 32;
        checksum += code * (i + 1);
        encoded += input[i];
    }

    // Checksum character
    const checkDigit = checksum % 103;
    const checkChar = checkDigit < 95 ? String.fromCharCode(checkDigit + 32) : String.fromCharCode(checkDigit + 100);

    // Stop character is ASCII 206
    encoded += checkChar + String.fromCharCode(206);
    return encoded;
};

/**
 * Helper to fill a template with data
 */
export const fillTemplate = (template: string, data: TicketData, settings: AppSettings): string => {
    let html = template;
    const now = new Date();
    const HH = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const DD = String(now.getDate()).padStart(2, '0');
    const MM = String(now.getMonth() + 1).padStart(2, '0');
    const YYYY = now.getFullYear();
    const timeStr = `${HH}:${mm}, Ngày ${DD} tháng ${MM} năm ${YYYY}`;

    const replacements: Record<string, string> = {
        '{{hospitalName}}': (settings?.hospitalName || 'BENH VIEN').toUpperCase(),
        '{{patientName}}': (data?.patientName || 'CHƯA CÓ TÊN').toUpperCase(),
        '{{department}}': data?.roomname || data?.department || 'CHƯA PHÂN PHÒNG',
        '{{ticketNumber}}': data?.ticketNumber || '00',
        '{{patientId}}': data?.patientId || data?.identityNumber || '000000000',
        '{{identityNumber}}': data?.identityNumber || '',
        '{{dob}}': data?.dob || '',
        '{{gender}}': data?.gender || 'NAM',
        '{{address}}': data?.address || '',
        '{{time}}': timeStr,
        '{{barcode}}': encodeCode128(data?.docNo || '000'),
        '{{barcodeRaw}}': data?.docNo || '000',
        '{{ipAddress}}': settings?.ipAddress || '127.0.0.1',
        '{{kioskName}}': settings?.kioskName || 'KIOSK',
        '{{specialtyCode}}': data?.specialtyCode || '...',
        '{{specialtyCodes}}': (data?.specialtyCodes || []).join(', ') || '...',
        '{{docNo}}': data?.docNo || '...'
    };

    Object.keys(replacements).forEach(key => {
        html = html.split(key).join(replacements[key]);
    });

    return html;
};

export const DEFAULT_IMAGE_TEMPLATE = `

<link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;700;900&family=Libre+Barcode+128&display=swap" rel="stylesheet">
<div style="width: 580px; background: white; padding: 20px 30px; font-family: 'Roboto', Arial, sans-serif; color: #000; line-height: 1.4;">
    <!-- Title Section -->
    <div style="text-align: center; margin-bottom: 2px;">
        <div style="font-size: 26px; font-weight: 700; color: #000;">SỐ THỨ TỰ PHÒNG KHÁM</div>
        <div style="font-size: 20px; font-weight: 400;">{{time}}</div>
    </div>
    
    <!-- Barcode Section -->
    <div style="text-align: center; margin-bottom: 15px;">
        <div style="font-family: 'Libre Barcode 128'; font-size: 85px; line-height: 1.8; margin:-120px 0 30px;">{{barcode}}</div>
    </div>

    <!-- Administrative Info -->
    <div style="font-size: 22px; width: 100%;">
        <div style="display: flex; margin-bottom: 5px;">
    
        </div>
        <div style="display: flex; margin-bottom: 5px;">
            <div style="width: 140px;">Nhân viên:</div>
            <div style="flex: 1; font-weight: 700;">{{kioskName}}</div>
        </div>
        <div style="display: flex; margin-bottom: 12px;">
            <div style="width: 140px;">Mã số BN:</div>
            <div style="flex: 1; font-weight: 700;font-size: 24px;"">{{docNo}}</div>
        </div>
        
        <div style="margin-bottom: 5px; border-top: 1px dashed #000; padding-top: 10px;">
            Tên BN: <span style="font-weight: 900; font-size: 26px;">{{patientName}}</span>
        </div>
        
        <div style="margin-bottom: 5px;">
            Địa chỉ: <span style="font-weight: 400;">{{address}}</span>
        </div>
        
        <div style="display: flex; margin-bottom: 10px;">
            <div style="margin-right: 30px;">
                Giới tính: <span style="font-weight: 700;">{{gender}}</span>
            </div>
            <div>
                Ngày sinh: <span style="font-weight: 700;">{{dob}}</span>
            </div>
        </div>

        <div style="margin-bottom: 5px;">
            <div style="margin-bottom: 2px;">Phòng khám:</div>
            <div style="font-size: 32px; font-weight: 900; line-height: 1; text-transform: uppercase;">{{department}}</div>
           
        
    </div>

    <!-- Ticket Number -->
    <div style="margin-top: 5px;">
        <div style="font-size: 24px;">Số thứ tự:</div>
        <div style="text-align: center;">
            <div style="font-size: 80px; font-weight: 900; line-height: 0.5; margin: 0;">{{ticketNumber}}</div>
        </div>
    </div>
    <br><br><br>
    <!-- Footer Message -->
    <div style="text-align: center; margin-top: 15px; border-top: 1px dashed #444; padding-top: 15px;">
        <div style="font-size: 20px; font-weight: 400;">Bệnh nhân vui lòng giữ phiếu qua tái khám</div>
        <div style="margin-top: 8px; border-top: 2px dotted #000; width: 100%;"></div>
    </div>
</div>
`;

export const generateTicketHTMLForCanvas = (data: TicketData, settings: AppSettings): string => {
    const template = settings.printerConfig.printTemplate || DEFAULT_IMAGE_TEMPLATE;
    return fillTemplate(template, data, settings);
};
