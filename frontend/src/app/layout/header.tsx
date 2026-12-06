import { Link } from "react-router";

export function Header() {
  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-6 border-b border-black/6 px-6">
      <Link to="/" className="text-[15px] font-semibold tracking-tight">
        Taleweaver
      </Link>
      <Link
        to="/boards"
        className="text-sm text-neutral-500 transition-colors hover:text-neutral-900"
      >
        ボード
      </Link>
    </header>
  );
}
