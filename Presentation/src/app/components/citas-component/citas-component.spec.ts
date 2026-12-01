import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { CitasComponent } from './citas-component';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { CitaModel, RespuestaCitas } from '../../shared/models/cita-model';
import { AuthService } from '../../shared/services/auth.service';
import { CitasService } from '../../shared/services/citas-service';

function crearCitasServiceFalso(respuesta?: RespuestaCitas) {
  return {
    citas: {
      value: signal(respuesta),
      error: signal<unknown>(undefined),
      isLoading: signal(false),
    },
    listarPacientes: vi.fn(() => of({ data: [{ id: 2, nombre_completo: 'Paciente Prueba' }] })),
    listarMedicos: vi.fn(() => of({ data: [{ id: 3, nombre_completo: 'Médico Prueba' }] })),
    filtrar: vi.fn(),
    cargarMisCitas: vi.fn(),
    paginar: vi.fn(),
    guardar: vi.fn(() => of({})),
    cancelar: vi.fn(() => of({})),
    cambiarEstado: vi.fn(() => of({})),
    eliminar: vi.fn(() => of({})),
    recargar: vi.fn(),
  };
}

const cita: CitaModel = {
  id: 5,
  paciente_id: 2,
  paciente: 'Paciente Prueba',
  medico_id: 3,
  medico: 'Médico Prueba',
  fecha_hora: '2020-01-01 10:00:00',
  estado: 'Programada',
  motivo: 'Consulta',
};

describe('CitasComponent', () => {
  let component: CitasComponent;
  let fixture: ComponentFixture<CitasComponent>;
  let srvCitas: ReturnType<typeof crearCitasServiceFalso>;
  let dialogOpen: ReturnType<typeof vi.fn>;

  async function preparar(rolId: number, respuesta?: RespuestaCitas): Promise<void> {
    srvCitas = crearCitasServiceFalso(respuesta);
    await TestBed.configureTestingModule({
      imports: [CitasComponent],
      providers: [
        { provide: CitasService, useValue: srvCitas },
        { provide: AuthService, useValue: { userActualS: signal({ id: '1', username: 'test', rol_id: rolId }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CitasComponent);
    component = fixture.componentInstance;
    dialogOpen = vi.spyOn(component.dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(true) } as unknown as MatDialogRef<unknown>) as never;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('Admin carga las listas y el filtro paginado', async () => {
    await preparar(1);

    expect(component).toBeTruthy();
    expect(srvCitas.listarPacientes).toHaveBeenCalled();
    expect(srvCitas.listarMedicos).toHaveBeenCalled();
    expect(srvCitas.filtrar).toHaveBeenCalledWith({});
    expect(fixture.nativeElement.textContent).toContain('Estado');
    expect(fixture.nativeElement.textContent).toContain('Médico');
    expect(fixture.nativeElement.textContent).toContain('Paciente');
    expect(fixture.nativeElement.textContent).toContain('Desde');
    expect(fixture.nativeElement.textContent).toContain('Hasta');
    expect(fixture.nativeElement.textContent).toContain('Nueva cita');
  }, 10_000);

  it('Médico consulta sus citas y solo muestra la acción de completar', async () => {
    await preparar(2, { data: [cita] });

    expect(srvCitas.cargarMisCitas).toHaveBeenCalled();
    expect(srvCitas.filtrar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Paciente Prueba');
    expect(fixture.nativeElement.textContent).toContain('Marcar como Completada');
    expect(fixture.nativeElement.textContent).not.toContain('Nueva cita');
    expect(fixture.nativeElement.querySelectorAll('mat-select').length).toBe(0);
  });

  it('muestra las citas completadas como Atendido', async () => {
    await preparar(2, { data: [{ ...cita, estado: 'Completada' }] });

    expect(fixture.nativeElement.querySelector('tbody tr')?.textContent).toContain('Atendido');
  });

  it('Paciente cancela una cita propia después de confirmar', async () => {
    await preparar(3, { data: [cita] });

    const botonCancelar = Array.from(
      fixture.nativeElement.querySelectorAll('tbody button') as NodeListOf<HTMLButtonElement>,
    ).find((boton) => boton.textContent?.includes('Cancelar'));
    botonCancelar?.click();

    expect(dialogOpen).toHaveBeenCalledWith(
      DialogoGeneral,
      expect.objectContaining({
        data: expect.objectContaining({
          texto: '¿Está seguro de cancelar esta cita?',
          textoAceptar: 'Confirmar',
          textoCancelar: 'Cancelar',
        }),
      }),
    );
    expect(srvCitas.cancelar).toHaveBeenCalledWith(cita.id);
    expect(srvCitas.recargar).toHaveBeenCalled();
  });
});
