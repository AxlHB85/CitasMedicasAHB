import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { Observable } from 'rxjs';
import {
  DatosDialogoPaciente,
  PacienteModel,
  ResultadoFrmPaciente,
} from '../../shared/models/paciente-model';
import { PacienteService } from '../../shared/services/paciente-service';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FrmPaciente } from '../forms/frm-paciente/frm-paciente';

@Component({
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatDialogModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatInputModule,
    FormField,
    MatPaginatorModule,
  ],
  selector: 'app-paciente-component',
  styleUrl: './paciente-component.css',
  templateUrl: './paciente-component.html',
})
export class PacienteComponent implements OnInit {
  readonly srvPaciente = inject(PacienteService);
  readonly dialog = inject(MatDialog);
  readonly dataSource = signal<PacienteModel[]>([]);
  readonly displayedColumns = ['id', 'cedula', 'nombre_completo', 'fecha_nacimiento', 'telefono', 'botonera'];
  readonly opcionesPagina = [5, 10, 20];
  readonly pageIndex = signal(0);
  readonly pageSize = signal(5);
  readonly panelFilterState = signal(false);
  readonly buscarID = signal<number | null>(null);
  readonly modoConsulta = signal<'editar' | 'detalle'>('editar');
  readonly totalPacientes = computed(() => this.srvPaciente.pacientes.value()?.pagination?.total ?? 0);
  readonly objFilter = signal({ nombre: '', cedula: '' });
  readonly frmFilter = form(this.objFilter, (s) => {
    s.nombre;
    s.cedula;
  });

  constructor() {
    effect(() => {
      const respuesta = this.srvPaciente.pacientes.value();
      if (respuesta !== undefined) {
        this.dataSource.set(respuesta.data);
      }
    });

    effect(() => {
      const error = this.srvPaciente.pacientes.error();
      if (error !== undefined && error !== null) {
        this.mostrarError(error);
      }
    });

    effect(() => {
      const id = this.buscarID();
      if (id === null) {
        return;
      }

      const respuesta = this.srvPaciente.pacientePorId;
      if (respuesta.status() === 'resolved') {
        const paciente = respuesta.value()?.data;
        if (paciente?.id !== id) {
          return;
        }
        this.buscarID.set(null);
        if (this.modoConsulta() === 'detalle') {
          this.mostrarDialogo('Detalle del paciente', paciente, undefined, true);
        } else {
          this.mostrarDialogo('Editar paciente', paciente, id);
        }
      } else if (respuesta.status() === 'error') {
        this.buscarID.set(null);
        this.mostrarError(respuesta.error());
      }
    });
  }

  ngOnInit(): void {
    this.resetearFiltro();
  }

  onFilterChange(evento: Event, campo: 'nombre' | 'cedula'): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.objFilter.update((filtro) => ({ ...filtro, [campo]: valor }));
    this.filtrarPacientes();
  }

  onFilterClose(): void {
    this.resetearFiltro();
    this.panelFilterState.set(false);
  }

  toggleFilterPanel(): void {
    this.panelFilterState.update((abierto) => !abierto);
  }

  onPage(evento: PageEvent): void {
    this.pageIndex.set(evento.pageIndex);
    this.pageSize.set(evento.pageSize);
    this.srvPaciente.paginar(evento.pageIndex * evento.pageSize, evento.pageSize);
  }

  onCreate(): void {
    this.buscarID.set(null);
    this.mostrarDialogo('Nuevo paciente');
  }

  onEdit(id: number): void {
    this.buscarPaciente(id, 'editar');
  }

  onInfo(id: number): void {
    this.buscarPaciente(id, 'detalle');
  }

  onDelete(paciente: PacienteModel): void {
    this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: {
        icono: 'warning',
        texto: `¿Está seguro de eliminar al paciente ${paciente.nombre_completo}?`,
        textoAceptar: 'Eliminar',
        textoCancelar: 'Cancelar',
      },
    }).afterClosed().subscribe((confirmado) => {
      if (confirmado === true) {
        this.ejecutarAccion(
          this.srvPaciente.eliminar(paciente.id),
          'Paciente eliminado correctamente.',
        );
      }
    });
  }

  onResetPassw(paciente: PacienteModel): void {
    if (!Number.isInteger(paciente.usuario_id) || paciente.usuario_id < 1) {
      this.alertar('error', 'No se pudo identificar la cuenta del paciente.', 'Aceptar');
      return;
    }

    this.mostrarDialogo('Restablecer contraseña', paciente, undefined, false, true);
  }

  private buscarPaciente(id: number, modo: 'editar' | 'detalle'): void {
    if (this.buscarID() === id) {
      this.srvPaciente.pacientePorId.reload();
    }
    this.modoConsulta.set(modo);
    this.buscarID.set(id);
    this.srvPaciente.buscarPorId(id);
  }

  private resetearFiltro(): void {
    this.objFilter.set({ nombre: '', cedula: '' });
    this.filtrarPacientes();
  }

  private filtrarPacientes(): void {
    this.pageIndex.set(0);
    this.srvPaciente.filtrar({ ...this.objFilter() });
  }

  private mostrarDialogo(
    titulo: string,
    paciente?: PacienteModel,
    id?: number,
    info = false,
    resetPassword = false,
  ): void {
    const dialogRef = this.dialog.open<
      FrmPaciente,
      DatosDialogoPaciente,
      ResultadoFrmPaciente | false | undefined
    >(FrmPaciente, {
      width: '50vw',
      maxWidth: '35rem',
      data: { title: titulo, paciente, info, resetPassword },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((resultado) => {
      if (resultado === undefined || resultado === false) {
        return;
      }

      if (resultado.tipo === 'reset' && paciente !== undefined) {
        this.ejecutarAccion(
          this.srvPaciente.resetearPassword(paciente.usuario_id, resultado.password),
          'Contraseña temporal asignada correctamente.',
          false,
        );
      } else if (resultado.tipo === 'guardar') {
        this.ejecutarAccion(
          this.srvPaciente.guardar(resultado.datos, id),
          id === undefined ? 'Paciente creado correctamente.' : 'Paciente actualizado correctamente.',
        );
      }
    });
  }

  private ejecutarAccion(accion: Observable<unknown>, exito: string, actualizarTabla = true): void {
    accion.subscribe({
      next: () => {
        if (actualizarTabla) {
          this.resetearFiltro();
        }
        this.alertar('check', exito, 'Aceptar');
      },
      error: (error: unknown) => this.mostrarError(error),
    });
  }

  private mostrarError(error: unknown): void {
    let mensaje = 'No se pudo completar la operación.';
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
