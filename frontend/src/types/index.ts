export type WorkstationStatus = 'Operational' | 'Reported Issue' | 'Out of Service';
export type TicketStatus = 'Open' | 'In Progress' | 'Resolved';

export interface Workstation {
  id: string;
  labRoom: string;
  specs: string;
  status: WorkstationStatus;
  qrToken: string;
  qrUrl: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Ticket {
  id: string;
  workstationId: string;
  labRoom: string;
  category: string;
  description: string;
  reporterName: string;
  studentId?: string;
  photoBase64?: string | null;
  status: TicketStatus;
  resolutionNotes: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
}

export interface TicketSummary {
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
}

export interface VerifyResponse {
  valid: boolean;
  token?: string;
  workstation?: Workstation;
  hasActiveTicket?: boolean;
  activeTicket?: Ticket | null;
  activeTickets?: Ticket[];
  error?: string;
}

export interface StaffNotification {
  id: string;
  ticketId: string;
  workstationId: string;
  labRoom: string;
  category: string;
  message: string;
  channels: string[];
  deliveryStatus: Record<string, string>;
  read: boolean;
  createdAt: string;
}

export const ISSUE_CATEGORIES = [
  'Network / No Internet',
  'Keyboard / Mouse',
  'Display / Monitor',
  'Software / OS Error',
  'Power Issue',
  'Audio / Peripherals',
  'Other',
] as const;
