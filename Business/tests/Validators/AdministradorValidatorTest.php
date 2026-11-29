<?php

declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\AdministradorValidator;
use PHPUnit\Framework\Attributes\DataProvider;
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

    #[DataProvider('invalidCreateFieldProvider')]
    public function testRejectsInvalidCreateFields(string $field, mixed $value): void
    {
        $administrator = $this->validAdministrator();
        $administrator[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validateCreate($administrator));
    }

    public static function invalidCreateFieldProvider(): array
    {
        return [
            'missing full name' => ['nombre_completo', ''],
            'invalid full name' => ['nombre_completo', 'Ana'],
            'missing username' => ['username', ''],
            'invalid username characters' => ['username', 'admin_01'],
            'short username' => ['username', 'admin'],
            'short password' => ['password', 'short'],
        ];
    }

    public function testAllowsOmittingPasswordOnUpdate(): void
    {
        self::assertSame([], $this->validator->validateUpdate([
            'nombre_completo' => 'Maria Elena Rodriguez',
        ]));
    }

    #[DataProvider('invalidUpdateFieldProvider')]
    public function testRejectsInvalidUpdateFields(string $field, mixed $value): void
    {
        self::assertArrayHasKey($field, $this->validator->validateUpdate([$field => $value]));
    }

    public static function invalidUpdateFieldProvider(): array
    {
        return [
            'invalid full name' => ['nombre_completo', 'Ana'],
            'invalid username' => ['username', 'admin_01'],
            'short password' => ['password', 'short'],
        ];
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
