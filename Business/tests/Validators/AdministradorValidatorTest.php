<?php

declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\AdministradorValidator;
use PHPUnit\Framework\TestCase;

final class AdministradorValidatorTest extends TestCase
{
    private AdministradorValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new AdministradorValidator();
    }

    public function testAcceptsValidAdministratorCreation(): void
    {
        self::assertSame([], $this->validator->validateCreate($this->validAdministrator()));
    }

    public function testRequiresNameUsernameAndMinimumPasswordLengthOnCreation(): void
    {
        $errors = $this->validator->validateCreate([
            'nombre_completo' => '',
            'username' => '',
            'password' => 'short',
        ]);

        self::assertArrayHasKey('nombre_completo', $errors);
        self::assertArrayHasKey('username', $errors);
        self::assertArrayHasKey('password', $errors);
    }

    public function testAllowsOmittingPasswordOnUpdate(): void
    {
        self::assertSame([], $this->validator->validateUpdate([
            'nombre_completo' => 'Maria Elena Rodriguez',
        ]));
    }

    public function testRejectsShortPasswordOnUpdateWhenProvided(): void
    {
        self::assertArrayHasKey('password', $this->validator->validateUpdate([
            'password' => 'short',
        ]));
    }

    private function validAdministrator(): array
    {
        return [
            'nombre_completo' => 'Maria Elena Rodriguez',
            'username' => 'mariaelena',
            'password' => 'Clave123',
        ];
    }
}
