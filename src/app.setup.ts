import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { FastifyInstance } from 'fastify';

const swaggerUiDistPath = dirname(require.resolve('swagger-ui-dist/package.json'));

const SWAGGER_UI_ASSETS: Record<string, string> = {
  'swagger-ui-bundle.js': 'application/javascript',
  'swagger-ui-standalone-preset.js': 'application/javascript',
  'swagger-ui.css': 'text/css',
};

function swaggerUiHtml(jsonDocumentUrl: string): string {
  return `<!doctype html>
<html>
  <head>
    <title>Agendamento API</title>
    <link rel="stylesheet" href="/docs/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/swagger-ui-bundle.js"></script>
    <script src="/docs/swagger-ui-standalone-preset.js"></script>
    <script>
      window.onload = function () {
        window.ui = SwaggerUIBundle({
          url: '${jsonDocumentUrl}',
          dom_id: '#swagger-ui',
          presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
          layout: 'StandaloneLayout',
        });
      };
    </script>
  </body>
</html>`;
}

// AD-007 + US-003/US-004: setup compartilhado entre main.ts e os testes e2e,
// para que o que o teste prova seja exatamente o que roda em produção.
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder().setTitle('Agendamento API').build();
  const document = SwaggerModule.createDocument(app, config);

  // swaggerUiEnabled: false — o pacote opcional @fastify/static (exigido pela
  // via padrão do SwaggerModule para servir a UI sob Fastify) não está
  // disponível; a UI é servida manualmente logo abaixo, a partir dos mesmos
  // assets estáticos do swagger-ui-dist, sem essa dependência extra.
  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs/json',
    swaggerUiEnabled: false,
  });

  const fastify = app.getHttpAdapter().getInstance() as FastifyInstance;

  fastify.get('/docs', async (_request, reply) => {
    reply.type('text/html').send(swaggerUiHtml('/docs/json'));
  });

  for (const [file, contentType] of Object.entries(SWAGGER_UI_ASSETS)) {
    fastify.get(`/docs/${file}`, async (_request, reply) => {
      reply.type(contentType).send(readFileSync(join(swaggerUiDistPath, file)));
    });
  }
}
