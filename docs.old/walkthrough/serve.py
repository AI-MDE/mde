#!/usr/bin/env python3
from __future__ import annotations

import sys

from build_walkthrough import main


if __name__ == "__main__":
    if len(sys.argv) == 1:
        sys.argv.extend(["--watch", "--serve"])
    raise SystemExit(main())
