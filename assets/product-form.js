if (!customElements.get('product-form')) {
  customElements.define(
    'product-form',
    class ProductForm extends HTMLElement {
      constructor() {
        super();
        this.onSubmitHandler = this.onSubmitHandler.bind(this);
        this.onAddToCartClick = this.onAddToCartClick.bind(this);
        this.onPageShow = this.onPageShow.bind(this);
        this.isSubmitting = false;
        this.error = false;
      }

      connectedCallback() {
        this.init();
      }

      init() {
        if (this.initialized) return;

        const form = this.querySelector('form');
        const submitButton =
          this.querySelector('[data-add-to-cart]') || this.querySelector('[type="submit"]');
        if (!form || !submitButton) {
          if (!this.initObserver) {
            this.initObserver = new MutationObserver(() => this.init());
            this.initObserver.observe(this, { childList: true, subtree: true });
          }
          return;
        }

        if (this.initObserver) {
          this.initObserver.disconnect();
          this.initObserver = null;
        }

        this.form = form;
        this.submitButton = submitButton;
        this.buyNowButton = this.closest('getfit-product-section')?.querySelector('[data-buy-now]') || null;

        this.resetButtonState(this.submitButton);
        if (this.buyNowButton) this.resetButtonState(this.buyNowButton);
        this.isSubmitting = false;
        this.error = false;

        if (this.variantIdInput) this.variantIdInput.disabled = false;

        this.form.removeEventListener('submit', this.onSubmitHandler);
        this.form.addEventListener('submit', this.onSubmitHandler);

        this.submitButton.removeEventListener('click', this.onAddToCartClick);
        this.submitButton.addEventListener('click', this.onAddToCartClick);

        window.removeEventListener('pageshow', this.onPageShow);
        window.addEventListener('pageshow', this.onPageShow);

        this.cart = document.querySelector('cart-notification') || document.querySelector('cart-drawer');

        this.submitButtonText =
          this.submitButton.querySelector('.getfit-product-section__add-to-cart-label') ||
          this.submitButton.querySelector('.positive-things-section__add-to-cart-label') ||
          this.submitButton.querySelector('span:not(.svg-wrapper)');

        if (document.querySelector('cart-drawer')) {
          this.submitButton.setAttribute('aria-haspopup', 'dialog');
        }

        this.hideErrors = this.dataset.hideErrors === 'true';
        this.initialized = true;
      }

      onPageShow() {
        this.isSubmitting = false;
        this.error = false;
        this.resetButtonState(this.submitButton);
        if (this.buyNowButton) this.resetButtonState(this.buyNowButton);
      }

      resetButtonState(button) {
        if (!button || button.dataset.soldOut === 'true') return;

        button.classList.remove('loading');
        button.removeAttribute('aria-disabled');
        const spinner = button.querySelector('.loading__spinner');
        if (spinner) spinner.classList.add('hidden');
      }

      isButtonDisabled(button) {
        if (!button) return true;

        return (
          button.dataset.soldOut === 'true' ||
          button.getAttribute('aria-disabled') === 'true' ||
          button.disabled
        );
      }

      setButtonLoading(button, isLoading) {
        if (!button) return;

        if (isLoading) {
          button.setAttribute('aria-disabled', 'true');
          button.classList.add('loading');
          const spinner = button.querySelector('.loading__spinner');
          if (spinner) spinner.classList.remove('hidden');
          return;
        }

        this.resetButtonState(button);
      }

      onAddToCartClick(event) {
        if (this.isSubmitting || this.isButtonDisabled(this.submitButton)) {
          event.preventDefault();
          return;
        }

        this.form.querySelector('input[name="return_to"]')?.remove();
        if (this.variantIdInput) this.variantIdInput.disabled = false;

        if (this.submitButton.type === 'button') {
          event.preventDefault();
          this.onSubmitHandler(event, { buyNow: false });
        }
      }

      onSubmitHandler(evt, options = {}) {
        evt.preventDefault();

        const isBuyNow = options.buyNow === true;
        const activeButton = isBuyNow ? this.buyNowButton : this.submitButton;

        if (!activeButton || this.isSubmitting || this.isButtonDisabled(activeButton)) return;

        const returnTo = this.form.querySelector('input[name="return_to"]')?.value;

        if (!isBuyNow) {
          this.form.querySelector('input[name="return_to"]')?.remove();
        }

        if (this.variantIdInput) this.variantIdInput.disabled = false;

        this.handleErrorMessage();
        this.isSubmitting = true;
        this.error = false;
        this.setButtonLoading(activeButton, true);

        const config = fetchConfig('javascript');
        config.headers['X-Requested-With'] = 'XMLHttpRequest';
        delete config.headers['Content-Type'];

        const formData = new FormData(this.form);
        this.cart = document.querySelector('cart-notification') || document.querySelector('cart-drawer');

        const sectionIds =
          typeof getCartRequestSectionIds === 'function'
            ? getCartRequestSectionIds()
            : ['cart-icon-bubble', 'cart-notification-product', 'cart-notification-button'];

        formData.append('sections', sectionIds.join(','));
        formData.append('sections_url', window.location.pathname);
        config.body = formData;

        if (this.cart && typeof this.cart.setActiveElement === 'function') {
          this.cart.setActiveElement(document.activeElement);
        }

        const checkoutRedirect = isBuyNow ? '/checkout' : null;

        fetch(`${window.routes.cart_add_url}`, config)
          .then((response) => response.json())
          .then((response) => {
            if (response.status) {
              publish(PUB_SUB_EVENTS.cartError, {
                source: 'product-form',
                productVariantId: formData.get('id'),
                errors: response.errors || response.description,
                message: response.message,
              });
              this.handleErrorMessage(response.description);

              const soldOutMessage = this.submitButton?.querySelector('.sold-out-message');
              if (soldOutMessage && this.submitButton) {
                this.submitButton.setAttribute('aria-disabled', 'true');
                this.submitButtonText?.classList.add('hidden');
                soldOutMessage.classList.remove('hidden');
              }
              this.error = true;
              return;
            }

            if (isBuyNow || returnTo === '/checkout' || checkoutRedirect === '/checkout') {
              window.location.assign('/checkout');
              return;
            }

            if (!this.cart) {
              if (typeof updateCartIconBubble === 'function') {
                updateCartIconBubble(response);
              }
              const addedItem = Array.isArray(response.items) ? response.items[response.items.length - 1] : null;
              if (addedItem?.product_title) {
                sessionStorage.setItem('getfit-cart-added-product', addedItem.product_title);
              }
              window.location = window.routes.cart_url;
              return;
            }

            const startMarker =
              typeof CartPerformance !== 'undefined'
                ? CartPerformance.createStartingMarker('add:wait-for-subscribers')
                : null;
            publish(PUB_SUB_EVENTS.cartUpdate, {
              source: 'product-form',
              productVariantId: formData.get('id'),
              cartData: response,
            }).then(() => {
              if (startMarker && typeof CartPerformance !== 'undefined') {
                CartPerformance.measureFromMarker('add:wait-for-subscribers', startMarker);
              }
            });

            const quickAddModal = this.closest('quick-add-modal');
            if (quickAddModal) {
              document.body.addEventListener(
                'modalClosed',
                () => {
                  setTimeout(() => {
                    if (typeof CartPerformance !== 'undefined') {
                      CartPerformance.measure('add:paint-updated-sections', () => {
                        this.renderCartSections(response);
                      });
                    } else {
                      this.renderCartSections(response);
                    }
                  });
                },
                { once: true }
              );
              quickAddModal.hide(true);
            } else {
              this.renderCartSections(response);
            }
          })
          .catch((e) => {
            console.error(e);
            this.error = true;
            this.handleErrorMessage(window.cartStrings?.error);
          })
          .finally(() => {
            this.isSubmitting = false;
            this.resetButtonState(this.submitButton);
            if (this.buyNowButton) this.resetButtonState(this.buyNowButton);

            if (this.cart && this.cart.classList.contains('is-empty')) this.cart.classList.remove('is-empty');

            if (typeof CartPerformance !== 'undefined') {
              CartPerformance.measureFromEvent('add:user-action', evt);
            }
          });
      }

      renderCartSections(response) {
        if (typeof updateCartIconBubble === 'function') {
          updateCartIconBubble(response);
        }

        if (!this.cart || typeof this.cart.renderContents !== 'function') return;

        try {
          this.cart.renderContents(response);
        } catch (error) {
          console.error(error);
          this.handleErrorMessage(window.cartStrings?.error);
        }
      }

      handleErrorMessage(errorMessage = false) {
        if (this.hideErrors) return;

        this.errorMessageWrapper =
          this.errorMessageWrapper || this.querySelector('.product-form__error-message-wrapper');
        if (!this.errorMessageWrapper) return;
        this.errorMessage = this.errorMessage || this.errorMessageWrapper.querySelector('.product-form__error-message');

        this.errorMessageWrapper.toggleAttribute('hidden', !errorMessage);

        if (errorMessage) {
          this.errorMessage.textContent = errorMessage;
        }
      }

      toggleSubmitButton(disable = true, text) {
        if (disable) {
          this.submitButton.setAttribute('disabled', 'disabled');
          if (text) this.submitButtonText.textContent = text;
        } else {
          this.submitButton.removeAttribute('disabled');
          this.submitButtonText.textContent = window.variantStrings.addToCart;
        }
      }

      get variantIdInput() {
        return this.form ? this.form.querySelector('[name=id]') : null;
      }
    }
  );
}
