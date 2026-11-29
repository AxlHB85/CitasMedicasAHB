<?php

declare(strict_types=1);

namespace App\Validators;

use Respect\Validation\ValidatorBuilder as v;

final class AdministradorValidator
{
    public function validateCreate(array $data): array
    {
        return $this->validate($data, true);
    }

    public function validateUpdate(array $data): array
    {
        return $this->validate($data, false);
    }

    private function validate(array $data, bool $creating): array
    {
        $rules = [
            'nombre_completo' => [
                'rule' => v::stringType()
                    ->notBlank()
                    ->length(v::between(11, 150))
                    ->regex('/^[A-Za-zÑñÁÉÍÓÚáéíóú]{2,}(?: [A-Za-zÑñÁÉÍÓÚáéíóú]{2,}){1,3}$/u'),
                'message' => 'El nombre completo es obligatorio y debe tener entre 11 y 150 caracteres, solo letras y espacios.',
            ],
            'username' => [
                'rule' => v::stringType()
                    ->notBlank()
                    ->length(v::between(8, 16))
                    ->regex('/^[a-z0-9]{8,16}$/'),
                'message' => 'El username es obligatorio y debe tener entre 8 y 16 caracteres, solo letras minúsculas y números.',
            ],
            'password' => [
                'rule' => v::stringType()->notBlank()->length(v::between(8, PHP_INT_MAX)),
                'message' => 'La contraseña debe tener al menos 8 caracteres.',
            ],
        ];

        $errors = [];
        foreach ($rules as $field => $config) {
            if (!$creating && !array_key_exists($field, $data)) {
                continue;
            }
            if ($config['rule']->validate($data[$field] ?? null)->hasFailed()) {
                $errors[$field] = $config['message'];
            }
        }

        return $errors;
    }
}
