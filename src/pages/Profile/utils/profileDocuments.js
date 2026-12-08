export const DOCUMENT_DOWNLOAD_NAMES = {
    aadharFront: 'Aadhaar_Front',
    aadharBack: 'Aadhaar_Back',
    panFront: 'PAN_Front',
    panBack: 'PAN_Back',
    passbookFront: 'Bank_Passbook',
    appointmentLetter: 'Appointment_Letter',
};

const MIME_BY_EXT = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    bmp: 'image/bmp',
};

const EXT_BY_MIME = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/bmp': 'bmp',
};

export function documentExtension(path) {
    const leaf = String(path || '').split('?')[0].split('/').pop() || '';
    const match = leaf.match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toLowerCase() : '';
}

export function documentMimeType(ext) {
    return MIME_BY_EXT[ext] || '';
}

export function extensionForMime(mimeType) {
    return EXT_BY_MIME[String(mimeType || '').toLowerCase().split(';')[0]] || '';
}

export async function resolveDocumentMimeType(blob, extension) {
    const declaredType = blob.type.split(';')[0].toLowerCase();
    if (declaredType.startsWith('image/') || declaredType === 'application/pdf') return declaredType;

    const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    const header = String.fromCharCode(...bytes);
    if (header.startsWith('%PDF-')) return 'application/pdf';
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (header.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
    if (header.startsWith('GIF87a') || header.startsWith('GIF89a')) return 'image/gif';
    if (header.startsWith('RIFF') && header.slice(8) === 'WEBP') return 'image/webp';
    if (header.startsWith('BM')) return 'image/bmp';
    return documentMimeType(extension) || declaredType;
}

export async function fetchDocumentBlob(url) {
    const token = localStorage.getItem('token');
    const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.blob();
}
