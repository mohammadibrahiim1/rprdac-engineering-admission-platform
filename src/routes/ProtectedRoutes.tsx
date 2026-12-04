import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Spinner } from "@/components/ui/spinner";

import { useCheckAuth } from "@/hooks/useCheckAuth";

export const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, isLoading } = useCheckAuth();

  console.log(isAuthenticated);

  const location = useLocation();

  // Wait for authentication verification
  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background">
        <div className="flex  items-center gap-3">
          <Spinner />
          <p className="text-sm text-muted-foreground">Verifying...</p>
        </div>
      </div>
    );
  }

  // Redirect unauthenticated user
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
};
