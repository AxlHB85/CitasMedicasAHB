import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { throwError, of } from 'rxjs';
import { vi } from 'vitest';
import { UsuarioService } from '../../../shared/services/usuario-service';
import { DialogoGeneral } from '../dialogo-general/dialogo-general';
import { FrmCambiarPassword } from './frm-cambiar-password';

describe('FrmCambiarPassword', () => {
  let fixture: ComponentFixture<FrmCambiarPassword>;
  let component: FrmCambiarPassword;
  const service = {
    cambiarPassword: vi.fn(() => of({ message: 'Contraseña actualizada.' })),
  };
  let dialogOpen: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    service.cambiarPassword.mockReset();
    service.cambiarPassword.mockReturnValue(of({ message: 'Contraseña actualizada.' }));

    await TestBed.configureTestingModule({
      imports: [FrmCambiarPassword],
      providers: [{ provide: UsuarioService, useValue: service }],
    }).compileComponents();

    fixture = TestBed.createComponent(FrmCambiarPassword);
    component = fixture.componentInstance;
    dialogOpen = vi.spyOn(fixture.debugElement.injector.get(MatDialog), 'open')
      .mockReturnValue({} as never) as never;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('envía los tres valores si el formulario es válido y muestra éxito', async () => {
    const datos = {
      actual: 'ClaveActual123',
      nueva: 'NuevaClave123',
      confirmacion: 'NuevaClave123',
    };
    component.objPassword.set(datos);

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(service.cambiarPassword).toHaveBeenCalledWith(datos);
    expect(component.objPassword()).toEqual({ actual: '', nueva: '', confirmacion: '' });
    expect(dialogOpen).toHaveBeenCalledWith(
      DialogoGeneral,
      expect.objectContaining({
        data: expect.objectContaining({ icono: 'check', texto: 'La contraseña se cambió correctamente.' }),
      }),
    );
  });

  it('rechaza una contraseña repetida o una confirmación diferente', async () => {
    component.objPassword.set({
      actual: 'ClaveActual123',
      nueva: 'ClaveActual123',
      confirmacion: 'OtraClave123',
    });

    expect(component.frmPassword().invalid()).toBe(true);
    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(service.cambiarPassword).not.toHaveBeenCalled();
  });

  it('muestra el mensaje de validación enviado por el backend', async () => {
    const mensaje = 'La contraseña actual no es correcta.';
    service.cambiarPassword.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 422, error: { errors: { actual: mensaje } } })),
    );
    component.objPassword.set({
      actual: 'ClaveActual123',
      nueva: 'NuevaClave123',
      confirmacion: 'NuevaClave123',
    });

    fixture.nativeElement.querySelector('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();

    expect(dialogOpen).toHaveBeenCalledWith(
      DialogoGeneral,
      expect.objectContaining({ data: expect.objectContaining({ icono: 'error', texto: mensaje }) }),
    );
  });
});
