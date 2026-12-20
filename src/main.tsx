import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import "./mobile.css"
import { App } from "./App"
import { UpdateNotice } from "./components/UpdateNotice"
import { nytToday } from "./lib/nytToday"
import { preventPageZoom } from "./lib/preventPageZoom"
import { pruneStorage } from "./lib/pruneStorage"

preventPageZoom()
pruneStorage(nytToday())

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <UpdateNotice />
  </StrictMode>,
)
