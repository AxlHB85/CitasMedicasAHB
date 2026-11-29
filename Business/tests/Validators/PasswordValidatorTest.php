<?php

declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\PasswordValidator;
use PHPUnit\Framework\TestCase;

final class PasswordValidatorTest extends TestCase
{
    private PasswordValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new PasswordValidator();
    }

    public function testAcceptsValidPasswordChange(): void
    {
        self::assertSame([], $this->validator->validateChange([
            'actual' => 'passwordAnterior1',
            'nueva' => 'passwordNueva2',
            'confirmacion' => 'passwordNueva2',
        ]));
    }

    public function testRejectsShortNewPassword(): void
    {
        self::assertArrayHasKey('nueva', $this->validator->validateChange([
            'actual' => 'passwordAnterior1',
            'nueva' => 'short',
            'confirmacion' => 'short',
        ]));
    }

    public function testRejectsUnchangedPasswordAndMismatchedConfirmation(): void
    {
        $errors = $this->validator->validateChange([
            'actual' => 'passwordAnterior1',
            'nueva' => 'passwordAnterior1',
            'confirmacion' => 'anotherPassword2',
        ]);

        self::assertArrayHasKey('nueva', $errors);
        self::assertArrayHasKey('confirmacion', $errors);
    }

    public function testValidatesAdministratorProvidedTemporaryPassword(): void
    {
        self::assertSame([], $this->validator->validateReset(['password' => 'temporaryPassword1']));
        self::assertArrayHasKey('password', $this->validator->validateReset(['password' => 'short']));
    }
}
