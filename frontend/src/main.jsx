import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

import { AuthProvider } from "./auth/AuthContext.jsx";
import { StateProvider } from "./state/StateContext.jsx";
import { ToastProvider } from "./ui/ToastContext.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <StateProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </StateProvider>
    </AuthProvider>
  </React.StrictMode>
);
