const crypto = require('crypto');
const QRCode = require('qrcode');
const env = require('../config/env');

const SYSTEM_PREFIX = 'QRLAB';
const WORKSTATION_ID_REGEX = /^[A-Z0-9]+-[A-Z0-9]+$/;

/**
 * Generates a 6-character HMAC-SHA256 verification signature for a workstation ID.
 */
function signWorkstationId(workstationId) {
  const normalized = String(workstationId || '').toUpperCase().trim();
  return crypto
    .createHmac('sha256', env.qrSecretKey)
    .update(`${SYSTEM_PREFIX}:${normalized}`)
    .digest('hex')
    .slice(0, 6);
}

/**
 * Builds the structured signed QR token: QRLAB:<WORKSTATION_ID>:<6_CHAR_SIG>
 */
function generateQrToken(workstationId) {
  const normalized = String(workstationId || '').toUpperCase().trim();
  const signature = signWorkstationId(normalized);
  return `${SYSTEM_PREFIX}:${normalized}:${signature}`;
}

/**
 * Builds the full QR URL: https://labreport.local/r/QRLAB:LAB1-PC01:8c4e19
 */
function generateQrUrl(workstationId, baseUrl = env.publicBaseUrl) {
  const token = generateQrToken(workstationId);
  return `${baseUrl.replace(/\/+$/, '')}/r/${token}`;
}

/**
 * Extracts a raw QRLAB token from either a full URL, deep link, or raw token string.
 */
function extractToken(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return '';
  let trimmed = rawInput.trim();
  try {
    trimmed = decodeURIComponent(trimmed);
  } catch {
    // keep raw if malformed URI encoding
  }

  // Handle URLs like https://labreport.local/r/QRLAB:LAB1-PC01:8c4e19 or qrlab://r/QRLAB:...
  const routeMatch = trimmed.match(/\/r\/([^?#\s]+)/i);
  if (routeMatch && routeMatch[1]) {
    return routeMatch[1].trim();
  }
  return trimmed;
}

/**
 * Validates the QRLAB prefix, workstation ID format, and cryptographic 6-char signature.
 */
function verifyQrToken(rawInput) {
  const token = extractToken(rawInput);
  if (!token) {
    return { valid: false, reason: 'Empty QR token provided.' };
  }

  const parts = token.split(':');
  if (parts.length !== 3) {
    return {
      valid: false,
      reason: 'Invalid QR code format. Expected QRLAB:<WORKSTATION_ID>:<SIGNATURE>.',
    };
  }

  const [prefix, rawWorkstationId, providedSig] = parts;

  if (prefix !== SYSTEM_PREFIX) {
    return {
      valid: false,
      reason: `Unrecognized QR prefix "${prefix}". This QR code does not belong to the Computer Lab Issue Reporting System.`,
    };
  }

  const workstationId = rawWorkstationId.toUpperCase().trim();
  if (!WORKSTATION_ID_REGEX.test(workstationId)) {
    return {
      valid: false,
      reason: `Invalid workstation ID format "${workstationId}". Expected format like LAB1-PC01.`,
    };
  }

  if (!/^[a-f0-9]{6}$/i.test(providedSig)) {
    return {
      valid: false,
      reason: 'Tampered or malformed QR verification signature.',
    };
  }

  const expectedSig = signWorkstationId(workstationId);
  const providedBuf = Buffer.from(providedSig.toLowerCase(), 'utf8');
  const expectedBuf = Buffer.from(expectedSig.toLowerCase(), 'utf8');

  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return {
      valid: false,
      reason: 'Signature verification failed. This QR code may have been altered or forged.',
    };
  }

  return {
    valid: true,
    token: `${SYSTEM_PREFIX}:${workstationId}:${expectedSig}`,
    workstationId,
    signature: expectedSig,
  };
}

/**
 * Generates QR code images (PNG Data URL and SVG) for a given workstation.
 */
async function generateQrCodeAssets(workstationId, baseUrl = env.publicBaseUrl) {
  const token = generateQrToken(workstationId);
  const url = generateQrUrl(workstationId, baseUrl);
  const [dataUrl, svg] = await Promise.all([
    QRCode.toDataURL(url, { width: 320, margin: 2, errorCorrectionLevel: 'M' }),
    QRCode.toString(url, { type: 'svg', width: 240, margin: 2, errorCorrectionLevel: 'M' }),
  ]);
  return { token, url, dataUrl, svg };
}

module.exports = {
  SYSTEM_PREFIX,
  WORKSTATION_ID_REGEX,
  signWorkstationId,
  generateQrToken,
  generateQrUrl,
  extractToken,
  verifyQrToken,
  generateQrCodeAssets,
};
