import { COCONALA_URL } from "@/lib/site";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <small className={styles.copy}>© hono 2026</small>
      </div>
    </footer>
  );
}
