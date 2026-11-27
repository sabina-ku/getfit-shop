class FaqSection extends HTMLElement {
  constructor() {
    super();
    this.searchInput = this.querySelector('[data-faq-search]');
    this.clearButton = this.querySelector('[data-faq-clear]');
    this.items = this.querySelectorAll('[data-faq-item]');
    this.emptyState = this.querySelector('[data-faq-empty]');

    this.searchInput?.addEventListener('input', this.onSearch.bind(this));
    this.clearButton?.addEventListener('click', this.onClear.bind(this));
  }

  onSearch() {
    const term = this.searchInput.value.toLowerCase().trim();
    let visibleCount = 0;

    this.items.forEach((item) => {
      const text = item.textContent.toLowerCase();
      const matches = !term || text.includes(term);
      item.hidden = !matches;
      if (matches) visibleCount += 1;
    });

    if (this.emptyState) {
      this.emptyState.hidden = visibleCount > 0 || !term;
    }
  }

  onClear(event) {
    event.preventDefault();
    this.searchInput.value = '';
    this.onSearch();
    this.searchInput.focus();
  }
}

customElements.define('faq-section', FaqSection);
