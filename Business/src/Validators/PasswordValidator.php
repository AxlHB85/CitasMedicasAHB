<?php

declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class PasswordValidator
{
    public function validateChange(array $data): array
    {
        $rules = [
            'actual' => [
                'regla' => v::stringType()->notBlank(),
                'mensaje' => 'La contraseña actual es obligatoria.',
            ],
            'nueva' => [
                'regla' => v::stringType()->notBlank()->length(v::between(8, PHP_INT_MAX)),
                'mensaje' => 'La nueva contraseña debe tener al menos 8 caracteres.',
            ],
            'confirmacion' => [
                'regla' => v::stringType()->notBlank(),
                'mensaje' => 'La confirmación es obligatoria.',
            ],
        ];
        $errors = [];

        foreach ($rules as $field => $config) {
            if ($config['regla']->validate($data[$field] ?? null)->hasFailed()) {
                $errors[$field] = $config['mensaje'];
            }
        }
        if (is_string($data['actual'] ?? null)
            && is_string($data['nueva'] ?? null)
            && $data['actual'] === $data['nueva']) {
            $errors['nueva'] = 'La nueva contraseña debe ser distinta de la actual.';
        }
        if (is_string($data['nueva'] ?? null)
            && is_string($data['confirmacion'] ?? null)
            && $data['nueva'] !== $data['confirmacion']) {
            $errors['confirmacion'] = 'La confirmación debe coincidir con la nueva contraseña.';
        }

        return $errors;
    }

    public function validateReset(array $data): array
    {
        $rule = v::stringType()->notBlank()->length(v::between(8, PHP_INT_MAX));
        if ($rule->validate($data['password'] ?? null)->hasFailed()) {
            return ['password' => 'La contraseña temporal debe tener al menos 8 caracteres.'];
        }

        return [];
    }
}
