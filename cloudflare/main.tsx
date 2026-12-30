import { createRoot } from "react-dom/client";
import "@fontsource-variable/lora";
import "@fontsource-variable/sora";
import "../app/globals.css";
import ShelfCare from "../app/page";
import { AppProviders } from "../app/providers";
import { LoginScreen } from "../src/features/auth/login-screen";

const root = document.getElementById("root");
if (!root) throw new Error("ShelfCare could not find its application root.");

const isLoginRoute = window.location.pathname.replace(/\/+$/, "") === "/login";

createRoot(root).render(<AppProviders>{isLoginRoute ? <LoginScreen /> : <ShelfCare />}</AppProviders>);
