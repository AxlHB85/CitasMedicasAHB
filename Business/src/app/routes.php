<?php
namespace App\controllers;

use App\Middleware\RoleMiddleware;
use Slim\Routing\RouteCollectorProxy;

$app->group('/api', function(RouteCollectorProxy $api) use ($app) {
    $api->group('/auth', function(RouteCollectorProxy $endpoint) {
        $endpoint->post('/login', Auth::class . ':login');
        $endpoint->delete('/loggout/{id}', Auth::class . ':loggout');
        $endpoint->patch('/refresh-session/{id}', Auth::class . ':refreshSession');
    });
    $api->group('/usuarios', function(RouteCollectorProxy $endpoint) use ($app) {
        $endpoint->patch('/password', Usuario::class . ':changePassword');
        $endpoint->patch('/reset-password/{id}', Usuario::class . ':resetPassword')
            ->add(new RoleMiddleware([1], $app->getResponseFactory()));
    });
    $api->group('/medicos', function(RouteCollectorProxy $endpoint) use ($app) {
        $responseFactory = $app->getResponseFactory();
        $endpoint->get('[/{id}]', Medico::class . ':read')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->get('/filter/{offset}/{limit}', Medico::class . ':filter')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->post('', Medico::class . ':create')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->put('/{id}', Medico::class . ':update')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->delete('/{id}', Medico::class . ':delete')
            ->add(new RoleMiddleware([1], $responseFactory));
    });
    $api->group('/administradores', function(RouteCollectorProxy $endpoint) use ($app) {
        $responseFactory = $app->getResponseFactory();
        $endpoint->get('[/{id}]', Administrador::class . ':read')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->get('/filter/{offset}/{limit}', Administrador::class . ':filter')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->post('', Administrador::class . ':create')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->put('/{id}', Administrador::class . ':update')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->delete('/{id}', Administrador::class . ':delete')
            ->add(new RoleMiddleware([1], $responseFactory));
    });
    $api->group('/pacientes', function(RouteCollectorProxy $endpoint) use ($app) {
        $responseFactory = $app->getResponseFactory();
        $endpoint->get('[/{id}]', Paciente::class . ':read')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->get('/filter/{offset}/{limit}', Paciente::class . ':filter')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->post('', Paciente::class . ':create')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->put('/{id}', Paciente::class . ':update')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->delete('/{id}', Paciente::class . ':delete')
            ->add(new RoleMiddleware([1], $responseFactory));
    });
    $api->group('/citas', function(RouteCollectorProxy $endpoint) use ($app) {
        $responseFactory = $app->getResponseFactory();
        $endpoint->get('/filter/{offset}/{limit}', Citas::class . ':filter')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->get('/mis-citas', Citas::class . ':readMisCitas')
            ->add(new RoleMiddleware([2, 3], $responseFactory));
        $endpoint->get('/paciente/{id}', Citas::class . ':readPaciente')
            ->add(new RoleMiddleware([1, 3], $responseFactory));
        $endpoint->get('/medico/{id}', Citas::class . ':readMedico')
            ->add(new RoleMiddleware([1, 2], $responseFactory));
        $endpoint->post('', Citas::class . ':create')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->put('/{id}', Citas::class . ':update')
            ->add(new RoleMiddleware([1], $responseFactory));
        $endpoint->patch('/cancel/{id}', Citas::class . ':cancel')
            ->add(new RoleMiddleware([1, 3], $responseFactory));
        $endpoint->patch('/estado/{id}', Citas::class . ':updateEstado')
            ->add(new RoleMiddleware([1, 2], $responseFactory));
        $endpoint->delete('/{id}', Citas::class . ':delete')
            ->add(new RoleMiddleware([1], $responseFactory));
    });
});
