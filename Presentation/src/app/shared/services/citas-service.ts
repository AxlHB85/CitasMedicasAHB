import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { CitaInput, EstadoCita, FiltrosCita, PersonaCita, RespuestaCitas } from '../models/cita-model';
import { environment } from '../../../environments/environment';

type ParametrosCita = Record<string, string | number | boolean>;
type ConsultaCitas =
  | { tipo: 'admin'; filtros: ParametrosCita }
  | { tipo: 'propias' };

const API_URL = environment.servidor;

@Injectable({ providedIn: 'root' })
export class CitasService {
  private readonly http = inject(HttpClient);
  private readonly consulta = signal<ConsultaCitas | null>(null);
  private readonly pagina = signal({ offset: 0, limit: 5 });

  readonly citas = httpResource<RespuestaCitas>(() => {
    const consulta = this.consulta();
    if (consulta === null) {
      return undefined;
    }

    if (consulta.tipo === 'propias') {
      return { url: `${API_URL}/citas/mis-citas` };
    }

    const { offset, limit } = this.pagina();
    return {
      url: `${API_URL}/citas/filter/${offset}/${limit}`,
      params: consulta.filtros,
    };
  });

  listarPacientes(): Observable<{ data: PersonaCita[] }> {
    return this.http.get<{ data: PersonaCita[] }>(`${API_URL}/pacientes`);
  }

  listarMedicos(): Observable<{ data: PersonaCita[] }> {
    return this.http.get<{ data: PersonaCita[] }>(`${API_URL}/medicos`);
  }

  filtrar(filtros: FiltrosCita): void {
    const parametros: ParametrosCita = {};
    if (filtros.estado) {
      parametros['estado'] = filtros.estado;
    }
    if (filtros.paciente_id) {
      parametros['paciente_id'] = filtros.paciente_id;
    }
    if (filtros.medico_id) {
      parametros['medico_id'] = filtros.medico_id;
    }
    if (filtros.fecha_desde) {
      parametros['fecha_desde'] = filtros.fecha_desde;
    }
    if (filtros.fecha_hasta) {
      parametros['fecha_hasta'] = filtros.fecha_hasta;
    }

    this.pagina.update((pagina) => ({ ...pagina, offset: 0 }));
    this.consulta.set({ tipo: 'admin', filtros: parametros });
  }

  cargarMisCitas(): void {
    this.pagina.set({ offset: 0, limit: 5 });
    this.consulta.set({ tipo: 'propias' });
  }

  paginar(offset: number, limit: number): void {
    this.pagina.set({ offset, limit });
  }

  guardar(datos: CitaInput, id?: number): Observable<unknown> {
    const body = this.normalizar(datos);
    return id === undefined
      ? this.http.post(`${API_URL}/citas`, body)
      : this.http.put(`${API_URL}/citas/${id}`, body);
  }

  cancelar(id: number): Observable<unknown> {
    return this.http.patch(`${API_URL}/citas/cancel/${id}`, {});
  }

  cambiarEstado(id: number, estado: Exclude<EstadoCita, 'Programada'>): Observable<unknown> {
    return this.http.patch(`${API_URL}/citas/estado/${id}`, { estado });
  }

  eliminar(id: number): Observable<unknown> {
    return this.http.delete(`${API_URL}/citas/${id}`);
  }

  recargar(): void {
    this.citas.reload();
  }

  private normalizar(datos: CitaInput): Omit<CitaInput, 'motivo'> & { motivo: string | null } {
    const fechaHora = datos.fecha_hora.replace('T', ' ');
    return {
      ...datos,
      fecha_hora: fechaHora.length === 16 ? `${fechaHora}:00` : fechaHora,
      motivo: datos.motivo.trim() || null,
    };
  }
}
