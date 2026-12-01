import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import { FrmMedico } from './frm-medico';
import { MedicoModel } from '../../../shared/models/medico-model';

describe('FrmMedico', () => {
  let component: FrmMedico;
  let fixture: ComponentFixture<FrmMedico>;
  const dialogRef = { close: vi.fn() };
  const dialogData: { title: string; data?: MedicoModel; info?: boolean; resetPassword?: boolean } = {
    title: 'Nuevo Médico',
  };

  beforeEach(async () => {
    dialogRef.close.mockClear();
    dialogData.title = 'Nuevo Médico';
    dialogData.data = undefined;
    dialogData.info = false;
    dialogData.resetPassword = false;

    await TestBed.configureTestingModule({
      imports: [FrmMedico],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmMedico);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close with the medico data when the form is valid', async () => {
    const medico = {
      especialidad_id: 1,
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
      telefono: '8888-1234',
      username: 'ana12345',
      password: 'Ana12345#',
    };
    component.objMedico.set(medico);

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({ tipo: 'guardar', datos: medico });
  });

  it('should not close when the form is invalid', async () => {
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('should prefill the form with the selected doctor', () => {
    fixture.destroy();
    dialogData.title = 'Editar Médico';
    dialogData.data = {
      id: 1,
      especialidad_id: 2,
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
      telefono: '8888-1234',
    };

    fixture = TestBed.createComponent(FrmMedico);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.objMedico()).toEqual({
      especialidad_id: 2,
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
      telefono: '8888-1234',
      username: '',
      password: '',
    });
    expect(component.isEditing).toBe(true);
  });

  it('submits a temporary password in reset mode', async () => {
    fixture.destroy();
    dialogData.title = 'Restablecer contraseña';
    dialogData.data = {
      id: 1,
      especialidad_id: 2,
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
    };
    dialogData.resetPassword = true;

    fixture = TestBed.createComponent(FrmMedico);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.objMedico.update((medico) => ({ ...medico, password: 'Temporal123' }));
    fixture.detectChanges();
    expect(component.frmMedico().invalid()).toBe(false);
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({ tipo: 'reset', password: 'Temporal123' });
  });

  it('shows doctor details without an editable form', () => {
    fixture.destroy();
    dialogData.title = 'Detalle del médico';
    dialogData.data = {
      id: 1,
      especialidad_id: 2,
      nombre_completo: 'Ana Maria Lopez',
      licencia: 'LIC-12345',
      telefono: '8888-1234',
    };
    dialogData.info = true;

    fixture = TestBed.createComponent(FrmMedico);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ana Maria Lopez');
    expect(fixture.nativeElement.textContent).toContain('LIC-12345');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });
});
