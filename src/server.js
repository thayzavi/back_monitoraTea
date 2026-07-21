import { app } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
connectDatabase()
  .then(() =>
    app.listen(env.PORT, () =>
      console.log(`MonitoraTEA API em http://localhost:${env.PORT}`),
    ),
  )
  .catch((e) => {
    console.error("Falha ao iniciar:", e.message);
    process.exit(1);
  });
