import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { PacienteService } from './paciente-service';

const API = environment.servidor;

describe('PacienteService', () => {
  let service: PacienteService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PacienteService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('filtra pacientes por nombre y cédula con paginación', () => {
    service.filtrar({ nombre: 'Ana', cedula: '123' });
    TestBed.tick();

    const request = httpTesting.expectOne((req) => req.url === `${API}/pacientes/filter/0/5`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('nombre')).toBe('Ana');
    expect(request.request.params.get('cedula')).toBe('123');
    request.flush({ data: [], pagination: { offset: 0, limit: 5, total: 0 } });
  });

  it('usa los endpoints de creación, modificación, eliminación y reset', () => {
    const datos = {
      cedula: '123456789',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1990-04-15',
      telefono: null,
      username: 'anauser123',
      password: 'AnaPass1#',
    };
    service.guardar(datos).subscribe();
    const crear = httpTesting.expectOne(`${API}/pacientes`);
    expect(crear.request.method).toBe('POST');
    crear.flush({});

    const actualizacion = {
      cedula: datos.cedula,
      nombre_completo: datos.nombre_completo,
      fecha_nacimiento: datos.fecha_nacimiento,
      telefono: datos.telefono,
    };
    service.guardar(actualizacion, 3).subscribe();
    const modificar = httpTesting.expectOne(`${API}/pacientes/3`);
    expect(modificar.request.method).toBe('PUT');
    expect(modificar.request.body).toEqual(actualizacion);
    modificar.flush({});

    service.eliminar(3).subscribe();
    const eliminar = httpTesting.expectOne(`${API}/pacientes/3`);
    expect(eliminar.request.method).toBe('DELETE');
    eliminar.flush({});

    service.resetearPassword(9, 'Temporal123').subscribe();
    const reset = httpTesting.expectOne(`${API}/usuarios/reset-password/9`);
    expect(reset.request.method).toBe('PATCH');
    expect(reset.request.body).toEqual({ password: 'Temporal123' });
    reset.flush({});
  });
});
