import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import { KcApp } from "./KcApp";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <KcApp />
    </StrictMode>
);