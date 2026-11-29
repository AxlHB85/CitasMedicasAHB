<?php

declare(strict_types=1);

namespace App\Tests\Validators;

use App\Validators\PasswordValidator;
use PHPUnit\Framework\Attributes\DataProvider;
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

    #[DataProvider('invalidChangeFieldProvider')]
    public function testRejectsInvalidChangeFields(string $field, mixed $value): void
    {
        $passwordChange = $this->validPasswordChange();
        $passwordChange[$field] = $value;

        self::assertArrayHasKey($field, $this->validator->validateChange($passwordChange));
    }

    public static function invalidChangeFieldProvider(): array
    {
        return [
            'missing current password' => ['actual', ''],
            'short new password' => ['nueva', 'short'],
            'missing new password' => ['nueva', ''],
            'missing confirmation' => ['confirmacion', ''],
            'mismatched confirmation' => ['confirmacion', 'otherPassword3'],
        ];
    }

    public function testRejectsUnchangedPassword(): void
    {
        $passwordChange = $this->validPasswordChange();
        $passwordChange['nueva'] = $passwordChange['actual'];
        $passwordChange['confirmacion'] = $passwordChange['actual'];

        self::assertArrayHasKey('nueva', $this->validator->validateChange($passwordChange));
    }

    public function testValidatesAdministratorProvidedTemporaryPassword(): void
    {
        self::assertSame([], $this->validator->validateReset($this->validReset()));
    }

    #[DataProvider('invalidResetFieldProvider')]
    public function testRejectsInvalidTemporaryPasswords(mixed $value): void
    {
        self::assertArrayHasKey('password', $this->validator->validateReset(['password' => $value]));
    }

    public static function invalidResetFieldProvider(): array
    {
        return [
            'missing password' => [null],
            'empty password' => [''],
            'short password' => ['short'],
            'non-string password' => [12345678],
        ];
    }

    private function validPasswordChange(): array
    {
        return [
            'actual' => 'passwordAnterior1',
            'nueva' => 'passwordNueva2',
            'confirmacion' => 'passwordNueva2',
        ];
    }

    private function validReset(): array
    {
        return ['password' => 'temporaryPassword1'];
    }
}
