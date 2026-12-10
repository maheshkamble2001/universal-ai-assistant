import { randomUUID } from "node:crypto";

export function requestContextMiddleware(req, res, next) {
  req.requestId = randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
}

export default requestContextMiddleware;
