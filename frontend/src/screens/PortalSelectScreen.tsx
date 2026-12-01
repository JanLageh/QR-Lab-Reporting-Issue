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
import { COLORS } from '../theme/colors';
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

  async function handleStaffLogin() {
    setError(null);
    setLoading(true);
    try {
      const account = await api.loginStaff(email, password);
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
          <Ionicons name="qr-code" size={36} color={COLORS.primary} />
        </View>
        <Text style={styles.title}>QR Lab Issue System</Text>
        <Text style={styles.subtitle}>
          Choose your portal below. Students can scan &amp; submit right away without an account.
        </Text>
      </View>

      {!showStaffLogin ? (
        <View style={styles.cardsWrap}>
          {/* Student / User Side Card */}
          <TouchableOpacity style={styles.studentCard} onPress={onSelectStudent} activeOpacity={0.85}>
            <View style={styles.cardTopRow}>
              <View style={[styles.iconBadge, { backgroundColor: COLORS.primaryLight }]}>
                <Ionicons name="school-outline" size={26} color={COLORS.primary} />
              </View>
              <View style={styles.zeroLoginPill}>
                <Text style={styles.zeroLoginText}>NO LOGIN NEEDED</Text>
              </View>
            </View>
            <Text style={styles.cardTitle}>Student Side</Text>
            <Text style={styles.cardDesc}>
              Scan a lab computer&apos;s QR sticker and send a Concern or Report directly to IT Staff.
            </Text>
            <View style={styles.cardCta}>
              <Text style={styles.cardCtaText}>Enter Student Portal</Text>
              <Ionicons name="arrow-forward" size={16} color={COLORS.primary} />
            </View>
          </TouchableOpacity>

          {/* IT Staff Side Card */}
          <TouchableOpacity
            style={styles.staffCard}
            onPress={() => setShowStaffLogin(true)}
            activeOpacity={0.85}
          >
            <View style={styles.cardTopRow}>
              <View style={[styles.iconBadge, { backgroundColor: '#1E293B' }]}>
                <Ionicons name="construct-outline" size={26} color="#38BDF8" />
              </View>
              <View style={styles.staffPill}>
                <Text style={styles.staffPillText}>STAFF ACCOUNT</Text>
              </View>
            </View>
            <Text style={[styles.cardTitle, { color: '#FFFFFF' }]}>IT Staff Side</Text>
            <Text style={[styles.cardDesc, { color: '#CBD5E1' }]}>
              Sign in to receive student Concerns &amp; Reports, manage lab PCs, generate QR stickers, and export CSV logs.
            </Text>
            <View style={styles.cardCta}>
              <Text style={[styles.cardCtaText, { color: '#38BDF8' }]}>Sign In as IT Staff</Text>
              <Ionicons name="arrow-forward" size={16} color="#38BDF8" />
            </View>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.loginCard}>
          <TouchableOpacity style={styles.backRow} onPress={() => setShowStaffLogin(false)}>
            <Ionicons name="arrow-back" size={18} color={COLORS.primary} />
            <Text style={styles.backText}>Back to Portal Selection</Text>
          </TouchableOpacity>

          <Text style={styles.loginTitle}>IT Staff Account Sign In</Text>
          <Text style={styles.loginHint}>Demo account pre-filled: staff@lab.edu / staff123</Text>

          <Text style={styles.fieldLabel}>Staff Email</Text>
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

          <TouchableOpacity style={styles.loginBtn} onPress={handleStaffLogin} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="log-in-outline" size={18} color="#fff" />
                <Text style={styles.loginBtnText}>Sign In to Staff Dashboard</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, justifyContent: 'center', gap: 20 },
  brandBlock: { alignItems: 'center', gap: 8, marginBottom: 4 },
  logoCircle: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.text, textAlign: 'center' },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 19, maxWidth: 320 },
  cardsWrap: { gap: 14 },
  studentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    gap: 8,
  },
  staffCard: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 20,
    gap: 8,
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  iconBadge: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  zeroLoginPill: { backgroundColor: COLORS.successLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  zeroLoginText: { fontSize: 10, fontWeight: '800', color: COLORS.success },
  staffPill: { backgroundColor: '#1E293B', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  staffPillText: { fontSize: 10, fontWeight: '800', color: '#38BDF8' },
  cardTitle: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  cardDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  cardCta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  cardCtaText: { fontSize: 14, fontWeight: '800', color: COLORS.primary },
  loginCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  backText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  loginTitle: { fontSize: 20, fontWeight: '900', color: COLORS.text },
  loginHint: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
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
    borderRadius: 8,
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
    marginTop: 6,
  },
  loginBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
