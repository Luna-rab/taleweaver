import { Link } from "react-router";

export function Header() {
  return (
    <header className="flex items-center gap-6 border-b px-6 py-3">
      <Link to="/" className="font-semibold">
        Taleweaver
      </Link>
      <Link to="/boards" className="text-sm">
        ボード
      </Link>
    </header>
  );
}
