import React from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CATEGORY_LABELS, type NemoState } from '@nemo/shared';
import { NemoMascot } from '../../src/components/nemo/NemoMascot';
import {
  ExpenseDonutChart,
  MonthlyBarChart,
  ProgressBar,
} from '../../src/components/charts/FinanceCharts';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { DataBadge, StateView } from '../../src/components/ui/StateView';
import { financeService } from '../../src/services/financeService';
import { useAuthStore } from '../../src/store/authStore';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';
import { formatCurrency, formatShortDate } from '../../src/utils/format';

export default function DashboardScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => financeService.getDashboard(),
  });

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <StateView mode="loading" title="Loading your financial overview..." />
      </SafeAreaView>
    );
  }

  if (isError || !data) {
    return (
      <SafeAreaView style={styles.safe}>
        <StateView
          mode="error"
          title="Could not load dashboard"
          message={(error as Error)?.message ?? 'Check your backend API connection.'}
          actionLabel="Retry"
          onAction={() => void refetch()}
        />
      </SafeAreaView>
    );
  }

  const { totals, dataBasis, currency } = data;
  const hasAnyExceededBudget = data.budgets.some((b) => b.status === 'EXCEEDED');
  const hasCompletedGoal = data.savingsGoals.some((g) => g.isCompleted);

  const nemoMood: NemoState =
    totals.remainingCashFlow < 0 || hasAnyExceededBudget
      ? 'warning'
      : hasCompletedGoal
        ? 'celebration'
        : dataBasis.hasRecordedTransactions
          ? 'happy'
          : 'idle';

  const usingEstimatedCashflow = !dataBasis.hasRecordedTransactions && dataBasis.hasOnboardingEstimates;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
        }
      >
        {/* Top Greeting Bar */}
        <View style={styles.topHeader}>
          <View>
            <Text style={styles.greetingSub}>Welcome back,</Text>
            <Text style={styles.greetingName}>{user?.fullName ?? 'Friend'}</Text>
          </View>
          <View style={styles.topIcons}>
            <Pressable
              onPress={() => router.push('/notifications')}
              style={styles.iconBtn}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={22} color={colors.navy} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/statements/upload')}
              style={[styles.iconBtn, { backgroundColor: colors.tealSoft }]}
              accessibilityLabel="Upload statement PDF"
            >
              <Ionicons name="document-attach-outline" size={22} color={colors.teal} />
            </Pressable>
          </View>
        </View>

        {/* Nemo Companion Card */}
        <NemoCard variant="navy" style={styles.heroCard}>
          <View style={styles.heroRow}>
            <NemoMascot state={nemoMood} size={86} showAura={false} />
            <View style={styles.heroRight}>
              <View style={styles.heroBadges}>
                <DataBadge
                  label={
                    usingEstimatedCashflow
                      ? 'Estimated (Onboarding)'
                      : dataBasis.hasRecordedTransactions
                        ? 'Verified Recorded'
                        : 'No Records Yet'
                  }
                  tone={usingEstimatedCashflow ? 'estimate' : 'verified'}
                />
                {user?.isDemo ? <DataBadge label="Seeded Demo" tone="demo" /> : null}
              </View>
              <Text style={styles.cashFlowLabel}>Remaining Monthly Cash Flow</Text>
              <Text
                style={[
                  styles.cashFlowAmount,
                  totals.remainingCashFlow < 0 && { color: colors.coral },
                ]}
              >
                {formatCurrency(totals.remainingCashFlow, currency)}
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)/nemo')}
                style={styles.askNemoPill}
              >
                <Ionicons name="sparkles" size={14} color={colors.navy} />
                <Text style={styles.askNemoText}>Ask Nemo about this month →</Text>
              </Pressable>
            </View>
          </View>
        </NemoCard>

        {/* Primary Metrics Grid */}
        <View style={styles.metricsGrid}>
          <NemoCard style={styles.metricTile}>
            <Text style={styles.metricLabel}>Monthly Income</Text>
            <Text style={[styles.metricValue, { color: colors.teal }]}>
              {formatCurrency(totals.effectiveMonthlyIncome, currency)}
            </Text>
            <Text style={styles.metricBasis}>
              {totals.recordedIncome > 0
                ? 'Actual recorded'
                : totals.estimatedMonthlyIncome > 0
                  ? 'Onboarding estimate'
                  : 'No income logged'}
            </Text>
          </NemoCard>

          <NemoCard style={styles.metricTile}>
            <Text style={styles.metricLabel}>Monthly Expenses</Text>
            <Text style={[styles.metricValue, { color: colors.navy }]}>
              {formatCurrency(totals.effectiveMonthlyExpenses, currency)}
            </Text>
            <Text style={styles.metricBasis}>
              {totals.recordedExpenses > 0
                ? 'Actual recorded'
                : totals.estimatedMonthlyExpenses > 0
                  ? 'Onboarding estimate'
                  : 'No expenses logged'}
            </Text>
          </NemoCard>

          <NemoCard style={styles.metricTile}>
            <Text style={styles.metricLabel}>Savings Goals</Text>
            <Text style={[styles.metricValue, { color: colors.mint }]}>
              {formatCurrency(totals.totalSavingsProgress, currency)}
            </Text>
            <Text style={styles.metricBasis}>
              Declared savings: {formatCurrency(totals.declaredCurrentSavings, currency)}
            </Text>
          </NemoCard>

          <NemoCard style={styles.metricTile}>
            <Text style={styles.metricLabel}>Budget Used</Text>
            <Text
              style={[
                styles.metricValue,
                totals.budgetUtilizationPct > 100 && { color: colors.coralDark },
              ]}
            >
              {totals.budgetUtilizationPct.toFixed(0)}%
            </Text>
            <Text style={styles.metricBasis}>
              {formatCurrency(totals.budgetSpentTotal, currency)} of{' '}
              {formatCurrency(totals.budgetLimitTotal, currency)}
            </Text>
          </NemoCard>
        </View>

        {/* Quick Action Strip */}
        <View style={styles.quickStrip}>
          <NemoButton
            title="Upload PDF"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => router.push('/statements/upload')}
          />
          <NemoButton
            title="+ Add Entry"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => router.push('/(tabs)/transactions')}
          />
        </View>

        {/* Income vs Expense Chart */}
        <NemoCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Income vs Expenses (6 Months)</Text>
          <Text style={styles.sectionSub}>Based on recorded transactions in PostgreSQL</Text>
          <MonthlyBarChart series={data.monthlySeries} currency={currency} />
        </NemoCard>

        {/* Expense Breakdown Chart */}
        <NemoCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Expense Breakdown</Text>
          {data.expenseBreakdown.length > 0 ? (
            <ExpenseDonutChart
              breakdown={data.expenseBreakdown}
              totalExpenses={totals.recordedExpenses}
              currency={currency}
            />
          ) : (
            <Text style={styles.emptySectionText}>
              No recorded expenses for this month yet. Add expenses or upload a bank statement PDF to see category distribution.
            </Text>
          )}
        </NemoCard>

        {/* Personalized Insights */}
        <NemoCard style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Nemo Financial Insights</Text>
          <View style={styles.listGap}>
            {data.insights.map((insight) => (
              <View
                key={insight.id}
                style={[
                  styles.insightItem,
                  insight.severity === 'warning'
                    ? styles.insightWarn
                    : insight.severity === 'positive'
                      ? styles.insightPos
                      : styles.insightInfo,
                ]}
              >
                <Text style={styles.insightTitle}>{insight.title}</Text>
                <Text style={styles.insightMsg}>{insight.message}</Text>
              </View>
            ))}
          </View>
        </NemoCard>

        {/* Budget Progress */}
        <NemoCard style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Monthly Budgets</Text>
            <Pressable onPress={() => router.push('/(tabs)/plan')}>
              <Text style={styles.linkText}>Manage</Text>
            </Pressable>
          </View>
          {data.budgets.length > 0 ? (
            <View style={styles.listGap}>
              {data.budgets.slice(0, 4).map((b) => (
                <View key={b.id} style={styles.progressItem}>
                  <View style={styles.progressTextRow}>
                    <Text style={styles.progressLabel}>
                      {CATEGORY_LABELS[b.category] ?? b.category}
                    </Text>
                    <Text style={styles.progressVal}>
                      {formatCurrency(b.spent, currency)} / {formatCurrency(b.monthlyLimit, currency)}
                    </Text>
                  </View>
                  <ProgressBar pct={b.utilizationPct} tone={b.status} />
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptySectionText}>
              No budgets set for this month. Tap Manage to create category limits.
            </Text>
          )}
        </NemoCard>

        {/* Savings Goals */}
        <NemoCard style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Savings Goals</Text>
            <Pressable onPress={() => router.push('/(tabs)/plan')}>
              <Text style={styles.linkText}>View All</Text>
            </Pressable>
          </View>
          {data.savingsGoals.length > 0 ? (
            <View style={styles.listGap}>
              {data.savingsGoals.slice(0, 3).map((g) => (
                <View key={g.id} style={styles.progressItem}>
                  <View style={styles.progressTextRow}>
                    <Text style={styles.progressLabel}>{g.name}</Text>
                    <Text style={styles.progressVal}>
                      {g.completionPct.toFixed(0)}% · {formatCurrency(g.currentAmount, currency)}
                    </Text>
                  </View>
                  <ProgressBar pct={g.completionPct} tone="GOAL" />
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptySectionText}>
              Create a savings goal in the Plan tab and let Nemo celebrate your milestones!
            </Text>
          )}
        </NemoCard>

        {/* Recent Transactions */}
        <NemoCard style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Recent Transactions</Text>
            <Pressable onPress={() => router.push('/(tabs)/transactions')}>
              <Text style={styles.linkText}>See All</Text>
            </Pressable>
          </View>
          {data.recentTransactions.length > 0 ? (
            <View style={styles.listGap}>
              {data.recentTransactions.slice(0, 5).map((tx) => (
                <View key={tx.id} style={styles.txRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txDesc} numberOfLines={1}>
                      {tx.description}
                    </Text>
                    <Text style={styles.txMeta}>
                      {CATEGORY_LABELS[tx.category] ?? tx.category} · {formatShortDate(tx.date)} ·{' '}
                      {tx.source === 'STATEMENT_PDF' ? 'PDF' : 'Manual'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.txAmt,
                      { color: tx.type === 'INCOME' ? colors.teal : colors.navy },
                    ]}
                  >
                    {tx.type === 'INCOME' ? '+' : '-'}
                    {formatCurrency(tx.amount, currency)}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptySectionText}>
              No transactions recorded yet. Add income/expenses or upload a PDF bank statement.
            </Text>
          )}
        </NemoCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center', gap: spacing.md },
  topHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greetingSub: { ...typography.caption, color: colors.textSecondary },
  greetingName: { ...typography.h1, color: colors.navy },
  topIcons: { flexDirection: 'row', gap: spacing.sm },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroCard: { padding: spacing.lg },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroRight: { flex: 1, gap: 4 },
  heroBadges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  cashFlowLabel: { ...typography.caption, color: colors.textMuted, marginTop: 4 },
  cashFlowAmount: { ...typography.display, color: colors.textInverse },
  askNemoPill: {
    marginTop: 6,
    backgroundColor: colors.tealBright,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  askNemoText: { ...typography.caption, color: colors.navy, fontWeight: '700' },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metricTile: { width: '48.5%', minWidth: 150, flexGrow: 1 },
  metricLabel: { ...typography.caption, color: colors.textSecondary },
  metricValue: { ...typography.h2, color: colors.navy, marginTop: 4 },
  metricBasis: { ...typography.micro, color: colors.textMuted, marginTop: 4 },
  quickStrip: { flexDirection: 'row', gap: spacing.sm },
  sectionCard: { gap: spacing.sm },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { ...typography.h3, color: colors.navy },
  sectionSub: { ...typography.micro, color: colors.textMuted, marginBottom: 4 },
  linkText: { ...typography.caption, color: colors.teal, fontWeight: '700' },
  emptySectionText: { ...typography.body, color: colors.textSecondary },
  listGap: { gap: spacing.sm },
  insightItem: { padding: spacing.md, borderRadius: radii.md },
  insightWarn: { backgroundColor: colors.coralSoft },
  insightPos: { backgroundColor: colors.mintSoft },
  insightInfo: { backgroundColor: colors.surfaceSubtle },
  insightTitle: { ...typography.bodyMedium, color: colors.navy, fontWeight: '700' },
  insightMsg: { ...typography.caption, color: colors.textPrimary, marginTop: 2 },
  progressItem: { gap: 6 },
  progressTextRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { ...typography.bodyMedium, color: colors.navy },
  progressVal: { ...typography.caption, color: colors.textSecondary },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  txDesc: { ...typography.bodyMedium, color: colors.navy },
  txMeta: { ...typography.micro, color: colors.textMuted, marginTop: 2 },
  txAmt: { ...typography.h3 },
});
