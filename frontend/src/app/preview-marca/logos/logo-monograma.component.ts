import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-logo-monograma',
  standalone: true,
  template: `
    <svg
      [attr.width]="size"
      [attr.height]="size"
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Monograma"
    >
      <rect x="4" y="4" width="88" height="88" rx="8" [attr.stroke]="color" stroke-width="3" />
      <path
        d="M24 72V24h16c12 0 20 7 20 24S52 72 40 72H24z"
        [attr.fill]="color"
      />
      <path
        d="M56 24v48M56 24l24 48M80 24v48"
        [attr.stroke]="accent"
        stroke-width="7"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  `,
})
export class LogoMonogramaComponent {
  @Input() color = 'currentColor';
  @Input() accent = 'currentColor';
  @Input() size = 80;
}
