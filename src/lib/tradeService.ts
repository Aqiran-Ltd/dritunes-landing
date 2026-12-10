import { api } from '@/lib/api';

export interface PaymentMethod {
  id: number;
  name: string;
  type: string;
  details: Record<string, string>; // Dynamic Key-Value pairs
  instructions?: string;
}

export interface TradePayload {
  amount: number;
  rate_id: number;
  asset_name: string;
  asset_type: 'gift_card';
  payment_method_id?: number;
  withdrawal_preference?: 'wallet' | 'direct_payout';
  user_payment_method_id?: number;
  payment_method_name?: string;
  payment_account_name?: string;
  payment_account_number?: string;
  notes?: string;
  user_notes?: string;
  denomination?: string;
  user_payment_details?: Record<string, any>;
  attachments?: File[];
  code?: string | null;
  /** The customer confirmed the card is what the chosen type says. Sent as 1 so multipart forms pass `boolean`. */
  confirm_card_type?: 1;
}

export async function fetchCompanyPaymentMethods(token: string): Promise<PaymentMethod[]> {
  try {
    const response = await api.get<{ data: PaymentMethod[] }>('/payment-methods', token);
    return response.data || [];
  } catch (error) {
    console.error('Fetch Payment Methods Error:', error);
    return [];
  }
}

export async function createTrade(token: string, payload: TradePayload) {
  try {
    if (payload.attachments && payload.attachments.length > 0) {
      const formData = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          if (key === 'user_payment_details') {
            formData.append(key, JSON.stringify(value));
          } else if (key === 'attachments') {
            (value as File[]).forEach(file => formData.append('attachments[]', file));
          } else {
            formData.append(key, value as any);
          }
        }
      });
      return await api.postForm('/trades', formData, token);
    }
    return await api.post('/trades', payload, token);
  } catch (error) {
    console.error('Create Trade Error:', error);
    throw error;
  }
}

export interface ResubmitPayload {
  rate_id?: number;
  amount?: number;
  code?: string | null;
  user_notes?: string;
  attachments?: File[];
  confirm_card_type?: 1;
}

/** Sends a trade an admin returned back for review. New images replace the old ones; a field left out is kept. */
export async function resubmitTrade(token: string, tradeNumber: string, payload: ResubmitPayload) {
  const path = `/trades/${encodeURIComponent(tradeNumber)}/resubmit`;
  const formData = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined) return;
    if (key === 'attachments') {
      (value as File[]).forEach(file => formData.append('attachments[]', file));
    } else {
      // An empty string clears the field on the server; null is not sent at all.
      formData.append(key, value === null ? '' : String(value));
    }
  });
  return api.postForm<{ success: boolean; message: string; data: any }>(path, formData, token);
}

export interface TradeQueryParams {
  per_page?: number;
  page?: number;
  search?: string;
  asset_type?: string;
  trade_status?: string;
  payment_status?: string;
}

export async function fetchTrades(token: string, params?: TradeQueryParams) {
  try {
    const query = new URLSearchParams();
    if (params) {
      if (params.per_page) query.append('per_page', params.per_page.toString());
      if (params.page) query.append('page', params.page.toString());
      if (params.search) query.append('search', params.search);
      if (params.asset_type) query.append('asset_type', params.asset_type);
      if (params.trade_status) query.append('trade_status', params.trade_status);
      if (params.payment_status) query.append('payment_status', params.payment_status);
    }

    const queryString = query.toString();
    const endpoint = queryString ? `/trades?${queryString}` : '/trades';
    
    return await api.get(endpoint, token);
  } catch (error) {
    console.error('Fetch Trades Error:', error);
    throw error;
  }
}
