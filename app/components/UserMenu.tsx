"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRightOnRectangleIcon,
  ChevronDownIcon,
  Cog8ToothIcon,
  KeyIcon,
  QuestionMarkCircleIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { PHIL_GUD } from "@/app/branding/philGud";
import { AppVersion } from "@/app/components/AppVersion";
import { getUserInitials } from "@/app/lib/userDisplay";

type Props = {
  email: string;
  roleLabel: string;
  name?: string | null;
  isAdmin: boolean;
  logoutAction: () => Promise<void>;
};

function InitialsAvatar({
  name,
  email,
  size = "md",
}: {
  name?: string | null;
  email: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "lg"
      ? "h-11 w-11 text-sm"
      : size === "sm"
        ? "h-8 w-8 text-xs"
        : "h-9 w-9 text-sm";

  return (
    <div
      style={{backgroundColor:PHIL_GUD.colors.pink,color:PHIL_GUD.colors.ink}}
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-slate-200 font-semibold text-slate-700 transition`}
    >
      {getUserInitials(name, email)}
    </div>
  );
}

export default function UserMenu({
  email,
  roleLabel,
  name,
  isAdmin,
  logoutAction,
}: Props) {
  const [open, setOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const displayName = name?.trim() || email;
  const iconClass = "h-5 w-5 shrink-0 text-slate-600";

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Benutzermenü öffnen"
        className="profile-menu-trigger flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-transparent bg-transparent px-2 py-2 text-left text-white outline-none transition hover:border-[#F0FC16] hover:bg-[#F0FC16] hover:text-black focus-visible:ring-2 focus-visible:ring-[#F0FC16] focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:px-3"
      >
        <InitialsAvatar name={name} email={email} size="sm" />
        <ChevronDownIcon className="h-4 w-4 text-current" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex gap-3 px-4 py-4">
            <InitialsAvatar name={name} email={email} size="lg" />

            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-950">
                {displayName}
              </div>
              <div className="mt-0.5 truncate text-xs text-slate-500">
                {email}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500">
                {roleLabel}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 py-2">
            {isAdmin && (
              <Link href="/admin/monitoring" onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-3 px-4 py-2 text-sm text-slate-800 hover:bg-slate-50">
                <Cog8ToothIcon className={iconClass} />
                Monitoring
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin/users"
                className="flex items-center gap-3 px-4 py-2 text-sm text-slate-800 hover:bg-slate-50"
                onClick={() => setOpen(false)}
              >
                <UsersIcon className={iconClass} />
                Benutzerverwaltung
              </Link>
            )}

            <Link
              href="/hilfe"
              className="flex items-center gap-3 px-4 py-2 text-sm text-slate-800 hover:bg-slate-50"
              onClick={() => setOpen(false)}
            >
              <QuestionMarkCircleIcon className={iconClass} />
              Hilfe & Bedienungsanleitung
            </Link>

            <Link
              href="/settings"
              className="flex items-center gap-3 px-4 py-2 text-sm text-slate-800 hover:bg-slate-50"
              onClick={() => setOpen(false)}
            >
              <Cog8ToothIcon className={iconClass} />
              Einstellungen
            </Link>

            <Link
              href="/profil/passwort"
              className="flex items-center gap-3 px-4 py-2 text-sm text-slate-800 hover:bg-slate-50"
              onClick={() => setOpen(false)}
            >
              <KeyIcon className={iconClass} />
              Passwort ändern
            </Link>
          </div>

          <div className="border-t border-slate-100 py-2">
            <form action={logoutAction}>
              <button
                type="submit"
                className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-slate-800 hover:bg-slate-50"
              >
                <ArrowRightOnRectangleIcon className={iconClass} />
                Abmelden
              </button>
            </form>
          </div>

          <div className="border-t border-slate-100 bg-slate-50 px-4 py-3">
            <AppVersion />
          </div>
        </div>
      )}
    </div>
  );
}
