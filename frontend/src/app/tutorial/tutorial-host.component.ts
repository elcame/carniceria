import { Component, OnInit, inject } from '@angular/core';
import { TutorialService } from './tutorial.service';
import { TutorialNubeComponent } from './nubes/tutorial-nube.component';

@Component({
  selector: 'app-tutorial-host',
  standalone: true,
  imports: [TutorialNubeComponent],
  template: `
    @if (tutorial.abierto() && tutorial.pasoActual(); as paso) {
      <app-tutorial-nube
        [paso]="paso"
        [numero]="tutorial.numero()"
        [total]="tutorial.total()"
        [puedeAvanzar]="tutorial.puedeAvanzar()"
        (siguiente)="tutorial.siguiente()"
        (anterior)="tutorial.anterior()"
        (saltarPaso)="tutorial.saltarPaso()"
        (saltar)="tutorial.saltar()"
      />
    }
  `,
})
export class TutorialHostComponent implements OnInit {
  readonly tutorial = inject(TutorialService);

  ngOnInit() {
    setTimeout(() => this.tutorial.start(false), 350);
  }
}
