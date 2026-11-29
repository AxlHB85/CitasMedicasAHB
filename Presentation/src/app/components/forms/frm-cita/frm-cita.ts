import { Component, inject, OnInit, signal } from '@angular/core';
import { form, FormField, FormRoot, maxLength, required, RootFieldContext, validate } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CitaInput, DatosDialogoCita } from '../../../shared/models/cita-model';

@Component({
  imports: [
    FormRoot, FormField, MatDialogModule, MatDividerModule, MatButtonModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
  ],
  selector: 'app-frm-cita',
  templateUrl: './frm-cita.html',
})
export class FrmCita implements OnInit {
  titulo = '';
  private readonly dialogRef = inject(MatDialogRef<FrmCita, CitaInput | undefined>);
  private readonly data = inject<DatosDialogoCita>(MAT_DIALOG_DATA);
  readonly pacientes = this.data.pacientes;
  readonly medicos = this.data.medicos;
  readonly isEditing = this.data.cita !== undefined;

  readonly objCita = signal<CitaInput>({
    paciente_id: 0,
    medico_id: 0,
    fecha_hora: '',
    motivo: '',
  });

  readonly frmCita = form(this.objCita, (s) => {
    required(s.paciente_id, { message: 'Seleccione un paciente.' });
    validate(s.paciente_id, (context: RootFieldContext<number>) =>
      Number.isInteger(context.value()) && context.value() > 0
        ? null
        : { kind: 'invalid', message: 'Seleccione un paciente.' },
    );
    required(s.medico_id, { message: 'Seleccione un médico.' });
    validate(s.medico_id, (context: RootFieldContext<number>) =>
      Number.isInteger(context.value()) && context.value() > 0
        ? null
        : { kind: 'invalid', message: 'Seleccione un médico.' },
    );
    required(s.fecha_hora, { message: 'La fecha y hora son obligatorias.' });
    validate(s.fecha_hora, (context: RootFieldContext<string>) => {
      const fechaHora = context.value();
      return !fechaHora || new Date(fechaHora).getTime() > Date.now()
        ? null
        : { kind: 'invalid', message: 'La fecha y hora deben ser futuras.' };
    });
    maxLength(s.motivo, 500, { message: 'El motivo no puede exceder 500 caracteres.' });
  }, {
    submission: {
      action: async () => this.dialogRef.close(this.objCita()),
    },
  });

  ngOnInit(): void {
    this.titulo = this.data.title;
    if (this.data.cita) {
      this.objCita.set({
        paciente_id: this.data.cita.paciente_id,
        medico_id: this.data.cita.medico_id,
        fecha_hora: this.data.cita.fecha_hora.replace(' ', 'T').slice(0, 16),
        motivo: this.data.cita.motivo ?? '',
      });
    }
  }
}
