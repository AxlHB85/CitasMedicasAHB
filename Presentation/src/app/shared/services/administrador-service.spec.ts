import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { AdministradorService } from './administrador-service';

const API = environment.servidor;

describe('AdministradorService', () => {
  let service: AdministradorService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdministradorService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('filtra administradores por nombre con paginación', () => {
    service.filtrar({ nombre: 'Ana' });
    TestBed.tick();

    const request = httpTesting.expectOne((req) => req.url === `${API}/administradores/filter/0/5`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('nombre')).toBe('Ana');
    request.flush({ data: [], pagination: { offset: 0, limit: 5, total: 0 } });
  });

  it('restablece la contraseña usando el usuario_id', () => {
    const password = 'Temporal123';
    let response: unknown;
    service.resetearPassword(8, password).subscribe((result) => (response = result));

    const request = httpTesting.expectOne(`${API}/usuarios/reset-password/8`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ password });
    request.flush({ message: 'Contraseña restablecida.' });

    expect(response).toEqual({ message: 'Contraseña restablecida.' });
  });
});
