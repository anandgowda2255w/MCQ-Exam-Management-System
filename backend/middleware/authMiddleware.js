// Authentication middleware
export const authMiddleware = (req, res, next) => {
  const userId = req.headers["x-user-id"];
  const role = req.headers["x-user-role"];

  if (!userId || !role) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  req.user = {
    id: userId,
    role: role
  };

  next();
};

// Role guard middleware
export const roleGuard = (...roles) => {
  return (req, res, next) => {
    const role = req.headers["x-user-role"];

    if (!role || !roles.includes(role)) {
      return res.status(403).json({ error: "Forbidden" });
    }

    next();
  };
};