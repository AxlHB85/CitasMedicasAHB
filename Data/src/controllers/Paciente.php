<?php
namespace App\controllers;
use App\Models\PacienteModel;
use App\Models\User;
use Illuminate\Database\QueryException;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Psr\Container\ContainerInterface;

class Paciente {
  

    public function __construct(private ContainerInterface $container) {
        
    }

    public function read(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        if (isset($args['id'])) {
            $id = filter_var($args['id'], FILTER_VALIDATE_INT);
            if ($id === false || $id < 1) {
                return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
            }

            $paciente = PacienteModel::query()
                ->select(['id', 'usuario_id', 'cedula', 'nombre_completo', 'fecha_nacimiento', 'telefono'])
                ->find($id);
            if ($paciente === null) {
                return $this->json($response, ['error' => 'Paciente no encontrado.'], 404);
            }

            return $this->json($response, ['data' => $paciente->toArray()], 200);
        }

        $pacientes = PacienteModel::query()
            ->select(['id', 'usuario_id', 'cedula', 'nombre_completo', 'fecha_nacimiento', 'telefono'])
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $pacientes], 200);
    }

    public function filter(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        //?? coalescing operator to provide default values if offset or limit are not provided
        $offset = filter_var($args['offset'] ?? 0, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, [
                'error' => 'El offset debe ser mayor o igual a 0 y el límite debe estar entre 1 y 100.',
            ], 422);
        }

        $params = $request->getQueryParams();
        //Operador de coalescencia nula (??) para proporcionar valores predeterminados si los parámetros no están presentes
        $cedula = trim((string) ($params['cedula'] ?? ''));
        $name = trim((string) ($params['nombre'] ?? $params['nombre_completo'] ?? ''));

        $query = PacienteModel::query()
            ->select([
                'pacientes.id',
                'pacientes.usuario_id',
                'pacientes.cedula',
                'pacientes.nombre_completo',
                'pacientes.fecha_nacimiento',
                'pacientes.telefono',
            ]);
        if ($name !== '') {
            $query->where('pacientes.nombre_completo', 'like', "%{$name}%");
        }
        if ($cedula !== '') {
            $query->where('pacientes.cedula', 'like', "%{$cedula}%");
        }

        $total = (clone $query)->count('pacientes.id');
        $pacientes = $query
            ->orderBy('pacientes.nombre_completo')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $pacientes,
            'pagination' => [
                'offset' => $offset,
                'limit' => $limit,
                'total' => $total,
            ],
        ], 200);
    }

    public function create(Request $request, Response $response, array $args): Response {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];

        $errors = [];
        $cedula = is_string($data['cedula'] ?? null) ? trim($data['cedula']) : '';
        $fullName = is_string($data['nombre_completo'] ?? null) ? trim($data['nombre_completo']) : '';
        $birth_date = is_string($data['fecha_nacimiento'] ?? null) ? trim($data['fecha_nacimiento']) : '';
        $phoneValue = $data['telefono'] ?? null;
        $phone = is_string($phoneValue) ? trim($phoneValue) : null;
        $username = is_string($data['username'] ?? null) ? trim($data['username']) : '';
        $password = is_string($data['password'] ?? null) ? $data['password'] : '';

        if (!preg_match('/^(?:[1-9][0-9]{8}|5[0-9]{11})$/', $cedula)) {
            $errors['cedula'] = 'La cédula debe tener 9 dígitos o DIMEX de 12 dígitos iniciando con 5.';
        }
        if ($fullName === '' || mb_strlen($fullName) > 150) {
            $errors['nombre_completo'] = 'Es obligatorio y debe tener máximo 150 caracteres.';
        }
        if (!$this->fechaValida($birth_date)) {
            $errors['fecha_nacimiento'] = 'Debe ser una fecha válida con formato Y-m-d.';
        }

        if ($username === '' || mb_strlen($username) > 50) {
            $errors['username'] = 'Es obligatorio y debe tener máximo 50 caracteres.';
        }
        if (mb_strlen($password) < 8) {
            $errors['password'] = 'Debe tener al menos 8 caracteres.';
        }
        if (array_key_exists('telefono', $data) && $phoneValue !== null && !is_string($phoneValue)) {
            $errors['telefono'] = 'Debe ser texto o null.';
        } elseif ($phone !== null && $phone === '') {
            $phone = null;
        } elseif ($phone !== null && mb_strlen($phone) > 20) {
            $errors['telefono'] = 'Debe tener máximo 20 caracteres.';
        }

        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }
        try {
            $eloquent = $this->container->get('eloquent');
            $paciente = $eloquent->connection()->transaction(
                static function () use ($cedula, $fullName, $birth_date, $phone, $username, $password): PacienteModel {
                    $roleId = User::query()
                        ->from('roles')
                        ->where('nombre', 'Paciente')
                        ->value('id');

                    if ($roleId === null) {
                        throw new \RuntimeException('El rol Paciente no está configurado.');
                    }
                    $user = User::create([
                        'username' => $username,
                        'password' => password_hash($password, PASSWORD_DEFAULT),
                        'rol_id' => $roleId,
                        'activo' => true,
                    ]);
                    return PacienteModel::create([
                        'usuario_id' => $user->id,
                        'cedula' => $cedula,
                        'nombre_completo' => $fullName,
                        'fecha_nacimiento' => $birth_date,
                        'telefono' => $phone,
                    ]);
                }
            );
        } catch (QueryException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                $message = (string) ($exception->errorInfo[2] ?? '');

                if (str_contains($message, 'username')) {
                    return $this->json($response, ['error' => 'El nombre de usuario ya está registrado.'], 409);
                }
                return $this->json($response, ['error' => 'La cédula ya está registrada.'], 409);
            }
            throw $exception;
        }
        return $this->json($response, [
            'data' => [
                'id' => $paciente->id,
                'cedula' => $paciente->cedula,
                'nombre_completo' => $paciente->nombre_completo,
                'fecha_nacimiento' => $paciente->fecha_nacimiento,
                'telefono' => $paciente->telefono,
            ],
        ], 201);
    }

    public function update(Request $request, Response $response, array $args): Response {
        $this->container->get('eloquent');
        $id = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null || $id < 1) {
            return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
        }

        $paciente = PacienteModel::find($id);
        if ($paciente === null) {
            return $this->json($response, ['error' => 'Paciente no encontrado.'], 404);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $allowedFields = ['cedula', 'nombre_completo', 'fecha_nacimiento', 'telefono'];
        $errors = [];

        foreach (array_diff(array_keys($data), $allowedFields) as $field) {
            $errors[$field] = 'Este campo no se puede actualizar.';
        }
        if (array_intersect(array_keys($data), $allowedFields) === []) {
            $errors['body'] = 'Debe indicar al menos un campo válido para actualizar.';
        }
        if (array_key_exists('cedula', $data)) {
            $cedula = is_string($data['cedula']) ? trim($data['cedula']) : '';
            if (!preg_match('/^(?:[1-9][0-9]{8}|5[0-9]{11})$/', $cedula)) {
                $errors['cedula'] = 'La cédula debe tener 9 dígitos o DIMEX de 12 dígitos iniciando con 5.';
            } else {
                $paciente->cedula = $cedula;
            }
        }
        if (array_key_exists('nombre_completo', $data)) {
            $fullName = is_string($data['nombre_completo']) ? trim($data['nombre_completo']) : '';
            if ($fullName === '' || mb_strlen($fullName) > 150) {
                $errors['nombre_completo'] = 'Nombre completo inválido.';
            } else {
                $paciente->nombre_completo = $fullName;
            }
        }
        if (array_key_exists('telefono', $data)) {
            $phone = $data['telefono'];
            if ($phone !== null && !is_string($phone)) {
                $errors['telefono'] = 'Teléfono inválido.';
            } else {
                $phone = is_string($phone) ? trim($phone) : null;
                if ($phone !== null && mb_strlen($phone) > 20) {
                    $errors['telefono'] = 'Teléfono inválido.';
                } else {
                    $paciente->telefono = $phone !== '' ? $phone : null;
                }
            }
        }
        if (array_key_exists('fecha_nacimiento', $data)) {
            $birthDate = is_string($data['fecha_nacimiento']) ? trim($data['fecha_nacimiento']) : '';
            if (!$this->fechaValida($birthDate)) {
                $errors['fecha_nacimiento'] = 'Debe ser una fecha válida con formato Y-m-d.';
            } else {
                $paciente->fecha_nacimiento = $birthDate;
            }
        }
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $paciente->save();
        } catch (QueryException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                return $this->json($response, ['error' => 'La cédula ya está registrada.'], 409);
            }
            throw $exception;
        }

        return $this->json($response, [
            'data' => [
                'id' => $paciente->id,
                'cedula' => $paciente->cedula,
                'nombre_completo' => $paciente->nombre_completo,
                'fecha_nacimiento' => $paciente->fecha_nacimiento,
                'telefono' => $paciente->telefono,
            ],
        ], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response {
        $eloquent = $this->container->get('eloquent');
        $id = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id === null || $id < 1) {
            return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
        }

        $result = $eloquent->connection()->transaction(
            static function () use ($eloquent, $id): array {
                $paciente = PacienteModel::query()
                    ->whereKey($id)
                    ->lockForUpdate()
                    ->first();
                if ($paciente === null) {
                    return [
                        'payload' => ['error' => 'Paciente no encontrado.'],
                        'status' => 404,
                    ];
                }

                $citasQuery = $eloquent->table('citas')->where('paciente_id', $paciente->id);
                if ((clone $citasQuery)->where('estado', 'Programada')->exists()) {
                    return [
                        'payload' => ['error' => 'No se puede eliminar al paciente porque tiene citas Programadas.'],
                        'status' => 409,
                    ];
                }
                if ((clone $citasQuery)->where('estado', 'Completada')->exists()) {
                    return [
                        'payload' => ['error' => 'No se puede eliminar al paciente porque tiene citas Completadas en su historial.'],
                        'status' => 409,
                    ];
                }

                $userId = $paciente->usuario_id;
                $citasQuery
                    ->where('estado', 'Cancelada')
                    ->delete();
                $paciente->delete();
                if ($userId !== null) {
                    $usuario = User::find($userId);
                    if ($usuario !== null) {
                        $usuario->delete();
                    }
                }

                return [
                    'payload' => ['message' => 'Paciente y usuario eliminados exitosamente.'],
                    'status' => 200,
                ];
            }
        );

        return $this->json($response, $result['payload'], $result['status']);
    }

    private function fechaValida(string $value): bool {
        $date = trim($value);
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d', $date);
        $errors = \DateTimeImmutable::getLastErrors();

        return $parsed !== false
            && ($errors === false || ($errors['warning_count'] === 0 && $errors['error_count'] === 0))
            && $parsed->format('Y-m-d') === $date;
    }

    private function json(Response $response, array $payload, int $status): Response {
        $response->getBody()->write(json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
        ));

        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}