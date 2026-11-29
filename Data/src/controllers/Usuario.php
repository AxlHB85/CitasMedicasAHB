<?php

declare(strict_types=1);

namespace App\controllers;

use App\Models\User;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Usuario
{
    public function __construct(private ContainerInterface $container)
    {
    }

    public function changePassword(Request $request, Response $response): Response
    {
        $this->container->get('eloquent');
        $userId = filter_var($request->getQueryParams()['usuario_id'] ?? null, FILTER_VALIDATE_INT);
        if ($userId === false || $userId === null || $userId < 1) {
            return $this->json($response, ['error' => 'No se pudo verificar la cuenta solicitante.'], 403);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $actual = $data['actual'] ?? null;
        $newPassword = $data['nueva'] ?? null;
        $confirmation = $data['confirmacion'] ?? null;
        $errors = [];

        if (!is_string($actual) || trim($actual) === '') {
            $errors['actual'] = 'La contraseña actual es obligatoria.';
        }
        if (!is_string($newPassword) || trim($newPassword) === '' || mb_strlen($newPassword) < 8) {
            $errors['nueva'] = 'La nueva contraseña debe tener al menos 8 caracteres.';
        }
        if (!is_string($confirmation) || trim($confirmation) === '') {
            $errors['confirmacion'] = 'La confirmación es obligatoria.';
        } elseif (is_string($newPassword) && $confirmation !== $newPassword) {
            $errors['confirmacion'] = 'La confirmación debe coincidir con la nueva contraseña.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $user = User::find($userId);
        if ($user === null) {
            return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
        }
        if (!password_verify($actual, (string) $user->password)) {
            return $this->json($response, ['error' => 'La contraseña actual es incorrecta.'], 401);
        }
        if (password_verify($newPassword, (string) $user->password)) {
            return $this->json($response, ['errors' => [
                'nueva' => 'La nueva contraseña debe ser distinta de la actual.',
            ]], 422);
        }

        $user->password = password_hash($newPassword, PASSWORD_DEFAULT);
        $user->save();

        return $this->json($response, ['message' => 'Contraseña actualizada correctamente.'], 200);
    }

    public function resetPassword(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');
        $userId = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($userId === false || $userId === null || $userId < 1) {
            return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $password = $data['password'] ?? null;
        if (!is_string($password) || trim($password) === '' || mb_strlen($password) < 8) {
            return $this->json($response, [
                'errors' => ['password' => 'La contraseña temporal debe tener al menos 8 caracteres.'],
            ], 422);
        }

        $user = User::find($userId);
        if ($user === null) {
            return $this->json($response, ['error' => 'Usuario no encontrado.'], 404);
        }

        $user->password = password_hash($password, PASSWORD_DEFAULT);
        $user->save();

        return $this->json($response, ['message' => 'Contraseña temporal asignada correctamente.'], 200);
    }

    private function json(Response $response, array $payload, int $status): Response
    {
        $response->getBody()->write(json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
        ));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
