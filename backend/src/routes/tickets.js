const express = require('express');
const router = express.Router();
const repo = require('../db/repository');
const { verifyQrToken } = require('../services/qrTokenService');
const { dispatchNewTicketAlert } = require('../services/notificationService');

const ISSUE_CATEGORIES = [
  'Network / No Internet',
  'Keyboard / Mouse',
  'Display / Monitor',
  'Software / OS Error',
  'Power Issue',
  'Audio / Peripherals',
  'Other',
];

const FORM_TYPES = ['Concern', 'Report'];
const TICKET_STATUSES = ['Open', 'In Progress', 'Resolved'];

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// GET /api/tickets
router.get('/', async (req, res, next) => {
  try {
    const { status, workstationId, labRoom, category, formType } = req.query;
    const allTickets = await repo.getAllTickets();
    const filtered = await repo.getAllTickets({ status, workstationId, labRoom, category, formType });

    const summary = {
      total: allTickets.length,
      open: allTickets.filter((t) => t.status === 'Open').length,
      inProgress: allTickets.filter((t) => t.status === 'In Progress').length,
      resolved: allTickets.filter((t) => t.status === 'Resolved').length,
      concerns: allTickets.filter((t) => t.formType === 'Concern').length,
      reports: allTickets.filter((t) => t.formType === 'Report').length,
    };

    res.json({ tickets: filtered, summary, categories: ISSUE_CATEGORIES, formTypes: FORM_TYPES });
  } catch (err) {
    next(err);
  }
});

// GET /api/tickets/export/csv - Export maintenance logs as CSV
router.get('/export/csv', async (req, res, next) => {
  try {
    const tickets = await repo.getAllTickets({
      status: req.query.status,
      labRoom: req.query.labRoom,
    });

    const headers = [
      'Ticket ID',
      'Form Type',
      'Workstation ID',
      'Laboratory',
      'Issue Category',
      'Description',
      'Status',
      'Reporter',
      'Student ID',
      'Resolution Notes',
      'Created At',
      'Resolved At',
    ];

    const rows = tickets.map((t) =>
      [
        t.id,
        t.formType || 'Report',
        t.workstationId,
        t.labRoom,
        t.category,
        t.description,
        t.status,
        t.reporterName,
        t.studentId,
        t.resolutionNotes,
        t.createdAt,
        t.resolvedAt || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    const filename = `lab-maintenance-logs-${new Date().toISOString().slice(0, 10)}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

// POST /api/tickets - Submit a new issue report (requires verified QR token)
router.post('/', async (req, res, next) => {
  try {
    const {
      qrToken,
      formType = 'Report',
      category,
      description = '',
      reporterName = 'Anonymous Student',
      studentId = '',
      photoBase64 = null,
      allowDuplicate = false,
    } = req.body || {};

    // 1. Verify QR token cryptographically
    const verification = verifyQrToken(qrToken);
    if (!verification.valid) {
      return res.status(403).json({
        error: verification.reason,
        code: 'INVALID_QR_TOKEN',
      });
    }

    // 2. Confirm workstation exists in registry
    const workstation = await repo.getWorkstationById(verification.workstationId);
    if (!workstation) {
      return res.status(404).json({
        error: `Workstation ${verification.workstationId} is not registered.`,
        code: 'WORKSTATION_NOT_FOUND',
      });
    }

    // 3. Validate formType and issue category
    if (!FORM_TYPES.includes(formType)) {
      return res.status(400).json({ error: 'Form type must be either "Concern" or "Report".' });
    }
    if (!category || typeof category !== 'string' || !category.trim()) {
      return res.status(400).json({ error: 'Please select an issue category.' });
    }

    // 4. Duplicate ticket check
    const activeTickets = await repo.getActiveTicketsForWorkstation(workstation.id);
    if (activeTickets.length > 0 && !allowDuplicate) {
      return res.status(409).json({
        error: `An active ticket (${activeTickets[0].id}) already exists for ${workstation.id}.`,
        code: 'DUPLICATE_ACTIVE_TICKET',
        activeTicket: activeTickets[0],
      });
    }

    // 5. Save ticket in Firestore
    const ticket = await repo.createTicket({
      workstationId: workstation.id,
      labRoom: workstation.labRoom,
      formType,
      category: category.trim(),
      description: String(description || '').trim(),
      reporterName: String(reporterName || 'Anonymous Student').trim() || 'Anonymous Student',
      studentId: String(studentId || '').trim(),
      photoBase64: photoBase64 || null,
      status: 'Open',
    });

    // 6. Update workstation status to "Reported Issue"
    await repo.updateWorkstation(workstation.id, { status: 'Reported Issue' });

    // 7. Dispatch real-time notification to IT staff
    const notification = await dispatchNewTicketAlert(ticket);

    res.status(201).json({
      ticket,
      notification,
      message: 'Issue reported successfully. IT staff have been notified.',
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tickets/:id - Update ticket status & resolution notes
router.patch('/:id', async (req, res, next) => {
  try {
    const existing = await repo.getTicketById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Ticket not found.' });
    }

    const updates = {};
    if (req.body.status !== undefined) {
      if (!TICKET_STATUSES.includes(req.body.status)) {
        return res.status(400).json({ error: `Invalid status. Allowed: ${TICKET_STATUSES.join(', ')}` });
      }
      updates.status = req.body.status;
    }
    if (req.body.resolutionNotes !== undefined) {
      updates.resolutionNotes = String(req.body.resolutionNotes).trim();
    }

    const updated = await repo.updateTicket(req.params.id, updates);

    // Sync workstation operational status based on remaining active tickets
    const activeTickets = await repo.getActiveTicketsForWorkstation(existing.workstationId);
    if (activeTickets.length === 0) {
      await repo.updateWorkstation(existing.workstationId, { status: 'Operational' });
    } else if (updates.status && updates.status !== 'Resolved') {
      await repo.updateWorkstation(existing.workstationId, { status: 'Reported Issue' });
    }

    res.json({ ticket: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
