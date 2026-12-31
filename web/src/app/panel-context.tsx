// Runs the screen's state machine: opens the page, asks the server when the machine asks for the
// data and sends back what came of it. The pieces below read the state from here.
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
} from "react";
import { loadSummary } from "./load-summary.ts";
import { initialState, type PanelState, transition } from "./panel-state.ts";

interface PanelValue {
  state: PanelState;
  /** «Recargar» and «Reintentar». */
  reload: () => void;
}

const PanelContext = createContext<PanelValue | null>(null);

export function PanelProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(transition, initialState);

  // Opening the page twice (React's checks in development) is harmless: the second one is ignored.
  useEffect(() => {
    dispatch({ type: "open" });
  }, []);

  const request = state.request;
  useEffect(() => {
    if (request === null) {
      return;
    }
    const controller = new AbortController();
    loadSummary(request.reload, controller.signal).then((event) => {
      if (!controller.signal.aborted) {
        dispatch(event);
      }
    });
    return () => controller.abort();
  }, [request]);

  const reload = useCallback(() => dispatch({ type: "reload" }), []);
  const value = useMemo(() => ({ state, reload }), [state, reload]);
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}

export function usePanel(): PanelValue {
  const value = useContext(PanelContext);
  if (value === null) {
    throw new Error("usePanel solo se usa dentro de PanelProvider");
  }
  return value;
}
