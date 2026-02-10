import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ children }) {
  const { isAuthed, loading } = useAuth();

  if (loading) return null; // sau un loader
  if (!isAuthed) return <Navigate to="/login" replace />;
  return children;
}
