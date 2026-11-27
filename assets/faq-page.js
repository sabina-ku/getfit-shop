class FaqPage extends HTMLElement {
  constructor() {
    super();
    this.onCloseClick = this.onCloseClick.bind(this);
  }

  connectedCallback() {
    this.addEventListener('click', this.onCloseClick);
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.onCloseClick);
  }

  onCloseClick(event) {
    const closeButton = event.target.closest('[data-faq-close]');
    if (!closeButton) return;

    event.preventDefault();
    event.stopPropagation();

    const item = closeButton.closest('details');
    if (item) item.open = false;
  }
}

if (!customElements.get('faq-page')) {
  customElements.define('faq-page', FaqPage);
}
