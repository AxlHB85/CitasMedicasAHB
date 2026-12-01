-- Para una base existente que ya tiene slot_activo y uq_cita_medico_horario.
-- Revisar y resolver los duplicados que devuelva esta consulta antes del ALTER.
USE citas_medicas;

SELECT paciente_id, fecha_hora, COUNT(*) AS cantidad
FROM citas
WHERE estado = 'Programada'
GROUP BY paciente_id, fecha_hora
HAVING COUNT(*) > 1;

ALTER TABLE citas
    ADD UNIQUE KEY uq_cita_paciente_horario (paciente_id, fecha_hora, slot_activo);
