import React from 'react';
import { SELLER } from '../seller';

const FIELDS = [
  ['name', 'Продавець'],
  ['taxId', 'РНОКПП (ІПН)'],
  ['legalAddress', 'Юридична адреса'],
  ['actualAddress', 'Фактична адреса'],
  ['phone', 'Телефон'],
  ['email', 'Email']
];

export default function SellerDetails() {
  return (
    <section className="mt-10 rounded-2xl border border-stone-200 bg-white p-5">
      <h2 className="mb-3 text-lg font-extrabold text-stone-900">Реквізити та контакти</h2>
      <dl className="space-y-2">
        {FIELDS.map(([key, label]) => (
          <div key={key} className="flex flex-wrap gap-x-2">
            <dt className="font-semibold text-stone-900">{label}:</dt>
            <dd className="break-all">
              {SELLER[key] || <mark className="rounded bg-amber-200 px-1.5 text-[#000]">ще не заповнено</mark>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
