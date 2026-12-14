import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { Ionicons } from '@expo/vector-icons';
import { api, getApiBaseUrl, isMockMode, setApiBaseUrl, setMockMode } from './src/services/api';
import { COLORS } from './src/theme/colors';
import { StaffAccount, UserRole } from './src/types';
import { PortalSelectScreen } from './src/screens/PortalSelectScreen';
import { ScanReportScreen } from './src/screens/ScanReportScreen';
import { AdminDashboardScreen } from './src/screens/AdminDashboardScreen';
import { WorkstationsScreen } from './src/screens/WorkstationsScreen';
import { AlertsScreen } from './src/screens/AlertsScreen';

type StaffTabKey = 'dashboard' | 'workstations' | 'alerts';

export default function App() {
  const [role, setRole] = useState<UserRole | null>(null);
  const [staffAccount, setStaffAccount] = useState<StaffAccount | null>(null);
  const [staffTab, setStaffTab] = useState<StaffTabKey>('dashboard');

  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dbMode, setDbMode] = useState<string>('connecting...');

  // Data source settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [urlInput, setUrlInput] = useState(getApiBaseUrl());
  const [mockEnabled, setMockEnabled] = useState(isMockMode());

  const checkHealth = () => {
    api
      .health()
      .then((res) => setDbMode(res.databaseMode))
      .catch(() => setDbMode('offline'));
  };

  useEffect(() => {
    checkHealth();
    api
      .getNotifications()
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => {});

    // Handle deep links like qrlab://r/QRLAB:LAB1-PC01:8c4e19 -> jump straight to Student Side
    const handleUrl = (url: string | null) => {
      if (url && url.includes('QRLAB:')) {
        setPendingToken(url);
        setRole('student');
      }
    };
    Linking.getInitialURL().then(handleUrl);
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, []);

  function handleSaveServerUrl() {
    setMockMode(mockEnabled);
    setApiBaseUrl(urlInput);
    setSettingsOpen(false);
    checkHealth();
    setRefreshTrigger((n) => n + 1);
  }

  async function handleResetMockData() {
    await api.resetDemoData();
    const notifs = await api.getNotifications();
    setUnreadCount(notifs.unreadCount);
    setRefreshTrigger((n) => n + 1);
    setSettingsOpen(false);
    Alert.alert('Demo Data Reset', 'All mock workstations, concerns, reports, and alerts have been restored.');
  }

  function handleSwitchRole() {
    setRole(null);
    setStaffAccount(null);
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar style="dark" />

        {/* App Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {role === 'student'
                ? 'Student Portal'
                : role === 'staff'
                ? 'IT Staff Portal'
                : 'QR Lab Issue System'}
            </Text>
            <View style={styles.statusSubRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: dbMode === 'offline' ? COLORS.danger : COLORS.success },
                ]}
              />
              <Text style={styles.headerSub} numberOfLines={1}>
                {role === 'staff' && staffAccount
                  ? `${staffAccount.name} • ${
                      dbMode === 'mock-data' ? 'Demo Mode' : dbMode === 'offline' ? 'Offline' : 'Live Cloud'
                    }`
                  : dbMode === 'mock-data'
                  ? 'Demo Mode (Offline Ready)'
                  : dbMode === 'offline'
                  ? 'Offline'
                  : 'Live Cloud Connected'}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            {role && (
              <TouchableOpacity style={styles.switchBtn} onPress={handleSwitchRole}>
                <Ionicons
                  name={role === 'staff' ? 'log-out-outline' : 'swap-horizontal-outline'}
                  size={15}
                  color={COLORS.primary}
                />
                <Text style={styles.switchBtnText}>
                  {role === 'staff' ? 'Sign Out' : 'Switch Role'}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.settingsBtn} onPress={() => setSettingsOpen(true)}>
              <Ionicons name="settings-outline" size={18} color={COLORS.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.content}>
          {!role && (
            <PortalSelectScreen
              onSelectStudent={() => setRole('student')}
              onStaffLoggedIn={(account) => {
                setStaffAccount(account);
                setRole('staff');
                setStaffTab('dashboard');
              }}
            />
          )}

          {/* Student Side: Only QR Scan & Concern/Report Form */}
          {role === 'student' && (
            <ScanReportScreen
              initialToken={pendingToken}
              onClearInitialToken={() => setPendingToken(null)}
              onTicketSubmitted={() => {
                setRefreshTrigger((n) => n + 1);
                setUnreadCount((c) => c + 1);
              }}
            />
          )}

          {/* IT Staff Side: Dashboard, Lab PCs, Alerts */}
          {role === 'staff' && (
            <>
              {staffTab === 'dashboard' && <AdminDashboardScreen refreshTrigger={refreshTrigger} />}
              {staffTab === 'workstations' && (
                <WorkstationsScreen
                  refreshTrigger={refreshTrigger}
                  onTestScanWorkstation={(qrUrl) => {
                    setPendingToken(qrUrl);
                    setRole('student');
                  }}
                />
              )}
              {staffTab === 'alerts' && (
                <AlertsScreen
                  refreshTrigger={refreshTrigger}
                  onUnreadChange={setUnreadCount}
                  onOpenDashboard={() => setStaffTab('dashboard')}
                />
              )}
            </>
          )}
        </View>

        {/* Bottom Tab Navigation (IT Staff Side Only) */}
        {role === 'staff' && (
          <View style={styles.tabBar}>
            <TabButton
              icon="clipboard-outline"
              label="Dashboard"
              active={staffTab === 'dashboard'}
              onPress={() => setStaffTab('dashboard')}
            />
            <TabButton
              icon="desktop-outline"
              label="Lab PCs"
              active={staffTab === 'workstations'}
              onPress={() => setStaffTab('workstations')}
            />
            <TabButton
              icon="notifications-outline"
              label="Alerts"
              badge={unreadCount}
              active={staffTab === 'alerts'}
              onPress={() => setStaffTab('alerts')}
            />
          </View>
        )}

        {/* Data Source Settings Modal */}
        <Modal visible={settingsOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>App Settings</Text>
              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: mockEnabled ? COLORS.primaryLight : COLORS.surfaceMuted,
                  padding: 12,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: mockEnabled ? COLORS.primary : COLORS.border,
                }}
                onPress={() => setMockEnabled((prev) => !prev)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '800', color: COLORS.text, fontSize: 13 }}>
                    Use Built-in Mock Data
                  </Text>
                  <Text style={{ fontSize: 11, color: COLORS.textSecondary, marginTop: 2 }}>
                    Run everything offline with pre-loaded sample labs, concerns, reports, and alerts
                  </Text>
                </View>
                <Ionicons
                  name={mockEnabled ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={mockEnabled ? COLORS.primary : COLORS.textMuted}
                />
              </TouchableOpacity>

              {mockEnabled ? (
                <TouchableOpacity style={styles.resetBtn} onPress={handleResetMockData}>
                  <Ionicons name="refresh-outline" size={16} color={COLORS.warning} />
                  <Text style={styles.resetBtnText}>Reset Demo Mock Data</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <Text style={styles.modalHint}>
                    Express Backend URL — when testing on a physical phone via Expo Go, enter your computer&apos;s
                    local Wi-Fi IP (e.g. http://192.168.1.15:4000).
                  </Text>
                  <TextInput
                    style={styles.input}
                    value={urlInput}
                    onChangeText={setUrlInput}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="http://localhost:4000"
                  />
                </>
              )}
              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setSettingsOpen(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveServerUrl}>
                  <Text style={styles.saveBtnText}>Apply</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function TabButton({
  icon,
  label,
  active,
  badge = 0,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  badge?: number;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.tabItem} onPress={onPress}>
      <View>
        <Ionicons name={icon} size={22} color={active ? COLORS.primary : COLORS.textMuted} />
        {badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
          </View>
        )}
      </View>
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: COLORS.text },
  statusSubRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  headerSub: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
  },
  switchBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  settingsBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: COLORS.primaryLight,
  },
  content: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  tabLabelActive: { color: COLORS.primary, fontWeight: '800' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: COLORS.danger,
    borderRadius: 999,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 20, gap: 10 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  modalHint: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.warningLight,
  },
  resetBtnText: { fontSize: 13, fontWeight: '700', color: '#92400E' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  cancelBtnText: { fontWeight: '700', color: COLORS.textSecondary },
  saveBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: 'center' },
  saveBtnText: { fontWeight: '700', color: '#fff' },
});
