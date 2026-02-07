import { Link } from 'react-router-dom';

export function HeaderNav() {
  return (
    <nav className="nav">
      <Link to="/" className="nav-link-btn">Главная</Link>
      <Link to="/products" className="nav-link-btn">Товары</Link>
    </nav>
  );
}
