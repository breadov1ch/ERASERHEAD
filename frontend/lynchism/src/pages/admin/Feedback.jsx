import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authFetch } from '../../authFetch';

export default function Feedback() {
  const [reviews, setReviews] = useState([]);
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([authFetch('/Review/pending'), authFetch('/StockRequest')]);
      if (!a.ok || !b.ok) {
        setError('Нет доступа. Войдите в аккаунт администратора.');
        return;
      }
      setReviews(await a.json());
      setRequests(await b.json());
    } catch {
      setError('Нет связи с сервером');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (path, method) => {
    const res = await authFetch(path, { method });
    if (!res.ok) setError('Действие не выполнено');
    load();
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 px-4 py-8">
      <div className="max-w-4xl mx-auto space-y-10">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-white">Отзывы и запросы размеров</h1>
          <Link to="/admin" className="text-sm underline">В админку</Link>
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}

        <section>
          <h2 className="mb-3 font-bold text-white">Отзывы на проверке ({reviews.length})</h2>
          {reviews.length === 0 && <p className="text-sm text-zinc-500">Новых отзывов нет</p>}
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-zinc-800 p-4 text-sm">
                <p><strong className="text-white">{r.authorName}</strong> · {r.rating}/5 · <Link to={`/product/${r.productId}`} className="underline">{r.productName}</Link></p>
                <p className="mt-1 whitespace-pre-line break-words">{r.text}</p>
                <div className="mt-2 flex gap-2">
                  {r.photos?.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt="" className="w-20 h-24 object-cover rounded-lg" /></a>)}
                </div>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => act(`/Review/${r.id}/approve`, 'PUT')} className="rounded-lg bg-white text-black px-4 py-2 font-bold cursor-pointer">Опубликовать</button>
                  <button onClick={() => window.confirm('Удалить отзыв вместе с фото?') && act(`/Review/${r.id}`, 'DELETE')} className="rounded-lg border border-zinc-700 px-4 py-2 cursor-pointer">Удалить</button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="mb-3 font-bold text-white">Ждут поступления ({requests.length})</h2>
          {requests.length === 0 && <p className="text-sm text-zinc-500">Запросов нет</p>}
          <ul className="divide-y divide-zinc-800 text-sm">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-x-4 py-2">
                <span className="text-white">{r.productName}</span>
                <span>размер {r.size}</span>
                <span className="text-zinc-400 break-all">{r.email}</span>
                <span className="ml-auto text-zinc-500">{new Date(r.createdAt).toLocaleDateString('ru-RU')}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
