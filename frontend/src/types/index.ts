export type WorkstationStatus = 'Operational' | 'Reported Issue' | 'Out of Service';
export type TicketStatus = 'Open' | 'In Progress' | 'Resolved';
export type FormType = 'Concern' | 'Report';
export type UserRole = 'student' | 'staff';

export interface StaffAccount {
  email: string;
  name: string;
  roleTitle: string;
}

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
  formType: FormType;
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
  concerns: number;
  reports: number;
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
  formType: FormType;
  category: string;
  message: string;
  channels: string[];
  deliveryStatus: Record<string, string>;
  read: boolean;
  createdAt: string;
}

export const CONCERN_CATEGORIES = [
  'Mouse / Keyboard Sometimes Stops',
  'Computer Randomly Shutting Down',
  'Slow / Freezing Performance',
  'Intermittent Internet / Wi-Fi',
  'Software / App Crashing',
  'Display Flickering',
  'Other Concern',
] as const;

export const REPORT_CATEGORIES = [
  'Missing Mouse / Keyboard',
  'Computer Not Turning On',
  'No Display / Broken Monitor',
  'No Internet / Missing Cable',
  'Damaged Hardware / Port',
  'OS Won\'t Boot / Blue Screen',
  'Other Report',
] as const;

export const ISSUE_CATEGORIES = [...CONCERN_CATEGORIES, ...REPORT_CATEGORIES] as const;
