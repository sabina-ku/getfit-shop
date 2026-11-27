class TickerSection extends HTMLElement {
  static GAP = 20;

  constructor() {
    super();
    this.track = this.querySelector('.ticker-section__track');
    this.onResize = this.refresh.bind(this);
    this.resizeObserver = null;
  }

  connectedCallback() {
    if (!this.track) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    this.refresh();
    window.addEventListener('resize', this.onResize);

    if ('ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(this.onResize);
      this.resizeObserver.observe(this);
      this.resizeObserver.observe(this.track);
    }

    if (document.fonts?.ready) {
      document.fonts.ready.then(this.onResize);
    }

    this.track.querySelectorAll('img').forEach((image) => {
      if (!image.complete) {
        image.addEventListener('load', this.onResize, { once: true });
      }
    });
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
  }

  refresh() {
    if (!this.track) return;

    const sourceSet = this.track.querySelector('[data-ticker-set]');
    if (!sourceSet) return;

    this.track.querySelectorAll('.ticker-section__set:not([data-ticker-set])').forEach((set) => {
      set.remove();
    });

    const containerWidth = this.offsetWidth;
    const setWidth = sourceSet.offsetWidth;
    const loopWidth = setWidth + TickerSection.GAP;
    const minTrackWidth = containerWidth + loopWidth;

    let cloneCount = 1;
    while (this.track.scrollWidth < minTrackWidth && cloneCount < 24) {
      const clone = sourceSet.cloneNode(true);
      clone.removeAttribute('data-ticker-set');
      clone.setAttribute('aria-hidden', 'true');
      this.track.appendChild(clone);
      cloneCount += 1;
    }

    if (cloneCount === 1) {
      const clone = sourceSet.cloneNode(true);
      clone.removeAttribute('data-ticker-set');
      clone.setAttribute('aria-hidden', 'true');
      this.track.appendChild(clone);
    }

    this.style.setProperty('--ticker-loop-width', `${loopWidth}px`);

    const speed = parseFloat(this.dataset.speed) || 40;
    const duration = Math.max(loopWidth / speed, 10);
    this.style.setProperty('--ticker-speed', `${duration}s`);
  }
}

customElements.define('ticker-section', TickerSection);
