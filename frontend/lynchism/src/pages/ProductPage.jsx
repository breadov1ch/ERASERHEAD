import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import { refreshTokens } from '../api';
import { addToGuestCart } from '../cartManager';
import { isInWishlist, toggleWishlist } from '../wishlistManager';
import { playClickSound, playAddSound } from '../soundEffects';
import { triggerToast } from '../components/ToastNotification';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { API_URL } from '../config';
import { sortSizesDesc } from '../sizeUtils';
import { isSoldOut } from '../useProducts';
import TrustBadges from '../components/TrustBadges';
import { ArrowsPointingOutIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, ShareIcon } from '@heroicons/react/24/outline';
import NotifyStock from '../components/NotifyStock';
import Reviews from '../components/Reviews';
import RelatedProducts from '../components/RelatedProducts';
import StickyBuyBar from '../components/StickyBuyBar';
import { CheckIcon, ClockIcon, HeartIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { HeartIcon as HeartIconSolid } from '@heroicons/react/24/solid';

const PLACEHOLDER_SVG = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800" fill="%23111111"><rect width="600" height="800" fill="%23111111"/><line x1="0" y1="0" x2="600" y2="800" stroke="%23222222" stroke-width="1"/><line x1="600" y1="0" x2="0" y2="800" stroke="%23222222" stroke-width="1"/><rect x="150" y="375" width="300" height="50" fill="%23161616" stroke="%23333333"/><text x="300" y="406" font-family="monospace" font-size="13" fill="%23888888" font-weight="bold" text-anchor="middle" letter-spacing="4">ERASERHEAD archive</text></svg>`;

export default function ProductPage({ updateCart }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const querySize = searchParams.get("size");
  const { formatPrice } = useCurrency();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [product, setProduct] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sizeError, setSizeError] = useState(false);
  const [adding, setAdding] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const buyButtonsRef = useRef(null);
  const sizeBlockRef = useRef(null);

  const { t, lang, loc } = useTranslation();

  const handleShare = async () => {
    playClickSound();
    const shareUrl = window.location.href;
    const shareTitle = product?.name || "ERASERHEAD";
    const shareText = `${product?.name || "ERASERHEAD"} — ${formatPrice(product?.price || 0)} · ERASERHEAD archive`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl
        });
        triggerToast(loc("Поділилися товаром", "Product link shared", "Поделились товаром"));
        return;
      } catch (err) {
        // Fallback to share modal if cancelled or error
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      triggerToast(loc("Посилання скопійовано", "Link copied to clipboard", "Ссылка скопирована"));
      setTimeout(() => setCopiedLink(false), 3000);
      return;
    } catch (e) {
      console.warn(e);
    }

    setShowShareModal(true);
  };

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setSelectedSize("");
    setSelectedColor("");
    setSizeError(false);
    fetch(`${API_URL}/Product/${id}`)
      .then(res => {
        if (!res.ok) throw new Error("Product not found");
        return res.json();
      })
      .then(data => {
        if (!data || !data.id) {
          setNotFound(true);
          return;
        }
        setProduct(data);
        setActiveImageIndex(0);
        setIsSaved(isInWishlist(id));

        // Предвыбор размера: только из тех, что реально можно купить
        const sizes = data.sizes?.length ? data.sizes : [{ size: "ONE SIZE", quantity: 1 }];
        const available = sizes.filter(s => data.isPreOrder || (s.quantity || 0) > 0);
        const preselected = available.find(s => s.size === querySize)
          || (available.length === 1 ? available[0] : null);
        if (preselected) setSelectedSize(preselected.size);

        // Автоматически выбираем первую расцветку, если у товара есть цвета
        if (data?.colorsJson) {
          try {
            const parsedColors = JSON.parse(data.colorsJson);
            if (Array.isArray(parsedColors) && parsedColors.length > 0) {
              const firstColor = typeof parsedColors[0] === 'string' ? parsedColors[0] : parsedColors[0].name;
              setSelectedColor(firstColor);
            }
          } catch (e) {
            console.error(e);
          }
        }
      })
      .catch(err => {
        console.error("Error receiving product:", err);
        setNotFound(true);
      })
      .finally(() => {
        setLoading(false);
      });

    const handleWishlist = () => setIsSaved(isInWishlist(id));
    window.addEventListener("wishlistUpdated", handleWishlist);
    return () => window.removeEventListener("wishlistUpdated", handleWishlist);
  }, [id, querySize]);

  const safeImg = (url) => (!url || url.includes('ibb.co')) ? PLACEHOLDER_SVG : url;
  const rawImages = product?.images && product.images.length > 0
    ? product.images
    : (product?.imageURL ? [product.imageURL] : []);
  const imagesList = rawImages.map(safeImg);

  const availableColors = (() => {
    if (!product?.colorsJson) return [];
    try {
      const parsed = JSON.parse(product.colorsJson);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  // ИНТЕРАКТИВНЫЙ СЛАЙДЕР С ЖИВЫМ СВАЙПОМ (ТАЧ И МЫШЬ)
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartXRef = useRef(0);
  const dragStartYRef = useRef(0);
  const isHorizontalSwipeRef = useRef(false);
  const hasMovedRef = useRef(false);

  const handlePrevImage = (e) => {
    e?.stopPropagation();
    playClickSound();
    setActiveImageIndex(prev => prev === 0 ? imagesList.length - 1 : prev - 1);
  };

  const handleNextImage = (e) => {
    e?.stopPropagation();
    playClickSound();
    setActiveImageIndex(prev => prev === imagesList.length - 1 ? 0 : prev + 1);
  };

  const onTouchStartGallery = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    dragStartXRef.current = e.touches[0].clientX;
    dragStartYRef.current = e.touches[0].clientY;
    isHorizontalSwipeRef.current = false;
    hasMovedRef.current = false;
  };

  const onTouchMoveGallery = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const diffX = currentX - dragStartXRef.current;
    const diffY = currentY - dragStartYRef.current;

    // Определяем горизонтальный свайп, чтобы не мешать вертикальному скроллу
    if (!isHorizontalSwipeRef.current && (Math.abs(diffX) > 8 || Math.abs(diffY) > 8)) {
      if (Math.abs(diffX) > Math.abs(diffY)) {
        isHorizontalSwipeRef.current = true;
        setIsDragging(true);
      }
    }

    if (isHorizontalSwipeRef.current) {
      hasMovedRef.current = true;
      // Мягкое натяжение на краях списка (сопротивление резинки, без безумной перемотки)
      let offset = diffX;
      if ((activeImageIndex === 0 && diffX > 0) || (activeImageIndex === imagesList.length - 1 && diffX < 0)) {
        offset = diffX * 0.2;
      }
      setDragOffset(offset);
    }
  };

  const onTouchEndGallery = () => {
    setIsDragging(false);
    const threshold = 35; // комфортный порог срабатывания свайпа

    if (hasMovedRef.current && Math.abs(dragOffset) > threshold) {
      if (dragOffset < -threshold) {
        // Свайп влево -> следующее фото (без перемотки на начало)
        if (activeImageIndex < imagesList.length - 1) {
          playClickSound();
          setActiveImageIndex(prev => prev + 1);
        }
      } else if (dragOffset > threshold) {
        // Свайп вправо -> предыдущее фото (без перемотки на конец)
        if (activeImageIndex > 0) {
          playClickSound();
          setActiveImageIndex(prev => prev - 1);
        }
      }
    }
    setDragOffset(0);
    // Держим флаг 250мс, чтобы синтетический click после свайпа на телефоне не открывал зум
    setTimeout(() => {
      hasMovedRef.current = false;
    }, 250);
  };

  const onMouseDownGallery = (e) => {
    if (e.button !== 0) return;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    isHorizontalSwipeRef.current = true;
    hasMovedRef.current = false;
    setIsDragging(true);
  };

  const onMouseMoveGallery = (e) => {
    if (!isDragging) return;
    const diffX = e.clientX - dragStartXRef.current;
    if (Math.abs(diffX) > 5) {
      hasMovedRef.current = true;
    }
    let offset = diffX;
    if ((activeImageIndex === 0 && diffX > 0) || (activeImageIndex === imagesList.length - 1 && diffX < 0)) {
      offset = diffX * 0.2;
    }
    setDragOffset(offset);
  };

  const onMouseUpGallery = () => {
    if (!isDragging) return;
    onTouchEndGallery();
  };

  // Блокировка скролла страницы при открытом зуме (чтобы фото не улетало вниз)
  useEffect(() => {
    if (lightboxOpen) {
      const origBodyOverflow = document.body.style.overflow;
      const origHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = origBodyOverflow;
        document.documentElement.style.overflow = origHtmlOverflow;
      };
    }
  }, [lightboxOpen]);

  // СВАЙП И ЗАКРЫТИЕ В ЛАЙТБОКСЕ (ПОЛНОЭКРАННЫЙ ЗУМ)
  const lightboxTouchStartX = useRef(0);
  const lightboxTouchStartY = useRef(0);
  const [lightboxDragX, setLightboxDragX] = useState(0);
  const [lightboxDragY, setLightboxDragY] = useState(0);
  const [isLightboxDragging, setIsLightboxDragging] = useState(false);

  const onLightboxTouchStart = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    lightboxTouchStartX.current = e.touches[0].clientX;
    lightboxTouchStartY.current = e.touches[0].clientY;
    setIsLightboxDragging(true);
  };

  const onLightboxTouchMove = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    const dx = e.touches[0].clientX - lightboxTouchStartX.current;
    const dy = e.touches[0].clientY - lightboxTouchStartY.current;

    if (Math.abs(dx) > Math.abs(dy)) {
      setLightboxDragX(dx);
      setLightboxDragY(0);
    } else {
      if (dy > 0) {
        setLightboxDragY(dy * 0.7);
      }
      setLightboxDragX(0);
    }
  };

  const onLightboxTouchEnd = () => {
    setIsLightboxDragging(false);
    if (lightboxDragY > 70) {
      setLightboxOpen(false);
      setLightboxDragY(0);
      setLightboxDragX(0);
      return;
    }
    if (Math.abs(lightboxDragX) > 40) {
      if (lightboxDragX < 0) {
        handleNextImage();
      } else {
        handlePrevImage();
      }
    }
    setLightboxDragX(0);
    setLightboxDragY(0);
  };

  // Переключение фото стрелками клавиатуры и закрытие по Esc
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        setActiveImageIndex(prev => prev === 0 ? Math.max(0, imagesList.length - 1) : prev - 1);
      }
      if (e.key === 'ArrowRight') {
        setActiveImageIndex(prev => prev >= imagesList.length - 1 ? 0 : prev + 1);
      }
      if (e.key === 'Escape' && lightboxOpen) setLightboxOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, imagesList.length]);

  const handleToggleWishlist = () => {
    playClickSound();
    const state = toggleWishlist(id);
    setIsSaved(state);
    triggerToast(state ? t("product_wishlist_added_toast") : t("product_wishlist_removed_toast"));
  };

  const handleSelectSize = (sizeNumber) => {
    playClickSound();
    setSelectedSize(sizeNumber);
    setSizeError(false);
  };

  const addToCart = async (e, redirectToCheckout = false) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!selectedSize) {
      setSizeError(true);
      sizeBlockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      triggerToast(t("product_select_size_warn"));
      return;
    }
    setSizeError(false);
    setAdding(true);
    playAddSound();

    const token = localStorage.getItem("access_token");
    const variantText = selectedColor ? `${selectedSize} / ${selectedColor}` : selectedSize;

    const finishSuccess = () => {
      if (updateCart) updateCart();
      window.dispatchEvent(new Event("cartUpdated"));
      if (redirectToCheckout) {
        navigate("/checkout");
        return;
      }
      triggerToast(`${product?.name} [${variantText}] ${t("product_added_toast")}`, {
        linkText: t("product_to_cart"),
        linkUrl: "/cart"
      });
    };

    const fallbackGuestAdd = () => {
      const res = addToGuestCart(product, selectedSize, 1, selectedColor);
      if (!res.success && res.maxReached) {
        if (redirectToCheckout) {
          navigate("/checkout");
          setAdding(false);
          return;
        }
        triggerToast(`${t("cart_stock_limit_reached")} (${res.maxStock} шт.)`);
        setAdding(false);
        return;
      }
      finishSuccess();
      setAdding(false);
    };

    if (!token) {
      fallbackGuestAdd();
      return;
    }

    try {
      let response = await fetch(`${API_URL}/Cart/add-to-cart`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          productId: parseInt(id, 10),
          quantity: 1,
          size: selectedSize,
          color: selectedColor || ""
        })
      });

      if (response.status === 401) {
        const isRefreshed = await refreshTokens();
        if (isRefreshed) {
          const freshToken = localStorage.getItem("access_token");
          response = await fetch(`${API_URL}/Cart/add-to-cart`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${freshToken}`
            },
            body: JSON.stringify({
              productId: parseInt(id, 10),
              quantity: 1,
              size: selectedSize,
              color: selectedColor || ""
            })
          });
        } else {
          fallbackGuestAdd();
          return;
        }
      }

      if (!response.ok) {
        // Отказ по остатку нельзя обходить гостевой корзиной
        if (response.status === 400) {
          triggerToast(t("cart_stock_limit_reached"));
          return;
        }
        fallbackGuestAdd();
        return;
      }

      finishSuccess();
    } catch (err) {
      fallbackGuestAdd();
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <span className="w-9 h-9 rounded-full border-4 border-stone-200 border-t-stone-900 animate-spin" />
        <p className="text-sm text-stone-500">{loc("Завантажуємо…", "Loading…", "Загружаем…")}</p>
      </div>
    );
  }

  // ЕСЛИ ТОВАР НЕ НАЙДЕН
  if (notFound || !product) {
    return (
      <div className="bg-stone-100 min-h-[75vh] flex flex-col items-center justify-center text-stone-900 px-4 space-y-4 text-center animate-fade-in rounded-xl">
        <span className="text-4xl sm:text-5xl font-bold text-stone-300">{"// 404"}</span>
        <h2 className="text-lg sm:text-xl font-bold text-stone-900">
          {loc("Товар не знайдено", "Product not found", "Товар не найден")}
        </h2>
        <p className="text-xs text-stone-600 max-w-sm ">
          {loc("Можливо, товар було знято з виробництва або архів оновлюється.", "This product may have been archived or removed.", "Возможно, товар был снят с производства или архив обновляется.")}
        </p>
        <button
          onClick={() => navigate('/catalog')}
          className="mt-4 px-6 py-2.5 bg-stone-900 text-white text-xs font-bold hover:bg-stone-700 transition-all cursor-pointer btn-press rounded-xl"
        >
          ← {loc("До каталогу", "Back to catalog", "В каталог")}
        </button>
      </div>
    );
  }

  const soldOut = isSoldOut(product);
  const selectedStock = product.sizes?.find(s => s.size === selectedSize)?.quantity;
  const lowStock = !product.isPreOrder && selectedStock > 0 && selectedStock <= 3;
  const soldOutLabel = loc("Немає в наявності", "Sold out", "Нет в наличии");

  const sizeWord = t("product_size").replace(/:\s*$/, "");
  const CATEGORY_NAMES = {
    Hoodies: ["Худі", "Hoodies", "Худи"], Tops: ["Верх", "Tops", "Верх"], TShirts: ["Футболки", "T-Shirts", "Футболки"],
    Pants: ["Штани та джинси", "Pants & Jeans", "Брюки и джинсы"], Sweatpants: ["Спортивні штани", "Sweatpants", "Спортивные штаны"],
    Shorts: ["Шорти", "Shorts", "Шорты"], Sweaters: ["Світшоти та светри", "Sweaters & Knits", "Свитшоты и свитера"],
    Outerwear: ["Верхній одяг", "Outerwear", "Верхняя одежда"], Headwear: ["Головні убори", "Headwear", "Головные уборы"],
    Accessories: ["Аксесуари", "Accessories", "Аксессуары"]
  };
  const categoryLabel = CATEGORY_NAMES[product.category] ? loc(...CATEGORY_NAMES[product.category]) : product.category;
  const hasDiscount = Number(product.oldPrice) > Number(product.price);
  const discount = hasDiscount ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100) : 0;
  const isNewItem = product.isNew && (!product.newUntil || new Date(product.newUntil).getTime() > Date.now());
  const genderLabel = product.gender === 'Men' ? t("gender_men") : product.gender === 'Women' ? t("gender_women") : t("gender_unisex");
  const sizesList = sortSizesDesc(product.sizes?.length ? product.sizes : [{ size: "ONE SIZE", quantity: 10 }]);

  const iconButton = "w-11 h-11 shrink-0 flex items-center justify-center rounded-full border border-stone-300 text-stone-800 hover:border-stone-900 cursor-pointer btn-press";
  const galleryArrow = "hidden sm:flex absolute top-1/2 -translate-y-1/2 w-11 h-11 items-center justify-center rounded-full bg-black/45 backdrop-blur-sm text-[#fff] hover:bg-black/75 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity z-10 cursor-pointer btn-press";

  const details = [
    {
      key: 'about',
      title: loc("Опис", "Description", "Описание"),
      open: true,
      body: <p className="whitespace-pre-line break-words">{product.description}</p>
    },
    {
      key: 'fabric',
      title: loc("Склад і крій", "Fabric and fit", "Состав и крой"),
      body: (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
          <dt className="text-stone-500">{t("product_silhouette")}</dt>
          <dd className="font-semibold text-stone-900 break-words">{product.silhouette || "OVERSIZED"}</dd>
          <dt className="text-stone-500">{t("product_fabric")}</dt>
          <dd className="font-semibold text-stone-900 break-words">{product.fabric || t("product_fabric_default")}</dd>
        </dl>
      )
    },
    {
      key: 'delivery',
      title: loc("Доставка та оплата", "Delivery and payment", "Доставка и оплата"),
      body: product.isPreOrder ? (
        <p>
          {loc(
            'Поставка під замовлення (бронювання позиції). Термін відправки: 10–14 робочих днів. Для оформлення діє 100% повна оплата або передплата 50% (залишок сплачується при отриманні на пошті).',
            'On-demand supply (item reservation). Dispatch timeframe: 10–14 business days. Requires 100% full payment or a 50% deposit (remaining balance is settled upon delivery).',
            'Поставка под заказ (бронирование позиции). Срок отправки: 10–14 рабочих дней. Действует 100% полная оплата или предоплата 50% (остаток оплачивается при получении на почте).'
          )}
        </p>
      ) : (
        <ul className="space-y-1.5">
          <li>{loc(`Безкоштовна доставка по Україні від ${formatPrice(2000)} при оплаті онлайн.`, `Free shipping in Ukraine from ${formatPrice(2000)} when paid online.`, `Бесплатная доставка по Украине от ${formatPrice(2000)} при оплате онлайн.`)}</li>
          <li>{loc("Онлайн-оплата через WayForPay: Visa, Mastercard, Apple Pay, Google Pay.", "Online payment via WayForPay: Visa, Mastercard, Apple Pay, Google Pay.", "Онлайн-оплата через WayForPay: Visa, Mastercard, Apple Pay, Google Pay.")}</li>
          <li>{loc(`Оплата при отриманні з передплатою ${formatPrice(150)}.`, `Cash on delivery with a ${formatPrice(150)} deposit.`, `Оплата при получении с предоплатой ${formatPrice(150)}.`)}</li>
        </ul>
      )
    },
    {
      key: 'returns',
      title: loc("Обмін і повернення", "Exchange and returns", "Обмен и возврат"),
      body: <p>{loc('Можливість повернення та обміну протягом 14 днів після отримання.', '14-day return and exchange policy after delivery.', 'Возможность возврата и обмена в течение 14 дней после получения.')}</p>
    }
  ];

  return (
    <div className="bg-stone-50 text-stone-800 min-h-screen py-4 sm:py-8 px-4 sm:px-6 lg:px-8 overflow-x-clip max-w-full">
      <nav className="max-w-6xl mx-auto mb-4 flex items-center gap-2 text-[13px] text-stone-500 min-w-0">
        <Link to="/catalog" className="hover:text-stone-900 transition-colors">{loc("Каталог", "Catalog", "Каталог")}</Link>
        {product.category && (
          <>
            <span>/</span>
            <Link to={`/catalog?category=${encodeURIComponent(product.category)}`} className="hover:text-stone-900 transition-colors">{categoryLabel}</Link>
          </>
        )}
        <span>/</span>
        <span className="truncate text-stone-800">{product.name}</span>
      </nav>

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-6 lg:gap-14 items-start">

        {/* ГАЛЕРЕЯ: на компьютере миниатюры слева, фото стоит на месте при прокрутке */}
        <div className="flex flex-col-reverse lg:flex-row lg:justify-end gap-3 min-w-0 lg:sticky lg:top-[108px]">
          {imagesList.length > 1 && (
            <div className="hidden sm:flex lg:flex-col gap-2 overflow-auto no-scrollbar lg:max-h-[calc(100vh-140px)] shrink-0">
              {imagesList.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`${t("product_photo")} ${idx + 1}`}
                  aria-pressed={idx === activeImageIndex}
                  className={`w-16 aspect-[3/4] shrink-0 overflow-hidden rounded-xl bg-stone-100 border-2 cursor-pointer transition ${idx === activeImageIndex ? 'border-stone-900' : 'border-transparent opacity-60 hover:opacity-100'}`}
                >
                  <img src={img} alt="" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}

          <div
            onTouchStart={onTouchStartGallery}
            onTouchMove={onTouchMoveGallery}
            onTouchEnd={onTouchEndGallery}
            onMouseDown={onMouseDownGallery}
            onMouseMove={onMouseMoveGallery}
            onMouseUp={onMouseUpGallery}
            onMouseLeave={onMouseUpGallery}
            style={{ touchAction: 'pan-y' }}
            className={`group relative w-full mx-auto lg:mx-0 max-w-[520px] lg:max-w-[min(560px,calc((100vh-140px)*0.75))] aspect-[3/4] overflow-hidden rounded-3xl bg-stone-100 select-none ${isDragging ? 'cursor-grabbing' : ''}`}
          >
            <div className="absolute top-3 left-3 z-20 flex flex-col gap-1.5 items-start text-xs font-bold pointer-events-none">
              {hasDiscount && <span className="px-3 py-1 rounded-full bg-red-600 text-[#fff]">-{discount}%</span>}
              {isNewItem && <span className="px-3 py-1 rounded-full bg-[#fff] text-[#1c1917]">{loc('Нове', 'New', 'Новое')}</span>}
              {product.isPreOrder && <span className="px-3 py-1 rounded-full bg-amber-300 text-[#1c1917]">{loc('Передзамовлення', 'Pre-order', 'Предзаказ')}</span>}
            </div>

            <div
              className="flex h-full w-full will-change-transform"
              style={{
                transform: `translateX(calc(-${activeImageIndex * 100}% + ${dragOffset}px))`,
                transition: isDragging ? 'none' : 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)'
              }}
            >
              {imagesList.map((img, idx) => (
                <div
                  key={idx}
                  onClick={(e) => {
                    if (hasMovedRef.current) {
                      e.stopPropagation();
                      return;
                    }
                    setLightboxDragX(0);
                    setLightboxDragY(0);
                    setIsLightboxDragging(false);
                    setLightboxOpen(true);
                  }}
                  className="w-full h-full shrink-0 cursor-zoom-in"
                >
                  <img
                    src={img}
                    alt={`${product.name} ${idx + 1}`}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = PLACEHOLDER_SVG;
                    }}
                    className="w-full h-full object-contain pointer-events-none"
                    draggable="false"
                  />
                </div>
              ))}
            </div>

            {imagesList.length > 1 && (
              <>
                <button type="button" onClick={handlePrevImage} className={`${galleryArrow} left-3`} aria-label={loc("Попереднє фото", "Previous photo", "Предыдущее фото")}>
                  <ChevronLeftIcon className="w-5 h-5" />
                </button>
                <button type="button" onClick={handleNextImage} className={`${galleryArrow} right-3`} aria-label={loc("Наступне фото", "Next photo", "Следующее фото")}>
                  <ChevronRightIcon className="w-5 h-5" />
                </button>
              </>
            )}

            <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-[#fff] pointer-events-none">
              {imagesList.length > 1 && <span>{activeImageIndex + 1} / {imagesList.length}</span>}
              <ArrowsPointingOutIcon className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* ИНФОРМАЦИЯ И ПОКУПКА */}
        <div className="w-full min-w-0 max-w-[520px] mx-auto lg:mx-0 space-y-6">
          <div>
            <p className="text-xs font-semibold text-stone-500">{[categoryLabel, genderLabel].filter(Boolean).join(' · ')}</p>
            <div className="mt-1 flex items-start gap-3">
              <h1 className="poster flex-1 min-w-0 text-4xl sm:text-6xl text-stone-900 break-words">{product.name}</h1>
              <button type="button" onClick={handleToggleWishlist} className={iconButton} aria-pressed={isSaved} aria-label={isSaved ? t("product_wishlist_saved") : t("product_wishlist_add")}>
                {isSaved ? <HeartIconSolid className="w-5 h-5 text-red-500 animate-pop" /> : <HeartIcon className="w-5 h-5" />}
              </button>
              <button type="button" onClick={handleShare} className={iconButton} aria-label={loc("Поділитися товаром", "Share product", "Поделиться товаром")}>
                <ShareIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 flex items-baseline flex-wrap gap-x-3 gap-y-1">
              <span className={`text-3xl font-black whitespace-nowrap ${hasDiscount ? 'text-red-700' : 'text-stone-900'}`}>{formatPrice(product.price)}</span>
              {hasDiscount && <span className="text-lg text-stone-500 line-through">{formatPrice(product.oldPrice)}</span>}
              {hasDiscount && (
                <span className="text-xs font-bold text-emerald-700">
                  {loc('Ви заощаджуєте', 'You save', 'Вы экономите')} {formatPrice(product.oldPrice - product.price)}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-stone-500">{t("product_taxes_included")}</p>
          </div>

          {availableColors.length > 0 && (
            <div>
              <p className="mb-2 text-sm text-stone-600">{t("product_color")}: <strong className="text-stone-900">{selectedColor}</strong></p>
              <div className="flex flex-wrap gap-2">
                {availableColors.map((c, idx) => {
                  const colorName = typeof c === 'string' ? c : c.name;
                  const colorHex = typeof c === 'object' && c.hex ? c.hex : null;
                  const isColorSel = selectedColor === colorName;
                  return (
                    <button
                      key={idx}
                      type="button"
                      aria-pressed={isColorSel}
                      onClick={() => {
                        playClickSound();
                        setSelectedColor(colorName);
                        if (typeof c === 'object' && c.imageUrl) {
                          const imgIdx = imagesList.indexOf(c.imageUrl);
                          if (imgIdx > -1) setActiveImageIndex(imgIdx);
                        }
                      }}
                      className={`flex items-center gap-2 rounded-full border-2 pl-2 pr-4 py-1.5 text-xs font-bold cursor-pointer btn-press ${isColorSel ? 'border-stone-900 text-stone-900' : 'border-stone-200 text-stone-600 hover:border-stone-400'}`}
                    >
                      <span className="w-5 h-5 rounded-full border border-stone-300 bg-stone-200" style={colorHex ? { backgroundColor: colorHex } : undefined} />
                      {colorName}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div ref={sizeBlockRef}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className={`text-sm ${sizeError ? 'font-bold text-red-700' : 'text-stone-600'}`}>
                {sizeError ? t("product_select_size_error").replace('← ', '') : <>{sizeWord}: <strong className="text-stone-900">{selectedSize || '—'}</strong></>}
              </p>
              <button type="button" onClick={() => setShowSizeGuide(true)} className="text-[13px] text-stone-600 underline underline-offset-4 hover:text-stone-900 cursor-pointer">
                {t("product_size_guide")}
              </button>
            </div>

            <div className={`grid grid-cols-4 gap-2 rounded-2xl ${sizeError ? 'ring-2 ring-red-500 p-1' : ''}`}>
              {sizesList.map((sizeObj) => {
                const sz = sizeObj.size;
                const isAvailable = product.isPreOrder || (sizeObj.quantity || 0) > 0;
                const isSelected = selectedSize === sz;
                const few = !product.isPreOrder && sizeObj.quantity > 0 && sizeObj.quantity <= 3;
                return (
                  <button
                    key={sz}
                    type="button"
                    disabled={!isAvailable}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectSize(sz)}
                    className={`relative h-12 rounded-xl border text-sm font-bold cursor-pointer btn-press transition-colors ${sizesList.length === 1 ? 'col-span-2' : ''} ${!isAvailable
                      ? 'border-stone-200 text-stone-400 line-through !cursor-not-allowed'
                      : isSelected ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 text-stone-800 hover:border-stone-900'}`}
                  >
                    {sz}
                    {few && <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-500" />}
                  </button>
                );
              })}
            </div>

            {!product.isPreOrder && (
              <NotifyStock
                key={product.id}
                productId={product.id}
                sizes={sizesList.filter((s) => (s.quantity || 0) <= 0).map((s) => s.size)}
              />
            )}

            {lowStock && (
              <p className="mt-2 text-xs font-bold text-amber-700">
                {loc(`Залишилось лише ${selectedStock} шт.`, `Only ${selectedStock} left`, `Осталось всего ${selectedStock} шт.`)}
              </p>
            )}
          </div>

          <div ref={buyButtonsRef} className="space-y-2">
            <button
              type="button"
              disabled={adding || soldOut}
              onClick={(e) => addToCart(e, false)}
              className="w-full rounded-full bg-stone-900 text-white py-4 text-sm font-bold disabled:opacity-50 cursor-pointer btn-press"
            >
              {soldOut ? soldOutLabel : adding ? t("product_adding") : `${t("product_add_to_cart")} · ${formatPrice(product.price)}`}
            </button>
            <button
              type="button"
              disabled={adding || soldOut}
              onClick={(e) => addToCart(e, true)}
              className="w-full rounded-full border border-stone-300 text-stone-900 py-4 text-sm font-bold hover:border-stone-900 disabled:opacity-50 cursor-pointer btn-press"
            >
              {loc("Купити зараз", "Buy now", "Купить сейчас")}
            </button>
            {!soldOut && (
              <p className="flex items-center justify-center gap-2 pt-1 text-xs text-stone-600">
                {product.isPreOrder
                  ? <><ClockIcon className="w-4 h-4 text-amber-700" />{loc('Передзамовлення: відправка за 10–14 робочих днів', 'Pre-order: ships in 10–14 business days', 'Предзаказ: отправка за 10–14 рабочих дней')}</>
                  : <><span className="w-2 h-2 rounded-full bg-emerald-500" />{loc("В наявності, відправка в день замовлення", "In stock, ships the day you order", "В наличии, отправка в день заказа")}</>}
              </p>
            )}
          </div>

          <TrustBadges className="grid-cols-2 rounded-2xl bg-stone-100 p-4" />

          <div className="divide-y divide-stone-200 border-y border-stone-200">
            {details.map((section) => (
              <details key={`${product.id}-${section.key}`} open={section.open} className="group/acc">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-sm font-bold text-stone-900 [&::-webkit-details-marker]:hidden">
                  {section.title}
                  <ChevronDownIcon className="w-4 h-4 transition-transform group-open/acc:rotate-180" />
                </summary>
                <div className="pb-4 text-sm leading-relaxed text-stone-600">{section.body}</div>
              </details>
            ))}
          </div>
        </div>
      </div>

      <Reviews productId={product.id} />

      <RelatedProducts product={product} />

      <StickyBuyBar
        key={product.id}
        anchorRef={buyButtonsRef}
        price={formatPrice(product.price)}
        note={selectedSize ? `${sizeWord} ${selectedSize}` : t("product_select_size")}
        label={soldOut ? soldOutLabel : adding ? t("product_adding") : t("product_add_to_cart")}
        disabled={adding || soldOut}
        onClick={(e) => addToCart(e, false)}
      />

      {/* ПОЛНОЭКРАННЫЙ ПРОСМОТР ФОТО (LIGHTBOX) С ЖИВЫМ СВАЙПОМ И ЗАКРЫТИЕМ ВНИЗ */}
      {lightboxOpen && createPortal(
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 bg-white backdrop-blur-md select-none"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100dvh',
            zIndex: 999999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            touchAction: 'none',
            padding: '12px'
          }}
        >
          {/* Фиксированная кнопка закрытия */}
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            style={{ position: 'fixed', top: '16px', right: '16px', zIndex: 1000000 }}
            className="bg-white border border-stone-200 text-stone-900 px-3.5 py-2 text-xs hover:border-stone-900 transition-colors cursor-pointer flex items-center gap-1.5 btn-press rounded-xl"
          >
            <XMarkIcon className="w-4 h-4" />
            <span>{t("product_close")}</span>
          </button>

          {/* Индикатор текущего кадра */}
          <div
            style={{ position: 'fixed', top: '16px', left: '16px', zIndex: 1000000, pointerEvents: 'none' }}
          >
            <span className="bg-white px-3 py-1.5 border border-stone-200 text-[13px] text-stone-700 rounded-xl ">
              {activeImageIndex + 1} / {imagesList.length || 1}
            </span>
          </div>

          {/* Контейнер изображения: строго центрирован, не улетает вниз */}
          <div
            className="relative flex items-center justify-center max-w-4xl max-h-[82dvh] w-full"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={onLightboxTouchStart}
            onTouchMove={onLightboxTouchMove}
            onTouchEnd={onLightboxTouchEnd}
            style={{
              transform: `translate(${lightboxDragX}px, ${lightboxDragY}px)`,
              transition: isLightboxDragging ? 'none' : 'transform 0.25s ease-out',
              opacity: lightboxDragY > 0 ? Math.max(0.2, 1 - lightboxDragY / 250) : 1,
              touchAction: 'none'
            }}
          >
            <img
              key={`lightbox-${activeImageIndex}`}
              src={imagesList[activeImageIndex] || safeImg(product?.imageURL)}
              alt="High-Res Inspection"
              className="max-w-[92vw] max-h-[80dvh] object-contain rounded-xl border border-stone-200 pointer-events-none select-none"
              draggable="false"
            />
          </div>

          {/* Стрелки переключения для ПК */}
          {imagesList.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrevImage}
                style={{ position: 'fixed', left: '16px', top: '50%', transform: 'translateY(-50%)', zIndex: 1000000 }}
                className="hidden sm:flex w-10 h-10 bg-white border border-stone-200 text-stone-900 items-center justify-center text-lg hover:border-stone-900 transition-colors cursor-pointer btn-press"
                aria-label="Previous image"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={handleNextImage}
                style={{ position: 'fixed', right: '16px', top: '50%', transform: 'translateY(-50%)', zIndex: 1000000 }}
                className="hidden sm:flex w-10 h-10 bg-white border border-stone-200 text-stone-900 items-center justify-center text-lg hover:border-stone-900 transition-colors cursor-pointer btn-press"
                aria-label="Next image"
              >
                ›
              </button>
            </>
          )}

          {/* Подсказка для мобильных телефонов */}
          <div
            style={{ position: 'fixed', bottom: '16px', left: 0, right: 0, zIndex: 1000000, pointerEvents: 'none' }}
            className="flex justify-center sm:hidden"
          >
            <span className="text-xs text-stone-500 bg-black/50 px-2.5 py-1 border border-stone-200 rounded-xl">
              {loc("← Свайп для зміни • Вниз для закриття ↓", "← Swipe to change • Down to close ↓", "← Свайп для смены • Вниз для закрытия ↓")}
            </span>
          </div>
        </div>,
        document.body
      )}

      {/* ТАБЛИЦА РАЗМЕРОВ (SIZE GUIDE) */}
      {showSizeGuide && (() => {
        let customChart = null;
        if (product?.sizeChartJson) {
          try {
            customChart = typeof product.sizeChartJson === 'string'
              ? JSON.parse(product.sizeChartJson)
              : product.sizeChartJson;
          } catch (e) {
            console.error("Error parsing sizeChartJson", e);
          }
        }

        const categoryKey = product?.category?.toLowerCase() || 'tops';
        const isPants = categoryKey === 'pants' || categoryKey.includes('брюк') || categoryKey.includes('джинс');
        const isOuter = categoryKey === 'outerwear' || categoryKey.includes('курт') || categoryKey.includes('пальт');

        // Локализованные заголовки колонок
        const getHeaders = () => {
          if (lang === 'ua') {
            if (isPants) return ["Розмір", "Талія", "Стегна", "Довжина", "Ширина низу"];
            if (isOuter) return ["Розмір", "Обхват грудей", "Довжина куртки", "Плечі", "Рукав"];
            return ["Розмір", "Обхват грудей", "Довжина", "Плечі", "Зріст"];
          }
          if (lang === 'ru') {
            if (isPants) return ["Размер", "Талия", "Бедра", "Длина", "Ширина низа"];
            if (isOuter) return ["Размер", "Обхват груди", "Длина куртки", "Плечи", "Рукав"];
            return ["Размер", "Обхват груди", "Длина", "Плечи", "Рост"];
          }
          if (isPants) return ["Size", "Waist", "Hips", "Length", "Leg Opening"];
          if (isOuter) return ["Size", "Chest", "Jacket Length", "Shoulders", "Sleeve"];
          return ["Size", "Chest", "Length", "Shoulders", "Height"];
        };

        const headers = getHeaders();

        return createPortal(
          <div
            onClick={() => setShowSizeGuide(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-md flex items-center justify-center z-[999] p-4 animate-fade-in "
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-stone-200 rounded-xl p-6 sm:p-8 max-w-xl w-full text-stone-700 space-y-5"
            >
              <div className="flex justify-between items-center border-b border-stone-200 pb-3">
                <div>
                  <span className="text-xs text-stone-500 block ">
                    {customChart?.title || product?.category}
                  </span>
                  <h3 className="text-base font-bold text-stone-900 mt-1">
                    {t("product_size_chart_title")}
                  </h3>
                </div>
                <button
                  onClick={() => setShowSizeGuide(false)}
                  className="text-stone-500 hover:text-stone-900 text-xs px-3 py-1.5 rounded-xl border border-stone-200 hover:border-stone-400 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <XMarkIcon className="w-4 h-4" />
                  <span>{t("product_close")}</span>
                </button>
              </div>

              {/* Если для товара задана кастомная таблица */}
              {customChart && customChart.columns && customChart.rows ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border border-stone-200 rounded-xl">
                    <thead>
                      <tr className="bg-stone-100 text-stone-700 border-b border-stone-200 text-[13px] ">
                        <th className="p-3">{headers[0]}</th>
                        {customChart.columns.map((col, idx) => (
                          <th key={idx} className="p-3">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200 text-xs">
                      {Object.entries(customChart.rows).map(([sz, vals]) => (
                        <tr key={sz} className="hover:bg-stone-100/60">
                          <td className="p-3 font-bold text-stone-900 ">{sz}</td>
                          {customChart.columns.map((col, cIdx) => (
                            <td key={cIdx} className="p-3 text-stone-700">
                              {vals && vals[col] ? (vals[col].toString().includes('см') ? vals[col] : `${vals[col]} см`) : '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : isPants ? (
                /* Дефолтная таблица для БРЮК */
                <table className="w-full text-left text-xs border border-stone-200 rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 border-b border-stone-200 text-[13px] ">
                      {headers.map((h, idx) => (
                        <th key={idx} className="p-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-xs">
                    <tr><td className="p-3 font-bold text-stone-900">S (30)</td><td className="p-3">76-80 см</td><td className="p-3">102 см</td><td className="p-3">106 см</td><td className="p-3 text-stone-600">24 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">M (32)</td><td className="p-3">81-85 см</td><td className="p-3">106 см</td><td className="p-3">108 см</td><td className="p-3 text-stone-600">25 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">L (34)</td><td className="p-3">86-90 см</td><td className="p-3">110 см</td><td className="p-3">110 см</td><td className="p-3 text-stone-600">26 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">XL (36)</td><td className="p-3">91-96 см</td><td className="p-3">116 см</td><td className="p-3">112 см</td><td className="p-3 text-stone-600">27 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">XXL (38)</td><td className="p-3">97-102 см</td><td className="p-3">122 см</td><td className="p-3">114 см</td><td className="p-3 text-stone-600">28 см</td></tr>
                  </tbody>
                </table>
              ) : isOuter ? (
                /* Дефолтная таблица для ВЕРХНЕЙ ОДЕЖДЫ */
                <table className="w-full text-left text-xs border border-stone-200 rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 border-b border-stone-200 text-[13px] ">
                      {headers.map((h, idx) => (
                        <th key={idx} className="p-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-xs">
                    <tr><td className="p-3 font-bold text-stone-900">S</td><td className="p-3">120 см</td><td className="p-3">68 см</td><td className="p-3">56 см</td><td className="p-3">64 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">M</td><td className="p-3">126 см</td><td className="p-3">70 см</td><td className="p-3">58 см</td><td className="p-3">66 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">L</td><td className="p-3">132 см</td><td className="p-3">72 см</td><td className="p-3">60 см</td><td className="p-3">68 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">XL</td><td className="p-3">138 см</td><td className="p-3">74 см</td><td className="p-3">62 см</td><td className="p-3">70 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">XXL</td><td className="p-3">144 см</td><td className="p-3">76 см</td><td className="p-3">64 см</td><td className="p-3">72 см</td></tr>
                  </tbody>
                </table>
              ) : (
                /* Дефолтная таблица для ФУТБОЛОК / ХУДИ */
                <table className="w-full text-left text-xs border border-stone-200 rounded-xl overflow-hidden">
                  <thead>
                    <tr className="bg-stone-100 text-stone-700 border-b border-stone-200 text-[13px] ">
                      {headers.map((h, idx) => (
                        <th key={idx} className="p-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 text-xs">
                    <tr><td className="p-3 font-bold text-stone-900">S</td><td className="p-3">112 см</td><td className="p-3">71 см</td><td className="p-3">54 см</td><td className="p-3 text-stone-500">165-175 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">M</td><td className="p-3">118 см</td><td className="p-3">73 см</td><td className="p-3">56 см</td><td className="p-3 text-stone-500">175-182 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">L</td><td className="p-3">124 см</td><td className="p-3">75 см</td><td className="p-3">58 см</td><td className="p-3 text-stone-500">180-188 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">XL</td><td className="p-3">130 см</td><td className="p-3">77 см</td><td className="p-3">60 см</td><td className="p-3 text-stone-500">185-195 см</td></tr>
                    <tr><td className="p-3 font-bold text-stone-900">XXL</td><td className="p-3">136 см</td><td className="p-3">79 см</td><td className="p-3">62 см</td><td className="p-3 text-stone-500">190+ см</td></tr>
                  </tbody>
                </table>
              )}

              <p className="text-[13px] text-stone-500 leading-relaxed pt-2 border-t border-stone-200">
                {t("product_size_chart_note")}
              </p>
            </div>
          </div>,
          document.body
        );
      })()}

      {/* МОДАЛКА "Поделиться товаром" */}
      {showShareModal && createPortal(
        <div
          onClick={() => setShowShareModal(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in "
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-stone-200 w-full max-w-md p-6 space-y-5 relative animate-scale-in text-stone-800 rounded-xl"
          >
            {/* Закрыть */}
            <button
              onClick={() => setShowShareModal(false)}
              className="absolute top-4 right-4 w-7 h-7 bg-stone-100 border border-stone-200 text-stone-600 hover:text-stone-900 flex items-center justify-center text-sm cursor-pointer"
            >
              <XMarkIcon className="w-4 h-4" />
            </button>

            {/* Заголовок */}
            <div>
              <span className="text-xs text-stone-600 font-bold block mb-1">
                {"// Share archive item"}
              </span>
              <h3 className="text-base font-extrabold text-stone-900">
                {loc('Поділитися товаром', 'Share product', 'Поделиться товаром')}
              </h3>
            </div>

            {/* Превью товара */}
            {product && (
              <div className="flex items-center gap-3 p-3 bg-stone-100 border border-stone-200 rounded-xl">
                <img
                  src={imagesList[0] || product.imageURL}
                  alt={product.name}
                  className="w-14 h-16 object-contain bg-white border border-stone-200"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-stone-900 truncate">{product.name}</p>
                  <p className="text-xs text-stone-700 mt-0.5">{formatPrice(product.price)}</p>
                  {product.isPreOrder && (
                    <span className="text-xs text-stone-600 font-bold block mt-0.5">
                      {loc('Передзамовлення', 'Pre-order', 'Предзаказ')}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Скопировать ссылку */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-600 block">
                {loc('Пряме посилання на товар', 'Direct product link', 'Прямая ссылка на товар')}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={window.location.href}
                  className="flex-1 bg-white border border-stone-200 text-stone-700 px-3 py-2 text-xs select-all outline-none rounded-xl"
                />
                <button
                  type="button"
                  onClick={async () => {
                    playClickSound();
                    try {
                      await navigator.clipboard.writeText(window.location.href);
                      setCopiedLink(true);
                      triggerToast(loc("Скопійовано", "Copied", "Скопировано"));
                      setTimeout(() => setCopiedLink(false), 2500);
                    } catch (e) {
                      console.warn(e);
                    }
                  }}
                  className={`px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer border btn-press ${copiedLink
                    ? 'bg-emerald-500 text-[#1c1917] border-emerald-400 font-bold'
                    : 'bg-stone-900 text-white border-stone-900 hover:bg-stone-700'
                    }`}
                >
                  {copiedLink ? <CheckIcon className="w-4 h-4" /> : loc("Копія", "Copy", "Копия")}
                </button>
              </div>
            </div>

            {/* Быстрые мессенджеры */}
            <div className="space-y-2 pt-2 border-t border-stone-200">
              <span className="text-xs font-bold text-stone-600 block">
                {loc('Надіслати у месенджери', 'Share to messengers', 'Отправить в мессенджеры')}
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs font-bold ">
                {/* Telegram */}
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent((product?.name || 'ERASERHEAD') + ' — ' + formatPrice(product?.price || 0))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={playClickSound}
                  className="flex items-center justify-center gap-2 p-2.5 bg-stone-100 border border-stone-200 hover:border-sky-400 hover:text-sky-700 text-stone-800 transition-colors btn-press rounded-xl"
                >
                  Telegram
                </a>

                {/* WhatsApp */}
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent((product?.name || 'ERASERHEAD') + ' — ' + window.location.href)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={playClickSound}
                  className="flex items-center justify-center gap-2 p-2.5 bg-stone-100 border border-stone-200 hover:border-emerald-400 hover:text-emerald-700 text-stone-800 transition-colors btn-press rounded-xl"
                >
                  WhatsApp
                </a>

                {/* Viber */}
                <a
                  href={`viber://forward?text=${encodeURIComponent((product?.name || 'ERASERHEAD') + ' ' + window.location.href)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={playClickSound}
                  className="flex items-center justify-center gap-2 p-2.5 bg-stone-100 border border-stone-200 hover:border-purple-400 hover:text-purple-700 text-stone-800 transition-colors btn-press rounded-xl"
                >
                  Viber
                </a>

                {/* Twitter / X */}
                <a
                  href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent((product?.name || 'ERASERHEAD') + ' // ERASERHEAD ARCHIVE')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={playClickSound}
                  className="flex items-center justify-center gap-2 p-2.5 bg-stone-100 border border-stone-200 hover:border-stone-900 hover:text-stone-900 text-stone-800 transition-colors btn-press rounded-xl"
                >
                  <span>𝕏</span> Twitter
                </a>
              </div>
            </div>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="text-[13px] text-stone-500 hover:text-stone-700 cursor-pointer"
              >
                {loc('Закрити вікно', 'Close window', 'Закрыть окно')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
}
