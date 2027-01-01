"use client";

import Link from "next/link";
import { Menu, Plus, Search, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import NotificationBell from "@/components/notifications/notification-bell";

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#546e7a]";
const iconBtn = `flex h-10 w-10 items-center justify-center rounded-full text-[#37474f] transition-colors hover:bg-[#eceff1] ${focus}`;
const addBtn = `items-center gap-1.5 rounded-full border border-[#b0bec5] px-4 py-2 text-sm font-bold text-[#263238] transition-colors hover:bg-[#F0F0F0] ${focus}`;
const signInBtn = `rounded-full bg-[#455a64] px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#37474f] ${focus}`;

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const isHomePage = pathname === "/";

  useEffect(() => {
    const supabase = createClient();

    async function syncAuthState() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setIsSignedIn(Boolean(user));
    }

    void syncAuthState();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(Boolean(session?.user));
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const links = [
    { href: "/places", label: "Explore" },
    { href: "/map", label: "Map" },
    ...(isSignedIn ? [{ href: "/trips", label: "Trips" }] : []),
    { href: "/community", label: "Community" },
  ];

  const isActive = (href: string) =>
    href !== "/places/new" && (pathname === href || pathname.startsWith(`${href}/`));

  const linkClass = (href: string) =>
    `rounded-full px-4 py-2 text-base font-medium transition-colors ${focus} ${
      isActive(href)
        ? "bg-[#252A34] text-white"
        : "text-[black] hover:bg-[#eceff1]"
    }`;

  const close = () => setOpen(false);

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b border-[#cfd8dc] font-Arial text-[black] text-lg backdrop-blur-lg ${
        isHomePage ? "-mb-16 bg-white/75" : "bg-white/95"
      }`}
    >
      <div className="container-main">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href="/" onClick={close} className={`flex items-center gap-2 rounded-lg ${focus}`}>
            <img
              src="/images/logo/Logo.png"
              alt=""
              className="h-9 w-9 rounded-full object-cover"
            />
            <span className="font-display text-2xl font-bold sm:text-4xl">CeylonTrail</span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={linkClass(l.href)}
                style={{ fontFamily: "Arial" }}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link href="/places/new" className={`hidden lg:inline-flex ${addBtn}`}>
              <Plus size={16} /> Add Place
            </Link>
            <Link href="/places" aria-label="Search" title="Search" className={iconBtn}>
              <Search size={18} />
            </Link>
            {isSignedIn && <NotificationBell />}
            {isSignedIn ? (
              <Link href="/profile" aria-label="Open profile" title="Profile" className={`hidden sm:flex ${iconBtn}`}>
                <User size={18} />
              </Link>
            ) : (
              <Link href="/auth/sign-in" className={`hidden sm:inline-block ${signInBtn}`}>
                Sign In
              </Link>
            )}
            <button
              type="button"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className={`lg:hidden ${iconBtn}`}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>

        {open && (
          <nav aria-label="Mobile" className="flex flex-col gap-1 border-t border-[#cfd8dc] py-3 lg:hidden">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={close}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={linkClass(l.href)}
                style={{ fontFamily: "Arial" }}
              >
                {l.label}
              </Link>
            ))}
            <Link href="/places/new" onClick={close} className={`mt-2 flex justify-center ${addBtn}`}>
              <Plus size={16} /> Add Place
            </Link>
            <Link
              href={isSignedIn ? "/profile" : "/auth/sign-in"}
              onClick={close}
              className={`text-center sm:hidden ${signInBtn}`}
            >
              {isSignedIn ? "Profile" : "Sign In"}
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}