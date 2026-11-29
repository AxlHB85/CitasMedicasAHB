import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { UsuarioService } from './usuario-service';

const API = environment.servidor;

describe('UsuarioService', () => {
  let service: UsuarioService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UsuarioService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('envía la solicitud de cambio al endpoint autenticado de usuarios', () => {
    const datos = {
      actual: 'ClaveActual123',
      nueva: 'NuevaClave123',
      confirmacion: 'NuevaClave123',
    };
    service.cambiarPassword(datos).subscribe();

    const request = httpTesting.expectOne(`${API}/usuarios/password`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual(datos);
    request.flush({ message: 'Contraseña actualizada.' });
  });
});
