import { ZodError } from "zod";

export const notFound = (req, res) => {
  res.status(404).json({ error: "Not found" });
};

// Express 5 forwards rejected async handlers here
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err instanceof ZodError) {
    return res.status(400).json({ error: err.issues[0].message });
  }
  if (err.name === "CastError") {
    return res.status(400).json({ error: "Invalid id" });
  }
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }

  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
};
