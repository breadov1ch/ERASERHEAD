import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authFetch } from '../../../authFetch';
import { btn, card, Empty, Loading, Title } from './ui';

export default function ReviewsTab({ onChanged }) {
  const [reviews, setReviews] = useState(null);
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([authFetch('/Review/pending'), authFetch('/StockRequest')]);
      if (!a.ok || !b.ok) throw new Error();
      setReviews(await a.json());
      setRequests(await b.json());
    } catch {
      setError('Не удалось загрузить отзывы и запросы');
      setReviews([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (path, method) => {
    const res = await authFetch(path, { method });
    setError(res.ok ? '' : 'Действие не выполнено');
    load();
    onChanged();
  };

  return (
    <>
      <Title hint="Отзыв появится на сайте только после публикации">Отзывы и запросы</Title>
      {error && <p className="mb-3 text-sm text-red-400">{error}</p>}

      {!reviews ? <Loading /> : reviews.length === 0 ? <Empty title="Новых отзывов нет" /> : (
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className={`${card} p-4 text-sm`}>
              <p className="text-zinc-300">
                <strong className="text-white">{r.authorName}</strong> · оценка {r.rating} из 5 · <Link to={`/product/${r.productId}`} className="underline">{r.productName}</Link>
              </p>
              <p className="mt-2 whitespace-pre-line break-words text-zinc-200">{r.text}</p>
              {r.photos?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.photos.map((url) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt="Фото из отзыва" className="h-24 w-20 rounded-xl object-cover" /></a>
                  ))}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => act(`/Review/${r.id}/approve`, 'PUT')} className={btn.primary}>Опубликовать</button>
                <button type="button" onClick={() => window.confirm('Удалить отзыв вместе с фото?') && act(`/Review/${r.id}`, 'DELETE')} className={btn.danger}>Удалить</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 mt-10 text-lg font-bold text-white">Ждут поступления ({requests.length})</h2>
      {requests.length === 0 ? <Empty title="Запросов нет" /> : (
        <ul className={`${card} divide-y divide-zinc-800 px-4 text-sm`}>
          {requests.map((r) => (
            <li key={r.id} className="flex flex-wrap gap-x-4 py-3">
              <span className="font-semibold text-white">{r.productName}</span>
              <span className="text-zinc-300">размер {r.size}</span>
              <span className="break-all text-zinc-400">{r.email}</span>
              <span className="ml-auto text-zinc-500">{new Date(r.createdAt).toLocaleDateString('ru-RU')}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
