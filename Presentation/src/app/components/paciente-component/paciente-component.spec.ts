import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { PacienteModel } from '../../shared/models/paciente-model';
import { PacienteService } from '../../shared/services/paciente-service';
import { PacienteComponent } from './paciente-component';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FrmPaciente } from '../forms/frm-paciente/frm-paciente';

function crearPacienteServiceFalso() {
  return {
    pacientes: {
      value: signal(undefined),
      error: signal<unknown>(undefined),
      isLoading: signal(false),
    },
    pacientePorId: {
      status: signal('idle'),
      value: signal(undefined),
      reload: vi.fn(),
    },
    filtrar: vi.fn(),
    paginar: vi.fn(),
    buscarPorId: vi.fn(),
    guardar: vi.fn(() => of({})),
    eliminar: vi.fn(() => of({})),
    resetearPassword: vi.fn(() => of({})),
  };
}

describe('PacienteComponent', () => {
  let component: PacienteComponent;
  let fixture: ComponentFixture<PacienteComponent>;
  let service: ReturnType<typeof crearPacienteServiceFalso>;

  beforeEach(async () => {
    service = crearPacienteServiceFalso();
    await TestBed.configureTestingModule({
      imports: [PacienteComponent],
      providers: [{ provide: PacienteService, useValue: service }],
    }).compileComponents();

    fixture = TestBed.createComponent(PacienteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('usa el usuario_id al solicitar el restablecimiento', () => {
    const paciente: PacienteModel = {
      id: 4,
      usuario_id: 28,
      cedula: '123456789',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1990-04-15',
      telefono: null,
    };
    const open = vi.spyOn(component.dialog, 'open').mockReturnValue({
      afterClosed: () => of({ tipo: 'reset', password: 'Temporal123' }),
    } as unknown as MatDialogRef<unknown>) as never;

    component.onResetPassw(paciente);

    expect(open).toHaveBeenNthCalledWith(
      1,
      FrmPaciente,
      expect.objectContaining({
        data: expect.objectContaining({ paciente, resetPassword: true }),
      }),
    );
    expect(service.resetearPassword).toHaveBeenCalledWith(28, 'Temporal123');
  });

  it('muestra el mensaje 409 al no poder eliminar un paciente', () => {
    const paciente: PacienteModel = {
      id: 4,
      usuario_id: 28,
      cedula: '123456789',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1990-04-15',
      telefono: null,
    };
    const mensaje = 'No se puede eliminar al paciente porque tiene citas Programadas.';
    service.eliminar.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { error: mensaje } })),
    );
    const open = vi.spyOn(component.dialog, 'open').mockReturnValue({
      afterClosed: () => of(true),
    } as unknown as MatDialogRef<unknown>) as never;

    component.onDelete(paciente);

    expect(open).toHaveBeenNthCalledWith(
      1,
      DialogoGeneral,
      expect.objectContaining({ data: expect.objectContaining({ textoAceptar: 'Eliminar' }) }),
    );
    expect(open).toHaveBeenNthCalledWith(
      2,
      DialogoGeneral,
      expect.objectContaining({ data: expect.objectContaining({ icono: 'error', texto: mensaje }) }),
    );
  });
});
