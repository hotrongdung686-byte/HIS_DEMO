import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App as AntApp } from "antd";
import "@fontsource-variable/inter";
import "antd/dist/reset.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/components.css";
import "./styles/screens/login.css";
import "./styles/screens/dashboard.css";
import "./styles/screens/reception.css";
import "./styles/screens/clinical.css";
import "./styles/screens/cashier.css";
import "./styles/screens/portal.css";
import "./styles/screens/assistant.css";
import ThemeProvider from "./ThemeProvider";
import App from "./App";

const client = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <AntApp>
          <App />
        </AntApp>
      </ThemeProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
