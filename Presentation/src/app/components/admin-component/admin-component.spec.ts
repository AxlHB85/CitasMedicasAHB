import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AdministradorModel } from '../../shared/models/administrador-model';
import { AdministradorService } from '../../shared/services/administrador-service';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { AdminComponent } from './admin-component';
import { FrmAdministrador } from '../forms/frm-administrador/frm-administrador';

function crearAdministradorServiceFalso() {
  return {
    administradores: {
      value: signal(undefined),
      error: signal<unknown>(undefined),
      isLoading: signal(false),
    },
    administradorPorId: {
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

describe('AdminComponent', () => {
  let component: AdminComponent;
  let fixture: ComponentFixture<AdminComponent>;
  let service: ReturnType<typeof crearAdministradorServiceFalso>;

  beforeEach(async () => {
    service = crearAdministradorServiceFalso();
    await TestBed.configureTestingModule({
      imports: [AdminComponent],
      providers: [{ provide: AdministradorService, useValue: service }],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('restablece contraseña usando el usuario_id y solicita la temporal', () => {
    const administrador: AdministradorModel = {
      id: 4,
      usuario_id: 28,
      nombre_completo: 'Admin De Prueba',
      username: 'adminuser1',
    };
    const open = vi.spyOn(component.dialog, 'open').mockReturnValue({
      afterClosed: () => of({ tipo: 'reset', password: 'Temporal123' }),
    } as unknown as MatDialogRef<unknown>) as never;

    component.onResetPassw(administrador);

    expect(open).toHaveBeenNthCalledWith(
      1,
      FrmAdministrador,
      expect.objectContaining({
        data: expect.objectContaining({ administrador, resetPassword: true }),
      }),
    );
    expect(service.resetearPassword).toHaveBeenCalledWith(28, 'Temporal123');
  });

  it('elimina solo después de confirmar con DialogoGeneral', () => {
    const administrador: AdministradorModel = {
      id: 4,
      usuario_id: 28,
      nombre_completo: 'Admin De Prueba',
      username: 'adminuser1',
    };
    const open = vi.spyOn(component.dialog, 'open').mockReturnValue({
      afterClosed: () => of(true),
    } as unknown as MatDialogRef<unknown>) as never;

    component.onDelete(administrador);

    expect(open).toHaveBeenNthCalledWith(
      1,
      DialogoGeneral,
      expect.objectContaining({
        data: expect.objectContaining({
          texto: `¿Está seguro de eliminar al administrador ${administrador.nombre_completo}?`,
          textoAceptar: 'Eliminar',
          textoCancelar: 'Cancelar',
        }),
      }),
    );
    expect(service.eliminar).toHaveBeenCalledWith(administrador.id);
  });
});
