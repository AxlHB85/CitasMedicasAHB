<?php

declare(strict_types=1);

namespace App\Validators;

final class CitasValidator
{
    public function validateId(mixed $id, string $field = 'id'): array
    {
        $validatedId = filter_var($id, FILTER_VALIDATE_INT);
        if ($validatedId === false || $validatedId < 1) {
            return [$field => 'Debe ser un entero positivo.'];
        }

        return [];
    }

    public function validateCreate(array $data): array
    {
        $errors = [];
        $allowedFields = ['paciente_id', 'medico_id', 'fecha_hora', 'motivo'];

        foreach (array_diff(array_keys($data), $allowedFields) as $field) {
            $errors[$field] = 'Este campo no se puede enviar al crear una cita.';
        }

        foreach (['paciente_id', 'medico_id'] as $field) {
            $validatedId = filter_var($data[$field] ?? null, FILTER_VALIDATE_INT);
            if ($validatedId === false || $validatedId < 1) {
                $errors[$field] = 'Debe ser un entero positivo.';
            }
        }

        if (!$this->isValidDateTime($data['fecha_hora'] ?? null)) {
            $errors['fecha_hora'] = 'Debe tener el formato Y-m-d H:i:s.';
        } elseif (new \DateTimeImmutable($data['fecha_hora']) <= new \DateTimeImmutable()) {
            $errors['fecha_hora'] = 'La fecha y hora deben ser futuras.';
        }

        if (array_key_exists('motivo', $data) && $data['motivo'] !== null) {
            if (!is_string($data['motivo'])) {
                $errors['motivo'] = 'El motivo debe ser texto o null.';
            } elseif (mb_strlen($data['motivo']) > 500) {
                $errors['motivo'] = 'El motivo no puede exceder 500 caracteres.';
            }
        }

        return $errors;
    }

    public function validateUpdate(array $data): array
    {
        $allowedFields = ['paciente_id', 'medico_id', 'fecha_hora', 'motivo'];
        $errors = [];

        foreach (array_diff(array_keys($data), $allowedFields) as $field) {
            $errors[$field] = 'Este campo no se puede actualizar en una cita.';
        }

        if (array_intersect(array_keys($data), $allowedFields) === []) {
            $errors['body'] = 'Debe indicar al menos un campo válido para actualizar.';
        }

        foreach (['paciente_id', 'medico_id'] as $field) {
            if (!array_key_exists($field, $data)) {
                continue;
            }

            $validatedId = filter_var($data[$field], FILTER_VALIDATE_INT);
            if ($validatedId === false || $validatedId < 1) {
                $errors[$field] = 'Debe ser un entero positivo.';
            }
        }

        if (array_key_exists('fecha_hora', $data)) {
            if (!$this->isValidDateTime($data['fecha_hora'])) {
                $errors['fecha_hora'] = 'Debe tener el formato Y-m-d H:i:s.';
            } elseif (new \DateTimeImmutable($data['fecha_hora']) <= new \DateTimeImmutable()) {
                $errors['fecha_hora'] = 'La fecha y hora deben ser futuras.';
            }
        }

        if (array_key_exists('motivo', $data) && $data['motivo'] !== null) {
            if (!is_string($data['motivo'])) {
                $errors['motivo'] = 'El motivo debe ser texto o null.';
            } elseif (mb_strlen($data['motivo']) > 500) {
                $errors['motivo'] = 'El motivo no puede exceder 500 caracteres.';
            }
        }

        return $errors;
    }

    public function validateFilter(array $params, mixed $offset, mixed $limit): array
    {
        $errors = [];
        $allowedParams = ['estado', 'paciente_id', 'medico_id', 'fecha_desde', 'fecha_hasta'];
        $validatedOffset = filter_var($offset, FILTER_VALIDATE_INT);
        $validatedLimit = filter_var($limit, FILTER_VALIDATE_INT);

        foreach (array_diff(array_keys($params), $allowedParams) as $field) {
            $errors[$field] = 'Este filtro no está permitido.';
        }
        if ($validatedOffset === false || $validatedOffset < 0) {
            $errors['offset'] = 'Debe ser un entero mayor o igual a 0.';
        }
        if ($validatedLimit === false || $validatedLimit < 1 || $validatedLimit > 100) {
            $errors['limit'] = 'Debe ser un entero entre 1 y 100.';
        }

        if (isset($params['estado']) && !in_array($params['estado'], ['Programada', 'Completada', 'Cancelada'], true)) {
            $errors['estado'] = 'El estado de la cita no es válido.';
        }
        foreach (['paciente_id', 'medico_id'] as $field) {
            if (isset($params[$field])) {
                $validatedId = filter_var($params[$field], FILTER_VALIDATE_INT);
                if ($validatedId === false || $validatedId < 1) {
                    $errors[$field] = 'Debe ser un entero positivo.';
                }
            }
        }
        foreach (['fecha_desde', 'fecha_hasta'] as $field) {
            if (isset($params[$field]) && !$this->isValidDateTime($params[$field])) {
                $errors[$field] = 'Debe tener el formato Y-m-d H:i:s.';
            }
        }

        return $errors;
    }

    public function validateEstado(array $data): array
    {
        if (array_keys($data) !== ['estado'] || !in_array($data['estado'] ?? null, ['Completada', 'Cancelada'], true)) {
            return ['estado' => 'Solo se permite cambiar el estado a Completada o Cancelada.'];
        }

        return [];
    }

    private function isValidDateTime(mixed $value): bool
    {
        if (!is_string($value)) {
            return false;
        }

        $dateTime = trim($value);
        $parsedDateTime = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $dateTime);
        $dateErrors = \DateTimeImmutable::getLastErrors();

        return $parsedDateTime !== false
            && ($dateErrors === false || ($dateErrors['warning_count'] === 0 && $dateErrors['error_count'] === 0))
            && $parsedDateTime->format('Y-m-d H:i:s') === $dateTime;
    }
}