import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AdministradorCreateInput,
  AdministradorModel,
  AdministradorUpdateInput,
} from '../models/administrador-model';
import { environment } from '../../../environments/environment';

type ParametrosAdministrador = Record<string, string | number | boolean>;

interface RespuestaAdministradores {
  data: AdministradorModel[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
  };
}

interface RespuestaAdministrador {
  data: AdministradorModel | null;
}

const API_URL = environment.servidor;

@Injectable({ providedIn: 'root' })
export class AdministradorService {
  private readonly http = inject(HttpClient);
  private readonly parametros = signal<ParametrosAdministrador | null>(null);
  private readonly administradorId = signal<number | null>(null);
  private readonly pagina = signal({ offset: 0, limit: 5 });

  readonly administradores = httpResource<RespuestaAdministradores>(() => {
    const parametros = this.parametros();
    const { offset, limit } = this.pagina();
    if (parametros === null) {
      return undefined;
    }

    return {
      url: `${API_URL}/administradores/filter/${offset}/${limit}`,
      params: parametros,
    };
  });

  readonly administradorPorId = httpResource<RespuestaAdministrador>(() => {
    const id = this.administradorId();
    return id === null ? undefined : `${API_URL}/administradores/${id}`;
  });

  filtrar(parametros: ParametrosAdministrador): void {
    this.pagina.update((pagina) => ({ ...pagina, offset: 0 }));
    this.parametros.set({ ...parametros });
  }

  paginar(offset: number, limit: number): void {
    this.pagina.set({ offset, limit });
  }

  buscarPorId(id: number): void {
    this.administradorId.set(id);
  }

  guardar(datos: AdministradorCreateInput | AdministradorUpdateInput, id?: number): Observable<unknown> {
    return id === undefined
      ? this.http.post(`${API_URL}/administradores`, datos)
      : this.http.put(`${API_URL}/administradores/${id}`, datos);
  }

  eliminar(id: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/administradores/${id}`);
  }

  resetearPassword(usuarioId: number, password: string): Observable<unknown> {
    return this.http.patch(`${API_URL}/usuarios/reset-password/${usuarioId}`, { password });
  }
}
