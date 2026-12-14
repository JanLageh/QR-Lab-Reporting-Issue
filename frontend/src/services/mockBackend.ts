import {
  FormType,
  StaffAccount,
  StaffNotification,
  Ticket,
  TicketStatus,
  TicketSummary,
  VerifyResponse,
  Workstation,
  WorkstationStatus,
} from '../types';

function makeMockSig(workstationId: string): string {
  let hash = 0x811c9dc5;
  const input = `QRLAB:${workstationId.toUpperCase()}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

function makeQrToken(id: string): string {
  const norm = id.toUpperCase().trim();
  return `QRLAB:${norm}:${makeMockSig(norm)}`;
}

function makeQrUrl(id: string): string {
  return `https://labreport.local/r/${makeQrToken(id)}`;
}

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

const initialWorkstations: Workstation[] = [
  {
    id: 'LAB1-PC01',
    labRoom: 'Computer Lab 1',
    specs: 'Intel Core i5-12400, 16GB RAM, 512GB SSD, Windows 11',
    status: 'Reported Issue',
    qrToken: makeQrToken('LAB1-PC01'),
    qrUrl: makeQrUrl('LAB1-PC01'),
    createdAt: minsAgo(1440),
  },
  {
    id: 'LAB1-PC02',
    labRoom: 'Computer Lab 1',
    specs: 'Intel Core i5-12400, 16GB RAM, 512GB SSD, Windows 11',
    status: 'Operational',
    qrToken: makeQrToken('LAB1-PC02'),
    qrUrl: makeQrUrl('LAB1-PC02'),
    createdAt: minsAgo(1440),
  },
  {
    id: 'LAB1-PC08',
    labRoom: 'Computer Lab 1',
    specs: 'Intel Core i5-12400, 16GB RAM, 512GB SSD, Windows 11',
    status: 'Reported Issue',
    qrToken: makeQrToken('LAB1-PC08'),
    qrUrl: makeQrUrl('LAB1-PC08'),
    createdAt: minsAgo(1440),
  },
  {
    id: 'LAB1-PC12',
    labRoom: 'Computer Lab 1',
    specs: 'Intel Core i5-12400, 16GB RAM, 512GB SSD, Windows 11',
    status: 'Out of Service',
    qrToken: makeQrToken('LAB1-PC12'),
    qrUrl: makeQrUrl('LAB1-PC12'),
    createdAt: minsAgo(1440),
  },
  {
    id: 'LAB2-PC05',
    labRoom: 'Computer Lab 2',
    specs: 'Intel Core i7-12700, 16GB RAM, 1TB NVMe, Windows 11',
    status: 'Operational',
    qrToken: makeQrToken('LAB2-PC05'),
    qrUrl: makeQrUrl('LAB2-PC05'),
    createdAt: minsAgo(1440),
  },
  {
    id: 'LAB2-PC14',
    labRoom: 'Computer Lab 2',
    specs: 'Intel Core i7-12700, 16GB RAM, 1TB NVMe, Windows 11',
    status: 'Operational',
    qrToken: makeQrToken('LAB2-PC14'),
    qrUrl: makeQrUrl('LAB2-PC14'),
    createdAt: minsAgo(1440),
  },
  {
    id: 'LAB2-PC19',
    labRoom: 'Computer Lab 2',
    specs: 'Intel Core i7-12700, 16GB RAM, 1TB NVMe, Windows 11',
    status: 'Reported Issue',
    qrToken: makeQrToken('LAB2-PC19'),
    qrUrl: makeQrUrl('LAB2-PC19'),
    createdAt: minsAgo(1440),
  },
  {
    id: 'LAB3-PC03',
    labRoom: 'Computer Lab 3',
    specs: 'AMD Ryzen 5 5600G, 16GB RAM, 512GB NVMe, Ubuntu 24.04',
    status: 'Operational',
    qrToken: makeQrToken('LAB3-PC03'),
    qrUrl: makeQrUrl('LAB3-PC03'),
    createdAt: minsAgo(1440),
  },
];

const initialTickets: Ticket[] = [
  {
    id: 'TKT-MOCK-01',
    workstationId: 'LAB1-PC01',
    labRoom: 'Computer Lab 1',
    formType: 'Report',
    category: 'Missing Mouse / Keyboard',
    description: 'The USB mouse is completely missing from the desk.',
    reporterName: 'CS41A Student',
    studentId: '2023-00412',
    status: 'Open',
    resolutionNotes: '',
    createdAt: minsAgo(18),
    updatedAt: minsAgo(18),
    resolvedAt: null,
  },
  {
    id: 'TKT-MOCK-02',
    workstationId: 'LAB1-PC08',
    labRoom: 'Computer Lab 1',
    formType: 'Concern',
    category: 'Mouse / Keyboard Sometimes Stops',
    description: 'Mouse cursor randomly freezes for a few seconds during class.',
    reporterName: 'Lab Student',
    studentId: '2023-00715',
    status: 'In Progress',
    resolutionNotes: 'Replacement USB optical mouse assigned to on-duty technician.',
    createdAt: minsAgo(45),
    updatedAt: minsAgo(25),
    resolvedAt: null,
  },
  {
    id: 'TKT-MOCK-03',
    workstationId: 'LAB2-PC19',
    labRoom: 'Computer Lab 2',
    formType: 'Concern',
    category: 'Computer Randomly Shutting Down',
    description: 'PC shuts down by itself after about 15 minutes of use.',
    reporterName: 'Maria Santos',
    studentId: '2023-00891',
    status: 'Open',
    resolutionNotes: '',
    createdAt: minsAgo(62),
    updatedAt: minsAgo(62),
    resolvedAt: null,
  },
  {
    id: 'TKT-MOCK-04',
    workstationId: 'LAB1-PC12',
    labRoom: 'Computer Lab 1',
    formType: 'Report',
    category: 'Computer Not Turning On',
    description: 'System unit does not power on even with working AVR outlet.',
    reporterName: 'Mark Villanueva',
    studentId: '2022-01105',
    status: 'In Progress',
    resolutionNotes: 'Suspected faulty PSU. Pulled unit for bench testing.',
    createdAt: minsAgo(190),
    updatedAt: minsAgo(120),
    resolvedAt: null,
  },
  {
    id: 'TKT-MOCK-05',
    workstationId: 'LAB2-PC14',
    labRoom: 'Computer Lab 2',
    formType: 'Concern',
    category: 'Software / App Crashing',
    description: 'IDE crashes on startup during lab exercise.',
    reporterName: 'BSCS Student',
    studentId: '2023-00219',
    status: 'Resolved',
    resolutionNotes: 'Cleared corrupted IDE cache and updated JDK runtime.',
    createdAt: minsAgo(360),
    updatedAt: minsAgo(300),
    resolvedAt: minsAgo(300),
  },
];

const initialNotifications: StaffNotification[] = [
  {
    id: 'NTF-MOCK-01',
    ticketId: 'TKT-MOCK-01',
    workstationId: 'LAB1-PC01',
    labRoom: 'Computer Lab 1',
    formType: 'Report',
    category: 'Missing Mouse / Keyboard',
    message: '[REPORT | LAB1-PC01 | Computer Lab 1] Missing Mouse / Keyboard: The USB mouse is completely missing from the desk.',
    channels: ['in-app', 'webhook', 'email'],
    deliveryStatus: { inApp: 'sent', webhook: 'sent', email: 'sent' },
    read: false,
    createdAt: minsAgo(18),
  },
  {
    id: 'NTF-MOCK-02',
    ticketId: 'TKT-MOCK-03',
    workstationId: 'LAB2-PC19',
    labRoom: 'Computer Lab 2',
    formType: 'Concern',
    category: 'Computer Randomly Shutting Down',
    message: '[CONCERN | LAB2-PC19 | Computer Lab 2] Computer Randomly Shutting Down: PC shuts down by itself after about 15 minutes of use.',
    channels: ['in-app', 'webhook'],
    deliveryStatus: { inApp: 'sent', webhook: 'sent' },
    read: false,
    createdAt: minsAgo(62),
  },
  {
    id: 'NTF-MOCK-03',
    ticketId: 'TKT-MOCK-02',
    workstationId: 'LAB1-PC08',
    labRoom: 'Computer Lab 1',
    formType: 'Concern',
    category: 'Mouse / Keyboard Sometimes Stops',
    message: '[CONCERN | LAB1-PC08 | Computer Lab 1] Mouse / Keyboard Sometimes Stops: Mouse cursor randomly freezes for a few seconds during class.',
    channels: ['in-app', 'email'],
    deliveryStatus: { inApp: 'sent', email: 'sent' },
    read: true,
    createdAt: minsAgo(45),
  },
  {
    id: 'NTF-MOCK-04',
    ticketId: 'TKT-MOCK-04',
    workstationId: 'LAB1-PC12',
    labRoom: 'Computer Lab 1',
    formType: 'Report',
    category: 'Computer Not Turning On',
    message: '[REPORT | LAB1-PC12 | Computer Lab 1] Computer Not Turning On: System unit does not power on even with working AVR outlet.',
    channels: ['in-app', 'webhook', 'email'],
    deliveryStatus: { inApp: 'sent', webhook: 'sent', email: 'sent' },
    read: true,
    createdAt: minsAgo(190),
  },
];

let workstationsStore: Workstation[] = [...initialWorkstations];
let ticketsStore: Ticket[] = [...initialTickets];
let notificationsStore: StaffNotification[] = [...initialNotifications];
let ticketCounter = 6;
let notifCounter = 5;

function extractToken(rawInput: string): string {
  const trimmed = rawInput.trim();
  const match = trimmed.match(/\/r\/([^?#\s]+)/i);
  return match && match[1] ? match[1].trim() : trimmed;
}

function escapeCsv(val: unknown): string {
  const s = String(val ?? '');
  return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
}

export const mockBackend = {
  health: async () => ({
    status: 'ok',
    databaseMode: 'mock-data',
    timestamp: new Date().toISOString(),
  }),

  loginStaff: async (email: string, password: string): Promise<StaffAccount> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password.trim()) {
      throw new Error('Please enter your IT Staff email and password.');
    }
    if (
      (cleanEmail === 'staff@lab.edu' && password === 'staff123') ||
      (cleanEmail === 'admin@lab.edu' && password === 'admin123')
    ) {
      return {
        email: cleanEmail,
        name: cleanEmail === 'admin@lab.edu' ? 'IT Lab Administrator' : 'On-Duty IT Technician',
        roleTitle: 'IT Support Staff',
      };
    }
    throw new Error('Invalid credentials. Use demo account: staff@lab.edu / staff123');
  },

  verifyQrToken: async (rawInput: string): Promise<VerifyResponse> => {
    const token = extractToken(rawInput);
    const parts = token.split(':');
    if (parts.length !== 3) {
      return {
        valid: false,
        error: 'Invalid QR code format. Expected QRLAB:<WORKSTATION_ID>:<SIGNATURE>.',
      };
    }

    const [prefix, rawId, providedSig] = parts;
    if (prefix !== 'QRLAB') {
      return {
        valid: false,
        error: `Unrecognized QR prefix "${prefix}". This QR code does not belong to the Computer Lab Issue Reporting System.`,
      };
    }

    const wsId = rawId.toUpperCase().trim();
    const expectedSig = makeMockSig(wsId);
    if (providedSig.toLowerCase() !== expectedSig.toLowerCase()) {
      return {
        valid: false,
        error: 'Signature verification failed. This QR code may have been altered or forged.',
      };
    }

    const workstation = workstationsStore.find((w) => w.id === wsId);
    if (!workstation) {
      return {
        valid: false,
        error: `Workstation "${wsId}" is not registered in the asset registry.`,
      };
    }

    const activeTickets = ticketsStore.filter(
      (t) => t.workstationId === wsId && (t.status === 'Open' || t.status === 'In Progress')
    );

    return {
      valid: true,
      token: makeQrToken(wsId),
      workstation,
      hasActiveTicket: activeTickets.length > 0,
      activeTickets,
      activeTicket: activeTickets[0] || null,
    };
  },

  getWorkstations: async () => ({
    workstations: [...workstationsStore].sort((a, b) => a.id.localeCompare(b.id)),
    count: workstationsStore.length,
  }),

  createWorkstation: async (payload: {
    id: string;
    labRoom: string;
    specs: string;
    status?: WorkstationStatus;
  }) => {
    const id = payload.id.toUpperCase().trim();
    if (!/^[A-Z0-9]+-[A-Z0-9]+$/.test(id)) {
      throw new Error('Invalid Workstation ID. Use format like LAB1-PC15.');
    }
    if (workstationsStore.some((w) => w.id === id)) {
      throw new Error(`Workstation ${id} is already registered.`);
    }
    const created: Workstation = {
      id,
      labRoom: payload.labRoom.trim(),
      specs: payload.specs.trim(),
      status: payload.status || 'Operational',
      qrToken: makeQrToken(id),
      qrUrl: makeQrUrl(id),
      createdAt: new Date().toISOString(),
    };
    workstationsStore = [created, ...workstationsStore];
    return { workstation: created };
  },

  updateWorkstationStatus: async (id: string, status: WorkstationStatus) => {
    const idx = workstationsStore.findIndex((w) => w.id === id.toUpperCase());
    if (idx === -1) throw new Error('Workstation not found.');
    workstationsStore[idx] = { ...workstationsStore[idx], status, updatedAt: new Date().toISOString() };
    return { workstation: workstationsStore[idx] };
  },

  deleteWorkstation: async (id: string) => {
    workstationsStore = workstationsStore.filter((w) => w.id !== id.toUpperCase());
    return { deleted: true };
  },

  getTickets: async (status?: string, formType?: string) => {
    const summary: TicketSummary = {
      total: ticketsStore.length,
      open: ticketsStore.filter((t) => t.status === 'Open').length,
      inProgress: ticketsStore.filter((t) => t.status === 'In Progress').length,
      resolved: ticketsStore.filter((t) => t.status === 'Resolved').length,
      concerns: ticketsStore.filter((t) => t.formType === 'Concern').length,
      reports: ticketsStore.filter((t) => t.formType === 'Report').length,
    };
    let filtered = [...ticketsStore];
    if (status && status !== 'All') {
      filtered = filtered.filter((t) => t.status === status);
    }
    if (formType && formType !== 'All') {
      filtered = filtered.filter((t) => t.formType === formType);
    }
    return { tickets: filtered, summary };
  },

  submitTicket: async (payload: {
    qrToken: string;
    formType: FormType;
    category: string;
    description: string;
    reporterName?: string;
    studentId?: string;
    photoBase64?: string | null;
    allowDuplicate?: boolean;
  }) => {
    const check = await mockBackend.verifyQrToken(payload.qrToken);
    if (!check.valid || !check.workstation) {
      throw new Error(check.error || 'Invalid QR token.');
    }
    if (check.hasActiveTicket && !payload.allowDuplicate) {
      throw new Error(`An active ticket already exists for ${check.workstation.id}.`);
    }

    const ts = new Date().toISOString();
    const formType: FormType = payload.formType === 'Concern' ? 'Concern' : 'Report';
    const ticket: Ticket = {
      id: `TKT-MOCK-${String(ticketCounter++).padStart(2, '0')}`,
      workstationId: check.workstation.id,
      labRoom: check.workstation.labRoom,
      formType,
      category: payload.category,
      description: payload.description.trim(),
      reporterName: payload.reporterName?.trim() || 'Anonymous Student',
      studentId: payload.studentId?.trim() || '',
      photoBase64: payload.photoBase64 || null,
      status: 'Open',
      resolutionNotes: '',
      createdAt: ts,
      updatedAt: ts,
      resolvedAt: null,
    };

    ticketsStore = [ticket, ...ticketsStore];
    await mockBackend.updateWorkstationStatus(check.workstation.id, 'Reported Issue');

    const typeTag = formType === 'Concern' ? 'CONCERN' : 'REPORT';
    const notification: StaffNotification = {
      id: `NTF-MOCK-${String(notifCounter++).padStart(2, '0')}`,
      ticketId: ticket.id,
      workstationId: ticket.workstationId,
      labRoom: ticket.labRoom,
      formType,
      category: ticket.category,
      message: `[${typeTag} | ${ticket.workstationId} | ${ticket.labRoom}] ${ticket.category}: ${
        ticket.description || 'No additional notes provided'
      }`,
      channels: ['in-app', 'webhook', 'email'],
      deliveryStatus: { inApp: 'sent', webhook: 'simulated', email: 'simulated' },
      read: false,
      createdAt: ts,
    };

    notificationsStore = [notification, ...notificationsStore];
    return {
      ticket,
      notification,
      message: `${formType} sent to IT Staff account successfully.`,
    };
  },

  updateTicket: async (id: string, payload: { status?: TicketStatus; resolutionNotes?: string }) => {
    const idx = ticketsStore.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error('Ticket not found.');
    const ts = new Date().toISOString();
    const updated: Ticket = {
      ...ticketsStore[idx],
      ...(payload.status ? { status: payload.status } : {}),
      ...(payload.resolutionNotes !== undefined ? { resolutionNotes: payload.resolutionNotes } : {}),
      updatedAt: ts,
      resolvedAt: payload.status === 'Resolved' ? ts : payload.status ? null : ticketsStore[idx].resolvedAt,
    };
    ticketsStore[idx] = updated;

    const stillActive = ticketsStore.some(
      (t) =>
        t.workstationId === updated.workstationId &&
        (t.status === 'Open' || t.status === 'In Progress')
    );
    await mockBackend.updateWorkstationStatus(
      updated.workstationId,
      stillActive ? 'Reported Issue' : 'Operational'
    );

    return { ticket: updated };
  },

  getNotifications: async () => ({
    notifications: [...notificationsStore],
    unreadCount: notificationsStore.filter((n) => !n.read).length,
  }),

  markNotificationRead: async (id: string) => {
    const idx = notificationsStore.findIndex((n) => n.id === id);
    if (idx === -1) throw new Error('Notification not found.');
    notificationsStore[idx] = { ...notificationsStore[idx], read: true };
    return { notification: notificationsStore[idx] };
  },

  markAllNotificationsRead: async () => {
    notificationsStore = notificationsStore.map((n) => ({ ...n, read: true }));
    return { notifications: [...notificationsStore], unreadCount: 0 };
  },

  deleteTicket: async (id: string) => {
    const existing = ticketsStore.find((t) => t.id === id);
    ticketsStore = ticketsStore.filter((t) => t.id !== id);
    if (existing) {
      const stillActive = ticketsStore.some(
        (t) =>
          t.workstationId === existing.workstationId &&
          (t.status === 'Open' || t.status === 'In Progress')
      );
      if (!stillActive) {
        await mockBackend.updateWorkstationStatus(existing.workstationId, 'Operational').catch(() => {});
      }
    }
    return { deleted: true };
  },

  resetDemoData: async () => {
    workstationsStore = [...initialWorkstations];
    ticketsStore = [...initialTickets];
    notificationsStore = [...initialNotifications];
    ticketCounter = 6;
    notifCounter = 5;
    return { reset: true };
  },

  buildCsvString: () => {
    const headers = [
      'Ticket ID',
      'Form Type',
      'Workstation ID',
      'Laboratory',
      'Issue Category',
      'Description',
      'Status',
      'Reporter',
      'Resolution Notes',
      'Created At',
      'Resolved At',
    ];
    const rows = ticketsStore.map((t) =>
      [
        t.id,
        t.formType,
        t.workstationId,
        t.labRoom,
        t.category,
        t.description,
        t.status,
        t.reporterName,
        t.resolutionNotes,
        t.createdAt,
        t.resolvedAt || '',
      ]
        .map(escapeCsv)
        .join(',')
    );
    return [headers.join(','), ...rows].join('\n');
  },
};
