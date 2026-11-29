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
  DatosDialogoPaciente,
  PacienteCreateInput,
  PacienteUpdateInput,
  ResultadoFrmPaciente,
} from '../../../shared/models/paciente-model';

function matchesPattern(
  field: SchemaPath<string>,
  pattern: RegExp,
  message: string,
  optional = false,
) {
  return validate(field, (context: RootFieldContext<string>) => {
    const value = context.value();
    return (optional && !value) || pattern.test(value)
      ? null
      : { kind: 'pattern', message };
  });
}

interface PacienteFormData {
  cedula: string;
  nombre_completo: string;
  fecha_nacimiento: string;
  telefono: string;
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
  selector: 'app-frm-paciente',
  templateUrl: './frm-paciente.html',
})
export class FrmPaciente implements OnInit {
  titulo = '';
  private readonly data = inject<DatosDialogoPaciente>(MAT_DIALOG_DATA);
  private readonly dialogRef = inject(
    MatDialogRef<FrmPaciente, ResultadoFrmPaciente | false | undefined>,
  );
  readonly isInfo = this.data.info === true;
  readonly isResetPassword = this.data.resetPassword === true;
  readonly isEditing = this.data.paciente !== undefined && !this.isInfo && !this.isResetPassword;

  readonly objPaciente = signal<PacienteFormData>({
    cedula: this.data.paciente?.cedula ?? '',
    nombre_completo: this.data.paciente?.nombre_completo ?? '',
    fecha_nacimiento: this.data.paciente?.fecha_nacimiento.slice(0, 10) ?? '',
    telefono: this.data.paciente?.telefono ?? '',
    username: '',
    password: '',
  });

  readonly frmPaciente = form(this.objPaciente, (s) => {
    if (!this.isResetPassword) {
      required(s.cedula, { message: 'La cédula es obligatoria.' });
      matchesPattern(
        s.cedula,
        /^(?:[1-9][0-9]{8}|5[0-9]{11})$/,
        'La cédula debe tener 9 dígitos o DIMEX de 12 dígitos iniciando con 5.',
      );
      required(s.nombre_completo, { message: 'El nombre completo es obligatorio.' });
      minLength(s.nombre_completo, 11, { message: 'El nombre debe tener al menos 11 caracteres.' });
      maxLength(s.nombre_completo, 150, { message: 'El nombre no puede tener más de 150 caracteres.' });
      matchesPattern(
        s.nombre_completo,
        /^[A-Za-zÑñÁÉÍÓÚáéíóú]{2,}(?: [A-Za-zÑñÁÉÍÓÚáéíóú]{2,}){1,3}$/,
        'Formato de nombre inválido.',
      );
      required(s.fecha_nacimiento, { message: 'La fecha de nacimiento es obligatoria.' });
      validate(s.fecha_nacimiento, (context: RootFieldContext<string>) => {
        const value = context.value();
        if (!value) {
          return null;
        }
        const fecha = new Date(`${value}T00:00:00`);
        return /^\d{4}-\d{2}-\d{2}$/.test(value)
          && Number.isFinite(fecha.getTime())
          && fecha.toISOString().slice(0, 10) === value
          ? null
          : { kind: 'invalid', message: 'La fecha debe tener un formato válido (AAAA-MM-DD).' };
      });
      maxLength(s.telefono, 20, { message: 'El teléfono no puede tener más de 20 caracteres.' });
      matchesPattern(s.telefono, /^[2-9][0-9]{3}-[0-9]{4}$/, 'Formato de teléfono inválido.', true);
    }

    if (!this.isEditing && !this.isInfo && !this.isResetPassword) {
      required(s.username, { message: 'El nombre de usuario es obligatorio.' });
      minLength(s.username, 8, { message: 'El usuario debe tener al menos 8 caracteres.' });
      maxLength(s.username, 16, { message: 'El usuario no puede tener más de 16 caracteres.' });
      matchesPattern(s.username, /^[a-z0-9]{8,16}$/, 'Formato de usuario inválido.');
      required(s.password, { message: 'La contraseña es obligatoria.' });
      minLength(s.password, 8, { message: 'La contraseña debe tener al menos 8 caracteres.' });
      maxLength(s.password, 16, { message: 'La contraseña no puede tener más de 16 caracteres.' });
      matchesPattern(
        s.password,
        /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[#$@*])[\s\S]{8,16}$/,
        'La contraseña debe incluir mayúscula, minúscula, número y símbolo (#$@*).',
      );
    }

    if (this.isResetPassword) {
      required(s.password, { message: 'La contraseña temporal es obligatoria.' });
      minLength(s.password, 8, { message: 'La contraseña temporal debe tener al menos 8 caracteres.' });
    }
  }, {
    submission: {
      action: async () => {
        if (this.isInfo) {
          this.dialogRef.close(false);
          return;
        }

        const values = this.objPaciente();
        if (this.isResetPassword) {
          this.dialogRef.close({ tipo: 'reset', password: values.password });
        } else if (this.isEditing) {
          const datos: PacienteUpdateInput = {
            cedula: values.cedula,
            nombre_completo: values.nombre_completo,
            fecha_nacimiento: values.fecha_nacimiento,
            telefono: values.telefono.trim() || null,
          };
          this.dialogRef.close({ tipo: 'guardar', datos });
        } else {
          const datos: PacienteCreateInput = {
            cedula: values.cedula,
            nombre_completo: values.nombre_completo,
            fecha_nacimiento: values.fecha_nacimiento,
            telefono: values.telefono.trim() || null,
            username: values.username,
            password: values.password,
          };
          this.dialogRef.close({ tipo: 'guardar', datos });
        }
      },
    },
  });

  ngOnInit(): void {
    this.titulo = this.data.title;
  }
}
