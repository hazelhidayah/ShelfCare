import { createElement, ReactNode } from "react";

export default function CloudflareLink({ href, className, children }: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return createElement("a", { href, className }, children);
}
