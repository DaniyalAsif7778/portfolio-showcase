import { useEffect, useState } from "react";

type InitialLoadingScreenProps = {
  ready: boolean;
  onComplete: () => void;
};

const InitialLoadingScreen = ({ ready, onComplete }: InitialLoadingScreenProps) => {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);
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

    setExiting(true);
    const removeTimer = window.setTimeout(() => {
      setVisible(false);
      onComplete();
    }, 280);
    return () => window.clearTimeout(removeTimer);
  }, [failsafeElapsed, minimumElapsed, onComplete, ready]);

  if (!visible) return null;
  return (
    <div
      className={`initial-loader${exiting ? " initial-loader--exiting" : ""}`}
      role="status"
      aria-live="polite"
      aria-label="Loading Daniyal Asif’s portfolio"
    >
      <div className="initial-loader__content" aria-hidden="true">
        <span className="initial-loader__name">
          Daniyal <span className="initial-loader__name-accent">Asif</span>
        </span>
        <span className="initial-loader__role">MERN Stack Developer</span>
      </div>
    </div>
  );
};

export default InitialLoadingScreen;
