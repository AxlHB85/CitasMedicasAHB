export interface AdministradorModel {
  id: number;
  usuario_id: number;
  nombre_completo: string;
  username: string;
}

export interface AdministradorCreateInput {
  nombre_completo: string;
  username: string;
  password: string;
}

export interface AdministradorUpdateInput {
  nombre_completo: string;
  username: string;
}

export type ResultadoFrmAdministrador =
  | { tipo: 'guardar'; datos: AdministradorCreateInput | AdministradorUpdateInput }
  | { tipo: 'reset'; password: string };

export interface DatosDialogoAdministrador {
  title: string;
  administrador?: AdministradorModel;
  resetPassword?: boolean;
}
