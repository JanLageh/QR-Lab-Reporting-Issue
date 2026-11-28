const express = require('express');
const router = express.Router();
const repo = require('../db/repository');

// GET /api/notifications
router.get('/', async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit || '50', 10);
    const notifications = await repo.getAllNotifications(limit);
    const unreadCount = notifications.filter((n) => !n.read).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req, res, next) => {
  try {
    const updated = await repo.markNotificationRead(req.params.id);
    if (!updated) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
