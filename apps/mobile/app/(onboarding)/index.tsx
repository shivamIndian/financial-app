import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  AGE_RANGES,
  EMPLOYMENT_STATUSES,
  FINANCIAL_CHALLENGES_OPTIONS,
  FINANCIAL_GOALS_OPTIONS,
  PAYMENT_FREQUENCIES,
} from '@nemo/shared';
import { NemoMascot } from '../../src/components/nemo/NemoMascot';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { NemoInput } from '../../src/components/ui/NemoInput';
import { StateView } from '../../src/components/ui/StateView';
import { financeService } from '../../src/services/financeService';
import { authService } from '../../src/services/authService';
import { useKeyboardInset } from '../../src/hooks/useKeyboardInset';
import { useAuthStore } from '../../src/store/authStore';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

const STEP_TITLES = [
  'About You',
  'Your Income',
  'Monthly Expenses',
  'Savings & Debt',
  'Financial Goals',
  'Challenges & Finish',
];

const NEMO_PROMPTS = [
  'Hi! Let us start with a few details about you so I can personalize your financial companion.',
  'Next, tell me about your monthly income and how often you get paid.',
  'Now share your estimated monthly expenses across housing, groceries, utilities, and subscriptions.',
  'Tell me your current savings and any existing debt commitments.',
  'Which financial goals matter most to you right now?',
  'Finally, pick your biggest money challenges. You can also upload a bank statement PDF next!',
];

const NICE_LABELS: Record<string, string> = {
  EMPLOYED_FULL_TIME: 'Full-Time',
  EMPLOYED_PART_TIME: 'Part-Time',
  SELF_EMPLOYED: 'Self-Employed',
  STUDENT: 'Student',
  UNEMPLOYED: 'Between Roles',
  RETIRED: 'Retired',
  WEEKLY: 'Weekly',
  BIWEEKLY: 'Bi-Weekly',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  ANNUALLY: 'Annually',
  ONE_TIME: 'One-Time',
  EMERGENCY_FUND: 'Emergency Fund',
  SAVING_MONEY: 'Build Savings',
  REDUCING_DEBT: 'Reduce Debt',
  CONTROLLING_EXPENSES: 'Control Spending',
  SAVING_FOR_PURCHASE: 'Major Purchase',
  OVERSPENDING: 'Overspending',
  DIFFICULTY_SAVING: 'Difficulty Saving',
  UNPLANNED_EXPENSES: 'Unplanned Expenses',
  NO_FINANCIAL_PLANNING: 'No Financial Plan',
};

export default function FinancialOnboardingScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const keyboardInset = useKeyboardInset();

  // Voice-assisted mode
  const [voiceMode, setVoiceMode] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');

  // Form state
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [ageRange, setAgeRange] = useState<string>('25-34');
  const [employmentStatus, setEmploymentStatus] = useState<string>('EMPLOYED_FULL_TIME');
  const [occupation, setOccupation] = useState('');
  const [currency, setCurrency] = useState('USD');

  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [incomeSourcesText, setIncomeSourcesText] = useState('Primary Salary');
  const [payFrequency, setPayFrequency] = useState<string>('MONTHLY');
  const [additionalIncome, setAdditionalIncome] = useState('0');

  const [expenses, setExpenses] = useState({
    rent: '',
    groceries: '',
    transportation: '',
    utilities: '',
    shopping: '',
    entertainment: '',
    subscriptions: '',
    healthcare: '',
    other: '',
  });

  const [currentSavings, setCurrentSavings] = useState('');
  const [existingDebt, setExistingDebt] = useState('');
  const [monthlyDebtRepayments, setMonthlyDebtRepayments] = useState('');
  const [otherCommitments, setOtherCommitments] = useState('');

  const [goals, setGoals] = useState<string[]>(['EMERGENCY_FUND', 'SAVING_MONEY']);
  const [challenges, setChallenges] = useState<string[]>(['DIFFICULTY_SAVING']);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const progress = await financeService.getOnboarding();
        if (!mounted) return;
        const p = (progress.payload ?? {}) as Record<string, any>;
        if (typeof progress.currentStep === 'number' && progress.currentStep < 6) {
          setStep(progress.currentStep);
        }
        if (p.personal) {
          if (p.personal.fullName) setFullName(p.personal.fullName);
          if (p.personal.ageRange) setAgeRange(p.personal.ageRange);
          if (p.personal.employmentStatus) setEmploymentStatus(p.personal.employmentStatus);
          if (p.personal.occupation) setOccupation(p.personal.occupation);
          if (p.personal.currency) setCurrency(p.personal.currency);
        }
        if (p.income) {
          if (p.income.monthlyIncome !== undefined) setMonthlyIncome(String(p.income.monthlyIncome));
          if (Array.isArray(p.income.incomeSources)) {
            setIncomeSourcesText(p.income.incomeSources.join(', '));
          }
          if (p.income.payFrequency) setPayFrequency(p.income.payFrequency);
          if (p.income.additionalIncome !== undefined) {
            setAdditionalIncome(String(p.income.additionalIncome));
          }
        }
        if (p.expenses) {
          setExpenses({
            rent: String(p.expenses.rent ?? ''),
            groceries: String(p.expenses.groceries ?? ''),
            transportation: String(p.expenses.transportation ?? ''),
            utilities: String(p.expenses.utilities ?? ''),
            shopping: String(p.expenses.shopping ?? ''),
            entertainment: String(p.expenses.entertainment ?? ''),
            subscriptions: String(p.expenses.subscriptions ?? ''),
            healthcare: String(p.expenses.healthcare ?? ''),
            other: String(p.expenses.other ?? ''),
          });
        }
        if (p.commitments) {
          if (p.commitments.currentSavings !== undefined) {
            setCurrentSavings(String(p.commitments.currentSavings));
          }
          if (p.commitments.existingDebt !== undefined) {
            setExistingDebt(String(p.commitments.existingDebt));
          }
          if (p.commitments.monthlyDebtRepayments !== undefined) {
            setMonthlyDebtRepayments(String(p.commitments.monthlyDebtRepayments));
          }
          if (p.commitments.otherCommitments) {
            setOtherCommitments(p.commitments.otherCommitments);
          }
        }
        if (Array.isArray(p.goals) && p.goals.length > 0) setGoals(p.goals);
        if (Array.isArray(p.challenges) && p.challenges.length > 0) setChallenges(p.challenges);
      } catch {
        // Fresh onboarding start
      } finally {
        if (mounted) setLoadingInitial(false);
      }
    })();

    return () => {
      mounted = false;
      Speech.stop();
    };
  }, []);

  useEffect(() => {
    if (voiceMode && ttsEnabled && !loadingInitial) {
      Speech.stop();
      Speech.speak(NEMO_PROMPTS[step], { rate: 0.98 });
    }
  }, [step, voiceMode, ttsEnabled, loadingInitial]);

  const toNum = (val: string) => {
    const cleaned = Number(val.replace(/[^0-9.]/g, ''));
    return Number.isFinite(cleaned) && cleaned >= 0 ? cleaned : 0;
  };

  const buildPayload = () => ({
    personal: {
      fullName: fullName.trim() || user?.fullName || 'Nemo User',
      ageRange,
      employmentStatus,
      occupation: occupation.trim(),
      currency: currency.trim().toUpperCase() || 'USD',
    },
    income: {
      monthlyIncome: toNum(monthlyIncome),
      incomeSources: incomeSourcesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      payFrequency,
      additionalIncome: toNum(additionalIncome),
    },
    expenses: {
      rent: toNum(expenses.rent),
      groceries: toNum(expenses.groceries),
      transportation: toNum(expenses.transportation),
      utilities: toNum(expenses.utilities),
      shopping: toNum(expenses.shopping),
      entertainment: toNum(expenses.entertainment),
      subscriptions: toNum(expenses.subscriptions),
      healthcare: toNum(expenses.healthcare),
      other: toNum(expenses.other),
    },
    commitments: {
      currentSavings: toNum(currentSavings),
      existingDebt: toNum(existingDebt),
      monthlyDebtRepayments: toNum(monthlyDebtRepayments),
      otherCommitments: otherCommitments.trim(),
    },
    goals,
    challenges,
  });

  const applyVoiceTextToCurrentStep = (spoken: string) => {
    setVoiceTranscript(spoken);
    const numbers = spoken.match(/\d[\d,]*(?:\.\d+)?/g)?.map((n) => n.replace(/,/g, '')) ?? [];
    if (step === 0 && !occupation && spoken.length > 2) {
      setOccupation(spoken.trim());
    } else if (step === 1 && numbers[0]) {
      setMonthlyIncome(numbers[0]);
      if (numbers[1]) setAdditionalIncome(numbers[1]);
    } else if (step === 2 && numbers[0]) {
      setExpenses((prev) => ({
        ...prev,
        rent: numbers[0] ?? prev.rent,
        groceries: numbers[1] ?? prev.groceries,
        utilities: numbers[2] ?? prev.utilities,
      }));
    } else if (step === 3 && numbers[0]) {
      setCurrentSavings(numbers[0]);
      if (numbers[1]) setExistingDebt(numbers[1]);
      if (numbers[2]) setMonthlyDebtRepayments(numbers[2]);
    }
  };

  const handleVoiceMicPress = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.interimResults = false;
        setIsListening(true);
        rec.onresult = (event: any) => {
          const transcript = event.results?.[0]?.[0]?.transcript ?? '';
          applyVoiceTextToCurrentStep(transcript);
          setIsListening(false);
        };
        rec.onerror = () => setIsListening(false);
        rec.onend = () => setIsListening(false);
        rec.start();
        return;
      }
    }
    setIsListening((prev) => !prev);
  };

  const handleNavigateStep = async (nextStep: number) => {
    setErrorMsg(null);
    setSaving(true);
    try {
      await financeService.saveOnboarding(nextStep, buildPayload(), false);
      setStep(nextStep);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (goToStatementUpload: boolean) => {
    setErrorMsg(null);
    setSaving(true);
    try {
      await financeService.completeOnboarding(buildPayload());
      await authService.fetchMe();
      if (goToStatementUpload) {
        router.replace('/statements/upload');
      } else {
        router.replace('/(tabs)');
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleMulti = (list: string[], setter: (v: string[]) => void, value: string) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  if (loadingInitial) {
    return (
      <SafeAreaView style={styles.safe}>
        <StateView mode="loading" title="Loading your onboarding progress..." />
      </SafeAreaView>
    );
  }

  const progressPct = ((step + 1) / STEP_TITLES.length) * 100;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: spacing.xl + keyboardInset + 40 },
          ]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
        {/* Top Progress + Voice Mode Toggle */}
        <View style={styles.topRow}>
          <Text style={styles.stepIndicator}>
            Step {step + 1} of {STEP_TITLES.length} · {STEP_TITLES[step]}
          </Text>
          <Pressable
            onPress={() => setVoiceMode((v) => !v)}
            style={[styles.voicePill, voiceMode && styles.voicePillActive]}
          >
            <Ionicons
              name={voiceMode ? 'mic' : 'mic-outline'}
              size={15}
              color={voiceMode ? colors.textInverse : colors.navy}
            />
            <Text style={[styles.voicePillText, voiceMode && { color: colors.textInverse }]}>
              {voiceMode ? 'Voice On' : 'Voice Assist'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>

        <View style={styles.nemoHeader}>
          <NemoMascot
            state={isListening ? 'listening' : saving ? 'thinking' : 'welcome'}
            size={88}
          />
          <Text style={styles.nemoPrompt}>{NEMO_PROMPTS[step]}</Text>
        </View>

        {voiceMode && (
          <NemoCard variant="subtle" style={styles.voiceCard}>
            <View style={styles.voiceControlsRow}>
              <Pressable
                onPress={handleVoiceMicPress}
                style={[styles.micBtn, isListening && styles.micBtnActive]}
              >
                <Ionicons name="mic" size={18} color={colors.textInverse} />
                <Text style={styles.micBtnText}>
                  {isListening ? 'Listening... Tap to stop' : 'Speak Answer'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  const next = !ttsEnabled;
                  setTtsEnabled(next);
                  if (!next) Speech.stop();
                }}
                style={styles.ttsBtn}
              >
                <Ionicons
                  name={ttsEnabled ? 'volume-high-outline' : 'volume-mute-outline'}
                  size={18}
                  color={colors.navy}
                />
                <Text style={styles.ttsText}>{ttsEnabled ? 'TTS On' : 'TTS Off'}</Text>
              </Pressable>
            </View>
            <NemoInput
              label="Spoken input or natural quick-fill (switch to fields below anytime)"
              placeholder="e.g. 5200 salary and 400 freelance"
              value={voiceTranscript}
              onChangeText={(txt) => applyVoiceTextToCurrentStep(txt)}
            />
          </NemoCard>
        )}

        {errorMsg ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <NemoCard style={styles.formCard}>
          {step === 0 && (
            <>
              <NemoInput
                label="Your Name"
                placeholder="Alex Morgan"
                value={fullName}
                onChangeText={setFullName}
              />
              <Text style={styles.groupLabel}>Age Range</Text>
              <View style={styles.chipWrap}>
                {AGE_RANGES.map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => setAgeRange(r)}
                    style={[styles.chip, ageRange === r && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, ageRange === r && styles.chipTextActive]}>
                      {r}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.groupLabel}>Employment Status</Text>
              <View style={styles.chipWrap}>
                {EMPLOYMENT_STATUSES.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => setEmploymentStatus(s)}
                    style={[styles.chip, employmentStatus === s && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, employmentStatus === s && styles.chipTextActive]}
                    >
                      {NICE_LABELS[s] ?? s}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <NemoInput
                label="Occupation (optional)"
                placeholder="e.g. Product Designer, Nurse, Engineer"
                value={occupation}
                onChangeText={setOccupation}
              />
              <NemoInput
                label="Preferred Currency Code"
                placeholder="USD"
                maxLength={3}
                autoCapitalize="characters"
                value={currency}
                onChangeText={setCurrency}
              />
            </>
          )}

          {step === 1 && (
            <>
              <NemoInput
                label="Estimated Monthly Take-Home Income"
                placeholder="5000"
                keyboardType="numeric"
                value={monthlyIncome}
                onChangeText={setMonthlyIncome}
              />
              <NemoInput
                label="Income Sources (comma separated)"
                placeholder="Salary, Freelance"
                value={incomeSourcesText}
                onChangeText={setIncomeSourcesText}
              />
              <Text style={styles.groupLabel}>Pay Frequency</Text>
              <View style={styles.chipWrap}>
                {PAYMENT_FREQUENCIES.map((freq) => (
                  <Pressable
                    key={freq}
                    onPress={() => setPayFrequency(freq)}
                    style={[styles.chip, payFrequency === freq && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, payFrequency === freq && styles.chipTextActive]}
                    >
                      {NICE_LABELS[freq] ?? freq}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <NemoInput
                label="Additional Monthly Income (bonus / side income)"
                placeholder="0"
                keyboardType="numeric"
                value={additionalIncome}
                onChangeText={setAdditionalIncome}
              />
            </>
          )}

          {step === 2 && (
            <>
              <Text style={styles.helperNote}>
                Enter estimated monthly expenses (saved clearly as onboarding estimates until you log or upload statements).
              </Text>
              {(
                [
                  ['rent', 'Rent / Housing'],
                  ['groceries', 'Groceries'],
                  ['transportation', 'Transportation'],
                  ['utilities', 'Utilities'],
                  ['shopping', 'Shopping'],
                  ['entertainment', 'Entertainment'],
                  ['subscriptions', 'Subscriptions'],
                  ['healthcare', 'Healthcare'],
                  ['other', 'Other Expenses'],
                ] as const
              ).map(([key, label]) => (
                <NemoInput
                  key={key}
                  label={label}
                  placeholder="0"
                  keyboardType="numeric"
                  value={expenses[key]}
                  onChangeText={(v) => setExpenses((prev) => ({ ...prev, [key]: v }))}
                />
              ))}
            </>
          )}

          {step === 3 && (
            <>
              <NemoInput
                label="Current Total Savings"
                placeholder="10000"
                keyboardType="numeric"
                value={currentSavings}
                onChangeText={setCurrentSavings}
              />
              <NemoInput
                label="Existing Total Debt"
                placeholder="2500"
                keyboardType="numeric"
                value={existingDebt}
                onChangeText={setExistingDebt}
              />
              <NemoInput
                label="Monthly Debt Repayments"
                placeholder="250"
                keyboardType="numeric"
                value={monthlyDebtRepayments}
                onChangeText={setMonthlyDebtRepayments}
              />
              <NemoInput
                label="Other Financial Commitments (optional)"
                placeholder="e.g. Tuition, childcare, family support"
                value={otherCommitments}
                onChangeText={setOtherCommitments}
              />
            </>
          )}

          {step === 4 && (
            <>
              <Text style={styles.groupLabel}>Select all goals that resonate with you</Text>
              <View style={styles.chipWrap}>
                {FINANCIAL_GOALS_OPTIONS.map((g) => {
                  const selected = goals.includes(g);
                  return (
                    <Pressable
                      key={g}
                      onPress={() => toggleMulti(goals, setGoals, g)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {selected ? '✓ ' : ''}
                        {NICE_LABELS[g] ?? g}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          {step === 5 && (
            <>
              <Text style={styles.groupLabel}>What financial challenges do you face?</Text>
              <View style={styles.chipWrap}>
                {FINANCIAL_CHALLENGES_OPTIONS.map((c) => {
                  const selected = challenges.includes(c);
                  return (
                    <Pressable
                      key={c}
                      onPress={() => toggleMulti(challenges, setChallenges, c)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {selected ? '✓ ' : ''}
                        {NICE_LABELS[c] ?? c}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.summaryBox}>
                <Text style={styles.summaryTitle}>Ready to launch your dashboard</Text>
                <Text style={styles.summaryLine}>
                  Est. Monthly Income: {currency} {(toNum(monthlyIncome) + toNum(additionalIncome)).toFixed(2)}
                </Text>
                <Text style={styles.summaryLine}>
                  Est. Monthly Expenses: {currency}{' '}
                  {(
                    Object.values(expenses).reduce((sum, v) => sum + toNum(v), 0) +
                    toNum(monthlyDebtRepayments)
                  ).toFixed(2)}
                </Text>
              </View>
            </>
          )}
        </NemoCard>

        {/* Navigation Footer */}
        <View style={styles.navRow}>
          {step > 0 ? (
            <NemoButton
              title="Back"
              variant="outline"
              style={{ flex: 1 }}
              disabled={saving}
              onPress={() => handleNavigateStep(step - 1)}
            />
          ) : null}

          {step < STEP_TITLES.length - 1 ? (
            <NemoButton
              title="Save & Next"
              variant="primary"
              style={{ flex: 1 }}
              loading={saving}
              onPress={() => handleNavigateStep(step + 1)}
            />
          ) : (
            <View style={{ flex: 1, gap: spacing.sm }}>
              <NemoButton
                title="Upload Bank Statement PDF"
                variant="secondary"
                loading={saving}
                onPress={() => handleComplete(true)}
              />
              <NemoButton
                title="Finish Without Statement"
                variant="primary"
                loading={saving}
                onPress={() => handleComplete(false)}
              />
            </View>
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.xl, maxWidth: 560, width: '100%', alignSelf: 'center' },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  stepIndicator: { ...typography.caption, color: colors.navy, fontWeight: '700' },
  voicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSubtle,
  },
  voicePillActive: { backgroundColor: colors.teal },
  voicePillText: { ...typography.caption, color: colors.navy, fontWeight: '600' },
  progressTrack: {
    height: 7,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.pill,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  progressFill: { height: '100%', backgroundColor: colors.teal },
  nemoHeader: { alignItems: 'center', marginBottom: spacing.lg },
  nemoPrompt: {
    ...typography.bodyMedium,
    color: colors.navy,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  voiceCard: { marginBottom: spacing.md, gap: spacing.md },
  voiceControlsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  micBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.navy,
    paddingVertical: 10,
    borderRadius: radii.md,
  },
  micBtnActive: { backgroundColor: colors.coralDark },
  micBtnText: { ...typography.caption, color: colors.textInverse, fontWeight: '700' },
  ttsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  ttsText: { ...typography.caption, color: colors.navy },
  errorBanner: {
    backgroundColor: colors.coralSoft,
    padding: spacing.md,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  errorText: { ...typography.caption, color: colors.coralDark },
  formCard: { marginBottom: spacing.lg },
  groupLabel: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  helperNote: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { ...typography.caption, color: colors.textPrimary },
  chipTextActive: { color: colors.textInverse, fontWeight: '700' },
  summaryBox: {
    backgroundColor: colors.tealSoft,
    padding: spacing.md,
    borderRadius: radii.md,
    marginTop: spacing.sm,
  },
  summaryTitle: { ...typography.h3, color: colors.navy, marginBottom: 4 },
  summaryLine: { ...typography.body, color: colors.navy },
  navRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xxl },
});
