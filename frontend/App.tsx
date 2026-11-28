import React, { useEffect, useState } from 'react';
import {
  Modal,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { Ionicons } from '@expo/vector-icons';
import { api, getApiBaseUrl, setApiBaseUrl } from './src/services/api';
import { COLORS } from './src/theme/colors';
import { ScanReportScreen } from './src/screens/ScanReportScreen';
import { AdminDashboardScreen } from './src/screens/AdminDashboardScreen';
import { WorkstationsScreen } from './src/screens/WorkstationsScreen';
import { AlertsScreen } from './src/screens/AlertsScreen';

type TabKey = 'scan' | 'dashboard' | 'workstations' | 'alerts';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('scan');
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dbMode, setDbMode] = useState<string>('connecting...');

  // Backend URL Settings modal (handy when testing on a real phone over LAN)
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [urlInput, setUrlInput] = useState(getApiBaseUrl());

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

    // Handle deep links like qrlab://r/QRLAB:LAB1-PC01:8c4e19
    const handleUrl = (url: string | null) => {
      if (url && url.includes('QRLAB:')) {
        setPendingToken(url);
        setActiveTab('scan');
      }
    };
    Linking.getInitialURL().then(handleUrl);
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, []);

  function handleSaveServerUrl() {
    setApiBaseUrl(urlInput);
    setSettingsOpen(false);
    checkHealth();
    setRefreshTrigger((n) => n + 1);
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />

      {/* App Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>QR Lab Issue Reporter</Text>
          <Text style={styles.headerSub}>
            Backend: {dbMode === 'offline' ? 'Disconnected' : `Online (${dbMode})`}
          </Text>
        </View>
        <TouchableOpacity style={styles.settingsBtn} onPress={() => setSettingsOpen(true)}>
          <Ionicons name="server-outline" size={18} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* Active Screen */}
      <View style={styles.content}>
        {activeTab === 'scan' && (
          <ScanReportScreen
            initialToken={pendingToken}
            onClearInitialToken={() => setPendingToken(null)}
            onTicketSubmitted={() => {
              setRefreshTrigger((n) => n + 1);
              setUnreadCount((c) => c + 1);
            }}
          />
        )}
        {activeTab === 'dashboard' && <AdminDashboardScreen refreshTrigger={refreshTrigger} />}
        {activeTab === 'workstations' && (
          <WorkstationsScreen
            refreshTrigger={refreshTrigger}
            onTestScanWorkstation={(qrUrl) => {
              setPendingToken(qrUrl);
              setActiveTab('scan');
            }}
          />
        )}
        {activeTab === 'alerts' && (
          <AlertsScreen refreshTrigger={refreshTrigger} onUnreadChange={setUnreadCount} />
        )}
      </View>

      {/* Bottom Tab Navigation */}
      <View style={styles.tabBar}>
        <TabButton
          icon="qr-code-outline"
          label="Scan & Report"
          active={activeTab === 'scan'}
          onPress={() => setActiveTab('scan')}
        />
        <TabButton
          icon="clipboard-outline"
          label="Dashboard"
          active={activeTab === 'dashboard'}
          onPress={() => setActiveTab('dashboard')}
        />
        <TabButton
          icon="desktop-outline"
          label="Lab PCs"
          active={activeTab === 'workstations'}
          onPress={() => setActiveTab('workstations')}
        />
        <TabButton
          icon="notifications-outline"
          label="Alerts"
          badge={unreadCount}
          active={activeTab === 'alerts'}
          onPress={() => setActiveTab('alerts')}
        />
      </View>

      {/* Server URL Settings Modal */}
      <Modal visible={settingsOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Express Backend URL</Text>
            <Text style={styles.modalHint}>
              When testing on a physical phone via Expo Go, enter your computer&apos;s local Wi-Fi IP (e.g.
              http://192.168.1.15:4000).
            </Text>
            <TextInput
              style={styles.input}
              value={urlInput}
              onChangeText={setUrlInput}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://localhost:4000"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setSettingsOpen(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveServerUrl}>
                <Text style={styles.saveBtnText}>Connect</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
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
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: COLORS.text },
  headerSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },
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
