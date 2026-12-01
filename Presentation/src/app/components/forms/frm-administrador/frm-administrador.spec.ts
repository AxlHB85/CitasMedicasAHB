import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { vi } from 'vitest';
import {
  AdministradorModel,
  DatosDialogoAdministrador,
} from '../../../shared/models/administrador-model';
import { FrmAdministrador } from './frm-administrador';

describe('FrmAdministrador', () => {
  let fixture: ComponentFixture<FrmAdministrador>;
  let component: FrmAdministrador;
  const dialogRef = { close: vi.fn() };
  let dialogData: DatosDialogoAdministrador;

  beforeEach(async () => {
    dialogRef.close.mockClear();
    dialogData = { title: 'Nuevo administrador' };

    await TestBed.configureTestingModule({
      imports: [FrmAdministrador],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useFactory: () => dialogData },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmAdministrador);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('envía los datos de creación válidos', async () => {
    const datos = {
      nombre_completo: 'Ana Maria Lopez',
      username: 'adminuser1',
      password: 'Temporal123',
    };
    component.objAdministrador.set(datos);

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({ tipo: 'guardar', datos });
  });

  it('permite actualizar el nombre y el usuario del administrador', async () => {
    fixture.destroy();
    TestBed.resetTestingModule();
    dialogData = {
      title: 'Editar administrador',
      administrador: {
        id: 2,
        usuario_id: 8,
        nombre_completo: 'Ana Maria Lopez',
        username: 'adminuser1',
      },
    };

    await TestBed.configureTestingModule({
      imports: [FrmAdministrador],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useFactory: () => dialogData },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmAdministrador);
    component = fixture.componentInstance;
    component.objAdministrador.update((actual) => ({
      ...actual,
      nombre_completo: 'Ana Maria Vargas',
      username: 'adminuser2',
    }));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({
      tipo: 'guardar',
      datos: { nombre_completo: 'Ana Maria Vargas', username: 'adminuser2' },
    });
  });

  it('valida una contraseña temporal sin requerir otros campos', async () => {
    const administrador: AdministradorModel = {
      id: 2,
      usuario_id: 8,
      nombre_completo: 'Admin De Prueba',
      username: 'adminuser1',
    };
    fixture.destroy();
    TestBed.resetTestingModule();
    dialogData = {
      title: 'Restablecer contraseña',
      administrador,
      resetPassword: true,
    };
    await TestBed.configureTestingModule({
      imports: [FrmAdministrador],
      providers: [
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useFactory: () => dialogData },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmAdministrador);
    component = fixture.componentInstance;
    fixture.detectChanges();
    component.objAdministrador.update((actual) => ({ ...actual, password: 'Temporal123' }));

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({ tipo: 'reset', password: 'Temporal123' });
  });
});
