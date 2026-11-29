---
'@kwkevinchan/backstage-plugin-temporal': patch
'@kwkevinchan/backstage-plugin-temporal-module-zigflow': patch
---

Step graph layout now rejects graphs whose post-`hideSteps` arrow count exceeds a safety cap, so the existing graph fallback can steer the user to the Steps tab. A definition graph that hits the same cap shows the layout error instead of breaking the page.
