
## Objective

Install MDE framework and initialize a new project.

## Requirements

- An AI coding agent that can read and edit files in a repository: Claude Code, Codex, GitHub Copilot, Gemini CLI, or similar.
- Git, recommended for version branches, reconciliation commits, and release tags.
- The runtime required by your application stack: Node, Python, .NET, etc.

## 1. Install MDE

```bash
npm install -g ai-mde/mde
```
this will install MDE in you local environment

``` bash
mde -version
```

## 2. Initialize Your App

Create a folder for your application and run the init script from the cloned method folder.

```bash

mkdir mde-app

cd mde-app

mde init-app

```
```output
Registered project
  id   : my-mde-demo
  name : my-mde-demo
  path : C:\my-mde-demo
  url  : http://127.0.0.1:8081/?folder=C%3A%5Cmy-mde-demo
WORKBENCH_HOST=127.0.0.1
WORKBENCH_PORT=8081
WORKBENCH_BASE_URL=http://127.0.0.1:8081
REGISTERED_PROJECT_ID=my-mde-demo
REGISTERED_PROJECT_URL=http://127.0.0.1:8081/?folder=C%3A%5Cmy-mde-demo
Shared workbench already running.
Project URL: http://127.0.0.1:8081/?folder=C%3A%5Cmy-mde-demo


```

## 3. Starting AI: Claude or Codex

### Claude Code


![Claude](./claude-start.png)

