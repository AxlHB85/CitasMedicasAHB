<?php
declare (strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class PacienteValidator {
    private function reglas(): array {
        return [
            'cedula' => [
                'regla' => v::stringType()
                    ->notBlank()
                    ->regex('/^(?:[1-9][0-9]{8}|5[0-9]{11})$/'),
                'mensaje' => 'La cédula es obligatoria y debe tener 9 caracteres numéricos ó dimex de 12 dígitos iniciando con 5.',
            ],
            'nombre_completo' => [
                'regla' => v::stringType()
                    ->notBlank()
                    ->length(v::between(11, 150))
                    ->regex('/^[A-Za-zÑñÁÉÍÓÚáéíóú]{2,}(?: [A-Za-zÑñÁÉÍÓÚáéíóú]{2,}){1,3}$/u'),
                'mensaje' => 'El nombre completo es obligatorio y debe tener entre 11 y 150 caracteres, solo letras y espacios.',
            ],
            'fecha_nacimiento' => [
                'regla' => v::stringType()->notBlank(),
                'mensaje' => 'La fecha de nacimiento debe ser una fecha válida con formato Y-m-d.',
            ],
            'username' => [
                'regla' => v::stringType()
                ->notBlank()
                ->length(v::between(8, 16))
                ->regex('/^[a-z0-9]{8,16}$/'),
                'mensaje' => 'El username debe tener entre 8 y 16 caracteres y solo letras minúsculas y números, sin espacios.',
            ],
            'password' => [
                'regla' => v::stringType()
                    ->notBlank()
                    ->length(v::between(8, 16))
                    ->regex('/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[#$@*])[\s\S]{8,16}$/'),
                'mensaje' => 'La contraseña debe tener entre 8 y 16 caracteres, incluir mayúscula, minúscula, número y un símbolo especial.',
            ],
            'telefono' => [
                'regla' => v::stringType()
                    ->regex('/^[2-9][0-9]{3}-[0-9]{4}$/')
                    ->length(v::equals(9)),
                'mensaje' => 'El teléfono debe tener el formato 0000-0000 y 9 caracteres.',
            ],
        ];
    }

    public function validate(array $data): array {
        $errores = [];

        foreach ($this->reglas() as $campo => $config) {
            $valor = $data[$campo] ?? null;
            $regla = $config['regla'];
            $mensaje = $config['mensaje'];
            if ($campo === 'telefono' && ($valor === null || $valor === "")) {
                continue; // Permitir que el campo teléfono sea opcional
            }
            if ($regla->validate($valor)->hasFailed()
                || ($campo === 'fecha_nacimiento' && !$this->fechaValida($valor))) {
                $errores[$campo] = $mensaje;
            }
        }

        return $errores;
    }

    public function validateUpdate(array $data): array {
        $allowedFields = ['cedula', 'nombre_completo', 'fecha_nacimiento', 'telefono'];
        $errors = [];

        foreach (array_diff(array_keys($data), $allowedFields) as $field) {
            $errors[$field] = 'Este campo no se puede actualizar.';
        }
        if (array_intersect(array_keys($data), $allowedFields) === []) {
            $errors['body'] = 'Debe indicar al menos un campo válido para actualizar.';
        }

        $rules = $this->reglas();
        foreach ($allowedFields as $field) {
            if (!array_key_exists($field, $data)) {
                continue;
            }
            $value = $data[$field];
            if ($field === 'telefono' && ($value === null || $value === '')) {
                continue;
            }
            if ($rules[$field]['regla']->validate($value)->hasFailed()
                || ($field === 'fecha_nacimiento' && !$this->fechaValida($value))) {
                $errors[$field] = $rules[$field]['mensaje'];
            }
        }

        return $errors;
    }

    private function fechaValida(mixed $value): bool {
        if (!is_string($value)) {
            return false;
        }

        $date = trim($value);
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $date);
        $errors = \DateTimeImmutable::getLastErrors();

        return $parsed !== false
            && ($errors === false || ($errors['warning_count'] === 0 && $errors['error_count'] === 0))
            && $parsed->format('Y-m-d') === $date;
    }
}