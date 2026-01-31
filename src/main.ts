import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from '@nestjs/common';
import { join } from 'path';
import 'reflect-metadata';

async function bootstrap() {
  const logger: Logger = new Logger(bootstrap.name);
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.setBaseViewsDir(join(process.cwd(), 'src', 'views'));
  app.setViewEngine('ejs');

  // optional static assets
  app.useStaticAssets(join(process.cwd(), 'public'), { prefix: '/public' });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  logger.debug(`Listening on http://localhost:${port}`);
}
void bootstrap();
