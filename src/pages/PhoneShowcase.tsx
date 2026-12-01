import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import homeScreen from "@/assets/PhoneScreen.png";
import discoverScreen from "@/assets/Discover.png";
import applicationsScreen from "@/assets/Applications.png";
import profileScreen from "@/assets/Profile.png";
import styles from "./HomePage.module.css";

const screens = [
  { name: "Home", src: homeScreen, alt: "APSCO Home: school search and featured schools" },
  { name: "Discover", src: discoverScreen, alt: "APSCO Discover: school map and school preview" },
  { name: "Applications", src: applicationsScreen, alt: "APSCO Applications: application overview and status tracking" },
  { name: "Profile", src: profileScreen, alt: "APSCO Profile: account creation and profile settings" },
];

const PhoneShowcase = () => {
  const [activeScreen, setActiveScreen] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [loadedScreens, setLoadedScreens] = useState<boolean[]>(screens.map(() => false));
  const nextScreen = (activeScreen + 1) % screens.length;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(preference.matches);
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (isPaused || isHovered || reduceMotion || !loadedScreens[nextScreen]) return;
    const timeout = window.setTimeout(() => setActiveScreen(nextScreen), 6000);
    return () => window.clearTimeout(timeout);
  }, [activeScreen, isPaused, isHovered, reduceMotion, loadedScreens, nextScreen]);

  return (
    <div
      className={styles.phoneStage}
      role="region"
      aria-roledescription="carousel"
      aria-label="APSCO app preview"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={styles.phoneGlow} aria-hidden="true" />
      <div className={styles.phoneFrame}>
        <div className={styles.phoneScreens} aria-live="off">
          {screens.map((screen, index) => (
            <img
              key={screen.name}
              src={screen.src}
              alt={screen.alt}
              width={1344}
              height={2992}
              aria-hidden={index !== activeScreen}
              className={`${styles.phoneScreen} ${index === activeScreen ? styles.phoneScreenActive : ""}`}
              onLoad={() => setLoadedScreens((loaded) => {
                if (loaded[index]) return loaded;
                const next = [...loaded];
                next[index] = true;
                return next;
              })}
            />
          ))}
        </div>
      </div>
      <div className={styles.phoneControls}>
        <div className="flex items-center" role="group" aria-label="Choose an app screen">
          {screens.map((screen, index) => (
            <button
              key={screen.name}
              type="button"
              className={styles.screenButton}
              aria-label={`Show ${screen.name} screen`}
              aria-pressed={index === activeScreen}
              onClick={() => {
                setActiveScreen(index);
                setIsPaused(true);
              }}
            >
              <span className={styles.screenDot} />
            </button>
          ))}
        </div>
        <span className="w-24 text-sm text-muted-foreground">{screens[activeScreen].name}</span>
        {!reduceMotion && (
          <button
            type="button"
            className={styles.screenButton}
            aria-label={isPaused ? "Play app preview" : "Pause app preview"}
            onClick={() => setIsPaused((paused) => !paused)}
          >
            {isPaused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
      </div>
    </div>
  );
};

export default PhoneShowcase;
