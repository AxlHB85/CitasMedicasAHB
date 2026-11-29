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
  AdministradorModel,
  DatosDialogoAdministrador,
  ResultadoFrmAdministrador,
} from '../../shared/models/administrador-model';
import { AdministradorService } from '../../shared/services/administrador-service';
import { DialogoGeneral } from '../forms/dialogo-general/dialogo-general';
import { FrmAdministrador } from '../forms/frm-administrador/frm-administrador';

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
  selector: 'app-admin-component',
  styleUrl: './admin-component.css',
  templateUrl: './admin-component.html',
})
export class AdminComponent implements OnInit {
  readonly srvAdministrador = inject(AdministradorService);
  readonly dialog = inject(MatDialog);
  readonly dataSource = signal<AdministradorModel[]>([]);
  readonly displayedColumns = ['id', 'nombre_completo', 'username', 'botonera'];
  readonly opcionesPagina = [5, 10, 20];
  readonly pageIndex = signal(0);
  readonly pageSize = signal(5);
  readonly panelFilterState = signal(false);
  readonly buscarID = signal<number | null>(null);
  readonly totalAdministradores = computed(() =>
    this.srvAdministrador.administradores.value()?.pagination?.total ?? 0
  );
  readonly objFilter = signal({ nombre: '' });
  readonly frmFilter = form(this.objFilter, (s) => {
    s.nombre;
  });

  constructor() {
    effect(() => {
      const respuesta = this.srvAdministrador.administradores.value();
      if (respuesta !== undefined) {
        this.dataSource.set(respuesta.data);
      }
    });

    effect(() => {
      const error = this.srvAdministrador.administradores.error();
      if (error !== undefined && error !== null) {
        this.mostrarError(error);
      }
    });

    effect(() => {
      const id = this.buscarID();
      if (id === null) {
        return;
      }

      const respuesta = this.srvAdministrador.administradorPorId;
      if (respuesta.status() === 'resolved') {
        const administrador = respuesta.value()?.data;
        this.buscarID.set(null);
        if (administrador !== null && administrador !== undefined) {
          this.mostrarDialogo('Editar administrador', administrador, id);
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

  onFilterChange(evento: Event): void {
    this.objFilter.set({ nombre: (evento.target as HTMLInputElement).value });
    this.filtrarAdministradores();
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
    this.srvAdministrador.paginar(evento.pageIndex * evento.pageSize, evento.pageSize);
  }

  onCreate(): void {
    this.buscarID.set(null);
    this.mostrarDialogo('Nuevo administrador');
  }

  onEdit(id: number): void {
    if (this.buscarID() === id) {
      this.srvAdministrador.administradorPorId.reload();
    }
    this.buscarID.set(id);
    this.srvAdministrador.buscarPorId(id);
  }

  onDelete(administrador: AdministradorModel): void {
    this.dialog.open(DialogoGeneral, {
      width: '30vw',
      maxWidth: '20rem',
      data: {
        icono: 'warning',
        texto: `¿Está seguro de eliminar al administrador ${administrador.nombre_completo}?`,
        textoAceptar: 'Eliminar',
        textoCancelar: 'Cancelar',
      },
    }).afterClosed().subscribe((confirmado) => {
      if (confirmado === true) {
        this.ejecutarAccion(
          this.srvAdministrador.eliminar(administrador.id),
          'Administrador eliminado correctamente.',
        );
      }
    });
  }

  onResetPassw(administrador: AdministradorModel): void {
    if (!Number.isInteger(administrador.usuario_id) || administrador.usuario_id < 1) {
      this.alertar('error', 'No se pudo identificar la cuenta del administrador.', 'Aceptar');
      return;
    }

    this.mostrarDialogo('Restablecer contraseña', administrador);
  }

  private resetearFiltro(): void {
    this.objFilter.set({ nombre: '' });
    this.filtrarAdministradores();
  }

  private filtrarAdministradores(): void {
    this.pageIndex.set(0);
    this.srvAdministrador.filtrar({ nombre: this.objFilter().nombre });
  }

  private mostrarDialogo(titulo: string, administrador?: AdministradorModel, id?: number): void {
    const resetPassword = id === undefined && administrador !== undefined;
    const dialogRef = this.dialog.open<
      FrmAdministrador,
      DatosDialogoAdministrador,
      ResultadoFrmAdministrador | false | undefined
    >(FrmAdministrador, {
      width: '50vw',
      maxWidth: '35rem',
      data: {
        title: titulo,
        administrador,
        resetPassword,
      },
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((resultado) => {
      if (resultado === undefined || resultado === false) {
        return;
      }

      if (resultado.tipo === 'reset' && administrador !== undefined) {
        this.ejecutarAccion(
          this.srvAdministrador.resetearPassword(administrador.usuario_id, resultado.password),
          'Contraseña temporal asignada correctamente.',
          false,
        );
      } else if (resultado.tipo === 'guardar') {
        this.ejecutarAccion(
          this.srvAdministrador.guardar(resultado.datos, id),
          id === undefined ? 'Administrador creado correctamente.' : 'Administrador actualizado correctamente.',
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
