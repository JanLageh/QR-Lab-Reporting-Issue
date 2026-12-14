import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, isMockMode } from '../services/api';
import { CARD_SHADOW, COLORS } from '../theme/colors';
import { FormType, Ticket, TicketStatus, TicketSummary } from '../types';

const STATUS_FILTERS: Array<'All' | TicketStatus> = ['All', 'Open', 'In Progress', 'Resolved'];
const TYPE_FILTERS: Array<'All' | FormType> = ['All', 'Report', 'Concern'];

function statusBadgeColors(status: TicketStatus) {
  switch (status) {
    case 'Open':
      return { bg: COLORS.dangerLight, text: COLORS.danger };
    case 'In Progress':
      return { bg: COLORS.warningLight, text: COLORS.warning };
    case 'Resolved':
      return { bg: COLORS.successLight, text: COLORS.success };
  }
}

export function AdminDashboardScreen({ refreshTrigger }: { refreshTrigger: number }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [summary, setSummary] = useState<TicketSummary>({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    concerns: 0,
    reports: 0,
  });
  const [filter, setFilter] = useState<'All' | TicketStatus>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | FormType>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Expanded ticket detail modal
  const [detailTicket, setDetailTicket] = useState<Ticket | null>(null);

  // Resolution modal
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [nextStatus, setNextStatus] = useState<TicketStatus>('In Progress');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadTickets = useCallback(async () => {
    try {
      const res = await api.getTickets(filter, typeFilter);
      setTickets(res.tickets);
      setSummary(res.summary);
    } catch (err: any) {
      console.warn('Failed to load tickets:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter, typeFilter]);

  useEffect(() => {
    loadTickets();
    const timer = setInterval(loadTickets, 10000);
    return () => clearInterval(timer);
  }, [loadTickets, refreshTrigger]);

  function openUpdateModal(ticket: Ticket) {
    setSelectedTicket(ticket);
    setNextStatus(ticket.status === 'Open' ? 'In Progress' : 'Resolved');
    setResolutionNotes(ticket.resolutionNotes || '');
  }

  async function handleSaveUpdate() {
    if (!selectedTicket) return;
    setSaving(true);
    try {
      await api.updateTicket(selectedTicket.id, {
        status: nextStatus,
        resolutionNotes,
      });
      setSelectedTicket(null);
      await loadTickets();
    } catch (err: any) {
      Alert.alert('Update Failed', err.message || 'Could not update ticket.');
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatus(ticket: Ticket, status: TicketStatus) {
    setSaving(true);
    try {
      await api.updateTicket(ticket.id, { status });
      setDetailTicket(null);
      await loadTickets();
    } catch (err: any) {
      Alert.alert('Update Failed', err.message || 'Could not update ticket.');
    } finally {
      setSaving(false);
    }
  }

  async function handleExportCsv() {
    if (isMockMode()) {
      const csv = api.getMockCsvString();
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `lab-maintenance-logs-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
        return;
      }
      try {
        await Share.share({
          title: 'Lab Maintenance Logs (CSV)',
          message: csv,
        });
      } catch {
        Alert.alert('CSV Maintenance Log', csv.slice(0, 600));
      }
      return;
    }
    const url = api.getCsvExportUrl();
    Linking.openURL(url).catch(() => {
      Alert.alert('Export CSV', `Open this URL in your browser to download the CSV:\n${url}`);
    });
  }

  async function handleDeleteSelectedTicket() {
    if (!selectedTicket) return;
    await api.deleteTicket(selectedTicket.id);
    setSelectedTicket(null);
    await loadTickets();
  }

  const filteredTickets = tickets.filter((t) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      t.workstationId.toLowerCase().includes(q) ||
      t.labRoom.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadTickets();
            }}
          />
        }
      >
        {/* Tappable KPI Row */}
        <View style={styles.kpiGrid}>
          <TouchableOpacity
            style={[
              styles.kpiCard,
              { borderLeftColor: COLORS.danger },
              filter === 'Open' && { backgroundColor: COLORS.dangerLight },
            ]}
            onPress={() => setFilter(filter === 'Open' ? 'All' : 'Open')}
          >
            <Text style={styles.kpiLabel}>Open</Text>
            <Text style={[styles.kpiValue, { color: COLORS.danger }]}>{summary.open}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.kpiCard,
              { borderLeftColor: COLORS.warning },
              filter === 'In Progress' && { backgroundColor: COLORS.warningLight },
            ]}
            onPress={() => setFilter(filter === 'In Progress' ? 'All' : 'In Progress')}
          >
            <Text style={styles.kpiLabel}>In Progress</Text>
            <Text style={[styles.kpiValue, { color: COLORS.warning }]}>{summary.inProgress}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.kpiCard,
              { borderLeftColor: COLORS.success },
              filter === 'Resolved' && { backgroundColor: COLORS.successLight },
            ]}
            onPress={() => setFilter(filter === 'Resolved' ? 'All' : 'Resolved')}
          >
            <Text style={styles.kpiLabel}>Resolved</Text>
            <Text style={[styles.kpiValue, { color: COLORS.success }]}>{summary.resolved}</Text>
          </TouchableOpacity>
        </View>

        {/* Actions & Search */}
        <View style={styles.toolbarRow}>
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={16} color={COLORS.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Search PC ID, lab, issue..."
              placeholderTextColor={COLORS.textMuted}
            />
          </View>
          <TouchableOpacity style={styles.csvBtn} onPress={handleExportCsv}>
            <Ionicons name="download-outline" size={16} color="#fff" />
            <Text style={styles.csvBtnText}>CSV</Text>
          </TouchableOpacity>
        </View>

        {/* Filter Pills: Status & Form Type */}
        <View style={styles.filterRow}>
          {STATUS_FILTERS.map((st) => (
            <TouchableOpacity
              key={st}
              style={[styles.filterPill, filter === st && styles.filterPillActive]}
              onPress={() => setFilter(st)}
            >
              <Text style={[styles.filterText, filter === st && styles.filterTextActive]}>{st}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.filterRow}>
          {TYPE_FILTERS.map((ft) => (
            <TouchableOpacity
              key={ft}
              style={[
                styles.filterPill,
                typeFilter === ft &&
                  (ft === 'Report'
                    ? { backgroundColor: COLORS.danger, borderColor: COLORS.danger }
                    : ft === 'Concern'
                    ? { backgroundColor: COLORS.warning, borderColor: COLORS.warning }
                    : styles.filterPillActive),
              ]}
              onPress={() => setTypeFilter(ft)}
            >
              <Text style={[styles.filterText, typeFilter === ft && styles.filterTextActive]}>
                {ft === 'All'
                  ? `All Types (${summary.total})`
                  : ft === 'Report'
                  ? `Reports (${summary.reports})`
                  : `Concerns (${summary.concerns})`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Ticket List */}
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 32 }} />
        ) : filteredTickets.length === 0 ? (
          <View style={styles.emptyBox}>
            <Ionicons name="checkmark-done-circle-outline" size={44} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>No tickets match this filter.</Text>
          </View>
        ) : (
          filteredTickets.map((ticket) => {
            const badge = statusBadgeColors(ticket.status);
            return (
              <TouchableOpacity
                key={ticket.id}
                style={styles.ticketCard}
                activeOpacity={0.85}
                onPress={() => setDetailTicket(ticket)}
              >
                <View style={styles.ticketTop}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={styles.wsBadge}>
                      <Ionicons name="desktop" size={13} color={COLORS.primary} />
                      <Text style={styles.wsBadgeText}>{ticket.workstationId}</Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor:
                            ticket.formType === 'Concern' ? COLORS.warningLight : COLORS.dangerLight,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: ticket.formType === 'Concern' ? COLORS.warning : COLORS.danger },
                        ]}
                      >
                        {(ticket.formType || 'Report').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: badge.text }]}>{ticket.status}</Text>
                  </View>
                </View>

                <Text style={styles.ticketCategory}>{ticket.category}</Text>
                <Text style={styles.ticketLab}>
                  {ticket.labRoom} • Reported by {ticket.reporterName}
                </Text>
                {!!ticket.description && <Text style={styles.ticketDesc}>{ticket.description}</Text>}
                {!!ticket.photoBase64 && (
                  <Image
                    source={{ uri: ticket.photoBase64 }}
                    style={{ width: '100%', height: 140, borderRadius: 10, marginTop: 4 }}
                  />
                )}
                {!!ticket.resolutionNotes && (
                  <View style={styles.notesBox}>
                    <Text style={styles.notesLabel}>Technician Notes:</Text>
                    <Text style={styles.notesText}>{ticket.resolutionNotes}</Text>
                  </View>
                )}

                <View style={styles.ticketFooter}>
                  <Text style={styles.timestamp}>{new Date(ticket.createdAt).toLocaleString()}</Text>
                  <TouchableOpacity style={styles.updateBtn} onPress={() => openUpdateModal(ticket)}>
                    <Ionicons name="create-outline" size={15} color={COLORS.primary} />
                    <Text style={styles.updateBtnText}>Update Status</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Expanded Ticket Detail Pop-Up Modal */}
      <Modal
        visible={Boolean(detailTicket)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTicket(null)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <View style={styles.modalCard}>
              {detailTicket && (() => {
                const badge = statusBadgeColors(detailTicket.status);
                const isConcern = detailTicket.formType === 'Concern';
                return (
                  <>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <View style={styles.wsBadge}>
                          <Ionicons name="desktop" size={13} color={COLORS.primary} />
                          <Text style={styles.wsBadgeText}>{detailTicket.workstationId}</Text>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: isConcern ? COLORS.warningLight : COLORS.dangerLight },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: isConcern ? COLORS.warning : COLORS.danger },
                            ]}
                          >
                            {(detailTicket.formType || 'Report').toUpperCase()}
                          </Text>
                        </View>
                        <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                            {detailTicket.status}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity onPress={() => setDetailTicket(null)}>
                        <Ionicons name="close-circle" size={26} color={COLORS.textMuted} />
                      </TouchableOpacity>
                    </View>

                    <Text style={{ fontSize: 19, fontWeight: '900', color: COLORS.text, marginTop: 4 }}>
                      {detailTicket.category}
                    </Text>

                    <View style={styles.detailBox}>
                      <Text style={styles.detailLabel}>TICKET ID &amp; LAB ROOM</Text>
                      <Text style={styles.detailValue}>
                        {detailTicket.id} • {detailTicket.labRoom}
                      </Text>

                      <Text style={[styles.detailLabel, { marginTop: 10 }]}>DESCRIPTION</Text>
                      <Text style={styles.detailValue}>
                        {detailTicket.description || 'No description provided.'}
                      </Text>

                      <Text style={[styles.detailLabel, { marginTop: 10 }]}>SUBMITTED BY</Text>
                      <Text style={styles.detailValue}>
                        {detailTicket.reporterName}
                        {detailTicket.studentId ? ` (${detailTicket.studentId})` : ''}
                      </Text>

                      <Text style={[styles.detailLabel, { marginTop: 10 }]}>TIMESTAMPS</Text>
                      <Text style={styles.detailValue}>
                        Reported: {new Date(detailTicket.createdAt).toLocaleString()}
                      </Text>
                      {detailTicket.resolvedAt && (
                        <Text style={styles.detailValue}>
                          Resolved: {new Date(detailTicket.resolvedAt).toLocaleString()}
                        </Text>
                      )}
                    </View>

                    {!!detailTicket.photoBase64 && (
                      <Image
                        source={{ uri: detailTicket.photoBase64 }}
                        style={{ width: '100%', height: 200, borderRadius: 12, marginTop: 4 }}
                      />
                    )}

                    {!!detailTicket.resolutionNotes && (
                      <View style={styles.notesBox}>
                        <Text style={styles.notesLabel}>Technician Resolution Notes:</Text>
                        <Text style={styles.notesText}>{detailTicket.resolutionNotes}</Text>
                      </View>
                    )}

                    <View style={styles.modalActions}>
                      {detailTicket.status !== 'Resolved' && (
                        <TouchableOpacity
                          style={[styles.saveBtn, { backgroundColor: COLORS.success }]}
                          onPress={() => handleQuickStatus(detailTicket, 'Resolved')}
                          disabled={saving}
                        >
                          <Text style={styles.saveBtnText}>Mark Resolved</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.saveBtn}
                        onPress={() => {
                          const t = detailTicket;
                          setDetailTicket(null);
                          openUpdateModal(t);
                        }}
                      >
                        <Text style={styles.saveBtnText}>Edit / Notes</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                );
              })()}
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Update Ticket Modal */}
      <Modal visible={Boolean(selectedTicket)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Update Ticket {selectedTicket?.workstationId}</Text>
            <Text style={styles.modalSub}>{selectedTicket?.category}</Text>

            <Text style={styles.fieldLabel}>Status</Text>
            <View style={styles.modalStatusRow}>
              {(['Open', 'In Progress', 'Resolved'] as TicketStatus[]).map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[styles.modalStatusChip, nextStatus === st && styles.modalStatusChipActive]}
                  onPress={() => setNextStatus(st)}
                >
                  <Text style={[styles.modalStatusText, nextStatus === st && { color: '#fff' }]}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Technician Resolution Notes</Text>
            <TextInput
              style={styles.textArea}
              value={resolutionNotes}
              onChangeText={setResolutionNotes}
              placeholder="e.g., Replaced damaged Ethernet cable and tested connectivity..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={3}
            />

            <View style={styles.modalActions}>
              {isMockMode() && (
                <TouchableOpacity
                  style={[styles.cancelBtn, { borderColor: COLORS.danger, backgroundColor: COLORS.dangerLight }]}
                  onPress={handleDeleteSelectedTicket}
                >
                  <Text style={[styles.cancelBtnText, { color: COLORS.danger }]}>Delete</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setSelectedTicket(null)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveUpdate} disabled={saving}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  kpiGrid: { flexDirection: 'row', gap: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
  },
  kpiLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  kpiValue: { fontSize: 24, fontWeight: '900', marginTop: 2 },
  toolbarRow: { flexDirection: 'row', gap: 8 },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 13, color: COLORS.text },
  csvBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.success,
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: 'center',
  },
  csvBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  filterRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  filterText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  filterTextActive: { color: '#fff' },
  emptyBox: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyText: { color: COLORS.textMuted, fontSize: 14, fontWeight: '600' },
  ticketCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
    ...CARD_SHADOW,
  },
  ticketTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  wsBadgeText: { fontSize: 12, fontWeight: '800', color: COLORS.primary },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusBadgeText: { fontSize: 11, fontWeight: '800' },
  ticketCategory: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  ticketLab: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
  ticketDesc: { fontSize: 13, color: COLORS.text, lineHeight: 19 },
  notesBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
    marginTop: 4,
  },
  notesLabel: { fontSize: 11, fontWeight: '800', color: COLORS.textSecondary },
  notesText: { fontSize: 12, color: COLORS.text, marginTop: 2 },
  ticketFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  timestamp: { fontSize: 11, color: COLORS.textMuted },
  updateBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  updateBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 20, gap: 10 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  modalSub: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginTop: 4 },
  modalStatusRow: { flexDirection: 'row', gap: 8 },
  modalStatusChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  modalStatusChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  modalStatusText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  textArea: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 80,
    textAlignVertical: 'top',
    fontSize: 13,
    color: COLORS.text,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  cancelBtnText: { fontWeight: '700', color: COLORS.textSecondary },
  saveBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: 'center' },
  saveBtnText: { fontWeight: '700', color: '#fff' },
  detailBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailLabel: { fontSize: 10, fontWeight: '800', color: COLORS.textMuted, letterSpacing: 0.6 },
  detailValue: { fontSize: 13, fontWeight: '600', color: COLORS.text, marginTop: 2, lineHeight: 19 },
});
