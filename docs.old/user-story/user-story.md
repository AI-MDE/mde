# MDE User Story

## Goal

This is a step-by-step instructions on how we built the demo application.

It is intentionally brief, since you have limitless possibliites to interact with the AI agent.

## Install and Setup

### Installation

``` bash
npm install -g @omnibuilder/mde
```

### Initialize an application

``` bash
mkdir mde-app
cd mde-app

mde init-app

```
### Open the Workbench to view your project

The user opens the Workbench to review:

-------------------------------------
### Using AI agent

Starting an agent

## Fast Track 

1.  fast-track; show me the final app without interuptions
2.  clarify requirements; make changes; add scope
    add annotations to the app
    add annotations to the specs


### Step 1 -- Define Requirements

**User**

>mde start Conduct business analysis for an internal HR management system for a consulting organization. 
          Covering employee records, performance management, and assignment of employees to client project.


**AI**

> This requires a new plan.
>
> **Plan:** Business Analysis -- HR System
>
> Scope: - Employee Records - Performance Management - Project
> Assignments
>
>

● Plan 001 created in draft. 

**User**

> mde Go

**AI**

..
● Plan 001 complete. 54 files committed.

<video width="100%"  controls>
  <source src="plan001.mp4" type="video/mp4">
  Your browser does not support the video tag.
</video>
------------------------------------------------------------------------

## Step 2 -- Produce Design

**User**
```input
 mde start Design the HR application 
    Tech Stack: Node.js, Express,TypeScript, PostgreSQL, React, Vite, TailwindCSS
```
**AI**

● Plan 002 created in draft. 

**User**
```input
 mde go
```
**AI**
...
● Plan 002 complete. 54 files committed.

<video width="100%"  controls>
  <source src="plan002.mp4" type="video/mp4">
  Your browser does not support the video tag.
</video>
------------------------------------------------------------------------

### Step 3 -- Generate back-end app

**User**
```input
    mde start
          generate application backend 
          - use database named 'mde-demo', if already exists remove and recreate
          Create environment configuration files:
          - .env.example with API_PORT=3001, DATABASE_URL, VITE_API_URL
          - .env for local demo defaults
          Load .env in the API startup.
```
**AI**

 Now creating plan 002 and generating design artifacts. This is the largest plan — application design.

**User**
```input
 mde go
```

------------------------------------------------------------------------

### Step 4 -- Generate front-end app

**User**
```input
 mde start produce full application frontend
```

**AI**

The AI internally performs the **go/apply** operation.

**User**
```input
 mde go
```

------------------------------------------------------------------------

### Step 5 -- run the application

**User**
```input
 mde start produce full application frontend
```

**AI**

The AI internally performs the **go/apply** operation.

**User**
```input
 mde go
```

------------------------------------------------------------------------

### Step 6 -- View MDE output

**User**
```input
 mde start produce full application frontend
```

**AI**

The AI internally performs the **go/apply** operation.

**User**
```input
 mde go
```

------------------------------------------------------------------------
