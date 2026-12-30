import { ContactSection } from "@/features/contact/ContactSection";
import { MainVisual } from "@/features/home/MainVisual";
import { ProfileSection } from "@/features/home/ProfileSection";
import { Themes } from "@/features/home/Themes";
import { ToneSwitcher } from "@/features/home/ToneSwitcher";
import { getAchievements, getMainVisual, getProfile, getThemes } from "@/lib/content";
import styles from "./page.module.css";

export default function HomePage() {
  return (
    <main>
      <h1 className="visually-hidden">hono — 写真家のポートフォリオ</h1>
      <MainVisual works={getMainVisual()} />
      <Themes themes={getThemes()} />
      <ToneSwitcher />
      <div className={styles.inner}>
        <ProfileSection profile={getProfile()} achievements={getAchievements()} />
        <ContactSection />
      </div>
    </main>
  );
}
