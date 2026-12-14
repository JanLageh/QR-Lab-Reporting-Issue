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
import { CARD_SHADOW, COLORS } from '../theme/colors';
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
  const [showManual, setShowManual] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [verifiedData, setVerifiedData] = useState<VerifyResponse | null>(null);
  const [sampleWorkstations, setSampleWorkstations] = useState<Workstation[]>([]);

  // Student form state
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
  const currentStep = submittedTicket ? 3 : verifiedData ? 2 : 1;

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
        'Camera Scanner',
        'Camera scanning works on your phone (APK / Expo Go). On desktop web, tap any Sample PC below to try it.'
      );
      return;
    }
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Camera Needed', 'Please allow camera access to scan workstation QR stickers.');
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
        'Already Reported',
        `This computer already has an active ${verifiedData.activeTicket?.formType || 'ticket'}. Check "Submit anyway" if you are reporting a different issue.`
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
      Alert.alert('Could Not Send', err.message || 'Please try again.');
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
          <Text style={styles.cameraTitle}>Point at the PC&apos;s QR Sticker</Text>
          <View style={styles.scanFrame} />
          <TouchableOpacity style={styles.cancelScanBtn} onPress={() => setCameraOpen(false)}>
            <Ionicons name="close" size={20} color="#fff" />
            <Text style={styles.cancelScanText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Clean 3-Step Progress Bar */}
      <View style={styles.stepper}>
        {[
          { step: 1, label: 'Scan PC' },
          { step: 2, label: 'Write Form' },
          { step: 3, label: 'Sent' },
        ].map((item, idx) => {
          const done = currentStep > item.step;
          const active = currentStep === item.step;
          return (
            <React.Fragment key={item.step}>
              <View style={styles.stepPill}>
                <View
                  style={[
                    styles.stepCircle,
                    active && styles.stepCircleActive,
                    done && styles.stepCircleDone,
                  ]}
                >
                  {done ? (
                    <Ionicons name="checkmark" size={12} color="#fff" />
                  ) : (
                    <Text style={[styles.stepCircleText, (active || done) && { color: '#fff' }]}>
                      {item.step}
                    </Text>
                  )}
                </View>
                <Text style={[styles.stepPillLabel, active && { color: COLORS.primary }]}>
                  {item.label}
                </Text>
              </View>
              {idx < 2 && <View style={[styles.stepLine, done && { backgroundColor: COLORS.success }]} />}
            </React.Fragment>
          );
        })}
      </View>

      {/* STEP 3: Confirmation */}
      {submittedTicket && (
        <View style={styles.successCard}>
          <View style={styles.successIconWrap}>
            <Ionicons name="checkmark-circle" size={64} color={COLORS.success} />
          </View>
          <Text style={styles.successTitle}>{submittedTicket.formType} Sent!</Text>
          <Text style={styles.successSub}>
            Thank you. IT Staff has been notified about {submittedTicket.workstationId}.
          </Text>
          <View style={styles.ticketSummaryBox}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Type</Text>
              <Text
                style={[
                  styles.summaryVal,
                  { color: submittedTicket.formType === 'Report' ? COLORS.danger : COLORS.warning },
                ]}
              >
                {submittedTicket.formType}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Computer</Text>
              <Text style={styles.summaryVal}>
                {submittedTicket.workstationId} ({submittedTicket.labRoom})
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Issue</Text>
              <Text style={styles.summaryVal}>{submittedTicket.category}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Ticket #</Text>
              <Text style={styles.summaryVal}>{submittedTicket.id}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.primaryBtn} onPress={handleReset}>
            <Ionicons name="qr-code-outline" size={18} color="#fff" />
            <Text style={styles.primaryBtnText}>Scan Another Computer</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* STEP 1: Scan QR */}
      {!submittedTicket && !verifiedData && (
        <>
          <View style={styles.heroCard}>
            <View style={styles.heroIconWrap}>
              <Ionicons name="qr-code-outline" size={34} color={COLORS.primary} />
            </View>
            <Text style={styles.heroTitle}>Scan the PC&apos;s QR Sticker</Text>
            <Text style={styles.heroDesc}>
              Point your camera at the QR code on the monitor or tower so we know the exact lab room and computer number.
            </Text>

            <TouchableOpacity style={styles.scanBigBtn} onPress={handleOpenCamera}>
              <Ionicons name="camera" size={22} color="#fff" />
              <Text style={styles.scanBigBtnText}>Open QR Scanner</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.manualToggle}
              onPress={() => setShowManual((prev) => !prev)}
            >
              <Text style={styles.manualToggleText}>
                {showManual ? 'Hide manual code entry' : 'Or enter QR code manually'}
              </Text>
              <Ionicons
                name={showManual ? 'chevron-up' : 'chevron-down'}
                size={15}
                color={COLORS.primary}
              />
            </TouchableOpacity>

            {showManual && (
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.inputFlex}
                  value={manualInput}
                  onChangeText={setManualInput}
                  placeholder="Paste QR link or QRLAB:..."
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
                    <Text style={styles.verifySmallBtnText}>Go</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>

          {verifyError && (
            <View style={styles.errorBanner}>
              <Ionicons name="shield-outline" size={22} color={COLORS.danger} />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorTitle}>Invalid QR Code</Text>
                <Text style={styles.errorText}>{verifyError}</Text>
              </View>
            </View>
          )}

          {/* Friendly Quick Demo Picker */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Quick Demo (No Sticker Needed)</Text>
            <Text style={styles.helperText}>Tap a sample computer below to test the form right away:</Text>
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
                <Text style={[styles.demoChipText, { color: COLORS.danger }]}>Test Fake QR</Text>
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}

      {/* STEP 2: Concern vs Report Form */}
      {!submittedTicket && verifiedData?.workstation && (
        <>
          <View style={styles.lockedCard}>
            <View style={styles.lockedLeft}>
              <View style={styles.verifiedPill}>
                <Ionicons name="checkmark-circle" size={13} color={COLORS.success} />
                <Text style={styles.verifiedPillText}>VERIFIED PC</Text>
              </View>
              <Text style={styles.lockedWsId}>{verifiedData.workstation.id}</Text>
              <Text style={styles.lockedLab}>{verifiedData.workstation.labRoom}</Text>
            </View>
            <TouchableOpacity style={styles.rescanPill} onPress={handleReset}>
              <Ionicons name="scan-outline" size={14} color="#fff" />
              <Text style={styles.rescanText}>Change</Text>
            </TouchableOpacity>
          </View>

          {verifiedData.hasActiveTicket && verifiedData.activeTicket && (
            <View style={styles.warningBanner}>
              <Ionicons name="information-circle" size={22} color={COLORS.warning} />
              <View style={{ flex: 1 }}>
                <Text style={styles.warningTitle}>Already Reported</Text>
                <Text style={styles.warningText}>
                  IT Staff is already aware of: &quot;{verifiedData.activeTicket.category}&quot; (
                  {verifiedData.activeTicket.status}).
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
                  <Text style={styles.checkboxLabel}>It&apos;s a different issue — submit anyway</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>What kind of form are you writing?</Text>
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
                  Intermittent issue (e.g., mouse stops moving, PC randomly shuts down)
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
                  Missing or broken (e.g., mouse is missing, PC won&apos;t turn on)
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>What&apos;s happening?</Text>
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

            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>Short Description</Text>
            <TextInput
              style={styles.textArea}
              value={description}
              onChangeText={setDescription}
              placeholder={
                formType === 'Concern'
                  ? 'e.g., Mouse cursor freezes every few minutes...'
                  : 'e.g., The mouse is missing from this desk...'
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
                  placeholder="Anonymous"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Student ID (Optional)</Text>
                <TextInput
                  style={styles.input}
                  value={studentId}
                  onChangeText={setStudentId}
                  placeholder="2023-00123"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
            </View>

            <View style={styles.photoRow}>
              <TouchableOpacity style={styles.photoBtn} onPress={handlePickPhoto}>
                <Ionicons name="image-outline" size={18} color={COLORS.primary} />
                <Text style={styles.photoBtnText}>
                  {photoBase64 ? 'Change Attached Photo' : 'Attach Photo (Optional)'}
                </Text>
              </TouchableOpacity>
              {photoBase64 && (
                <TouchableOpacity onPress={() => setPhotoBase64(null)}>
                  <Text style={{ color: COLORS.danger, fontWeight: '700', fontSize: 13 }}>Remove</Text>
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
  container: { padding: 16, gap: 14, paddingBottom: 36 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepPill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: { backgroundColor: COLORS.primary },
  stepCircleDone: { backgroundColor: COLORS.success },
  stepCircleText: { fontSize: 11, fontWeight: '800', color: COLORS.textMuted },
  stepPillLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  stepLine: { width: 22, height: 2, backgroundColor: COLORS.border, marginHorizontal: 6 },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    ...CARD_SHADOW,
  },
  heroIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroTitle: { fontSize: 21, fontWeight: '900', color: COLORS.text, textAlign: 'center', marginBottom: 6 },
  heroDesc: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 18 },
  scanBigBtn: {
    width: '100%',
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 15,
    borderRadius: 14,
  },
  scanBigBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  manualToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 14 },
  manualToggleText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  helperText: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 10 },
  inputRow: { flexDirection: 'row', gap: 8, width: '100%', marginTop: 12 },
  inputFlex: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  verifySmallBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 18,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifySmallBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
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
    borderRadius: 14,
    padding: 14,
    alignItems: 'flex-start',
  },
  errorTitle: { fontSize: 14, fontWeight: '800', color: COLORS.danger, marginBottom: 2 },
  errorText: { fontSize: 13, color: '#7F1D1D', lineHeight: 18 },
  lockedCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...CARD_SHADOW,
  },
  lockedLeft: { flex: 1 },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 6,
  },
  verifiedPillText: { fontSize: 10, fontWeight: '800', color: COLORS.success },
  lockedWsId: { fontSize: 24, fontWeight: '900', color: '#FFFFFF' },
  lockedLab: { fontSize: 14, fontWeight: '600', color: '#CBD5E1', marginTop: 2 },
  rescanPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  rescanText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  warningBanner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.warningLight,
    borderColor: COLORS.warning,
    borderWidth: 1,
    borderRadius: 14,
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
    borderRadius: 14,
    padding: 13,
    backgroundColor: COLORS.surfaceMuted,
    gap: 6,
  },
  formTypeConcernActive: { borderColor: COLORS.warning, backgroundColor: COLORS.warningLight },
  formTypeReportActive: { borderColor: COLORS.danger, backgroundColor: COLORS.dangerLight },
  formTypeHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  formTypeTitle: { fontSize: 15, fontWeight: '900', color: COLORS.text },
  formTypeDesc: { fontSize: 11, color: COLORS.textSecondary, lineHeight: 16 },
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
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
    minHeight: 84,
    textAlignVertical: 'top',
  },
  twoCol: { flexDirection: 'row', gap: 10, marginTop: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  photoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  photoBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  photoPreview: { width: '100%', height: 160, borderRadius: 12, marginTop: 10, resizeMode: 'cover' },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 14,
    marginTop: 18,
  },
  btnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  successCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  successIconWrap: { marginBottom: 8 },
  successTitle: { fontSize: 23, fontWeight: '900', color: COLORS.text },
  successSub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginTop: 6, marginBottom: 18 },
  ticketSummaryBox: {
    width: '100%',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    padding: 14,
    gap: 10,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  summaryVal: { fontSize: 13, fontWeight: '700', color: COLORS.text },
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
    borderColor: '#60A5FA',
    borderRadius: 20,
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
