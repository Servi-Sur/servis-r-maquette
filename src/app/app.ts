import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BarreDemo } from './demo/barre/barre-demo.component';
import { VisitePanneau } from './demo/visite/visite.component';
import { Hauteur } from './socle/ui/hauteur.directive';
import { RetoursComponent } from './socle/ui/retours.component';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, BarreDemo, Hauteur, VisitePanneau, RetoursComponent],
  template: `
    <a class="lien-evitement" href="#contenu" (click)="allerAuContenu($event)">Aller au contenu</a>
    <app-barre-demo appHauteur="--hauteur-demo" />
    <div id="contenu" tabindex="-1"><router-outlet /></div>
    <app-visite />
    <app-retours />
  `,
})
export class App {
  protected allerAuContenu(e: Event): void {
    e.preventDefault();
    document.getElementById('contenu')?.focus();
  }
}
