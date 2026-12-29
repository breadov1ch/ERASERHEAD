import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StarIcon } from '@heroicons/react/24/solid';
import { PhotoIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useTranslation } from '../i18n';
import { API_URL } from '../config';
import { authFetch } from '../authFetch';
import { triggerToast } from './ToastNotification';

const MAX_PHOTOS = 3;
const MAX_BYTES = 5 * 1024 * 1024;

const Stars = ({ value, className = 'w-4 h-4' }) => (
  <span className="inline-flex" role="img" aria-label={`${value} / 5`}>
    {[1, 2, 3, 4, 5].map((n) => <StarIcon key={n} className={`${className} ${n <= Math.round(value) ? 'text-amber-500' : 'text-stone-300'}`} />)}
  </span>
);

export default function Reviews({ productId }) {
  const { loc } = useTranslation();
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState(null);   // { canReview, alreadyReviewed }
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState([]);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [zoom, setZoom] = useState(null);
  const loggedIn = Boolean(localStorage.getItem('access_token'));

  useEffect(() => {
    let alive = true;
    setReviews([]);
    setStatus(null);
    setSent(false);
    setRating(0);
    setText('');
    setPhotos([]);
    fetch(`${API_URL}/Review/product/${productId}`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => alive && setReviews(data))
      .catch(() => {});
    if (localStorage.getItem('access_token')) {
      authFetch(`/Review/eligibility/${productId}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => alive && setStatus(data))
        .catch(() => {});
    }
    return () => { alive = false; };
  }, [productId]);

  const addPhotos = (files) => {
    const next = [...photos, ...files];
    if (next.length > MAX_PHOTOS || files.some((f) => f.size > MAX_BYTES)) {
      triggerToast(loc("До 3 фото, кожне до 5 МБ", "Up to 3 photos, 5 MB each", "До 3 фото, каждое до 5 МБ"));
      return;
    }
    setPhotos(next);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) {
      triggerToast(loc("Поставте оцінку", "Pick a rating", "Поставьте оценку"));
      return;
    }
    setSending(true);
    const body = new FormData();
    body.append('productId', productId);
    body.append('rating', rating);
    body.append('text', text);
    photos.forEach((p) => body.append('photos', p));
    try {
      const res = await authFetch('/Review', { method: 'POST', body });
      if (res.ok) setSent(true);
      else triggerToast(loc("Не вдалося надіслати. Фото мають бути JPG, PNG або WEBP", "Could not send. Photos must be JPG, PNG or WEBP", "Не удалось отправить. Фото должны быть JPG, PNG или WEBP"));
    } catch {
      triggerToast(loc("Немає зв’язку із сервером", "No connection to the server", "Нет связи с сервером"));
    }
    setSending(false);
  };

  const average = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  return (
    <section id="reviews" className="max-w-6xl mx-auto mt-14">
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900">{loc("Відгуки", "Reviews", "Отзывы")}</h2>
        {reviews.length > 0 && (
          <span className="flex items-center gap-2 text-sm text-stone-600">
            <Stars value={average} /> <strong className="text-stone-900">{average.toFixed(1)}</strong> · {reviews.length}
          </span>
        )}
      </div>

      {sent ? (
        <p className="mb-5 rounded-2xl bg-stone-100 p-4 text-sm text-stone-800">
          {loc("Дякуємо! Відгук з’явиться після перевірки.", "Thank you! Your review will appear after moderation.", "Спасибо! Отзыв появится после проверки.")}
        </p>
      ) : status?.canReview ? (
        <form onSubmit={submit} className="mb-6 space-y-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} / 5`} aria-pressed={rating === n} className="p-1 cursor-pointer btn-press">
                <StarIcon className={`w-7 h-7 ${n <= rating ? 'text-amber-500' : 'text-stone-300'}`} />
              </button>
            ))}
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} placeholder={loc("Як сіла річ? Який зріст і розмір?", "How does it fit? Your height and size?", "Как села вещь? Какой рост и размер?")} className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-stone-900" />
          <div className="flex flex-wrap items-center gap-2">
            {photos.map((file, i) => (
              <button key={`${file.name}-${i}`} type="button" onClick={() => setPhotos(photos.filter((_, j) => j !== i))} className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-800 cursor-pointer">
                <span className="max-w-[140px] truncate">{file.name}</span>
                <XMarkIcon className="w-3.5 h-3.5" />
              </button>
            ))}
            {photos.length < MAX_PHOTOS && (
              <label className="inline-flex items-center gap-2 rounded-full border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-800 cursor-pointer">
                <PhotoIcon className="w-4 h-4" />
                {loc("Додати фото", "Add photos", "Добавить фото")}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { addPhotos([...e.target.files]); e.target.value = ''; }} />
              </label>
            )}
            <button type="submit" disabled={sending} className="ml-auto rounded-full bg-stone-900 text-white px-6 py-2.5 text-sm font-bold disabled:opacity-50 cursor-pointer btn-press">
              {sending ? loc("Надсилаємо…", "Sending…", "Отправляем…") : loc("Надіслати", "Send", "Отправить")}
            </button>
          </div>
        </form>
      ) : null}

      {reviews.length === 0 ? (
        <p className="text-sm text-stone-600">
          {loc("Відгуків поки немає. Залишити їх можуть покупці цієї речі.", "No reviews yet. Buyers of this item can leave one.", "Отзывов пока нет. Оставить их могут покупатели этой вещи.")}{' '}
          {!loggedIn && <Link to="/login" className="underline text-stone-900">{loc("Увійти", "Log in", "Войти")}</Link>}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-2xl border border-stone-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-stone-900">{r.authorName}</strong>
                <Stars value={r.rating} />
              </div>
              <p className="text-xs text-stone-500">{new Date(r.createdAt).toLocaleDateString('uk-UA')}</p>
              {r.text && <p className="mt-2 whitespace-pre-line break-words text-sm text-stone-700">{r.text}</p>}
              {r.photos?.length > 0 && (
                <div className="mt-3 flex gap-2">
                  {r.photos.map((url) => (
                    <button key={url} type="button" onClick={() => setZoom(url)} className="w-20 aspect-[3/4] overflow-hidden rounded-lg bg-stone-100 cursor-zoom-in">
                      <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {zoom && (
        <button type="button" onClick={() => setZoom(null)} aria-label={loc("Закрити", "Close", "Закрыть")} className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-4 cursor-zoom-out">
          <img src={zoom} alt="" className="max-w-full max-h-full object-contain" />
        </button>
      )}
    </section>
  );
}
