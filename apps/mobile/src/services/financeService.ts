import { Platform } from 'react-native';
import { File, UploadType } from 'expo-file-system';
import type {
  ApiResponse,
  BudgetSummaryDto,
  ConversationDto,
  DashboardSummaryDto,
  ExtractedStatementTransactionDto,
  FinancialProfileDto,
  NemoChatMessageDto,
  SavingsGoalDto,
  StatementUploadResultDto,
  TransactionItemDto,
} from '@nemo/shared';
import { useAuthStore } from '../store/authStore';
import { API_BASE_URL, ApiClientError, apiRequest, attemptTokenRefresh } from './api';

export interface NotificationPrefsDto {
  id: string;
  budgetLimitsEnabled: boolean;
  savingsMilestonesEnabled: boolean;
  monthlySummaryEnabled: boolean;
  remindersEnabled: boolean;
  expoPushToken?: string | null;
}

export interface NotificationLogDto {
  id: string;
  category: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export const financeService = {
  // Profile & Onboarding
  getProfile: () => apiRequest<FinancialProfileDto>('/profile'),
  updateProfile: (data: Partial<FinancialProfileDto>) =>
    apiRequest<FinancialProfileDto>('/profile', { method: 'PATCH', body: data }),

  getOnboarding: () =>
    apiRequest<{ currentStep: number; completed: boolean; payload: Record<string, unknown> }>(
      '/onboarding',
    ),
  saveOnboarding: (currentStep: number, payload: Record<string, unknown>, completed = false) =>
    apiRequest('/onboarding', {
      method: 'PUT',
      body: { currentStep, completed, payload },
    }),
  completeOnboarding: (payload: Record<string, unknown>) =>
    apiRequest<{ completed: boolean; estimatedMonthlyIncome: number; estimatedMonthlyExpenses: number }>(
      '/onboarding/complete',
      { method: 'POST', body: payload },
    ),

  // Dashboard
  getDashboard: (month?: number, year?: number) => {
    const qs = new URLSearchParams();
    if (month) qs.set('month', String(month));
    if (year) qs.set('year', String(year));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<DashboardSummaryDto>(`/dashboard${suffix}`);
  },

  // Transactions, Income & Expenses
  listTransactions: (filters?: {
    type?: 'INCOME' | 'EXPENSE';
    category?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (filters?.type) qs.set('type', filters.type);
    if (filters?.category) qs.set('category', filters.category);
    if (filters?.startDate) qs.set('startDate', filters.startDate);
    if (filters?.endDate) qs.set('endDate', filters.endDate);
    if (filters?.search) qs.set('search', filters.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<TransactionItemDto[]>(`/transactions${suffix}`);
  },

  createIncome: (body: {
    category: string;
    source: string;
    amount: number;
    frequency: string;
    date: string;
    notes?: string;
  }) => apiRequest<TransactionItemDto>('/income', { method: 'POST', body }),

  updateIncome: (id: string, body: Record<string, unknown>) =>
    apiRequest<TransactionItemDto>(`/income/${id}`, { method: 'PATCH', body }),

  deleteIncome: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/income/${id}`, { method: 'DELETE' }),

  createExpense: (body: {
    category: string;
    description: string;
    amount: number;
    date: string;
    isRecurring?: boolean;
    notes?: string;
  }) => apiRequest<TransactionItemDto>('/expenses', { method: 'POST', body }),

  updateExpense: (id: string, body: Record<string, unknown>) =>
    apiRequest<TransactionItemDto>(`/expenses/${id}`, { method: 'PATCH', body }),

  deleteExpense: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/expenses/${id}`, { method: 'DELETE' }),

  // Bank Statements
  uploadStatementPdf: (formData: FormData) =>
    apiRequest<StatementUploadResultDto>('/statements/upload', {
      method: 'POST',
      body: formData,
      isFormData: true,
    }),

  uploadStatementFile: async (input: {
    uri: string;
    name: string;
    mimeType?: string;
    webFile?: unknown;
    onProgress?: (pct: number) => void;
  }): Promise<StatementUploadResultDto> => {
    if (Platform.OS === 'web') {
      const formData = new FormData();
      if (input.webFile) {
        formData.append('file', input.webFile as Blob);
      } else {
        const res = await fetch(input.uri);
        const blob = await res.blob();
        formData.append('file', blob, input.name || 'statement.pdf');
      }
      input.onProgress?.(60);
      return apiRequest<StatementUploadResultDto>('/statements/upload', {
        method: 'POST',
        body: formData,
        isFormData: true,
      });
    }

    const file = new File(input.uri);
    const filename = input.name?.toLowerCase().endsWith('.pdf')
      ? input.name
      : `${input.name || 'statement'}.pdf`;

    const runMultipart = async (token: string | null) => {
      return file.upload(`${API_BASE_URL}/statements/upload`, {
        httpMethod: 'POST',
        uploadType: UploadType.MULTIPART,
        fieldName: 'file',
        mimeType: input.mimeType || 'application/pdf',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        onProgress: ({ bytesSent, totalBytes }) => {
          if (totalBytes > 0) {
            input.onProgress?.(Math.min(85, Math.max(15, Math.round((bytesSent / totalBytes) * 85))));
          }
        },
      });
    };

    try {
      let token = useAuthStore.getState().accessToken;
      let uploadRes = await runMultipart(token);

      if (uploadRes.status === 401) {
        token = await attemptTokenRefresh();
        if (token) {
          uploadRes = await runMultipart(token);
        }
      }

      const parsed = JSON.parse(uploadRes.body) as ApiResponse<StatementUploadResultDto>;
      if (uploadRes.status >= 200 && uploadRes.status < 300 && parsed.success) {
        return parsed.data;
      }
      const errInfo = !parsed.success ? parsed.error : undefined;
      throw new ApiClientError(
        errInfo?.message || `Upload failed (${uploadRes.status})`,
        uploadRes.status,
        errInfo?.code || 'UPLOAD_ERROR',
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        throw err;
      }
      // Fallback: read file as base64 and send over standard JSON endpoint
      input.onProgress?.(55);
      const contentBase64 = await file.base64();
      input.onProgress?.(80);
      return apiRequest<StatementUploadResultDto>('/statements/upload-base64', {
        method: 'POST',
        body: {
          filename,
          contentBase64,
        },
      });
    }
  },

  confirmStatement: (
    statementId: string,
    transactions: Array<
      Pick<
        ExtractedStatementTransactionDto,
        'date' | 'description' | 'amount' | 'type' | 'category' | 'selected'
      >
    >,
  ) =>
    apiRequest<{ statementId: string; savedCount: number; status: string }>(
      `/statements/${statementId}/confirm`,
      {
        method: 'POST',
        body: { transactions },
      },
    ),

  // Budgets
  listBudgets: (month?: number, year?: number) => {
    const qs = new URLSearchParams();
    if (month) qs.set('month', String(month));
    if (year) qs.set('year', String(year));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<BudgetSummaryDto[]>(`/budgets${suffix}`);
  },
  upsertBudget: (body: {
    category: string;
    monthlyLimit: number;
    month?: number;
    year?: number;
    alertThresholdPct?: number;
  }) => apiRequest<BudgetSummaryDto>('/budgets', { method: 'POST', body }),
  deleteBudget: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/budgets/${id}`, { method: 'DELETE' }),

  // Savings Goals
  listSavings: () => apiRequest<SavingsGoalDto[]>('/savings'),
  createSavings: (body: {
    name: string;
    targetAmount: number;
    currentAmount?: number;
    targetDate?: string;
    category?: string;
  }) => apiRequest<SavingsGoalDto>('/savings', { method: 'POST', body }),
  updateSavings: (id: string, body: Record<string, unknown>) =>
    apiRequest<SavingsGoalDto>(`/savings/${id}`, { method: 'PATCH', body }),
  contributeSavings: (id: string, amount: number) =>
    apiRequest<{ goal: SavingsGoalDto; milestoneReached: number | null }>(
      `/savings/${id}/contribute`,
      { method: 'POST', body: { amount } },
    ),
  deleteSavings: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/savings/${id}`, { method: 'DELETE' }),

  // Nemo AI & Conversations
  getAiStatus: () => apiRequest<{ mode: string; isDemoMode: boolean }>('/nemo-ai/status'),
  askNemo: (message: string, conversationId?: string) =>
    apiRequest<{
      conversationId: string;
      userMessage: NemoChatMessageDto;
      assistantMessage: NemoChatMessageDto;
    }>('/nemo-ai/chat', { method: 'POST', body: { message, conversationId } }),

  listConversations: () => apiRequest<ConversationDto[]>('/conversations'),
  createConversation: (title?: string) =>
    apiRequest<ConversationDto>('/conversations', { method: 'POST', body: { title } }),
  getConversationMessages: (id: string) =>
    apiRequest<NemoChatMessageDto[]>(`/conversations/${id}/messages`),
  deleteConversation: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/conversations/${id}`, { method: 'DELETE' }),

  // Notifications & Account
  getNotificationPrefs: () => apiRequest<NotificationPrefsDto>('/notifications/preferences'),
  updateNotificationPrefs: (body: Partial<NotificationPrefsDto>) =>
    apiRequest<NotificationPrefsDto>('/notifications/preferences', {
      method: 'PATCH',
      body,
    }),
  listNotificationLogs: () => apiRequest<NotificationLogDto[]>('/notifications/logs'),
  markAllNotificationsRead: () =>
    apiRequest<{ markedRead: boolean }>('/notifications/read-all', { method: 'POST' }),
  deleteAccount: () => apiRequest<{ deleted: boolean }>('/users/me', { method: 'DELETE' }),
};
