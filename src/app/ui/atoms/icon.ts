import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

const PATHS = {
  flame: '<path d="M12.5 2.5c.4 3.800 5.500 5.800 5.500 11a6 6 0 0 1-12 0c0-2.300 1.100-4 2.300-5.200.3 1.600 1 2.600 2 3-.6-3.200.3-6.500 2.200-8.800z"/><path d="M12 19.500c-1.500 0-2.300-1-2.300-2.300 0-1.400 1.300-2 2-3.400 1.500 1 2.600 2 2.600 3.500 0 1.200-.8 2.200-2.300 2.200z"/>',
  spear: '<path d="M3 21 14.500 9.500"/><path d="M14.500 9.500 15.500 5 21 3l-2 5.500z"/><path d="M5 15.500 8.500 19M7 13.500l3.500 3.500"/>',
  drum: '<rect x="8" y="3" width="8" height="18" rx="2.500"/><path d="M12 7v10"/><path d="M2.500 6 8 10M21.500 6 16 10"/>',
  circle: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="4" r="1.700"/><circle cx="12" cy="20" r="1.700"/><circle cx="4" cy="12" r="1.700"/><circle cx="20" cy="12" r="1.700"/><path d="M7 5.500A8 8 0 0 0 5.300 7.300M17 5.500a8 8 0 0 1 1.700 1.800M7 18.500a8 8 0 0 1-1.700-1.800M17 18.500a8 8 0 0 0 1.700-1.800"/>',
  heart: '<path d="M12 20.500C5 16 2.500 12.500 2.500 8.800A4.800 4.800 0 0 1 12 7a4.800 4.800 0 0 1 9.500 1.800c0 3.700-2.500 7.200-9.500 11.700z"/><path d="M6 12h3l1.500-3 2.500 5.500 1.500-2.500H18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="1.500"/><path d="m3.500 6.500 8.500 7 8.500-7"/>',
  lock: '<rect x="4.500" y="10.500" width="15" height="10" rx="1.500"/><path d="M8 10.500V7a4 4 0 0 1 8 0v3.500M12 14.500v2"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="1.500"/><circle cx="8.500" cy="9" r="1.700"/><path d="m3.500 17 5.500-5 4 3.500 3-2.500 4.500 4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.500c.8-4 3.800-6 8-6s7.200 2 8 6"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  calendar: '<rect x="3.500" y="5" width="17" height="15.500" rx="1.500"/><path d="M3.500 10h17M8 2.500V7M16 2.500V7"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  left: '<path d="M15 4l-8 8 8 8"/>',
  right: '<path d="M9 4l8 8-8 8"/>',
} as const;
export type IconName = keyof typeof PATHS;

@Component({
  selector: 'app-icon',
  template: '',
  styles: ':host { display: inline-block; flex: none; width: 24px; height: 24px; }',
  host: { 'aria-hidden': 'true', '[innerHTML]': 'svg()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  private readonly sanitizer = inject(DomSanitizer);
  readonly name = input.required<IconName>();
  // Tracés constants, écrits ci-dessus : aucune donnée extérieure ne passe ici
  protected readonly svg = computed(() => this.sanitizer.bypassSecurityTrustHtml(
    `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[this.name()]}</svg>`,
  ));
}
