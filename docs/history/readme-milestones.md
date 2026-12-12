# Earlier milestones and plans (archived)

## Historical Changelog (README notes)

The following entries describe earlier product milestones. They are **not** independently published GitHub Releases, and the current architecture includes later work on separate branches.


### v1.8 Race Weekend Recap

- Added `/race-weekend` single-session recap page
- Combined session results, race-control messages, lap-analysis summary and weather data into one overview
- Added Race Weekend Recap entry to the home dashboard and sitemap

### v1.7 Brand Migration

- Standardized the public-facing brand as LAPMETRY
- Updated public copy and metadata while preserving existing technical identifiers
- Kept the repository name and Vercel URL unchanged to avoid unnecessary deployment risk

### v1.6 Weather Center

- Added `/weather` track-weather page
- Added OpenF1 weather samples: track temperature, air temperature, humidity, pressure, rainfall, wind direction and wind speed
- Added weather shortcut beside the LAPMETRY brand instead of crowding the main navigation

### v1.5 Loading and Performance

- Added route-level loading state
- Reduced selector-loading latency for OpenF1 data pages
- Improved perceived response when moving between data-heavy pages

### v1.4 Home Dashboard Update

- Added Race Weekend Command Center section
- Added stronger links between results, race control, lap analysis and schedule
- Added Results module to the home dashboard module grid

### v1.3 Results Center

- Added `/results` page
- Added OpenF1 `session_result` integration
- Added result table, session shortcuts and result summary strip

### v1.2 Race Control and Lap Analysis

- Added OpenF1 Race Control feed
- Added OpenF1 Lap Analysis data services
- Added Chinese rule-based translation for common race-control messages
- Fixed numeric position sorting in lap analysis

### v1.1 Base Dashboard

- Built the initial dashboard structure
- Added home, schedule, live timing, drivers, standings and lap-analysis interfaces
- Established the dark F1 data-dashboard visual direction

## Roadmap

Near-term:

- Improve race-weekend recap depth and cross-module linking
- Connect driver pages with recent results
- Improve standings data source or maintain a reliable local standings model
- Add clearer error states for temporary OpenF1 downtime
- Improve weather sample coverage and session-level explanations

Medium-term:

- Add team and driver comparison views
- Add stronger server-side caching for external data
- Improve mobile performance
- Prepare a mirror/caching strategy if mainland access becomes a real issue
