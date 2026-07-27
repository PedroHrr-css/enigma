import {
  answerIsCorrect,
  finalKey,
  readStage,
  setApiHeaders,
  setStageCookie
} from "../lib/progress.js";

export default function handler(request, response) {
  setApiHeaders(response);

  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "method_not_allowed" });
  }

  try {
    const body = typeof request.body === "string" ? JSON.parse(request.body) : request.body;
    const level = Number(body?.level);
    const currentStage = readStage(request.headers.cookie);

    if (![1, 2, 3].includes(level) || level > currentStage) {
      return response.status(403).json({ correct: false });
    }

    const correct = answerIsCorrect(level, body?.value);
    const nextStage = correct ? Math.max(currentStage, level + 1) : currentStage;

    if (correct) setStageCookie(response, nextStage);

    return response.status(200).json({
      correct,
      nextStage: correct ? nextStage : null,
      completionKey: correct && nextStage === 4 ? finalKey() : undefined
    });
  } catch {
    return response.status(400).json({ correct: false });
  }
}
