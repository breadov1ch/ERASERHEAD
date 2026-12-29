import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { API_URL } from './config';

/** Список товаров из стора; загружает его, если страницу открыли напрямую. */
export function useProducts() {
  const dispatch = useDispatch();
  const { products, loading } = useSelector((state) => state.products);

  useEffect(() => {
    if (products.length > 0) return;
    dispatch({ type: "FETCH_PRODUCTS_LOADING" });
    fetch(`${API_URL}/Product/GetProducts`)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((data) => {
        dispatch({ type: "SET_PRODUCTS", payload: Array.isArray(data) ? data : [] });
      });
  }, [dispatch, products.length]);

  return { products, loading };
}

export const isSoldOut = (product) =>
  !product.isPreOrder &&
  product.sizes?.length > 0 &&
  product.sizes.every((s) => (s.quantity || 0) <= 0);
