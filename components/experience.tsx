"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { motion, MotionConfig } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const experiences = [
  {
    title: "Software Engineer",
    company: "VoxyLive (VL Technologies)",
    shortName: "VoxyLive",
    metrics: [
      { value: "29", label: "admin panel modules" },
      { value: "96 KB", label: "gzipped JS at start" },
      { value: "23 → 30", label: "FPS with face filters" },
    ],
    period: "June 2026 – Present",
    responsibilities: [
      "Built the VoxyLive admin panel (React, TypeScript, Vite, TanStack Table) with 29 modules, role-based access and a custom role builder.",
      "Cut admin load time with route-level code splitting (210 lazy chunks): only 96 KB (gzip) loads at start, about 10% of total JS.",
      "Fixed a bug where leaving the stream screen destroyed the live room, and added a Picture-in-Picture bubble so viewers keep chatting while the LiveKit connection stays alive.",
      "Added a heat governor for face filters: in a 100-minute live test, average FPS rose from ~23 to ~30 and peak skin temperature dropped from 46.5 °C to 41.2 °C.",
      "Handled Capacitor Android releases with the team lead, with separate SIT, UAT and production builds tested on real devices.",
    ],
    skills: ["React", "TypeScript", "Vite", "LiveKit", "WebRTC", "Capacitor", "TanStack Table", "Tailwind CSS"],
  },
  {
    title: "Software Engineer",
    company: "LegoDesk",
    shortName: "LegoDesk",
    metrics: [
      { value: "15%", label: "better app performance" },
      { value: "20%", label: "faster page load" },
    ],
    period: "June 2025 – June 2026",
    responsibilities: [
      "Collaborate with designers, backend, and product teams to deliver scalable, user-centric features with smooth UI/UX.",
      "Integrate secure and efficient RESTful APIs, using React Hooks / Context API / Redux, and handle real-time data updates.",
      "Improved overall application performance by 15% by refactoring legacy components, optimizing rendering logic, and implementing React Hooks for efficient state management.",
      "Reduced page load time by 20% through the creation of reusable UI components, lazy loading, and effective code-splitting in React, resulting in a smoother user experience."
    ],
    skills: ["React", "TypeScript", "RESTful APIs", "Redux", "Performance Optimization", "Code Splitting", "UI/UX"]
  },
  {
    title: "Frontend Developer",
    company: "Techavtar",
    shortName: "Techavtar",
    period: "Aug 2024 – June 2025",
    responsibilities: [
      "Contributed to KnectHotel, a hotel management platform with dual admin structure (Super Admin & Hotel Admin).",
      "Implemented role-based access control and dynamic dashboard interfaces for Super Admins and Hotel Administrators.",
      "Implemented 1-to-1 video calling and real-time communication features.",
    ],
    skills: ["Next.js", "ReactJs", "TypeScript", "JavaScript", "TailwindCSS"],
  },
  {
    title: "Web Developer",
    company: "Fresco Web Services",
    shortName: "Fresco",
    period: "July 2023 – Aug 2024",
    responsibilities: [
      "Developed a CMS dashboard for eDeskshaam, enhancing UI/UX and improving user interaction",
      "Designed and implemented responsive 'Important Links' and 'Events' pages using React.js",
    ],
    skills: [
      "React",
      "JavaScript",
      "UI/UX",
      "Responsive Design",
      "Wordpress",
      "Bootstrap",
    ],
  },
  {
    title: "Frontend Developer Intern",
    company: "Solitaire Infosys",
    shortName: "Solitaire",
    period: "Jan 2023 – June 2023",
    responsibilities: [
      "Created four interactive e-commerce websites using React.js and Bootstrap.",
      "Developed user-friendly homepage for educational games and collaborated with UX designers",
      "Worked closely with back-end developers to ensure seamless integration and cohesive user experience",
    ],
    skills: [
      "HTML",
      "CSS",
      "JavaScript",
      "UI/UX",
      "Responsive Design",
      "Bootstrap",
    ],
  },
];

const VISIBLE_BULLETS = 3;

export default function Experience() {
  const [active, setActive] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const panels = useRef<(HTMLDivElement | null)[]>([]);
  const [panelHeight, setPanelHeight] = useState<number>();

  // The card is only as tall as the selected role
  useEffect(() => {
    const panel = panels.current[active];
    if (!panel) return;
    const observer = new ResizeObserver(() => setPanelHeight(panel.offsetHeight));
    observer.observe(panel);
    return () => observer.disconnect();
  }, [active]);

  useEffect(() => {
    setExpanded(null);
  }, [active]);

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (active + step + experiences.length) % experiences.length;
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <section id="experience" className="py-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
      >
        <div className="mb-8 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-3xl font-bold">Experience</h2>
          <p className="text-sm text-muted-foreground">{experiences.length} roles since 2023</p>
        </div>

        <div className="grid gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
          <MotionConfig reducedMotion="user">
            <div
              role="tablist"
              aria-label="Companies"
              onKeyDown={onKeyDown}
              className="flex min-w-0 gap-2 overflow-x-auto pb-1 md:relative md:flex-col md:self-start md:overflow-visible md:pb-0 md:before:absolute md:before:bottom-8 md:before:left-5 md:before:top-8 md:before:w-px md:before:bg-border"
            >
              {/* Fills the rail down to the selected dot; all tabs are the same height */}
              <span
                aria-hidden="true"
                className="absolute left-5 top-8 hidden w-px bg-blue-500 transition-all duration-500 motion-reduce:transition-none md:block"
                style={{ height: `calc((100% - 4rem) * ${active / (experiences.length - 1)})` }}
              />

              {experiences.map((exp, index) => (
                <button
                  key={exp.company}
                  ref={(el) => {
                    tabs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`experience-tab-${index}`}
                  aria-selected={active === index}
                  aria-controls={`experience-panel-${index}`}
                  tabIndex={active === index ? 0 : -1}
                  onClick={() => setActive(index)}
                  className={cn(
                    "relative shrink-0 rounded-lg px-4 py-3 text-left md:pl-11 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500",
                    active === index ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active === index && (
                    <motion.span
                      layoutId="experience-highlight"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-blue-500/10"
                    />
                  )}
                  {/* Timeline dot, centred on the rail */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-[13px] top-1/2 hidden h-[15px] w-[15px] -translate-y-1/2 rounded-full border-2 transition-all duration-300 md:block",
                      active === index
                        ? "border-blue-500 bg-blue-500 ring-4 ring-blue-500/20"
                        : index < active
                          ? "border-blue-500 bg-background"
                          : "border-border bg-background"
                    )}
                  />
                  <span className="relative block font-semibold">{exp.shortName}</span>
                  <span className="relative block text-xs text-muted-foreground">{exp.period}</span>
                </button>
              ))}
            </div>
          </MotionConfig>

          {/* Panels share one grid cell; the box follows the height of the selected one */}
          <div
                className="grid min-w-0 self-start overflow-hidden"
            style={{ height: panelHeight }}
          >
            {experiences.map((exp, index) => (
              <div
                key={exp.company}
                ref={(el) => {
                  panels.current[index] = el;
                }}
                role="tabpanel"
                id={`experience-panel-${index}`}
                aria-labelledby={`experience-tab-${index}`}
                className={cn(
                  "space-y-5 self-start rounded-xl border bg-card p-6 transition-[opacity,transform,visibility] duration-200 [grid-area:1/1] motion-reduce:transition-none",
                  active === index ? "visible translate-y-0 opacity-100" : "invisible translate-y-3 opacity-0"
                )}
              >
                <div>
                  <h3 className="text-xl font-semibold">{exp.title}</h3>
                  <p className="text-blue-600 dark:text-blue-400">{exp.company}</p>
                  <p className="text-sm text-muted-foreground">{exp.period}</p>
                </div>

                {"metrics" in exp && exp.metrics && (
                  <dl className="flex flex-wrap gap-x-8 gap-y-3 border-y py-4">
                    {exp.metrics.map((metric) => (
                      <div key={metric.label} className="flex flex-col-reverse">
                        <dt className="text-xs text-muted-foreground">{metric.label}</dt>
                        <dd className="text-2xl font-bold tabular-nums">{metric.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}

                <ul className="list-disc space-y-2 pl-5 marker:text-blue-500">
                  {exp.responsibilities.map((resp, i) => (
                    <li
                      key={resp}
                      className={cn("text-sm", i >= VISIBLE_BULLETS && expanded !== index && "hidden")}
                    >
                      {resp}
                    </li>
                  ))}
                </ul>

                {exp.responsibilities.length > VISIBLE_BULLETS && (
                  <button
                    type="button"
                    aria-expanded={expanded === index}
                    onClick={() => setExpanded(expanded === index ? null : index)}
                    className="rounded text-sm font-medium text-blue-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-400"
                  >
                    {expanded === index ? "Show less" : `Show more (${exp.responsibilities.length - VISIBLE_BULLETS})`}
                  </button>
                )}

                <div className="flex flex-wrap gap-2">
                  {exp.skills.map((skill) => (
                    <Badge key={skill} variant="outline">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
