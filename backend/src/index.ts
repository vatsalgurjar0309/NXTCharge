import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createDb } from "./db/index.ts";

const config = loadConfig();
const db = await createDb(config);
const app = createApp(db, config, { serveStatic: true });

app.listen(config.port, () => {
  console.log(
    `[nxtcharge-api] Listening on http://127.0.0.1:${config.port} (db: ${db.mode})`,
  );
});
