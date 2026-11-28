import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { COLORS } from '../theme/colors';
import { ISSUE_CATEGORIES, Ticket, VerifyResponse, Workstation } from '../types';

interface Props {
  initialToken?: string | null;
  onClearInitialToken?: () => void;
  onTicketSubmitted?: () => void;
}

export function ScanReportScreen({ initialToken, onClearInitialToken, onTicketSubmitted }: Props) {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedData, setVerifiedData] = useState<VerifyResponse | null>(null);
  const [sampleWorkstations, setSampleWorkstations] = useState<Workstation[]>([]);

  // Issue form state
  const [category, setCategory] = useState<string>(ISSUE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<Ticket | null>(null);

  useEffect(() => {
    api
      .getWorkstations()
      .then((res) => setSampleWorkstations(res.workstations.slice(0, 3)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialToken) {
      handleVerifyToken(initialToken);
      onClearInitialToken?.();
    }
  }, [initialToken]);

  async function handleVerifyToken(rawToken: string) {
    if (!rawToken.trim()) return;
    setCameraOpen(false);
    setVerifying(true);
    setVerifyError(null);
    setSubmittedTicket(null);
    setAllowDuplicate(false);

    try {
      const result = await api.verifyQrToken(rawToken.trim());
      if (!result.valid || !result.workstation) {
        setVerifiedData(null);
        setVerifyError(result.error || 'Invalid or tampered QR code.');
      } else {
        setVerifiedData(result);
        setManualInput(result.token || rawToken.trim());
      }
    } catch (err: any) {
      setVerifiedData(null);
      setVerifyError(err.message || 'Unable to reach reporting server.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleOpenCamera() {
    if (Platform.OS === 'web') {
      Alert.alert(
        'Camera on Web',
        'Use a smartphone with Expo Go to scan physical QR codes, or use the Quick Demo QR buttons / Manual Token input below.'
      );
      return;
    }
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Camera Permission Required', 'Please enable camera access to scan workstation QR codes.');
        return;
      }
    }
    setCameraOpen(true);
  }

  async function handlePickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.5,
      base64: true,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      setPhotoBase64(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  }

  async function handleSubmit() {
    if (!verifiedData?.token) return;
    if (verifiedData.hasActiveTicket && !allowDuplicate) {
      Alert.alert(
        'Active Ticket Already Exists',
        `This workstation already has an open ticket (${verifiedData.activeTicket?.category}). Check "Submit anyway" if you are reporting a different issue.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitTicket({
        qrToken: verifiedData.token,
        category,
        description,
        reporterName: reporterName || 'Anonymous Student',
        studentId,
        photoBase64,
        allowDuplicate,
      });
      setSubmittedTicket(res.ticket);
      setDescription('');
      setPhotoBase64(null);
      onTicketSubmitted?.();
    } catch (err: any) {
      Alert.alert('Submission Failed', err.message || 'Could not submit issue report.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setVerifiedData(null);
    setVerifyError(null);
    setSubmittedTicket(null);
    setManualInput('');
    setDescription('');
    setPhotoBase64(null);
    setAllowDuplicate(false);
  }

  // Camera Scanner Full View
  if (cameraOpen) {
    return (
      <View style={styles.cameraContainer}>
        <CameraView
          style={StyleSheet.absoluteFillObject}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (data) handleVerifyToken(data);
          }}
        />
        <View style={styles.cameraOverlay}>
          <Text style={styles.cameraTitle}>Point at Workstation QR Sticker</Text>
          <View style={styles.scanFrame} />
          <TouchableOpacity style={styles.cancelScanBtn} onPress={() => setCameraOpen(false)}>
            <Ionicons name="close" size={20} color="#fff" />
            <Text style={styles.cancelScanText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Success Confirmation View
  if (submittedTicket) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.successCard}>
          <View style={styles.successIconWrap}>
            <Ionicons name="checkmark-circle" size={64} color={COLORS.success} />
          </View>
          <Text style={styles.successTitle}>Issue Reported!</Text>
          <Text style={styles.successSub}>
            IT support staff have been notified immediately and your ticket is live on the Admin Dashboard.
          </Text>
          <View style={styles.ticketSummaryBox}>
            <Text style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Ticket ID: </Text>
              {submittedTicket.id}
            </Text>
            <Text style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Workstation: </Text>
              {submittedTicket.workstationId} ({submittedTicket.labRoom})
            </Text>
            <Text style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Category: </Text>
              {submittedTicket.category}
            </Text>
            <Text style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Status: </Text>
              {submittedTicket.status}
            </Text>
          </View>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleReset}>
            <Ionicons name="qr-code-outline" size={20} color="#fff" />
            <Text style={styles.primaryBtnText}>Scan Another Workstation</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Step 1: Scan or Verify QR */}
      {!verifiedData && (
        <>
          <View style={styles.heroCard}>
            <View style={styles.heroBadge}>
              <Ionicons name="shield-checkmark" size={14} color={COLORS.primary} />
              <Text style={styles.heroBadgeText}>ZERO-LOGIN • VERIFIED QR PORTAL</Text>
            </View>
            <Text style={styles.heroTitle}>Report a Lab PC Issue in Under 15s</Text>
            <Text style={styles.heroDesc}>
              Scan the signed QR sticker affixed to the monitor or tower to automatically lock in your exact lab room and workstation ID.
            </Text>

            <TouchableOpacity style={styles.scanBigBtn} onPress={handleOpenCamera}>
              <Ionicons name="qr-code" size={24} color="#fff" />
              <Text style={styles.scanBigBtnText}>Scan Workstation QR Code</Text>
            </TouchableOpacity>
          </View>

          {/* Manual / Paste QR URL */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Or Paste QR URL / Signed Token</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.inputFlex}
                value={manualInput}
                onChangeText={setManualInput}
                placeholder="https://labreport.local/r/QRLAB:LAB1-PC01:..."
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.verifySmallBtn}
                onPress={() => handleVerifyToken(manualInput)}
                disabled={verifying}
              >
                {verifying ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.verifySmallBtnText}>Verify</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Demo Helper Strip (for Proposal Section 13 demonstration) */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Quick Demo & Security Test</Text>
            <Text style={styles.helperText}>
              Test signed workstation tokens or simulate a tampered QR code to verify cryptographic rejection:
            </Text>
            <View style={styles.chipWrap}>
              {sampleWorkstations.map((ws) => (
                <TouchableOpacity
                  key={ws.id}
                  style={styles.demoChip}
                  onPress={() => handleVerifyToken(ws.qrUrl)}
                >
                  <Ionicons name="desktop-outline" size={14} color={COLORS.primary} />
                  <Text style={styles.demoChipText}>{ws.id}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.demoChip, styles.demoChipDanger]}
                onPress={() => handleVerifyToken('https://labreport.local/r/QRLAB:LAB1-PC01:000000')}
              >
                <Ionicons name="warning-outline" size={14} color={COLORS.danger} />
                <Text style={[styles.demoChipText, { color: COLORS.danger }]}>Test Tampered QR</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Tampered / Invalid QR Alert */}
          {verifyError && (
            <View style={styles.errorBanner}>
              <Ionicons name="close-circle" size={24} color={COLORS.danger} />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorTitle}>QR Verification Blocked</Text>
                <Text style={styles.errorText}>{verifyError}</Text>
              </View>
            </View>
          )}
        </>
      )}

      {/* Step 2: Pre-filled & Locked Reporting Form */}
      {verifiedData?.workstation && (
        <>
          <View style={styles.lockedCard}>
            <View style={styles.lockedHeader}>
              <View style={styles.verifiedPill}>
                <Ionicons name="lock-closed" size={13} color={COLORS.success} />
                <Text style={styles.verifiedPillText}>VERIFIED & LOCKED WORKSTATION</Text>
              </View>
              <TouchableOpacity onPress={handleReset}>
                <Text style={styles.changeLink}>Rescan</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.lockedWsId}>{verifiedData.workstation.id}</Text>
            <Text style={styles.lockedLab}>{verifiedData.workstation.labRoom}</Text>
            {!!verifiedData.workstation.specs && (
              <Text style={styles.lockedSpecs}>{verifiedData.workstation.specs}</Text>
            )}
            <Text style={styles.lockedToken}>Token: {verifiedData.token}</Text>
          </View>

          {/* Duplicate Ticket Warning */}
          {verifiedData.hasActiveTicket && verifiedData.activeTicket && (
            <View style={styles.warningBanner}>
              <Ionicons name="alert-circle" size={24} color={COLORS.warning} />
              <View style={{ flex: 1 }}>
                <Text style={styles.warningTitle}>Active Ticket Already Exists</Text>
                <Text style={styles.warningText}>
                  {verifiedData.activeTicket.id} ({verifiedData.activeTicket.status}):{' '}
                  {verifiedData.activeTicket.category} — "{verifiedData.activeTicket.description || 'No notes'}"
                </Text>
                <TouchableOpacity
                  style={styles.checkboxRow}
                  onPress={() => setAllowDuplicate((prev) => !prev)}
                >
                  <Ionicons
                    name={allowDuplicate ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={COLORS.warning}
                  />
                  <Text style={styles.checkboxLabel}>This is a different issue — submit anyway</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Issue Category Selection */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>1. Select Issue Category</Text>
            <View style={styles.chipWrap}>
              {ISSUE_CATEGORIES.map((cat) => {
                const selected = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catChip, selected && styles.catChipSelected]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.catChipText, selected && styles.catChipTextSelected]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.sectionTitle, { marginTop: 16 }]}>2. Issue Details (Optional)</Text>
            <TextInput
              style={styles.textArea}
              value={description}
              onChangeText={setDescription}
              placeholder="Briefly describe what happened (e.g., No signal on monitor, keyboard spacebar stuck)..."
              placeholderTextColor={COLORS.textMuted}
              multiline
              numberOfLines={3}
            />

            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Your Name (Optional)</Text>
                <TextInput
                  style={styles.input}
                  value={reporterName}
                  onChangeText={setReporterName}
                  placeholder="Anonymous Student"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Student ID (Optional)</Text>
                <TextInput
                  style={styles.input}
                  value={studentId}
                  onChangeText={setStudentId}
                  placeholder="e.g. 2023-00123"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
            </View>

            {/* Optional Photo Attachment */}
            <View style={styles.photoRow}>
              <TouchableOpacity style={styles.photoBtn} onPress={handlePickPhoto}>
                <Ionicons name="camera-outline" size={18} color={COLORS.primary} />
                <Text style={styles.photoBtnText}>
                  {photoBase64 ? 'Change Photo' : 'Attach Error Photo (Optional)'}
                </Text>
              </TouchableOpacity>
              {photoBase64 && (
                <TouchableOpacity onPress={() => setPhotoBase64(null)}>
                  <Text style={{ color: COLORS.danger, fontWeight: '600' }}>Remove</Text>
                </TouchableOpacity>
              )}
            </View>
            {photoBase64 && <Image source={{ uri: photoBase64 }} style={styles.photoPreview} />}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                (submitting || (verifiedData.hasActiveTicket && !allowDuplicate)) && styles.btnDisabled,
              ]}
              onPress={handleSubmit}
              disabled={submitting || (Boolean(verifiedData.hasActiveTicket) && !allowDuplicate)}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="send" size={18} color="#fff" />
                  <Text style={styles.primaryBtnText}>Submit Issue Report</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 32 },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  heroBadgeText: { fontSize: 11, fontWeight: '800', color: COLORS.primary, letterSpacing: 0.4 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  heroDesc: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20, marginBottom: 16 },
  scanBigBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 15,
    borderRadius: 12,
  },
  scanBigBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  helperText: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 10 },
  inputRow: { flexDirection: 'row', gap: 8 },
  inputFlex: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  verifySmallBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifySmallBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  demoChipDanger: { backgroundColor: COLORS.dangerLight },
  demoChipText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  errorBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.dangerLight,
    borderColor: COLORS.danger,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    alignItems: 'flex-start',
  },
  errorTitle: { fontSize: 14, fontWeight: '800', color: COLORS.danger, marginBottom: 2 },
  errorText: { fontSize: 13, color: '#7F1D1D', lineHeight: 18 },
  lockedCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 18,
  },
  lockedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  verifiedPillText: { fontSize: 11, fontWeight: '800', color: COLORS.success },
  changeLink: { color: '#93C5FD', fontWeight: '700', fontSize: 13 },
  lockedWsId: { fontSize: 26, fontWeight: '900', color: '#FFFFFF' },
  lockedLab: { fontSize: 15, fontWeight: '600', color: '#CBD5E1', marginTop: 2 },
  lockedSpecs: { fontSize: 12, color: '#94A3B8', marginTop: 6 },
  lockedToken: { fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', color: '#64748B', marginTop: 8 },
  warningBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.warningLight,
    borderColor: COLORS.warning,
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  warningTitle: { fontSize: 14, fontWeight: '800', color: '#92400E', marginBottom: 2 },
  warningText: { fontSize: 13, color: '#78350F', lineHeight: 18 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  checkboxLabel: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  catChipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catChipText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  catChipTextSelected: { color: '#fff' },
  textArea: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
    minHeight: 84,
    textAlignVertical: 'top',
  },
  twoCol: { flexDirection: 'row', gap: 10, marginTop: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  photoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  photoBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  photoPreview: { width: '100%', height: 160, borderRadius: 10, marginTop: 10, resizeMode: 'cover' },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 18,
  },
  btnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  successCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  successIconWrap: { marginBottom: 10 },
  successTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  successSub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: 16 },
  ticketSummaryBox: {
    width: '100%',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  summaryRow: { fontSize: 13, color: COLORS.text },
  summaryLabel: { fontWeight: '700', color: COLORS.textSecondary },
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  cameraOverlay: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 48,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  cameraTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  scanFrame: {
    width: 240,
    height: 240,
    borderWidth: 3,
    borderColor: '#38BDF8',
    borderRadius: 18,
    backgroundColor: 'transparent',
  },
  cancelScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15,23,42,0.85)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  cancelScanText: { color: '#fff', fontWeight: '700' },
});
