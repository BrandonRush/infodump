export default function Footer() {
  return (
    <footer className="footer">
      <address>
        <a
          href="https://github.com/BrandonRush"
          aria-label="Check out the Github repository for this app."
          rel="noreferrer noopener"
          target="_blank"
        >
          <i className="logo icon ion-logo-github" />
        </a>
      </address>
      <p className="signature bold-text">
        Brandon Rush © 2019
        <span
          className="canselect nohighlight emoji"
          role="img"
          aria-label="Sparkling"
        >
          ✨
        </span>
      </p>
    </footer>
  );
}
