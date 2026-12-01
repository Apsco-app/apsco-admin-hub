import { useEffect, useState } from "react";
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
  const [hasInteracted, setHasInteracted] = useState(false);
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
    if (hasInteracted || isHovered || reduceMotion || !loadedScreens[nextScreen]) return;
    const timeout = window.setTimeout(() => setActiveScreen(nextScreen), 6000);
    return () => window.clearTimeout(timeout);
  }, [activeScreen, hasInteracted, isHovered, reduceMotion, loadedScreens, nextScreen]);

  return (
    <div
      className={styles.phoneStage}
      role="region"
      aria-label="APSCO app preview"
      data-interactive={hasInteracted}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setIsHovered(true);
      }}
      onPointerLeave={() => setIsHovered(false)}
      onFocusCapture={() => setHasInteracted(true)}
    >
      <div className={styles.phoneGlow} aria-hidden="true" />
      <div className={styles.phoneFrame}>
        <div className={styles.phoneScreens}>
          <div className={styles.screenImages} aria-live={hasInteracted ? "polite" : "off"}>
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
          <nav className={styles.phoneNavigation} aria-label="App preview navigation">
            {screens.map((screen, index) => (
              <button
                key={screen.name}
                type="button"
                className={styles.phoneNavButton}
                aria-label={`${screen.name} screen`}
                aria-pressed={index === activeScreen}
                onClick={() => {
                  setActiveScreen(index);
                  setHasInteracted(true);
                }}
              />
            ))}
          </nav>
        </div>
      </div>
    </div>
  );
};

export default PhoneShowcase;
