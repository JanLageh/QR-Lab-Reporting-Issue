require('dotenv').config();

const env = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  qrSecretKey: process.env.QR_SECRET_KEY || 'qrlab-dev-secret-key-change-in-prod',
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || 'https://labreport.local').replace(/\/+$/, ''),
  firebaseServiceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json',
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST || '',
  useMemoryFallback: process.env.USE_MEMORY_FALLBACK === 'true',
  webhookUrl: process.env.WEBHOOK_URL || '',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.NOTIFY_EMAIL_FROM || 'Lab Issue Bot <noreply@labreport.local>',
    to: process.env.NOTIFY_EMAIL_TO || '',
  },
};

module.exports = env;
