import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

interface ModulePageData {
  title: string;
  description: string;
  icon: string;
}

@Component({
  selector: 'app-module-placeholder-page',
  imports: [RouterLink],
  template: `
    <section class="page module-page">
      <a class="back-link" routerLink="/dashboard"><span aria-hidden="true">←</span> Voltar ao painel</a>

      <div class="module-heading">
        <span class="module-icon" aria-hidden="true">{{ page.icon }}</span>
        <div>
          <p class="eyebrow">MÓDULO DO MANAGER</p>
          <h1>{{ page.title }}</h1>
          <p class="description">{{ page.description }}</p>
        </div>
      </div>

      <section class="empty-state" aria-labelledby="empty-title">
        <div class="empty-art" aria-hidden="true">
          <span class="empty-art-main">{{ page.icon }}</span>
          <span class="empty-art-dot"></span>
        </div>
        <p class="eyebrow">PRÓXIMA FASE</p>
        <h2 id="empty-title">Módulo ainda não integrado</h2>
        <p>
          Esta rota é apenas parte do shell de navegação. Nenhum dado foi carregado ou alterado.
          A integração será feita após homologação e aprovação do contrato do módulo.
        </p>
        <span class="readonly-badge"><span aria-hidden="true">●</span> Sem conexão com API ou banco</span>
      </section>
    </section>
  `,
  styles: `
    .page {
      width: min(100%, 1160px);
      margin: 0 auto;
      padding: 38px 42px 56px;
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 28px;
      color: #6a7c84;
      font-size: 0.82rem;
      font-weight: 600;
    }

    .back-link:hover,
    .back-link:focus-visible {
      color: #147c73;
      outline: none;
    }

    .module-heading {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .module-icon {
      display: grid;
      flex: 0 0 auto;
      place-items: center;
      width: 54px;
      height: 54px;
      border-radius: 15px;
      background: #e2f2ef;
      color: #157b72;
      font-size: 1.45rem;
    }

    .eyebrow {
      margin: 0 0 7px;
      color: #71818c;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.13em;
    }

    h1,
    h2 {
      margin: 0;
      color: #17212b;
      font-family: Manrope, 'DM Sans', sans-serif;
      letter-spacing: -0.04em;
    }

    h1 {
      font-size: clamp(1.8rem, 3vw, 2.3rem);
      font-weight: 700;
    }

    .description {
      margin: 6px 0 0;
      color: #71808a;
      font-size: 0.9rem;
    }

    .empty-state {
      display: grid;
      justify-items: center;
      max-width: 720px;
      margin: 46px auto 0;
      padding: 50px 38px;
      border: 1px solid #e2e9ea;
      border-radius: 18px;
      background: #fff;
      text-align: center;
    }

    .empty-art {
      position: relative;
      display: grid;
      place-items: center;
      width: 78px;
      height: 78px;
      margin-bottom: 23px;
      border: 1px solid #d8ece8;
      border-radius: 24px;
      background: #edf7f5;
      color: #168075;
      font-size: 2rem;
    }

    .empty-art-dot {
      position: absolute;
      right: -3px;
      bottom: 1px;
      width: 17px;
      height: 17px;
      border: 3px solid #fff;
      border-radius: 50%;
      background: #d2a13f;
    }

    .empty-state h2 {
      margin-bottom: 9px;
      font-size: 1.25rem;
      font-weight: 700;
    }

    .empty-state > p:not(.eyebrow) {
      max-width: 500px;
      margin: 0;
      color: #78878e;
      font-size: 0.86rem;
      line-height: 1.65;
    }

    .readonly-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-top: 23px;
      padding: 8px 12px;
      border: 1px solid #e4e9eb;
      border-radius: 999px;
      color: #6d7e85;
      font-size: 0.75rem;
      font-weight: 600;
    }

    .readonly-badge span {
      color: #c4922e;
      font-size: 0.58rem;
    }

    @media (max-width: 620px) {
      .page {
        padding: 26px 18px 36px;
      }

      .empty-state {
        margin-top: 32px;
        padding: 38px 22px;
      }
    }
  `,
})
export class ModulePlaceholderPageComponent {
  private readonly route = inject(ActivatedRoute);

  protected readonly page: ModulePageData = {
    title: this.route.snapshot.data['title'] as string,
    description: this.route.snapshot.data['description'] as string,
    icon: this.route.snapshot.data['icon'] as string,
  };
}
