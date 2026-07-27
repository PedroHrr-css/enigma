import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const ANSWER_ENV_KEYS = {
  1: "LEVEL_1_ANSWER",
  2: "LEVEL_2_ANSWER",
  3: "LEVEL_3_ANSWER"
};

export function assertServerConfig() {
  const required = ["SESSION_SECRET", "FINAL_KEY", ...Object.values(ANSWER_ENV_KEYS)];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`Variáveis ausentes: ${missing.join(", ")}`);
}

function sign(value) {
  return createHmac("sha256", process.env.SESSION_SECRET).update(value).digest("base64url");
}

export function readStage(cookieHeader = "") {
  assertServerConfig();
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

export function setStageCookie(response, stage) {
  const payload = Buffer.from(JSON.stringify({ stage, issuedAt: Date.now() })).toString("base64url");
  const token = `${payload}.${sign(payload)}`;
  response.setHeader(
    "Set-Cookie",
    `enigma_progress_v2=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=604800`
  );
}

export function answerIsCorrect(level, value) {
  assertServerConfig();
  const expected = createHash("sha256")
    .update(process.env[ANSWER_ENV_KEYS[level]].trim().toLowerCase())
    .digest("hex");
  const actual = createHash("sha256")
    .update(String(value).trim().toLowerCase())
    .digest("hex");
  return timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

export function finalKey() {
  assertServerConfig();
  return process.env.FINAL_KEY;
}

export function setApiHeaders(response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("X-Content-Type-Options", "nosniff");
}
