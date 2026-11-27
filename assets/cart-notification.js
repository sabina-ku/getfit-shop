function updateCartIconBubble(parsedState) {
  const cartIcon = document.getElementById('cart-icon-bubble');
  const sectionHTML = parsedState?.sections?.['cart-icon-bubble'];
  if (!cartIcon || !sectionHTML) return;

  const sectionContent = new DOMParser()
    .parseFromString(sectionHTML, 'text/html')
    .querySelector('.shopify-section');

  if (!sectionContent) return;

  cartIcon.innerHTML = sectionContent.innerHTML;
  syncMenuDrawerCartBubble(sectionContent);
}

function syncMenuDrawerCartBubble(sourceContent) {
  const drawerCartLink = document.getElementById('menu-drawer-cart-icon-bubble');
  const drawerCartTotal = document.querySelector('.menu-drawer__getfit-cart-total');
  if (!drawerCartLink) return;

  const sourceRoot = sourceContent || document.getElementById('cart-icon-bubble');
  if (!sourceRoot) return;

  const sourceCount = sourceRoot.querySelector('.header__cart-count');
  const sourceTotal = sourceRoot.querySelector('.header__cart-total');
  let drawerCount = drawerCartLink.querySelector('.menu-drawer__getfit-cart-count');

  if (sourceTotal && drawerCartTotal) {
    drawerCartTotal.textContent = sourceTotal.textContent;
  }

  if (sourceCount) {
    if (!drawerCount) {
      drawerCount = document.createElement('span');
      drawerCount.className = 'menu-drawer__getfit-cart-count';
      drawerCount.setAttribute('aria-hidden', 'true');
      drawerCartLink.querySelector('.menu-drawer__getfit-cart-icon')?.appendChild(drawerCount);
    }
    drawerCount.textContent = sourceCount.textContent;
  } else if (drawerCount) {
    drawerCount.remove();
  }
}

function refreshCartIconBubble() {
  const cartIcon = document.getElementById('cart-icon-bubble');
  if (!cartIcon) return Promise.resolve();

  const url = `${window.location.pathname}?sections=cart-icon-bubble`;

  return fetch(url)
    .then((response) => response.json())
    .then((sections) => {
      updateCartIconBubble({ sections });
    })
    .catch((error) => {
      console.error(error);
    });
}

let cartIconBubbleRefreshToken = 0;

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;

  const token = ++cartIconBubbleRefreshToken;
  refreshCartIconBubble().then(() => {
    if (token !== cartIconBubbleRefreshToken) return;
  });
});

function getCartRequestSectionIds() {
  if (document.querySelector('cart-drawer')) {
    return ['cart-drawer', 'cart-icon-bubble'];
  }

  return ['cart-icon-bubble', 'cart-notification-product', 'cart-notification-button'];
}

class CartNotification extends HTMLElement {
  constructor() {
    super();

    this.notification = document.getElementById('cart-notification');
    this.header = document.querySelector('sticky-header');
    this.onBodyClick = this.handleBodyClick.bind(this);

    if (!this.notification) return;

    this.notification.addEventListener('keyup', (evt) => evt.code === 'Escape' && this.close());
    this.querySelectorAll('button[type="button"]').forEach((closeButton) =>
      closeButton.addEventListener('click', this.close.bind(this))
    );
  }

  open() {
    if (!this.notification) return;

    this.notification.classList.add('animate', 'active');

    this.notification.addEventListener(
      'transitionend',
      () => {
        this.notification.focus();
        trapFocus(this.notification);
      },
      { once: true }
    );

    document.body.addEventListener('click', this.onBodyClick);
  }

  close() {
    if (!this.notification) return;

    this.notification.classList.remove('active');
    document.body.removeEventListener('click', this.onBodyClick);

    removeTrapFocus(this.activeElement);
  }

  renderContents(parsedState) {
    if (!parsedState) return;

    this.cartItemKey = parsedState.key;

    this.getSectionsToRender().forEach((section) => {
      const sectionHTML = parsedState.sections?.[section.id];
      if (!sectionHTML) return;

      const sectionElement = document.getElementById(section.id);
      if (!sectionElement) return;

      const sectionContent = this.getSectionInnerHTML(sectionHTML, section.selector);
      if (sectionContent == null) return;

      sectionElement.innerHTML = sectionContent;
    });

    updateCartIconBubble(parsedState);

    if (this.header) this.header.reveal();
    this.open();
  }

  getSectionsToRender() {
    return [
      {
        id: 'cart-notification-product',
        selector: `[id="cart-notification-product-${this.cartItemKey}"]`,
      },
      {
        id: 'cart-notification-button',
        selector: '.shopify-section',
      },
    ];
  }

  getSectionInnerHTML(html, selector = '.shopify-section') {
    if (!html) return null;

    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const selected = selector ? parsed.querySelector(selector) : parsed.body;

    return selected ? selected.innerHTML : null;
  }

  handleBodyClick(evt) {
    const target = evt.target;
    if (target !== this.notification && !target.closest('cart-notification')) {
      const disclosure = target.closest('details-disclosure, header-menu');
      this.activeElement = disclosure ? disclosure.querySelector('summary') : null;
      this.close();
    }
  }

  setActiveElement(element) {
    this.activeElement = element;
  }
}

customElements.define('cart-notification', CartNotification);
