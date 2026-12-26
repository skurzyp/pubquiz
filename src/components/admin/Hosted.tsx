"use client";

import { createContext, useContext, type ReactNode } from "react";

const HostedContext = createContext(false);

export function HostedProvider({ hosted, children }: { hosted: boolean; children: ReactNode }) {
  return <HostedContext value={hosted}>{children}</HostedContext>;
}

/** Whether this is the app on Vercel, where the agent can't work and nothing should offer it. */
export const useHosted = () => useContext(HostedContext);
