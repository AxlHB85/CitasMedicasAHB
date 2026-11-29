import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import {
  PacienteCreateInput,
  PacienteModel,
  PacienteUpdateInput,
} from '../models/paciente-model';
import { environment } from '../../../environments/environment';

type ParametrosPaciente = Record<string, string | number | boolean>;

interface RespuestaPacientes {
  data: PacienteModel[];
  pagination: {
    offset: number;
    limit: number;
    total: number;
  };
}

interface RespuestaPaciente {
  data: PacienteModel | null;
}

const API_URL = environment.servidor;

@Injectable({ providedIn: 'root' })
export class PacienteService {
  private readonly http = inject(HttpClient);
  private readonly parametros = signal<ParametrosPaciente | null>(null);
  private readonly pacienteId = signal<number | null>(null);
  private readonly pagina = signal({ offset: 0, limit: 5 });

  readonly pacientes = httpResource<RespuestaPacientes>(() => {
    const parametros = this.parametros();
    const { offset, limit } = this.pagina();
    if (parametros === null) {
      return undefined;
    }

    return {
      url: `${API_URL}/pacientes/filter/${offset}/${limit}`,
      params: parametros,
    };
  });

  readonly pacientePorId = httpResource<RespuestaPaciente>(() => {
    const id = this.pacienteId();
    return id === null ? undefined : `${API_URL}/pacientes/${id}`;
  });

  filtrar(parametros: ParametrosPaciente): void {
    this.pagina.update((pagina) => ({ ...pagina, offset: 0 }));
    this.parametros.set({ ...parametros });
  }

  paginar(offset: number, limit: number): void {
    this.pagina.set({ offset, limit });
  }

  buscarPorId(id: number): void {
    this.pacienteId.set(id);
  }

  guardar(datos: PacienteCreateInput | PacienteUpdateInput, id?: number): Observable<unknown> {
    return id === undefined
      ? this.http.post(`${API_URL}/pacientes`, datos)
      : this.http.put(`${API_URL}/pacientes/${id}`, datos);
  }

  eliminar(id: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/pacientes/${id}`);
  }

  resetearPassword(usuarioId: number, password: string): Observable<unknown> {
    return this.http.patch(`${API_URL}/usuarios/reset-password/${usuarioId}`, { password });
  }
}
