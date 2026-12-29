import React, { useCallback, useEffect, useState } from 'react';
import { MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { authFetch } from '../../../authFetch';
import { triggerToast } from '../../../components/ToastNotification';
import { btn, card, input, Empty, Loading, Title } from './ui';

const ROLES = { Client: 'Покупатель', Staff: 'Менеджер', Admin: 'Администратор' };
const EMPTY = { name: '', email: '', password: '', role: 'Staff' };

export default function UsersTab() {
  const [users, setUsers] = useState(null);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await authFetch('/Client/clients');
      if (!res.ok) throw new Error();
      setUsers(await res.json());
    } catch {
      setError('Список доступен только администратору');
      setUsers([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const changeRole = async (user, role) => {
    if (!window.confirm(`Сделать ${user.email} — «${ROLES[role] || role}»?`)) return;
    const res = await authFetch('/Client/update-role', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: user.id, role })
    });
    if (!res.ok) return triggerToast('Не удалось изменить роль');
    triggerToast('Роль изменена');
    load();
  };

  const create = async (e) => {
    e.preventDefault();
    setError('');
    const res = await authFetch('/Client/create-staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    });
    if (!res.ok) return setError((await res.text()) || 'Не удалось добавить сотрудника');
    triggerToast('Сотрудник добавлен');
    setForm(null);
    load();
  };

  const field = (key) => ({ required: true, value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }), className: input });
  const text = query.trim().toLowerCase();
  const shown = (users || []).filter((u) => !text || u.name.toLowerCase().includes(text) || u.email.toLowerCase().includes(text));

  return (
    <>
      <Title hint="Менеджер видит заказы и товары, администратор — всё"
        actions={<button type="button" onClick={() => setForm(form ? null : EMPTY)} className={btn.primary}><PlusIcon className="w-4 h-4" />Добавить сотрудника</button>}>
        Пользователи
      </Title>
      {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

      {form && (
        <form onSubmit={create} className={`${card} mb-4 grid gap-3 p-5 sm:grid-cols-2`}>
          <input placeholder="Имя" {...field('name')} />
          <input type="email" placeholder="Email" {...field('email')} />
          <input type="password" minLength={6} placeholder="Пароль, от 6 символов" autoComplete="new-password" {...field('password')} />
          <select {...field('role')}><option value="Staff">Менеджер</option><option value="Admin">Администратор</option></select>
          <div className="sm:col-span-2 flex gap-2">
            <button type="submit" className={btn.primary}>Добавить</button>
            <button type="button" onClick={() => setForm(null)} className={btn.secondary}>Отмена</button>
          </div>
        </form>
      )}

      <label className="relative mb-4 block max-w-md">
        <MagnifyingGlassIcon className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Имя или email" className={`${input} pl-9`} />
      </label>

      {!users ? <Loading /> : shown.length === 0 ? <Empty title="Никого не найдено" /> : (
        <ul className={`${card} divide-y divide-zinc-800 px-4`}>
          {shown.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-800 font-bold text-white">{(u.name || '?')[0].toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-white">{u.name}</span>
                <span className="block break-all text-sm text-zinc-400">{u.email}</span>
              </span>
              <select value={u.role} onChange={(e) => changeRole(u, e.target.value)} aria-label={`Роль ${u.email}`}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-zinc-200 cursor-pointer">
                {Object.entries(ROLES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
