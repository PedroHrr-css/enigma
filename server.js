import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === "production";
const SESSION_SECRET = process.env.SESSION_SECRET || "enigma-local-development-secret";
const FINAL_KEY = process.env.FINAL_KEY;
const DIST_DIR = resolve("dist");
const ASSETS_DIR = resolve(DIST_DIR, "assets");

const ANSWER_ENV_KEYS = {
  1: "LEVEL_1_ANSWER",
  2: "LEVEL_2_ANSWER",
  3: "LEVEL_3_ANSWER"
};

for (const key of ["SESSION_SECRET", "FINAL_KEY", ...Object.values(ANSWER_ENV_KEYS)]) {
  if (!process.env[key]) throw new Error(`Variável obrigatória ausente: ${key}`);
}

const ANSWER_HASHES = Object.fromEntries(
  Object.entries(ANSWER_ENV_KEYS).map(([level, key]) => [
    level,
    createHash("sha256").update(process.env[key].trim().toLowerCase()).digest("hex")
  ])
);

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2"
};

function sign(value) {
  return createHmac("sha256", SESSION_SECRET).update(value).digest("base64url");
}

function createProgressToken(stage) {
  const payload = Buffer.from(JSON.stringify({ stage, issuedAt: Date.now() })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function readProgressToken(request) {
  const cookieHeader = request.headers.cookie || "";
  const token = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("enigma_progress_v2="))
    ?.slice("enigma_progress_v2=".length);

  if (!token) return 1;

  try {
    const [payload, signature] = token.split(".");
    const expected = sign(payload);
    const validSignature =
      signature?.length === expected.length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected));

    if (!validSignature) return 1;

    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number.isInteger(data.stage) && data.stage >= 1 && data.stage <= 4
      ? data.stage
      : 1;
  } catch {
    return 1;
  }
}

function setProgressCookie(response, stage) {
  const secure = IS_PRODUCTION ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `enigma_progress_v2=${createProgressToken(stage)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure}`
  );
}

function setSecurityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Cache-Control", "no-store");
}

function sendApp(response) {
  const path = resolve(DIST_DIR, "index.html");
  if (!existsSync(path)) {
    response.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Build não encontrado. Execute npm run build.");
    return;
  }

  response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  response.end(readFileSync(path));
}

function sendAsset(response, pathname) {
  const relativePath = pathname.slice("/assets/".length);
  const path = resolve(ASSETS_DIR, relativePath);

  if (!path.startsWith(`${ASSETS_DIR}${sep}`) || !existsSync(path)) {
    response.writeHead(404);
    response.end();
    return;
  }

  response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  response.writeHead(200, {
    "Content-Type": MIME_TYPES[extname(path).toLowerCase()] || "application/octet-stream"
  });
  createReadStream(path).pipe(response);
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1024) throw new Error("Payload muito grande");
  }
  return JSON.parse(body);
}

function compareAnswer(value, expectedHash) {
  const actualHash = createHash("sha256")
    .update(String(value).trim().toLowerCase())
    .digest("hex");
  return timingSafeEqual(Buffer.from(actualHash), Buffer.from(expectedHash));
}

async function handleAnswer(request, response) {
  try {
    const { level, value } = await readJson(request);
    const numericLevel = Number(level);
    const currentStage = readProgressToken(request);

    if (![1, 2, 3].includes(numericLevel) || numericLevel > currentStage) {
      response.writeHead(403, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ correct: false }));
      return;
    }

    const correct = compareAnswer(value, ANSWER_HASHES[numericLevel]);
    const nextStage = correct ? Math.max(currentStage, numericLevel + 1) : currentStage;

    if (correct) setProgressCookie(response, nextStage);

    response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    response.end(
      JSON.stringify({
        correct,
        nextStage: correct ? nextStage : null,
        completionKey: correct && nextStage === 4 ? FINAL_KEY : undefined
      })
    );
  } catch {
    response.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ correct: false }));
  }
}

const server = createServer(async (request, response) => {
  setSecurityHeaders(response);
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  if (request.method === "POST" && url.pathname === "/api/answer") {
    await handleAnswer(request, response);
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/state") {
    const stage = readProgressToken(request);
    response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ stage, completionKey: stage === 4 ? FINAL_KEY : undefined }));
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405);
    response.end();
    return;
  }

  if (url.pathname.startsWith("/assets/")) {
    sendAsset(response, url.pathname);
    return;
  }

  if (url.pathname === "/" || url.pathname === "/index.html") {
    sendApp(response);
    return;
  }

  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Página não encontrada.");
});

server.listen(PORT, () => {
  console.log(`Enigma disponível em http://localhost:${PORT}`);
});
