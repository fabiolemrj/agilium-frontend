import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <section class="not-found">
      <p class="eyebrow">ERRO 404</p>
      <h1>Esta página não existe</h1>
      <p>O endereço não corresponde a uma área disponível no shell do Manager.</p>
      <a routerLink="/dashboard">Voltar ao painel <span aria-hidden="true">→</span></a>
    </section>
  `,
  styles: `
    .not-found {
      display: grid;
      justify-items: start;
      max-width: 650px;
      margin: 80px auto;
      padding: 42px;
      border: 1px solid #e2e9ea;
      border-radius: 18px;
      background: #fff;
    }

    .eyebrow {
      margin: 0 0 10px;
      color: #168075;
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.13em;
    }

    h1 {
      margin: 0 0 8px;
      color: #17212b;
      font-family: Manrope, 'DM Sans', sans-serif;
      font-size: 1.8rem;
      letter-spacing: -0.04em;
    }

    p:not(.eyebrow) {
      margin: 0;
      color: #71808a;
      line-height: 1.6;
    }

    a {
      margin-top: 24px;
      color: #147c73;
      font-size: 0.85rem;
      font-weight: 700;
    }
  `,
})
export class NotFoundPageComponent {}
