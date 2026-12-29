import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import Slider from '@mui/material/Slider';
import { AdjustmentsHorizontalIcon, HeartIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import ProductCard from '../components/ProductCard';
import SortMenu from '../components/SortMenu';
import { refreshTokens } from '../api';
import { getWishlist } from '../wishlistManager';
import { playClickSound } from '../soundEffects';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { API_URL } from '../config';

export const isProductMatchingCategory = (product, catKey) => {
  if (!catKey || catKey === "All") return true;
  const catLower = catKey.toLowerCase();
  const pCatLower = (product.category || "").toLowerCase();
  const pName = (product.name || "").toLowerCase();

  if (catLower === "hoodies") {
    return pCatLower === "hoodies" || /hoodie|худи|худі|zip|зип|зіп/i.test(pName);
  } else if (catLower === "tshirts") {
    return pCatLower === "tshirts" || (pCatLower === "tops" && !/hoodie|худи|худі|sweater|свитер|светр|knit/i.test(pName)) || /tee|t-shirt|футболк|топ|майк/i.test(pName);
  } else if (catLower === "sweatpants") {
    return pCatLower === "sweatpants" || /sport|track|sweatpant|спортивн|джоггер|jogger/i.test(pName);
  } else if (catLower === "shorts") {
    return pCatLower === "shorts" || /short|шорт/i.test(pName);
  } else if (catLower === "pants") {
    return pCatLower === "pants" || /jean|denim|pant|джинс|брюк|штани|штаны|flare|baggy|cargo/i.test(pName);
  } else if (catLower === "sweaters") {
    return pCatLower === "sweaters" || /sweater|knit|свитшот|світшот|свитер|светр|джемпер|cardigan/i.test(pName);
  } else if (catLower === "winterjackets") {
    return pCatLower === "winterjackets" || /winter|пуховик|пух|coat|зимн|зимов|parka|пальто/i.test(pName);
  } else if (catLower === "midseasonjackets") {
    return pCatLower === "midseasonjackets" || (pCatLower === "outerwear" && !/windbreaker|ветровк|вітровк|anorak/i.test(pName)) || /jacket|куртк|демисезон|демісезон|leather vest|bomber|бомбер/i.test(pName);
  } else if (catLower === "windbreakers") {
    return pCatLower === "windbreakers" || /windbreaker|ветровк|вітровк|анорак|anorak/i.test(pName);
  } else if (catLower === "headwear") {
    return pCatLower === "headwear" || pCatLower === "hats" || /hat|cap|beanie|шапка|ушанка|балаклава|кепка|панама|headwear/i.test(pName);
  } else if (catLower === "accessories") {
    return pCatLower === "accessories" || /belt|bag(?!gy)|chain|ring|choker|mask|gaiter|scarf|glove|ремень|сумк|цепь|кольцо|чокер|маска|перчатк/i.test(pName);
  }
  return pCatLower === catLower;
};

export const isProductNew = (product) => {
  if (!product || !product.isNew) return false;
  if (!product.newUntil) return true;
  return new Date(product.newUntil).getTime() > Date.now();
};

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'ONE SIZE'];
const sizeRank = (name) => (SIZE_ORDER.includes(name) ? SIZE_ORDER.indexOf(name) : SIZE_ORDER.length - 1.5);

export default function Catalog() {
  const { formatPrice } = useCurrency();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCategory = searchParams.get("category");
  const urlGender = searchParams.get("gender");

  const [price, setPrice] = useState(null);   // null — цена не ограничена
  const [sizes, setSizes] = useState([]);
  const [category, setCategory] = useState(urlCategory || "All");
  const [gender, setGender] = useState(urlGender || "All");
  const [searchQuery, setSearchQuery] = useState("");
  const [minOfMax, setMinOfMax] = useState(0);
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [wishlistState, setWishlistState] = useState(getWishlist());
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);

  // Умная пагинация (порционная подгрузка)
  const BATCH_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const loadMoreRef = React.useRef(null);

  useEffect(() => {
    const qCategory = searchParams.get("category");
    const qGender = searchParams.get("gender");
    if (qCategory) setCategory(qCategory);
    if (qGender) setGender(qGender);
  }, [searchParams]);

  const activeFiltersCount =
    (gender !== "All" && gender !== "" ? 1 : 0) +
    (category !== "All" && category !== "" ? 1 : 0) +
    (sizes.length > 0 ? 1 : 0) +
    (searchQuery.trim() !== "" ? 1 : 0) +
    (price ? 1 : 0) +
    (showSavedOnly ? 1 : 0);

  const handleResetFilters = () => {
    playClickSound();
    setSearchQuery('');
    setCategory('All');
    setGender('All');
    setSizes([]);
    setPrice(null);
    setMinOfMax(0);
    setShowSavedOnly(false);
    setSearchParams({});
  };

  const dispatch = useDispatch();
  const { products, loading } = useSelector(state => state.products);
  const { t, loc } = useTranslation();

  useEffect(() => {
    const cat = searchParams.get("category");
    if (cat) {
      setCategory(cat);
    } else {
      setCategory("All");
    }
  }, [searchParams]);

  useEffect(() => {
    const getProducts = async () => {
      dispatch({ type: "FETCH_PRODUCTS_LOADING" });
      try {
        let response = await fetch(`${API_URL}/Product/GetProducts`);
        if (!response.ok && response.status === 401) {
          const isRefreshed = await refreshTokens();
          if (isRefreshed) {
            response = await fetch(`${API_URL}/Product/GetProducts`);
          }
        }

        if (!response.ok) {
          throw new Error("FETCH_FAILED");
        }

        const data = await response.json();
        dispatch({ type: "SET_PRODUCTS", payload: data });
      } catch (err) {
        console.error("Fetch_products_failed:", err);
      }
    };

    if (products.length === 0) {
      getProducts();
    }

    const handleWishlistUpdate = () => setWishlistState(getWishlist());
    window.addEventListener("wishlistUpdated", handleWishlistUpdate);
    return () => window.removeEventListener("wishlistUpdated", handleWishlistUpdate);
  }, [dispatch, products.length]);

  const handleCategoryChange = (newCat) => {
    playClickSound();
    setCategory(newCat);
    const nextParams = new URLSearchParams(searchParams);
    if (newCat && newCat !== "All") {
      nextParams.set("category", newCat);
    } else {
      nextParams.delete("category");
    }
    setSearchParams(nextParams);
  };

  const handleGenderChange = (newGender) => {
    playClickSound();
    setGender(newGender);
    const newParams = new URLSearchParams(searchParams);
    if (newGender && newGender !== "All") {
      newParams.set("gender", newGender);
    } else {
      newParams.delete("gender");
    }
    setSearchParams(newParams);
  };

  const matchingProducts = products.filter((product) => {
    const isPriceOk = !price || (product.price >= price[0] && product.price <= price[1]);

    const pGender = (product.gender || "Unisex").toLowerCase();
    const gFilter = (gender || "All").toLowerCase();

    let isGenderOk = true;
    if (gFilter !== "all" && gFilter !== "") {
      if (gFilter === "men") {
        isGenderOk = pGender === "men" || pGender === "unisex" || (product.category && product.category.toLowerCase() === "men");
      } else if (gFilter === "women") {
        isGenderOk = pGender === "women" || pGender === "unisex" || (product.category && product.category.toLowerCase() === "women");
      } else if (gFilter === "unisex") {
        isGenderOk = pGender === "unisex" || (product.category && product.category.toLowerCase() === "unisex");
      } else {
        isGenderOk = pGender === gFilter || (product.category && product.category.toLowerCase() === gFilter);
      }
    }

    const isCategoryOk = isProductMatchingCategory(product, category);
    const isSearchOk = searchQuery.trim() === "" ||
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (product.category && product.category.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (product.gender && product.gender.toLowerCase().includes(searchQuery.toLowerCase()));
    const isSavedOk = !showSavedOnly || wishlistState.includes(product.id);

    return isPriceOk && isGenderOk && isCategoryOk && isSearchOk && isSavedOk;
  });

  const hasSize = (product, name) =>
    product.sizes?.some(s => s.size === name && (product.isPreOrder || s.quantity > 0));
  const filteredProducts = sizes.length === 0
    ? matchingProducts
    : matchingProducts.filter(p => sizes.some(name => hasSize(p, name)));

  // Только размеры, которые есть в товарах; счётчик учитывает остальные фильтры
  const sizeOptions = [...new Set(products.flatMap(p => (p.sizes || []).map(s => s.size)))]
    .sort((a, b) => sizeRank(a) - sizeRank(b))
    .map(name => ({ name, count: matchingProducts.filter(p => hasSize(p, name)).length }));

  const maxPrice = Math.max(100, Math.ceil(Math.max(0, ...products.map(p => Number(p.price))) / 100) * 100);
  const priceRange = price || [0, maxPrice];

  const toggleSize = (name) => {
    playClickSound();
    setSizes(current => current.includes(name) ? current.filter(s => s !== name) : [...current, name]);
  };

  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (minOfMax === 1) return a.price - b.price;
    if (minOfMax === 2) return isProductNew(b) - isProductNew(a) || b.id - a.id;
    return b.price - a.price;
  });

  // Сбрасываем видимое количество товаров при изменении фильтров
  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [gender, category, sizes, searchQuery, price, minOfMax, showSavedOnly]);

  // Автоподгрузка следующей порции при приближении скролла
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        setVisibleCount((prev) => Math.min(prev + BATCH_SIZE, sortedProducts.length));
      }
    }, { rootMargin: '350px' });

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [sortedProducts.length]);

  // Пока открыта панель фильтров, страница под ней не прокручивается; Esc закрывает
  useEffect(() => {
    if (!filterPanelOpen) return;
    const onKey = (e) => e.key === 'Escape' && setFilterPanelOpen(false);
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [filterPanelOpen]);

  const sortOptions = [
    { value: 0, label: loc("Спочатку дорожчі", "Price: high to low", "Сначала дороже") },
    { value: 1, label: loc("Спочатку дешевші", "Price: low to high", "Сначала дешевле") },
    { value: 2, label: loc("Спочатку новинки", "Newest first", "Сначала новинки") }
  ];

  const displayedProducts = sortedProducts.slice(0, visibleCount);

  const genderTabs = [
    { key: "All", label: t("gender_all") || loc("Всі", "All", "Все") },
    { key: "Men", label: t("gender_men") || loc("Чоловіче", "Men", "Мужское") },
    { key: "Women", label: t("gender_women") || loc("Жіноче", "Women", "Женское") },
    { key: "Unisex", label: t("gender_unisex") || loc("Унісекс", "Unisex", "Унисекс") }
  ];

  const categoryTabs = [
    { key: "All", label: t("catalog_all_cats") || loc("Усі категорії", "All Categories", "Все категории") },
    { key: "Hoodies", label: t("cat_hoodies") || loc("Худі та Зіпери", "Hoodies & Zippers", "Худи и Зипперы") },
    { key: "TShirts", label: t("cat_tshirts") || loc("Футболки", "T-Shirts", "Футболки") },
    { key: "Sweatpants", label: t("cat_sweatpants") || loc("Спортивні штани", "Sweatpants", "Спортивные штаны") },
    { key: "Shorts", label: t("cat_shorts") || loc("Шорти", "Shorts", "Шорты") },
    { key: "Pants", label: t("cat_pants") || loc("Штани та джинси", "Pants & Jeans", "Брюки и джинсы") },
    { key: "Sweaters", label: t("cat_sweaters") || loc("Світшоти та светри", "Sweaters & Knits", "Свитшоты и свитера") },
    { key: "WinterJackets", label: t("cat_winter_jackets") || loc("Зимові пуховики та куртки", "Winter Jackets", "Зимние пуховики и куртки") },
    { key: "MidseasonJackets", label: t("cat_midseason_jackets") || loc("Демісезонні куртки", "Midseason Jackets", "Демисезонные куртки") },
    { key: "Windbreakers", label: t("cat_windbreakers") || loc("Вітровки", "Windbreakers", "Ветровки") },
    { key: "Headwear", label: t("cat_headwear") || loc("Головні убори", "Headwear & Caps", "Головные уборы") },
    { key: "Accessories", label: t("cat_accessories") || loc("Аксесуари", "Accessories", "Аксессуары") }
  ];

  const CATEGORY_KEYS = [
    "All", "Hoodies", "TShirts", "Sweatpants", "Shorts", "Pants",
    "Sweaters", "WinterJackets", "MidseasonJackets", "Windbreakers", "Headwear", "Accessories"
  ];

  const categoryCounts = useMemo(() => {
    const counts = { All: products.length };
    CATEGORY_KEYS.forEach(key => {
      if (key !== "All") {
        counts[key] = products.filter(p => isProductMatchingCategory(p, key)).length;
      }
    });
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  const chip = (active) =>
    `px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer btn-press transition-colors ${
      active ? 'bg-stone-900 text-white border-stone-900' : 'border-stone-300 text-stone-700 hover:border-stone-500'
    }`;

  const sliderStyle = {
    color: 'rgb(var(--c-stone-900))',
    height: 4,
    // Без большого «ореола» вокруг ползунка и пульсации при нажатии
    '& .MuiSlider-thumb': {
      width: 20,
      height: 20,
      '&:hover, &.Mui-active': { boxShadow: '0 1px 6px rgb(0 0 0 / 0.35)' },
      '&.Mui-focusVisible': { boxShadow: '0 0 0 3px rgb(var(--c-stone-400))' }
    },
    '& .MuiSlider-rail': { backgroundColor: 'rgb(var(--c-stone-300))', opacity: 1 }
  };

  const activeTags = [
    category !== "All" && category !== "" && {
      key: "category",
      label: categoryTabs.find(c => c.key.toLowerCase() === category.toLowerCase())?.label || category,
      clear: () => handleCategoryChange("All")
    },
    gender !== "All" && gender !== "" && {
      key: "gender",
      label: genderTabs.find(g => g.key.toLowerCase() === gender.toLowerCase())?.label || gender,
      clear: () => handleGenderChange("All")
    },
    ...sizes.map(name => ({ key: `size-${name}`, label: `${loc("Розмір", "Size", "Размер")}: ${name}`, clear: () => toggleSize(name) })),
    price && { key: "price", label: `${formatPrice(price[0])} – ${formatPrice(price[1])}`, clear: () => setPrice(null) },
    showSavedOnly && { key: "saved", label: loc("Обране", "Wishlist", "Избранное"), clear: () => setShowSavedOnly(false) },
    searchQuery && { key: "search", label: `«${searchQuery}»`, clear: () => setSearchQuery("") }
  ].filter(Boolean);

  return (
    <div className="bg-stone-50 text-stone-800 min-h-screen pt-8 sm:pt-12 pb-16 px-4 sm:px-6 lg:px-8 overflow-x-clip max-w-full">
      <div className="max-w-7xl mx-auto">

        <header className="rise">
          <h1 className="poster text-5xl sm:text-7xl text-stone-900">{t("catalog_title")}</h1>
          <p className="mt-2 text-sm text-stone-600">{t("catalog_quote")}</p>
        </header>

        {/* Липкая панель: поиск, сортировка, фильтры */}
        <div className="sticky top-[78px] sm:top-[84px] z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 mt-5 py-3 bg-stone-50/95 backdrop-blur-md border-b border-stone-200">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0 lg:max-w-xs">
              <MagnifyingGlassIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={loc("Пошук", "Search", "Поиск")}
                aria-label={loc("Пошук за назвою", "Search by name", "Поиск по названию")}
                className="w-full rounded-full bg-white border border-stone-300 pl-10 pr-4 py-2 text-sm text-stone-900 outline-none focus:border-stone-900 placeholder:text-stone-400"
              />
            </div>

            <div className="hidden lg:flex items-center gap-1 rounded-full bg-stone-100 p-1">
              {genderTabs.map((gTab) => (
                <button
                  key={gTab.key}
                  type="button"
                  onClick={() => handleGenderChange(gTab.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                    (gender || "All").toLowerCase() === gTab.key.toLowerCase() ? 'bg-stone-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {gTab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <SortMenu
                options={sortOptions}
                value={minOfMax}
                onChange={(next) => { playClickSound(); setMinOfMax(next); }}
                label={loc("Сортування", "Sorting", "Сортировка")}
              />
              <button
                type="button"
                onClick={() => { playClickSound(); setFilterPanelOpen(true); }}
                className={`${chip(activeFiltersCount > 0)} inline-flex items-center gap-2`}
              >
                <AdjustmentsHorizontalIcon className="w-4 h-4" />
                {loc("Фільтри", "Filters", "Фильтры")}
                {activeFiltersCount > 0 && <span>{activeFiltersCount}</span>}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 py-4 text-xs">
          <span className="mr-1 text-stone-600">
            <strong className="text-stone-900">{sortedProducts.length}</strong> {loc('товарів', 'items', 'товаров')}
          </span>
          {activeTags.map(tag => (
            <button key={tag.key} type="button" onClick={tag.clear} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-stone-300 pl-3 pr-2 py-1.5 font-semibold text-stone-800 hover:border-stone-500 cursor-pointer">
              {tag.label}
              <XMarkIcon className="w-3.5 h-3.5 shrink-0 text-stone-500" />
            </button>
          ))}
          {activeTags.length > 0 && (
            <button type="button" onClick={handleResetFilters} className="underline text-stone-600 hover:text-stone-900 cursor-pointer">
              {loc("Скинути все", "Reset all", "Сбросить всё")}
            </button>
          )}
        </div>

        {/* Сетка товаров */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-10">
          {loading ? (
            Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="animate-pulse">
                <div className="aspect-[3/4] rounded-2xl bg-stone-100" />
                <div className="h-3.5 w-3/4 mt-3 rounded-full bg-stone-100" />
                <div className="h-3 w-1/3 mt-2 rounded-full bg-stone-100" />
              </div>
            ))
          ) : sortedProducts.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-dashed border-stone-300 py-20 px-4 text-center">
              <p className="text-lg font-bold text-stone-900">{loc("Нічого не знайшлося", "Nothing found", "Ничего не нашлось")}</p>
              <p className="mt-1 text-sm text-stone-600">{loc("Спробуйте інші фільтри або перегляньте все", "Try other filters or view everything", "Попробуйте другие фильтры или посмотрите всё")}</p>
              <button type="button" onClick={handleResetFilters} className="mt-5 rounded-full bg-stone-900 text-white px-6 py-3 text-sm font-bold cursor-pointer btn-press">
                {loc(`Усі товари (${products.length})`, `All items (${products.length})`, `Все товары (${products.length})`)}
              </button>
            </div>
          ) : (
            displayedProducts.map((product, index) => (
              <div key={product.id} className="animate-fade-in-up" style={{ animationDelay: `${(index % BATCH_SIZE) * 40}ms`, animationFillMode: 'backwards' }}>
                <ProductCard product={product} />
              </div>
            ))
          )}
        </div>

        {displayedProducts.length < sortedProducts.length && (
          <div className="pt-12 text-center">
            <p className="text-xs text-stone-600">
              {loc('Показано', 'Showing', 'Показано')} {displayedProducts.length} {loc('з', 'of', 'из')} {sortedProducts.length}
            </p>
            <div className="mx-auto mt-2 h-1 w-48 rounded-full bg-stone-200 overflow-hidden">
              <div className="h-full bg-stone-900 transition-all duration-300" style={{ width: `${(displayedProducts.length / sortedProducts.length) * 100}%` }} />
            </div>
            <button type="button" onClick={() => { playClickSound(); setVisibleCount(prev => prev + BATCH_SIZE); }} className={`${chip(false)} mt-4 !px-8 !py-3`}>
              {loc('Показати ще', 'Load more', 'Показать ещё')}
            </button>
            <div ref={loadMoreRef} className="h-6 w-full pointer-events-none" />
          </div>
        )}
      </div>

      {/* Панель фильтров: снизу на телефоне, справа на компьютере */}
      {filterPanelOpen && (
        <div className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end animate-fade-in" onClick={() => setFilterPanelOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={loc("Фільтри", "Filters", "Фильтры")}
            className="drawer-in flex flex-col w-full sm:w-[26rem] max-h-[88vh] sm:max-h-none bg-white rounded-t-3xl sm:rounded-none sm:rounded-l-3xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-stone-200">
              <h2 className="text-lg font-extrabold text-stone-900">{loc("Фільтри", "Filters", "Фильтры")}</h2>
              <div className="flex items-center gap-3">
                {activeFiltersCount > 0 && (
                  <button type="button" onClick={handleResetFilters} className="text-sm text-stone-600 underline underline-offset-4 hover:text-stone-900 cursor-pointer">
                    {loc("Скинути все", "Reset all", "Сбросить всё")}
                  </button>
                )}
                <button type="button" onClick={() => setFilterPanelOpen(false)} aria-label={loc("Закрити", "Close", "Закрыть")} className="w-9 h-9 flex items-center justify-center rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 cursor-pointer btn-press">
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-6 divide-y divide-stone-200">
              <section className="py-5">
                <h3 className="mb-3 text-sm font-bold text-stone-900">{loc("Категорія", "Category", "Категория")}</h3>
                <div className="grid grid-cols-2 gap-2">
                  {categoryTabs
                    .filter((tab) => tab.key === "All" || products.length === 0 || categoryCounts[tab.key] > 0 || category.toLowerCase() === tab.key.toLowerCase())
                    .map((tab) => {
                      const on = category.toLowerCase() === tab.key.toLowerCase();
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          aria-pressed={on}
                          onClick={() => handleCategoryChange(tab.key)}
                          className={`flex min-h-[3rem] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold leading-tight cursor-pointer btn-press transition-colors ${tab.key === "All" ? 'col-span-2' : ''} ${on ? 'bg-stone-900 border-stone-900 text-white' : 'border-stone-300 text-stone-800 hover:border-stone-900'}`}
                        >
                          <span>{tab.label}</span>
                          <span className="opacity-50">{categoryCounts[tab.key] ?? 0}</span>
                        </button>
                      );
                    })}
                </div>
              </section>

              <section className="py-5">
                <h3 className="mb-3 text-sm font-bold text-stone-900">{loc("Для кого", "Gender", "Для кого")}</h3>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-stone-100 p-1">
                  {genderTabs.map((gTab) => {
                    const on = (gender || "All").toLowerCase() === gTab.key.toLowerCase();
                    return (
                      <button key={gTab.key} type="button" aria-pressed={on} onClick={() => handleGenderChange(gTab.key)} className={`rounded-lg py-2 text-xs font-semibold cursor-pointer transition-colors ${on ? 'bg-stone-900 text-white shadow-sm' : 'text-stone-600 hover:text-stone-900'}`}>
                        {gTab.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {sizeOptions.length > 0 && (
                <section className="py-5">
                  <div className="mb-3 flex items-baseline justify-between">
                    <h3 className="text-sm font-bold text-stone-900">{loc("Розмір", "Size", "Размер")}</h3>
                    <span className="text-xs text-stone-500">{loc("можна кілька", "pick several", "можно несколько")}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {sizeOptions.map(({ name, count }) => {
                      const on = sizes.includes(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          aria-pressed={on}
                          disabled={!on && count === 0}
                          onClick={() => toggleSize(name)}
                          className={`flex h-14 flex-col items-center justify-center rounded-xl border cursor-pointer btn-press transition-colors disabled:opacity-35 disabled:cursor-default ${name.length > 4 ? 'col-span-2' : ''} ${on ? 'bg-stone-900 border-stone-900 text-white' : 'border-stone-300 text-stone-800 enabled:hover:border-stone-900'}`}
                        >
                          <span className="text-sm font-bold">{name}</span>
                          <span className="text-[10px] opacity-60">{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              <section className="py-5">
                <h3 className="mb-3 text-sm font-bold text-stone-900">{loc("Ціна", "Price", "Цена")}</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[[loc("від", "from", "от"), priceRange[0]], [loc("до", "to", "до"), priceRange[1]]].map(([caption, amount], i) => (
                    <div key={i} className="rounded-xl border border-stone-300 px-3 py-2">
                      <span className="block text-[11px] text-stone-500">{caption}</span>
                      <span className="block text-sm font-bold text-stone-900">{formatPrice(amount)}</span>
                    </div>
                  ))}
                </div>
                <div className="px-3 pt-3">
                  <Slider
                    value={priceRange}
                    onChange={(e, next) => setPrice(next[0] <= 0 && next[1] >= maxPrice ? null : next)}
                    min={0}
                    max={maxPrice}
                    step={50}
                    disableSwap
                    getAriaLabel={(i) => (i === 0 ? loc("Мінімальна ціна", "Minimum price", "Минимальная цена") : loc("Максимальна ціна", "Maximum price", "Максимальная цена"))}
                    sx={sliderStyle}
                  />
                </div>
              </section>

              <section className="py-5 sm:hidden">
                <h3 className="mb-1 text-sm font-bold text-stone-900">{loc("Сортування", "Sorting", "Сортировка")}</h3>
                {sortOptions.map((o) => (
                  <button key={o.value} type="button" aria-pressed={minOfMax === o.value} onClick={() => { playClickSound(); setMinOfMax(o.value); }} className="flex w-full items-center justify-between py-2.5 text-sm text-stone-800 cursor-pointer">
                    {o.label}
                    <span className={`w-5 h-5 rounded-full border-2 ${minOfMax === o.value ? 'border-stone-900 border-[6px]' : 'border-stone-300'}`} />
                  </button>
                ))}
              </section>

              <section className="py-5">
                <button type="button" role="switch" aria-checked={showSavedOnly} onClick={() => { playClickSound(); setShowSavedOnly(!showSavedOnly); }} className="flex w-full items-center justify-between gap-3 cursor-pointer">
                  <span className="flex items-center gap-2 text-sm font-bold text-stone-900">
                    <HeartIcon className="w-5 h-5" />
                    {loc("Тільки обране", "Wishlist only", "Только избранное")}
                    <span className="font-normal text-stone-500">{wishlistState.length}</span>
                  </span>
                  <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${showSavedOnly ? 'bg-emerald-500' : 'bg-stone-300'}`}>
                    <span className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-[#fff] shadow transition-transform ${showSavedOnly ? 'translate-x-5' : ''}`} />
                  </span>
                </button>
              </section>
            </div>

            <div className="border-t border-stone-200 p-4">
              <button type="button" onClick={() => setFilterPanelOpen(false)} className="w-full rounded-full bg-stone-900 text-white py-3.5 text-sm font-bold cursor-pointer btn-press">
                {sortedProducts.length > 0
                  ? loc(`Показати товари: ${sortedProducts.length}`, `Show items: ${sortedProducts.length}`, `Показать товары: ${sortedProducts.length}`)
                  : loc("Нічого не знайдено", "Nothing found", "Ничего не найдено")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
