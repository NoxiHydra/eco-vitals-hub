import {
  Activity,
  Brain,
  CalendarClock,
  HeartPulse,
  LayoutDashboard,
  ShieldPlus,
} from "lucide-react";

export const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/vitals", label: "Vitals", icon: HeartPulse },
  { to: "/insights", label: "Insights", icon: Brain },
  { to: "/timeline", label: "Timeline", icon: CalendarClock },
  { to: "/assistant", label: "AI Assistant", icon: Activity },
  { to: "/smart-aid", label: "Smart Aid", icon: ShieldPlus },
] as const;
