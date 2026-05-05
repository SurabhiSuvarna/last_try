// import { NestFactory } from '@nestjs/core';
// import { AppModule } from './app.module';
// import * as dotenv from 'dotenv';

// async function bootstrap() {
//   dotenv.config();

//   const app = await NestFactory.create(AppModule);
//   app.setGlobalPrefix('api');

//   const port = process.env.PORT || 4000;
//   await app.listen(port);
//   // eslint-disable-next-line no-console
//   console.log(`Certisure NestJS backend listening on port ${port}`);
// }

// bootstrap();


import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { RequestMethod } from '@nestjs/common';
import * as dotenv from 'dotenv';

async function bootstrap() {
  dotenv.config();

  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api', {
    exclude: [{ path: '/', method: RequestMethod.GET }],
  });
  
  // Enable CORS for demo
  app.enableCors({
    origin: true, // Allow all origins for demo (in production, specify exact origins)
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  const basePort = Number(process.env.PORT ?? 4001);
  const maxPortAttempts = Number(process.env.PORT_ATTEMPTS ?? 10);
  let activePort = basePort;

  for (let attempt = 0; attempt < maxPortAttempts; attempt += 1) {
    const candidatePort = basePort + attempt;
    try {
      await app.listen(candidatePort);
      activePort = candidatePort;
      break;
    } catch (error) {
      const err = error as NodeJS.ErrnoException;
      if (err.code === 'EADDRINUSE' && attempt < maxPortAttempts - 1) {
        // eslint-disable-next-line no-console
        console.warn(`[Backend API] Port ${candidatePort} is in use, trying ${candidatePort + 1}...`);
        continue;
      }
      throw error;
    }
  }

  // eslint-disable-next-line no-console
  console.log(`Certisure NestJS backend listening on port ${activePort}`);
}

bootstrap();
