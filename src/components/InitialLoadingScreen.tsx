import { useEffect, useState } from "react";

type InitialLoadingScreenProps = {
  ready: boolean;
  onComplete: () => void;
};

const InitialLoadingScreen = ({ ready, onComplete }: InitialLoadingScreenProps) => {
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [failsafeElapsed, setFailsafeElapsed] = useState(false);

  useEffect(() => {
    const minimumTimer = window.setTimeout(() => setMinimumElapsed(true), 1720);
    const failsafeTimer = window.setTimeout(() => setFailsafeElapsed(true), 10000);
    return () => {
      window.clearTimeout(minimumTimer);
      window.clearTimeout(failsafeTimer);
    };
  }, []);

  useEffect(() => {
    if ((!ready || !minimumElapsed) && !failsafeElapsed) return;

    const loader = document.getElementById("initial-loader");
    const root = document.getElementById("root");
    if (!loader) {
      if (root) root.style.visibility = "visible";
      onComplete();
      return;
    }

    loader.classList.add("initial-loader--exiting");
    const removeTimer = window.setTimeout(() => {
      loader.remove();
      if (root) root.style.visibility = "visible";
      onComplete();
    }, 280);
    return () => window.clearTimeout(removeTimer);
  }, [failsafeElapsed, minimumElapsed, onComplete, ready]);

  return null;
};

export default InitialLoadingScreen;
