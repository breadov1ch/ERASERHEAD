import { API_URL } from './config';
import { refreshTokens } from './api';

/** Запрос от имени вошедшего пользователя; при 401 один раз обновляет токен. */
export async function authFetch(path, options = {}) {
  const send = () => fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${localStorage.getItem('access_token')}` }
  });
  let response = await send();
  if (response.status === 401 && await refreshTokens()) response = await send();
  return response;
}
