import { createServer } from 'node:http';

import cors from 'cors';
import express from 'express';
import morgan from 'morgan';

import { env } from './config/env';
import { errorHandler } from './middleware/error-handler';
import { apiRouter } from './routes';
import { initRealtimeServer } from './services/realtime.service';

const app = express();

app.use(
  cors({
    origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN,
  }),
);
app.use(express.json());
app.use(morgan('dev'));

app.use('/api', apiRouter);
app.use(errorHandler);

const server = createServer(app);

initRealtimeServer(server);

server.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Machona backend running on http://localhost:${env.PORT}`);
});
