import QRCode from 'qrcode';

export interface IQrPayload {
  productId: string;
  productName?: string;
  brand?: string;
  serialNumber?: string;
  customerEmail?: string;
  status?: string;
  warrantyPeriodMonths?: number;
  contractAddress?: string;
  verifyUrl?: string;
}

export class QrService {
  public static async generateCertificateQr(payload: IQrPayload, mode: 'certificate' | 'json' | 'url' = 'certificate') {
    const verifyUrl = payload.verifyUrl || `http://127.0.0.1:5173/?verify=${payload.productId}`;
    let textToEncode = '';

    if (mode === 'json') {
      textToEncode = JSON.stringify({
        protocol: 'WARRANTY_BLOCKCHAIN_V1',
        ...payload,
        verifyUrl
      }, null, 2);
    } else if (mode === 'url') {
      textToEncode = verifyUrl;
    } else {
      textToEncode = `🛡️ OFFICIAL BLOCKCHAIN WARRANTY CERTIFICATE 🛡️
==================================================
Product Name : ${payload.productName || 'Verified Product'}
Brand        : ${payload.brand || 'Verified Brand'}
Product ID   : ${payload.productId}
Serial No    : ${payload.serialNumber || 'SN-UNKNOWN'}
Owner Email  : ${payload.customerEmail || 'Unassigned'}
Status       : ${payload.status || 'ACTIVE'} (VALID & VERIFIED)
Coverage     : ${payload.warrantyPeriodMonths || 24} Months Warranty
Contract     : ${payload.contractAddress || 'On-Chain'}
Verify Link  : ${verifyUrl}
==================================================
✓ IMMUTABLE SMART CONTRACT RECORD`;
    }

    const qrDataUrl = await QRCode.toDataURL(textToEncode, {
      margin: 2,
      width: 320,
      color: { dark: '#060911', light: '#ffffff' }
    });

    return {
      productId: payload.productId,
      qrCodeDataUrl: qrDataUrl,
      mode,
      encodedText: textToEncode,
      verifyUrl
    };
  }
}
