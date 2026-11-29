import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  minLength,
  required,
  RootFieldContext,
  validate,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { CambiarPasswordInput } from '../../../shared/models/user-model';
import { UsuarioService } from '../../../shared/services/usuario-service';
import { DialogoGeneral } from '../dialogo-general/dialogo-general';

@Component({
  imports: [
    FormRoot,
    FormField,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  selector: 'app-frm-cambiar-password',
  templateUrl: './frm-cambiar-password.html',
})
export class FrmCambiarPassword {
  private readonly srvUsuario = inject(UsuarioService);
  private readonly dialog = inject(MatDialog);
  readonly guardando = signal(false);
  readonly guardado = signal(false);
  readonly objPassword = signal<CambiarPasswordInput>({
    actual: '',
    nueva: '',
    confirmacion: '',
  });

  readonly frmPassword = form(this.objPassword, (s) => {
    required(s.actual, { message: 'La contraseña actual es obligatoria.' });
    required(s.nueva, { message: 'La nueva contraseña es obligatoria.' });
    minLength(s.nueva, 8, { message: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    validate(s.nueva, (context: RootFieldContext<string>) =>
      context.value() !== context.valueOf(s.actual)
        ? null
        : { kind: 'invalid', message: 'La nueva contraseña debe ser distinta de la actual.' },
    );
    required(s.confirmacion, { message: 'La confirmación es obligatoria.' });
    validate(s.confirmacion, (context: RootFieldContext<string>) =>
      context.value() === context.valueOf(s.nueva)
        ? null
        : { kind: 'invalid', message: 'La confirmación debe coincidir con la nueva contraseña.' },
    );
  }, {
    submission: {
      action: async () => this.cambiarPassword(),
    },
  });

  private cambiarPassword(): void {
    if (this.guardando()) {
      return;
    }

    this.guardando.set(true);
    this.srvUsuario.cambiarPassword(this.objPassword()).subscribe({
      next: () => {
        this.objPassword.set({ actual: '', nueva: '', confirmacion: '' });
        this.guardado.set(true);
        this.guardando.set(false);
        this.alertar('check', 'La contraseña se cambió correctamente.', 'Aceptar');
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.mostrarError(error);
      },
    });
  }

  private mostrarError(error: unknown): void {
    let mensaje = 'No se pudo cambiar la contraseña.';
    if (error instanceof HttpErrorResponse) {
      const body = error.error;
      if (typeof body === 'string' && body.trim() !== '') {
        mensaje = body;
      } else if (body !== null && typeof body === 'object') {
        const respuesta = body as { error?: unknown; message?: unknown; errors?: unknown };
        if (typeof respuesta.error === 'string') {
          mensaje = respuesta.error;
        } else if (typeof respuesta.message === 'string') {
          mensaje = respuesta.message;
        } else if (respuesta.errors !== null && typeof respuesta.errors === 'object') {
          const errores = Object.values(respuesta.errors as Record<string, unknown>).map(String);
          if (errores.length > 0) {
            mensaje = errores.join(' ');
          }
        }
      } else if (error.message) {
        mensaje = error.message;
      }
    } else if (error instanceof Error && error.message) {
      mensaje = error.message;
    }

    this.alertar('error', mensaje, 'Aceptar');
  }

  private alertar(icono: string, mensaje: string, textoAceptar: string): void {
    this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: { icono, texto: mensaje, textoAceptar },
    });
  }
}
