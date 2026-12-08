import React, { useState } from 'react';
import { Eye, EyeOff, Landmark, Lock, Save, ShieldCheck } from 'lucide-react';

interface AdminBankViewProps {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName: string;
  swiftOrCode: string;
  bankInstructions: string;
  saving: boolean;
  onChangeBankName: (v: string) => void;
  onChangeAccountName: (v: string) => void;
  onChangeAccountNumber: (v: string) => void;
  onChangeBranchName: (v: string) => void;
  onChangeSwiftOrCode: (v: string) => void;
  onChangeInstructions: (v: string) => void;
  onSave: (e: React.FormEvent) => Promise<void>;
}

export const AdminBankView: React.FC<AdminBankViewProps> = ({
  bankName,
  accountName,
  accountNumber,
  branchName,
  swiftOrCode,
  bankInstructions,
  saving,
  onChangeBankName,
  onChangeAccountName,
  onChangeAccountNumber,
  onChangeBranchName,
  onChangeSwiftOrCode,
  onChangeInstructions,
  onSave,
}) => {
  const [revealAccountNumber, setRevealAccountNumber] = useState(false);

  const maskedAccount = accountNumber
    ? accountNumber.length > 4
      ? `${'*'.repeat(accountNumber.length - 4)}${accountNumber.slice(-4)}`
      : accountNumber
    : 'Not configured';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Secure Edit Form */}
      <form
        onSubmit={onSave}
        className="xl:col-span-7 rounded-2xl border border-cyan-500/25 bg-[#060C18] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Landmark className="w-5 h-5 text-[#00F0FF]" />
              <span>Bank Account Configuration</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Visible only to authenticated users on the checkout screen. Protected from anonymous access.
            </p>
          </div>
          <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300">Bank Name</label>
            <input
              type="text"
              required
              value={bankName}
              onChange={(e) => onChangeBankName(e.target.value)}
              placeholder="NSB (National Savings Bank)"
              className="w-full rounded-xl bg-[#091224] border border-white/10 px-3.5 py-2.5 text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300">Account Holder Name</label>
            <input
              type="text"
              required
              value={accountName}
              onChange={(e) => onChangeAccountName(e.target.value)}
              placeholder="Account Holder Full Name"
              className="w-full rounded-xl bg-[#091224] border border-white/10 px-3.5 py-2.5 text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300">Account Number</label>
            <div className="relative flex items-center">
              <input
                type={revealAccountNumber ? 'text' : 'password'}
                required
                value={accountNumber}
                onChange={(e) => onChangeAccountNumber(e.target.value)}
                placeholder="100156103618"
                className="w-full rounded-xl bg-[#091224] border border-white/10 pl-3.5 pr-10 py-2.5 font-mono text-white focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={() => setRevealAccountNumber((prev) => !prev)}
                className="absolute right-2.5 text-slate-400 hover:text-white cursor-pointer"
                title={revealAccountNumber ? 'Mask Account Number' : 'Reveal Account Number'}
              >
                {revealAccountNumber ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300">Branch / eZ Cash Wallet</label>
            <input
              type="text"
              value={branchName}
              onChange={(e) => onChangeBranchName(e.target.value)}
              placeholder="Branch Name or eZ Cash Number"
              className="w-full rounded-xl bg-[#091224] border border-white/10 px-3.5 py-2.5 text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="font-semibold text-slate-300">SWIFT / Bank Code (Optional)</label>
            <input
              type="text"
              value={swiftOrCode}
              onChange={(e) => onChangeSwiftOrCode(e.target.value)}
              placeholder="e.g. NSBALKLX"
              className="w-full rounded-xl bg-[#091224] border border-white/10 px-3.5 py-2.5 font-mono text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="font-semibold text-slate-300">Customer Transfer Instructions</label>
            <textarea
              rows={3}
              value={bankInstructions}
              onChange={(e) => onChangeInstructions(e.target.value)}
              placeholder="Instructions shown to verified users on the bank transfer screen..."
              className="w-full rounded-xl bg-[#091224] border border-white/10 px-3.5 py-2.5 text-white focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#A855F7] text-slate-950 font-bold text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving Bank Details...' : 'Save & Audit Update Bank Details'}</span>
        </button>
      </form>

      {/* Right Preview Card */}
      <div className="xl:col-span-5 rounded-2xl border border-purple-500/25 bg-[#060C18] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h4 className="text-sm font-bold text-white">Authorized Checkout Preview</h4>
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
        </div>

        <dl className="space-y-3 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-white/5">
            <dt className="text-slate-400">Bank Name</dt>
            <dd className="font-semibold text-white text-right">{bankName || '—'}</dd>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-white/5">
            <dt className="text-slate-400">Account Holder</dt>
            <dd className="font-semibold text-white text-right">{accountName || '—'}</dd>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-white/5">
            <dt className="text-slate-400">Account Number</dt>
            <dd className="font-mono font-bold text-[#00F0FF]">
              {revealAccountNumber ? accountNumber || '—' : maskedAccount}
            </dd>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-white/5">
            <dt className="text-slate-400">Branch / Wallet</dt>
            <dd className="font-semibold text-white text-right">{branchName || '—'}</dd>
          </div>
          {swiftOrCode && (
            <div className="flex items-center justify-between py-2 border-b border-white/5">
              <dt className="text-slate-400">SWIFT / Code</dt>
              <dd className="font-mono text-white">{swiftOrCode}</dd>
            </div>
          )}
        </dl>

        {bankInstructions && (
          <div className="rounded-xl bg-[#091224] border border-white/10 p-3 text-xs text-slate-300 leading-relaxed">
            {bankInstructions}
          </div>
        )}
      </div>
    </div>
  );
};
