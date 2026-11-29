import { createApp } from './app';
import { env } from './env';
import { closeRenderer } from './render/renderer';

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`bannerly api listening on http://localhost:${env.PORT}  (web: ${env.WEB_URL}, google: ${env.googleEnabled ? 'on' : 'off'})`);
});

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, async () => { await closeRenderer(); server.close(() => process.exit(0)); });
}
