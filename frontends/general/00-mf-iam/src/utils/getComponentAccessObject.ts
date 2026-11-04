import { APP_SPEC } from "../app.spec";

export function getComponentAccessObject(pagePath: string, routePath: string, componentName: string) {
  const page = APP_SPEC.frontend.pages.find((page) => page.path_pattern === pagePath);
  const route = page?.routes.find((route) => route.path === routePath);
  const component = route?.meta?.components?.find((component) => component.name === componentName);
  if (!page || !route || !component) return undefined;

  return { routePath: `${page.path_pattern}${route.path}`, componentName: component.name };
}