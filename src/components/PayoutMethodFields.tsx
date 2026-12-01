import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { payoutLabels, type PayoutDraft } from '@/lib/payout-methods';

type Props = {
  value: PayoutDraft;
  onChange: (value: PayoutDraft) => void;
  optional?: boolean;
  disabled?: boolean;
};

export default function PayoutMethodFields({ value, onChange, optional = false, disabled = false }: Props) {
  const id = useId();
  const update = (key: keyof PayoutDraft, next: string) => onChange({ ...value, [key]: next });
  return <fieldset disabled={disabled} className="space-y-4">
    <div className="space-y-2">
      <Label htmlFor={`${id}-method`}>Payment method</Label>
      <select id={`${id}-method`} value={value.kind} required={!optional}
        onChange={event => onChange({ ...value, kind: event.target.value as PayoutDraft['kind'], accountNumber: '', bankName: '' })}
        className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">
        <option value="">{optional ? 'Add later' : 'Choose a method'}</option>
        {Object.entries(payoutLabels).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
      </select>
    </div>
    {value.kind && <>
      <div className="space-y-2">
        <Label htmlFor={`${id}-name`}>Account holder’s name</Label>
        <Input id={`${id}-name`} value={value.accountName} onChange={event => update('accountName', event.target.value)}
          autoComplete="off" maxLength={120} required placeholder="Name registered on the account" />
      </div>
      {value.kind === 'bank' && <div className="space-y-2">
        <Label htmlFor={`${id}-bank`}>Bank name</Label>
        <Input id={`${id}-bank`} value={value.bankName} onChange={event => update('bankName', event.target.value)}
          autoComplete="off" maxLength={120} required placeholder="Your bank" />
      </div>}
      <div className="space-y-2">
        <Label htmlFor={`${id}-number`}>{value.kind === 'bank' ? 'Bank account number' : 'Mobile money number'}</Label>
        <Input id={`${id}-number`} value={value.accountNumber} onChange={event => update('accountNumber', event.target.value)}
          type={value.kind === 'bank' ? 'text' : 'tel'} inputMode={value.kind === 'bank' ? 'numeric' : 'tel'}
          autoComplete="off" maxLength={30} required placeholder={value.kind === 'bank' ? 'Account number' : 'e.g. 0772 123 456'} />
      </div>
    </>}
  </fieldset>;
}
