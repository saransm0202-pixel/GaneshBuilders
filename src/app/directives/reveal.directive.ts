import {
  AfterViewInit,
  Directive,
  ElementRef,
  Input,
  OnDestroy,
} from '@angular/core';

export type RevealVariant = 'up' | 'fade' | 'left' | 'right' | 'scale';

const VIEW_MARGIN = 60;

function isInViewport(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight || document.documentElement.clientHeight;
  const vw = window.innerWidth || document.documentElement.clientWidth;
  return (
    r.width > 0 &&
    r.height > 0 &&
    r.bottom > -VIEW_MARGIN &&
    r.top < vh + VIEW_MARGIN &&
    r.right > -VIEW_MARGIN &&
    r.left < vw + VIEW_MARGIN
  );
}

@Directive({
  selector: '[appReveal]',
  standalone: true,
})
export class RevealDirective implements AfterViewInit, OnDestroy {
  @Input() appReveal: RevealVariant = 'up';
  @Input() delay = 0;

  private readonly el: HTMLElement;
  private observer?: IntersectionObserver;
  private frame?: number;
  private scrolling = false;

  constructor(private elementRef: ElementRef<HTMLElement>) {
    this.el = elementRef.nativeElement;
  }

  ngAfterViewInit(): void {
    this.el.classList.add('reveal', `reveal-${this.appReveal}`);
    if (this.delay) {
      this.el.style.transitionDelay = `${this.delay}ms`;
    }

    if (isInViewport(this.el)) {
      this.reveal();
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            this.reveal();
          }
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px -20px 0px' },
    );
    this.observer.observe(this.el);

    // Fallback so elements that fast scroll / fling can never stay hidden.
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onScroll, { passive: true });
  }

  private readonly onScroll = (): void => {
    if (this.scrolling) {
      return;
    }
    this.scrolling = true;
    this.frame = requestAnimationFrame(() => {
      this.scrolling = false;
      this.frame = undefined;
      if (isInViewport(this.el)) {
        this.reveal();
      }
    });
  };

  private reveal(): void {
    this.el.classList.add('is-visible');
    this.el.style.transitionDelay = '';
    this.observer?.disconnect();
    this.observer = undefined;
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onScroll);
    if (this.frame !== undefined) {
      cancelAnimationFrame(this.frame);
      this.frame = undefined;
    }
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onScroll);
    if (this.frame !== undefined) {
      cancelAnimationFrame(this.frame);
      this.frame = undefined;
    }
  }
}