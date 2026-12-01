import { Component, inject, OnInit, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  maxLength,
  minLength,
  required,
  RootFieldContext,
  SchemaPath,
  validate,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import {
  DatosDialogoAdministrador,
  ResultadoFrmAdministrador,
} from '../../../shared/models/administrador-model';

function matchesPattern(field: SchemaPath<string>, pattern: RegExp, message: string) {
  return validate(field, (context: RootFieldContext<string>) =>
    pattern.test(context.value()) ? null : { kind: 'pattern', message },
  );
}

interface AdministradorFormData {
  nombre_completo: string;
  username: string;
  password: string;
}

@Component({
  imports: [
    FormRoot,
    FormField,
    MatDialogModule,
    MatDividerModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  selector: 'app-frm-administrador',
  templateUrl: './frm-administrador.html',
})
export class FrmAdministrador implements OnInit {
  titulo = '';
  private readonly data = inject<DatosDialogoAdministrador>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(
    MatDialogRef<FrmAdministrador, ResultadoFrmAdministrador | false | undefined>,
  );
  readonly isResetPassword = this.data.resetPassword === true;
  readonly isEditing = this.data.administrador !== undefined && !this.isResetPassword;

  readonly objAdministrador = signal<AdministradorFormData>({
    nombre_completo: this.data.administrador?.nombre_completo ?? '',
    username: this.data.administrador?.username ?? '',
    password: '',
  });

  readonly frmAdministrador = form(this.objAdministrador, (s) => {
    if (!this.isResetPassword) {
      required(s.nombre_completo, { message: 'El nombre completo es obligatorio.' });
      minLength(s.nombre_completo, 11, { message: 'El nombre debe tener al menos 11 caracteres.' });
      maxLength(s.nombre_completo, 150, { message: 'El nombre no puede tener más de 150 caracteres.' });
      matchesPattern(
        s.nombre_completo,
        /^[A-Za-zÑñÁÉÍÓÚáéíóú]{2,}(?: [A-Za-zÑñÁÉÍÓÚáéíóú]{2,}){1,3}$/,
        'Formato de nombre inválido.',
      );
    }

    if (!this.isResetPassword) {
      required(s.username, { message: 'El nombre de usuario es obligatorio.' });
      minLength(s.username, 8, { message: 'El usuario debe tener al menos 8 caracteres.' });
      maxLength(s.username, 16, { message: 'El usuario no puede tener más de 16 caracteres.' });
      matchesPattern(s.username, /^[a-z0-9]{8,16}$/, 'Formato de usuario inválido.');
    }

    if (!this.isEditing || this.isResetPassword) {
      required(s.password, { message: 'La contraseña es obligatoria.' });
      minLength(s.password, 8, { message: 'La contraseña debe tener al menos 8 caracteres.' });
    }
  }, {
    submission: {
      action: async () => {
        const values = this.objAdministrador();
        if (this.isResetPassword) {
          this.dialogRef.close({ tipo: 'reset', password: values.password });
        } else if (this.isEditing) {
          this.dialogRef.close({
            tipo: 'guardar',
            datos: {
              nombre_completo: values.nombre_completo,
              username: values.username,
            },
          });
        } else {
          this.dialogRef.close({
            tipo: 'guardar',
            datos: {
              nombre_completo: values.nombre_completo,
              username: values.username,
              password: values.password,
            },
          });
        }
      },
    },
  });

  ngOnInit(): void {
    this.titulo = this.data.title;
  }
}
