<?php

declare(strict_types=1);

namespace App\controllers;

use App\Models\CitasModel;
use App\Models\Medico;
use App\Models\PacienteModel;
use Illuminate\Database\QueryException;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

class Citas
{
    public function __construct(private ContainerInterface $container)
    {
    }

    public function create(Request $request, Response $response, array $args): Response
    {
        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $errors = $this->validarDatos($data, true);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $patientId = (int) $data['paciente_id'];
        $doctorId = (int) $data['medico_id'];
        $this->container->get('eloquent');

        if (!PacienteModel::query()->whereKey($patientId)->exists() || !Medico::query()->whereKey($doctorId)->exists()) {
            return $this->json($response, ['error' => 'El paciente o el médico no existen.'], 404);
        }

        try {
            $result = CitasModel::query()->getConnection()->transaction(function () use ($patientId, $doctorId, $data): array {
                $connection = CitasModel::query()->getConnection();
                $connection->table('pacientes')->where('id', $patientId)->lockForUpdate()->first();
                $connection->table('medicos')->where('id', $doctorId)->lockForUpdate()->first();

                $conflict = $this->conflictoAgenda($patientId, $doctorId, $data['fecha_hora']);
                if ($conflict !== null) {
                    return ['error' => $conflict];
                }

                $cita = CitasModel::create([
                    'paciente_id' => $patientId,
                    'medico_id' => $doctorId,
                    'fecha_hora' => $data['fecha_hora'],
                    'estado' => 'Programada',
                    'motivo' => $data['motivo'] ?? null,
                ]);

                return ['data' => $cita->toArray()];
            });
        } catch (QueryException $exception) {
            $duplicateMessage = $this->mensajeConflictoDuplicado($exception);
            if ($duplicateMessage !== null) {
                return $this->json($response, ['error' => $duplicateMessage], 409);
            }
            if ((int) ($exception->errorInfo[1] ?? 0) === 1452) {
                return $this->json($response, ['error' => 'El paciente o el médico no existen.'], 404);
            }
            throw $exception;
        }

        if (isset($result['error'])) {
            return $this->json($response, ['error' => $result['error']], 409);
        }

        return $this->json($response, ['data' => $result['data']], 201);
    }

    public function filter(Request $request, Response $response, array $args): Response
    {
        $offset = filter_var($args['offset'] ?? null, FILTER_VALIDATE_INT);
        $limit = filter_var($args['limit'] ?? null, FILTER_VALIDATE_INT);
        if ($offset === false || $offset < 0 || $limit === false || $limit < 1 || $limit > 100) {
            return $this->json($response, ['error' => 'El offset debe ser mayor o igual a 0 y el límite debe estar entre 1 y 100.'], 422);
        }

        $params = $request->getQueryParams();
        $errors = $this->validarFiltros($params);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $this->container->get('eloquent');
        $query = $this->queryCitas();
        foreach (['estado', 'paciente_id', 'medico_id'] as $field) {
            if (isset($params[$field])) {
                $query->where('c.' . $field, $params[$field]);
            }
        }
        if (isset($params['fecha_desde'])) {
            $query->where('c.fecha_hora', '>=', $params['fecha_desde']);
        }
        if (isset($params['fecha_hasta'])) {
            $query->where('c.fecha_hora', '<=', $params['fecha_hasta']);
        }

        $total = (clone $query)->count('c.id');
        $citas = $query
            ->orderBy('c.fecha_hora')
            ->offset($offset)
            ->limit($limit)
            ->get()
            ->toArray();

        return $this->json($response, [
            'data' => $citas,
            'pagination' => ['offset' => $offset, 'limit' => $limit, 'total' => $total],
        ], 200);
    }

    public function readMisCitas(Request $request, Response $response, array $args): Response
    {
        $params = $request->getQueryParams();
        $userId = filter_var($params['usuario_id'] ?? null, FILTER_VALIDATE_INT);
        $roleId = filter_var($params['rol_id'] ?? null, FILTER_VALIDATE_INT);
        if ($userId === false || $userId < 1 || !in_array($roleId, [2, 3], true)) {
            return $this->json($response, ['error' => 'Usuario o rol inválido.'], 422);
        }

        $this->container->get('eloquent');
        if ($roleId === 3) {
            $profile = PacienteModel::query()->where('usuario_id', $userId)->first();
            $field = 'paciente_id';
        } else {
            $profile = Medico::query()->where('usuario_id', $userId)->first();
            $field = 'medico_id';
        }

        if ($profile === null) {
            return $this->json($response, ['error' => 'No se encontró el perfil asociado al usuario.'], 404);
        }

        $citas = $this->queryCitas()
            ->where('c.' . $field, $profile->id)
            ->orderBy('c.fecha_hora')
            ->get()
            ->toArray();

        return $this->json($response, ['data' => $citas], 200);
    }

    public function readPaciente(Request $request, Response $response, array $args): Response
    {
        return $this->readPerfilCitas($request, $response, $args['id'] ?? null, 'paciente');
    }

    public function readMedico(Request $request, Response $response, array $args): Response
    {
        return $this->readPerfilCitas($request, $response, $args['id'] ?? null, 'medico');
    }

    public function update(Request $request, Response $response, array $args): Response
    {
        $id = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        $errors = $this->validarDatos($data, false);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $this->container->get('eloquent');
        try {
            $result = CitasModel::query()->getConnection()->transaction(function () use ($id, $data): array {
                $cita = CitasModel::query()->whereKey($id)->lockForUpdate()->first();
                if ($cita === null) {
                    return ['status' => 404, 'error' => 'Cita no encontrada.'];
                }
                if ($cita->estado !== 'Programada') {
                    return ['status' => 409, 'error' => 'Solo se pueden modificar citas Programadas.'];
                }

                $patientId = (int) ($data['paciente_id'] ?? $cita->paciente_id);
                $doctorId = (int) ($data['medico_id'] ?? $cita->medico_id);
                $dateTime = $data['fecha_hora'] ?? $cita->fecha_hora;
                if (!PacienteModel::query()->whereKey($patientId)->exists() || !Medico::query()->whereKey($doctorId)->exists()) {
                    return ['status' => 404, 'error' => 'El paciente o el médico no existen.'];
                }

                $connection = $cita->getConnection();
                $connection->table('pacientes')->where('id', $patientId)->lockForUpdate()->first();
                $connection->table('medicos')->where('id', $doctorId)->lockForUpdate()->first();
                $conflict = $this->conflictoAgenda($patientId, $doctorId, $dateTime, $id);
                if ($conflict !== null) {
                    return ['status' => 409, 'error' => $conflict];
                }

                $cita->fill(array_intersect_key($data, array_flip(['paciente_id', 'medico_id', 'fecha_hora', 'motivo'])));
                $cita->save();
                return ['data' => $cita->toArray()];
            });
        } catch (QueryException $exception) {
            $duplicateMessage = $this->mensajeConflictoDuplicado($exception);
            if ($duplicateMessage !== null) {
                return $this->json($response, ['error' => $duplicateMessage], 409);
            }
            if ((int) ($exception->errorInfo[1] ?? 0) === 1452) {
                return $this->json($response, ['error' => 'El paciente o el médico no existen.'], 404);
            }
            throw $exception;
        }

        if (isset($result['error'])) {
            return $this->json($response, ['error' => $result['error']], $result['status']);
        }
        return $this->json($response, ['data' => $result['data']], 200);
    }

    public function cancel(Request $request, Response $response, array $args): Response
    {
        $id = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
        }

        $params = $request->getQueryParams();
        $roleId = filter_var($params['rol_id'] ?? null, FILTER_VALIDATE_INT);
        $userId = filter_var($params['usuario_id'] ?? null, FILTER_VALIDATE_INT);
        $hours = filter_var($params['horas_min_cancelacion'] ?? null, FILTER_VALIDATE_INT);
        if ($roleId === false || !in_array($roleId, [1, 3], true) || $hours === false || $hours < 0) {
            return $this->json($response, ['error' => 'No tiene permisos para cancelar esta cita.'], 403);
        }

        $this->container->get('eloquent');
        $result = CitasModel::query()->getConnection()->transaction(function () use ($id, $roleId, $userId, $hours): array {
            $cita = CitasModel::query()->whereKey($id)->lockForUpdate()->first();
            if ($cita === null) {
                return ['status' => 404, 'error' => 'Cita no encontrada.'];
            }
            if ($cita->estado !== 'Programada') {
                return ['status' => 409, 'error' => 'Solo se pueden cancelar citas Programadas.'];
            }
            if ($roleId === 3) {
                if ($userId === false || $userId < 1) {
                    return ['status' => 403, 'error' => 'No tiene permisos para cancelar esta cita.'];
                }
                $ownerId = PacienteModel::query()->whereKey($cita->paciente_id)->value('usuario_id');
                if ((int) $ownerId !== $userId) {
                    return ['status' => 403, 'error' => 'Solo puede cancelar sus propias citas.'];
                }
                $appointmentTime = new \DateTimeImmutable((string) $cita->fecha_hora);
                $minimumTime = new \DateTimeImmutable('+' . $hours . ' hours');
                if ($appointmentTime < $minimumTime) {
                    return [
                        'status' => 409,
                        'error' => 'La cita debe cancelarse con al menos ' . $hours . ' horas de anticipación.',
                    ];
                }
            }

            $cita->estado = 'Cancelada';
            $cita->save();
            return ['data' => $cita->toArray()];
        });
        if (isset($result['error'])) {
            return $this->json($response, ['error' => $result['error']], $result['status']);
        }
        return $this->json($response, ['data' => $result['data']], 200);
    }

    public function updateEstado(Request $request, Response $response, array $args): Response
    {
        $id = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
        }

        $data = $request->getParsedBody();
        $data = is_array($data) ? $data : [];
        if (array_keys($data) !== ['estado'] || !in_array($data['estado'] ?? null, ['Completada', 'Cancelada'], true)) {
            return $this->json($response, ['errors' => ['estado' => 'Solo se permite cambiar el estado a Completada o Cancelada.']], 422);
        }

        $params = $request->getQueryParams();
        $roleId = filter_var($params['rol_id'] ?? null, FILTER_VALIDATE_INT);
        $userId = filter_var($params['usuario_id'] ?? null, FILTER_VALIDATE_INT);
        if ($roleId === false || !in_array($roleId, [1, 2], true)) {
            return $this->json($response, ['error' => 'No tiene permisos para cambiar el estado de esta cita.'], 403);
        }
        if ($roleId === 2 && $data['estado'] !== 'Completada') {
            return $this->json($response, ['error' => 'El Médico solo puede marcar sus citas como Completadas.'], 403);
        }

        $this->container->get('eloquent');
        $result = CitasModel::query()->getConnection()->transaction(function () use ($id, $roleId, $userId, $data): array {
            $cita = CitasModel::query()->whereKey($id)->lockForUpdate()->first();
            if ($cita === null) {
                return ['status' => 404, 'error' => 'Cita no encontrada.'];
            }
            if ($roleId === 2) {
                $doctorId = Medico::query()->where('usuario_id', $userId)->value('id');
                if ((int) $doctorId !== (int) $cita->medico_id) {
                    return ['status' => 403, 'error' => 'Solo puede cambiar el estado de sus propias citas.'];
                }
            }
            if ($cita->estado !== 'Programada') {
                return ['status' => 409, 'error' => 'Solo las citas Programadas pueden cambiar de estado.'];
            }
            if ($data['estado'] === 'Completada' && new \DateTimeImmutable((string) $cita->fecha_hora) > new \DateTimeImmutable()) {
                return ['status' => 409, 'error' => 'La cita no se puede marcar como Completada antes de su fecha y hora.'];
            }

            $cita->estado = $data['estado'];
            $cita->save();
            return ['data' => $cita->toArray()];
        });
        if (isset($result['error'])) {
            return $this->json($response, ['error' => $result['error']], $result['status']);
        }
        return $this->json($response, ['data' => $result['data']], 200);
    }

    public function delete(Request $request, Response $response, array $args): Response
    {
        $id = filter_var($args['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id < 1) {
            return $this->json($response, ['errors' => ['id' => 'Debe ser un entero positivo.']], 422);
        }

        $this->container->get('eloquent');
        $result = CitasModel::query()->getConnection()->transaction(function () use ($id): array {
            $cita = CitasModel::query()->whereKey($id)->lockForUpdate()->first();
            if ($cita === null) {
                return ['status' => 404, 'error' => 'Cita no encontrada.'];
            }
            if ($cita->estado !== 'Cancelada') {
                return ['status' => 409, 'error' => 'Solo se pueden eliminar citas Canceladas.'];
            }
            $cita->delete();
            return [];
        });
        if (isset($result['error'])) {
            return $this->json($response, ['error' => $result['error']], $result['status']);
        }
        return $this->json($response, ['message' => 'Cita eliminada exitosamente.'], 200);
    }

    private function readPerfilCitas(Request $request, Response $response, mixed $id, string $profileType): Response
    {
        $profileId = filter_var($id, FILTER_VALIDATE_INT);
        if ($profileId === false || $profileId < 1) {
            return $this->json($response, ['errors' => [$profileType . '_id' => 'Debe ser un entero positivo.']], 422);
        }

        $this->container->get('eloquent');
        $userId = $request->getQueryParams()['usuario_id'] ?? null;
        $validatedUserId = null;
        if ($userId !== null) {
            $validatedUserId = filter_var($userId, FILTER_VALIDATE_INT);
            if ($validatedUserId === false || $validatedUserId < 1) {
                return $this->json($response, ['error' => 'No tiene permisos para consultar estas citas.'], 403);
            }
        }

        $profile = $profileType === 'paciente'
            ? PacienteModel::find($profileId)
            : Medico::find($profileId);
        if ($profile === null) {
            if ($validatedUserId !== null) {
                return $this->json($response, ['error' => 'No tiene permisos para consultar estas citas.'], 403);
            }
            return $this->json($response, ['error' => ucfirst($profileType) . ' no encontrado.'], 404);
        }

        if ($validatedUserId !== null) {
            if ((int) $profile->usuario_id !== $validatedUserId) {
                return $this->json($response, ['error' => 'Solo puede consultar sus propias citas.'], 403);
            }
        }

        $field = $profileType . '_id';
        $citas = $this->queryCitas()
            ->where('c.' . $field, $profileId)
            ->orderBy('c.fecha_hora')
            ->get()
            ->toArray();
        return $this->json($response, ['data' => $citas], 200);
    }

    private function queryCitas()
    {
        return $this->container->get('eloquent')->table('citas as c')
            ->join('pacientes as p', 'c.paciente_id', '=', 'p.id')
            ->join('medicos as m', 'c.medico_id', '=', 'm.id')
            ->select([
                'c.id',
                'c.paciente_id',
                'p.nombre_completo as paciente',
                'c.medico_id',
                'm.nombre_completo as medico',
                'c.fecha_hora',
                'c.estado',
                'c.motivo',
            ]);
    }

    private function validarDatos(array $data, bool $create): array
    {
        $allowedFields = ['paciente_id', 'medico_id', 'fecha_hora', 'motivo'];
        $errors = [];
        foreach (array_diff(array_keys($data), $allowedFields) as $field) {
            $errors[$field] = 'Este campo no se puede enviar en una cita.';
        }
        if ($create && array_diff(['paciente_id', 'medico_id', 'fecha_hora'], array_keys($data)) !== []) {
            $errors['body'] = 'Paciente, médico y fecha/hora son obligatorios.';
        }
        if (!$create && array_intersect(array_keys($data), $allowedFields) === []) {
            $errors['body'] = 'Debe indicar al menos un campo válido para actualizar.';
        }
        foreach (['paciente_id', 'medico_id'] as $field) {
            if (!array_key_exists($field, $data)) {
                continue;
            }
            $value = filter_var($data[$field], FILTER_VALIDATE_INT);
            if ($value === false || $value < 1) {
                $errors[$field] = 'Debe ser un entero positivo.';
            }
        }
        if (array_key_exists('fecha_hora', $data)) {
            if (!$this->fechaValida($data['fecha_hora'])) {
                $errors['fecha_hora'] = 'Debe tener el formato Y-m-d H:i:s.';
            } elseif (new \DateTimeImmutable($data['fecha_hora']) <= new \DateTimeImmutable()) {
                $errors['fecha_hora'] = 'La fecha y hora deben ser futuras.';
            }
        }
        if (array_key_exists('motivo', $data) && $data['motivo'] !== null) {
            if (!is_string($data['motivo'])) {
                $errors['motivo'] = 'El motivo debe ser texto o null.';
            } elseif (mb_strlen($data['motivo']) > 500) {
                $errors['motivo'] = 'El motivo no puede exceder 500 caracteres.';
            }
        }

        return $errors;
    }

    private function validarFiltros(array $params): array
    {
        $errors = [];
        $allowedParams = ['estado', 'paciente_id', 'medico_id', 'fecha_desde', 'fecha_hasta'];
        foreach (array_diff(array_keys($params), $allowedParams) as $field) {
            $errors[$field] = 'Este filtro no está permitido.';
        }
        if (isset($params['estado']) && !in_array($params['estado'], ['Programada', 'Completada', 'Cancelada'], true)) {
            $errors['estado'] = 'El estado de la cita no es válido.';
        }
        foreach (['paciente_id', 'medico_id'] as $field) {
            if (isset($params[$field])) {
                $value = filter_var($params[$field], FILTER_VALIDATE_INT);
                if ($value === false || $value < 1) {
                    $errors[$field] = 'Debe ser un entero positivo.';
                }
            }
        }
        foreach (['fecha_desde', 'fecha_hasta'] as $field) {
            if (isset($params[$field]) && !$this->fechaValida($params[$field])) {
                $errors[$field] = 'Debe tener el formato Y-m-d H:i:s.';
            }
        }
        return $errors;
    }

    private function conflictoAgenda(int $patientId, int $doctorId, string $dateTime, ?int $exceptId = null): ?string
    {
        $query = CitasModel::query()
            ->where('fecha_hora', $dateTime)
            ->where('estado', 'Programada');
        if ($exceptId !== null) {
            $query->where('id', '<>', $exceptId);
        }
        if ((clone $query)->where('medico_id', $doctorId)->exists()) {
            return 'El médico ya tiene una cita Programada en ese horario.';
        }
        if ((clone $query)->where('paciente_id', $patientId)->exists()) {
            return 'El paciente ya tiene una cita Programada en ese horario.';
        }
        return null;
    }

    private function fechaValida(mixed $value): bool
    {
        if (!is_string($value)) {
            return false;
        }
        $date = trim($value);
        $parsed = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $date);
        $errors = \DateTimeImmutable::getLastErrors();
        return $parsed !== false
            && ($errors === false || ($errors['warning_count'] === 0 && $errors['error_count'] === 0))
            && $parsed->format('Y-m-d H:i:s') === $date;
    }

    private function mensajeConflictoDuplicado(QueryException $exception): ?string
    {
        if ((int) ($exception->errorInfo[1] ?? 0) !== 1062) {
            return null;
        }

        $message = (string) ($exception->errorInfo[2] ?? '');
        if (str_contains($message, 'uq_cita_paciente_horario')) {
            return 'El paciente ya tiene una cita Programada en ese horario.';
        }

        return 'El médico ya tiene una cita Programada en ese horario.';
    }

    private function json(Response $response, array $payload, int $status): Response
    {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}
