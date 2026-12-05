'use client';

import { createContext, useContext, type ReactNode } from 'react';

type CrmPipelinePortalChromeValue = {
  toolbarEnd?: ReactNode;
};

const CrmPipelinePortalChromeContext = createContext<CrmPipelinePortalChromeValue>({});

export function CrmPipelinePortalChromeProvider({
  value,
  children,
}: {
  value: CrmPipelinePortalChromeValue;
  children: ReactNode;
}) {
  return (
    <CrmPipelinePortalChromeContext.Provider value={value}>{children}</CrmPipelinePortalChromeContext.Provider>
  );
}

export function useCrmPipelinePortalChrome(): CrmPipelinePortalChromeValue {
  return useContext(CrmPipelinePortalChromeContext);
}