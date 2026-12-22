import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import { applyAppearance, readAppearance } from "./shared/lib/appearance";
import "react-toastify/dist/ReactToastify.css";
import "./styles/tokens.css";
import "./styles/globals.css";

applyAppearance(readAppearance());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
