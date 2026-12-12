import GitHubIcon from '../github-icon/github-icon';
import TelegramIcon from '../telegram-icon/telegram-icon';
import styles from './app-footer.module.css';

export default function AppFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerAuthor}>
        <span>Created by</span>
        <div className={styles.socials}>
          <a
            className={styles.socialLink}
            href="https://github.com/thomasweaverson"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            title="GitHub"
          >
            <GitHubIcon />
          </a>
          <a
            className={styles.socialLink}
            href="https://t.me/vegog"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Telegram"
            title="Telegram"
          >
            <TelegramIcon />
          </a>
        </div>
      </div>
      <span>framik © 2026</span>
    </footer>
  );
}
