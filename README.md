# Citas Médicas

## Inicio local con Docker

1. Copia `.env.example` a `.env` y cambia las contraseñas y secretos por valores aleatorios.
2. Desde la raíz del proyecto, ejecuta `docker compose up --build`.
3. Abre `http://localhost:4200`.

La API de negocio queda disponible en `http://localhost:9090/api`. La base de datos se publica en el puerto `3307`; la API interna de datos solo es accesible desde la red de Docker. Para detener los servicios, ejecuta `docker compose down`.

En este proyecto de práctica, no se puede eliminar un paciente con citas Programadas o Completadas. Si solo tiene citas Canceladas, estas se eliminan junto con el paciente.

No subas el archivo `.env`; contiene credenciales locales. El SQL inicial se carga al crear por primera vez el volumen de MySQL.
