import { createContext } from "react";

export const PlannerMembershipContext = createContext<ReadonlySet<number>>(new Set());
