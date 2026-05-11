// src/hooks/useApi.js
import { useState, useEffect, useCallback, useRef } from "react";

export function useAsync(asyncFn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const mountedRef = useRef(true);
  
  // Keep the latest function reference without causing re-renders
  const fnRef = useRef(asyncFn);
  useEffect(() => { fnRef.current = asyncFn; });

  const execute = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const result = await fnRef.current();
      if (mountedRef.current) {
        setState({ data: result.data ?? result, loading: false, error: null });
      }
    } catch (err) {
      if (mountedRef.current) {
        setState({ data: null, loading: false, error: err.message });
      }
    }
  }, deps); // Now perfectly safe to use the caller's dependency array

  useEffect(() => {
    mountedRef.current = true;
    execute();
    return () => { mountedRef.current = false; };
  }, [execute]);

  return { ...state, refetch: execute };
}

export function useMutation(asyncFn) {
  const [state, setState] = useState({ loading: false, error: null, data: null });
  
  // Keep the latest function reference
  const fnRef = useRef(asyncFn);
  useEffect(() => { fnRef.current = asyncFn; });

  const mutate = useCallback(async (...args) => {
    setState({ loading: true, error: null, data: null });
    try {
      const result = await fnRef.current(...args);
      setState({ loading: false, error: null, data: result.data ?? result });
      return result;
    } catch (err) {
      setState({ loading: false, error: err.message, data: null });
      throw err;
    }
  }, []); 

  return [mutate, state];
}