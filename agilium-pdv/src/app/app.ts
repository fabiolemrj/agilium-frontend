import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './auth.service';

@Component({
  imports: [RouterLink, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly currentUser = this.auth.currentUser;
  protected readonly currentCompany = this.auth.currentCompany;
  protected readonly companyLabel = computed(() => {
    const user = this.currentUser();
    if (!user) {
      return null;
    }

    const company = this.currentCompany();
    const name = company?.displayName?.trim() ?? '';
    return name.length > 0 ? name : `Empresa ${company?.companyId ?? user.companyId}`;
  });

  protected isLoginRoute(): boolean {
    return this.router.url.split(/[?#]/, 1)[0] === '/login';
  }

  protected logout(): void {
    this.auth.clearSession();
    void this.router.navigateByUrl('/login');
  }
}
