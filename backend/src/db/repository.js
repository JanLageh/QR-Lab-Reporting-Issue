const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getFirestoreDb, getDatabaseMode } = require('../config/firebase');

const COLLECTIONS = {
  WORKSTATIONS: 'workstations',
  TICKETS: 'tickets',
  NOTIFICATIONS: 'notifications',
};

// Local fallback persistence (used only when Firebase credentials are not yet configured)
const LOCAL_STORE_PATH = path.resolve(__dirname, '../../data/local-store.json');
let memoryStore = null;

function loadLocalStore() {
  if (memoryStore) return memoryStore;
  if (process.env.NODE_ENV === 'test') {
    memoryStore = { workstations: {}, tickets: {}, notifications: {} };
    return memoryStore;
  }
  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      memoryStore = JSON.parse(fs.readFileSync(LOCAL_STORE_PATH, 'utf8'));
      return memoryStore;
    }
  } catch (err) {
    console.warn('[DB] Could not read local store file, starting fresh:', err.message);
  }
  memoryStore = { workstations: {}, tickets: {}, notifications: {} };
  return memoryStore;
}

function saveLocalStore() {
  if (process.env.NODE_ENV === 'test') return;
  try {
    const dir = path.dirname(LOCAL_STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(memoryStore, null, 2), 'utf8');
  } catch (err) {
    console.warn('[DB] Could not persist local store file:', err.message);
  }
}

function resetLocalStore() {
  memoryStore = { workstations: {}, tickets: {}, notifications: {} };
  saveLocalStore();
}

function generateId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

// ---------------- Workstations ----------------

async function getAllWorkstations() {
  const db = getFirestoreDb();
  if (db) {
    const snap = await db.collection(COLLECTIONS.WORKSTATIONS).orderBy('id', 'asc').get();
    return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
  const store = loadLocalStore();
  return Object.values(store.workstations).sort((a, b) => a.id.localeCompare(b.id));
}

async function getWorkstationById(id) {
  const normalizedId = id.toUpperCase().trim();
  const db = getFirestoreDb();
  if (db) {
    const doc = await db.collection(COLLECTIONS.WORKSTATIONS).doc(normalizedId).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  }
  const store = loadLocalStore();
  return store.workstations[normalizedId] || null;
}

async function upsertWorkstation(workstation) {
  const now = new Date().toISOString();
  const record = {
    ...workstation,
    id: workstation.id.toUpperCase().trim(),
    updatedAt: now,
    createdAt: workstation.createdAt || now,
  };
  const db = getFirestoreDb();
  if (db) {
    await db.collection(COLLECTIONS.WORKSTATIONS).doc(record.id).set(record, { merge: true });
    return record;
  }
  const store = loadLocalStore();
  store.workstations[record.id] = { ...(store.workstations[record.id] || {}), ...record };
  saveLocalStore();
  return store.workstations[record.id];
}

async function updateWorkstation(id, updates) {
  const normalizedId = id.toUpperCase().trim();
  const payload = { ...updates, updatedAt: new Date().toISOString() };
  const db = getFirestoreDb();
  if (db) {
    const ref = db.collection(COLLECTIONS.WORKSTATIONS).doc(normalizedId);
    const doc = await ref.get();
    if (!doc.exists) return null;
    await ref.update(payload);
    const updated = await ref.get();
    return { id: updated.id, ...updated.data() };
  }
  const store = loadLocalStore();
  if (!store.workstations[normalizedId]) return null;
  store.workstations[normalizedId] = { ...store.workstations[normalizedId], ...payload };
  saveLocalStore();
  return store.workstations[normalizedId];
}

async function deleteWorkstation(id) {
  const normalizedId = id.toUpperCase().trim();
  const db = getFirestoreDb();
  if (db) {
    const ref = db.collection(COLLECTIONS.WORKSTATIONS).doc(normalizedId);
    const doc = await ref.get();
    if (!doc.exists) return false;
    await ref.delete();
    return true;
  }
  const store = loadLocalStore();
  if (!store.workstations[normalizedId]) return false;
  delete store.workstations[normalizedId];
  saveLocalStore();
  return true;
}

// ---------------- Tickets ----------------

async function getAllTickets(filters = {}) {
  const db = getFirestoreDb();
  let items = [];
  if (db) {
    const snap = await db.collection(COLLECTIONS.TICKETS).orderBy('createdAt', 'desc').get();
    items = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  } else {
    const store = loadLocalStore();
    items = Object.values(store.tickets).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  if (filters.status && filters.status !== 'All') {
    items = items.filter((t) => t.status === filters.status);
  }
  if (filters.workstationId) {
    const target = filters.workstationId.toUpperCase().trim();
    items = items.filter((t) => t.workstationId === target);
  }
  if (filters.labRoom) {
    const target = filters.labRoom.toLowerCase().trim();
    items = items.filter((t) => (t.labRoom || '').toLowerCase().includes(target));
  }
  if (filters.category) {
    items = items.filter((t) => t.category === filters.category);
  }
  if (filters.formType && filters.formType !== 'All') {
    items = items.filter((t) => t.formType === filters.formType);
  }
  return items;
}

async function getTicketById(id) {
  const db = getFirestoreDb();
  if (db) {
    const doc = await db.collection(COLLECTIONS.TICKETS).doc(id).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
  }
  const store = loadLocalStore();
  return store.tickets[id] || null;
}

async function getActiveTicketsForWorkstation(workstationId) {
  const normalizedId = workstationId.toUpperCase().trim();
  const tickets = await getAllTickets({ workstationId: normalizedId });
  return tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress');
}

async function createTicket(ticketData) {
  const now = new Date().toISOString();
  const id = ticketData.id || generateId('TKT');
  const record = {
    id,
    workstationId: ticketData.workstationId.toUpperCase().trim(),
    labRoom: ticketData.labRoom,
    formType: ticketData.formType === 'Concern' ? 'Concern' : 'Report',
    category: ticketData.category,
    description: ticketData.description || '',
    reporterName: ticketData.reporterName || 'Anonymous Student',
    studentId: ticketData.studentId || '',
    photoBase64: ticketData.photoBase64 || null,
    status: ticketData.status || 'Open',
    resolutionNotes: ticketData.resolutionNotes || '',
    createdAt: ticketData.createdAt || now,
    updatedAt: now,
    resolvedAt: ticketData.status === 'Resolved' ? now : null,
  };

  const db = getFirestoreDb();
  if (db) {
    await db.collection(COLLECTIONS.TICKETS).doc(id).set(record);
    return record;
  }
  const store = loadLocalStore();
  store.tickets[id] = record;
  saveLocalStore();
  return record;
}

async function updateTicket(id, updates) {
  const now = new Date().toISOString();
  const payload = { ...updates, updatedAt: now };
  if (updates.status === 'Resolved') {
    payload.resolvedAt = now;
  } else if (updates.status === 'Open' || updates.status === 'In Progress') {
    payload.resolvedAt = null;
  }

  const db = getFirestoreDb();
  if (db) {
    const ref = db.collection(COLLECTIONS.TICKETS).doc(id);
    const doc = await ref.get();
    if (!doc.exists) return null;
    await ref.update(payload);
    const updated = await ref.get();
    return { id: updated.id, ...updated.data() };
  }
  const store = loadLocalStore();
  if (!store.tickets[id]) return null;
  store.tickets[id] = { ...store.tickets[id], ...payload };
  saveLocalStore();
  return store.tickets[id];
}

// ---------------- Notifications ----------------

async function createNotification(notificationData) {
  const now = new Date().toISOString();
  const id = generateId('NTF');
  const record = {
    id,
    ticketId: notificationData.ticketId,
    workstationId: notificationData.workstationId,
    labRoom: notificationData.labRoom,
    formType: notificationData.formType || 'Report',
    category: notificationData.category,
    message: notificationData.message,
    channels: notificationData.channels || ['in-app'],
    deliveryStatus: notificationData.deliveryStatus || { inApp: 'sent' },
    read: false,
    createdAt: now,
  };

  const db = getFirestoreDb();
  if (db) {
    await db.collection(COLLECTIONS.NOTIFICATIONS).doc(id).set(record);
    return record;
  }
  const store = loadLocalStore();
  store.notifications[id] = record;
  saveLocalStore();
  return record;
}

async function getAllNotifications(limit = 50) {
  const db = getFirestoreDb();
  if (db) {
    const snap = await db
      .collection(COLLECTIONS.NOTIFICATIONS)
      .orderBy('createdAt', 'desc')
      .limit(limit)
      .get();
    return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
  const store = loadLocalStore();
  return Object.values(store.notifications)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}

async function markNotificationRead(id) {
  const db = getFirestoreDb();
  if (db) {
    const ref = db.collection(COLLECTIONS.NOTIFICATIONS).doc(id);
    const doc = await ref.get();
    if (!doc.exists) return null;
    await ref.update({ read: true });
    const updated = await ref.get();
    return { id: updated.id, ...updated.data() };
  }
  const store = loadLocalStore();
  if (!store.notifications[id]) return null;
  store.notifications[id].read = true;
  saveLocalStore();
  return store.notifications[id];
}

module.exports = {
  COLLECTIONS,
  getDatabaseMode,
  resetLocalStore,
  getAllWorkstations,
  getWorkstationById,
  upsertWorkstation,
  updateWorkstation,
  deleteWorkstation,
  getAllTickets,
  getTicketById,
  getActiveTicketsForWorkstation,
  createTicket,
  updateTicket,
  createNotification,
  getAllNotifications,
  markNotificationRead,
};
