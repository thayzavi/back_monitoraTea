import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { authRoutes, invitationRoutes } from "./routes/auth.routes.js";
import { apiRoutes } from "./routes/api.routes.js";
import { errorHandler, notFound } from "./middlewares/error.js";
import { sanitizeRequest } from "./middlewares/sanitize.js";
import { openapi } from "./docs/openapi.js";
export const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(sanitizeRequest);
if (env.NODE_ENV !== "test") app.use(morgan("combined"));
app.get("/health", (req, res) =>
  res.json({ success: true, data: { status: "ok" } }),
);
app.use("/docs", swaggerUi.serve, swaggerUi.setup(openapi));
app.use("/api/auth", authRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api", apiRoutes);
app.use(notFound);
app.use(errorHandler);
