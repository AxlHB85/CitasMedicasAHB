<?php

declare(strict_types=1);

namespace App\controllers;

use App\Services\DataService;
use App\Validators\CitasValidator;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use Psr\Container\ContainerInterface;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;

final class Citas
{
    public function __construct(private ContainerInterface $container)
    {
    }

    public function readPaciente(Request $request, Response $response, array $args): Response
    {
        return $this->readById($request, $response, $args['id'] ?? null, 'paciente_id', 'citas/paciente/', 3);
    }

    public function readMedico(Request $request, Response $response, array $args): Response
    {
        return $this->readById($request, $response, $args['id'] ?? null, 'medico_id', 'citas/medico/', 2);
    }

    public function filter(Request $request, Response $response, array $args): Response
    {
        $params = $request->getQueryParams();
        $errors = (new CitasValidator())->validateFilter(
            $params,
            $args['offset'] ?? null,
            $args['limit'] ?? null
        );
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $upstream = $this->container->get(DataService::class)->get(
                'citas/filter/' . rawurlencode((string) $args['offset']) . '/' . rawurlencode((string) $args['limit']),
                $params
            );
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function readMisCitas(Request $request, Response $response, array $args): Response
    {
        $roleId = $this->tokenClaim($request, 'rol_id');
        $userId = $this->tokenClaim($request, 'sub');
        if (!in_array($roleId, [2, 3], true)) {
            return $this->json($response, ['error' => 'No tiene permisos para consultar estas citas.'], 403);
        }
        $errors = (new CitasValidator())->validateId($userId, 'usuario_id');
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $upstream = $this->container->get(DataService::class)->get('citas/mis-citas', [
                'usuario_id' => (int) $userId,
                'rol_id' => $roleId,
            ]);
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function create(Request $request, Response $response, array $args): Response
    {
        $body = $this->readBody($request);
        $data = json_decode($body, true);
        if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 422);
        }

        $errors = (new CitasValidator())->validateCreate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }
        $body = json_encode($this->normalize($data), JSON_THROW_ON_ERROR);

        try {
            $upstream = $this->container->get(DataService::class)->post('citas', $body);
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function update(Request $request, Response $response, array $args): Response
    {
        $validator = new CitasValidator();
        $id = $args['id'] ?? null;
        $idErrors = $validator->validateId($id);
        if ($idErrors !== []) {
            return $this->json($response, ['errors' => $idErrors], 422);
        }

        $body = $this->readBody($request);
        $data = json_decode($body, true);
        if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 422);
        }

        $errors = $validator->validateUpdate($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }
        $body = json_encode($this->normalize($data), JSON_THROW_ON_ERROR);

        try {
            $upstream = $this->container->get(DataService::class)->put('citas/' . rawurlencode((string) $id), $body);
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function cancel(Request $request, Response $response, array $args): Response
    {
        $id = $args['id'] ?? null;
        $errors = (new CitasValidator())->validateId($id);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $roleId = $this->tokenClaim($request, 'rol_id');
        $userId = $this->tokenClaim($request, 'sub');
        if (!in_array($roleId, [1, 3], true)) {
            return $this->json($response, ['error' => 'No tiene permisos para cancelar esta cita.'], 403);
        }
        if ($roleId === 3 && (new CitasValidator())->validateId($userId, 'usuario_id') !== []) {
            return $this->json($response, ['error' => 'No tiene permisos para cancelar esta cita.'], 403);
        }

        $query = [
            'rol_id' => $roleId,
            'horas_min_cancelacion' => $this->container->get('config')->citas_horas_min_cancelacion,
        ];
        if ($roleId === 3) {
            $query['usuario_id'] = (int) $userId;
        }

        try {
            $upstream = $this->container->get(DataService::class)->patch(
                'citas/cancel/' . rawurlencode((string) $id),
                '{}',
                $query
            );
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function updateEstado(Request $request, Response $response, array $args): Response
    {
        $validator = new CitasValidator();
        $id = $args['id'] ?? null;
        $idErrors = $validator->validateId($id);
        if ($idErrors !== []) {
            return $this->json($response, ['errors' => $idErrors], 422);
        }

        $body = $this->readBody($request);
        $data = json_decode($body, true);
        if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 422);
        }
        $errors = $validator->validateEstado($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $roleId = $this->tokenClaim($request, 'rol_id');
        $userId = $this->tokenClaim($request, 'sub');
        if (!in_array($roleId, [1, 2], true)) {
            return $this->json($response, ['error' => 'No tiene permisos para cambiar el estado de esta cita.'], 403);
        }
        if ($roleId === 2 && $data['estado'] !== 'Completada') {
            return $this->json($response, ['error' => 'El Médico solo puede marcar sus citas como Completadas.'], 403);
        }

        $query = ['rol_id' => $roleId];
        if ($roleId === 2) {
            $userErrors = $validator->validateId($userId, 'usuario_id');
            if ($userErrors !== []) {
                return $this->json($response, ['error' => 'No tiene permisos para cambiar el estado de esta cita.'], 403);
            }
            $query['usuario_id'] = (int) $userId;
        }

        try {
            $upstream = $this->container->get(DataService::class)->patch(
                'citas/estado/' . rawurlencode((string) $id),
                json_encode($data, JSON_THROW_ON_ERROR),
                $query
            );
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function delete(Request $request, Response $response, array $args): Response
    {
        $id = $args['id'] ?? null;
        $errors = (new CitasValidator())->validateId($id);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $upstream = $this->container->get(DataService::class)->delete('citas/' . rawurlencode((string) $id));
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    private function readById(
        Request $request,
        Response $response,
        mixed $id,
        string $field,
        string $path,
        int $ownerRole
    ): Response
    {
        $errors = (new CitasValidator())->validateId($id, $field);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $roleId = $this->tokenClaim($request, 'rol_id');
        $userId = $this->tokenClaim($request, 'sub');
        if ($roleId !== 1 && $roleId !== $ownerRole) {
            return $this->json($response, ['error' => 'No tiene permisos para consultar estas citas.'], 403);
        }
        $query = [];
        if ($roleId !== 1) {
            $userErrors = (new CitasValidator())->validateId($userId, 'usuario_id');
            if ($userErrors !== []) {
                return $this->json($response, ['error' => 'No tiene permisos para consultar estas citas.'], 403);
            }
            $query['usuario_id'] = (int) $userId;
        }

        try {
            $upstream = $this->container->get(DataService::class)->get(
                $path . rawurlencode((string) $id),
                $query
            );
            return $this->proxyResponse($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    private function readBody(Request $request): string
    {
        $request->getBody()->rewind();
        return (string) $request->getBody();
    }

    private function tokenClaim(Request $request, string $claim): mixed
    {
        $token = $request->getAttribute('token');
        if (is_array($token)) {
            return $token[$claim] ?? null;
        }

        return is_object($token) ? ($token->{$claim} ?? null) : null;
    }

    private function normalize(array $data): array
    {
        foreach (['paciente_id', 'medico_id'] as $field) {
            if (array_key_exists($field, $data)) {
                $data[$field] = (int) $data[$field];
            }
        }

        if (array_key_exists('fecha_hora', $data)) {
            $data['fecha_hora'] = trim($data['fecha_hora']);
        }
        if (isset($data['motivo'])) {
            $data['motivo'] = trim($data['motivo']);
            if ($data['motivo'] === '') {
                $data['motivo'] = null;
            }
        }

        return $data;
    }

    private function proxyResponse(Response $response, Response $upstream): Response
    {
        $response->getBody()->write((string) $upstream->getBody());
        return $response
            ->withHeader('Content-Type', $upstream->getHeaderLine('Content-Type') ?: 'application/json; charset=utf-8')
            ->withStatus($upstream->getStatusCode());
    }

    private function json(Response $response, array $payload, int $status): Response
    {
        $response->getBody()->write(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $response
            ->withHeader('Content-Type', 'application/json; charset=utf-8')
            ->withStatus($status);
    }
}