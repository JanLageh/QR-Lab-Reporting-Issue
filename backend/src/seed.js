const { initFirebase } = require('./config/firebase');
const repo = require('./db/repository');
const { generateQrToken, generateQrUrl } = require('./services/qrTokenService');

const SAMPLE_WORKSTATIONS = [
  {
    id: 'LAB1-PC01',
    labRoom: 'Computer Lab 1',
    specs: 'Intel Core i5-12400, 16GB RAM, 512GB SSD, Windows 11',
    status: 'Reported Issue',
  },
  {
    id: 'LAB1-PC08',
    labRoom: 'Computer Lab 1',
    specs: 'Intel Core i5-12400, 16GB RAM, 512GB SSD, Windows 11',
    status: 'Reported Issue',
  },
  {
    id: 'LAB2-PC14',
    labRoom: 'Computer Lab 2',
    specs: 'Intel Core i7-12700, 16GB RAM, 1TB NVMe, Windows 11',
    status: 'Operational',
  },
  {
    id: 'LAB1-PC02',
    labRoom: 'Computer Lab 1',
    specs: 'Intel Core i5-12400, 16GB RAM, 512GB SSD, Windows 11',
    status: 'Operational',
  },
  {
    id: 'LAB2-PC05',
    labRoom: 'Computer Lab 2',
    specs: 'Intel Core i7-12700, 16GB RAM, 1TB NVMe, Windows 11',
    status: 'Operational',
  },
];

const SAMPLE_TICKETS = [
  {
    id: 'TKT-SAMPLE-01',
    workstationId: 'LAB1-PC01',
    labRoom: 'Computer Lab 1',
    formType: 'Report',
    category: 'Network / No Internet',
    description: 'Ethernet cable disconnected / no IP address',
    reporterName: 'CS41A Student',
    status: 'Open',
    resolutionNotes: '',
  },
  {
    id: 'TKT-SAMPLE-02',
    workstationId: 'LAB1-PC08',
    labRoom: 'Computer Lab 1',
    formType: 'Concern',
    category: 'Keyboard / Mouse',
    description: 'Mouse sometimes stops moving and left button is intermittent',
    reporterName: 'Lab Instructor',
    status: 'In Progress',
    resolutionNotes: 'Replacement USB optical mouse assigned to technician.',
  },
  {
    id: 'TKT-SAMPLE-03',
    workstationId: 'LAB2-PC14',
    labRoom: 'Computer Lab 2',
    formType: 'Concern',
    category: 'Software / OS Error',
    description: 'IDE crashes on startup during lab exercise',
    reporterName: 'BSCS Student',
    status: 'Resolved',
    resolutionNotes: 'Cleared corrupted IDE cache and updated JDK runtime.',
  },
];

async function seedData() {
  initFirebase();

  for (const ws of SAMPLE_WORKSTATIONS) {
    await repo.upsertWorkstation({
      ...ws,
      qrToken: generateQrToken(ws.id),
      qrUrl: generateQrUrl(ws.id),
    });
  }

  for (const ticket of SAMPLE_TICKETS) {
    const existing = await repo.getTicketById(ticket.id);
    if (!existing) {
      await repo.createTicket(ticket);
    }
  }

  const existingNotifs = await repo.getAllNotifications(5);
  if (existingNotifs.length === 0) {
    await repo.createNotification({
      ticketId: 'TKT-SAMPLE-01',
      workstationId: 'LAB1-PC01',
      labRoom: 'Computer Lab 1',
      category: 'Network / No Internet',
      message: '[LAB1-PC01 | Computer Lab 1] Network / No Internet: Ethernet cable disconnected / no IP address',
      channels: ['in-app'],
      deliveryStatus: { inApp: 'sent' },
    });
  }

  console.log('[Seed] Sample workstations (LAB1-PC01, LAB1-PC08, LAB2-PC14, ...) and tickets are ready.');
}

async function seedIfEmpty() {
  const existing = await repo.getAllWorkstations();
  if (existing.length === 0) {
    await seedData();
  }
}

if (require.main === module) {
  seedData()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}

module.exports = { seedData, seedIfEmpty };
