import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { CARD_SHADOW, COLORS } from '../theme/colors';
import { StaffAccount } from '../types';

interface Props {
  onSelectStudent: () => void;
  onStaffLoggedIn: (account: StaffAccount) => void;
}

export function PortalSelectScreen({ onSelectStudent, onStaffLoggedIn }: Props) {
  const [showStaffLogin, setShowStaffLogin] = useState(false);
  const [email, setEmail] = useState('staff@lab.edu');
  const [password, setPassword] = useState('staff123');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleStaffLogin(overrideEmail?: string, overridePassword?: string) {
    setError(null);
    setLoading(true);
    try {
      const account = await api.loginStaff(overrideEmail ?? email, overridePassword ?? password);
      onStaffLoggedIn(account);
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.brandBlock}>
        <View style={styles.logoCircle}>
          <Ionicons name="qr-code" size={34} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>Computer Lab Support</Text>
        <Text style={styles.subtitle}>
          Report a computer problem in seconds or manage lab maintenance as IT Staff.
        </Text>
      </View>

      {!showStaffLogin ? (
        <>
          {/* Simple 3-step explainer */}
          <View style={styles.howItWorks}>
            <View style={styles.stepItem}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>1</Text></View>
              <Text style={styles.stepLabel}>Scan PC QR</Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
            <View style={styles.stepItem}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>2</Text></View>
              <Text style={styles.stepLabel}>Concern / Report</Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color={COLORS.textMuted} />
            <View style={styles.stepItem}>
              <View style={styles.stepNum}><Text style={styles.stepNumText}>3</Text></View>
              <Text style={styles.stepLabel}>IT Notified</Text>
            </View>
          </View>

          <View style={styles.cardsWrap}>
            {/* Student Card */}
            <TouchableOpacity style={styles.studentCard} onPress={onSelectStudent} activeOpacity={0.85}>
              <View style={styles.cardTopRow}>
                <View style={[styles.iconBadge, { backgroundColor: COLORS.primaryLight }]}>
                  <Ionicons name="school" size={24} color={COLORS.primary} />
                </View>
                <View style={styles.zeroLoginPill}>
                  <Ionicons name="flash" size={11} color={COLORS.success} />
                  <Text style={styles.zeroLoginText}>INSTANT • NO LOGIN</Text>
                </View>
              </View>
              <Text style={styles.cardTitle}>I&apos;m a Student</Text>
              <Text style={styles.cardDesc}>
                Scan the QR sticker on your lab PC to send a Concern or Report to IT support.
              </Text>
              <View style={styles.studentBtn}>
                <Text style={styles.studentBtnText}>Start Scanning</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </View>
            </TouchableOpacity>

            {/* IT Staff Card */}
            <TouchableOpacity
              style={styles.staffCard}
              onPress={() => setShowStaffLogin(true)}
              activeOpacity={0.85}
            >
              <View style={styles.cardTopRow}>
                <View style={[styles.iconBadge, { backgroundColor: '#1E293B' }]}>
                  <Ionicons name="construct" size={24} color="#60A5FA" />
                </View>
                <View style={styles.staffPill}>
                  <Text style={styles.staffPillText}>STAFF ACCOUNT</Text>
                </View>
              </View>
              <Text style={[styles.cardTitle, { color: '#FFFFFF' }]}>I&apos;m IT Staff</Text>
              <Text style={[styles.cardDesc, { color: '#CBD5E1' }]}>
                View incoming student tickets, check the Live Seat Map, manage PCs, and export CSV logs.
              </Text>
              <View style={styles.staffCta}>
                <Text style={styles.staffCtaText}>Sign In to IT Dashboard</Text>
                <Ionicons name="arrow-forward" size={16} color="#60A5FA" />
              </View>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <View style={styles.loginCard}>
          <TouchableOpacity style={styles.backRow} onPress={() => setShowStaffLogin(false)}>
            <Ionicons name="arrow-back" size={18} color={COLORS.primary} />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>

          <Text style={styles.loginTitle}>IT Staff Sign In</Text>
          <Text style={styles.loginHint}>
            Sign in with your IT Staff account, or tap Quick Demo Login below.
          </Text>

          <Text style={styles.fieldLabel}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="staff@lab.edu"
            placeholderTextColor={COLORS.textMuted}
          />

          <Text style={styles.fieldLabel}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Enter password"
            placeholderTextColor={COLORS.textMuted}
          />

          {error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={COLORS.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity style={styles.loginBtn} onPress={() => handleStaffLogin()} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="log-in-outline" size={18} color="#fff" />
                <Text style={styles.loginBtnText}>Sign In</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.demoBtn}
            onPress={() => handleStaffLogin('staff@lab.edu', 'staff123')}
            disabled={loading}
          >
            <Ionicons name="sparkles-outline" size={15} color={COLORS.primary} />
            <Text style={styles.demoBtnText}>One-Tap Demo Staff Login</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, justifyContent: 'center', gap: 18 },
  brandBlock: { alignItems: 'center', gap: 6 },
  logoCircle: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontSize: 25, fontWeight: '900', color: COLORS.text, textAlign: 'center' },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20, maxWidth: 320 },
  howItWorks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stepNum: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  stepLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  cardsWrap: { gap: 14 },
  studentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    gap: 8,
    ...CARD_SHADOW,
  },
  staffCard: {
    backgroundColor: '#0F172A',
    borderRadius: 20,
    padding: 20,
    gap: 8,
    ...CARD_SHADOW,
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  iconBadge: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  zeroLoginPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  zeroLoginText: { fontSize: 10, fontWeight: '800', color: COLORS.success },
  staffPill: { backgroundColor: '#1E293B', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  staffPillText: { fontSize: 10, fontWeight: '800', color: '#60A5FA' },
  cardTitle: { fontSize: 21, fontWeight: '900', color: COLORS.text },
  cardDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  studentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  studentBtnText: { fontSize: 14, fontWeight: '800', color: '#fff' },
  staffCta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  staffCtaText: { fontSize: 14, fontWeight: '800', color: '#60A5FA' },
  loginCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
    ...CARD_SHADOW,
  },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  backText: { color: COLORS.primary, fontWeight: '700', fontSize: 14 },
  loginTitle: { fontSize: 21, fontWeight: '900', color: COLORS.text },
  loginHint: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.dangerLight,
    padding: 10,
    borderRadius: 10,
  },
  errorText: { fontSize: 12, color: COLORS.danger, fontWeight: '600', flex: 1 },
  loginBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 4,
  },
  loginBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  demoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: COLORS.primaryLight,
  },
  demoBtnText: { color: COLORS.primary, fontSize: 13, fontWeight: '800' },
});
