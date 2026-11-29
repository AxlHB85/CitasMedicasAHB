<?php

namespace App\controllers;

use App\Services\DataService;
use App\Validators\PasswordValidator;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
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
        $request->getBody()->rewind();
        $data = json_decode((string) $request->getBody(), true);
        if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 422);
        }

        $errors = (new PasswordValidator())->validateChange($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        $userId = $this->tokenClaim($request, 'sub');
        $userId = filter_var($userId, FILTER_VALIDATE_INT);
        if ($userId === false || $userId === null || $userId < 1) {
            return $this->json($response, ['error' => 'El token no contiene un usuario válido.'], 401);
        }

        try {
            $upstream = $this->container->get(DataService::class)->patch(
                'usuarios/password',
                json_encode($data, JSON_THROW_ON_ERROR),
                ['usuario_id' => $userId]
            );
            return $this->proxy($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    public function resetPassword(Request $request, Response $response, array $args): Response
    {
        $request->getBody()->rewind();
        $data = json_decode((string) $request->getBody(), true);
        if (!is_array($data) || json_last_error() !== JSON_ERROR_NONE) {
            return $this->json($response, ['errors' => ['body' => 'Debe enviar un objeto JSON válido.']], 422);
        }

        $errors = (new PasswordValidator())->validateReset($data);
        if ($errors !== []) {
            return $this->json($response, ['errors' => $errors], 422);
        }

        try {
            $upstream = $this->container->get(DataService::class)->patch(
                'usuarios/reset-password/' . rawurlencode($args['id']),
                json_encode($data, JSON_THROW_ON_ERROR)
            );
            return $this->proxy($response, $upstream);
        } catch (ConnectException) {
            return $this->json($response, ['error' => 'El servicio de datos no está disponible.'], 502);
        } catch (RequestException) {
            return $this->json($response, ['error' => 'No se pudo consultar el servicio de datos.'], 502);
        }
    }

    private function tokenClaim(Request $request, string $claim): mixed
    {
        $token = $request->getAttribute('token');
        if (is_array($token)) {
            return $token[$claim] ?? null;
        }

        return is_object($token) ? ($token->{$claim} ?? null) : null;
    }

    private function proxy(Response $response, Response $upstream): Response
    {
        $response->getBody()->write((string) $upstream->getBody());
        return $response
            ->withHeader('Content-Type', $upstream->getHeaderLine('Content-Type') ?: 'application/json; charset=utf-8')
            ->withStatus($upstream->getStatusCode());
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
