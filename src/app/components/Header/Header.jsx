/**
 * The top of the page on one line: the site's name, and beside it whatever is
 * passed in (the search box), which takes the rest of the width.
 */
export default function Header({ children }) {
  return (
    <header>
      <h1 className="title nohighlight">
        <i className="icon ion-md-information-circle" />
        <span id="info">info</span>
        <span id="dump">dump</span>
      </h1>
      {children}
    </header>
  );
}
