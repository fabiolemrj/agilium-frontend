import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface QuickLink {
  label: string;
  route: string;
  icon: string;
  description: string;
}

@Component({
  selector: 'app-dashboard-page',
  imports: [RouterLink],
  template: `
    <section class="page dashboard-page">
      <div class="page-heading">
        <div>
          <p class="eyebrow">VISÃO GERAL</p>
          <h1>Painel</h1>
          <p class="page-description">
            A estrutura inicial do Agilium Manager está pronta para receber os módulos homologados.
          </p>
        </div>
        <span class="demo-badge"><span aria-hidden="true"></span> Ambiente de demonstração</span>
      </div>

      <section class="connection-card" aria-labelledby="connection-title">
        <div class="connection-icon" aria-hidden="true">↗</div>
        <div class="connection-copy">
          <p class="eyebrow">STATUS DA APLICAÇÃO</p>
          <h2 id="connection-title">Ainda sem conexão com dados reais</h2>
          <p>
            Este shell não consulta a API nem o banco. Os módulos serão ligados depois da
            homologação de autenticação e dos contratos de dados.
          </p>
        </div>
        <span class="connection-state">Não conectado</span>
      </section>

      <div class="section-heading">
        <div>
          <p class="eyebrow">NAVEGAÇÃO</p>
          <h2>Áreas do Manager</h2>
        </div>
        <span class="section-caption">Estrutura inicial · sem dados de produção</span>
      </div>

      <div class="module-grid">
        @for (link of quickLinks; track link.route) {
          <a class="module-card" [routerLink]="link.route">
            <span class="module-icon" aria-hidden="true">{{ link.icon }}</span>
            <span class="module-card-copy">
              <strong>{{ link.label }}</strong>
              <span>{{ link.description }}</span>
            </span>
            <span class="module-arrow" aria-hidden="true">↗</span>
          </a>
        }
      </div>
    </section>
  `,
  styles: `
    .page {
      width: min(100%, 1160px);
      margin: 0 auto;
      padding: 38px 42px 56px;
    }

    .page-heading,
    .section-heading {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 24px;
    }

    .eyebrow {
      margin: 0 0 9px;
      color: #71818c;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.13em;
    }

    h1,
    h2,
    p {
      margin-top: 0;
    }

    h1,
    h2 {
      font-family: Manrope, 'DM Sans', sans-serif;
      color: #17212b;
    }

    h1 {
      margin-bottom: 8px;
      font-size: clamp(2rem, 3vw, 2.45rem);
      font-weight: 700;
      letter-spacing: -0.055em;
    }

    .page-description {
      margin-bottom: 0;
      color: #71808a;
      font-size: 0.92rem;
    }

    .demo-badge,
    .connection-state {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      border: 1px solid #dfe8e8;
      border-radius: 999px;
      background: #fff;
      color: #52636d;
      font-size: 0.76rem;
      font-weight: 600;
      white-space: nowrap;
    }

    .demo-badge {
      padding: 9px 13px;
    }

    .demo-badge span {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #d3a13a;
    }

    .connection-card {
      display: flex;
      align-items: center;
      gap: 20px;
      margin-top: 32px;
      padding: 23px 25px;
      border: 1px solid #dce8e7;
      border-radius: 16px;
      background: linear-gradient(110deg, #f1f8f6, #fff 72%);
    }

    .connection-icon,
    .module-icon {
      display: grid;
      flex: 0 0 auto;
      place-items: center;
      width: 46px;
      height: 46px;
      border-radius: 13px;
      background: #e2f2ef;
      color: #157b72;
      font-size: 1.25rem;
      font-weight: 600;
    }

    .connection-copy {
      flex: 1;
    }

    .connection-copy .eyebrow {
      margin-bottom: 5px;
      color: #598780;
    }

    .connection-copy h2 {
      margin: 0 0 5px;
      font-size: 1rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }

    .connection-copy > p:last-child {
      max-width: 740px;
      margin: 0;
      color: #687b83;
      font-size: 0.83rem;
      line-height: 1.55;
    }

    .connection-state {
      padding: 7px 11px;
      color: #7a858b;
    }

    .section-heading {
      align-items: flex-end;
      margin: 38px 0 17px;
    }

    .section-heading .eyebrow {
      margin-bottom: 5px;
    }

    .section-heading h2 {
      margin-bottom: 0;
      font-size: 1.18rem;
      font-weight: 700;
      letter-spacing: -0.035em;
    }

    .section-caption {
      color: #8a969d;
      font-size: 0.76rem;
    }

    .module-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }

    .module-card {
      display: flex;
      align-items: center;
      min-height: 104px;
      gap: 14px;
      padding: 17px;
      border: 1px solid #e4e9eb;
      border-radius: 14px;
      background: #fff;
      transition:
        border-color 150ms ease,
        box-shadow 150ms ease,
        transform 150ms ease;
    }

    .module-card:hover,
    .module-card:focus-visible {
      transform: translateY(-2px);
      border-color: #b6d9d4;
      box-shadow: 0 10px 24px rgb(22 61 67 / 7%);
      outline: none;
    }

    .module-icon {
      width: 40px;
      height: 40px;
      border-radius: 11px;
      font-size: 1.1rem;
    }

    .module-card-copy {
      display: grid;
      flex: 1;
      gap: 5px;
    }

    .module-card-copy strong {
      color: #273640;
      font-size: 0.86rem;
      font-weight: 700;
    }

    .module-card-copy > span {
      color: #839098;
      font-size: 0.75rem;
      line-height: 1.4;
    }

    .module-arrow {
      align-self: flex-start;
      color: #9aa8ad;
    }

    @media (max-width: 920px) {
      .page {
        padding: 30px 26px 42px;
      }

      .module-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    @media (max-width: 620px) {
      .page {
        padding: 26px 18px 36px;
      }

      .page-heading,
      .section-heading {
        align-items: flex-start;
        flex-direction: column;
      }

      .demo-badge {
        margin-top: 2px;
      }

      .connection-card {
        align-items: flex-start;
        flex-wrap: wrap;
        gap: 14px;
        padding: 18px;
      }

      .connection-copy {
        flex-basis: calc(100% - 60px);
      }

      .connection-state {
        margin-left: 60px;
      }

      .module-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class DashboardPageComponent {
  protected readonly quickLinks: QuickLink[] = [
    {
      label: 'Produtos e preços',
      route: '/products',
      icon: '▦',
      description: 'Catálogo e preços',
    },
    {
      label: 'Clientes',
      route: '/customers',
      icon: '◎',
      description: 'Cadastros e relacionamento',
    },
    {
      label: 'Unidades',
      route: '/units',
      icon: '▥',
      description: 'Siglas e descrições de unidades',
    },
    {
      label: 'Grupos de produtos',
      route: '/product-groups',
      icon: '▬',
      description: 'Grupos e subgrupos do catálogo',
    },
    {
      label: 'Departamentos',
      route: '/product-departments',
      icon: '▭',
      description: 'Departamentos do catálogo',
    },
    {
      label: 'Marcas',
      route: '/product-brands',
      icon: '◈',
      description: 'Marcas do catálogo',
    },
    {
      label: 'Estoque',
      route: '/inventory',
      icon: '□',
      description: 'Saldos e movimentações',
    },
    {
      label: 'Compras',
      route: '/purchases',
      icon: '↙',
      description: 'Entradas e fornecedores',
    },
    {
      label: 'Motivos de devolução',
      route: '/return-reasons',
      icon: '↩',
      description: 'Motivos usados nas devoluções',
    },
    {
      label: 'Pontos de venda',
      route: '/pdvs',
      icon: '◉',
      description: 'Caixas, máquinas e periféricos',
    },
    {
      label: 'Moedas',
      route: '/currencies',
      icon: '◍',
      description: 'Formas de pagamento do PDV',
    },
    {
      label: 'Funcionários',
      route: '/employees',
      icon: '☺',
      description: 'Equipe, turnos e acesso ao sistema',
    },
    {
      label: 'Caixa e turnos',
      route: '/cash',
      icon: '▣',
      description: 'Operação de caixa',
    },
    {
      label: 'Relatórios',
      route: '/reports',
      icon: '▤',
      description: 'Consultas gerenciais',
    },
  ];
}
