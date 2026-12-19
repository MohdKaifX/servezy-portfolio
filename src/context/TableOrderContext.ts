import { createContext, useContext } from "react";

export const CounterOrderContext = createContext({ counter: false, leaveCounter: () => {} });

export function useCounterOrder() { return useContext(CounterOrderContext); }
