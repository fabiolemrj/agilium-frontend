import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';
import {
  SALES_REPORT_DETAILED_TAG,
  SALES_REPORT_SIMPLIFIED_TAG,
} from './sales-report.models';
import { STOCK_POSITION_REPORT_TAG } from './stock-position.models';
import { CASH_DIFFERENCE_REPORT_TAG } from './cash-difference.models';

interface ReportCard {
  title: string;
  description: string;
  route: string;
  tag: string;
  icon: string;
}

@Component({
  selector: 'app-reports-page',
  imports: [RouterLink],
  templateUrl: './reports-page.component.html',
  styleUrls: ['../shared/directory-page.scss', './reports-page.component.scss'],
})
export class ReportsPageComponent {
  private readonly auth = inject(AuthService);

  protected readonly cards: ReportCard[] = [
    {
      title: 'Lista de Vendas Detalhada',
      description:
        'Vendas do período com itens ativos e pagamentos de cada venda, totais e detalhamento por moeda.',
      route: '/reports/sales-detailed',
      tag: SALES_REPORT_DETAILED_TAG,
      icon: '▤',
    },
    {
      title: 'Lista de Vendas Simplificada',
      description:
        'Vendas do período com valor, acréscimos, descontos, devoluções, total, operador e ponto de venda.',
      route: '/reports/sales-simplified',
      tag: SALES_REPORT_SIMPLIFIED_TAG,
      icon: '▥',
    },
    {
      title: 'Posição de Estoque Geral',
      description:
        'Posição de estoque por produto com quantidade, custo médio, valor financeiro, quantidade mínima e situação.',
      route: '/reports/stock-position',
      tag: STOCK_POSITION_REPORT_TAG,
      icon: '▦',
    },
    {
      title: 'Diferença de Caixa',
      description:
        'Caixas fechados no período com diferença de fechamento, classificados como Faltando ou Sobrando.',
      route: '/reports/cash-difference',
      tag: CASH_DIFFERENCE_REPORT_TAG,
      icon: '▣',
    },
  ];

  protected readonly permissions = computed(
    () => this.auth.currentUser()?.permissions ?? [],
  );

  protected canOpen(card: ReportCard): boolean {
    return this.permissions().includes(card.tag);
  }
}
