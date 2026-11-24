import { BrowserRouter } from "react-router-dom";

/**
 * Application-level providers live here.
 * Add query/theme providers in later migration phases without changing main.jsx.
 */
export default function Providers({ children }) {
  return <BrowserRouter>{children}</BrowserRouter>;
}
