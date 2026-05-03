import { Navigate } from "react-router-dom";
import { getUser } from "../lib/api";

export default function AuthGuard({ children, role }) {
  const user = getUser();

  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/dashboard" replace />;
  return children;
}
