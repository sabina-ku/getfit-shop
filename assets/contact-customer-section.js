class ContactCustomerSection extends HTMLElement {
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

if (!customElements.get('contact-customer-section')) {
  customElements.define('contact-customer-section', ContactCustomerSection);
}
