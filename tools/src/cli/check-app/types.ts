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

export type PartName = "pages" | "navigation" | "api" | "stories";
export type { StoryResult } from "./StoriesCheck.ts";
import type { StoryResult } from "./StoriesCheck.ts";
export type { ApiResult } from "./ApiCheck.ts";
import type { ApiResult } from "./ApiCheck.ts";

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
  /** The API part: each call made, what the design expects, the answer. */
  api: ApiResult[];
  /** The stories part: each use case played from its scenario, or listed with none. */
  stories: StoryResult[];
  /** A part that couldn't run, and why (the API part on PostgreSQL, for now). */
  notRun?: Record<string, string>;
  /** Why the run could not go on (the application didn't start, no browser): none when it ran. */
  error?: string;
};
