const env = require('./config/env');
const { createApp } = require('./app');
const { seedIfEmpty } = require('./seed');

async function start() {
  const app = createApp();

  // Auto-seed sample workstations & tickets from the project proposal if database is empty
  await seedIfEmpty();

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`\n🚀 QR Computer Lab Issue Reporting Backend running on http://localhost:${env.port}`);
    console.log(`   Health check:  http://localhost:${env.port}/api/health`);
    console.log(`   Sticker sheet: http://localhost:${env.port}/api/workstations/qr/print-sheet\n`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
