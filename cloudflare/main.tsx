import { createRoot } from "react-dom/client";
import "@fontsource-variable/lora";
import "@fontsource-variable/sora";
import "../app/globals.css";
import ShelfCare from "../app/page";

const root = document.getElementById("root");
if (!root) throw new Error("ShelfCare could not find its application root.");

createRoot(root).render(<ShelfCare />);
