import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { CitaModel, DatosDialogoCita } from '../../../shared/models/cita-model';
import { FrmCita } from './frm-cita';

describe('FrmCita', () => {
  let fixture: ComponentFixture<FrmCita>;
  let component: FrmCita;
  const dialogRef = { close: vi.fn() };
  const dialogData: DatosDialogoCita = {
    title: 'Nueva cita',
    pacientes: [{ id: 2, nombre_completo: 'Paciente Prueba' }],
    medicos: [{ id: 3, nombre_completo: 'Médico Prueba' }],
  };

  beforeEach(async () => {
    dialogRef.close.mockClear();
    dialogData.title = 'Nueva cita';
    dialogData.cita = undefined;

    await TestBed.configureTestingModule({
      imports: [FrmCita],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmCita);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('cierra con la cita cuando todos los campos son válidos', async () => {
    const cita = {
      paciente_id: 2,
      medico_id: 3,
      fecha_hora: new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
      motivo: 'Consulta',
    };
    component.objCita.set(cita);

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith(cita);
  });

  it('no cierra si falta paciente, médico o fecha futura', async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('precarga paciente, médico, fecha y motivo al editar', () => {
    const cita: CitaModel = {
      id: 1,
      paciente_id: 2,
      paciente: 'Paciente Prueba',
      medico_id: 3,
      medico: 'Médico Prueba',
      fecha_hora: '2035-02-10 14:30:00',
      estado: 'Programada',
      motivo: 'Control',
    };
    fixture.destroy();
    dialogData.title = 'Editar cita';
    dialogData.cita = cita;

    fixture = TestBed.createComponent(FrmCita);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.objCita()).toEqual({
      paciente_id: 2,
      medico_id: 3,
      fecha_hora: '2035-02-10T14:30',
      motivo: 'Control',
    });
    expect(component.isEditing).toBe(true);
  });
});
