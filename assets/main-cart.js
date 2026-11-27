(function () {
  const STORAGE_KEY = 'getfit-cart-added-product';
  let delegatedListenersBound = false;

  function formatGermanCountdown(totalMinutes) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours > 0 && minutes > 0) {
      return `${hours} Stunde${hours === 1 ? '' : 'n'} und ${minutes} Minute${minutes === 1 ? '' : 'n'}`;
    }

    if (hours > 0) {
      return `${hours} Stunde${hours === 1 ? '' : 'n'}`;
    }

    return `${minutes} Minute${minutes === 1 ? '' : 'n'}`;
  }

  function getMinutesUntilCutoff(cutoffHour, cutoffMinute) {
    const now = new Date();
    const cutoff = new Date();
    cutoff.setHours(cutoffHour, cutoffMinute, 0, 0);

    if (now >= cutoff) {
      cutoff.setDate(cutoff.getDate() + 1);
    }

    return Math.max(1, Math.ceil((cutoff - now) / 60000));
  }

  function updateShippingBanner(section) {
    const shippingBannerText = section.querySelector('[data-shipping-banner-text]');
    if (!shippingBannerText) return;

    const template = section.dataset.shippingTemplate || '';
    const cutoffHour = Number(section.dataset.shippingCutoffHour || 14);
    const cutoffMinute = Number(section.dataset.shippingCutoffMinute || 0);
    const minutes = getMinutesUntilCutoff(cutoffHour, cutoffMinute);
    const countdown = formatGermanCountdown(minutes);

    if (template.includes('[time]')) {
      shippingBannerText.textContent = template.replace('[time]', countdown);
    }
  }

  function updateAddedNotice(section) {
    const addedNotice = section.querySelector('[data-added-notice]');
    const addedNoticeText = section.querySelector('[data-added-notice-text]');
    if (!addedNotice || !addedNoticeText) return;

    const template = section.dataset.addedMessageTemplate || '';
    const storedTitle = sessionStorage.getItem(STORAGE_KEY);

    if (storedTitle && template.includes('[product]')) {
      addedNoticeText.textContent = template.replace('[product]', storedTitle);
      sessionStorage.removeItem(STORAGE_KEY);
    }

    if (addedNoticeText.textContent.trim()) {
      addedNotice.hidden = false;
    }
  }

  function bindDelegatedListeners() {
    if (delegatedListenersBound) return;
    delegatedListenersBound = true;

    document.addEventListener('click', (event) => {
      const shippingToggle = event.target.closest('[data-shipping-toggle]');
      if (shippingToggle) {
        const section = shippingToggle.closest('main-cart');
        const shippingNote = section?.querySelector('[data-shipping-note]');
        if (!shippingNote) return;

        const isHidden = shippingNote.hasAttribute('hidden');
        shippingNote.toggleAttribute('hidden', !isHidden);
        shippingToggle.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
      }

      const zoomButton = event.target.closest('[data-image-zoom]');
      if (zoomButton) {
        const imageUrl = zoomButton.dataset.imageZoom;
        if (imageUrl) {
          window.open(imageUrl, '_blank', 'noopener,noreferrer');
        }
      }
    });

    document.addEventListener('submit', (event) => {
      const couponForm = event.target.closest('[data-coupon-form]');
      if (!couponForm) return;

      event.preventDefault();

      const section = couponForm.closest('main-cart');
      const couponInput = couponForm.querySelector('[data-coupon-input]');
      const couponMessage = section?.querySelector('[data-coupon-message]');
      const code = couponInput?.value.trim();

      if (!code) return;

      if (couponMessage) {
        couponMessage.hidden = true;
        couponMessage.textContent = '';
      }

      const redirectUrl = `${window.location.pathname}${window.location.search}`;
      window.location.href = `/discount/${encodeURIComponent(code)}?redirect=${encodeURIComponent(redirectUrl)}`;
    });
  }

  function initMainCartSection(section) {
    updateAddedNotice(section);
    updateShippingBanner(section);
  }

  let cartItemsPatched = false;

  function getSectionHTML(sectionHTML, selector) {
    if (!sectionHTML) return '';
    const element = new DOMParser().parseFromString(sectionHTML, 'text/html').querySelector(selector);
    return element ? element.innerHTML : '';
  }

  function renderGetfitCartSections(cartItemsElement, parsedState) {
    const mainCartItems = document.getElementById('main-cart-items');
    if (!mainCartItems?.dataset.getfitCart) return false;

    const sectionId = mainCartItems.dataset.id;
    const sectionHTML = parsedState.sections?.[sectionId];

    if (sectionHTML) {
      const doc = new DOMParser().parseFromString(sectionHTML, 'text/html');
      const itemsTarget = mainCartItems.querySelector('.js-items-contents');
      const itemsSource = doc.querySelector('.js-items-contents');

      if (itemsTarget && itemsSource) {
        itemsTarget.innerHTML = itemsSource.innerHTML;
      }

      const summaryTarget = document.querySelector('#main-cart-footer .js-summary-contents');
      const summarySource = doc.querySelector('.js-summary-contents');

      if (summaryTarget && summarySource) {
        summaryTarget.innerHTML = summarySource.innerHTML;
      }
    }

    const cartIcon = document.getElementById('cart-icon-bubble');
    const cartIconHTML = getSectionHTML(parsedState.sections?.['cart-icon-bubble'], '.shopify-section');
    if (cartIcon && cartIconHTML) {
      cartIcon.innerHTML = cartIconHTML;
    }

    const liveRegion = document.getElementById('cart-live-region-text');
    const liveRegionHTML = getSectionHTML(parsedState.sections?.['cart-live-region-text'], '.shopify-section');
    if (liveRegion && liveRegionHTML) {
      liveRegion.innerHTML = liveRegionHTML;
    }

    const mainCart = document.querySelector('main-cart');
    if (mainCart) {
      mainCart.classList.toggle('is-empty', parsedState.item_count === 0);
      initMainCartSection(mainCart);
    }

    if (cartItemsElement) {
      cartItemsElement.classList.toggle('is-empty', parsedState.item_count === 0);
    }

    const cartFooter = document.getElementById('main-cart-footer');
    if (cartFooter) {
      cartFooter.classList.toggle('is-empty', parsedState.item_count === 0);
    }

    return true;
  }

  function patchCartItems() {
    if (cartItemsPatched) return;

    const CartItemsElement = customElements.get('cart-items');
    if (!CartItemsElement) return;

    cartItemsPatched = true;

    const originalGetSectionsToRender = CartItemsElement.prototype.getSectionsToRender;
    const originalOnCartUpdate = CartItemsElement.prototype.onCartUpdate;
    const originalUpdateQuantity = CartItemsElement.prototype.updateQuantity;

    CartItemsElement.prototype.getSectionInnerHTML = function getSectionInnerHTML(html, selector) {
      if (!html) return '';
      const element = new DOMParser().parseFromString(html, 'text/html').querySelector(selector);
      return element ? element.innerHTML : '';
    };

    CartItemsElement.prototype.getSectionsToRender = function getSectionsToRender() {
      const mainCartItems = document.getElementById('main-cart-items');

      if (mainCartItems?.dataset.getfitCart === 'true') {
        const sectionId = mainCartItems.dataset.id;

        return [
          {
            id: 'main-cart-items',
            section: sectionId,
            selector: '.js-items-contents',
          },
          {
            id: 'cart-icon-bubble',
            section: 'cart-icon-bubble',
            selector: '.shopify-section',
          },
          {
            id: 'cart-live-region-text',
            section: 'cart-live-region-text',
            selector: '.shopify-section',
          },
          {
            id: 'main-cart-footer',
            section: sectionId,
            selector: '.js-summary-contents',
          },
        ];
      }

      return originalGetSectionsToRender.call(this);
    };

    CartItemsElement.prototype.updateQuantity = function updateQuantity(line, quantity, event, name, variantId) {
      const mainCartItems = document.getElementById('main-cart-items');
      if (mainCartItems?.dataset.getfitCart !== 'true') {
        return originalUpdateQuantity.call(this, line, quantity, event, name, variantId);
      }

      const eventTarget = event.currentTarget instanceof CartRemoveButton ? 'clear' : 'change';
      const cartPerformanceUpdateMarker = CartPerformance.createStartingMarker(`${eventTarget}:user-action`);
      this.enableLoading(line);

      const sectionId = mainCartItems.dataset.id;
      const body = JSON.stringify({
        line,
        quantity,
        sections: [sectionId, 'cart-icon-bubble', 'cart-live-region-text'],
        sections_url: window.location.pathname,
      });

      fetch(`${window.routes.cart_change_url}`, { ...fetchConfig(), ...{ body } })
        .then((response) => response.text())
        .then((state) => {
          const parsedState = JSON.parse(state);

          CartPerformance.measure(`${eventTarget}:paint-updated-sections`, () => {
            if (parsedState.errors) {
              const quantityElement = document.getElementById(`Quantity-${line}`);
              if (quantityElement) {
                quantityElement.value = quantityElement.getAttribute('value');
              }
              this.updateLiveRegions(line, parsedState.errors);
              return;
            }

            renderGetfitCartSections(this, parsedState);

            const quantityElement = document.getElementById(`Quantity-${line}`);
            const updatedValue = parsedState.items[line - 1] ? parsedState.items[line - 1].quantity : undefined;
            let message = '';

            if (quantityElement && updatedValue !== parseInt(quantityElement.value, 10)) {
              message =
                typeof updatedValue === 'undefined'
                  ? window.cartStrings.error
                  : window.cartStrings.quantityError.replace('[quantity]', updatedValue);
            }

            this.updateLiveRegions(line, message);

            const lineItem = document.getElementById(`CartItem-${line}`);
            if (lineItem && name && lineItem.querySelector(`[name="${name}"]`)) {
              lineItem.querySelector(`[name="${name}"]`).focus();
            }
          });

          const errors = document.getElementById('cart-errors');
          if (errors) errors.textContent = '';

          publish(PUB_SUB_EVENTS.cartUpdate, { source: 'cart-items', cartData: parsedState, variantId });
        })
        .catch((error) => {
          console.error(error);
          this.querySelectorAll('.loading__spinner').forEach((overlay) => overlay.classList.add('hidden'));

          const quantityElement = document.getElementById(`Quantity-${line}`);
          if (quantityElement) {
            quantityElement.value = quantityElement.getAttribute('value');
          }

          const errors = document.getElementById('cart-errors');
          if (errors) errors.textContent = window.cartStrings.error;
        })
        .finally(() => {
          this.disableLoading(line);
          CartPerformance.measureFromMarker(`${eventTarget}:user-action`, cartPerformanceUpdateMarker);
        });
    };

    CartItemsElement.prototype.onCartUpdate = function onCartUpdate() {
      const mainCartItems = document.getElementById('main-cart-items');

      if (mainCartItems?.dataset.getfitCart === 'true') {
        return fetch(`${window.routes.cart_url}?section_id=main-cart`)
          .then((response) => response.text())
          .then((responseText) => {
            const html = new DOMParser().parseFromString(responseText, 'text/html');
            const sourceCartItems = html.querySelector('cart-items');
            const targetSummary = document.querySelector('#main-cart-footer .js-summary-contents');
            const sourceSummary = html.querySelector('#main-cart-footer .js-summary-contents');
            const targetMainCart = document.querySelector('main-cart');
            const sourceMainCart = html.querySelector('main-cart');

            if (sourceCartItems) {
              this.innerHTML = sourceCartItems.innerHTML;
            }

            if (targetSummary && sourceSummary) {
              targetSummary.innerHTML = sourceSummary.innerHTML;
            }

            if (targetMainCart && sourceMainCart) {
              targetMainCart.classList.toggle('is-empty', sourceMainCart.classList.contains('is-empty'));
              initMainCartSection(targetMainCart);
            }
          })
          .catch((error) => {
            console.error(error);
          });
      }

      return originalOnCartUpdate.call(this);
    };
  }

  function initAllMainCartSections() {
    document.querySelectorAll('main-cart').forEach(initMainCartSection);
  }

  function subscribeToCartUpdates() {
    if (typeof subscribe !== 'function' || typeof PUB_SUB_EVENTS === 'undefined') return;

    subscribe(PUB_SUB_EVENTS.cartUpdate, (event) => {
      if (!document.querySelector('[data-getfit-cart="true"]')) return;

      const mainCart = document.querySelector('main-cart');
      if (!mainCart) return;

      if (event.cartData) {
        mainCart.classList.toggle('is-empty', event.cartData.item_count === 0);
      }

      initMainCartSection(mainCart);
    });
  }

  function boot() {
    bindDelegatedListeners();
    initAllMainCartSections();
    subscribeToCartUpdates();

    if (document.querySelector('[data-getfit-cart="true"]')) {
      customElements.whenDefined('cart-items').then(patchCartItems);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  document.addEventListener('shopify:section:load', (event) => {
    const section = event.target.querySelector('main-cart');
    if (section) initMainCartSection(section);
  });
})();
