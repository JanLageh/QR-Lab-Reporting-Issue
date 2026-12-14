import { Platform } from 'react-native';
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
import { mockBackend } from './mockBackend';

function getDefaultBaseUrl(): string {
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000';
  }
  return 'http://localhost:4000';
}

let apiBaseUrl = getDefaultBaseUrl();
let useMockData = true;

export function getApiBaseUrl(): string {
  return apiBaseUrl;
}

export function setApiBaseUrl(url: string): void {
  apiBaseUrl = url.trim().replace(/\/+$/, '') || getDefaultBaseUrl();
}

export function isMockMode(): boolean {
  return useMockData;
}

export function setMockMode(enabled: boolean): void {
  useMockData = enabled;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`) as Error & {
      status?: number;
      code?: string;
      data?: unknown;
    };
    err.status = response.status;
    err.code = data.code;
    err.data = data;
    throw err;
  }
  return data as T;
}

export const api = {
  health: () =>
    useMockData
      ? mockBackend.health()
      : request<{ status: string; databaseMode: string; timestamp: string }>('/api/health'),

  loginStaff: (email: string, password: string): Promise<StaffAccount> =>
    mockBackend.loginStaff(email, password),

  verifyQrToken: async (token: string): Promise<VerifyResponse> => {
    if (useMockData) return mockBackend.verifyQrToken(token);
    const response = await fetch(`${apiBaseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    const data = await response.json().catch(() => ({ valid: false, error: 'Invalid server response' }));
    return data as VerifyResponse;
  },

  getWorkstations: () =>
    useMockData
      ? mockBackend.getWorkstations()
      : request<{ workstations: Workstation[]; count: number }>('/api/workstations'),

  createWorkstation: (payload: { id: string; labRoom: string; specs: string; status?: WorkstationStatus }) =>
    useMockData
      ? mockBackend.createWorkstation(payload)
      : request<{ workstation: Workstation }>('/api/workstations', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),

  updateWorkstationStatus: (id: string, status: WorkstationStatus) =>
    useMockData
      ? mockBackend.updateWorkstationStatus(id, status)
      : request<{ workstation: Workstation }>(`/api/workstations/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),

  deleteWorkstation: (id: string) =>
    useMockData
      ? mockBackend.deleteWorkstation(id)
      : request<{ deleted: boolean }>(`/api/workstations/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        }),

  getTickets: (status?: string, formType?: string) => {
    if (useMockData) return mockBackend.getTickets(status, formType);
    const params = new URLSearchParams();
    if (status && status !== 'All') params.set('status', status);
    if (formType && formType !== 'All') params.set('formType', formType);
    const qs = params.toString();
    return request<{ tickets: Ticket[]; summary: TicketSummary }>(`/api/tickets${qs ? `?${qs}` : ''}`);
  },

  submitTicket: (payload: {
    qrToken: string;
    formType: FormType;
    category: string;
    description: string;
    reporterName?: string;
    studentId?: string;
    photoBase64?: string | null;
    allowDuplicate?: boolean;
  }) =>
    useMockData
      ? mockBackend.submitTicket(payload)
      : request<{ ticket: Ticket; notification: StaffNotification; message: string }>('/api/tickets', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),

  updateTicket: (id: string, payload: { status?: TicketStatus; resolutionNotes?: string }) =>
    useMockData
      ? mockBackend.updateTicket(id, payload)
      : request<{ ticket: Ticket }>(`/api/tickets/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),

  getNotifications: () =>
    useMockData
      ? mockBackend.getNotifications()
      : request<{ notifications: StaffNotification[]; unreadCount: number }>('/api/notifications'),

  markNotificationRead: (id: string) =>
    useMockData
      ? mockBackend.markNotificationRead(id)
      : request<{ notification: StaffNotification }>(`/api/notifications/${encodeURIComponent(id)}/read`, {
          method: 'PATCH',
        }),

  markAllNotificationsRead: () => mockBackend.markAllNotificationsRead(),
  deleteTicket: (id: string) => mockBackend.deleteTicket(id),
  resetDemoData: () => mockBackend.resetDemoData(),

  getMockCsvString: () => mockBackend.buildCsvString(),
  getCsvExportUrl: () => `${apiBaseUrl}/api/tickets/export/csv`,
  getPrintSheetUrl: () => `${apiBaseUrl}/api/workstations/qr/print-sheet`,
};
