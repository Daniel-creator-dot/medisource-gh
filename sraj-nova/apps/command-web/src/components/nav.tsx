"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Factory, LayoutDashboard, Settings, UserRound, Users, Wallet } from "lucide-react";

const agency = ["agency_owner", "agency_operations", "agency_finance"];
const plant = [...agency, "client_user"];

const items = [
  { href: "/command", label: "Today", icon: LayoutDashboard, roles: plant, match: ["/command", "/work"] },
  { href: "/departments", label: "Plants", icon: Factory, roles: plant, match: ["/departments", "/floor", "/deployment"] },
  { href: "/employees", label: "People", icon: Users, roles: plant, match: ["/employees", "/hr", "/recruitment"] },
  { href: "/clients", label: "Companies", icon: Building2, roles: plant, match: ["/clients", "/agency"] },
  { href: "/finance", label: "Accounting", icon: Wallet, roles: plant, match: ["/finance", "/accounting", "/procurement", "/payroll"] },
  { href: "/me", label: "My record", icon: UserRound, roles: ["employee"], match: ["/me"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: [...plant, "employee"], match: ["/settings", "/access", "/agency"] },
];

export function Nav({ role }: { role: string }) {
  const path = usePathname();
  const links = items.filter((item) => item.roles.includes(role));
  return (
    <nav aria-label="Main">
      <div>
        {links.map((link) => {
          const active = link.match.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
          const Icon = link.icon;
          return (
            <Link key={link.href} href={link.href} data-active={active ? "true" : "false"}>
              <Icon aria-hidden="true" size={18} />
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
