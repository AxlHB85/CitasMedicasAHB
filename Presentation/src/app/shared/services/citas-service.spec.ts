import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CitaInput } from '../models/cita-model';
import { environment } from '../../../environments/environment';
import { CitasService } from './citas-service';

const API = environment.servidor;

describe('CitasService', () => {
  let service: CitasService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CitasService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('filtra las citas con sus parámetros y paginación', () => {
    service.filtrar({
      estado: 'Programada',
      paciente_id: 2,
      medico_id: 3,
      fecha_desde: '2030-02-01 00:00:00',
      fecha_hasta: '2030-02-28 23:59:59',
    });
    TestBed.tick();

    const request = httpTesting.expectOne((req) => req.url === `${API}/citas/filter/0/5`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('estado')).toBe('Programada');
    expect(request.request.params.get('paciente_id')).toBe('2');
    expect(request.request.params.get('medico_id')).toBe('3');
    expect(request.request.params.get('fecha_desde')).toBe('2030-02-01 00:00:00');
    expect(request.request.params.get('fecha_hasta')).toBe('2030-02-28 23:59:59');
    request.flush({ data: [], pagination: { offset: 0, limit: 5, total: 0 } });
  });

  it('consulta solo las citas del usuario autenticado', () => {
    service.cargarMisCitas();
    TestBed.tick();

    const request = httpTesting.expectOne(`${API}/citas/mis-citas`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys()).toEqual([]);
    request.flush({ data: [] });
  });

  it('envía fecha y hora en formato de API al crear y modificar', () => {
    const datos: CitaInput = {
      paciente_id: 2,
      medico_id: 3,
      fecha_hora: '2030-02-10T14:30',
      motivo: '',
    };

    service.guardar(datos).subscribe();
    const crear = httpTesting.expectOne(`${API}/citas`);
    expect(crear.request.method).toBe('POST');
    expect(crear.request.body).toEqual({
      paciente_id: 2,
      medico_id: 3,
      fecha_hora: '2030-02-10 14:30:00',
      motivo: null,
    });
    crear.flush({ data: {} });

    service.guardar(datos, 5).subscribe();
    const actualizar = httpTesting.expectOne(`${API}/citas/5`);
    expect(actualizar.request.method).toBe('PUT');
    actualizar.flush({ data: {} });
  });

  it('usa los endpoints correspondientes para cancelar, completar y eliminar', () => {
    service.cancelar(4).subscribe();
    const cancelar = httpTesting.expectOne(`${API}/citas/cancel/4`);
    expect(cancelar.request.method).toBe('PATCH');
    cancelar.flush({});

    service.cambiarEstado(4, 'Completada').subscribe();
    const cambiarEstado = httpTesting.expectOne(`${API}/citas/estado/4`);
    expect(cambiarEstado.request.method).toBe('PATCH');
    expect(cambiarEstado.request.body).toEqual({ estado: 'Completada' });
    cambiarEstado.flush({});

    service.eliminar(4).subscribe();
    const eliminar = httpTesting.expectOne(`${API}/citas/4`);
    expect(eliminar.request.method).toBe('DELETE');
    eliminar.flush({});
  });

  it('recarga las listas de pacientes y médicos para los desplegables', () => {
    service.listarPacientes().subscribe();
    const pacientes = httpTesting.expectOne(`${API}/pacientes`);
    expect(pacientes.request.method).toBe('GET');
    pacientes.flush({ data: [] });

    service.listarMedicos().subscribe();
    const medicos = httpTesting.expectOne(`${API}/medicos`);
    expect(medicos.request.method).toBe('GET');
    medicos.flush({ data: [] });
  });
});
