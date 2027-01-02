### Check the shared branch plan first
- **Date:** 2027-01-02
- **Trigger:** The Mac work duplicated weapon changes and started renderer integration before the other branches landed.
- **Rule:** Update main and read COLLAB.md before editing. Use the base named in the current collaboration plan. After the lighting and tank land, start the integration from current main. Check the branch contents before treating a prerequisite as pending. Check which build a bug report describes before changing shared game logic.
- **Why:** The shared branches change the same renderer, models and animation clocks.

### Match the profiling run to the active request
- **Date:** 2027-01-02
- **Trigger:** Another browser was running the game during a WebGL test. The user then asked to go straight to WebGPU.
- **Rule:** Keep partial measurements labeled. Run one renderer at a time. When the user redirects the test, stop the superseded run and measure the requested backend.
- **Why:** Two game windows share GPU time and can distort frame times.
