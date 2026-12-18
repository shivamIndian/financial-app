import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import type { NemoChatMessageDto, NemoState } from '@nemo/shared';
import { NemoMascot } from '../../src/components/nemo/NemoMascot';
import { DataBadge } from '../../src/components/ui/StateView';
import { financeService } from '../../src/services/financeService';
import { useKeyboardInset } from '../../src/hooks/useKeyboardInset';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

const SUGGESTED_QUESTIONS = [
  'How much money have I spent this month?',
  'What is my biggest expense?',
  'How much money is remaining?',
  'Am I exceeding my monthly budget?',
  'How much do I spend on subscriptions?',
  'Where can I reduce expenses?',
  'How much should I save?',
];

export default function NemoAiScreen() {
  const queryClient = useQueryClient();
  const scrollRef = useRef<any>(null);
  const keyboardInset = useKeyboardInset();
  const baseHeightRef = useRef<number>(0);
  const [didResizeWindow, setDidResizeWindow] = useState(false);

  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<NemoChatMessageDto[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [nemoState, setNemoState] = useState<NemoState>('idle');
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const aiStatusQuery = useQuery({
    queryKey: ['ai-status'],
    queryFn: () => financeService.getAiStatus(),
  });

  const conversationsQuery = useQuery({
    queryKey: ['conversations'],
    queryFn: () => financeService.listConversations(),
  });

  // Load most recent conversation automatically if available
  useEffect(() => {
    const convos = conversationsQuery.data;
    if (!activeConversationId && convos && convos.length > 0) {
      void selectConversation(convos[0].id);
    }
  }, [conversationsQuery.data, activeConversationId]);

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  const selectConversation = async (id: string) => {
    setActiveConversationId(id);
    setHistoryOpen(false);
    setErrorMsg(null);
    try {
      const rows = await financeService.getConversationMessages(id);
      setMessages(rows);
      const lastBot = [...rows].reverse().find((m) => m.role === 'ASSISTANT');
      if (lastBot?.nemoState) setNemoState(lastBot.nemoState);
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const startNewConversation = () => {
    setActiveConversationId(undefined);
    setMessages([]);
    setNemoState('welcome');
    setHistoryOpen(false);
    setErrorMsg(null);
  };

  const deleteConversation = async (id: string) => {
    await financeService.deleteConversation(id);
    await queryClient.invalidateQueries({ queryKey: ['conversations'] });
    if (activeConversationId === id) {
      startNewConversation();
    }
  };

  const sendQuestion = async (textOverride?: string) => {
    const text = (textOverride ?? inputText).trim();
    if (!text || sending) return;

    setInputText('');
    setErrorMsg(null);
    setSending(true);
    setNemoState('thinking');

    const optimisticUser: NemoChatMessageDto = {
      id: `temp-${Date.now()}`,
      conversationId: activeConversationId ?? 'new',
      role: 'USER',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const res = await financeService.askNemo(text, activeConversationId);
      setActiveConversationId(res.conversationId);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        res.userMessage,
        res.assistantMessage,
      ]);

      const nextState = res.assistantMessage.nemoState ?? 'talking';
      setNemoState(nextState);

      if (ttsEnabled) {
        Speech.stop();
        Speech.speak(res.assistantMessage.content, { rate: 1.0 });
      }

      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (err) {
      setNemoState('warning');
      setErrorMsg((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        setIsListening(true);
        setNemoState('listening');
        rec.onresult = (event: any) => {
          const transcript = event.results?.[0]?.[0]?.transcript ?? '';
          setIsListening(false);
          if (transcript) void sendQuestion(transcript);
        };
        rec.onerror = () => {
          setIsListening(false);
          setNemoState('idle');
        };
        rec.onend = () => {
          setIsListening(false);
        };
        rec.start();
        return;
      }
    }

    setIsListening((prev) => {
      const next = !prev;
      setNemoState(next ? 'listening' : 'idle');
      return next;
    });
  };

  const isDemoMode = aiStatusQuery.data?.isDemoMode ?? true;

  return (
    <SafeAreaView
      style={styles.safe}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (keyboardInset === 0) {
          baseHeightRef.current = Math.max(baseHeightRef.current, h);
          setDidResizeWindow(false);
        } else if (baseHeightRef.current > 0) {
          setDidResizeWindow(baseHeightRef.current - h > 100);
        }
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable onPress={() => setHistoryOpen(true)} style={styles.topBtn}>
            <Ionicons name="chatbubbles-outline" size={20} color={colors.navy} />
            <Text style={styles.topBtnText}>History</Text>
          </Pressable>

          <DataBadge
            label={isDemoMode ? 'Demo AI Mode (Verified DB)' : 'Live AI Mode'}
            tone={isDemoMode ? 'demo' : 'verified'}
          />

          <View style={styles.topRight}>
            <Pressable
              onPress={() => {
                const next = !ttsEnabled;
                setTtsEnabled(next);
                if (!next) Speech.stop();
              }}
              style={styles.iconBtn}
            >
              <Ionicons
                name={ttsEnabled ? 'volume-high' : 'volume-mute-outline'}
                size={20}
                color={ttsEnabled ? colors.teal : colors.navy}
              />
            </Pressable>
            <Pressable onPress={startNewConversation} style={styles.iconBtn}>
              <Ionicons name="add-circle-outline" size={22} color={colors.navy} />
            </Pressable>
          </View>
        </View>

        {/* Nemo Stage */}
        <View style={styles.nemoStage}>
          <NemoMascot
            state={nemoState}
            size={84}
            statusLabel={
              sending
                ? 'Analyzing your PostgreSQL records...'
                : isListening
                  ? 'Listening — speak or type your question'
                  : undefined
            }
          />
          <Text style={styles.disclaimer}>
            Informational assistance based strictly on your recorded finances. Not regulated financial advice.
          </Text>
        </View>

        {/* Suggested Prompts */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.suggestionsBar}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8 }}
        >
          {SUGGESTED_QUESTIONS.map((q) => (
            <Pressable
              key={q}
              onPress={() => void sendQuestion(q)}
              style={styles.suggestionChip}
            >
              <Text style={styles.suggestionText}>{q}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Messages */}
        <ScrollView
          ref={scrollRef}
          style={styles.chatArea}
          contentContainerStyle={styles.chatContent}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyChat}>
              <Text style={styles.emptyTitle}>Ask Nemo anything about your money</Text>
              <Text style={styles.emptySub}>
                Tap a suggested question above or type below. Nemo checks your verified income, expenses, budgets, and savings goals before replying.
              </Text>
            </View>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'USER';
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.bubble,
                    isUser ? styles.userBubble : styles.assistantBubble,
                  ]}
                >
                  <Text style={[styles.bubbleText, isUser && styles.userBubbleText]}>
                    {msg.content}
                  </Text>
                  {!isUser && msg.isDemoFallback ? (
                    <Text style={styles.demoTag}>Demo Fallback · Deterministic Calculation</Text>
                  ) : null}
                </View>
              );
            })
          )}

          {sending ? (
            <View style={[styles.bubble, styles.assistantBubble]}>
              <Text style={styles.thinkingDots}>Nemo is checking your numbers...</Text>
            </View>
          ) : null}

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Composer */}
        <View
          style={[
            styles.composer,
            Platform.OS === 'android' && keyboardInset > 0 && !didResizeWindow
              ? { marginBottom: Math.max(0, keyboardInset - 64) }
              : null,
          ]}
        >
          <Pressable
            onPress={toggleVoiceInput}
            style={[styles.micBtn, isListening && styles.micBtnActive]}
          >
            <Ionicons
              name={isListening ? 'mic' : 'mic-outline'}
              size={20}
              color={colors.textInverse}
            />
          </Pressable>
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask about spending, budgets, or savings..."
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            onSubmitEditing={() => void sendQuestion()}
            returnKeyType="send"
          />
          <Pressable
            onPress={() => void sendQuestion()}
            disabled={!inputText.trim() || sending}
            style={[
              styles.sendBtn,
              (!inputText.trim() || sending) && { opacity: 0.45 },
            ]}
          >
            <Ionicons name="send" size={18} color={colors.textInverse} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Conversation History Modal */}
      <Modal visible={historyOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Conversations</Text>
              <Pressable onPress={() => setHistoryOpen(false)}>
                <Ionicons name="close" size={24} color={colors.navy} />
              </Pressable>
            </View>

            <Pressable onPress={startNewConversation} style={styles.newConvoBtn}>
              <Ionicons name="add" size={18} color={colors.textInverse} />
              <Text style={styles.newConvoText}>Start New Conversation</Text>
            </Pressable>

            <ScrollView style={{ maxHeight: 360 }}>
              {(conversationsQuery.data ?? []).map((c) => (
                <View key={c.id} style={styles.convoRow}>
                  <Pressable
                    onPress={() => void selectConversation(c.id)}
                    style={{ flex: 1 }}
                  >
                    <Text style={styles.convoTitle} numberOfLines={1}>
                      {c.title}
                    </Text>
                    <Text style={styles.convoMeta} numberOfLines={1}>
                      {c.messageCount} message(s)
                      {c.lastMessagePreview ? ` · ${c.lastMessagePreview}` : ''}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => void deleteConversation(c.id)} style={{ padding: 6 }}>
                    <Ionicons name="trash-outline" size={18} color={colors.coralDark} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1, maxWidth: 680, width: '100%', alignSelf: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  topBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topBtnText: { ...typography.caption, color: colors.navy, fontWeight: '700' },
  topRight: { flexDirection: 'row', gap: 6 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  nemoStage: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  disclaimer: {
    ...typography.micro,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 4,
  },
  suggestionsBar: { maxHeight: 44, marginVertical: spacing.xs },
  suggestionChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  suggestionText: { ...typography.caption, color: colors.navy },
  chatArea: { flex: 1 },
  chatContent: { padding: spacing.lg, gap: spacing.sm },
  emptyChat: { padding: spacing.xl, alignItems: 'center' },
  emptyTitle: { ...typography.h3, color: colors.navy, textAlign: 'center' },
  emptySub: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: 6 },
  bubble: {
    maxWidth: '86%',
    padding: spacing.md,
    borderRadius: radii.lg,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.navy,
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { ...typography.body, color: colors.textPrimary },
  userBubbleText: { color: colors.textInverse },
  demoTag: { ...typography.micro, color: colors.textMuted, marginTop: 6 },
  thinkingDots: { ...typography.caption, color: colors.indigo, fontStyle: 'italic' },
  errorBox: { backgroundColor: colors.coralSoft, padding: spacing.md, borderRadius: radii.md },
  errorText: { ...typography.caption, color: colors.coralDark },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnActive: { backgroundColor: colors.coralDark },
  input: {
    flex: 1,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.navy,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 29, 58, 0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { ...typography.h2, color: colors.navy },
  newConvoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.teal,
    paddingVertical: 12,
    borderRadius: radii.md,
  },
  newConvoText: { ...typography.bodyMedium, color: colors.textInverse, fontWeight: '700' },
  convoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  convoTitle: { ...typography.bodyMedium, color: colors.navy, fontWeight: '700' },
  convoMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});
