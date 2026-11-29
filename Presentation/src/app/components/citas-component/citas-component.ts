import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { forkJoin, Observable } from 'rxjs';
import { CitaInput, CitaModel, DatosDialogoCita, EstadoCita, FiltrosCita, PersonaCita } from '../../shared/models/cita-model';
import { Roles } from '../../shared/models/roles';
import { AuthService } from '../../shared/services/auth.service';
import { CitasService } from '../../shared/services/citas-service';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FrmCita } from '../forms/frm-cita/frm-cita';

@Component({
  imports: [
    MatCardModule, MatButtonModule, MatIconModule, MatTableModule, MatDialogModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatPaginatorModule,
  ],
  selector: 'app-citas-component',
  styleUrl: './citas-component.css',
  templateUrl: './citas-component.html',
})
export class CitasComponent implements OnInit {
  readonly authService = inject(AuthService);
  readonly srvCitas = inject(CitasService);
  readonly dialog = inject(MatDialog);

  readonly esAdmin = computed(() => this.authService.userActualS().rol_id === Roles.Admin);
  readonly esMedico = computed(() => this.authService.userActualS().rol_id === Roles.Medico);
  readonly esPaciente = computed(() => this.authService.userActualS().rol_id === Roles.Paciente);
  readonly dataSource = signal<CitaModel[]>([]);
  readonly pacientes = signal<PersonaCita[]>([]);
  readonly medicos = signal<PersonaCita[]>([]);
  readonly opcionesCargadas = signal(false);
  readonly estadoFiltro = signal<EstadoCita | ''>('');
  readonly pacienteFiltro = signal<number | ''>('');
  readonly medicoFiltro = signal<number | ''>('');
  readonly fechaDesde = signal('');
  readonly fechaHasta = signal('');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(5);
  readonly opcionesPagina = [5, 10, 20];
  readonly totalCitas = computed(() =>
    this.srvCitas.citas.value()?.pagination?.total ?? this.dataSource().length
  );
  readonly displayedColumns = ['id', 'paciente', 'medico', 'fecha_hora', 'estado', 'motivo', 'acciones'];

  constructor() {
    effect(() => {
      const respuesta = this.srvCitas.citas.value();
      if (respuesta !== undefined) {
        this.dataSource.set(respuesta.data);
      }
    });

    effect(() => {
      const error = this.srvCitas.citas.error();
      if (error !== undefined && error !== null) {
        this.mostrarError(error);
      }
    });
  }

  ngOnInit(): void {
    if (this.esAdmin()) {
      this.cargarListas();
      this.aplicarFiltros();
      return;
    }

    this.srvCitas.cargarMisCitas();
  }

  aplicarFiltros(): void {
    if (this.fechaDesde() && this.fechaHasta() && this.fechaDesde() > this.fechaHasta()) {
      this.alertar('error', 'La fecha inicial no puede ser posterior a la fecha final.', 'Aceptar');
      return;
    }

    const filtros: FiltrosCita = {};
    const estado = this.estadoFiltro();
    if (estado !== '') {
      filtros.estado = estado;
    }
    if (this.pacienteFiltro()) {
      filtros.paciente_id = Number(this.pacienteFiltro());
    }
    if (this.medicoFiltro()) {
      filtros.medico_id = Number(this.medicoFiltro());
    }
    if (this.fechaDesde()) {
      filtros.fecha_desde = `${this.fechaDesde()} 00:00:00`;
    }
    if (this.fechaHasta()) {
      filtros.fecha_hasta = `${this.fechaHasta()} 23:59:59`;
    }

    this.pageIndex.set(0);
    this.srvCitas.filtrar(filtros);
  }

  limpiarFiltros(): void {
    this.estadoFiltro.set('');
    this.pacienteFiltro.set('');
    this.medicoFiltro.set('');
    this.fechaDesde.set('');
    this.fechaHasta.set('');
    this.aplicarFiltros();
  }

  onPage(evento: PageEvent): void {
    this.pageIndex.set(evento.pageIndex);
    this.pageSize.set(evento.pageSize);
    this.srvCitas.paginar(evento.pageIndex * evento.pageSize, evento.pageSize);
  }

  cambiarFiltroEstado(valor: unknown): void {
    this.estadoFiltro.set(
      valor === 'Programada' || valor === 'Completada' || valor === 'Cancelada' ? valor : ''
    );
    this.aplicarFiltros();
  }

  cambiarFiltroPaciente(valor: unknown): void {
    this.pacienteFiltro.set(typeof valor === 'number' ? valor : '');
    this.aplicarFiltros();
  }

  cambiarFiltroMedico(valor: unknown): void {
    this.medicoFiltro.set(typeof valor === 'number' ? valor : '');
    this.aplicarFiltros();
  }

  cambiarFechaDesde(evento: Event): void {
    this.fechaDesde.set((evento.target as HTMLInputElement).value);
    this.aplicarFiltros();
  }

  cambiarFechaHasta(evento: Event): void {
    this.fechaHasta.set((evento.target as HTMLInputElement).value);
    this.aplicarFiltros();
  }

  onCreate(): void {
    if (this.esAdmin() && this.opcionesCargadas()) {
      this.mostrarDialogo('Nueva cita');
    }
  }

  onEdit(cita: CitaModel): void {
    if (this.esAdmin() && this.opcionesCargadas() && cita.estado === 'Programada') {
      this.mostrarDialogo('Editar cita', cita);
    }
  }

  onCancel(cita: CitaModel): void {
    if ((!this.esAdmin() && !this.esPaciente()) || cita.estado !== 'Programada') {
      return;
    }

    this.confirmarAccion(
      '¿Está seguro de cancelar esta cita?',
      'Cita cancelada correctamente.',
      () => this.srvCitas.cancelar(cita.id),
    );
  }

  onComplete(cita: CitaModel): void {
    if ((!this.esAdmin() && !this.esMedico()) || cita.estado !== 'Programada' || !this.puedeCompletar(cita)) {
      return;
    }

    this.ejecutarAccion(
      this.srvCitas.cambiarEstado(cita.id, 'Completada'),
      'Cita marcada como Completada.',
    );
  }

  onDelete(cita: CitaModel): void {
    if (!this.esAdmin() || cita.estado !== 'Cancelada') {
      return;
    }

    this.confirmarAccion(
      '¿Está seguro de eliminar esta cita cancelada?',
      'Cita eliminada correctamente.',
      () => this.srvCitas.eliminar(cita.id),
    );
  }

  puedeCompletar(cita: CitaModel): boolean {
    const fechaHora = new Date(cita.fecha_hora.replace(' ', 'T')).getTime();
    return Number.isFinite(fechaHora) && fechaHora <= Date.now();
  }

  private cargarListas(): void {
    forkJoin({
      pacientes: this.srvCitas.listarPacientes(),
      medicos: this.srvCitas.listarMedicos(),
    }).subscribe({
      next: (respuesta) => {
        this.pacientes.set(respuesta.pacientes.data);
        this.medicos.set(respuesta.medicos.data);
        this.opcionesCargadas.set(true);
      },
      error: (error: unknown) => this.mostrarError(error),
    });
  }

  private mostrarDialogo(titulo: string, cita?: CitaModel): void {
    const dialogRef = this.dialog.open<FrmCita, DatosDialogoCita, CitaInput | undefined>(FrmCita, {
      width: '50vw',
      maxWidth: '35rem',
      data: {
        title: titulo,
        cita,
        pacientes: this.pacientes(),
        medicos: this.medicos(),
      },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((resultado) => {
      if (resultado !== undefined) {
        this.ejecutarAccion(
          this.srvCitas.guardar(resultado, cita?.id),
          cita === undefined ? 'Cita creada correctamente.' : 'Cita actualizada correctamente.',
        );
      }
    });
  }

  private confirmarAccion(mensaje: string, exito: string, accion: () => Observable<unknown>): void {
    this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: {
        icono: 'warning',
        texto: mensaje,
        textoAceptar: 'Confirmar',
        textoCancelar: 'Cancelar',
      },
    }).afterClosed().subscribe((confirmado) => {
      if (confirmado === true) {
        this.ejecutarAccion(accion(), exito);
      }
    });
  }

  private ejecutarAccion(accion: Observable<unknown>, exito: string): void {
    accion.subscribe({
      next: () => {
        this.srvCitas.recargar();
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
      data: {
        icono,
        texto: mensaje,
        textoAceptar,
      },
    });
  }
}
