import React from 'react';

export const card = "rounded-2xl border border-zinc-800 bg-zinc-900";
export const input = "w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-zinc-400";

const base = "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-wait";
export const btn = {
  primary: `${base} bg-white text-black hover:bg-zinc-200`,
  secondary: `${base} border border-zinc-700 text-zinc-100 hover:bg-zinc-800`,
  danger: `${base} text-red-400 hover:bg-red-950/50`
};

export const money = (value) => `${Number(value || 0).toLocaleString('uk-UA')} ₴`;

export const STATUSES = {
  Pending: ['Не оплачен', 'bg-zinc-800 text-zinc-300'],
  Awaiting_Payment: ['Ждёт оплаты', 'bg-zinc-800 text-zinc-300'],
  Prepaid_Deposit: ['Внесена предоплата', 'bg-indigo-500/20 text-indigo-300'],
  Paid: ['Оплачен', 'bg-emerald-500/20 text-emerald-300'],
  Processing: ['Собирается', 'bg-amber-500/20 text-amber-300'],
  Shipped: ['Отправка', 'bg-sky-500/20 text-sky-300'],
  Completed: ['Выполнен', 'bg-zinc-100 text-zinc-900'],
  Cancelled: ['Отменён', 'bg-red-500/20 text-red-300'],
  Draft: ['Черновик', 'bg-zinc-800 text-zinc-500']
};

export function StatusBadge({ status }) {
  const [label, color] = STATUSES[status] || [status, 'bg-zinc-800 text-zinc-300'];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${color}`}>{label}</span>;
}

export function Title({ children, hint, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-white">{children}</h1>
        {hint && <p className="mt-1 text-sm text-zinc-400">{hint}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Chips({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium cursor-pointer transition-colors ${value === key ? 'bg-white text-black' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className={`${card} px-6 py-14 text-center`}>
      <p className="font-bold text-white">{title}</p>
      {children && <div className="mt-2 text-sm text-zinc-400">{children}</div>}
    </div>
  );
}

export const Loading = () => <p className="py-14 text-center text-sm text-zinc-500">Загрузка...</p>;
