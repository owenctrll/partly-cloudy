// Android can only show one permission prompt at a time, and a second request
// made while one is open fails as if the person had said no. Location and
// notifications can both want to ask right after launch, so they take turns.

let lastPrompt: Promise<unknown> = Promise.resolve();

export function oneAtATime<T>(ask: () => Promise<T>): Promise<T> {
  const result = lastPrompt.then(ask);
  lastPrompt = result.catch(() => {});
  return result;
}
