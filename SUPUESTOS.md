# Supuestos

Este archivo resume las reglas asumidas para las funciones de la aplicación y las cuentas de prueba locales. Las cuentas de prueba no deben usarse en producción.

## Reglas asumidas

- Los roles tienen estos identificadores: Administrador `1`, Médico `2` y Paciente `3`.
- Solo un Administrador puede administrar las cuentas y los datos de médicos y pacientes.
- Las citas usan los estados `Programada`, `Completada` y `Cancelada`.
- No se permite duplicar el horario de una cita Programada para el mismo médico o paciente.
- Un Paciente puede cancelar únicamente sus propias citas y con la anticipación configurada en `CITAS_HORAS_MIN_CANCELACION`; si no se define, se usan 24 horas. El Administrador puede cancelar sin esa restricción.
- El Médico puede marcar una cita propia como Completada cuando ya llegó su fecha y hora.
- Para cambiar la contraseña se requiere la actual; la nueva debe tener al menos 8 caracteres, ser distinta y coincidir con la confirmación. El Administrador asigna contraseñas temporales mediante el restablecimiento.

## Cuentas de prueba

El archivo `db_dump/scripts.sql` crea estas cuentas para desarrollo:

| Rol | Usuario | Contraseña |
|---|---|---|
| Administrador | `admin.demo` | `Admin123#` |
| Médico | `medico.demo` | `Medico123#` |
| Paciente | `paciente.demo` | `Paciente123#` |

El SQL guarda hashes bcrypt, no las contraseñas en texto. Estas contraseñas son solo para la base de datos de prueba.

## Ajustes de pacientes

- Los endpoints de pacientes están restringidos al rol Administrador.
- La cédula acepta 9 dígitos o DIMEX de 12 dígitos que comienza con 5. Se validan también nombre, fecha de nacimiento, teléfono, usuario y contraseña al crear o actualizar.
- La actualización solo permite cambiar cédula, nombre, fecha de nacimiento y teléfono. Los duplicados y los borrados no permitidos responden con `409`.
- No se puede borrar un paciente con citas Programadas ni con citas Completadas, para conservar el historial exigido por RN-07. Al borrar un paciente que solo tiene citas Canceladas, estas citas se eliminan junto con el paciente y su usuario.
- Las respuestas de lectura incluyen `usuario_id` para poder restablecer la contraseña de la cuenta correcta, sin exponer la contraseña ni su hash.

## Archivos de entorno

Usa `.env.example` como plantilla y coloca las credenciales locales únicamente en `.env`. No copies secretos reales a este documento ni a los archivos de ejemplo.
