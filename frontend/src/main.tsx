import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App as AntApp } from "antd";
import ThemeProvider from "./ThemeProvider";
import App from "./App";
import "antd/dist/reset.css";
import "./clinical.css";
import "./theme.css";
import "./workflow-fast.css";
import "./minimal-clinical.css";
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
