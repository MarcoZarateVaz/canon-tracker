import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./ui/App";
import { ControlsDemo } from "./ui/ControlsDemo";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {location.hash === "#/demo" ? <ControlsDemo /> : <App />}
  </StrictMode>,
);
