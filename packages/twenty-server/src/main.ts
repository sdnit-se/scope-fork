import { NestFactory } from '@nestjs/core';
import { type NestExpressApplication } from '@nestjs/platform-express';

import fs from 'fs';
import { type ServerResponse } from 'http';
import { inspect } from 'util';

import bytes from 'bytes';
import { useContainer } from 'class-validator';
import session from 'express-session';
import graphqlUploadExpress from 'graphql-upload/graphqlUploadExpress.mjs';
import { ApiPath } from 'twenty-shared/types';

import { NodeEnvironment } from 'src/engine/core-modules/twenty-config/interfaces/node-environment.interface';

import { CommandModule } from 'src/command/command.module';
import { upgradeBeforeServing } from 'src/database/commands/upgrade-before-serving';
import { setPgDateTypeParser } from 'src/database/pg/set-pg-date-type-parser';
import { ApplicationRepeatedEventRecorderService } from 'src/engine/core-modules/event-logs/emit/application-repeated-event-recorder.service';
import { ExceptionHandlerService } from 'src/engine/core-modules/exception-handler/exception-handler.service';
import { LoggerService } from 'src/engine/core-modules/logger/logger.service';
import { getSessionStorageOptions } from 'src/engine/core-modules/session-storage/session-storage.module-factory';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { configTransformers } from 'src/engine/core-modules/twenty-config/utils/config-transformers.util';
import { applyCredentialedCors } from 'src/engine/core-modules/user-session/utils/apply-credentialed-cors.util';
import { shouldCaptureException } from 'src/engine/utils/global-exception-handler.util';

import { AppModule } from './app.module';
import './instrument';

import { settings } from './engine/constants/settings';
import { enableValidationMetadataCache } from './utils/enable-validation-metadata-cache.util';

const bootstrap = async () => {
  enableValidationMetadataCache();
  setPgDateTypeParser();

  const upgrading = process.argv.includes('--upgrade');
  const RootModule = upgrading ? CommandModule : AppModule;
  const app = await NestFactory.create<NestExpressApplication>(RootModule, {
    bufferLogs: process.env.LOGGER_IS_BUFFER_ENABLED === 'true',
    rawBody: true,
    snapshot: process.env.NODE_ENV === NodeEnvironment.DEVELOPMENT,
    ...(process.env.SSL_KEY_PATH && process.env.SSL_CERT_PATH
      ? {
          httpsOptions: {
            key: fs.readFileSync(process.env.SSL_KEY_PATH),
            cert: fs.readFileSync(process.env.SSL_CERT_PATH),
          },
        }
      : {}),
  });
  const logger = app.get(LoggerService);
  const twentyConfigService = app.get(TwentyConfigService);
  const exceptionHandlerService = app.get(ExceptionHandlerService);

  process.on('unhandledRejection', (reason) => {
    const error =
      reason instanceof Error
        ? reason
        : new Error(typeof reason === 'string' ? reason : inspect(reason));

    if (shouldCaptureException(error)) {
      exceptionHandlerService.captureExceptions([error]);
    }
  });

  const trustProxyRaw = twentyConfigService.get('TRUST_PROXY');
  const trustProxy = /^\d+$/.test(trustProxyRaw)
    ? Number(trustProxyRaw)
    : (configTransformers.boolean(trustProxyRaw) ?? trustProxyRaw);

  app.set('trust proxy', trustProxy);

  applyCredentialedCors(app, twentyConfigService);

  app.use(session(getSessionStorageOptions(twentyConfigService)));

  useContainer(app.select(AppModule), { fallbackOnErrors: true });

  app.useLogger(logger);

  app.useBodyParser('json', { limit: settings.maxRequestBodySize });
  app.useBodyParser('urlencoded', {
    limit: settings.maxRequestBodySize,
    extended: true,
  });
  app.useBodyParser('text', { type: 'text/plain', limit: '1024kb' });

  app.use(
    `/${ApiPath.GraphQL}`,
    graphqlUploadExpress({
      maxFieldSize: bytes(settings.maxRequestBodySize)!,
      maxFileSize: bytes(settings.maxRequestBodySize)!,
      maxFiles: 10,
    }),
  );

  app.use(
    `/${ApiPath.Metadata}`,
    graphqlUploadExpress({
      maxFieldSize: bytes(settings.maxRequestBodySize)!,
      maxFileSize: bytes(settings.maxRequestBodySize)!,
      maxFiles: 10,
    }),
  );

  const keepAliveTimeout = twentyConfigService.get(
    'SERVER_KEEP_ALIVE_TIMEOUT_MS',
  );
  const httpServer = app.getHttpServer();

  httpServer.keepAliveTimeout = keepAliveTimeout;
  httpServer.headersTimeout = keepAliveTimeout + 1000;

  const applicationRepeatedEventRecorder = app.get(
    ApplicationRepeatedEventRecorderService,
  );

  if (upgrading) {
    await upgradeBeforeServing(app);
  }

  const responses = new Set<ServerResponse>();

  httpServer.on('request', (_request: unknown, response: ServerResponse) => {
    responses.add(response);
    response.once('close', () => responses.delete(response));
  });

  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      setTimeout(() => process.exit(1), 45_000).unref();
      responses.forEach((response) => {
        response.shouldKeepAlive = false;
      });
      httpServer.close(() => {
        void applicationRepeatedEventRecorder
          .flushAndStop()
          .finally(() => process.exit(0));
      });
    });
  }

  await app.listen(twentyConfigService.get('NODE_PORT'));
};

void bootstrap();
