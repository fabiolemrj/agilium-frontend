import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  let service: SettingsService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SettingsService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('reads the settings without a machine name', () => {
    service.getSettings().subscribe();
    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/pdv/configuracoes',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.has('machine')).toBe(false);
    request.flush({ companyId: '1', groups: [] });
  });

  it('sends the machine name trimmed when informed', () => {
    service.getSettings('  DESKTOP-75MMA79 ').subscribe();
    const request = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/pdv/configuracoes',
    );
    expect(request.request.params.get('machine')).toBe('DESKTOP-75MMA79');
    request.flush({ companyId: '1', groups: [] });

    service.getSettings('   ').subscribe();
    const blank = httpTesting.expectOne(
      (candidate) => candidate.url === '/api/v1/pdv/configuracoes',
    );
    expect(blank.request.params.has('machine')).toBe(false);
    blank.flush({ companyId: '1', groups: [] });
  });
});
