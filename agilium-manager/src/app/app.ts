import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './auth.service';

interface NavigationItem {
  label: string;
  route: string;
  icon: string;
}

interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly mobileNavOpen = signal(false);
  protected readonly currentUser = this.auth.currentUser;
  protected readonly currentCompany = this.auth.currentCompany;
  protected readonly companyLabel = computed(() => {
    const user = this.currentUser();
    if (!user) {
      return null;
    }

    const company = this.currentCompany();
    const name = company?.displayName?.trim() ?? '';
    return name.length > 0 ? name : 'Empresa';
  });

  protected readonly navigationGroups: NavigationGroup[] = [
    {
      label: 'Visão geral',
      items: [{ label: 'Painel', route: '/dashboard', icon: '⌂' }],
    },
    {
      label: 'Cadastros',
      items: [
        { label: 'Produtos e preços', route: '/products', icon: '▦' },
        { label: 'Grupos de produtos', route: '/product-groups', icon: '▬' },
        { label: 'Departamentos', route: '/product-departments', icon: '▭' },
        { label: 'Marcas', route: '/product-brands', icon: '◈' },
        { label: 'Clientes', route: '/customers', icon: '◎' },
        { label: 'Fornecedores', route: '/suppliers', icon: '⇄' },
        { label: 'Unidades', route: '/units', icon: '▥' },
        { label: 'Pontos de venda', route: '/pdvs', icon: '◉' },
        { label: 'Moedas', route: '/currencies', icon: '◍' },
        { label: 'Funcionários', route: '/employees', icon: '☺' },
        { label: 'Usuários', route: '/users', icon: '♙' },
        { label: 'Perfis e permissões', route: '/profiles', icon: '◆' },
        { label: 'Empresas e acessos', route: '/companies', icon: '▤' },
      ],
    },
    {
      label: 'Operações',
      items: [
        { label: 'Estoque', route: '/inventory', icon: '□' },
        { label: 'Inventário', route: '/inventory-counts', icon: '▩' },
        { label: 'Perdas e sobras', route: '/losses', icon: '△' },
        { label: 'Compras', route: '/purchases', icon: '↙' },
        { label: 'Devoluções', route: '/returns', icon: '↶' },
        { label: 'Controle de vales', route: '/vouchers', icon: '◫' },
        { label: 'Motivos de devolução', route: '/return-reasons', icon: '↩' },
        { label: 'Caixas', route: '/cash-registers', icon: '▣' },
        { label: 'Turnos', route: '/shifts', icon: '◷' },
        { label: 'Vendas', route: '/sales', icon: '▧' },
      ],
    },
    {
      label: 'Financeiro',
      items: [
        { label: 'Plano de contas', route: '/plan-accounts', icon: '▤' },
        { label: 'Contas a pagar', route: '/accounts-payable', icon: '−' },
        { label: 'Contas a receber', route: '/accounts-receivable', icon: '+' },
        { label: 'Categorias financeiras', route: '/financial-categories', icon: '◆' },
        { label: 'Relatórios', route: '/reports', icon: '▤' },
      ],
    },
    {
      label: 'Manutenção',
      items: [
        { label: 'Configurações', route: '/settings', icon: '⚙' },
        { label: 'Log do sistema', route: '/audit-logs', icon: '⧉' },
        { label: 'Ajuda', route: '/help', icon: '?' },
        { label: 'Sobre', route: '/about', icon: 'ⓘ' },
      ],
    },
  ];

  protected toggleMobileNav(): void {
    this.mobileNavOpen.update((open) => !open);
  }

  protected closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  protected isLoginRoute(): boolean {
    return this.router.url.split(/[?#]/, 1)[0] === '/login';
  }

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
