export function rawBodySaver(req, _res, buf) {
  if (buf && buf.length) req.rawBody = Buffer.from(buf);
}
