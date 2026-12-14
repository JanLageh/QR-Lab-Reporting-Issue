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
import {
  CONCERN_CATEGORIES,
  FormType,
  REPORT_CATEGORIES,
  Ticket,
  VerifyResponse,
  Workstation,
} from '../types';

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

  // Student form state: Concern vs Report
  const [formType, setFormType] = useState<FormType>('Concern');
  const [category, setCategory] = useState<string>(CONCERN_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<Ticket | null>(null);

  const activeCategories = formType === 'Concern' ? CONCERN_CATEGORIES : REPORT_CATEGORIES;

  useEffect(() => {
    api
      .getWorkstations()
      .then((res) => setSampleWorkstations(res.workstations.slice(0, 4)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialToken) {
      handleVerifyToken(initialToken);
      onClearInitialToken?.();
    }
  }, [initialToken]);

  function handleSelectFormType(type: FormType) {
    setFormType(type);
    setCategory(type === 'Concern' ? CONCERN_CATEGORIES[0] : REPORT_CATEGORIES[0]);
  }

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
        `This workstation already has an active ${verifiedData.activeTicket?.formType || 'ticket'} (${verifiedData.activeTicket?.category}). Check "Submit anyway" if you are reporting a different issue.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitTicket({
        qrToken: verifiedData.token,
        formType,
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
      Alert.alert('Submission Failed', err.message || 'Could not submit form.');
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
    handleSelectFormType('Concern');
  }

  if (cameraOpen) {
    return (
      <View style={styles.cameraContainer}>
        <CameraView
          style={StyleSheet.absoluteFill}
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

  if (submittedTicket) {
    const isReport = submittedTicket.formType === 'Report';
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.successCard}>
          <View style={styles.successIconWrap}>
            <Ionicons name="checkmark-circle" size={64} color={COLORS.success} />
          </View>
          <Text style={styles.successTitle}>{submittedTicket.formType} Sent to IT Staff!</Text>
          <Text style={styles.successSub}>
            Your {submittedTicket.formType.toLowerCase()} has been delivered to the IT Staff account and logged on their dashboard.
          </Text>
          <View style={styles.ticketSummaryBox}>
            <Text style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Form Type: </Text>
              <Text style={{ fontWeight: '800', color: isReport ? COLORS.danger : COLORS.warning }}>
                {submittedTicket.formType}
              </Text>
            </Text>
            <Text style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Ticket ID: </Text>
              {submittedTicket.id}
            </Text>
            <Text style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Workstation: </Text>
              {submittedTicket.workstationId} ({submittedTicket.labRoom})
            </Text>
            <Text style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Issue: </Text>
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
      {!verifiedData && (
        <>
          <View style={styles.heroCard}>
            <View style={styles.heroBadge}>
              <Ionicons name="school" size={14} color={COLORS.primary} />
              <Text style={styles.heroBadgeText}>STUDENT PORTAL • NO LOGIN REQUIRED</Text>
            </View>
            <Text style={styles.heroTitle}>Scan Lab PC QR Code</Text>
            <Text style={styles.heroDesc}>
              Scan the QR sticker on your computer monitor or tower to send a Concern or Report directly to IT Staff.
            </Text>

            <TouchableOpacity style={styles.scanBigBtn} onPress={handleOpenCamera}>
              <Ionicons name="qr-code" size={24} color="#fff" />
              <Text style={styles.scanBigBtnText}>Scan Workstation QR Code</Text>
            </TouchableOpacity>
          </View>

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

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Quick Demo Scan (Mock Workstations)</Text>
            <Text style={styles.helperText}>
              Tap a lab computer to simulate scanning its QR code, or test a tampered QR token:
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

      {verifiedData?.workstation && (
        <>
          <View style={styles.lockedCard}>
            <View style={styles.lockedHeader}>
              <View style={styles.verifiedPill}>
                <Ionicons name="lock-closed" size={13} color={COLORS.success} />
                <Text style={styles.verifiedPillText}>VERIFIED &amp; LOCKED WORKSTATION</Text>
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

          {verifiedData.hasActiveTicket && verifiedData.activeTicket && (
            <View style={styles.warningBanner}>
              <Ionicons name="alert-circle" size={24} color={COLORS.warning} />
              <View style={{ flex: 1 }}>
                <Text style={styles.warningTitle}>Active {verifiedData.activeTicket.formType} Already Exists</Text>
                <Text style={styles.warningText}>
                  {verifiedData.activeTicket.id} ({verifiedData.activeTicket.status}):{' '}
                  {verifiedData.activeTicket.category} — &quot;{verifiedData.activeTicket.description || 'No notes'}&quot;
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

          {/* Step 1: Concern vs Report selector */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>1. What kind of form are you writing?</Text>
            <View style={styles.formTypeRow}>
              <TouchableOpacity
                style={[
                  styles.formTypeCard,
                  formType === 'Concern' && styles.formTypeConcernActive,
                ]}
                onPress={() => handleSelectFormType('Concern')}
              >
                <View style={styles.formTypeHeader}>
                  <Ionicons
                    name="help-circle"
                    size={20}
                    color={formType === 'Concern' ? COLORS.warning : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.formTypeTitle,
                      formType === 'Concern' && { color: '#92400E' },
                    ]}
                  >
                    Concern
                  </Text>
                </View>
                <Text style={styles.formTypeDesc}>
                  Intermittent or minor issues (e.g., mouse sometimes stops moving, PC randomly shutting down)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.formTypeCard,
                  formType === 'Report' && styles.formTypeReportActive,
                ]}
                onPress={() => handleSelectFormType('Report')}
              >
                <View style={styles.formTypeHeader}>
                  <Ionicons
                    name="alert-circle"
                    size={20}
                    color={formType === 'Report' ? COLORS.danger : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.formTypeTitle,
                      formType === 'Report' && { color: '#991B1B' },
                    ]}
                  >
                    Report
                  </Text>
                </View>
                <Text style={styles.formTypeDesc}>
                  Critical or missing hardware (e.g., mouse is missing, computer not turning on)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Step 2: Tailored Category */}
            <Text style={[styles.sectionTitle, { marginTop: 16 }]}>
              2. Select {formType} Category
            </Text>
            <View style={styles.chipWrap}>
              {activeCategories.map((cat) => {
                const selected = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.catChip,
                      selected &&
                        (formType === 'Report'
                          ? { backgroundColor: COLORS.danger, borderColor: COLORS.danger }
                          : { backgroundColor: COLORS.warning, borderColor: COLORS.warning }),
                    ]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.catChipText, selected && styles.catChipTextSelected]}>{cat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Step 3: Details */}
            <Text style={[styles.sectionTitle, { marginTop: 16 }]}>3. Describe the {formType}</Text>
            <TextInput
              style={styles.textArea}
              value={description}
              onChangeText={setDescription}
              placeholder={
                formType === 'Concern'
                  ? 'e.g., The mouse stops moving every few minutes, or the PC randomly shuts down...'
                  : 'e.g., The mouse is missing from the desk, or the computer will not turn on...'
              }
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

            <View style={styles.photoRow}>
              <TouchableOpacity style={styles.photoBtn} onPress={handlePickPhoto}>
                <Ionicons name="camera-outline" size={18} color={COLORS.primary} />
                <Text style={styles.photoBtnText}>
                  {photoBase64 ? 'Change Photo' : 'Attach Photo (Optional)'}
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
                formType === 'Report' ? { backgroundColor: COLORS.danger } : { backgroundColor: COLORS.primary },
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
                  <Text style={styles.primaryBtnText}>Send {formType} to IT Staff</Text>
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
  formTypeRow: { flexDirection: 'row', gap: 10 },
  formTypeCard: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: COLORS.surfaceMuted,
    gap: 6,
  },
  formTypeConcernActive: {
    borderColor: COLORS.warning,
    backgroundColor: COLORS.warningLight,
  },
  formTypeReportActive: {
    borderColor: COLORS.danger,
    backgroundColor: COLORS.dangerLight,
  },
  formTypeHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  formTypeTitle: { fontSize: 15, fontWeight: '900', color: COLORS.text },
  formTypeDesc: { fontSize: 11, color: COLORS.textSecondary, lineHeight: 15 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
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
