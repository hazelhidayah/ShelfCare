export function useRouter() {
  return {
    replace(href: string) {
      window.location.replace(href);
    },
  };
}
