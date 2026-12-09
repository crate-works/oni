// Each start() aborts the request before it, so only the latest one's signal is live.
export const latestRequest = () => {
  let controller: AbortController | undefined;

  return {
    start() {
      controller?.abort();
      controller = new AbortController();

      return controller.signal;
    },
    abort() {
      controller?.abort();
    },
  };
};
