<?php

declare(strict_types=1);

namespace App\Middleware;

use Psr\Http\Message\ResponseFactoryInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

final class RoleMiddleware implements MiddlewareInterface
{
    public function __construct(
        private array $rolesPermitidos,
        private ResponseFactoryInterface $responseFactory
    ) {
    }

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        $token = $request->getAttribute('token');
        $rolId = is_array($token)
            ? ($token['rol_id'] ?? null)
            : (is_object($token) ? ($token->rol_id ?? null) : null);

        if (!is_int($rolId) || !in_array($rolId, $this->rolesPermitidos, true)) {
            $response = $this->responseFactory->createResponse(403);
            $response->getBody()->write(json_encode(
                ['error' => 'No tiene permisos para acceder a este recurso.'],
                JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
            ));

            return $response->withHeader('Content-Type', 'application/json; charset=utf-8');
        }

        return $handler->handle($request);
    }
}
