export type EstadoCita = 'Programada' | 'Completada' | 'Cancelada';

export interface CitaModel {
  id: number;
  paciente_id: number;
  paciente: string;
  medico_id: number;
  medico: string;
  fecha_hora: string;
  estado: EstadoCita;
  motivo: string | null;
}

export interface CitaInput {
  paciente_id: number;
  medico_id: number;
  fecha_hora: string;
  motivo: string;
}

export interface PersonaCita {
  id: number;
  nombre_completo: string;
}

export interface FiltrosCita {
  estado?: EstadoCita;
  paciente_id?: number;
  medico_id?: number;
  fecha_desde?: string;
  fecha_hasta?: string;
}

export interface RespuestaCitas {
  data: CitaModel[];
  pagination?: {
    offset: number;
    limit: number;
    total: number;
  };
}

export interface DatosDialogoCita {
  title: string;
  cita?: CitaModel;
  pacientes: PersonaCita[];
  medicos: PersonaCita[];
}
