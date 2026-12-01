import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MedicoModel, ResultadoFrmMedico } from '../../shared/models/medico-model';
import { MedicoService } from '../../shared/services/medico-service';
import { FrmMedico } from '../forms/frm-medico/frm-medico';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { PrintService } from '../../shared/services/print.service';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatExpansionModule } from '@angular/material/expansion';
import { form, FormField } from '@angular/forms/signals';
import { Observable } from 'rxjs';
type FilterForm = {
  nombre: string;
  especialidad: string;
  licencia: string;
};
@Component({
  imports: [MatCardModule, MatButtonModule, MatIconModule, MatTableModule, 
    MatDialogModule, MatExpansionModule, MatFormFieldModule, MatInputModule,
  FormField, MatPaginatorModule],
  selector: 'app-medico-component',
  styleUrl: './medico-component.css',
  templateUrl: './medico-component.html',
})
export class MedicoComponent implements OnInit {
  buscarID = signal<number | null>(null);
  filtro : { nombre: string; cedula: string; especialidad: string} = { nombre: '', cedula: '', especialidad: ''};
  displayedColumns: string[] = [
    'id',
    'nombre_completo',
    'especialidad_nombre',
    'licencia',
    'telefono',
    'botonera'
  ];
  dataSource = signal<MedicoModel[]>([]);
  private readonly modoConsulta = signal<'editar' | 'detalle'>('editar');
  srvMedico = inject(MedicoService);
  private readonly srvPrint = inject(PrintService);
  dialog = inject(MatDialog);
  panelFilterState = signal(false);

  // Paginación
  readonly opcionesPagina = [5, 10, 20];
  pageIndex = signal(0);
  pageSize = signal(5);
  totalMedicos = computed(() => this.srvMedico.medicos.value()?.pagination?.total ?? 0);

  objFilter = signal<FilterForm>({
    nombre : '',
    especialidad : '',
    licencia: ''
  });

  frmFilter = form(this.objFilter, (s) => {
    s.nombre;
    s.especialidad;
    s.licencia;
  });  


  constructor() {
    effect(() => {
      const respuesta = this.srvMedico.medicos.value();
      if (respuesta !== undefined) {
        this.dataSource.set(respuesta.data);
      }

    });

    effect(() => {
      const id = this.buscarID();
      const respuesta = this.srvMedico.medicoPorId;

      if (id === null) {
        return;
      }

      if (respuesta.status() === 'resolved') {
        const medico = respuesta.value()?.data;
        if (medico?.id !== id) {
          return;
        }
        if (this.modoConsulta() === 'detalle') {
          this.mostrarDialogo('Detalle del médico', medico, true);
        } else {
          this.mostrarDialogo('Editar Médico', medico, false, id);
        }
      } else if (respuesta.status() === 'error') {
        this.mostrarError(respuesta.error());
      }
    });
  }
  private resetearFiltro() {
    this.filtro = { nombre: '', cedula: '', especialidad: ''};
    this.filtrarMedicos();
  }
  private filtrarMedicos() {
    this.pageIndex.set(0); // el servicio también vuelve al offset 0
    this.srvMedico.filtrar(this.filtro);
  }
  onPage(evento: PageEvent) {
    this.pageIndex.set(evento.pageIndex);
    this.pageSize.set(evento.pageSize);
    this.srvMedico.paginar(evento.pageIndex * evento.pageSize, evento.pageSize);
  }
  private alertar(icono: string, mensaje: string, textoAceptar: string) {
    this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: {
        icono: icono,
        texto: mensaje,
        textoAceptar: textoAceptar
      }
    });
  }

  public mostrarDialogo(titulo: string, datos?: MedicoModel, info?: boolean, id?: number, resetPassword = false) {
    const dialogRef = this.dialog.open<FrmMedico, unknown, ResultadoFrmMedico | false | undefined>(FrmMedico, {
      width: '50vw',
      maxWidth: '35rem',
      data: {
        title: titulo,
        data: datos,
        info,
        ...(resetPassword ? { resetPassword: true } : {}),
      },
      disableClose : true
    });
    dialogRef.afterClosed().subscribe((medicoCreado) => {
      if (medicoCreado === undefined || medicoCreado === false) {
        return;
      }

      if (medicoCreado.tipo === 'reset' && datos?.usuario_id !== undefined) {
        this.ejecutarAccion(
          this.srvMedico.resetearPassword(datos.usuario_id, medicoCreado.password),
          'Contraseña temporal asignada correctamente.',
          false,
        );
      } else if (medicoCreado.tipo === 'guardar') {
        this.srvMedico.guardar(medicoCreado.datos, id).subscribe({
          next: () => {
            this.resetearFiltro();
            this.alertar('check', id === undefined ? 'Datos creados' : 'Datos actualizados', 'Aceptar');
          },
          error: (error: unknown) => this.mostrarError(error),
        });
      }
    });
  } //Fin de mostrarDialogo  

  onCreate() {
    this.buscarID.set(null);

    this.mostrarDialogo('Nuevo Médico');
  }
  onEdit(id: number) {
    this.buscarMedico(id, 'editar');
  }
  onInfo(id: number) {
    this.buscarMedico(id, 'detalle');
  }
  onDelete(medico: MedicoModel) {
    this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: {
        icono: 'warning',
        texto: `¿Está seguro de eliminar al médico ${medico.nombre_completo}?`,
        textoAceptar: 'Eliminar',
        textoCancelar: 'Cancelar',
      },
    }).afterClosed().subscribe((confirmado) => {
      if (confirmado === true && medico.id !== undefined) {
        this.ejecutarAccion(this.srvMedico.eliminar(medico.id), 'Médico eliminado correctamente.');
      }
    });
  }
  onResetPassw(medico: MedicoModel) {
    const usuarioId = medico.usuario_id;
    if (typeof usuarioId !== 'number' || !Number.isInteger(usuarioId) || usuarioId < 1) {
      this.alertar('error', 'No se pudo identificar la cuenta del médico.', 'Aceptar');
      return;
    }

    this.mostrarDialogo('Restablecer contraseña', medico, false, undefined, true);
  }
  onPrint(): void {
    const columnas = ['Id', 'Nombre', 'Especialidad', 'Licencia', 'Teléfono'];
    const filas = this.dataSource().map((fila) => [
      fila.id?.toString() ?? '',
      fila.nombre_completo,
      fila.especialidad_nombre ?? '',
      fila.licencia ?? '',
      fila.telefono ?? ''
    ]);
    this.srvPrint.print(columnas, filas, 'Catálogo de médicos');
  }
  onFilterClose() {
    this.resetearFiltro();
    this.panelFilterState.set(false);
  }
  toggleFilterPanel(): void {
    this.panelFilterState.update((isOpen) => !isOpen);
  }

  onFilterChange() {
    this.filtro.nombre = this.objFilter().nombre;
    this.filtro.especialidad = this.objFilter().especialidad;
    this.filtro.cedula = this.objFilter().licencia;
    // console.log(this.filtro);
    this.filtrarMedicos();
  }

  onFilterInput(field: keyof FilterForm, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.objFilter.update((filter) => ({ ...filter, [field]: value }));
    this.onFilterChange();
  }

  ngOnInit(): void {
    this.resetearFiltro();
  }

  private buscarMedico(id: number, modo: 'editar' | 'detalle'): void {
    if (this.buscarID() === id) {
      this.srvMedico.medicoPorId.reload();
    }
    this.modoConsulta.set(modo);
    this.buscarID.set(id);
    this.srvMedico.buscarPorId(id);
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
      if (body !== null && typeof body === 'object') {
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
      } else if (typeof body === 'string' && body.trim() !== '') {
        mensaje = body;
      }
    } else if (error instanceof Error && error.message) {
      mensaje = error.message;
    }
    this.alertar('error', mensaje, 'Aceptar');
  }
}
