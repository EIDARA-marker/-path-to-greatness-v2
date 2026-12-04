import React from "react";
import ReactDOM from "react-dom/client";
import AuthGate from "./AuthGate";
import WinterExperience from "./WinterExperience";
import WordOfDay from "./WordOfDay";
import GrowthLauncher from "./GrowthLauncher";
import {applyDeviceProfile} from "./lib/perf";
import "./styles.css";
import "./winter-auth.css";
import "./perf.css";

applyDeviceProfile();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthGate/>
    <WordOfDay/>
    <GrowthLauncher/>
    <WinterExperience/>
  </React.StrictMode>
);
