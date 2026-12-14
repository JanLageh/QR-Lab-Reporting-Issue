import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { api, isMockMode } from '../services/api';
import { CARD_SHADOW, COLORS } from '../theme/colors';
import { Workstation, WorkstationStatus } from '../types';

const WORKSTATION_STATUSES: WorkstationStatus[] = ['Operational', 'Reported Issue', 'Out of Service'];

function wsStatusColor(status: WorkstationStatus) {
  switch (status) {
    case 'Operational':
      return { dot: COLORS.success, bg: COLORS.successLight, text: COLORS.success };
    case 'Reported Issue':
      return { dot: COLORS.warning, bg: COLORS.warningLight, text: COLORS.warning };
    case 'Out of Service':
      return { dot: COLORS.danger, bg: COLORS.dangerLight, text: COLORS.danger };
  }
}

export function WorkstationsScreen({
  refreshTrigger,
  onTestScanWorkstation,
}: {
  refreshTrigger: number;
  onTestScanWorkstation: (qrUrl: string) => void;
}) {
  const [workstations, setWorkstations] = useState<Workstation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add Workstation modal
  const [addOpen, setAddOpen] = useState(false);
  const [newId, setNewId] = useState('');
  const [newLab, setNewLab] = useState('Computer Lab 1');
  const [newSpecs, setNewSpecs] = useState('');
  const [creating, setCreating] = useState(false);

  // QR Preview modal
  const [qrTarget, setQrTarget] = useState<Workstation | null>(null);

  // Batch QR Sticker Sheet modal
  const [batchOpen, setBatchOpen] = useState(false);

  // View mode: list vs live seat map
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  // Expanded detail modal when clicking a workstation box
  const [detailTarget, setDetailTarget] = useState<Workstation | null>(null);

  // Manage Status modal
  const [manageTarget, setManageTarget] = useState<Workstation | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadWorkstations = useCallback(async () => {
    try {
      const res = await api.getWorkstations();
      setWorkstations(res.workstations);
    } catch (err: any) {
      console.warn('Failed to load workstations:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWorkstations();
  }, [loadWorkstations, refreshTrigger]);

  async function handleCreate() {
    if (!newId.trim() || !newLab.trim()) {
      Alert.alert('Missing Fields', 'Please enter a Workstation ID (e.g., LAB1-PC10) and Lab Room.');
      return;
    }
    setCreating(true);
    try {
      await api.createWorkstation({
        id: newId.toUpperCase().trim(),
        labRoom: newLab.trim(),
        specs: newSpecs.trim(),
      });
      setAddOpen(false);
      setNewId('');
      setNewSpecs('');
      await loadWorkstations();
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message || 'Could not register workstation.');
    } finally {
      setCreating(false);
    }
  }

  async function handleChangeStatus(status: WorkstationStatus) {
    if (!manageTarget) return;
    setUpdatingStatus(true);
    try {
      await api.updateWorkstationStatus(manageTarget.id, status);
      setManageTarget(null);
      await loadWorkstations();
    } catch (err: any) {
      Alert.alert('Update Failed', err.message || 'Could not update status.');
    } finally {
      setUpdatingStatus(false);
    }
  }

  function handleDeleteWorkstation(ws: Workstation) {
    const doDelete = async () => {
      try {
        await api.deleteWorkstation(ws.id);
        setManageTarget(null);
        await loadWorkstations();
      } catch (err: any) {
        Alert.alert('Delete Failed', err.message || 'Could not delete workstation.');
      }
    };

    if (Platform.OS === 'web') {
      doDelete();
      return;
    }
    Alert.alert('Remove Workstation', `Remove ${ws.id} (${ws.labRoom}) from the registry?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: doDelete },
    ]);
  }

  function handleOpenPrintSheet() {
    if (isMockMode()) {
      setBatchOpen(true);
      return;
    }
    const url = api.getPrintSheetUrl();
    Linking.openURL(url).catch(() => setBatchOpen(true));
  }

  async function handleShareAllTokens() {
    const text = workstations
      .map((w) => `${w.id} (${w.labRoom}) -> ${w.qrUrl}`)
      .join('\n');
    try {
      await Share.share({
        title: 'Computer Lab QR Sticker URLs',
        message: `QR Computer Lab Signed URLs:\n\n${text}`,
      });
    } catch {
      // user cancelled
    }
  }

  async function handleShareSingleQr(ws: Workstation) {
    try {
      await Share.share({
        title: `${ws.id} QR Token`,
        message: `Workstation: ${ws.id} (${ws.labRoom})\nSigned QR URL: ${ws.qrUrl}`,
      });
    } catch {
      // user cancelled
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadWorkstations();
            }}
          />
        }
      >
        {/* Top Action Bar */}
        <View style={styles.topActions}>
          <TouchableOpacity style={styles.addBtn} onPress={() => setAddOpen(true)}>
            <Ionicons name="add-circle-outline" size={18} color="#fff" />
            <Text style={styles.addBtnText}>Register PC</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.printBtn} onPress={handleOpenPrintSheet}>
            <Ionicons name="print-outline" size={18} color={COLORS.primary} />
            <Text style={styles.printBtnText}>Batch QR Sheet</Text>
          </TouchableOpacity>
        </View>

        {/* View Toggle: List vs Live Lab Seat Map */}
        <View style={styles.viewToggleRow}>
          <TouchableOpacity
            style={[styles.viewToggleBtn, viewMode === 'list' && styles.viewToggleActive]}
            onPress={() => setViewMode('list')}
          >
            <Ionicons name="list-outline" size={15} color={viewMode === 'list' ? '#fff' : COLORS.textSecondary} />
            <Text style={[styles.viewToggleText, viewMode === 'list' && { color: '#fff' }]}>PC List</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewToggleBtn, viewMode === 'map' && styles.viewToggleActive]}
            onPress={() => setViewMode('map')}
          >
            <Ionicons name="grid-outline" size={15} color={viewMode === 'map' ? '#fff' : COLORS.textSecondary} />
            <Text style={[styles.viewToggleText, viewMode === 'map' && { color: '#fff' }]}>Live Seat Map</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 32 }} />
        ) : viewMode === 'map' ? (
          <View style={{ gap: 12 }}>
            {/* Color Legend */}
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: COLORS.success }]} />
                <Text style={styles.legendText}>Operational</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: COLORS.warning }]} />
                <Text style={styles.legendText}>Reported Issue</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: COLORS.danger }]} />
                <Text style={styles.legendText}>Out of Service</Text>
              </View>
            </View>

            {Array.from(new Set(workstations.map((w) => w.labRoom))).map((room) => {
              const pcs = workstations.filter((w) => w.labRoom === room);
              return (
                <View key={room} style={styles.card}>
                  <View style={styles.roomHeader}>
                    <Text style={styles.roomTitle}>{room}</Text>
                    <Text style={styles.specs}>{pcs.length} PCs</Text>
                  </View>
                  <View style={styles.seatGrid}>
                    {pcs.map((ws) => {
                      const st = wsStatusColor(ws.status);
                      return (
                        <TouchableOpacity
                          key={ws.id}
                          style={[styles.seatTile, { backgroundColor: st.bg, borderColor: st.dot }]}
                          onPress={() => setManageTarget(ws)}
                          onLongPress={() => setQrTarget(ws)}
                        >
                          <Ionicons name="desktop" size={20} color={st.text} />
                          <Text style={[styles.seatId, { color: st.text }]}>
                            {ws.id.split('-')[1] || ws.id}
                          </Text>
                          <Text style={[styles.seatStatus, { color: st.text }]} numberOfLines={1}>
                            {ws.status === 'Operational'
                              ? 'OK'
                              : ws.status === 'Reported Issue'
                              ? 'Issue'
                              : 'Down'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          workstations.map((ws) => {
            const st = wsStatusColor(ws.status);
            return (
              <TouchableOpacity
                key={ws.id}
                style={styles.card}
                activeOpacity={0.85}
                onPress={() => setDetailTarget(ws)}
              >
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.idRow}>
                      <Text style={styles.wsId}>{ws.id}</Text>
                      <TouchableOpacity
                        style={[styles.pill, { backgroundColor: st.bg }]}
                        onPress={() => setManageTarget(ws)}
                      >
                        <View style={[styles.dot, { backgroundColor: st.dot }]} />
                        <Text style={[styles.pillText, { color: st.text }]}>{ws.status}</Text>
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.labRoom}>{ws.labRoom}</Text>
                    {!!ws.specs && (
                      <Text style={styles.specs} numberOfLines={1}>
                        {ws.specs}
                      </Text>
                    )}

                    <View style={styles.cardActions}>
                      <TouchableOpacity style={styles.smallActionBtn} onPress={() => setManageTarget(ws)}>
                        <Ionicons name="options-outline" size={13} color={COLORS.primary} />
                        <Text style={styles.smallActionText}>Manage</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.smallActionBtn}
                        onPress={() => onTestScanWorkstation(ws.qrUrl)}
                      >
                        <Ionicons name="scan-outline" size={13} color={COLORS.success} />
                        <Text style={[styles.smallActionText, { color: COLORS.success }]}>Test Scan</Text>
                      </TouchableOpacity>
                      <Text style={styles.tapMoreHint}>Tap card for details</Text>
                    </View>
                  </View>

                  <TouchableOpacity style={styles.qrThumbBtn} onPress={() => setQrTarget(ws)}>
                    <Ionicons name="qr-code" size={28} color={COLORS.primary} />
                    <Text style={styles.qrThumbLabel}>View QR</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Expanded Workstation Detail Pop-Up Modal */}
      <Modal visible={Boolean(detailTarget)} transparent animationType="fade" onRequestClose={() => setDetailTarget(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {detailTarget && (() => {
              const st = wsStatusColor(detailTarget.status);
              return (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={styles.idRow}>
                      <Text style={{ fontSize: 22, fontWeight: '900', color: COLORS.text }}>{detailTarget.id}</Text>
                      <View style={[styles.pill, { backgroundColor: st.bg }]}>
                        <View style={[styles.dot, { backgroundColor: st.dot }]} />
                        <Text style={[styles.pillText, { color: st.text }]}>{detailTarget.status}</Text>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => setDetailTarget(null)}>
                      <Ionicons name="close-circle" size={26} color={COLORS.textMuted} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.detailBox}>
                    <Text style={styles.detailLabel}>LABORATORY ROOM</Text>
                    <Text style={styles.detailValue}>{detailTarget.labRoom}</Text>

                    <Text style={[styles.detailLabel, { marginTop: 10 }]}>HARDWARE SPECIFICATIONS</Text>
                    <Text style={styles.detailValue}>{detailTarget.specs || 'Not specified'}</Text>

                    <Text style={[styles.detailLabel, { marginTop: 10 }]}>SIGNED QR TOKEN</Text>
                    <Text style={styles.tokenText}>{detailTarget.qrToken}</Text>

                    <Text style={[styles.detailLabel, { marginTop: 10 }]}>VERIFICATION URL</Text>
                    <Text style={styles.specs}>{detailTarget.qrUrl}</Text>
                  </View>

                  <View style={{ alignItems: 'center', marginVertical: 4 }}>
                    <View style={styles.qrBox}>
                      <QRCode value={detailTarget.qrUrl} size={140} />
                    </View>
                  </View>

                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => {
                        const ws = detailTarget;
                        setDetailTarget(null);
                        setManageTarget(ws);
                      }}
                    >
                      <Text style={styles.cancelBtnText}>Manage Status</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.saveBtn}
                      onPress={() => {
                        const url = detailTarget.qrUrl;
                        setDetailTarget(null);
                        onTestScanWorkstation(url);
                      }}
                    >
                      <Text style={styles.saveBtnText}>Test Scan</Text>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Register Workstation Modal */}
      <Modal visible={addOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Register Lab Workstation</Text>
            <Text style={styles.fieldLabel}>Workstation ID *</Text>
            <TextInput
              style={styles.input}
              value={newId}
              onChangeText={setNewId}
              placeholder="e.g., LAB1-PC15"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
            />
            <Text style={styles.fieldLabel}>Laboratory Room *</Text>
            <TextInput
              style={styles.input}
              value={newLab}
              onChangeText={setNewLab}
              placeholder="e.g., Computer Lab 1"
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.fieldLabel}>Hardware Specifications</Text>
            <TextInput
              style={styles.input}
              value={newSpecs}
              onChangeText={setNewSpecs}
              placeholder="e.g., Core i5, 16GB RAM, 512GB SSD"
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setAddOpen(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreate} disabled={creating}>
                {creating ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Register &amp; Sign QR</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Manage Workstation Status / Delete Modal */}
      <Modal visible={Boolean(manageTarget)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Manage {manageTarget?.id}</Text>
            <Text style={styles.labRoom}>{manageTarget?.labRoom}</Text>
            <Text style={[styles.fieldLabel, { marginTop: 8 }]}>Set Operational Status</Text>
            <View style={{ gap: 8, marginTop: 4 }}>
              {WORKSTATION_STATUSES.map((st) => {
                const active = manageTarget?.status === st;
                const col = wsStatusColor(st);
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.statusOptionBtn,
                      active && { borderColor: col.dot, backgroundColor: col.bg },
                    ]}
                    onPress={() => handleChangeStatus(st)}
                    disabled={updatingStatus}
                  >
                    <View style={[styles.dot, { backgroundColor: col.dot }]} />
                    <Text style={[styles.statusOptionText, active && { color: col.text }]}>{st}</Text>
                    {active && <Ionicons name="checkmark" size={16} color={col.text} style={{ marginLeft: 'auto' }} />}
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => manageTarget && handleDeleteWorkstation(manageTarget)}
              >
                <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                <Text style={styles.deleteBtnText}>Remove PC</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setManageTarget(null)}>
                <Text style={styles.cancelBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Single QR Code Preview Modal */}
      <Modal visible={Boolean(qrTarget)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { alignItems: 'center' }]}>
            <Text style={styles.stickerHeader}>SCAN TO REPORT PC ISSUE</Text>
            {qrTarget && (
              <>
                <View style={styles.qrBox}>
                  <QRCode value={qrTarget.qrUrl} size={190} />
                </View>
                <Text style={styles.qrModalId}>{qrTarget.id}</Text>
                <Text style={styles.qrModalLab}>{qrTarget.labRoom}</Text>
                <Text style={styles.qrModalUrl}>{qrTarget.qrUrl}</Text>

                <TouchableOpacity
                  style={[styles.saveBtn, { width: '100%', marginTop: 10 }]}
                  onPress={() => {
                    const url = qrTarget.qrUrl;
                    setQrTarget(null);
                    onTestScanWorkstation(url);
                  }}
                >
                  <Text style={styles.saveBtnText}>Simulate Scanning This QR</Text>
                </TouchableOpacity>
                <View style={[styles.modalActions, { width: '100%' }]}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => handleShareSingleQr(qrTarget)}
                  >
                    <Text style={styles.cancelBtnText}>Share URL</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setQrTarget(null)}>
                    <Text style={styles.cancelBtnText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Batch Printable QR Sticker Sheet Modal */}
      <Modal visible={batchOpen} animationType="slide">
        <View style={styles.sheetModalRoot}>
          <View style={styles.sheetHeader}>
            <View>
              <Text style={styles.modalTitle}>Batch QR Sticker Sheet</Text>
              <Text style={styles.specs}>{workstations.length} registered lab computers</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={styles.sheetActionBtn}
                onPress={() => {
                  if (Platform.OS === 'web' && typeof window !== 'undefined') {
                    window.print();
                  } else {
                    handleShareAllTokens();
                  }
                }}
              >
                <Ionicons
                  name={Platform.OS === 'web' ? 'print-outline' : 'share-outline'}
                  size={16}
                  color="#fff"
                />
                <Text style={styles.addBtnText}>{Platform.OS === 'web' ? 'Print' : 'Share'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetCloseBtn} onPress={() => setBatchOpen(false)}>
                <Ionicons name="close" size={20} color={COLORS.text} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.stickerGrid}>
            {workstations.map((ws) => (
              <View key={ws.id} style={styles.stickerCard}>
                <Text style={styles.stickerMiniHeader}>SCAN TO REPORT ISSUE</Text>
                <View style={styles.stickerQrWrap}>
                  <QRCode value={ws.qrUrl} size={110} />
                </View>
                <Text style={styles.stickerWsId}>{ws.id}</Text>
                <Text style={styles.stickerLab}>{ws.labRoom}</Text>
                <Text style={styles.stickerToken} numberOfLines={1}>
                  {ws.qrToken}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  topActions: { flexDirection: 'row', gap: 10 },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  printBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 12,
    borderRadius: 12,
  },
  printBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  wsId: { fontSize: 17, fontWeight: '900', color: COLORS.text },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontSize: 11, fontWeight: '800' },
  labRoom: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginTop: 3 },
  specs: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  tokenText: {
    fontSize: 11,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: COLORS.primary,
    marginTop: 6,
  },
  cardActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  smallActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  smallActionText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  tapMoreHint: { fontSize: 11, color: COLORS.textMuted, marginLeft: 'auto' },
  qrThumbBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 10,
    minWidth: 72,
  },
  qrThumbLabel: { fontSize: 11, fontWeight: '700', color: COLORS.primary, marginTop: 4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 20, gap: 8 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginTop: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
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
  statusOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  statusOptionText: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: COLORS.dangerLight,
  },
  deleteBtnText: { fontWeight: '700', color: COLORS.danger },
  stickerHeader: { fontSize: 12, fontWeight: '900', color: COLORS.primary, letterSpacing: 1 },
  qrBox: { padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, marginVertical: 8 },
  qrModalId: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  qrModalLab: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  qrModalUrl: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', marginTop: 4 },
  sheetModalRoot: { flex: 1, backgroundColor: COLORS.bg, paddingTop: 48 },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sheetActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  sheetCloseBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    padding: 16,
    justifyContent: 'space-between',
  },
  stickerCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  stickerMiniHeader: { fontSize: 9, fontWeight: '900', color: COLORS.primary, letterSpacing: 0.6 },
  stickerQrWrap: { paddingVertical: 6 },
  stickerWsId: { fontSize: 16, fontWeight: '900', color: COLORS.text },
  stickerLab: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },
  stickerToken: { fontSize: 9, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', color: COLORS.textMuted },
  viewToggleRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  viewToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  viewToggleActive: { backgroundColor: COLORS.primary },
  viewToggleText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  roomHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  roomTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  seatGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  seatTile: {
    width: '30%',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 3,
  },
  seatId: { fontSize: 13, fontWeight: '900' },
  seatStatus: { fontSize: 10, fontWeight: '700' },
  detailBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 4,
  },
  detailLabel: { fontSize: 10, fontWeight: '800', color: COLORS.textMuted, letterSpacing: 0.6 },
  detailValue: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginTop: 2 },
});
