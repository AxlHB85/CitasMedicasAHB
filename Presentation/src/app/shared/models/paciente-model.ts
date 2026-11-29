export interface PacienteModel {
  id: number;
  usuario_id: number;
  cedula: string;
  nombre_completo: string;
  fecha_nacimiento: string;
  telefono: string | null;
}

export interface PacienteCreateInput {
  cedula: string;
  nombre_completo: string;
  fecha_nacimiento: string;
  telefono: string | null;
  username: string;
  password: string;
}

export interface PacienteUpdateInput {
  cedula: string;
  nombre_completo: string;
  fecha_nacimiento: string;
  telefono: string | null;
}

export type ResultadoFrmPaciente =
  | { tipo: 'guardar'; datos: PacienteCreateInput | PacienteUpdateInput }
  | { tipo: 'reset'; password: string };

export interface DatosDialogoPaciente {
  title: string;
  paciente?: PacienteModel;
  info?: boolean;
  resetPassword?: boolean;
}
