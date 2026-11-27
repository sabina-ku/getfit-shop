(function () {
  const MONTHS = [
    'Januar',
    'Februar',
    'März',
    'April',
    'Mai',
    'Juni',
    'Juli',
    'August',
    'September',
    'Oktober',
    'November',
    'Dezember',
  ];

  let deliveryNoteTimer = null;

  function isAfterCutoff(hours, minutes) {
    return (hours === 12 && minutes >= 30) || hours > 12;
  }

  function getDeliveryDate(now) {
    const dayOfWeek = now.getDay();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const delivery = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Weekend, or Friday after 12:30 → next Tuesday
    if (dayOfWeek === 6 || dayOfWeek === 0 || (dayOfWeek === 5 && isAfterCutoff(hours, minutes))) {
      const daysUntilTuesday = (2 - dayOfWeek + 7) % 7 || 7;
      delivery.setDate(delivery.getDate() + daysUntilTuesday);
      return delivery;
    }

    // Mon–Fri before 12:30 → tomorrow
    if (dayOfWeek >= 1 && dayOfWeek <= 5 && !isAfterCutoff(hours, minutes)) {
      delivery.setDate(delivery.getDate() + 1);
      return delivery;
    }

    // Mon–Thu after 12:30 → +2 days
    delivery.setDate(delivery.getDate() + 2);
    return delivery;
  }

  function getDeliveryNoteText() {
    const now = new Date();
    const delivery = getDeliveryDate(now);
    const deliveryDateLabel = delivery.getDate() + '. ' + MONTHS[delivery.getMonth()];

    return 'Kostenlose Lieferung am ' + deliveryDateLabel + ' bei Bestellung heute';
  }

    // NEW (Kay delivery estimate): Berlin time, cutoff 12:30, Mon-Fri shipping,
  // public holidays skipped, delivery next day (Saturday allowed, never Sunday).
  const KAY = {
    TIMEZONE: 'Europe/Berlin',
    CUTOFF_HOUR: 12,
    CUTOFF_MINUTE: 30,
    LABEL: 'Kostenlose Lieferung',
    TEXT_NOW: 'Wenn Sie jetzt bestellen',
    SHOW_COUNTDOWN: false, // true = "Bei Bestellung innerhalb von X Stunde(n) und Y Minuten" before cut-off
    TOMORROW: '', // e.g. 'Morgen'; '' = always weekday name
    SHOW_DATE: false, // true = "Donnerstag, 15.10."
    LOCALE: 'de-DE',
    EXTRA_HOLIDAYS: [], // 'MM-DD'
    EXTRA_EASTER_OFFSETS: [] // days from Easter Sunday, e.g. 60
  };
  const KAY_DAY_MS = 86400000;
  const kayHolidayCache = {};

  function kayEasterSunday(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return Date.UTC(y, month - 1, day);
  }

  function kayHolidaysFor(y) {
    if (kayHolidayCache[y]) return kayHolidayCache[y];
    const easter = kayEasterSunday(y);
    const list = [
      Date.UTC(y, 0, 1),
      easter - 2 * KAY_DAY_MS,
      easter + 1 * KAY_DAY_MS,
      Date.UTC(y, 4, 1),
      easter + 39 * KAY_DAY_MS,
      easter + 50 * KAY_DAY_MS,
      Date.UTC(y, 9, 3),
      Date.UTC(y, 11, 25),
      Date.UTC(y, 11, 26)
    ];
    KAY.EXTRA_HOLIDAYS.forEach((s) => {
      const p = s.split('-');
      list.push(Date.UTC(y, +p[0] - 1, +p[1]));
    });
    KAY.EXTRA_EASTER_OFFSETS.forEach((n) => list.push(easter + n * KAY_DAY_MS));
    const set = {};
    list.forEach((t) => { set[t] = true; });
    kayHolidayCache[y] = set;
    return set;
  }

  function kayIsHoliday(ts) {
    return !!kayHolidaysFor(new Date(ts).getUTCFullYear())[ts];
  }
  function kayIsShippingDay(ts) {
    const dow = new Date(ts).getUTCDay();
    return dow >= 1 && dow <= 5 && !kayIsHoliday(ts);
  }
  function kayIsDeliveryDay(ts) {
    return new Date(ts).getUTCDay() !== 0 && !kayIsHoliday(ts);
  }

  function kayBerlinNow() {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: KAY.TIMEZONE,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date());
    const o = {};
    parts.forEach((p) => { o[p.type] = p.value; });
    return {
      today: Date.UTC(+o.year, +o.month - 1, +o.day),
      minutesOfDay: (+o.hour % 24) * 60 + +o.minute
    };
  }

  function kayFormatDay(ts) {
    const d = new Date(ts);
    const weekday = d.toLocaleDateString(KAY.LOCALE, { weekday: 'long', timeZone: 'UTC' });
    if (!KAY.SHOW_DATE) return weekday;
    const dd = ('0' + d.getUTCDate()).slice(-2);
    const mm = ('0' + (d.getUTCMonth() + 1)).slice(-2);
    return weekday + ', ' + dd + '.' + mm + '.';
  }

  function getDeliveryNoteHtml() {
    const now = kayBerlinNow();
    const cutoff = KAY.CUTOFF_HOUR * 60 + KAY.CUTOFF_MINUTE;

    let ship = now.today;
    const shipsToday = kayIsShippingDay(ship) && now.minutesOfDay < cutoff;
    if (!shipsToday) {
      ship += KAY_DAY_MS;
      while (!kayIsShippingDay(ship)) ship += KAY_DAY_MS;
    }

    let delivery = ship + KAY_DAY_MS;
    while (!kayIsDeliveryDay(delivery)) delivery += KAY_DAY_MS;

    const label =
      KAY.TOMORROW && delivery === now.today + KAY_DAY_MS ? KAY.TOMORROW : kayFormatDay(delivery);

    let text = KAY.TEXT_NOW;
    if (shipsToday && KAY.SHOW_COUNTDOWN) {
      const rem = cutoff - now.minutesOfDay;
      text =
        'Bei Bestellung innerhalb von ' + Math.floor(rem / 60) + ' Stunde(n) und ' + (rem % 60) + ' Minuten';
    }

    return '<b>' + KAY.LABEL + ': ' + label + '</b> - ' + text + '.';
  }

  function updateDeliveryNoteTime() {
    // Old date format: const text = getDeliveryNoteText(); ... element.textContent = text;
    const html = getDeliveryNoteHtml();
    document.querySelectorAll('[data-delivery-countdown]').forEach((element) => {
      element.innerHTML = html;
    });

    if (deliveryNoteTimer) {
      clearTimeout(deliveryNoteTimer);
    }
    deliveryNoteTimer = setTimeout(updateDeliveryNoteTime, 60000);
  }

  function updateShippingBanner() {
    updateDeliveryNoteTime();
  }

  function initCartDrawer(drawer) {
    if (!drawer) return;
    updateDeliveryNoteTime();
    drawer.dataset.getfitInitialized = 'true';
  }

  window.initGetfitCartDrawer = initCartDrawer;
  window.updateGetfitCartDrawerShipping = updateShippingBanner;
  window.updateDeliveryNoteTime = updateDeliveryNoteTime;

  function initAll() {
    updateDeliveryNoteTime();
    document.querySelectorAll('cart-drawer.getfit-cart-drawer').forEach((drawer) => {
      drawer.dataset.getfitInitialized = 'true';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', () => {
    updateDeliveryNoteTime();
  });

  if (window.subscribe && window.PUB_SUB_EVENTS) {
    subscribe(PUB_SUB_EVENTS.cartUpdate, (event) => {
      // Original code, disabled so the note also refreshes after add-to-cart from the product page:
      // if (event?.source === 'product-form') {
      //   return;
      // }

      requestAnimationFrame(() => {
        updateDeliveryNoteTime();
      });
    });
  }
})();
