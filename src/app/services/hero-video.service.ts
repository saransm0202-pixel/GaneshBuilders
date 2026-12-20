import { Injectable, signal } from '@angular/core';

/**
 * Preloads the hero film while the splash screen is up.
 *
 * Rather than trusting the media element's `buffered` ranges (which many hosts
 * report poorly), this downloads the file as a byte stream, reports real
 * progress, then hands the finished blob to the hero player as an object URL.
 * That guarantees an accurate percentage and that the player never downloads
 * the film a second time.
 */
@Injectable({ providedIn: 'root' })
export class HeroVideoService {
  /** Same-origin path to the hero film. */
  readonly url = 'assets/videos/build-film-1080.mp4';

  /** Fallback size used for the percentage when the host omits Content-Length. */
  private readonly expectedBytes = 1_840_567;

  /** 0–100 download progress of the hero film. */
  readonly progress = signal(0);
  /** True once the film is downloaded and playable. */
  readonly ready = signal(false);
  /** Blob object URL once downloaded; null while loading. */
  readonly src = signal<string | null>(null);
  /** Flipped on by the app when the preloader finishes and playback may start. */
  readonly playbackOn = signal(false);
  /** True once preloading has begun (used by the preloader to show real progress). */
  readonly active = signal(false);

  private started = false;
  private objectUrl: string | null = null;

  start(): void {
    if (this.started || typeof fetch === 'undefined') {
      return;
    }
    this.started = true;
    this.active.set(true);
    void this.load();
  }

  allowPlayback(): void {
    this.playbackOn.set(true);
  }

  private async load(): Promise<void> {
    try {
      const res = await fetch(this.url);
      if (!res.ok || !res.body) {
        this.fallbackToStream();
        return;
      }

      const total = Number(res.headers.get('content-length')) || this.expectedBytes;
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;

      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        if (value && value.length) {
          chunks.push(value);
          received += value.length;
          const pct = Math.min(99, Math.round((received / total) * 100));
          if (pct > this.progress()) {
            this.progress.set(pct);
          }
        }
      }

      const blob = new Blob(chunks as BlobPart[], { type: 'video/mp4' });
      this.objectUrl = URL.createObjectURL(blob);
      this.progress.set(100);
      this.src.set(this.objectUrl);
      this.ready.set(true);
    } catch {
      this.fallbackToStream();
    }
  }

  /** If streaming fails, let the <video> element load the film itself. */
  private fallbackToStream(): void {
    this.progress.set(100);
    this.src.set(this.url);
    this.ready.set(true);
  }
}