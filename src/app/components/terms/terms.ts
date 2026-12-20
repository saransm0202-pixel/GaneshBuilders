import { Component, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { SiteConfigService } from '../../services/site-config.service';

@Component({
  selector: 'app-terms',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './terms.html',
  styleUrl: '../../shared/legal.scss',
})
export class TermsComponent {
  private readonly title = inject(Title);
  readonly config = inject(SiteConfigService);

  readonly updatedAt = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  constructor() {
    this.title.setTitle('Terms & Conditions | Ganesh Builders');
  }
}