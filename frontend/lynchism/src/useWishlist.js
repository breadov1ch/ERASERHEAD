import { useEffect, useState } from 'react';
import { getWishlist } from './wishlistManager';

/** Список id избранных товаров, обновляется после любого нажатия на сердце. */
export function useWishlist() {
  const [ids, setIds] = useState(getWishlist);

  useEffect(() => {
    const sync = () => setIds(getWishlist());
    window.addEventListener("wishlistUpdated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("wishlistUpdated", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return ids;
}
