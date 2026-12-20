import {
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { SiteDataService } from '../../services/site-data.service';
import { PackageService } from '../../services/package.service';
import { RevealDirective } from '../../directives/reveal.directive';
import { ConstructionPackage, PackageSpecSection } from '../../models/site.models';
import { IPackage, IPackageSpecType } from '../../models/package.model';
import { Router } from '@angular/router';

export type PackageCategory = 'residential' | 'commercial';

const RES_ICONS: ConstructionPackage['icon'][] = ['home', 'spark', 'crown', 'search'];
const COM_ICONS: ConstructionPackage['icon'][] = ['building', 'store', 'tower'];

@Component({
  selector: 'app-packages',
  standalone: true,
  imports: [RevealDirective],
  templateUrl: './packages.html',
  styleUrl: './packages.scss',
})
export class PackagesComponent implements OnInit {
  private readonly data = inject(SiteDataService);
  private readonly packageService = inject(PackageService);
  private readonly router = inject(Router);

  readonly residential = signal<ConstructionPackage[]>([]);
  readonly commercial = signal<ConstructionPackage[]>([]);
  readonly loading = signal(true);

  readonly category = signal<PackageCategory>('residential');
  readonly dragging = signal(false);

  private readonly specTypes = signal<IPackageSpecType[]>([]);
  readonly specModalPkg = signal<ConstructionPackage | null>(null);
  readonly specTab = signal(0);

  private readonly track = viewChild<ElementRef<HTMLElement>>('track');
  private readonly thumb = viewChild<ElementRef<HTMLElement>>('thumb');
  private drag?: { pointerId: number; startX: number; startY: number };
  private suppressClickUntil = 0;

  private readonly onTrackSuppressClick = (event: Event): void => {
    if (performance.now() < this.suppressClickUntil) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  };

  onTrackPointerDown(event: PointerEvent): void {
    this.drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
  }

  onTrackPointerMove(event: PointerEvent): void {
    const drag = this.drag;
    const trackEl = this.track()?.nativeElement;
    const thumbEl = this.thumb()?.nativeElement;
    if (!drag || !trackEl || !thumbEl || event.pointerId !== drag.pointerId) {
      return;
    }
    if (!this.dragging()) {
      const moved = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY,
      );
      if (moved < 6) {
        return;
      }
      trackEl.setPointerCapture(event.pointerId);
      trackEl.addEventListener('click', this.onTrackSuppressClick, true);
      this.dragging.set(true);
    }

    const rect = trackEl.getBoundingClientRect();
    const thumbW = thumbEl.offsetWidth;
    const padding = 5;
    let x =
      event.clientX - rect.left - thumbW / 2 - padding;
    x = Math.max(0, Math.min(rect.width - thumbW - padding * 2, x));
    thumbEl.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;

    const mid = rect.left + rect.width / 2;
    if (event.clientX < mid) {
      if (this.category() !== 'residential') {
        this.category.set('residential');
      }
    } else if (this.category() !== 'commercial') {
      this.category.set('commercial');
    }
  }

  onTrackPointerUp(event: PointerEvent): void {
    const drag = this.drag;
    const trackEl = this.track()?.nativeElement;
    const thumbEl = this.thumb()?.nativeElement;
    if (!drag || !trackEl || !thumbEl || event.pointerId !== drag.pointerId) {
      return;
    }
    this.drag = undefined;
    if (!this.dragging()) {
      return;
    }
    const rect = trackEl.getBoundingClientRect();
    this.category.set(
      event.clientX < rect.left + rect.width / 2 ? 'residential' : 'commercial',
    );
    thumbEl.style.transform = '';
    this.dragging.set(false);
    this.suppressClickUntil = performance.now() + 80;
    trackEl.removeEventListener('click', this.onTrackSuppressClick, true);
    try {
      trackEl.releasePointerCapture(event.pointerId);
    } catch {
      /* no-op */
    }
  }

  ngOnInit(): void {
    this.packageService.getPackageSpecTypes().subscribe({
      next: (types) => this.specTypes.set(types),
      error: () => this.specTypes.set([]),
      complete: () => this.loadPackages(),
    });
  }

  private loadPackages(): void {
    this.packageService.getPackages().subscribe({
      next: (rows) => {
        const active = rows.filter((p) => p.isActive);
        const byType = (wanted: string) =>
          active.filter(
            (p) => (p.constructionType ?? '').toLowerCase() === wanted,
          );
        this.residential.set(this.toCards(byType('residential'), 'residential'));
        this.commercial.set(this.toCards(byType('commercial'), 'commercial'));
        this.loading.set(false);
      },
      error: () => {
        this.residential.set(this.data.packages);
        this.commercial.set(this.data.commercialPackages);
        this.loading.set(false);
      },
    });
  }

  private toCards(rows: IPackage[], category: PackageCategory): ConstructionPackage[] {
    const icons = category === 'residential' ? RES_ICONS : COM_ICONS;
    return rows
      .slice()
      .sort((a, b) => a.packageId - b.packageId)
      .map((p, idx): ConstructionPackage => {
        const priced = p.packagePrice != null;
        return {
          id: `p-${p.packageId}`,
          name: p.packageName,
          tagline: p.description ?? '',
          price: priced ? `₹${p.packagePrice!.toLocaleString('en-IN')}` : "Let's discuss",
          priceNote: priced ? '/ Sq.Ft' : 'Your Plan',
          features: p.features.filter((f) => f.isActive).map((f) => f.feature),
          cta: 'Get Estimate',
          highlighted: rows.length > 1 && idx === 1,
          icon: icons[Math.min(idx, icons.length - 1)],
          specs: this.toSpecSections(p),
        };
      });
  }

  private toSpecSections(pkg: IPackage): PackageSpecSection[] {
    const groups = new Map<number, PackageSpecSection>();
    const specs = (pkg.specs ?? []).filter(
      (s) => s.isActive && s.specLabel && s.specValue,
    );
    for (const s of specs) {
      const key = s.specTypeId ?? 0;
      if (!groups.has(key)) {
        const type = this.specTypes().find(
          (t) => t.packageSpecTypeId === s.specTypeId,
        );
        groups.set(key, { heading: type?.packageSpecType ?? 'General', items: [] });
      }
      groups.get(key)!.items.push({
        label: s.specLabel.trim(),
        value: s.specValue.trim(),
      });
    }
    return [...groups.values()];
  }

  openSpecs(pkg: ConstructionPackage): void {
    this.specTab.set(0);
    this.specModalPkg.set(pkg);
  }

  closeSpecs(): void {
    this.specModalPkg.set(null);
  }

  readonly activeSpecSection = computed<PackageSpecSection | null>(() => {
    const pkg = this.specModalPkg();
    if (!pkg?.specs?.length) {
      return null;
    }
    const idx = Math.min(this.specTab(), pkg.specs.length - 1);
    return pkg.specs[idx];
  });

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.specModalPkg()) {
      this.closeSpecs();
    }
  }

  readonly activePackages = computed<ConstructionPackage[]>(() =>
    this.category() === 'residential' ? this.residential() : this.commercial(),
  );

  readonly switchNote = computed(() =>
    this.category() === 'residential'
      ? 'For your dream home — choose a plan that fits your family and budget.'
      : 'For offices, shops, showrooms & clinics — built to serve your business.',
  );

  setCategory(cat: PackageCategory): void {
    this.category.set(cat);
  }

  onCta(pkg: ConstructionPackage): void {
    if (pkg.id != 'custom') {
      this.router.navigate(['/estimate']);
      return;
    }
    this.scrollTo('contact');
  }

  private scrollTo(target: string): void {
    const el = document.getElementById(target);
    if (!el) {
      return;
    }
    const top = el.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top, behavior: 'smooth' });
  }
}