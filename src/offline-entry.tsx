import { createRoot } from "react-dom/client";
import { OfflineLibrary } from "@/components/OfflineLibrary";
import "./styles.css";

const root = document.getElementById("offline-root");
if (root) createRoot(root).render(<OfflineLibrary />);