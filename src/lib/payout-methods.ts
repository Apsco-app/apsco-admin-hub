export type PayoutKind = 'mtn' | 'airtel' | 'bank';

export type PayoutDraft = {
  kind: PayoutKind | '';
  accountName: string;
  accountNumber: string;
  bankName: string;
};

export type SavedPayoutMethod = {
  kind: PayoutKind;
  account_name: string;
  masked_number: string;
  bank_name: string | null;
  status: 'pending' | 'verified';
};

export type PayoutSummary = {
  method: SavedPayoutMethod | null;
  available_balance: number | null;
  withdrawals_enabled: boolean;
};

export const emptyPayoutDraft: PayoutDraft = {
  kind: '', accountName: '', accountNumber: '', bankName: '',
};

export const payoutLabels: Record<PayoutKind, string> = {
  mtn: 'MTN Mobile Money', airtel: 'Airtel Money', bank: 'Bank account',
};

export function normalizeMobileNumber(value: string): string {
  const number = value.replace(/[\s()+-]/g, '');
  if (/^07\d{8}$/.test(number)) return `256${number.slice(1)}`;
  if (/^7\d{8}$/.test(number)) return `256${number}`;
  return number;
}

export function validatePayoutDraft(draft: PayoutDraft): string | null {
  if (!draft.kind || !Object.prototype.hasOwnProperty.call(payoutLabels, draft.kind)) return 'Choose a payment method.';
  if (draft.accountName.trim().length < 2 || draft.accountName.trim().length > 120) return 'Enter the account holder’s name.';
  if (draft.kind === 'bank') {
    if (draft.bankName.trim().length < 2 || draft.bankName.trim().length > 120) return 'Enter your bank name.';
    if (!/^\d{6,24}$/.test(draft.accountNumber.replace(/\s/g, ''))) return 'Enter a valid bank account number.';
  } else if (!/^2567\d{8}$/.test(normalizeMobileNumber(draft.accountNumber))) {
    return 'Enter a valid Ugandan mobile number.';
  }
  return null;
}

export function payoutRpcArgs(schoolId: string, draft: PayoutDraft) {
  const error = validatePayoutDraft(draft);
  if (error) throw new Error(error);
  return {
    p_school_id: schoolId,
    p_kind: draft.kind,
    p_account_name: draft.accountName.trim(),
    p_account_number: draft.kind === 'bank' ? draft.accountNumber.replace(/\s/g, '') : normalizeMobileNumber(draft.accountNumber),
    p_bank_name: draft.kind === 'bank' ? draft.bankName.trim() : null,
  };
}
