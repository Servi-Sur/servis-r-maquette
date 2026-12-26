import { Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

@Injectable()
export class TitreServisur extends TitleStrategy {
  constructor(private readonly title: Title) {
    super();
  }
  override updateTitle(etat: RouterStateSnapshot): void {
    const t = this.buildTitle(etat);
    this.title.setTitle(t ? `${t} · Servisûr (maquette)` : 'Servisûr (maquette)');
  }
}
