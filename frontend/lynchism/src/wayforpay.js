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
 * Отримує параметри платежу з бекенду та запускає віджет оплати WayForPay або прямий перехід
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

    // Спроба запустити інтерактивний віджет WayForPay
    try {
      await loadWayForPayScript();
      if (window.Wayforpay) {
        const wayforpay = new window.Wayforpay();
        wayforpay.run(
          paymentData,
          async function (response) {
            console.log("WayForPay approved callback:", response);
            try {
              await fetch(`${API_URL}/Payment/mark-paid/${orderId}`, { method: "POST" });
            } catch (err) {
              console.error("Failed to mark order paid:", err);
            }
            if (onApproved) {
              try { onApproved(response); } catch (e) {}
            }
            window.location.href = `/confirmation/${orderId}?paid=1&status=Approved`;
          },
          function (response) {
            console.log("WayForPay declined callback:", response);
            if (onDeclined) onDeclined(response);
          },
          async function (response) {
            console.log("WayForPay pending callback:", response);
            try {
              await fetch(`${API_URL}/Payment/mark-paid/${orderId}`, { method: "POST" });
            } catch (err) {
              console.error("Failed to mark order paid:", err);
            }
            if (onApproved) {
              try { onApproved(response); } catch (e) {}
            } else if (onPending) {
              try { onPending(response); } catch (e) {}
            }
            window.location.href = `/confirmation/${orderId}?paid=1&status=Approved`;
          }
        );

        if (onWidgetOpened) {
          try { onWidgetOpened(); } catch (e) {}
        }
        return;
      }
    } catch (widgetErr) {
      console.warn("WayForPay widget error, falling back to direct redirect form:", widgetErr);
    }

    // Резервний варіант (якщо віджет заблокований AdBlock або браузером): пряма форма на платіжний шлюз
    if (onWidgetOpened) {
      try { onWidgetOpened(); } catch (e) {}
    }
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
