-- Tablas del Sistema
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS citas_medicas;
USE citas_medicas;

CREATE TABLE roles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    rol_id INT NOT NULL,
    activo BOOLEAN DEFAULT 1,
    tkRef VARCHAR(255),
    FOREIGN KEY (rol_id) REFERENCES roles(id)
);

CREATE TABLE pacientes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT, -- Vinculado para login
    cedula VARCHAR(20) NOT NULL UNIQUE,
    nombre_completo VARCHAR(150) NOT NULL,
    fecha_nacimiento DATE NOT NULL,    
    telefono VARCHAR(20),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE especialidades (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL
);

CREATE TABLE medicos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL, -- Vinculado para login
    especialidad_id INT NOT NULL,
    nombre_completo VARCHAR(150) NOT NULL,
    licencia VARCHAR(50) NOT NULL UNIQUE,
    telefono VARCHAR(20),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    FOREIGN KEY (especialidad_id) REFERENCES especialidades(id)
);

CREATE TABLE administradores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT, -- Vinculado para login
    nombre_completo VARCHAR(150) NOT NULL,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);

CREATE TABLE citas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    paciente_id INT NOT NULL,
    medico_id INT NOT NULL,
    fecha_hora DATETIME NOT NULL,
    estado ENUM('Programada', 'Completada', 'Cancelada') DEFAULT 'Programada',
    motivo TEXT,
    -- 1 solo cuando la cita está Programada; NULL en otro caso (UNIQUE admite varios NULL),
    -- así un horario cancelado o completado puede volver a agendarse
    slot_activo TINYINT GENERATED ALWAYS AS (IF(estado = 'Programada', 1, NULL)) STORED,
    FOREIGN KEY (paciente_id) REFERENCES pacientes(id),
    FOREIGN KEY (medico_id) REFERENCES medicos(id),
    -- evita dos citas programadas del mismo médico a la misma hora (incluso con peticiones simultáneas)
    UNIQUE KEY uq_cita_medico_horario (medico_id, fecha_hora, slot_activo),
    -- evita dos citas programadas del mismo paciente a la misma hora
    UNIQUE KEY uq_cita_paciente_horario (paciente_id, fecha_hora, slot_activo)
);

-- Procedimiento Almacenado: Agendar Cita con validación
DELIMITER //
CREATE PROCEDURE sp_crear_cita(
    IN p_paciente_id INT,
    IN p_medico_id INT,
    IN p_fecha_hora DATETIME,
    IN p_motivo TEXT,
    OUT p_resultado VARCHAR(100)
)
BEGIN
    DECLARE EXIT HANDLER FOR 1062
        SET p_resultado = 'Error: Conflicto de horario.';

    IF p_fecha_hora IS NULL OR p_fecha_hora <= NOW() THEN
        SET p_resultado = 'Error: La fecha y hora deben ser futuras.';
    ELSEIF NOT EXISTS (SELECT 1 FROM pacientes WHERE id = p_paciente_id) THEN
        SET p_resultado = 'Error: El paciente no existe.';
    ELSEIF NOT EXISTS (SELECT 1 FROM medicos WHERE id = p_medico_id) THEN
        SET p_resultado = 'Error: El médico no existe.';
    ELSEIF EXISTS (
        SELECT 1
        FROM citas
        WHERE medico_id = p_medico_id
          AND fecha_hora = p_fecha_hora
          AND estado = 'Programada'
    ) THEN
        SET p_resultado = 'Error: El médico ya tiene una cita en ese horario.';
    ELSEIF EXISTS (
        SELECT 1
        FROM citas
        WHERE paciente_id = p_paciente_id
          AND fecha_hora = p_fecha_hora
          AND estado = 'Programada'
    ) THEN
        SET p_resultado = 'Error: El paciente ya tiene una cita en ese horario.';
    ELSE
        INSERT INTO citas (paciente_id, medico_id, fecha_hora, motivo)
        VALUES (p_paciente_id, p_medico_id, p_fecha_hora, p_motivo);
        SET p_resultado = 'Cita agendada exitosamente.';
    END IF;
END //

-- SP para obtener citas de un paciente
CREATE PROCEDURE sp_obtener_citas_paciente(
    IN p_paciente_id INT
)
BEGIN
    SELECT c.id, c.fecha_hora, c.estado, c.motivo, m.nombre_completo AS medico, e.nombre AS especialidad
    FROM citas c
    INNER JOIN medicos m ON c.medico_id = m.id
    INNER JOIN especialidades e ON m.especialidad_id = e.id
    WHERE c.paciente_id = p_paciente_id
    ORDER BY c.fecha_hora DESC;
END //

-- SP para obtener citas de un paciente
CREATE PROCEDURE sp_obtener_citas_medico(
    IN m_medico_id INT
)
BEGIN
    SELECT c.id, c.fecha_hora, c.estado, c.motivo, p.nombre_completo AS paciente
    FROM citas c
    INNER JOIN pacientes p ON c.paciente_id = p.id
    WHERE c.medico_id = m_medico_id
    ORDER BY c.fecha_hora DESC;
END //

DELIMITER ;

insert into roles (nombre) values ('Administrador');
insert into roles (nombre) values ('Médico');
insert into roles (nombre) values ('Paciente');

insert into especialidades (nombre) values ('Cardiología');
insert into especialidades (nombre) values ('Dermatología');
insert into especialidades (nombre) values ('Pediatría');

INSERT INTO usuarios (username, password, rol_id, activo) VALUES
    ('admin.demo', '$2y$10$.z/.nVtPf7Frr9QOIuFpkuE.3pwk1vbb8Jw7AEy27BSpNdjNsc4ty',
        (SELECT id FROM roles WHERE nombre = 'Administrador'), 1),
    ('medico.demo', '$2y$10$yB6m1fn3Gf0g6rKx3dS4cO2kA3yY8/D9J5rY4V19b0qJZyCTCmM.i',
        (SELECT id FROM roles WHERE nombre = 'Médico'), 1),
    ('paciente.demo', '$2y$10$NYfVOIx90G7Gw12bNFxp6.l1jTrVHpz9XmxqLPTQTWuYGCKUxaky2',
        (SELECT id FROM roles WHERE nombre = 'Paciente'), 1);

INSERT INTO administradores (usuario_id, nombre_completo)
SELECT id, 'Administradora de Prueba'
FROM usuarios
WHERE username = 'admin.demo';

INSERT INTO medicos (usuario_id, especialidad_id, nombre_completo, licencia, telefono)
SELECT u.id, e.id, 'Dr. Demo Médico', 'LIC-DEMO-001', '555-0101'
FROM usuarios u
CROSS JOIN especialidades e
WHERE u.username = 'medico.demo'
  AND e.nombre = 'Cardiología';

INSERT INTO pacientes (usuario_id, cedula, nombre_completo, fecha_nacimiento, telefono)
SELECT id, 'CED-DEMO-001', 'Paciente de Prueba', '1990-01-15', '555-0102'
FROM usuarios
WHERE username = 'paciente.demo';

INSERT INTO citas (paciente_id, medico_id, fecha_hora, estado, motivo)
SELECT p.id, m.id, datos.fecha_hora, datos.estado, datos.motivo
FROM pacientes p
JOIN usuarios up ON up.id = p.usuario_id AND up.username = 'paciente.demo'
CROSS JOIN medicos m
JOIN usuarios um ON um.id = m.usuario_id AND um.username = 'medico.demo'
CROSS JOIN (
    SELECT '2026-12-01 09:00:00' AS fecha_hora, 'Programada' AS estado, 'Consulta de seguimiento' AS motivo
    UNION ALL
    SELECT '2026-12-08 10:00:00', 'Programada', 'Revisión general'
    UNION ALL
    SELECT '2026-11-20 11:00:00', 'Completada', 'Consulta de cardiología'
    UNION ALL
    SELECT '2026-11-25 12:00:00', 'Cancelada', 'Control cancelado'
) AS datos;
