// What `mde check-app` finds (mde specs/design/tools/check-app.md), part by part.

/** How one page did, for one role. */
export type PageResult = {
  role: string;
  page: string;
  title: string | null;
  status: "passed" | "failed";
  problems: string[];
  screenshot: string | null;
};

/** One role's navigation: its menu as it shows, and what is wrong with it. */
export type NavigationResult = {
  role: string;
  landing: string | null;
  menu: { page: string; label: string }[];
  problems: string[];
};

export type PartName = "pages" | "navigation";

export type CheckReport = {
  project: string;
  url: string;
  at: string;
  passed: boolean;
  roles: string[];
  pages: PageResult[];
  navigation: NavigationResult[];
  /** Catalog pages no role's menu offers (reachable only by a link, or not at all): reported, not failed. */
  onNoMenu: string[];
  /** Why the run could not go on (the application didn't start, no browser): none when it ran. */
  error?: string;
};
