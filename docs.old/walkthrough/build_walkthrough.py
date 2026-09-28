#!/usr/bin/env python3
from __future__ import annotations

import argparse
import html
import json
import os
import re
import shutil
import shlex
import subprocess
import threading
import time
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 8080
MAX_INLINE_DIFF_LINES = 400
SHOW_DIFF_RE = re.compile(r"^\s*\$show\s+diff\b", re.IGNORECASE)
SHOW_PATH_RE = re.compile(r"^\s*\$show\s+path\b", re.IGNORECASE)
IMAGE_PREVIEW_EXTENSIONS = {".gif", ".png", ".jpg", ".jpeg", ".svg", ".webp", ".bmp", ".ico", ".avif"}
MERMAID_VENDOR_SOURCE = ROOT.parents[1] / "workbench" / "src" / "static" / "vendor" / "mermaid.min.js"
DIFF_REF_ALIASES: dict[str, list[dict[str, str]]] = {
    "001-started": [
        {"title": "start: 001-conduct-business-analysis-for-hr-management-system"},
        {"title": "Execute HR business analysis plan", "select": "parent"},
    ],
    "001-done": [
        {"title": "go: execute HR business analysis plan"},
        {"title": "Execute HR business analysis plan"},
    ],
    "002-started": [
        {"title": "start: 002-application-design-for-the-hr-system"},
        {"title": "Refresh consolidated manifest and add 002 design plan shell"},
        {"title": "mde plan start: 002-select-technology"},
    ],
    "002-done": [
        {"title": "Execute app design plan"},
        {"title": "mde plan execute: 002-select-technology app design"},
    ],
    "evaluate: 002-application-design-for-the-hr-system": [
        {"title": "Approve app design plan"},
        {"title": "mde plan approve: 002-select-technology app design"},
    ],
    "go: execute HR application design plan": [
        {"title": "Execute app design plan"},
        {"title": "mde plan execute: 002-select-technology app design"},
    ],
    "start: 001-conduct-business-analysis-for-hr-management-system": [
        {"title": "Execute HR business analysis plan", "select": "parent"},
    ],
    "go: execute HR business analysis plan": [
        {"title": "Execute HR business analysis plan"},
    ],
}
PATH_ALIASES = {
    "plans/001-conduct-business-analysis-for-hr-management-system": "plans/001-conduct-business-analysis-for-hr-management",
    "plans/002-application-design-for-the-hr-system": "plans/002-design-app-and-select-technology",
}


class BuildContext:
    def __init__(self, repo_root: Path | None = None) -> None:
        self.repo_root = repo_root.resolve() if repo_root is not None else None
        self.artifacts_root = ROOT / "artifacts"
        self.html_partials: dict[str, str] = {}
        self._partial_counter = 0

    def reset_partials(self) -> None:
        self.html_partials = {}
        self._partial_counter = 0

    def clean_generated_diff_artifacts(self) -> None:
        for name in ("diffs", "diff-previews", "added-files"):
            target = self.artifacts_root / name
            if target.exists():
                shutil.rmtree(target)

    def add_html_partial(self, value: str) -> str:
        token = f"@@HTML_PARTIAL_{self._partial_counter}@@"
        self._partial_counter += 1
        self.html_partials[token] = value
        return token


def _read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="replace")


def _ensure_vendor_assets(context: BuildContext) -> None:
    if not MERMAID_VENDOR_SOURCE.is_file():
        return
    vendor_dir = context.artifacts_root / "vendor"
    vendor_dir.mkdir(parents=True, exist_ok=True)
    target = vendor_dir / "mermaid.min.js"
    if not target.exists() or target.stat().st_mtime < MERMAID_VENDOR_SOURCE.stat().st_mtime:
        target.write_bytes(MERMAID_VENDOR_SOURCE.read_bytes())


def _json_for_script(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False).replace("</", "<\\/")


def _strip_frontmatter(text: str) -> str:
    lines = text.replace("\r\n", "\n").split("\n")
    if not lines or lines[0].strip() != "---":
        return text
    for index in range(1, len(lines)):
        if lines[index].strip() == "---":
            return "\n".join(lines[index + 1:]).lstrip("\n")
    return text


def _slug(value: str) -> str:
    text = re.sub(r"[^a-zA-Z0-9._-]+", "-", value.strip().lower())
    text = re.sub(r"-+", "-", text).strip("-._")
    return text or "artifact"


def _run_git(context: BuildContext, args: list[str], *, check: bool = True) -> subprocess.CompletedProcess[str]:
    if context.repo_root is None:
        raise RuntimeError("A $show diff directive requires --repo-root pointing at the source Git repository.")
    return subprocess.run(
        ["git", *args],
        cwd=context.repo_root,
        check=check,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )


def _run_git_bytes(context: BuildContext, args: list[str], *, check: bool = True) -> subprocess.CompletedProcess[bytes]:
    if context.repo_root is None:
        raise RuntimeError("A $show directive requires --repo-root pointing at the source Git repository.")
    return subprocess.run(
        ["git", *args],
        cwd=context.repo_root,
        check=check,
        capture_output=True,
    )


def _repo_path(context: BuildContext, value: str) -> Path:
    if context.repo_root is None:
        raise RuntimeError("A $show directive requires --repo-root pointing at the source Git repository.")
    path = (context.repo_root / value).resolve()
    try:
        path.relative_to(context.repo_root)
    except ValueError as exc:
        raise RuntimeError(f"Path escapes repository root: {value}") from exc
    return path


def _resolve_git_ref(context: BuildContext, value: str) -> tuple[str, str]:
    alias = _resolve_diff_ref_alias(context, value)
    if alias is not None:
        return alias

    direct = _run_git(context, ["rev-parse", "--verify", f"{value}^{{commit}}"], check=False)
    if direct.returncode == 0:
        resolved = direct.stdout.strip()
        return resolved, value

    title = _resolve_commit_title(context, value)
    if title is None:
        raise RuntimeError(f"Could not resolve Git ref or commit title: {value}")
    return title


def _normalize_commit_title(value: str) -> str:
    text = re.sub(r"\s+", "-", value.strip().lower())
    match = re.match(r"^0*(\d+)([-_ ].*)$", text)
    if match:
        return f"{int(match.group(1)):03d}{match.group(2)}"
    return text


def _resolve_commit_title(context: BuildContext, value: str) -> tuple[str, str] | None:
    log = _run_git(context, ["log", "--format=%H%x09%P%x09%s"])
    matches: list[tuple[str, str, str]] = []
    normalized_matches: list[tuple[str, str, str]] = []
    normalized_value = _normalize_commit_title(value)
    for line in log.stdout.splitlines():
        commit_hash, sep, rest = line.partition("\t")
        if not sep:
            continue
        parents, sep, subject = rest.partition("\t")
        if not sep:
            continue
        if subject == value:
            matches.append((commit_hash, parents, subject))
        elif _normalize_commit_title(subject) == normalized_value:
            normalized_matches.append((commit_hash, parents, subject))
    if not matches:
        matches = normalized_matches
    if len(matches) > 1:
        choices = ", ".join(f"{commit[:7]} {subject}" for commit, _, subject in matches[:8])
        raise RuntimeError(f"Commit title is ambiguous for {value}: {choices}")
    if not matches:
        return None
    commit_hash, _, subject = matches[0]
    return commit_hash, subject


def _resolve_diff_ref_alias(context: BuildContext, value: str) -> tuple[str, str] | None:
    aliases = DIFF_REF_ALIASES.get(value)
    if not aliases:
        return None
    for alias in aliases:
        ref = alias.get("ref")
        if ref:
            direct = _run_git(context, ["rev-parse", "--verify", f"{ref}^{{commit}}"], check=False)
            if direct.returncode == 0:
                return direct.stdout.strip(), value
        title = alias.get("title")
        if not title:
            continue
        resolved = _resolve_commit_title(context, title)
        if resolved is None:
            continue
        commit_hash, subject = resolved
        if alias.get("select") == "parent":
            parent = _run_git(context, ["rev-parse", "--verify", f"{commit_hash}^"], check=False)
            if parent.returncode != 0:
                continue
            return parent.stdout.strip(), value
        return commit_hash, subject
    return None


def _diff_line_class(line: str) -> str:
    if line.startswith("+++") or line.startswith("---"):
        return "diff-file"
    if line.startswith("@@"):
        return "diff-hunk"
    if line.startswith("+"):
        return "diff-add"
    if line.startswith("-"):
        return "diff-del"
    return "diff-context"


def _status_label(status: str) -> str:
    code = status[:1].upper()
    return {
        "A": "Added",
        "M": "Modified",
        "D": "Deleted",
        "R": "Renamed",
        "C": "Copied",
        "T": "Type changed",
        "U": "Unmerged",
    }.get(code, status or "Changed")


def _is_gitkeep_path(path: str) -> bool:
    return Path(path.replace("\\", "/")).name == ".gitkeep"


def _parse_numstat(output: str) -> dict[str, dict[str, str]]:
    stats: dict[str, dict[str, str]] = {}
    for line in output.splitlines():
        parts = line.split("\t")
        if len(parts) < 3:
            continue
        added, deleted, path = parts[0], parts[1], parts[-1]
        if _is_gitkeep_path(path):
            continue
        stats[path] = {"added": added, "deleted": deleted}
    return stats


def _parse_name_status(output: str, stats: dict[str, dict[str, str]]) -> list[dict[str, str]]:
    files: list[dict[str, str]] = []
    for line in output.splitlines():
        parts = line.split("\t")
        if len(parts) < 2:
            continue
        status = parts[0]
        old_path = ""
        path = parts[-1]
        if status.startswith(("R", "C")) and len(parts) >= 3:
            old_path = parts[1]
        if _is_gitkeep_path(path) or (old_path and _is_gitkeep_path(old_path)):
            continue
        stat = stats.get(path, {"added": "", "deleted": ""})
        files.append({
            "path": path,
            "old_path": old_path,
            "status": status,
            "added": stat.get("added", ""),
            "deleted": stat.get("deleted", ""),
        })
    return files


def _filter_gitkeep_diff(diff_text: str) -> str:
    kept: list[str] = []
    current_lines: list[str] = []
    current_is_gitkeep = False
    header_re = re.compile(r"^diff --git a/(.+) b/(.+)$")
    for line in diff_text.splitlines():
        header = header_re.match(line)
        if header:
            if current_lines and not current_is_gitkeep:
                kept.extend(current_lines)
            current_lines = [line]
            current_is_gitkeep = _is_gitkeep_path(header.group(1)) or _is_gitkeep_path(header.group(2))
            continue
        if current_lines:
            current_lines.append(line)
        else:
            kept.append(line)
    if current_lines and not current_is_gitkeep:
        kept.extend(current_lines)
    return "\n".join(kept)


def _split_diff_by_file(diff_text: str) -> dict[str, str]:
    patches: dict[str, str] = {}
    current_path = ""
    current_lines: list[str] = []
    header_re = re.compile(r"^diff --git a/(.+) b/(.+)$")
    for line in diff_text.splitlines():
        header = header_re.match(line)
        if header:
            if current_path:
                patches[current_path] = "\n".join(current_lines)
            current_path = header.group(2)
            current_lines = [line]
            continue
        if current_path:
            current_lines.append(line)
    if current_path:
        patches[current_path] = "\n".join(current_lines)
    return patches


def _write_html_diff_preview(
    context: BuildContext,
    *,
    from_hash: str,
    to_hash: str,
    file_info: dict[str, str],
    diff_slug: str,
) -> str:
    path = file_info.get("path", "")
    if Path(path).suffix.lower() not in {".html", ".htm"}:
        return ""
    source_ref = from_hash if file_info.get("status", "").startswith("D") else to_hash
    source_path = file_info.get("old_path") if file_info.get("status", "").startswith("D") else path
    source_path = source_path or path
    blob = _run_git(context, ["show", f"{source_ref}:{source_path}"], check=False)
    if blob.returncode != 0:
        return ""
    preview_dir = context.artifacts_root / "diff-previews" / diff_slug
    preview_dir.mkdir(parents=True, exist_ok=True)
    preview_name = f"{_slug(path)}.html"
    preview_path = preview_dir / preview_name
    preview_path.write_text(blob.stdout, encoding="utf-8", newline="\n")
    return f"artifacts/diff-previews/{diff_slug}/{preview_name}"


def _added_file_preview(context: BuildContext, *, to_hash: str, file_info: dict[str, str], diff_slug: str) -> dict[str, str]:
    if not file_info.get("status", "").startswith("A"):
        return {"mode": "", "href": "", "text": ""}
    path = file_info.get("path", "")
    ext = Path(path).suffix.lower()
    blob = _run_git_bytes(context, ["show", f"{to_hash}:{path}"], check=False)
    if blob.returncode != 0:
        return {"mode": "", "href": "", "text": ""}

    if ext in {".md", ".markdown"}:
        return {
            "mode": "markdown",
            "href": "",
            "text": blob.stdout.decode("utf-8", errors="replace"),
        }

    preview_dir = context.artifacts_root / "added-files" / diff_slug
    preview_dir.mkdir(parents=True, exist_ok=True)
    if ext in {".html", ".htm"}:
        preview_name = f"{_slug(path)}.html"
        preview_path = preview_dir / preview_name
        preview_path.write_bytes(blob.stdout)
        return {"mode": "html", "href": f"artifacts/added-files/{diff_slug}/{preview_name}", "text": ""}
    if ext in IMAGE_PREVIEW_EXTENSIONS:
        preview_name = f"{_slug(path)}{ext}"
        preview_path = preview_dir / preview_name
        preview_path.write_bytes(blob.stdout)
        return {"mode": "image", "href": f"artifacts/added-files/{diff_slug}/{preview_name}", "text": ""}
    return {
        "mode": "text",
        "href": "",
        "text": blob.stdout.decode("utf-8", errors="replace"),
    }


def _safe_artifact_relative_path(path: str, fallback_ext: str = ".txt") -> Path:
    parts = [part for part in path.replace("\\", "/").split("/") if part and part not in {".", ".."}]
    if not parts:
        return Path(f"preview{fallback_ext}")
    return Path(*parts)


def _write_path_preview_artifact(context: BuildContext, *, path: str, blob: bytes, slug_name: str, ext: str) -> str:
    preview_dir = context.artifacts_root / "shown-paths" / slug_name
    preview_dir.mkdir(parents=True, exist_ok=True)
    relative_path = _safe_artifact_relative_path(path, ext or ".txt")
    preview_path = preview_dir / relative_path
    preview_path.parent.mkdir(parents=True, exist_ok=True)
    preview_path.write_bytes(blob)
    return f"artifacts/shown-paths/{slug_name}/{relative_path.as_posix()}"


def _path_preview_from_bytes(context: BuildContext, *, path: str, data: bytes, preview_slug: str) -> dict[str, str]:
    ext = Path(path).suffix.lower()
    if ext in {".md", ".markdown"}:
        return {
            "path": path,
            "mode": "markdown",
            "href": "",
            "text": data.decode("utf-8", errors="replace"),
        }
    if ext in {".html", ".htm"}:
        return {
            "path": path,
            "mode": "html",
            "href": _write_path_preview_artifact(context, path=path, blob=data, slug_name=preview_slug, ext=".html"),
            "text": "",
        }
    if ext in IMAGE_PREVIEW_EXTENSIONS:
        return {
            "path": path,
            "mode": "image",
            "href": _write_path_preview_artifact(context, path=path, blob=data, slug_name=preview_slug, ext=ext),
            "text": "",
        }
    return {
        "path": path,
        "mode": "text",
        "href": "",
        "text": data.decode("utf-8", errors="replace"),
    }


def _stage_html_sibling_artifacts(context: BuildContext, *, path: str, preview_slug: str, ref_hash: str | None) -> None:
    if Path(path).suffix.lower() not in {".html", ".htm"}:
        return
    parent = Path(path.replace("\\", "/")).parent.as_posix()
    if parent == ".":
        parent = ""

    if ref_hash:
        tree = _run_git(context, ["ls-tree", "-r", "--name-only", ref_hash, "--", parent], check=False)
        if tree.returncode != 0:
            return
        sibling_paths = [
            line.strip()
            for line in tree.stdout.splitlines()
            if line.strip() and Path(line.strip()).parent.as_posix() == (parent or ".")
        ]
        for sibling_path in sibling_paths:
            blob = _run_git_bytes(context, ["show", f"{ref_hash}:{sibling_path}"], check=False)
            if blob.returncode == 0:
                _write_path_preview_artifact(
                    context,
                    path=sibling_path,
                    blob=blob.stdout,
                    slug_name=preview_slug,
                    ext=Path(sibling_path).suffix.lower() or ".txt",
                )
        return

    folder = context.repo_root if not parent else _repo_path(context, parent)
    if folder is None or not folder.is_dir():
        return
    for sibling in sorted(folder.iterdir()):
        if not sibling.is_file():
            continue
        sibling_path = sibling.relative_to(context.repo_root).as_posix()
        _write_path_preview_artifact(
            context,
            path=sibling_path,
            blob=sibling.read_bytes(),
            slug_name=preview_slug,
            ext=sibling.suffix.lower() or ".txt",
        )


def _path_previews(context: BuildContext, *, path: str, ref_hash: str | None) -> list[dict[str, str]]:
    normalized_path = path.replace("\\", "/").strip("/")
    if not normalized_path:
        raise RuntimeError("Missing path for $show path.")
    ref_slug = ref_hash[:7] if ref_hash else "current"

    if ref_hash:
        object_type = _run_git(context, ["cat-file", "-t", f"{ref_hash}:{normalized_path}"], check=False)
        if object_type.returncode != 0 and normalized_path in PATH_ALIASES:
            alias_path = PATH_ALIASES[normalized_path]
            alias_type = _run_git(context, ["cat-file", "-t", f"{ref_hash}:{alias_path}"], check=False)
            if alias_type.returncode == 0:
                normalized_path = alias_path
                object_type = alias_type
        if object_type.returncode != 0:
            raise RuntimeError(f"Could not read {normalized_path} at {ref_hash[:7]}.")
        if object_type.stdout.strip() == "tree":
            tree = _run_git(context, ["ls-tree", "-r", "--name-only", ref_hash, "--", normalized_path])
            paths = [line for line in tree.stdout.splitlines() if line.strip() and Path(line.strip()).name != ".gitkeep"]
        else:
            paths = [normalized_path]
        previews = []
        for item_path in paths:
            preview_slug = f"{ref_slug}--{_slug(normalized_path)}"
            blob = _run_git_bytes(context, ["show", f"{ref_hash}:{item_path}"], check=False)
            if blob.returncode != 0:
                continue
            _stage_html_sibling_artifacts(context, path=item_path, preview_slug=preview_slug, ref_hash=ref_hash)
            previews.append(_path_preview_from_bytes(
                context,
                path=item_path,
                data=blob.stdout,
                preview_slug=preview_slug,
            ))
        return previews

    source = _repo_path(context, normalized_path)
    if not source.exists() and normalized_path in PATH_ALIASES:
        alias_path = PATH_ALIASES[normalized_path]
        alias_source = _repo_path(context, alias_path)
        if alias_source.exists():
            normalized_path = alias_path
            source = alias_source
    if source.is_dir():
        paths = [
            item.relative_to(context.repo_root).as_posix()
            for item in sorted(source.rglob("*"))
            if item.is_file() and item.name != ".gitkeep"
        ]
    elif source.is_file():
        paths = [normalized_path]
    else:
        raise RuntimeError(f"Path is not a file or folder in the current working tree: {normalized_path}")

    previews = []
    for item_path in paths:
        preview_slug = f"{ref_slug}--{_slug(normalized_path)}"
        item = _repo_path(context, item_path)
        _stage_html_sibling_artifacts(context, path=item_path, preview_slug=preview_slug, ref_hash=None)
        previews.append(_path_preview_from_bytes(
            context,
            path=item_path,
            data=item.read_bytes(),
            preview_slug=preview_slug,
        ))
    return previews


def _tree_insert(root: dict[str, Any], file_info: dict[str, str]) -> None:
    parts = [part for part in file_info["path"].replace("\\", "/").split("/") if part]
    node = root
    for folder in parts[:-1]:
        node = node.setdefault("folders", {}).setdefault(folder, {"folders": {}, "files": []})
    node.setdefault("files", []).append({**file_info, "name": parts[-1] if parts else file_info["path"]})


def _render_diff_tree_node(
    name: str,
    node: dict[str, Any],
    depth: int = 0,
    *,
    file_id_attr: str = "data-diff-file-id",
    show_file_status: bool = True,
) -> str:
    folders = node.get("folders", {})
    files = sorted(node.get("files", []), key=lambda item: item["name"].lower())
    folder_html = "".join(
        _render_diff_tree_node(
            folder_name,
            folders[folder_name],
            depth + 1,
            file_id_attr=file_id_attr,
            show_file_status=show_file_status,
        )
        for folder_name in sorted(folders, key=str.lower)
    )
    file_html = "".join(
        f"""
        <button class="diff-tree-file" type="button" style="--depth:{depth + 1}" {file_id_attr}="{html.escape(file_info['patch_id'])}">
          <span class="diff-tree-glyph" aria-hidden="true">-</span>
          {f'<span class="diff-tree-status diff-status-{html.escape(file_info["status"][:1].lower())}">{html.escape(file_info["status"])}</span>' if show_file_status else ''}
          <span class="diff-tree-name">{html.escape(file_info['name'])}</span>
          <span class="diff-tree-counts">{html.escape(file_info.get('counts', f"+{file_info.get('added', '')} -{file_info.get('deleted', '')}"))}</span>
        </button>
        """
        for file_info in files
    )
    if not name:
        return folder_html + file_html
    child_count = len(files) + sum(_count_tree_files(child) for child in folders.values())
    return f"""
      <details class="diff-tree-folder" open>
        <summary style="--depth:{depth}">
          <span class="diff-tree-glyph" aria-hidden="true">v</span>
          <span class="diff-tree-name">{html.escape(name)}</span>
          <span class="diff-tree-counts">{child_count} file{'' if child_count == 1 else 's'}</span>
        </summary>
        {folder_html}
        {file_html}
      </details>
    """


def _count_tree_files(node: dict[str, Any]) -> int:
    return len(node.get("files", [])) + sum(_count_tree_files(child) for child in node.get("folders", {}).values())


def _render_diff_tree(files: list[dict[str, str]]) -> str:
    if not files:
        return '<p class="diff-empty">No changed files.</p>'
    root: dict[str, Any] = {"folders": {}, "files": []}
    modal_files = []
    for index, file_info in enumerate(files):
        patch_id = f"file-{index}"
        modal_files.append({
            "id": patch_id,
            "path": file_info.get("path", ""),
            "oldPath": file_info.get("old_path", ""),
            "status": file_info.get("status", ""),
            "added": file_info.get("added", ""),
            "deleted": file_info.get("deleted", ""),
            "patch": file_info.get("patch", ""),
            "previewHref": file_info.get("preview_href", ""),
            "previewMode": file_info.get("preview_mode", ""),
            "previewText": file_info.get("preview_text", ""),
        })
        _tree_insert(root, {**file_info, "patch_id": patch_id})
    added = sum(1 for item in files if item["status"].startswith("A"))
    modified = sum(1 for item in files if item["status"].startswith("M"))
    deleted = sum(1 for item in files if item["status"].startswith("D"))
    renamed = sum(1 for item in files if item["status"].startswith("R"))
    summary = " · ".join(
        f"{count} {label}"
        for count, label in [
            (len(files), "files"),
            (added, "added"),
            (modified, "modified"),
            (deleted, "deleted"),
            (renamed, "renamed"),
        ]
        if count
    )
    return f"""
      <section class="diff-tree">
        <div class="diff-tree-summary">{html.escape(summary)}</div>
        {_render_diff_tree_node("", root)}
        <script type="application/json" class="diff-file-patches">{_json_for_script(modal_files)}</script>
      </section>
    """


def _render_path_tree(files: list[dict[str, str]]) -> str:
    if not files:
        return '<p class="diff-empty">No files found.</p>'
    root: dict[str, Any] = {"folders": {}, "files": []}
    modal_files = []
    for index, file_info in enumerate(files):
        patch_id = f"path-file-{index}"
        modal_files.append({
            "id": patch_id,
            "path": file_info.get("path", ""),
            "status": "file",
            "previewHref": file_info.get("href", ""),
            "previewMode": file_info.get("mode", ""),
            "previewText": file_info.get("text", ""),
        })
        _tree_insert(root, {
            "path": file_info.get("path", ""),
            "status": "FILE",
            "counts": file_info.get("mode", ""),
            "patch_id": patch_id,
        })
    summary = f"{len(files)} file{'' if len(files) == 1 else 's'}"
    return f"""
      <section class="diff-tree show-path-tree">
        <div class="diff-tree-summary">{html.escape(summary)}</div>
        {_render_diff_tree_node("", root, file_id_attr="data-show-path-file-id", show_file_status=False)}
        <script type="application/json" class="show-path-file-previews">{_json_for_script(modal_files)}</script>
      </section>
    """


def _render_diff_html(
    *,
    from_label: str,
    from_hash: str,
    to_label: str,
    to_hash: str,
    paths: list[str],
    diff_text: str,
    changed_files: list[dict[str, str]],
    artifact_href: str,
) -> str:
    lines = diff_text.splitlines()
    shown = lines[:MAX_INLINE_DIFF_LINES]
    path_label = ", ".join(paths) if paths else "all files"
    meta = f"{from_label} ({from_hash[:7]}) -> {to_label} ({to_hash[:7]})"
    if paths:
        meta = f"{meta} · {path_label}"
    if shown:
        body = "\n".join(
            f'<span class="diff-line {_diff_line_class(line)}">{html.escape(line)}</span>'
            for line in shown
        )
        diff_body = f'<pre class="diff-body">{body}</pre>'
    else:
        diff_body = '<p class="diff-empty">No changes in this diff.</p>'
    truncated = ""
    if len(lines) > len(shown):
        truncated = f'<p class="diff-truncated">Showing first {len(shown)} of {len(lines)} lines.</p>'
    return f"""
<section class="diff-panel">
  <div class="diff-header">
    <div>
      <div class="diff-title">Files impacted</div>
      <div class="diff-meta">{html.escape(meta)}</div>
    </div>
    <a class="diff-link" href="{html.escape(artifact_href)}" target="_blank" rel="noreferrer">Open full diff</a>
  </div>
  {_render_diff_tree(changed_files)}
  <details class="diff-raw">
    <summary>Raw diff preview</summary>
    {diff_body}
    {truncated}
  </details>
</section>
""".strip()


def _render_path_html(*, path: str, ref_label: str, ref_hash: str | None, previews: list[dict[str, str]]) -> str:
    meta = "current working tree" if ref_hash is None else f"{ref_label} ({ref_hash[:7]})"
    return f"""
<section class="show-path-panel">
  <div class="diff-header">
    <div>
      <div class="diff-title">{html.escape(path)}</div>
      <div class="diff-meta">{html.escape(meta)}</div>
    </div>
  </div>
  {_render_path_tree(previews)}
</section>
""".strip()


def _render_directive_error(line: str, exc: Exception, *, source: str, line_number: int) -> str:
    location = f"{source}:{line_number}" if source else f"line {line_number}"
    return f"""
<section class="directive-error">
  <div class="directive-error-title">Walkthrough directive failed</div>
  <div class="directive-error-location">{html.escape(location)}</div>
  <div class="directive-error-command">{html.escape(line)}</div>
  <div class="directive-error-message">{html.escape(str(exc))}</div>
</section>
""".strip()


def _render_show_diff(line: str, context: BuildContext) -> str:
    try:
        parts = shlex.split(line, posix=False)
    except ValueError as exc:
        raise RuntimeError(f"Invalid $show diff syntax: {line}") from exc
    if len(parts) < 4 or parts[0].lower() != "$show" or parts[1].lower() != "diff":
        raise RuntimeError(f"Invalid $show diff syntax: {line}")
    from_value = parts[2].strip("\"'")
    to_value = parts[3].strip("\"'")
    paths: list[str] = []
    if len(parts) > 4:
        if parts[4] != "--":
            raise RuntimeError(f"Use '$show diff FROM TO -- path' for path-limited diffs: {line}")
        paths = [part.strip("\"'") for part in parts[5:]]

    from_hash, from_label = _resolve_git_ref(context, from_value)
    to_hash, to_label = _resolve_git_ref(context, to_value)
    diff_args = ["diff", "--no-ext-diff", "--no-color", from_hash, to_hash]
    name_status_args = ["diff", "--name-status", from_hash, to_hash]
    numstat_args = ["diff", "--numstat", from_hash, to_hash]
    if paths:
        diff_args.extend(["--", *paths])
        name_status_args.extend(["--", *paths])
        numstat_args.extend(["--", *paths])
    diff = _run_git(context, diff_args)
    name_status = _run_git(context, name_status_args)
    numstat = _run_git(context, numstat_args)
    diff_text = _filter_gitkeep_diff(diff.stdout)
    changed_files = _parse_name_status(name_status.stdout, _parse_numstat(numstat.stdout))
    file_patches = _split_diff_by_file(diff_text)
    path_slug = _slug("--".join(paths) if paths else "all")
    diff_slug = f"{from_hash[:7]}--{to_hash[:7]}--{path_slug}"
    for file_info in changed_files:
        file_info["patch"] = file_patches.get(file_info["path"], "")
        added_preview = _added_file_preview(context, to_hash=to_hash, file_info=file_info, diff_slug=diff_slug)
        file_info["preview_mode"] = added_preview["mode"]
        file_info["preview_href"] = added_preview["href"] or _write_html_diff_preview(
            context,
            from_hash=from_hash,
            to_hash=to_hash,
            file_info=file_info,
            diff_slug=diff_slug,
        )
        file_info["preview_text"] = added_preview["text"]
    filename = f"{from_hash[:7]}--{to_hash[:7]}--{path_slug}.diff"
    artifact_dir = context.artifacts_root / "diffs"
    artifact_dir.mkdir(parents=True, exist_ok=True)
    artifact_path = artifact_dir / filename
    artifact_path.write_text(diff_text, encoding="utf-8", newline="\n")
    artifact_href = f"artifacts/diffs/{filename}"
    return _render_diff_html(
        from_label=from_label,
        from_hash=from_hash,
        to_label=to_label,
        to_hash=to_hash,
        paths=paths,
        diff_text=diff_text,
        changed_files=changed_files,
        artifact_href=artifact_href,
    )


def _render_show_path(line: str, context: BuildContext) -> str:
    try:
        parts = shlex.split(line, posix=False)
    except ValueError as exc:
        raise RuntimeError(f"Invalid $show path syntax: {line}") from exc
    if len(parts) not in {3, 4} or parts[0].lower() != "$show" or parts[1].lower() != "path":
        raise RuntimeError(f"Invalid $show path syntax: {line}")

    path = parts[2].strip("\"'")
    ref_hash: str | None = None
    ref_label = "current"
    if len(parts) == 4:
        ref_hash, ref_label = _resolve_git_ref(context, parts[3].strip("\"'"))
    previews = _path_previews(context, path=path, ref_hash=ref_hash)
    return _render_path_html(path=path, ref_label=ref_label, ref_hash=ref_hash, previews=previews)


def _process_directives(markdown: str, context: BuildContext, *, source: str = "") -> str:
    output: list[str] = []
    in_code = False
    for line_number, line in enumerate(markdown.replace("\r\n", "\n").split("\n"), start=1):
        if line.startswith("```"):
            in_code = not in_code
            output.append(line)
            continue
        if not in_code and SHOW_DIFF_RE.match(line):
            try:
                html_fragment = _render_show_diff(line, context)
            except Exception as exc:
                html_fragment = _render_directive_error(line, exc, source=source, line_number=line_number)
                location = f"{source}:{line_number}" if source else f"line {line_number}"
                print(f"directive failed at {location}: {line}: {type(exc).__name__}: {exc}", flush=True)
            output.append(context.add_html_partial(html_fragment))
            continue
        if not in_code and SHOW_PATH_RE.match(line):
            try:
                html_fragment = _render_show_path(line, context)
            except Exception as exc:
                html_fragment = _render_directive_error(line, exc, source=source, line_number=line_number)
                location = f"{source}:{line_number}" if source else f"line {line_number}"
                print(f"directive failed at {location}: {line}: {type(exc).__name__}: {exc}", flush=True)
            output.append(context.add_html_partial(html_fragment))
            continue
        output.append(line)
    return "\n".join(output)


def _hydrate_step(raw_step: dict[str, Any], context: BuildContext) -> dict[str, Any]:
    step = dict(raw_step)
    rel_file = str(step.get("file") or "")
    if rel_file:
        step_path = (ROOT / rel_file).resolve()
        try:
            step_path.relative_to(ROOT)
        except ValueError:
            raise RuntimeError(f"Step path escapes walkthrough folder: {rel_file}")
        markdown = _strip_frontmatter(_read_text(step_path)) if step_path.is_file() else f"# Missing step\n\n{rel_file}"
        source = rel_file
    else:
        markdown = str(step.get("markdown") or "")
        source = str(step.get("id") or "")
    step["markdown"] = _process_directives(markdown, context, source=source)
    return step


def _hydrate_nav_node(
    raw_node: dict[str, Any],
    flat_steps: list[dict[str, Any]],
    context: BuildContext,
    parent_title: str = "",
) -> dict[str, Any]:
    node = dict(raw_node)
    children = node.pop("children", None)
    child_steps = node.pop("steps", None)
    nested = children if isinstance(children, list) else child_steps
    if isinstance(nested, list):
        title = str(node.get("title") or node.get("label") or parent_title)
        hydrated_children = []
        for raw_child in nested:
            if not isinstance(raw_child, dict):
                continue
            child = _hydrate_nav_node(raw_child, flat_steps, context, title)
            hydrated_children.append(child)
        node["children"] = hydrated_children
        return node
    step = _hydrate_step(node, context)
    if parent_title:
        step["groupTitle"] = parent_title
    flat_steps.append(step)
    return step


def _load_walkthrough(context: BuildContext) -> dict[str, Any]:
    context.reset_partials()
    manifest_path = ROOT / "walkthrough.json"
    manifest = json.loads(_read_text(manifest_path))
    if context.repo_root is not None:
        manifest["repoRoot"] = str(context.repo_root)
    steps: list[dict[str, Any]] = []
    raw_sections = manifest.get("sections")
    if isinstance(raw_sections, list):
        sections = [
            _hydrate_nav_node(raw_section, steps, context)
            for raw_section in raw_sections
            if isinstance(raw_section, dict)
        ]
    else:
        sections = [{
            "id": "steps",
            "title": "Steps",
            "children": [
                _hydrate_nav_node(raw_step, steps, context)
                for raw_step in manifest.get("steps", [])
                if isinstance(raw_step, dict)
            ],
        }]
    manifest["sections"] = sections
    manifest["steps"] = steps
    manifest["htmlPartials"] = context.html_partials
    toc_path = ROOT / str(manifest.get("toc") or "toc.md")
    manifest["tocMarkdown"] = _read_text(toc_path) if toc_path.is_file() else ""
    return manifest


def _html_template(data: dict[str, Any]) -> str:
    title = str(data.get("title") or "MDE Walkthrough")
    payload = _json_for_script(data)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{title}</title>
  <style>
    :root {{
      --bg: #f6f7f9;
      --panel: #fff;
      --ink: #172033;
      --muted: #667085;
      --line: #d9dee8;
      --accent: #3657d6;
      --accent-soft: #eef2ff;
      --side: #101828;
      --side2: #1d2939;
    }}
    * {{ box-sizing: border-box; }}
    body {{
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--ink);
    }}
    .shell {{ display: grid; grid-template-columns: 320px minmax(0, 1fr); min-height: 100vh; }}
    aside {{
      position: sticky;
      top: 0;
      height: 100vh;
      overflow: auto;
      background: var(--side);
      color: #f9fafb;
      padding: 22px 18px;
      border-right: 1px solid #26344d;
    }}
    .brand {{ margin-bottom: 18px; }}
    .brand h1 {{ font-size: 20px; line-height: 1.2; margin: 0 0 6px; }}
    .brand p {{ margin: 0; color: #cbd5e1; font-size: 13px; }}
    .step-list {{ display: grid; gap: 4px; }}
    .step-section {{
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
      margin: 8px 0 3px;
      padding: 5px 6px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: #98a2b3;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: .06em;
      text-align: left;
      text-transform: uppercase;
      cursor: pointer;
    }}
    .step-section:hover {{ background: var(--side2); color: #e5e7eb; }}
    .step-section-chevron {{ width: 12px; color: #cbd5e1; font-size: 10px; text-align: center; }}
    .step-group {{ display: grid; gap: 2px; margin-bottom: 4px; }}
    .step-group.collapsed {{ display: none; }}
    .step-group .step-group {{ margin-left: 10px; padding-left: 8px; border-left: 1px solid #344054; }}
    .step-link {{
      display: grid;
      grid-template-columns: 26px minmax(0, 1fr);
      gap: 6px;
      width: 100%;
      padding: 6px 8px;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: #e5e7eb;
      text-align: left;
      cursor: pointer;
    }}
    .step-link:hover, .step-link.active {{ background: var(--side2); border-color: #344054; }}
    .step-number {{ color: #98a2b3; font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }}
    .step-title {{ display: block; overflow-wrap: anywhere; font-size: 13px; font-weight: 650; line-height: 1.2; }}
    main {{ padding: 28px; max-width: 1180px; width: 100%; }}
    .hero, .content {{
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 24px;
      margin-bottom: 22px;
      box-shadow: 0 8px 24px rgba(16, 24, 40, .04);
    }}
    .hero-top {{ display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; }}
    .hero h2 {{ font-size: 30px; line-height: 1.15; margin: 0; }}
    .nav-actions {{ display: flex; gap: 8px; align-items: center; flex: 0 0 auto; }}
    .step-counter {{ color: var(--muted); font: 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: nowrap; }}
    .nav-actions button {{
      min-height: 34px;
      padding: 7px 12px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: #fff;
      color: var(--ink);
      cursor: pointer;
    }}
    .nav-actions button.primary {{ background: var(--accent); border-color: var(--accent); color: #fff; }}
    .nav-actions button:disabled {{ cursor: default; opacity: .45; }}
    .content h1, .content h2 {{ margin-top: 0; font-size: 26px; }}
    .content h3 {{ margin-top: 26px; font-size: 18px; }}
    .content p, .content li {{ line-height: 1.6; }}
    .content code {{ background: #f2f4f7; border: 1px solid #eaecf0; padding: 1px 5px; border-radius: 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .92em; }}
    .concept-strip {{ display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 18px; }}
    .concept-chip {{ display: inline-flex; align-items: center; min-height: 26px; padding: 4px 9px; border: 1px solid #cdd7ea; border-radius: 6px; background: #f7f9fc; color: #344054; font-size: 12px; font-weight: 650; line-height: 1.2; }}
    .content pre {{ background: #111827; color: #e5e7eb; border-radius: 8px; padding: 14px 16px; overflow: auto; }}
    .content pre code {{ background: transparent; border: 0; color: inherit; padding: 0; }}
    .mermaid {{ margin: 16px 0; padding: 14px; border: 1px solid var(--line); border-radius: 8px; background: #fff; overflow: auto; }}
    .mermaid svg {{ max-width: 100%; height: auto; }}
    .diagram-error {{ margin: 14px 0; padding: 12px 14px; border: 1px solid #fecdd3; border-radius: 8px; background: #fff1f3; color: #7a271a; font-size: 13px; }}
    .input-code-block {{ position: relative; margin: 14px 0; }}
    .input-code-block pre {{ margin: 0; padding-right: 86px; }}
    .copy-input-button {{ position: absolute; top: 8px; right: 8px; min-height: 28px; padding: 4px 9px; border: 1px solid #475467; border-radius: 7px; background: #f8fafc; color: #172033; font-size: 12px; font-weight: 750; cursor: pointer; }}
    .copy-input-button:hover {{ background: #e0e7ff; border-color: #9bb4d4; }}
    .copy-input-button.copied {{ background: #dcfce7; border-color: #86efac; color: #166534; }}
    .content blockquote {{ border-left: 4px solid var(--accent); background: var(--accent-soft); padding: 12px 14px; border-radius: 8px; margin: 16px 0; }}
    .content img {{ display: block; max-width: 100%; max-height: 620px; object-fit: contain; margin: 14px 0; border: 1px solid var(--line); border-radius: 8px; background: #f8fafc; }}
    .content table {{ width: 100%; border-collapse: collapse; margin: 12px 0; }}
    .content th, .content td {{ border-bottom: 1px solid var(--line); padding: 10px; text-align: left; vertical-align: top; }}
    .content th {{ color: var(--muted); font-size: 13px; }}
    .next-step-footer {{ margin-top: 28px; padding-top: 18px; border-top: 1px solid var(--line); }}
    .next-step-button {{
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      width: 100%;
      min-height: 54px;
      padding: 12px 14px;
      border: 1px solid #c7d2e5;
      border-radius: 8px;
      background: #f8fafc;
      color: var(--ink);
      text-align: left;
      cursor: pointer;
    }}
    .next-step-button:hover {{ border-color: #9bb4d4; background: #eef3ff; }}
    .next-step-label {{ display: block; color: var(--muted); font-size: 12px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; }}
    .next-step-title {{ display: block; margin-top: 2px; font-size: 15px; font-weight: 750; overflow-wrap: anywhere; }}
    .next-step-arrow {{ color: var(--accent); font-size: 20px; line-height: 1; }}
    .page-tabs {{ margin: 18px 0; border: 1px solid var(--line); border-radius: 8px; background: #fff; overflow: hidden; }}
    .page-tab-list {{ display: flex; flex-wrap: wrap; gap: 4px; padding: 8px; border-bottom: 1px solid var(--line); background: #f7f9fc; }}
    .page-tab-button {{ min-height: 32px; padding: 6px 10px; border: 1px solid transparent; border-radius: 7px; background: transparent; color: #344054; font-size: 13px; font-weight: 650; cursor: pointer; }}
    .page-tab-button:hover {{ background: #eef3ff; }}
    .page-tab-button.active {{ border-color: #9bb4d4; background: #fff; color: var(--accent); }}
    .page-tab-panel {{ padding: 16px; }}
    .page-tab-panel[hidden] {{ display: none; }}
    .page-tab-panel > :first-child {{ margin-top: 0; }}
    .page-tab-panel > :last-child {{ margin-bottom: 0; }}
    .diff-panel {{ margin: 14px 0; border: 1px solid #cfd7e6; border-radius: 8px; background: #fff; overflow: hidden; }}
    .diff-header {{ display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding: 12px 14px; border-bottom: 1px solid #d9dee8; background: #f7f9fc; }}
    .diff-title {{ color: #172033; font-size: 13px; font-weight: 800; }}
    .diff-meta {{ margin-top: 2px; color: #667085; font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow-wrap: anywhere; }}
    .diff-link {{ color: var(--accent); font-size: 13px; font-weight: 650; text-decoration: none; white-space: nowrap; }}
    .diff-tree {{ padding: 10px 0; background: #fff; }}
    .diff-tree-summary {{ padding: 0 14px 9px; color: #667085; font-size: 12px; font-weight: 700; }}
    .diff-tree-folder summary, .diff-tree-file {{ display: grid; align-items: center; gap: 8px; width: 100%; min-height: 30px; padding: 4px 14px 4px calc(14px + (var(--depth, 0) * 18px)); border: 0; border-top: 1px solid #eef1f6; background: transparent; color: inherit; text-align: left; font-size: 13px; }}
    .diff-tree-folder summary {{ grid-template-columns: 16px minmax(0, 1fr) auto; }}
    .diff-tree-file {{ grid-template-columns: 16px 54px minmax(0, 1fr) auto; cursor: pointer; }}
    .show-path-tree .diff-tree-file {{ grid-template-columns: 16px minmax(0, 1fr) auto; }}
    .diff-tree-file:hover {{ background: #f7f9fc; }}
    .diff-tree-folder summary {{ cursor: pointer; list-style: none; color: #344054; font-weight: 750; }}
    .diff-tree-folder summary::-webkit-details-marker {{ display: none; }}
    .diff-tree-folder:not([open]) > summary .diff-tree-glyph {{ transform: rotate(-90deg); }}
    .diff-tree-glyph {{ color: #98a2b3; font: 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; transition: transform .12s ease; }}
    .diff-tree-name {{ min-width: 0; overflow-wrap: anywhere; white-space: normal; }}
    .diff-tree-counts {{ color: #667085; font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: nowrap; }}
    .diff-tree-status {{ display: inline-flex; align-items: center; justify-content: center; min-width: 34px; height: 20px; border-radius: 999px; font: 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 800; }}
    .diff-status-a {{ background: #dcfce7; color: #166534; }}
    .diff-status-m {{ background: #dbeafe; color: #1d4ed8; }}
    .diff-status-d {{ background: #fee2e2; color: #991b1b; }}
    .diff-status-r, .diff-status-c {{ background: #fef3c7; color: #92400e; }}
    .diff-raw {{ border-top: 1px solid #d9dee8; }}
    .diff-raw summary {{ padding: 10px 14px; background: #f7f9fc; color: #344054; font-size: 13px; font-weight: 750; cursor: pointer; }}
    .content .diff-body {{ margin: 0; border-radius: 0; background: #0b1020; color: #d6deeb; font-size: 12px; line-height: 1.45; }}
    .diff-line {{ display: block; min-height: 17px; white-space: pre; }}
    .diff-file {{ color: #93c5fd; font-weight: 700; }}
    .diff-hunk {{ color: #c4b5fd; }}
    .diff-add {{ color: #bbf7d0; background: rgba(22, 101, 52, .28); }}
    .diff-del {{ color: #fecaca; background: rgba(153, 27, 27, .28); }}
    .diff-empty, .diff-truncated {{ margin: 0; padding: 12px 14px; color: #667085; font-size: 13px; }}
    .directive-error {{ margin: 14px 0; padding: 12px 14px; border: 1px solid #fecdd3; border-radius: 8px; background: #fff1f3; color: #7a271a; }}
    .directive-error-title {{ font-size: 13px; font-weight: 800; }}
    .directive-error-location {{ margin-top: 6px; font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: #7a271a; overflow-wrap: anywhere; }}
    .directive-error-command {{ margin-top: 6px; font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow-wrap: anywhere; }}
    .directive-error-message {{ margin-top: 6px; color: #b42318; font-size: 13px; }}
    .diff-modal {{ position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 22px; background: rgba(15, 23, 42, .62); }}
    .diff-modal[hidden] {{ display: none; }}
    .diff-modal-dialog {{ display: grid; grid-template-rows: auto minmax(0, 1fr); width: min(1120px, 96vw); max-height: 88vh; border: 1px solid #344054; border-radius: 8px; background: #fff; box-shadow: 0 24px 80px rgba(15, 23, 42, .35); overflow: hidden; }}
    .diff-modal-header {{ display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 12px 14px; border-bottom: 1px solid var(--line); background: #f7f9fc; }}
    .diff-modal-title {{ margin: 0; color: var(--ink); font-size: 15px; line-height: 1.35; overflow-wrap: anywhere; }}
    .diff-modal-meta {{ margin-top: 3px; color: var(--muted); font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }}
    .diff-modal-close {{ width: 34px; height: 34px; border: 1px solid var(--line); border-radius: 7px; background: #fff; color: var(--ink); cursor: pointer; font-size: 18px; line-height: 1; }}
    .diff-modal-close:hover {{ background: #eef3ff; }}
    .diff-modal-body {{ min-height: 0; overflow: auto; background: #0b1020; }}
    .diff-modal-body .diff-body {{ margin: 0; border-radius: 0; }}
    .diff-html-preview {{ display: grid; grid-template-rows: auto minmax(420px, 62vh) auto; min-height: 0; background: #fff; color: var(--ink); }}
    .diff-html-preview-bar {{ display: flex; justify-content: space-between; gap: 12px; align-items: center; padding: 9px 12px; border-bottom: 1px solid var(--line); background: #f7f9fc; color: var(--muted); font-size: 12px; }}
    .diff-html-preview-bar a {{ color: var(--accent); font-weight: 700; text-decoration: none; }}
    .diff-html-preview-frame {{ width: 100%; height: 100%; border: 0; background: #fff; }}
    .diff-html-preview-diff {{ border-top: 1px solid var(--line); background: #0b1020; }}
    .diff-html-preview-diff summary {{ padding: 10px 12px; background: #f7f9fc; color: #344054; font-size: 13px; font-weight: 750; cursor: pointer; }}
    .diff-added-file {{ min-height: 100%; background: #fff; color: var(--ink); }}
    .diff-added-file-bar {{ display: flex; justify-content: space-between; gap: 12px; align-items: center; padding: 9px 12px; border-bottom: 1px solid var(--line); background: #f7f9fc; color: var(--muted); font-size: 12px; }}
    .diff-added-file-bar a {{ color: var(--accent); font-weight: 700; text-decoration: none; }}
    .diff-added-html {{ display: grid; grid-template-rows: auto minmax(520px, 72vh); min-height: 0; }}
    .diff-added-html iframe {{ width: 100%; height: 100%; border: 0; background: #fff; }}
    .diff-added-image {{ display: grid; place-items: start center; padding: 18px; background: #f8fafc; }}
    .diff-added-image img {{ max-width: 100%; height: auto; border: 1px solid var(--line); border-radius: 8px; background: #fff; }}
    .diff-added-markdown {{ padding: 22px; }}
    .diff-added-text {{ margin: 0; border-radius: 0; background: #0b1020; color: #d6deeb; min-height: 100%; }}
    .show-path-panel {{ margin: 18px 0; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #fff; }}
    .show-path-preview > .diff-added-file {{ min-height: 0; }}
    .diff-smart-body {{ padding: 12px; background: #0b1020; color: #d6deeb; font-size: 12px; line-height: 1.45; }}
    .diff-smart-lines {{ margin: 0; border-radius: 0; background: transparent; color: inherit; padding: 0; }}
    .diff-change-block {{ margin: 10px 0; border: 1px solid rgba(148, 163, 184, .28); border-radius: 8px; overflow: hidden; }}
    .diff-change-title {{ padding: 6px 9px; font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 800; }}
    .diff-change-content {{ margin: 0; border-radius: 0; background: rgba(15, 23, 42, .68); color: #e5e7eb; padding: 9px 11px; }}
    .diff-change-add {{ border-color: rgba(34, 197, 94, .38); }}
    .diff-change-add .diff-change-title {{ background: rgba(22, 101, 52, .42); color: #bbf7d0; }}
    .diff-change-del {{ border-color: rgba(248, 113, 113, .38); }}
    .diff-change-del .diff-change-title {{ background: rgba(153, 27, 27, .42); color: #fecaca; }}
    .error {{ color: #b42318; background: #fff1f3; border: 1px solid #fecdd3; padding: 12px; border-radius: 8px; }}
    @media (max-width: 900px) {{
      .shell {{ grid-template-columns: 1fr; }}
      aside {{ position: static; height: auto; }}
      main {{ padding: 16px; }}
      .hero-top {{ flex-direction: column; }}
      .nav-actions {{ width: 100%; }}
      .nav-actions button {{ flex: 1; }}
    }}
  </style>
</head>
<body>
  <div class="shell">
    <aside>
      <div class="brand">
        <h1>MDE Walkthrough</h1>
        <p>Generated static method simulator</p>
      </div>
      <nav id="steps" class="step-list"></nav>
    </aside>
    <main>
      <section class="hero">
        <div class="hero-top">
          <div>
            <h2 id="step-heading">{title}</h2>
          </div>
          <div class="nav-actions">
            <button id="prev-step" type="button">Previous</button>
            <span id="step-counter" class="step-counter"></span>
            <button id="next-step" class="primary" type="button">Next</button>
          </div>
        </div>
      </section>
      <section class="content">
        <article id="content"></article>
      </section>
    </main>
  </div>
  <div id="diff-modal" class="diff-modal" hidden>
    <div class="diff-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="diff-modal-title">
      <div class="diff-modal-header">
        <div>
          <h3 id="diff-modal-title" class="diff-modal-title"></h3>
          <div id="diff-modal-meta" class="diff-modal-meta"></div>
        </div>
        <button id="diff-modal-close" class="diff-modal-close" type="button" aria-label="Close diff">x</button>
      </div>
      <div id="diff-modal-body" class="diff-modal-body"></div>
    </div>
  </div>
  <script src="artifacts/vendor/mermaid.min.js"></script>
  <script id="walkthrough-data" type="application/json">{payload}</script>
  <script>
    const data = JSON.parse(document.getElementById('walkthrough-data').textContent);
    const steps = Array.isArray(data.steps) ? data.steps : [];
    const sections = Array.isArray(data.sections) ? data.sections : [];
    const htmlPartials = data.htmlPartials || {{}};
    const NAV_GROUP_COLLAPSE_KEY = 'mde-walkthrough:collapsed-groups';
    const PAGE_TAB_ROTATION_STOPPED_KEY = 'mde-walkthrough:page-tab-rotation-stopped';
    const pageTabRotationTimers = new Set();
    const stepsEl = document.getElementById('steps');
    const contentEl = document.getElementById('content');
    const headingEl = document.getElementById('step-heading');
    const prevEl = document.getElementById('prev-step');
    const nextEl = document.getElementById('next-step');
    const stepCounterEl = document.getElementById('step-counter');
    const diffModalEl = document.getElementById('diff-modal');
    const diffModalTitleEl = document.getElementById('diff-modal-title');
    const diffModalMetaEl = document.getElementById('diff-modal-meta');
    const diffModalBodyEl = document.getElementById('diff-modal-body');
    const diffModalCloseEl = document.getElementById('diff-modal-close');

    const escapeHtml = (s) => String(s || '').replace(/[&<>"']/g, c => ({{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}}[c]));
    const slug = (s) => String(s || '').toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const isExternal = (url) => /^[a-z][a-z0-9+.-]*:|^#|^\\/\\//i.test(url);
    const isPageTabRotationStopped = () => {{
      try {{
        return sessionStorage.getItem(PAGE_TAB_ROTATION_STOPPED_KEY) === 'true';
      }} catch (_) {{
        return false;
      }}
    }};
    const clearPageTabRotationTimers = () => {{
      pageTabRotationTimers.forEach((timer) => window.clearInterval(timer));
      pageTabRotationTimers.clear();
    }};
    const stopPageTabRotation = () => {{
      try {{
        sessionStorage.setItem(PAGE_TAB_ROTATION_STOPPED_KEY, 'true');
      }} catch (_) {{}}
      clearPageTabRotationTimers();
    }};
    const resolveAsset = (basePath, url) => isExternal(url) ? url : new URL(url, new URL(basePath || '.', location.href)).href;
    const MERMAID_DIAGRAM_PREFIXES = [
      'graph ', 'graph\\n',
      'flowchart ', 'flowchart\\n',
      'sequenceDiagram',
      'classDiagram',
      'stateDiagram-v2', 'stateDiagram',
      'erDiagram',
      'journey',
      'gantt',
      'pie',
      'gitGraph', 'gitgraph',
      'requirementDiagram',
      'mindmap',
      'timeline',
      'quadrantChart',
      'xychart-beta',
      'block-beta',
      'architecture-beta',
      'C4Context', 'C4Container', 'C4Component', 'C4Dynamic', 'C4Deployment',
      'sankey-beta',
      'packet-beta',
    ];
    const fileToStep = new Map();
    steps.forEach((step) => {{
      if (step.file && !fileToStep.has(step.file)) fileToStep.set(step.file, step.id);
    }});

    function inline(text, basePath = '') {{
      let out = escapeHtml(text);
      out = out.replace(/!\\[([^\\]]*)\\]\\(([^)]+)\\)/g, (_, alt, src) => `<img src="${{escapeHtml(resolveAsset(basePath, src))}}" alt="${{escapeHtml(alt)}}">`);
      out = out.replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, (_, label, href) => {{
        const resolved = resolveAsset(basePath, href);
        const cleanHref = href.split('#')[0].split('?')[0];
        const stepId = fileToStep.get(cleanHref);
        const attrs = stepId ? ` href="#${{encodeURIComponent(stepId)}}" data-step-id="${{escapeHtml(stepId)}}"` : ` href="${{escapeHtml(resolved)}}"`;
        return `<a${{attrs}}>${{label}}</a>`;
      }});
      out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
      out = out.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
      return out;
    }}

    function looksLikeMermaid(text, lang = '') {{
      if (String(lang || '').toLowerCase() === 'mermaid') return true;
      let candidate = String(text || '').trim();
      if (!candidate) return false;
      if (candidate.startsWith('%%{{')) {{
        const directiveEnd = candidate.indexOf('}}%%');
        if (directiveEnd !== -1) {{
          candidate = candidate.slice(directiveEnd + 3).trimStart();
        }}
      }}
      return MERMAID_DIAGRAM_PREFIXES.some((prefix) => candidate.startsWith(prefix));
    }}

    function renderMermaid(root) {{
      if (!window.mermaid || !root) return;
      try {{
        if (!window.__mdeWalkthroughMermaidReady) {{
          mermaid.initialize({{ startOnLoad: false, securityLevel: 'loose' }});
          window.__mdeWalkthroughMermaidReady = true;
        }}
        const nodes = Array.from(root.querySelectorAll('.mermaid')).filter((node) => !node.dataset.processed);
        if (nodes.length) mermaid.run({{ nodes }});
      }} catch (err) {{
        console.warn('Mermaid render failed', err);
      }}
    }}

    function renderTable(lines, basePath) {{
      const cells = (line) => line.trim().replace(/^\\|/, '').replace(/\\|$/, '').split('|').map((cell) => cell.trim());
      const head = cells(lines[0]);
      const rows = lines.slice(2).map(cells);
      return `<table><thead><tr>${{head.map((cell) => `<th>${{inline(cell, basePath)}}</th>`).join('')}}</tr></thead><tbody>${{rows.map((row) => `<tr>${{row.map((cell) => `<td>${{inline(cell, basePath)}}</td>`).join('')}}</tr>`).join('')}}</tbody></table>`;
    }}

    function diffLineClass(line) {{
      if (line.startsWith('+++') || line.startsWith('---')) return 'diff-file';
      if (line.startsWith('@@')) return 'diff-hunk';
      if (line.startsWith('+')) return 'diff-add';
      if (line.startsWith('-')) return 'diff-del';
      return 'diff-context';
    }}

    function renderDiffPatch(patch) {{
      const lines = String(patch || '').replace(/\\r\\n/g, '\\n').split('\\n');
      if (!String(patch || '').trim()) return '<p class="diff-empty">No patch available for this file.</p>';
      const out = [];
      let plain = [];
      let change = null;
      const flushPlain = () => {{
        if (!plain.length) return;
        out.push(`<pre class="diff-smart-lines">${{plain.map((line) => `<span class="diff-line ${{diffLineClass(line)}}">${{escapeHtml(line)}}</span>`).join('\\n')}}</pre>`);
        plain = [];
      }};
      const flushChange = () => {{
        if (!change || !change.lines.length) return;
        const title = `${{change.type === 'add' ? 'Added' : 'Removed'}} ${{change.lines.length}} line${{change.lines.length === 1 ? '' : 's'}}`;
        out.push(`
          <section class="diff-change-block diff-change-${{change.type}}">
            <div class="diff-change-title">${{title}}</div>
            <pre class="diff-change-content">${{escapeHtml(change.lines.join('\\n'))}}</pre>
          </section>
        `);
        change = null;
      }};
      for (const line of lines) {{
        const isFileHeader = line.startsWith('+++') || line.startsWith('---');
        const isAdd = line.startsWith('+') && !isFileHeader;
        const isDel = line.startsWith('-') && !isFileHeader;
        if (isAdd || isDel) {{
          const type = isAdd ? 'add' : 'del';
          flushPlain();
          if (!change || change.type !== type) {{
            flushChange();
            change = {{ type, lines: [] }};
          }}
          change.lines.push(line.slice(1));
          continue;
        }}
        flushChange();
        plain.push(line);
      }}
      flushChange();
      flushPlain();
      return `<div class="diff-smart-body">${{out.join('')}}</div>`;
    }}

    function closeDiffModal() {{
      diffModalEl.hidden = true;
      diffModalBodyEl.innerHTML = '';
    }}

    function renderAddedFilePreview(fileInfo) {{
      const mode = fileInfo.previewMode || '';
      const href = escapeHtml(fileInfo.previewHref || '');
      const title = escapeHtml(fileInfo.path || 'Added file');
      const labelPrefix = String(fileInfo.status || '').startsWith('A') ? 'Added ' : '';
      if (mode === 'markdown') {{
        return `<article class="diff-added-file diff-added-markdown">${{renderWalkthroughMarkdown(fileInfo.previewText || '', fileInfo.path || '')}}</article>`;
      }}
      if (mode === 'html' && href) {{
        return `
          <div class="diff-added-file diff-added-html">
            <div class="diff-added-file-bar">
              <span>${{labelPrefix}}HTML file</span>
              <a href="${{href}}" target="_blank" rel="noreferrer">Open file</a>
            </div>
            <iframe src="${{href}}" title="${{title}}"></iframe>
          </div>
        `;
      }}
      if (mode === 'image' && href) {{
        return `
          <div class="diff-added-file">
            <div class="diff-added-file-bar">
              <span>${{labelPrefix}}image file</span>
              <a href="${{href}}" target="_blank" rel="noreferrer">Open file</a>
            </div>
            <div class="diff-added-image"><img src="${{href}}" alt="${{title}}"></div>
          </div>
        `;
      }}
      if (mode === 'text') {{
        return `<pre class="diff-added-file diff-added-text"><code>${{escapeHtml(fileInfo.previewText || '')}}</code></pre>`;
      }}
      return '';
    }}

    function openDiffModal(fileInfo) {{
      diffModalTitleEl.textContent = fileInfo.path || 'File diff';
      const counts = `${{fileInfo.status || 'changed'}}  +${{fileInfo.added || '0'}} -${{fileInfo.deleted || '0'}}`;
      diffModalMetaEl.textContent = fileInfo.oldPath ? `${{counts}}  renamed from ${{fileInfo.oldPath}}` : counts;
      const addedPreview = (fileInfo.status || '').startsWith('A') ? renderAddedFilePreview(fileInfo) : '';
      if (addedPreview) {{
        diffModalBodyEl.innerHTML = addedPreview;
        renderMermaid(diffModalBodyEl);
        diffModalEl.hidden = false;
        diffModalCloseEl.focus();
        return;
      }}
      const patchHtml = renderDiffPatch(fileInfo.patch || '');
      if (fileInfo.previewHref) {{
        const previewHref = escapeHtml(fileInfo.previewHref);
        diffModalBodyEl.innerHTML = `
          <div class="diff-html-preview">
            <div class="diff-html-preview-bar">
              <span>Rendered HTML preview</span>
              <a href="${{previewHref}}" target="_blank" rel="noreferrer">Open preview</a>
            </div>
            <iframe class="diff-html-preview-frame" src="${{previewHref}}" title="${{escapeHtml(fileInfo.path || 'HTML preview')}}"></iframe>
            <details class="diff-html-preview-diff">
              <summary>Patch details</summary>
              ${{patchHtml}}
            </details>
          </div>
        `;
      }} else {{
        diffModalBodyEl.innerHTML = patchHtml;
      }}
      diffModalEl.hidden = false;
      diffModalCloseEl.focus();
    }}

    function openPathModal(fileInfo) {{
      diffModalTitleEl.textContent = fileInfo.path || 'Repository file';
      diffModalMetaEl.textContent = fileInfo.previewMode || 'file';
      diffModalBodyEl.innerHTML = renderAddedFilePreview(fileInfo) || '<p class="diff-empty">No preview available for this file.</p>';
      renderMermaid(diffModalBodyEl);
      diffModalEl.hidden = false;
      diffModalCloseEl.focus();
    }}

    function initDiffFilePopups(root) {{
      root.querySelectorAll('.diff-panel').forEach((panel) => {{
        const source = panel.querySelector('.diff-file-patches');
        let files = [];
        try {{
          files = JSON.parse(source?.textContent || '[]');
        }} catch (_) {{
          files = [];
        }}
        const fileMap = new Map(files.map((file) => [file.id, file]));
        panel.querySelectorAll('[data-diff-file-id]').forEach((button) => {{
          button.addEventListener('click', () => {{
            const fileInfo = fileMap.get(button.dataset.diffFileId || '');
            if (fileInfo) openDiffModal(fileInfo);
          }});
        }});
      }});
    }}

    function initShowPathPreviews(root) {{
      root.querySelectorAll('[data-show-path-preview]').forEach((previewEl) => {{
        if (previewEl.dataset.rendered === 'true') return;
        const source = previewEl.querySelector('script[type="application/json"]');
        let fileInfo = null;
        try {{
          fileInfo = JSON.parse(source?.textContent || 'null');
        }} catch (_) {{
          fileInfo = null;
        }}
        if (!fileInfo) return;
        previewEl.innerHTML = renderAddedFilePreview(fileInfo) || '<p class="diff-empty">No preview available for this file.</p>';
        previewEl.dataset.rendered = 'true';
        renderMermaid(previewEl);
      }});
    }}

    function initShowPathFilePopups(root) {{
      root.querySelectorAll('.show-path-panel').forEach((panel) => {{
        if (panel.dataset.pathPopupsReady === 'true') return;
        const source = panel.querySelector('.show-path-file-previews');
        let files = [];
        try {{
          files = JSON.parse(source?.textContent || '[]');
        }} catch (_) {{
          files = [];
        }}
        const fileMap = new Map(files.map((file) => [file.id, file]));
        panel.querySelectorAll('[data-show-path-file-id]').forEach((button) => {{
          button.addEventListener('click', () => {{
            const fileInfo = fileMap.get(button.dataset.showPathFileId || '');
            if (fileInfo) openPathModal(fileInfo);
          }});
        }});
        panel.dataset.pathPopupsReady = 'true';
      }});
    }}

    async function copyText(text) {{
      if (navigator.clipboard && window.isSecureContext) {{
        await navigator.clipboard.writeText(text);
        return;
      }}
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }}

    function initInputCopyButtons(root) {{
      root.querySelectorAll('.copy-input-button').forEach((button) => {{
        button.addEventListener('click', async () => {{
          const block = button.closest('.input-code-block');
          const code = block?.querySelector('code');
          if (!code) return;
          const original = button.textContent;
          try {{
            await copyText(code.textContent || '');
            button.textContent = 'Copied';
            button.classList.add('copied');
            setTimeout(() => {{
              button.textContent = original || 'Copy';
              button.classList.remove('copied');
            }}, 1400);
          }} catch (_) {{
            button.textContent = 'Failed';
            setTimeout(() => {{ button.textContent = original || 'Copy'; }}, 1400);
          }}
        }});
      }});
    }}

    let tabSetCounter = 0;

    function renderTabSet(tabs, basePath) {{
      const id = `tabs-${{tabSetCounter++}}`;
      const validTabs = tabs.filter((tab) => tab.title && (String(tab.markdown || '').trim() || String(tab.html || '').trim()));
      if (!validTabs.length) return '';
      return `
        <section class="page-tabs" data-tabs="${{id}}">
          <div class="page-tab-list" role="tablist">
            ${{validTabs.map((tab, index) => `
              <button
                class="page-tab-button ${{index === 0 ? 'active' : ''}}"
                type="button"
                role="tab"
                aria-selected="${{index === 0 ? 'true' : 'false'}}"
                data-tab-index="${{index}}"
              >${{escapeHtml(tab.title)}}</button>
            `).join('')}}
          </div>
          ${{validTabs.map((tab, index) => `
            <div class="page-tab-panel" role="tabpanel" ${{index === 0 ? '' : 'hidden'}}>
              ${{tab.html || renderWalkthroughMarkdown(tab.markdown, basePath)}}
            </div>
          `).join('')}}
        </section>
      `;
    }}

    function parseColonTabs(lines, startIndex) {{
      const tabs = [];
      let current = null;
      let i = startIndex + 1;
      for (; i < lines.length; i++) {{
        const trimmed = lines[i].trim();
        const tabMatch = trimmed.match(/^:::\\s*tab\\s+(.+)$/);
        if (tabMatch) {{
          if (current) tabs.push(current);
          current = {{ title: tabMatch[1].replace(/^["']|["']$/g, ''), markdown: '' }};
          continue;
        }}
        if (trimmed === ':::') {{
          if (current) tabs.push(current);
          return {{ tabs, endIndex: i }};
        }}
        if (current) {{
          current.markdown += `${{lines[i]}}\\n`;
        }}
      }}
      if (current) tabs.push(current);
      return {{ tabs, endIndex: i - 1 }};
    }}

    const mkDocsTabHeader = (line) => line.match(/^={{2,3}}\\s+["'](.+?)["']\\s*$/);

    function parseMkDocsTabs(lines, startIndex) {{
      const tabs = [];
      let i = startIndex;
      while (i < lines.length) {{
        const header = mkDocsTabHeader(lines[i]);
        if (!header) break;
        i++;
        const body = [];
        while (i < lines.length) {{
          if (mkDocsTabHeader(lines[i])) break;
          body.push(lines[i].replace(/^(    |\\t)/, ''));
          i++;
        }}
        tabs.push({{ title: header[1], markdown: body.join('\\n') }});
      }}
      return {{ tabs, endIndex: Math.max(startIndex, i - 1) }};
    }}

    function renderWalkthroughMarkdown(md, basePath = '') {{
      const source = String(md || '').replace(/\\r\\n/g, '\\n');
      const lines = source.split('\\n');
      const tabSets = [];
      const out = [];
      let inCode = false;
      for (let i = 0; i < lines.length; i++) {{
        const line = lines[i];
        if (line.startsWith('```')) {{
          inCode = !inCode;
          out.push(line);
          continue;
        }}
        if (!inCode && line.trim() === '::: tabs') {{
          const parsed = parseColonTabs(lines, i);
          const token = `@@TABSET_${{tabSets.length}}@@`;
          tabSets.push(parsed.tabs);
          out.push(token);
          i = parsed.endIndex;
          continue;
        }}
        if (!inCode && mkDocsTabHeader(line)) {{
          const parsed = parseMkDocsTabs(lines, i);
          if (parsed.tabs.length) {{
            const token = `@@TABSET_${{tabSets.length}}@@`;
            tabSets.push(parsed.tabs);
            out.push(token);
            i = parsed.endIndex;
            continue;
          }}
        }}
        out.push(line);
      }}
      let html = renderMarkdown(out.join('\\n'), basePath);
      tabSets.forEach((tabs, index) => {{
        const token = `@@TABSET_${{index}}@@`;
        const value = renderTabSet(tabs, basePath);
        html = html.split(`<p>${{token}}</p>`).join(value).split(token).join(value);
      }});
      return html;
    }}

    function initPageTabs(root) {{
      root.querySelectorAll('.page-tabs').forEach((tabsEl) => {{
        if (tabsEl.dataset.tabsReady === 'true') return;
        tabsEl.dataset.tabsReady = 'true';
        const buttons = Array.from(tabsEl.querySelectorAll('.page-tab-button'));
        const panels = Array.from(tabsEl.querySelectorAll('.page-tab-panel'));
        if (!buttons.length || !panels.length) return;
        let selected = Math.max(0, buttons.findIndex((button) => button.classList.contains('active')));
        let rotationTimer = null;
        const activateTab = (nextIndex) => {{
          selected = ((nextIndex % buttons.length) + buttons.length) % buttons.length;
          buttons.forEach((item, index) => {{
            item.classList.toggle('active', index === selected);
            item.setAttribute('aria-selected', index === selected ? 'true' : 'false');
          }});
          panels.forEach((panel, index) => {{
            panel.hidden = index !== selected;
          }});
          initShowPathPreviews(panels[selected]);
          initShowPathFilePopups(panels[selected]);
          renderMermaid(panels[selected]);
        }};
        const stopRotation = () => {{
          if (rotationTimer) {{
            window.clearInterval(rotationTimer);
            pageTabRotationTimers.delete(rotationTimer);
            rotationTimer = null;
          }}
        }};
        buttons.forEach((button) => {{
          button.addEventListener('click', () => {{
            stopPageTabRotation();
            activateTab(Number(button.dataset.tabIndex || 0));
          }});
        }});
        activateTab(selected);
        if (buttons.length > 1 && !isPageTabRotationStopped()) {{
          rotationTimer = window.setInterval(() => {{
            if (isPageTabRotationStopped() || !tabsEl.isConnected) {{
              stopRotation();
              return;
            }}
            activateTab(selected + 1);
          }}, 5000);
          pageTabRotationTimers.add(rotationTimer);
        }}
      }});
    }}

    function renderMarkdown(md, basePath = '') {{
      const lines = String(md || '').replace(/\\r\\n/g, '\\n').split('\\n');
      let html = '', inCode = false, code = [], listStack = [], table = [];
      let codeLang = '';
      let inConcepts = false;
      const closeLists = (target = 0) => {{ while (listStack.length > target) html += `</${{listStack.pop()}}>`; }};
      const flushCode = () => {{
        const rawCode = code.join('\\n');
        const body = escapeHtml(rawCode);
        const langClass = codeLang ? ` class="language-${{escapeHtml(codeLang)}}"` : '';
        if (codeLang.toLowerCase() === 'input') {{
          html += `<div class="input-code-block"><button class="copy-input-button" type="button">Copy</button><pre><code${{langClass}}>${{body}}</code></pre></div>`;
        }} else if (looksLikeMermaid(rawCode, codeLang)) {{
          html += `<div class="mermaid">${{body}}</div>`;
        }} else {{
          html += `<pre><code${{langClass}}>${{body}}</code></pre>`;
        }}
        code = [];
        codeLang = '';
      }};
      const flushTable = () => {{ if (table.length) {{ html += renderTable(table, basePath); table = []; }} }};
      const flushConcepts = () => {{
        if (inConcepts) {{
          html += '</div>';
          inConcepts = false;
        }}
      }};
      for (let raw of lines) {{
        const line = raw.replace(/\\s+$/, '');
        if (line.startsWith('```')) {{
          flushTable();
          if (inCode) {{
            flushCode();
            inCode = false;
          }} else {{
            closeLists();
            flushConcepts();
            inCode = true;
            code = [];
            codeLang = line.replace(/^```\\s*/, '').trim().split(/\\s+/)[0] || '';
          }}
          continue;
        }}
        if (inCode) {{ code.push(raw); continue; }}
        if (/^\\|.*\\|\\s*$/.test(line)) {{ closeLists(); flushConcepts(); table.push(line); continue; }}
        flushTable();
        const partial = htmlPartials[line.trim()];
        if (partial) {{ closeLists(); flushConcepts(); html += partial; continue; }}
        if (!line.trim()) {{ closeLists(); continue; }}
        const h = line.match(/^(#{{1,4}})\\s+(.*)$/);
        if (h) {{
          closeLists();
          flushConcepts();
          const level = h[1].length;
          const headingText = h[2].replace(/<[^>]+>/g, '').trim().toLowerCase();
          const body = inline(h[2], basePath);
          html += `<h${{level}} id="${{slug(h[2])}}">${{body}}</h${{level}}>`;
          if (headingText === 'concepts') {{
            html += '<div class="concept-strip">';
            inConcepts = true;
          }}
          continue;
        }}
        if (inConcepts && /^\\s*[-*]\\s+/.test(line)) {{
          const text = line.replace(/^\\s*[-*]\\s+/, '');
          html += `<span class="concept-chip">${{inline(text, basePath)}}</span>`;
          continue;
        }}
        if (inConcepts) {{
          flushConcepts();
        }}
        if (line.startsWith('> ')) {{ closeLists(); html += `<blockquote>${{inline(line.slice(2), basePath)}}</blockquote>`; continue; }}
        if (/^\\s*[-*]\\s+/.test(line)) {{ const text = line.replace(/^\\s*[-*]\\s+/, ''); if (listStack.at(-1) !== 'ul') {{ closeLists(); html += '<ul>'; listStack.push('ul'); }} html += `<li>${{inline(text, basePath)}}</li>`; continue; }}
        if (/^\\s*\\d+\\.\\s+/.test(line)) {{ const text = line.replace(/^\\s*\\d+\\.\\s+/, ''); if (listStack.at(-1) !== 'ol') {{ closeLists(); html += '<ol>'; listStack.push('ol'); }} html += `<li>${{inline(text, basePath)}}</li>`; continue; }}
        closeLists();
        html += `<p>${{inline(line, basePath)}}</p>`;
      }}
      if (inCode) flushCode();
      flushTable();
      flushConcepts();
      closeLists();
      return html;
    }}

    function selectedStepId() {{
      const fromHash = decodeURIComponent(location.hash.replace(/^#/, ''));
      return steps.some((step) => step.id === fromHash) ? fromHash : (steps[0]?.id || '');
    }}

    function displayStepTitle(step) {{
      const pageTitle = step.title || step.id || '';
      const groupTitle = step.groupTitle || '';
      return groupTitle && groupTitle !== pageTitle ? `${{groupTitle}} - ${{pageTitle}}` : pageTitle;
    }}

    function renderNextStepFooter(nextStep) {{
      if (!nextStep) return '';
      const nextTitle = nextStep.title || nextStep.id || 'Next step';
      return `
        <div class="next-step-footer">
          <button class="next-step-button" type="button" data-next-step-id="${{escapeHtml(nextStep.id)}}">
            <span>
              <span class="next-step-label">Next Step</span>
              <span class="next-step-title">${{escapeHtml(nextTitle)}}</span>
            </span>
            <span class="next-step-arrow" aria-hidden="true">></span>
          </button>
        </div>
      `;
    }}

    function renderStep(stepId) {{
      const index = Math.max(0, steps.findIndex((step) => step.id === stepId));
      const step = steps[index];
      if (!step) {{
        contentEl.innerHTML = '<div class="error">No walkthrough steps found.</div>';
        return;
      }}
      stepsEl.querySelectorAll('[data-step-id]').forEach((el) => el.classList.toggle('active', el.dataset.stepId === step.id));
      revealActiveNavItem();
      const displayTitle = displayStepTitle(step);
      headingEl.textContent = displayTitle;
      document.title = displayTitle ? `${{displayTitle}} | ${{data.title || 'MDE Walkthrough'}}` : (data.title || 'MDE Walkthrough');
      stepCounterEl.textContent = `${{index + 1}} of ${{steps.length}}`;
      prevEl.disabled = index <= 0;
      nextEl.disabled = index >= steps.length - 1;
      prevEl.onclick = () => {{ if (index > 0) location.hash = encodeURIComponent(steps[index - 1].id); }};
      nextEl.onclick = () => {{ if (index < steps.length - 1) location.hash = encodeURIComponent(steps[index + 1].id); }};
      const nextStep = steps[index + 1];
      clearPageTabRotationTimers();
      contentEl.innerHTML = renderWalkthroughMarkdown(step.markdown || '', step.file || '') + renderNextStepFooter(nextStep);
      initPageTabs(contentEl);
      initShowPathPreviews(contentEl);
      initShowPathFilePopups(contentEl);
      initDiffFilePopups(contentEl);
      initInputCopyButtons(contentEl);
      renderMermaid(contentEl);
      contentEl.querySelectorAll('[data-next-step-id]').forEach((button) => button.addEventListener('click', () => {{
        location.hash = encodeURIComponent(button.dataset.nextStepId);
      }}));
      contentEl.querySelectorAll('[data-step-id]').forEach((a) => a.addEventListener('click', (event) => {{
        event.preventDefault();
        location.hash = encodeURIComponent(a.dataset.stepId);
      }}));
    }}

    const stepOrder = new Map(steps.map((step, index) => [step.id, index]));

    function loadCollapsedGroups() {{
      try {{
        return new Set(JSON.parse(localStorage.getItem(NAV_GROUP_COLLAPSE_KEY) || '[]'));
      }} catch (_) {{
        return new Set();
      }}
    }}

    function saveCollapsedGroups(groups) {{
      try {{
        localStorage.setItem(NAV_GROUP_COLLAPSE_KEY, JSON.stringify([...groups]));
      }} catch (_) {{}}
    }}

    function setGroupCollapsed(button, panel, collapsed) {{
      if (!button || !panel) return;
      panel.classList.toggle('collapsed', collapsed);
      button.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      const chevron = button.querySelector('.step-section-chevron');
      if (chevron) chevron.textContent = collapsed ? '▸' : '▾';
    }}

    function revealActiveNavItem() {{
      const active = stepsEl.querySelector('.step-link.active');
      if (!active) return;
      const collapsed = loadCollapsedGroups();
      let group = active.closest('.step-group');
      while (group) {{
        const button = group.previousElementSibling;
        if (button && button.matches('[data-group-id]')) {{
          const groupId = button.dataset.groupId || '';
          setGroupCollapsed(button, group, false);
          if (groupId) collapsed.delete(groupId);
        }}
        group = group.parentElement ? group.parentElement.closest('.step-group') : null;
      }}
      saveCollapsedGroups(collapsed);
    }}

    function renderNavNode(node) {{
      const children = Array.isArray(node.children) ? node.children : [];
      if (children.length) {{
        const title = node.title || node.label || node.id || 'Section';
        const groupId = node.id || slug(title);
        return `
          <button class="step-section" type="button" data-group-id="${{escapeHtml(groupId)}}" aria-expanded="true">
            <span class="step-section-chevron" aria-hidden="true">▾</span>
            <span>${{escapeHtml(title)}}</span>
          </button>
          <div class="step-group">
            ${{children.map(renderNavNode).join('')}}
          </div>
        `;
      }}
      const index = stepOrder.get(node.id) ?? 0;
      return `
        <button class="step-link" type="button" data-step-id="${{escapeHtml(node.id)}}">
          <span class="step-number">${{String(index + 1).padStart(2, '0')}}</span>
          <span>
            <span class="step-title">${{escapeHtml(node.title || node.id)}}</span>
          </span>
        </button>
      `;
    }}

    stepsEl.innerHTML = (sections.length ? sections : [{{ id: 'steps', title: 'Steps', children: steps }}])
      .map(renderNavNode)
      .join('');
    const collapsedGroups = loadCollapsedGroups();
    stepsEl.querySelectorAll('[data-group-id]').forEach((button) => {{
      const panel = button.nextElementSibling;
      const groupId = button.dataset.groupId || '';
      setGroupCollapsed(button, panel, collapsedGroups.has(groupId));
      button.addEventListener('click', () => {{
        const nextCollapsed = !panel.classList.contains('collapsed');
        const groups = loadCollapsedGroups();
        if (nextCollapsed) groups.add(groupId);
        else groups.delete(groupId);
        setGroupCollapsed(button, panel, nextCollapsed);
        saveCollapsedGroups(groups);
      }});
    }});
    stepsEl.querySelectorAll('[data-step-id]').forEach((button) => button.addEventListener('click', () => {{
      location.hash = encodeURIComponent(button.dataset.stepId);
    }}));
    diffModalCloseEl.addEventListener('click', closeDiffModal);
    diffModalEl.addEventListener('click', (event) => {{
      if (event.target === diffModalEl) closeDiffModal();
    }});
    window.addEventListener('keydown', (event) => {{
      if (event.key === 'Escape' && !diffModalEl.hidden) closeDiffModal();
    }});
    window.addEventListener('hashchange', () => renderStep(selectedStepId()));
    renderStep(selectedStepId());

    if (['localhost', '127.0.0.1'].includes(location.hostname)) {{
      try {{
        const events = new EventSource('/__reload');
        events.onmessage = (event) => {{
          if (event.data === 'reload') {{
            const next = new URL(location.href);
            next.searchParams.set('_reload', Date.now().toString());
            location.replace(next.href);
          }}
        }};
      }} catch (_) {{}}
    }}
  </script>
</body>
</html>
"""


def build(output: Path, context: BuildContext | None = None) -> None:
    context = context or BuildContext()
    context.clean_generated_diff_artifacts()
    _ensure_vendor_assets(context)
    data = _load_walkthrough(context)
    output.write_text(_html_template(data), encoding="utf-8", newline="\n")
    print(f"generated {output.relative_to(ROOT)}", flush=True)


def _watched_files() -> dict[Path, float]:
    files: dict[Path, float] = {}
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        if (
            path.name == "index.html"
            or "__pycache__" in path.parts
            or "artifacts" in path.relative_to(ROOT).parts
        ):
            continue
        if path.suffix.lower() not in {".md", ".json", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"}:
            continue
        files[path] = path.stat().st_mtime
    return files


class ReloadState:
    def __init__(self) -> None:
        self.condition = threading.Condition()
        self.version = 0

    def bump(self) -> None:
        with self.condition:
            self.version += 1
            self.condition.notify_all()


def _watch(output: Path, reload_state: ReloadState, context: BuildContext, interval: float = 0.75) -> None:
    seen = _watched_files()
    while True:
        time.sleep(interval)
        current = _watched_files()
        if current != seen:
            seen = current
            try:
                build(output, context)
                reload_state.bump()
            except Exception as exc:
                print(f"generation failed: {type(exc).__name__}: {exc}", flush=True)


def _serve(host: str, port: int, reload_state: ReloadState) -> None:
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            super().__init__(*args, directory=str(ROOT), **kwargs)

        def end_headers(self) -> None:
            if self.path == "/" or self.path.startswith("/index.html") or self.path.startswith("/__reload"):
                self.send_header("Cache-Control", "no-store, max-age=0")
                self.send_header("Pragma", "no-cache")
                self.send_header("Expires", "0")
            super().end_headers()

        def do_GET(self) -> None:
            if self.path == "/__reload":
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                last_seen = reload_state.version
                while True:
                    with reload_state.condition:
                        reload_state.condition.wait(timeout=30)
                        if reload_state.version == last_seen:
                            payload = ": keepalive\n\n"
                        else:
                            last_seen = reload_state.version
                            payload = "data: reload\n\n"
                    try:
                        self.wfile.write(payload.encode("utf-8"))
                        self.wfile.flush()
                    except (BrokenPipeError, ConnectionAbortedError, ConnectionResetError):
                        return
                return
            return super().do_GET()

    url = f"http://{host}:{port}/"
    print(f"serving {ROOT}", flush=True)
    print(f"open {url}", flush=True)
    webbrowser.open(url)
    try:
        ThreadingHTTPServer((host, port), Handler).serve_forever()
    except OSError as exc:
        raise SystemExit(f"could not start local walkthrough server on {host}:{port}: {exc}") from exc


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate and optionally serve the static MDE walkthrough.")
    parser.add_argument("--output", default="index.html", help="Generated HTML file relative to the walkthrough folder.")
    parser.add_argument("--repo-root", default=None, help="Full path to the source Git repository used by repo-backed directives.")
    parser.add_argument("--watch", action="store_true", help="Regenerate when walkthrough files change.")
    parser.add_argument("--serve", action="store_true", help="Serve the walkthrough locally with browser auto-reload.")
    parser.add_argument("--host", default="127.0.0.1", help="Local server bind host for --serve.")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="Local server port for --serve.")
    args = parser.parse_args()

    output = (ROOT / args.output).resolve()
    try:
        output.relative_to(ROOT)
    except ValueError:
        raise SystemExit("--output must stay inside the walkthrough folder")

    repo_root = Path(args.repo_root).expanduser().resolve() if args.repo_root else None
    if repo_root is not None:
        if not repo_root.is_dir():
            raise SystemExit(f"--repo-root does not exist or is not a directory: {repo_root}")
        if not (repo_root / ".git").exists():
            raise SystemExit(f"--repo-root is not a Git repository: {repo_root}")
    context = BuildContext(repo_root=repo_root)

    build(output, context)
    reload_state = ReloadState()
    if args.watch:
        print("watching walkthrough files for changes", flush=True)
        threading.Thread(target=_watch, args=(output, reload_state, context), daemon=True).start()
    if args.serve:
        _serve(args.host, args.port, reload_state)
    elif args.watch:
        print("watching for changes; press Ctrl+C to stop", flush=True)
        try:
            while True:
                time.sleep(60)
        except KeyboardInterrupt:
            return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
