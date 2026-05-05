import express from "express";
import session from "express-session";

import orchestrateRoutes from "./routes/orchestrate.route";
import sessionRoutes from "./routes/session.route";
import certificateChatRoutes from "./routes/certificateChat.route";
import { loadBackendEnv } from "./utils/loadBackendEnv";

loadBackendEnv();

const app = express();
app.use(express.json());

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.header("Access-Control-Allow-Origin", origin);
    res.header("Vary", "Origin");
  }
  res.header("Access-Control-Allow-Credentials", "true");
  res.header("Access-Control-Allow-Headers", "Content-Type");
  res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(
  session({
    secret: "creation-agent-secret",
    resave: false,
    saveUninitialized: true
  })
);

app.use("/orchestrate", orchestrateRoutes);
app.use("/session", sessionRoutes);
app.use("/certificate-chat", certificateChatRoutes);

const PORT = Number(process.env.PORT ?? 3000);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
