export function onRouterTransitionStart(url: string) {
  const target = new URL(url, location.href);
  window.dispatchEvent(
    new CustomEvent("mv-route", { detail: target.pathname }),
  );
}
