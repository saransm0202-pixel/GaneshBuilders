import { Component, Input, computed, inject, signal } from '@angular/core';
import { SiteConfigService } from '../../services/site-config.service';
import { HeroVideoService } from '../../services/hero-video.service';

@Component({
  selector: 'app-preloader',
  standalone: true,
  templateUrl: './preloader.html',
  styleUrl: './preloader.scss',
  host: {
    '[class.preloader--hidden]': 'dismissed',
  },
})
export class PreloaderComponent {
  @Input() dismissed = false;

  readonly siteConfig = inject(SiteConfigService);

  readonly initial = 'GB';
  readonly tagline = 'Building Dreams · Creating Homes';

  private readonly heroVideo = inject(HeroVideoService);
  private readonly fallbackPct = signal(0);

  /** Real film progress on the home page, otherwise a quick cosmetic count-up. */
  readonly pct = computed(() =>
    this.heroVideo.active() ? this.heroVideo.progress() : this.fallbackPct(),
  );

  readonly progressText = computed(() => this.pct().toString().padStart(3, '0'));

  private timer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    let v = 0;
    this.timer = setInterval(() => {
      v = Math.min(100, v + Math.floor(Math.random() * 8) + 4);
      this.fallbackPct.set(v);
      if (v >= 100) {
        clearInterval(this.timer!);
        this.timer = null;
      }
    }, 110);
  }

  ngOnDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }
}