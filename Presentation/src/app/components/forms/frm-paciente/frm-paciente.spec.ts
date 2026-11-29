import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import {
  DatosDialogoPaciente,
  PacienteModel,
} from '../../../shared/models/paciente-model';
import { FrmPaciente } from './frm-paciente';

describe('FrmPaciente', () => {
  let fixture: ComponentFixture<FrmPaciente>;
  let component: FrmPaciente;
  const dialogRef = { close: vi.fn() };
  let dialogData: DatosDialogoPaciente;

  async function prepararFormulario(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [FrmPaciente],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useFactory: () => dialogData },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(FrmPaciente);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    dialogRef.close.mockClear();
    dialogData = { title: 'Nuevo paciente' };
    await prepararFormulario();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('envía los datos de creación válidos', async () => {
    const datos = {
      cedula: '123456789',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1990-04-15',
      telefono: '8888-1234',
      username: 'anauser123',
      password: 'AnaPass1#',
    };
    component.objPaciente.set(datos);

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({ tipo: 'guardar', datos });
  });

  it('muestra el detalle sin campos editables', async () => {
    const paciente: PacienteModel = {
      id: 2,
      usuario_id: 8,
      cedula: '123456789',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1990-04-15',
      telefono: '8888-1234',
    };
    fixture.destroy();
    TestBed.resetTestingModule();
    dialogData = { title: 'Detalle del paciente', paciente, info: true };
    await prepararFormulario();

    const inputs = Array.from(fixture.nativeElement.querySelectorAll('input')) as HTMLInputElement[];
    expect(inputs.map((input) => input.value)).toEqual([
      paciente.cedula,
      paciente.nombre_completo,
      paciente.fecha_nacimiento,
      paciente.telefono,
    ]);
    expect(inputs.every((input) => input.readOnly)).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Cerrar');
  });

  it('solicita solo una contraseña temporal en modo reset', async () => {
    const paciente: PacienteModel = {
      id: 2,
      usuario_id: 8,
      cedula: '123456789',
      nombre_completo: 'Ana Maria Lopez',
      fecha_nacimiento: '1990-04-15',
      telefono: null,
    };
    fixture.destroy();
    TestBed.resetTestingModule();
    dialogData = { title: 'Restablecer contraseña', paciente, resetPassword: true };
    await prepararFormulario();
    component.objPaciente.update((actual) => ({ ...actual, password: 'Temporal123' }));

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({ tipo: 'reset', password: 'Temporal123' });
  });
});
