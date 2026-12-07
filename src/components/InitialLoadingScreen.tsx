import { useEffect, useState } from "react";

type InitialLoadingScreenProps = {
  ready: boolean;
  onComplete: () => void;
};

const InitialLoadingScreen = ({ ready, onComplete }: InitialLoadingScreenProps) => {
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const [failsafeElapsed, setFailsafeElapsed] = useState(false);

  useEffect(() => {
    const minimumTimer = window.setTimeout(() => setMinimumElapsed(true), 3000);
    const failsafeTimer = window.setTimeout(() => setFailsafeElapsed(true), 8500);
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

    let completed = false;
    const finish = () => {
      if (completed) return;
      completed = true;
      loader.removeEventListener("transitionend", handleTransitionEnd);
      loader.remove();
      if (root) root.style.visibility = "visible";
      onComplete();
    };
    const handleTransitionEnd = (event: TransitionEvent) => {
      if (event.target === loader && event.propertyName === "opacity") finish();
    };

    root?.style.setProperty("visibility", "visible");
    loader.addEventListener("transitionend", handleTransitionEnd);
    loader.classList.add("initial-loader--exiting");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const removeTimer = window.setTimeout(finish, reducedMotion ? 40 : 520);
    return () => {
      loader.removeEventListener("transitionend", handleTransitionEnd);
      window.clearTimeout(removeTimer);
    };
  }, [failsafeElapsed, minimumElapsed, onComplete, ready]);

  return null;
};

export default InitialLoadingScreen;
