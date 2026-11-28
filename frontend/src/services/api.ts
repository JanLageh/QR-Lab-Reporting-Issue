import { Platform } from 'react-native';
import {
  StaffNotification,
  Ticket,
  TicketStatus,
  TicketSummary,
  VerifyResponse,
  Workstation,
  WorkstationStatus,
} from '../types';

function getDefaultBaseUrl(): string {
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:4000';
  }
  return 'http://localhost:4000';
}

let apiBaseUrl = getDefaultBaseUrl();

export function getApiBaseUrl(): string {
  return apiBaseUrl;
}

export function setApiBaseUrl(url: string): void {
  apiBaseUrl = url.trim().replace(/\/+$/, '') || getDefaultBaseUrl();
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
    request<{ status: string; databaseMode: string; timestamp: string }>('/api/health'),

  verifyQrToken: async (token: string): Promise<VerifyResponse> => {
    const response = await fetch(`${apiBaseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
    const data = await response.json().catch(() => ({ valid: false, error: 'Invalid server response' }));
    return data as VerifyResponse;
  },

  getWorkstations: () =>
    request<{ workstations: Workstation[]; count: number }>('/api/workstations'),

  createWorkstation: (payload: { id: string; labRoom: string; specs: string; status?: WorkstationStatus }) =>
    request<{ workstation: Workstation }>('/api/workstations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateWorkstationStatus: (id: string, status: WorkstationStatus) =>
    request<{ workstation: Workstation }>(`/api/workstations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteWorkstation: (id: string) =>
    request<{ deleted: boolean }>(`/api/workstations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getTickets: (status?: string) => {
    const query = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
    return request<{ tickets: Ticket[]; summary: TicketSummary }>(`/api/tickets${query}`);
  },

  submitTicket: (payload: {
    qrToken: string;
    category: string;
    description: string;
    reporterName?: string;
    studentId?: string;
    photoBase64?: string | null;
    allowDuplicate?: boolean;
  }) =>
    request<{ ticket: Ticket; notification: StaffNotification; message: string }>('/api/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTicket: (id: string, payload: { status?: TicketStatus; resolutionNotes?: string }) =>
    request<{ ticket: Ticket }>(`/api/tickets/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getNotifications: () =>
    request<{ notifications: StaffNotification[]; unreadCount: number }>('/api/notifications'),

  markNotificationRead: (id: string) =>
    request<{ notification: StaffNotification }>(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    }),

  getCsvExportUrl: () => `${apiBaseUrl}/api/tickets/export/csv`,
  getPrintSheetUrl: () => `${apiBaseUrl}/api/workstations/qr/print-sheet`,
};
