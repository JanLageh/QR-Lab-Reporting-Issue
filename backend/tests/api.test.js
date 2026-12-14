const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_FALLBACK = 'true';
process.env.QR_SECRET_KEY = 'test-secret-key';

const { createApp } = require('../src/app');
const { seedData } = require('../src/seed');
const { generateQrToken, generateQrUrl, verifyQrToken } = require('../src/services/qrTokenService');
const repo = require('../src/db/repository');

let server;
let baseUrl;

before(async () => {
  repo.resetLocalStore();
  const app = createApp();
  await seedData();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('QR Token Verification Engine', () => {
  it('generates and verifies valid QRLAB tokens and URLs', () => {
    const token = generateQrToken('LAB1-PC01');
    assert.match(token, /^QRLAB:LAB1-PC01:[a-f0-9]{6}$/);

    const url = generateQrUrl('LAB1-PC01');
    const result = verifyQrToken(url);
    assert.equal(result.valid, true);
    assert.equal(result.workstationId, 'LAB1-PC01');
  });

  it('rejects tampered workstation IDs or signatures', () => {
    const token = generateQrToken('LAB1-PC01');
    const tampered = token.replace('LAB1-PC01', 'LAB1-PC99');
    const result = verifyQrToken(tampered);
    assert.equal(result.valid, false);
  });

  it('rejects unrelated QR prefixes', () => {
    const result = verifyQrToken('OTHER:LAB1-PC01:abcdef');
    assert.equal(result.valid, false);
  });
});

describe('REST API Endpoints', () => {
  it('GET /api/workstations returns seeded sample workstations', async () => {
    const res = await fetch(`${baseUrl}/api/workstations`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.workstations.some((w) => w.id === 'LAB1-PC01'));
    assert.ok(data.workstations.some((w) => w.id === 'LAB1-PC08'));
    assert.ok(data.workstations.some((w) => w.id === 'LAB2-PC14'));
  });

  it('POST /api/verify detects active ticket on LAB1-PC01 and rejects tampered QR', async () => {
    const validUrl = generateQrUrl('LAB1-PC01');
    const res = await fetch(`${baseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: validUrl }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.valid, true);
    assert.equal(data.hasActiveTicket, true);

    const badRes = await fetch(`${baseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'https://labreport.local/r/QRLAB:LAB1-PC01:000000' }),
    });
    assert.equal(badRes.status, 400);
  });

  it('POST /api/tickets blocks duplicate unless allowDuplicate=true, creates ticket, and updates status + exports CSV', async () => {
    const tokenLab2 = generateQrToken('LAB2-PC14');

    // LAB2-PC14 only has a Resolved ticket, so submitting a new one should succeed
    const createRes = await fetch(`${baseUrl}/api/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        qrToken: tokenLab2,
        formType: 'Concern',
        category: 'Display / Monitor',
        description: 'Monitor flickers intermittently',
        reporterName: 'Jan Nino',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.ticket.status, 'Open');
    assert.equal(created.ticket.formType, 'Concern');
    assert.ok(created.notification.id);

    // Rescanning / submitting again without allowDuplicate returns 409
    const dupRes = await fetch(`${baseUrl}/api/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        qrToken: tokenLab2,
        category: 'Display / Monitor',
        description: 'Duplicate report',
      }),
    });
    assert.equal(dupRes.status, 409);

    // Resolve the ticket
    const patchRes = await fetch(`${baseUrl}/api/tickets/${created.ticket.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'Resolved',
        resolutionNotes: 'Replaced loose HDMI cable',
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.ticket.status, 'Resolved');

    // Export CSV
    const csvRes = await fetch(`${baseUrl}/api/tickets/export/csv`);
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Ticket ID,Form Type,Workstation ID,Laboratory'));
    assert.ok(csvText.includes('Monitor flickers intermittently'));
  });
});
