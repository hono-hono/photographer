import { FadeIn } from "@/components/ui/FadeIn";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { EMAIL } from "@/lib/site";
import { ContactForm } from "./ContactForm";
import styles from "./ContactSection.module.css";

/** PC は左に案内文とメールアドレス、右にフォーム（Profile と同じ列幅）。SP は案内文 → フォーム → メールアドレス */
export function ContactSection() {
  return (
    <section aria-labelledby="contact" className={styles.section} data-nav-section="contact">
      <FadeIn className={styles.layout}>
        <div className={styles.head}>
          <SectionHeading id="contact">Contact</SectionHeading>
          <p className={styles.intro}>
            <span>撮影のご相談や作品について、</span>
            <span>お気軽にお問い合わせください。</span>
          </p>
        </div>
        <div className={styles.form}>
          <ContactForm />
        </div>
        <p className={styles.mail}>
          メールでのご連絡はこちら
          <br />
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
        </p>
      </FadeIn>
    </section>
  );
}
