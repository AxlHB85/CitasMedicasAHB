<?php

namespace App\controllers;

use App\Models\AdministradorModel;
use App\Models\User;
use Illuminate\Database\QueryException;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

class Administrador
{
    public function __construct(private ContainerInterface $container)
    {
    }

    public function read(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');
        $query = AdministradorModel::query()
            ->join('usuarios', 'administradores.usuario_id', '=', 'usuarios.id')
            ->select([
                'administradores.id',
                'administradores.usuario_id',
                'administradores.nombre_completo',
                'usuarios.username',
            ]);

        if (isset($args['id'])) {
            $administrador = $query->where('administradores.id', $args['id'])->first();
            if ($administrador === null) {
                return $this->json($response, ['error' => 'Administrador no encontrado.'], 404);
            }

            return $this->json($response, ['data' => $administrador->toArray()], 200);
        }

        return $this->json($response, ['data' => $query->get()->toArray()], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);

        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, [
                'error' => 'El offset debe ser mayor o igual a 0 y el límite debe estar entre 1 y 100.',
            ], 422);
        }

        $params = $request->getQueryParams();
        $name = trim((string) ($params['nombre'] ?? $params['nombre_completo'] ?? ''));
        $query = AdministradorModel::query()
            ->join('usuarios', 'administradores.usuario_id', '=', 'usuarios.id')
            ->select([
                'administradores.id',
                'administradores.usuario_id',
                'administradores.nombre_completo',
                'usuarios.username',
            ]);

        if ($name !== '') {
            $query->where('administradores.nombre_completo', 'like', "%{$name}%");
        }

        $total = (clone $query)->count('administradores.id');
        $administradores = $query
            ->orderBy('administradores.nombre_completo')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $administradores,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total,
            ],
        ], 200);
    }

    public function create(Request $request, Response $response, array $args): Response
    {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $fullName = trim((string) ($data['nombre_completo'] ?? ''));
        $username = trim((string) ($data['username'] ?? ''));
        $password = (string) ($data['password'] ?? '');

        $errors = [];
        if ($fullName === '' || mb_strlen($fullName) < 11 || mb_strlen($fullName) > 150) {
            $errors['nombre_completo'] = 'Es obligatorio y debe tener entre 11 y 150 caracteres.';
        }
        if ($username === '' || mb_strlen($username) > 50) {
            $errors['username'] = 'Es obligatorio y debe tener máximo 50 caracteres.';
        }
        if (mb_strlen($password) < 8) {
            $errors['password'] = 'Debe tener al menos 8 caracteres.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $eloquent = $this->container->get('eloquent');
            $administrador = $eloquent->connection()->transaction(
                static function () use ($fullName, $username, $password): AdministradorModel {
                    $user = User::create([
                        'username' => $username,
                        'password' => password_hash($password, PASSWORD_DEFAULT),
                        'rol_id' => 1,
                        'activo' => true,
                    ]);

                    return AdministradorModel::create([
                        'usuario_id' => $user->id,
                        'nombre_completo' => $fullName,
                    ]);
                }
            );
        } catch (QueryException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                return $this->json($response, ['error' => 'El nombre de usuario ya está registrado.'], 409);
            }
            throw $exception;
        }

        return $this->json($response, [
            'data' => [
                'id' => $administrador->id,
                'nombre_completo' => $administrador->nombre_completo,
                'username' => $username,
            ],
        ], 201);
    }

    public function update(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');
        $administrador = AdministradorModel::find($args['id'] ?? null);
        if ($administrador === null) {
            return $this->json($response, ['error' => 'Administrador no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $errors = [];
        if (array_key_exists('nombre_completo', $data)) {
            $fullName = trim((string) $data['nombre_completo']);
            if ($fullName === '' || mb_strlen($fullName) < 11 || mb_strlen($fullName) > 150) {
                $errors['nombre_completo'] = 'Debe tener entre 11 y 150 caracteres.';
            }
        }
        if (array_key_exists('username', $data)) {
            $username = trim((string) $data['username']);
            if ($username === '' || mb_strlen($username) > 50) {
                $errors['username'] = 'Es obligatorio y debe tener máximo 50 caracteres.';
            }
        }
        if (array_key_exists('password', $data) && mb_strlen((string) $data['password']) < 8) {
            $errors['password'] = 'Debe tener al menos 8 caracteres.';
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $eloquent = $this->container->get('eloquent');
            $updated = $eloquent->connection()->transaction(
                static function () use ($administrador, $data): array {
                    $user = User::find($administrador->usuario_id);
                    if ($user === null) {
                        throw new \RuntimeException('La cuenta del administrador no existe.');
                    }
                    if (array_key_exists('nombre_completo', $data)) {
                        $administrador->nombre_completo = trim((string) $data['nombre_completo']);
                        $administrador->save();
                    }
                    if (array_key_exists('username', $data)) {
                        $user->username = trim((string) $data['username']);
                    }
                    if (array_key_exists('password', $data)) {
                        $user->password = password_hash((string) $data['password'], PASSWORD_DEFAULT);
                    }
                    if (array_key_exists('username', $data) || array_key_exists('password', $data)) {
                        $user->save();
                    }

                    return [
                        'id' => $administrador->id,
                        'nombre_completo' => $administrador->nombre_completo,
                        'username' => $user->username,
                    ];
                }
            );
        } catch (QueryException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                return $this->json($response, ['error' => 'El nombre de usuario ya está registrado.'], 409);
            }
            throw $exception;
        }

        return $this->json($response, ['data' => $updated], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response
    {
        $this->container->get('eloquent');
        $administrador = AdministradorModel::find($args['id'] ?? null);
        if ($administrador === null) {
            return $this->json($response, ['error' => 'Administrador no encontrado.'], 404);
        }

        $userId = filter_var($request->getQueryParams()['usuario_id'] ?? null, FILTER_VALIDATE_INT);
        if ($userId === false || $userId === null || $userId < 1) {
            return $this->json($response, ['error' => 'No se pudo verificar la cuenta solicitante.'], 403);
        }
        if ((int) $administrador->usuario_id === $userId) {
            return $this->json($response, ['error' => 'No puede eliminar su propia cuenta de administrador.'], 409);
        }

        $eloquent = $this->container->get('eloquent');
        $eloquent->connection()->transaction(static function () use ($administrador): void {
            $userId = $administrador->usuario_id;
            $administrador->delete();
            $user = User::find($userId);
            if ($user !== null) {
                $user->delete();
            }
        });

        return $this->json($response, ['message' => 'Administrador y usuario eliminados exitosamente.'], 200);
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
