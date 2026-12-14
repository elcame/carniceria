import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-logo-balanza',
  standalone: true,
  template: `
    <svg
      [attr.width]="width"
      [attr.height]="height"
      viewBox="0 0 280 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      [attr.aria-label]="marca"
    >
      <circle cx="40" cy="28" r="14" [attr.stroke]="accent" stroke-width="3.5" fill="none" />
      <circle cx="40" cy="28" r="5" [attr.fill]="accent" />
      <line x1="40" y1="42" x2="40" y2="58" [attr.stroke]="color" stroke-width="3.5" stroke-linecap="round" />
      <line x1="18" y1="46" x2="62" y2="46" [attr.stroke]="color" stroke-width="3.5" stroke-linecap="round" />
      <path d="M18 46l-9 12h18L18 46z" [attr.fill]="color" />
      <path d="M62 46l-9 12h18L62 46z" [attr.fill]="color" />
      <line x1="30" y1="58" x2="50" y2="58" [attr.stroke]="color" stroke-width="3.5" stroke-linecap="round" />
      <text
        x="84"
        y="48"
        font-family="Fraunces, Georgia, serif"
        font-size="34"
        font-weight="700"
        [attr.fill]="color"
      >
        {{ marca }}
      </text>
    </svg>
  `,
})
export class LogoBalanzaComponent {
  @Input() marca = 'DíaNeto';
  @Input() color = 'currentColor';
  @Input() accent = 'currentColor';
  @Input() width = 240;
  @Input() height = 62;
}
