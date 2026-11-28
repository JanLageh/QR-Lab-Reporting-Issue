const express = require('express');
const router = express.Router();
const { verifyQrToken } = require('../services/qrTokenService');
const repo = require('../db/repository');

async function handleVerify(rawToken, res) {
  const result = verifyQrToken(rawToken);
  if (!result.valid) {
    return res.status(400).json({
      valid: false,
      error: result.reason,
    });
  }

  const workstation = await repo.getWorkstationById(result.workstationId);
  if (!workstation) {
    return res.status(404).json({
      valid: false,
      error: `Workstation "${result.workstationId}" is not registered in the asset registry.`,
    });
  }

  const activeTickets = await repo.getActiveTicketsForWorkstation(workstation.id);

  return res.json({
    valid: true,
    token: result.token,
    workstation,
    hasActiveTicket: activeTickets.length > 0,
    activeTickets,
    activeTicket: activeTickets[0] || null,
  });
}

// POST /api/verify  { token: "https://labreport.local/r/QRLAB:LAB1-PC01:8c4e19" }
router.post('/', async (req, res, next) => {
  try {
    const rawToken = req.body?.token || req.body?.qrData || '';
    await handleVerify(rawToken, res);
  } catch (err) {
    next(err);
  }
});

// GET /api/verify/:token
router.get('/:token', async (req, res, next) => {
  try {
    await handleVerify(req.params.token, res);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
