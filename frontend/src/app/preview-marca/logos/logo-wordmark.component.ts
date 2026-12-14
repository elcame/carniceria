import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-logo-wordmark',
  standalone: true,
  template: `
    <svg
      [attr.width]="width"
      [attr.height]="height"
      viewBox="0 0 300 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      [attr.aria-label]="marca"
    >
      <text
        x="4"
        y="44"
        font-family="Fraunces, Georgia, serif"
        font-size="40"
        font-weight="500"
        [attr.fill]="color"
      >
        {{ parte1 }}
      </text>
      <text
        [attr.x]="parte1X"
        y="44"
        font-family="Fraunces, Georgia, serif"
        font-size="40"
        font-weight="700"
        [attr.fill]="color"
      >
        {{ parte2 }}
      </text>
      <circle [attr.cx]="puntoX" cy="16" r="5" [attr.fill]="accent" />
    </svg>
  `,
})
export class LogoWordmarkComponent {
  @Input() marca = 'DíaNeto';
  @Input() color = 'currentColor';
  @Input() accent = 'currentColor';
  @Input() width = 210;
  @Input() height = 44;

  get parte1(): string {
    if (this.marca === 'KiloVivo') return 'Kilo';
    if (this.marca === 'FiloClaro') return 'Filo';
    return 'Día';
  }

  get parte2(): string {
    if (this.marca === 'KiloVivo') return 'Vivo';
    if (this.marca === 'FiloClaro') return 'Claro';
    return 'Neto';
  }

  get parte1X(): number {
    if (this.marca === 'KiloVivo') return 98;
    if (this.marca === 'FiloClaro') return 95;
    return 90;
  }

  get puntoX(): number {
    if (this.marca === 'KiloVivo') return 82;
    if (this.marca === 'FiloClaro') return 78;
    return 76;
  }
}
