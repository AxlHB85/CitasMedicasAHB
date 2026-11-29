import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CambiarPasswordInput } from '../models/user-model';
import { environment } from '../../../environments/environment';

const API_URL = environment.servidor;

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);

  cambiarPassword(datos: CambiarPasswordInput): Observable<unknown> {
    return this.http.patch(`${API_URL}/usuarios/password`, datos);
  }
}
