if (!customElements.get('getfit-product-section')) {
  customElements.define(
    'getfit-product-section',
    class GetfitProductSection extends HTMLElement {
      connectedCallback() {
        this.gallery = this.querySelector('[data-product-gallery]');
        this.bundleList = this.querySelector('[data-bundle-list]');
        this.quantityInput = this.querySelector('[data-bundle-quantity-input]');
        this.buyNowPrice = this.querySelector('[data-buy-now-price]');
        this.buyNowButton = this.querySelector('[data-buy-now]');
        this.productForm = this.querySelector('.getfit-product-section__purchase-form');
        this.productFormComponent = this.querySelector('product-form');

        this.initZoomModalPortal();
        this.bindGallery();
        this.bindReviewsLink();
        this.bindBundles();
        this.bindBuyNow();
        this.productFormComponent?.init?.();
      }

      initZoomModalPortal() {
        const modal = this.querySelector('[data-gallery-zoom-modal]');
        if (!modal) return;

        const sectionId = this.dataset.sectionId;
        if (sectionId) {
          document
            .querySelectorAll(`[data-gallery-zoom-modal][data-section-id="${sectionId}"]`)
            .forEach((node) => {
              if (node !== modal) node.remove();
            });
        }

        if (modal.parentElement !== document.body) {
          document.body.appendChild(modal);
        }

        this.zoomModal = modal;
        requestAnimationFrame(() => {
          if (modal.parentElement !== document.body) {
            document.body.appendChild(modal);
          }
          this.zoomModal = modal;
        });
      }

      bindGallery() {
        if (!this.gallery) return;

        const main = this.gallery.querySelector('[data-gallery-main]');
        const thumbs = Array.from(this.gallery.querySelectorAll('[data-gallery-thumb]'));
        let activeIndex = thumbs.findIndex((thumb) => thumb.classList.contains('is-active'));
        if (activeIndex < 0) activeIndex = 0;

        const getGalleryItems = () => {
          if (thumbs.length) {
            return thumbs.map((thumb) => ({
              src: thumb.dataset.imageZoomSrc || thumb.dataset.imageSrc,
              alt: thumb.dataset.imageAlt || '',
            }));
          }

          const mainImage = main?.querySelector('img');
          if (!mainImage) return [];

          return [
            {
              src: mainImage.currentSrc || mainImage.src,
              alt: mainImage.alt || '',
            },
          ];
        };

        const setActive = (index) => {
          if (!thumbs.length) return;

          activeIndex = (index + thumbs.length) % thumbs.length;
          const thumb = thumbs[activeIndex];
          const image = main?.querySelector('img');

          thumbs.forEach((item) => item.classList.toggle('is-active', item === thumb));
          thumb.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });

          if (!image || !thumb.dataset.imageSrc) return;

          image.src = thumb.dataset.imageSrc;
          if (thumb.dataset.imageSrcset) {
            image.srcset = thumb.dataset.imageSrcset;
          } else {
            image.removeAttribute('srcset');
          }
          image.alt = thumb.dataset.imageAlt || image.alt;
        };

        this.gallery.addEventListener('click', (event) => {
          const thumb = event.target.closest('[data-gallery-thumb]');
          if (thumb) {
            const index = thumbs.indexOf(thumb);
            if (index >= 0) setActive(index);
            return;
          }

          if (event.target.closest('[data-gallery-prev]')) {
            event.preventDefault();
            setActive(activeIndex - 1);
            return;
          }

          if (event.target.closest('[data-gallery-next]')) {
            event.preventDefault();
            setActive(activeIndex + 1);
          }
        });

        const galleryMain = this.gallery.querySelector('.getfit-product-section__gallery-main');
        if (galleryMain && thumbs.length > 1) {
          let touchStartX = 0;

          galleryMain.addEventListener(
            'touchstart',
            (event) => {
              touchStartX = event.changedTouches[0].screenX;
            },
            { passive: true }
          );

          galleryMain.addEventListener(
            'touchend',
            (event) => {
              const touchEndX = event.changedTouches[0].screenX;
              const deltaX = touchStartX - touchEndX;

              if (Math.abs(deltaX) < 50) return;

              if (deltaX > 0) {
                setActive(activeIndex + 1);
              } else {
                setActive(activeIndex - 1);
              }
            },
            { passive: true }
          );
        }

        this.bindGalleryZoom({
          getItems: getGalleryItems,
          getActiveIndex: () => activeIndex,
        });
      }

      bindGalleryZoom({ getItems, getActiveIndex }) {
        const zoomButton = this.gallery?.querySelector('[data-gallery-zoom]');
        const modal = this.zoomModal;
        if (!zoomButton || !modal) return;

        const image = modal.querySelector('[data-gallery-zoom-image]');
        const prevButton = modal.querySelector('[data-gallery-zoom-prev]');
        const nextButton = modal.querySelector('[data-gallery-zoom-next]');
        let zoomIndex = 0;

        const updateZoomImage = () => {
          const items = getItems();
          if (!items.length || !image) return;

          zoomIndex = (zoomIndex + items.length) % items.length;
          const item = items[zoomIndex];

          image.src = item.src;
          image.alt = item.alt;
          image.removeAttribute('srcset');

          const hasMultiple = items.length > 1;
          if (prevButton) prevButton.hidden = !hasMultiple;
          if (nextButton) nextButton.hidden = !hasMultiple;
        };

        const openZoom = () => {
          zoomIndex = getActiveIndex();
          updateZoomImage();
          if (!modal.open) {
            if (typeof modal.showModal === 'function') {
              modal.showModal();
            } else {
              modal.setAttribute('open', '');
            }
            document.body.classList.add('overflow-hidden');
          }
        };

        const closeZoom = () => {
          if (modal.open) {
            modal.close();
          } else if (modal.hasAttribute('open')) {
            modal.removeAttribute('open');
            document.body.classList.remove('overflow-hidden');
          }
        };

        const stepZoom = (direction) => {
          const items = getItems();
          if (items.length <= 1) return;

          zoomIndex += direction;
          updateZoomImage();
        };

        zoomButton.addEventListener('click', (event) => {
          event.preventDefault();
          openZoom();
        });

        modal.addEventListener('close', () => {
          document.body.classList.remove('overflow-hidden');
          if (typeof removeTrapFocus === 'function') {
            removeTrapFocus(zoomButton);
          }
        });

        modal.addEventListener('cancel', (event) => {
          event.preventDefault();
          closeZoom();
        });

        modal.addEventListener('click', (event) => {
          if (event.target.closest('[data-gallery-zoom-close]')) {
            event.preventDefault();
            event.stopPropagation();
            closeZoom();
            return;
          }

          if (event.target.closest('[data-gallery-zoom-prev]')) {
            event.preventDefault();
            event.stopPropagation();
            stepZoom(-1);
            return;
          }

          if (event.target.closest('[data-gallery-zoom-next]')) {
            event.preventDefault();
            event.stopPropagation();
            stepZoom(1);
            return;
          }

          if (event.target === modal) {
            closeZoom();
          }
        });

        modal.addEventListener('keydown', (event) => {
          if (!modal.open) return;

          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            stepZoom(-1);
            return;
          }

          if (event.key === 'ArrowRight') {
            event.preventDefault();
            stepZoom(1);
          }
        });
      }

      bindReviewsLink() {
        const links = this.querySelectorAll('[data-reviews-link]');
        if (!links.length) return;

        links.forEach((link) => {
          link.addEventListener('click', (event) => {
            const href = link.getAttribute('href');
            if (!href?.startsWith('#')) return;

            event.preventDefault();

            const targetId = href.slice(1);
            let target =
              document.getElementById(targetId) ||
              document.querySelector('#judgeme_product_reviews, .jdgm-widget');

            if (!target) return;

            const headerHeight = Number.parseFloat(
              getComputedStyle(document.documentElement).getPropertyValue('--header-height') || '0'
            );
            const top = target.getBoundingClientRect().top + window.scrollY - headerHeight - 16;

            window.scrollTo({ top, behavior: 'smooth' });
          });
        });
      }

      bindBundles() {
        if (!this.bundleList || !this.quantityInput) return;

        const options = Array.from(this.bundleList.querySelectorAll('[data-bundle-option]'));

        const setQuantity = (quantity) => {
          this.quantityInput.value = quantity;
          this.quantityInput.dispatchEvent(new Event('change', { bubbles: true }));
        };

        const selectOption = (option) => {
          const quantity = option.dataset.quantity;
          const priceLabel = option.dataset.priceLabel;

          options.forEach((item) => {
            const isSelected = item === option;
            item.classList.toggle('is-selected', isSelected);
            const input = item.querySelector('input[type="radio"]');
            if (input) input.checked = isSelected;
          });

          if (quantity) setQuantity(quantity);
          if (this.buyNowPrice && priceLabel) this.buyNowPrice.textContent = priceLabel;
        };

        options.forEach((option) => {
          option.addEventListener('click', () => selectOption(option));
        });

        const defaultBundleIndex = Number.parseInt(this.dataset.defaultBundleIndex || '0', 10);
        const defaultOption =
          options.find((option) => option.classList.contains('is-selected')) ||
          options[Number.isNaN(defaultBundleIndex) ? 0 : defaultBundleIndex] ||
          options[0];

        if (defaultOption) selectOption(defaultOption);
      }

      bindBuyNow() {
        if (!this.buyNowButton || !this.productForm) return;

        this.buyNowButton.addEventListener('click', (event) => {
          event.preventDefault();

          if (
            this.buyNowButton.dataset.soldOut === 'true' ||
            this.buyNowButton.getAttribute('aria-disabled') === 'true'
          ) {
            return;
          }

          this.productFormComponent?.init?.();
          this.productForm.querySelector('input[name="return_to"]')?.remove();

          const variantInput = this.productForm.querySelector('[name="id"]');
          if (variantInput) variantInput.disabled = false;

          if (this.productFormComponent?.initialized) {
            this.productFormComponent.onSubmitHandler(event, { buyNow: false });
            return;
          }

          this.productForm.requestSubmit();
        });
      }
    }
  );
}
