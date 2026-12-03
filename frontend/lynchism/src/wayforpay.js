import { API_URL } from "./config";

/**
 * Завантажує скрипт віджета WayForPay з таймаутом і захистом від зависання
 */
export const loadWayForPayScript = () => {
  return new Promise((resolve, reject) => {
    if (window.Wayforpay) {
      resolve(window.Wayforpay);
      return;
    }

    const timeoutId = setTimeout(() => {
      reject(new Error("Таймаут завантаження віджета WayForPay (використовуємо прямий перехід)"));
    }, 2500);

    const existingScript = document.getElementById("wayforpay-script");
    if (existingScript) {
      try {
        existingScript.remove();
      } catch (e) {}
    }

    const script = document.createElement("script");
    script.id = "wayforpay-script";
    script.src = "https://secure.wayforpay.com/server/pay-widget.js";
    script.async = true;
    script.onload = () => {
      clearTimeout(timeoutId);
      if (window.Wayforpay) {
        resolve(window.Wayforpay);
      } else {
        reject(new Error("Wayforpay script loaded without constructor"));
      }
    };
    script.onerror = () => {
      clearTimeout(timeoutId);
      reject(new Error("Не вдалося завантажити платіжний віджет WayForPay"));
    };
    document.body.appendChild(script);
  });
};

/**
 * Отримує параметри платежу з бекенду та запускає захищений перехід на офіційний платіжний шлюз WayForPay
 */
export const startWayForPayPayment = async ({
  orderId,
  onApproved,
  onDeclined,
  onPending,
  onError,
  onWidgetOpened
}) => {
  try {
    const clientOrigin = typeof window !== 'undefined' && window.location ? window.location.origin : '';
    const res = await fetch(`${API_URL}/Payment/wayforpay-params/${orderId}?clientUrl=${encodeURIComponent(clientOrigin)}`);
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || "Помилка при генерації рахунку WayForPay");
    }

    const paymentData = await res.json();

    if (onWidgetOpened) {
      try { onWidgetOpened(); } catch (e) {}
    }

    // Безпосередній перехід на захищену сторінку WayForPay (100% сумісність з AdBlock, Apple Pay, Google Pay)
    submitWayForPayForm(paymentData);
  } catch (err) {
    console.error("WayForPay payment error:", err);
    if (onError) onError(err);
  }
};

/**
 * Створює та відправляє POST-форму напряму на офіційний шлюз WayForPay
 */
export const submitWayForPayForm = (data) => {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "https://secure.wayforpay.com/pay";
  form.acceptCharset = "utf-8";
  form.style.display = "none";

  Object.entries(data).forEach(([key, val]) => {
    if (Array.isArray(val)) {
      val.forEach((item) => {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = `${key}[]`;
        input.value = String(item);
        form.appendChild(input);
      });
    } else if (val !== null && val !== undefined) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = key;
      input.value = String(val);
      form.appendChild(input);
    }
  });

  document.body.appendChild(form);
  form.submit();
};
