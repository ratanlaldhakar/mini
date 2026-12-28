'use client';

import { ReactNode } from 'react';

interface AuthGateProps {
  children: ReactNode;
}

/**
 * Public read access enabled: visitors can view memories without logging in.
 * Login is only required for /admin to add, edit, or delete memories.
 */
export default function AuthGate({ children }: AuthGateProps) {
  return <>{children}</>;
}
