export const currentPath = () => window.location.hash.replace(/^#/, '') || '/';

export function navigate(path) {
  window.location.hash = path;
}
