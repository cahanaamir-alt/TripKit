import React from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@fontsource/rubik/hebrew-400.css";
import "@fontsource/rubik/hebrew-500.css";
import "@fontsource/rubik/hebrew-600.css";
import "@fontsource/rubik/hebrew-700.css";
import "@fontsource/rubik/latin-400.css";
import "@fontsource/rubik/latin-500.css";
import "@fontsource/rubik/latin-600.css";
import "@fontsource/rubik/latin-700.css";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import App from "./App";
import { ErrorBoundary, applyTheme } from "./components/ui";

applyTheme();
window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => applyTheme());
/* Service worker precaches the app shell so TripKit opens with no connection */
registerSW({ immediate: true });

createRoot(document.getElementById("root")).render(<ErrorBoundary><App /></ErrorBoundary>);
