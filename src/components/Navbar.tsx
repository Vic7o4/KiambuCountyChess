import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, LogIn, Phone, Mail } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import logo from "@/assets/kcca-logo-enhanced.png";

const navLinks = [
  { path: "/", label: "Home" },
  { path: "/events", label: "Events" },
  { path: "/gallery", label: "Gallery" },
  { path: "/news", label: "News" },
  { path: "/about", label: "About" },
  { path: "/contact", label: "Contact" },
];

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // On the home page the bar floats over the hero image until you scroll
  const overImage = location.pathname === "/" && !scrolled && !isOpen;

  return (
    <header className={`sticky top-0 z-50 ${location.pathname === "/" ? "-mb-16" : ""}`}>
      {/* Main nav */}
      <nav className={`transition-colors duration-300 ${overImage ? "bg-gradient-to-b from-black/60 to-transparent" : "bg-foreground/95 backdrop-blur-md shadow-lg"}`}>
        <div className="container-main flex items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <img src={logo} alt="KCCA Logo" className="h-11 w-11 rounded-full" />
            <div className="hidden lg:block">
              <span className="font-display text-base font-bold text-primary-foreground leading-tight block">KIAMBU COUNTY</span>
              <span className="font-display text-xs font-semibold text-gold leading-tight block">CHESS ASSOCIATION</span>
            </div>
          </Link>

          {/* Desktop Nav — centered */}
          <div className="hidden md:flex items-center gap-0.5 absolute left-1/2 -translate-x-1/2">
            {navLinks.map((link) => {
              const isActive = link.path === "/" ? location.pathname === "/" : location.pathname.startsWith(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`relative px-4 py-2 text-sm font-semibold transition-colors duration-200 ${
                    isActive
                      ? "text-gold"
                      : "text-primary-foreground/80 hover:text-gold"
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-indicator"
                      className="absolute bottom-0 left-2 right-2 h-0.5 bg-gold rounded-full"
                    />
                  )}
                </Link>
              );
            })}
          </div>

          {/* Login + Mobile toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="md:hidden text-primary-foreground p-1"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden border-t border-primary-foreground/10 overflow-hidden"
            >
              <div className="px-4 py-3 space-y-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsOpen(false)}
                    className={`block px-4 py-2.5 rounded-md text-sm font-semibold transition-colors ${
                      (link.path === "/" ? location.pathname === "/" : location.pathname.startsWith(link.path))
                        ? "bg-primary-foreground/10 text-gold"
                        : "text-primary-foreground/80 hover:bg-primary-foreground/10"
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  );
};

export default Navbar;
