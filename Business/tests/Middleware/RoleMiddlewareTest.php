<?php

declare(strict_types=1);

namespace App\Tests\Middleware;

use App\Middleware\RoleMiddleware;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Psr7\Factory\ResponseFactory;
use Slim\Psr7\Factory\ServerRequestFactory;
use PHPUnit\Framework\TestCase;

final class RoleMiddlewareTest extends TestCase
{
    public function testAllowsRoleClaimDecodedAsArray(): void
    {
        $handler = new class implements RequestHandlerInterface {
            public bool $called = false;

            public function handle(ServerRequestInterface $request): ResponseInterface
            {
                $this->called = true;
                return (new ResponseFactory())->createResponse(200);
            }
        };
        $request = (new ServerRequestFactory())
            ->createServerRequest('GET', '/')
            ->withAttribute('token', ['rol_id' => 1]);

        $response = (new RoleMiddleware([1], new ResponseFactory()))->process($request, $handler);

        self::assertSame(200, $response->getStatusCode());
        self::assertTrue($handler->called);
    }

    public function testRejectsRoleNotInAllowedRoles(): void
    {
        $handler = new class implements RequestHandlerInterface {
            public function handle(ServerRequestInterface $request): ResponseInterface
            {
                return (new ResponseFactory())->createResponse(200);
            }
        };
        $request = (new ServerRequestFactory())
            ->createServerRequest('GET', '/')
            ->withAttribute('token', ['rol_id' => 3]);

        $response = (new RoleMiddleware([1], new ResponseFactory()))->process($request, $handler);

        self::assertSame(403, $response->getStatusCode());
        self::assertStringContainsString('No tiene permisos', (string) $response->getBody());
    }
}
