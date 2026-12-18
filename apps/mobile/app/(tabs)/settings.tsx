import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { NemoInput } from '../../src/components/ui/NemoInput';
import { StateView } from '../../src/components/ui/StateView';
import { authService } from '../../src/services/authService';
import { financeService } from '../../src/services/financeService';
import { registerForPushNotificationsAsync } from '../../src/services/notificationsHelper';
import { useKeyboardInset } from '../../src/hooks/useKeyboardInset';
import { useAuthStore } from '../../src/store/authStore';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

export default function SettingsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const keyboardInset = useKeyboardInset();

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: () => financeService.getProfile(),
  });

  const notifQuery = useQuery({
    queryKey: ['notification-prefs'],
    queryFn: () => financeService.getNotificationPrefs(),
  });

  const [fullName, setFullName] = useState('');
  const [occupation, setOccupation] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [estIncome, setEstIncome] = useState('0');
  const [estExpenses, setEstExpenses] = useState('0');
  const [currentSavings, setCurrentSavings] = useState('0');
  const [existingDebt, setExistingDebt] = useState('0');
  const [saveBanner, setSaveBanner] = useState<string | null>(null);
  const [pushNote, setPushNote] = useState<string | null>(null);

  useEffect(() => {
    if (!profileQuery.data) return;
    const p = profileQuery.data;
    setFullName(p.fullName);
    setOccupation(p.occupation ?? '');
    setCurrency(p.currency);
    setEstIncome(String(p.estimatedMonthlyIncome));
    setEstExpenses(String(p.estimatedMonthlyExpenses));
    setCurrentSavings(String(p.declaredCurrentSavings));
    setExistingDebt(String(p.declaredExistingDebt));
  }, [profileQuery.data]);

  const updateProfileMutation = useMutation({
    mutationFn: () =>
      financeService.updateProfile({
        fullName: fullName.trim(),
        occupation: occupation.trim(),
        currency: currency.trim().toUpperCase() || 'USD',
        estimatedMonthlyIncome: Number(estIncome) || 0,
        estimatedMonthlyExpenses: Number(estExpenses) || 0,
        declaredCurrentSavings: Number(currentSavings) || 0,
        declaredExistingDebt: Number(existingDebt) || 0,
      }),
    onSuccess: async () => {
      await Promise.all([
        authService.fetchMe(),
        queryClient.invalidateQueries({ queryKey: ['profile'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      setSaveBanner('Profile & financial settings saved.');
    },
  });

  const updatePrefMutation = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      financeService.updateNotificationPrefs(patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notification-prefs'] });
    },
  });

  const handleEnablePush = async () => {
    const res = await registerForPushNotificationsAsync();
    setPushNote(res.note);
    if (res.expoPushToken) {
      updatePrefMutation.mutate({ expoPushToken: res.expoPushToken });
    }
  };

  const handleLogout = async () => {
    await authService.logout();
    queryClient.clear();
    router.replace('/(auth)/intro');
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This permanently deletes your Nemo account and all transactions, statements, budgets, and chat history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await financeService.deleteAccount();
            await useAuthStore.getState().clearSession();
            queryClient.clear();
            router.replace('/(auth)/intro');
          },
        },
      ],
    );
  };

  if (profileQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <StateView mode="loading" title="Loading settings..." />
      </SafeAreaView>
    );
  }

  const prefs = notifQuery.data;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: spacing.lg + keyboardInset }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Text style={styles.title}>Profile & Settings</Text>

        {/* Profile Information */}
        <NemoCard style={styles.card}>
          <Text style={styles.sectionTitle}>Profile & Financial Baseline</Text>
          <Text style={styles.emailLine}>Signed in as {user?.email}</Text>

          {saveBanner ? <Text style={styles.successBanner}>{saveBanner}</Text> : null}

          <NemoInput label="Full Name" value={fullName} onChangeText={setFullName} />
          <NemoInput label="Occupation" value={occupation} onChangeText={setOccupation} />
          <NemoInput
            label="Currency (3-letter code)"
            value={currency}
            maxLength={3}
            autoCapitalize="characters"
            onChangeText={setCurrency}
          />
          <NemoInput
            label="Estimated Monthly Income (Onboarding Baseline)"
            keyboardType="numeric"
            value={estIncome}
            onChangeText={setEstIncome}
          />
          <NemoInput
            label="Estimated Monthly Expenses (Onboarding Baseline)"
            keyboardType="numeric"
            value={estExpenses}
            onChangeText={setEstExpenses}
          />
          <NemoInput
            label="Declared Current Savings"
            keyboardType="numeric"
            value={currentSavings}
            onChangeText={setCurrentSavings}
          />
          <NemoInput
            label="Declared Existing Debt"
            keyboardType="numeric"
            value={existingDebt}
            onChangeText={setExistingDebt}
          />

          <NemoButton
            title="Save Profile Changes"
            variant="primary"
            loading={updateProfileMutation.isPending}
            onPress={() => updateProfileMutation.mutate()}
          />
        </NemoCard>

        {/* Notification Preferences */}
        <NemoCard style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Notifications</Text>
            <Pressable onPress={() => router.push('/notifications')}>
              <Text style={styles.linkText}>View Alerts</Text>
            </Pressable>
          </View>

          {(
            [
              ['budgetLimitsEnabled', 'Budget Limit Alerts'],
              ['savingsMilestonesEnabled', 'Savings Milestones'],
              ['monthlySummaryEnabled', 'Monthly Spending Summaries'],
              ['remindersEnabled', 'Financial Check-In Reminders'],
            ] as const
          ).map(([field, label]) => (
            <View key={field} style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>{label}</Text>
              <Switch
                value={prefs ? Boolean(prefs[field]) : true}
                onValueChange={(val) => updatePrefMutation.mutate({ [field]: val })}
              />
            </View>
          ))}

          <NemoButton
            title="Sync Device Push Permission"
            variant="outline"
            onPress={handleEnablePush}
          />
          {pushNote ? <Text style={styles.noteText}>{pushNote}</Text> : null}
        </NemoCard>

        {/* Shortcuts & Privacy */}
        <NemoCard style={styles.card}>
          <Text style={styles.sectionTitle}>Data, Privacy & Shortcuts</Text>
          <Text style={styles.privacyText}>
            Your financial records, PDF statement extractions, and Nemo conversations are strictly isolated to your user ID in PostgreSQL. Nemo is not connected directly to a bank and provides informational assistance only.
          </Text>

          <Pressable
            onPress={() => router.push('/(onboarding)')}
            style={styles.menuRow}
          >
            <Ionicons name="compass-outline" size={20} color={colors.navy} />
            <Text style={styles.menuText}>Revisit Guided Financial Onboarding</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/statements/upload')}
            style={styles.menuRow}
          >
            <Ionicons name="document-text-outline" size={20} color={colors.navy} />
            <Text style={styles.menuText}>Upload Bank Statement PDF</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(tabs)/nemo')}
            style={styles.menuRow}
          >
            <Ionicons name="chatbubbles-outline" size={20} color={colors.navy} />
            <Text style={styles.menuText}>Manage Nemo Chat History</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        </NemoCard>

        {/* Account Actions */}
        <View style={styles.accountActions}>
          <NemoButton title="Logout" variant="outline" onPress={handleLogout} />
          <NemoButton title="Delete Account" variant="danger" onPress={handleDeleteAccount} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center', gap: spacing.md },
  title: { ...typography.h1, color: colors.navy },
  card: { gap: spacing.sm },
  sectionTitle: { ...typography.h3, color: colors.navy },
  emailLine: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  successBanner: {
    backgroundColor: colors.mintSoft,
    color: colors.teal,
    padding: spacing.sm,
    borderRadius: radii.sm,
    ...typography.caption,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkText: { ...typography.caption, color: colors.teal, fontWeight: '700' },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  toggleLabel: { ...typography.body, color: colors.textPrimary },
  noteText: { ...typography.micro, color: colors.textSecondary },
  privacyText: { ...typography.caption, color: colors.textSecondary, lineHeight: 19 },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  menuText: { ...typography.bodyMedium, color: colors.navy, flex: 1 },
  accountActions: { gap: spacing.sm, marginBottom: spacing.xxl },
});
