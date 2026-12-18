import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  CATEGORY_LABELS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type ExtractedStatementTransactionDto,
  type StatementUploadResultDto,
} from '@nemo/shared';
import { NemoMascot } from '../../src/components/nemo/NemoMascot';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { DataBadge } from '../../src/components/ui/StateView';
import { ApiClientError } from '../../src/services/api';
import { financeService } from '../../src/services/financeService';
import { useKeyboardInset } from '../../src/hooks/useKeyboardInset';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';
import { formatCurrency } from '../../src/utils/format';

type UploadPhase = 'IDLE' | 'SELECTED' | 'UPLOADING' | 'PROCESSING' | 'REVIEW' | 'COMPLETED' | 'FAILED';

export default function StatementUploadScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const keyboardInset = useKeyboardInset();

  const [phase, setPhase] = useState<UploadPhase>('IDLE');
  const [selectedAsset, setSelectedAsset] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [uploadProgressPct, setUploadProgressPct] = useState(0);
  const [result, setResult] = useState<StatementUploadResultDto | null>(null);
  const [rows, setRows] = useState<ExtractedStatementTransactionDto[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savingConfirmed, setSavingConfirmed] = useState(false);

  const pickPdf = async () => {
    setErrorMessage(null);
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf'],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    setSelectedAsset(picked.assets[0]);
    setResult(null);
    setRows([]);
    setPhase('SELECTED');
  };

  const uploadAndParse = async () => {
    if (!selectedAsset) return;
    setErrorMessage(null);
    setPhase('UPLOADING');
    setUploadProgressPct(20);

    try {
      const data = await financeService.uploadStatementFile({
        uri: selectedAsset.uri,
        name: selectedAsset.name || 'statement.pdf',
        mimeType: selectedAsset.mimeType || 'application/pdf',
        webFile: (selectedAsset as any).file,
        onProgress: (pct) => {
          setUploadProgressPct(pct);
          if (pct >= 70) setPhase('PROCESSING');
        },
      });
      setPhase('PROCESSING');
      setUploadProgressPct(100);
      setResult(data);

      if (data.status === 'FAILED') {
        setErrorMessage(data.errorMessage ?? 'Unable to extract transactions from this PDF.');
        setPhase('FAILED');
        return;
      }

      setRows(data.transactions);
      setPhase('REVIEW');
    } catch (err) {
      setPhase('FAILED');
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : (err as Error)?.message ||
              'Failed to upload PDF statement. Check your connection and file format.',
      );
    }
  };

  const updateRow = (tempId: string, patch: Partial<ExtractedStatementTransactionDto>) => {
    setRows((prev) =>
      prev.map((row) => (row.tempId === tempId ? { ...row, ...patch } : row)),
    );
  };

  const cycleCategory = (row: ExtractedStatementTransactionDto) => {
    const pool = row.type === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const idx = pool.indexOf(row.category as never);
    const next = pool[(idx + 1) % pool.length];
    updateRow(row.tempId, { category: next });
  };

  const confirmAndSave = async () => {
    if (!result) return;
    const selected = rows.filter((r) => r.selected);
    if (selected.length === 0) {
      setErrorMessage('Select at least one transaction to save.');
      return;
    }

    setSavingConfirmed(true);
    setErrorMessage(null);
    try {
      await financeService.confirmStatement(
        result.statementId,
        rows.map((r) => ({
          date: r.date,
          description: r.description,
          amount: Number(r.amount) || 0,
          type: r.type,
          category: r.category,
          selected: r.selected,
        })),
      );
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['transactions'] });
      setPhase('COMPLETED');
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Failed to save transactions.');
    } finally {
      setSavingConfirmed(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: spacing.xl + keyboardInset }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Pressable onPress={() => router.back()} style={styles.backRow}>
          <Ionicons name="arrow-back" size={20} color={colors.navy} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.header}>
          <NemoMascot
            state={
              phase === 'FAILED'
                ? 'warning'
                : phase === 'COMPLETED'
                  ? 'celebration'
                  : phase === 'UPLOADING' || phase === 'PROCESSING'
                    ? 'thinking'
                    : 'idle'
            }
            size={92}
            statusLabel={`Status: ${phase}`}
          />
          <Text style={styles.title}>Bank Statement PDF Upload</Text>
          <Text style={styles.subtitle}>
            Upload a text-based PDF statement. Nemo extracts transactions for your review before saving—never connected directly to a bank.
          </Text>
        </View>

        {/* File Picker & Upload Card */}
        <NemoCard style={styles.card}>
          <NemoButton title="Select PDF Bank Statement" variant="outline" onPress={pickPdf} />

          {selectedAsset ? (
            <View style={styles.filePreview}>
              <Ionicons name="document-text-outline" size={24} color={colors.teal} />
              <View style={{ flex: 1 }}>
                <Text style={styles.fileName} numberOfLines={1}>
                  {selectedAsset.name}
                </Text>
                <Text style={styles.fileMeta}>
                  {selectedAsset.size ? `${Math.round(selectedAsset.size / 1024)} KB · ` : ''}
                  PDF Document Preview Ready
                </Text>
              </View>
              <DataBadge label={phase} tone={phase === 'FAILED' ? 'warning' : 'verified'} />
            </View>
          ) : null}

          {(phase === 'UPLOADING' || phase === 'PROCESSING') && (
            <View style={styles.progressBox}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${uploadProgressPct}%` }]} />
              </View>
              <Text style={styles.progressLabel}>
                {phase === 'UPLOADING' ? 'Uploading securely...' : 'Extracting & categorizing text...'}
              </Text>
            </View>
          )}

          {selectedAsset && (phase === 'SELECTED' || phase === 'FAILED') && (
            <NemoButton
              title="Extract Transactions"
              variant="secondary"
              style={{ marginTop: spacing.md }}
              onPress={uploadAndParse}
            />
          )}
        </NemoCard>

        {errorMessage ? (
          <NemoCard style={styles.errorCard}>
            <Text style={styles.errorTitle}>Processing Note</Text>
            <Text style={styles.errorBody}>{errorMessage}</Text>
          </NemoCard>
        ) : null}

        {phase === 'REVIEW' && result ? (
          <>
            <NemoCard variant="navy" style={styles.summaryCard}>
              <Text style={styles.summaryHeading}>
                Extracted {rows.length} Transactions ({result.pageCount} page{result.pageCount === 1 ? '' : 's'})
              </Text>
              <View style={styles.summaryStats}>
                <View>
                  <Text style={styles.statLabel}>Potential Income</Text>
                  <Text style={styles.statIncome}>
                    {formatCurrency(result.summary?.totalCredits ?? 0)} ({result.summary?.detectedIncomeCount ?? 0})
                  </Text>
                </View>
                <View>
                  <Text style={styles.statLabel}>Expenses</Text>
                  <Text style={styles.statExpense}>
                    {formatCurrency(result.summary?.totalDebits ?? 0)} ({result.summary?.detectedExpenseCount ?? 0})
                  </Text>
                </View>
              </View>
            </NemoCard>

            <Text style={styles.reviewTip}>
              Review and correct any date, description, amount, type, or category before saving:
            </Text>

            {rows.map((row) => (
              <NemoCard key={row.tempId} style={styles.txCard}>
                <View style={styles.txTopRow}>
                  <Pressable
                    onPress={() => updateRow(row.tempId, { selected: !row.selected })}
                    style={styles.checkRow}
                  >
                    <Ionicons
                      name={row.selected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={row.selected ? colors.teal : colors.textMuted}
                    />
                    <Text style={styles.txDate}>{row.date}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() =>
                      updateRow(row.tempId, {
                        type: row.type === 'INCOME' ? 'EXPENSE' : 'INCOME',
                        category: row.type === 'INCOME' ? 'OTHER' : 'SALARY',
                      })
                    }
                    style={[
                      styles.typeBadge,
                      row.type === 'INCOME' ? styles.typeIncome : styles.typeExpense,
                    ]}
                  >
                    <Text style={styles.typeText}>{row.type}</Text>
                  </Pressable>
                </View>

                <TextInput
                  value={row.description}
                  onChangeText={(txt) => updateRow(row.tempId, { description: txt })}
                  style={styles.txDescInput}
                />

                <View style={styles.txBottomRow}>
                  <Pressable onPress={() => cycleCategory(row)} style={styles.catChip}>
                    <Text style={styles.catChipText}>
                      {CATEGORY_LABELS[row.category] ?? row.category} ↻
                    </Text>
                  </Pressable>

                  <TextInput
                    value={String(row.amount)}
                    keyboardType="numeric"
                    onChangeText={(txt) =>
                      updateRow(row.tempId, { amount: Number(txt.replace(/[^0-9.]/g, '')) || 0 })
                    }
                    style={styles.amountInput}
                  />
                </View>
              </NemoCard>
            ))}

            <NemoButton
              title={`Confirm & Save ${rows.filter((r) => r.selected).length} Transactions`}
              variant="primary"
              loading={savingConfirmed}
              onPress={confirmAndSave}
            />
          </>
        ) : null}

        {phase === 'COMPLETED' ? (
          <NemoCard style={styles.successCard}>
            <Text style={styles.successTitle}>Transactions Saved to PostgreSQL!</Text>
            <Text style={styles.successBody}>
              Your dashboard, budgets, and Nemo AI insights are now updated with these verified transactions.
            </Text>
            <NemoButton
              title="Open Financial Dashboard"
              variant="secondary"
              style={{ marginTop: spacing.md }}
              onPress={() => router.replace('/(tabs)')}
            />
          </NemoCard>
        ) : (
          <NemoButton
            title="Continue Manually Without Statement"
            variant="ghost"
            style={{ marginTop: spacing.md }}
            onPress={() => router.replace('/(tabs)')}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, maxWidth: 600, width: '100%', alignSelf: 'center' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm },
  backText: { ...typography.bodyMedium, color: colors.navy },
  header: { alignItems: 'center', marginBottom: spacing.lg },
  title: { ...typography.h1, color: colors.navy, marginTop: spacing.md, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: 4 },
  card: { marginBottom: spacing.lg },
  filePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.md,
  },
  fileName: { ...typography.bodyMedium, color: colors.navy },
  fileMeta: { ...typography.micro, color: colors.textSecondary },
  progressBox: { marginTop: spacing.md },
  progressTrack: {
    height: 8,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.teal },
  progressLabel: { ...typography.caption, color: colors.teal, marginTop: 6 },
  errorCard: { backgroundColor: colors.coralSoft, borderColor: colors.coral, marginBottom: spacing.lg },
  errorTitle: { ...typography.h3, color: colors.coralDark },
  errorBody: { ...typography.body, color: colors.coralDark, marginTop: 4 },
  summaryCard: { marginBottom: spacing.md },
  summaryHeading: { ...typography.h3, color: colors.textInverse, marginBottom: spacing.sm },
  summaryStats: { flexDirection: 'row', justifyContent: 'space-between' },
  statLabel: { ...typography.caption, color: colors.textMuted },
  statIncome: { ...typography.h3, color: colors.tealBright, marginTop: 2 },
  statExpense: { ...typography.h3, color: colors.coral, marginTop: 2 },
  reviewTip: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
  txCard: { marginBottom: spacing.sm, gap: spacing.sm },
  txTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  txDate: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  typeIncome: { backgroundColor: colors.mintSoft },
  typeExpense: { backgroundColor: colors.coralSoft },
  typeText: { ...typography.micro, color: colors.navy },
  txDescInput: {
    ...typography.bodyMedium,
    color: colors.navy,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 4,
  },
  txBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catChip: {
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  catChipText: { ...typography.caption, color: colors.navy },
  amountInput: {
    ...typography.h3,
    color: colors.navy,
    minWidth: 90,
    textAlign: 'right',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 2,
  },
  successCard: { backgroundColor: colors.mintSoft, borderColor: colors.teal, marginBottom: spacing.lg },
  successTitle: { ...typography.h2, color: colors.navy },
  successBody: { ...typography.body, color: colors.navy, marginTop: 4 },
});
