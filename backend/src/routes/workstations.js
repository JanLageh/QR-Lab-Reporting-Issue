const express = require('express');
const router = express.Router();
const repo = require('../db/repository');
const {
  WORKSTATION_ID_REGEX,
  generateQrToken,
  generateQrUrl,
  generateQrCodeAssets,
} = require('../services/qrTokenService');

const VALID_WORKSTATION_STATUSES = ['Operational', 'Reported Issue', 'Out of Service'];

// GET /api/workstations
router.get('/', async (req, res, next) => {
  try {
    const workstations = await repo.getAllWorkstations();
    const enriched = workstations.map((ws) => ({
      ...ws,
      qrToken: generateQrToken(ws.id),
      qrUrl: generateQrUrl(ws.id),
    }));
    res.json({ workstations: enriched, count: enriched.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/workstations/qr/batch - Returns QR assets (DataURL + SVG) for all workstations
router.get('/qr/batch', async (req, res, next) => {
  try {
    const workstations = await repo.getAllWorkstations();
    const items = await Promise.all(
      workstations.map(async (ws) => {
        const qr = await generateQrCodeAssets(ws.id);
        return {
          id: ws.id,
          labRoom: ws.labRoom,
          specs: ws.specs || '',
          status: ws.status,
          ...qr,
        };
      })
    );
    res.json({ items, count: items.length });
  } catch (err) {
    next(err);
  }
});

// GET /api/workstations/qr/print-sheet - Print-ready HTML sticker sheet for lab monitors/towers
router.get('/qr/print-sheet', async (req, res, next) => {
  try {
    const workstations = await repo.getAllWorkstations();
    const items = await Promise.all(
      workstations.map(async (ws) => {
        const qr = await generateQrCodeAssets(ws.id);
        return { ...ws, ...qr };
      })
    );

    const cardsHtml = items
      .map(
        (item) => `
        <div class="sticker">
          <div class="header">SCAN TO REPORT PC ISSUE</div>
          <div class="qr">${item.svg}</div>
          <div class="ws-id">${item.id}</div>
          <div class="lab">${item.labRoom}</div>
          <div class="token">${item.token}</div>
        </div>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Computer Lab QR Sticker Sheet</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 20px; background: #f8fafc; color: #0f172a; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .print-btn { background: #1d4ed8; color: white; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; cursor: pointer; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
    .sticker { background: white; border: 2px dashed #94a3b8; border-radius: 12px; padding: 14px; text-align: center; page-break-inside: avoid; }
    .header { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; color: #1d4ed8; margin-bottom: 8px; }
    .qr svg { width: 165px; height: 165px; }
    .ws-id { font-size: 20px; font-weight: 800; margin-top: 6px; }
    .lab { font-size: 13px; color: #475569; margin-top: 2px; }
    .token { font-size: 10px; font-family: monospace; color: #64748b; margin-top: 6px; word-break: break-all; }
    @media print {
      body { background: white; margin: 8mm; }
      .toolbar { display: none; }
      .sticker { border: 1.5px solid #cbd5e1; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <h2 style="margin:0;">QR Computer Lab Sticker Sheet</h2>
      <small style="color:#475569;">${items.length} registered workstations • Signed QRLAB tokens</small>
    </div>
    <button class="print-btn" onclick="window.print()">Print Sticker Sheet</button>
  </div>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) {
    next(err);
  }
});

// GET /api/workstations/:id
router.get('/:id', async (req, res, next) => {
  try {
    const ws = await repo.getWorkstationById(req.params.id);
    if (!ws) {
      return res.status(404).json({ error: 'Workstation not found.' });
    }
    const qr = await generateQrCodeAssets(ws.id);
    const activeTickets = await repo.getActiveTicketsForWorkstation(ws.id);
    res.json({
      workstation: { ...ws, qrToken: qr.token, qrUrl: qr.url },
      qr,
      activeTickets,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/workstations - Register a new computer workstation
router.post('/', async (req, res, next) => {
  try {
    const rawId = String(req.body?.id || '').toUpperCase().trim();
    const labRoom = String(req.body?.labRoom || '').trim();
    const specs = String(req.body?.specs || '').trim();
    const status = req.body?.status || 'Operational';

    if (!rawId || !WORKSTATION_ID_REGEX.test(rawId)) {
      return res.status(400).json({
        error: 'Invalid Workstation ID. Use format like LAB1-PC01 (alphanumeric lab and unit separated by a hyphen).',
      });
    }
    if (!labRoom) {
      return res.status(400).json({ error: 'Lab Room is required (e.g., Computer Lab 1).' });
    }
    if (!VALID_WORKSTATION_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${VALID_WORKSTATION_STATUSES.join(', ')}` });
    }

    const existing = await repo.getWorkstationById(rawId);
    if (existing) {
      return res.status(409).json({ error: `Workstation ${rawId} is already registered.` });
    }

    const qrToken = generateQrToken(rawId);
    const qrUrl = generateQrUrl(rawId);

    const created = await repo.upsertWorkstation({
      id: rawId,
      labRoom,
      specs,
      status,
      qrToken,
      qrUrl,
    });

    res.status(201).json({ workstation: created });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/workstations/:id
router.patch('/:id', async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.labRoom !== undefined) updates.labRoom = String(req.body.labRoom).trim();
    if (req.body.specs !== undefined) updates.specs = String(req.body.specs).trim();
    if (req.body.status !== undefined) {
      if (!VALID_WORKSTATION_STATUSES.includes(req.body.status)) {
        return res.status(400).json({ error: `Invalid status. Allowed: ${VALID_WORKSTATION_STATUSES.join(', ')}` });
      }
      updates.status = req.body.status;
    }

    const updated = await repo.updateWorkstation(req.params.id, updates);
    if (!updated) {
      return res.status(404).json({ error: 'Workstation not found.' });
    }
    res.json({ workstation: updated });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/workstations/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await repo.deleteWorkstation(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Workstation not found.' });
    }
    res.json({ deleted: true, id: req.params.id.toUpperCase().trim() });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
