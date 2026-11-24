import { BrowserRouter } from "react-router-dom";
import ThemeProvider from "./ThemeProvider";

export default function Providers({ children }) {
  return (
    <ThemeProvider>
      <BrowserRouter>{children}</BrowserRouter>
    </ThemeProvider>
  );
}
