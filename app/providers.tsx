"use client";

import { createContext, ReactNode, useContext, useState } from "react";
import { ServiceContainer } from "@/src/services/contracts";
import { createServiceContainer } from "@/src/services/container";
import { AuthSessionProvider } from "@/src/features/auth/auth-session-context";

const AppServicesContext = createContext<ServiceContainer | null>(null);

export function AppProviders({ children }: { children: ReactNode }) {
  const [services] = useState(createServiceContainer);

  return <AppServicesContext.Provider value={services}><AuthSessionProvider auth={services.auth}>{children}</AuthSessionProvider></AppServicesContext.Provider>;
}

export function useAppServices(): ServiceContainer {
  const services = useContext(AppServicesContext);
  if (!services) throw new Error("ShelfCare app services are unavailable outside AppProviders.");
  return services;
}
