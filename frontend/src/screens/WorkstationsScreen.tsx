import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { COLORS } from '../theme/colors';
import { Workstation, WorkstationStatus } from '../types';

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

  function handleOpenPrintSheet() {
    const url = api.getPrintSheetUrl();
    Linking.openURL(url).catch(() => {
      Alert.alert('Print Sticker Sheet', `Open this URL in your browser:\n${url}`);
    });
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
            <Text style={styles.printBtnText}>Batch Print QR Sheet</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 32 }} />
        ) : (
          workstations.map((ws) => {
            const st = wsStatusColor(ws.status);
            return (
              <View key={ws.id} style={styles.card}>
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.idRow}>
                      <Text style={styles.wsId}>{ws.id}</Text>
                      <View style={[styles.pill, { backgroundColor: st.bg }]}>
                        <View style={[styles.dot, { backgroundColor: st.dot }]} />
                        <Text style={[styles.pillText, { color: st.text }]}>{ws.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.labRoom}>{ws.labRoom}</Text>
                    {!!ws.specs && <Text style={styles.specs}>{ws.specs}</Text>}
                    <Text style={styles.tokenText}>{ws.qrToken}</Text>
                  </View>

                  <TouchableOpacity style={styles.qrThumbBtn} onPress={() => setQrTarget(ws)}>
                    <Ionicons name="qr-code" size={28} color={COLORS.primary} />
                    <Text style={styles.qrThumbLabel}>View QR</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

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
              autoCapitalize="characters"
            />
            <Text style={styles.fieldLabel}>Laboratory Room *</Text>
            <TextInput
              style={styles.input}
              value={newLab}
              onChangeText={setNewLab}
              placeholder="e.g., Computer Lab 1"
            />
            <Text style={styles.fieldLabel}>Hardware Specifications</Text>
            <TextInput
              style={styles.input}
              value={newSpecs}
              onChangeText={setNewSpecs}
              placeholder="e.g., Core i5, 16GB RAM, 512GB SSD"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setAddOpen(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreate} disabled={creating}>
                {creating ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Register & Sign QR</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* QR Code Preview Modal */}
      <Modal visible={Boolean(qrTarget)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { alignItems: 'center' }]}>
            <Text style={styles.stickerHeader}>SCAN TO REPORT PC ISSUE</Text>
            {qrTarget && (
              <>
                <View style={styles.qrBox}>
                  <QRCode value={qrTarget.qrUrl} size={200} />
                </View>
                <Text style={styles.qrModalId}>{qrTarget.id}</Text>
                <Text style={styles.qrModalLab}>{qrTarget.labRoom}</Text>
                <Text style={styles.qrModalUrl}>{qrTarget.qrUrl}</Text>

                <TouchableOpacity
                  style={[styles.saveBtn, { width: '100%', marginTop: 12 }]}
                  onPress={() => {
                    const url = qrTarget.qrUrl;
                    setQrTarget(null);
                    onTestScanWorkstation(url);
                  }}
                >
                  <Text style={styles.saveBtnText}>Simulate Scanning This QR</Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity style={[styles.cancelBtn, { width: '100%', marginTop: 6 }]} onPress={() => setQrTarget(null)}>
              <Text style={styles.cancelBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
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
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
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
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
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
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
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
  stickerHeader: { fontSize: 12, fontWeight: '900', color: COLORS.primary, letterSpacing: 1 },
  qrBox: { padding: 14, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, marginVertical: 8 },
  qrModalId: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  qrModalLab: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  qrModalUrl: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', marginTop: 4 },
});
