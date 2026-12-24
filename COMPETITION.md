# Dent: SLAY HACKS competition tracker
Status on 24 Dec 2026. Event page: https://slayy-hacks.devpost.com/

Quotes below were checked against the live rules and overview pages on 24 Dec 18:45 GST (fetched in full).

## Key facts
| Fact | Source wording |
|---|---|
| Deadline | "Dec 25, 2026 @ 5:00pm EST" = Sat 26 Dec 02:00 GST |
| Our own deadline | Thu 24 Dec 23:00 (TEAM_PLAN.md) |
| Required (rules §8) | Title and description, problem, AI implementation details, working demo or video, screenshots, source repo, accurate team info |
| Exclusion (rules) | "Incomplete, inaccessible or noncompliant submissions may be excluded from judging" |
| Theme (rules §5) | "must address the artificial intelligence theme and demonstrate a meaningful application of AI" |
| Disqualification (rules §11) | Misrepresentation |

## Judging criteria (the two pages disagree)
| Rules page §9 | % | Overview page "Judging Criteria" | pts |
|---|---|---|---|
| Innovation and Originality | 25 | Innovation & Creativity | 30 |
| Technical Implementation | 25 | Technical Execution & Complexity | 30 |
| Real World Impact | 20 | Presentation & Impact ("Is the project fully deployable and practical for end-users?") | 20 |
| AI Integration and Responsible Use | 15 | (not listed) | - |
| User Experience and Presentation | 15 | Design & User Experience ("intuitive, responsive, and visually appealing") | 20 |

Innovation and technical are the heaviest under both. Design is worth up to 20, and "fully deployable" means a live link that works.

## Elimination gates
| Gate | Status | Check |
|---|---|---|
| Repo public | Open | Opens logged out. Needs Sumedh's approval first. |
| Live link opens on a phone | Open | Not deployed or not confirmed. README URL is a placeholder. |
| Video, 2 to 4 min, public | Open | Plays logged out. |
| Screenshots | Open | Taken from the final build. |
| All five credited | Partly | Named in README and LICENSE. Confirm on the Devpost entry. |
| AI disclosed accurately | Open | README, Devpost text and video must match the code. The network is not in the app yet. |

## Required items (status 25 Dec 01:30 GST)
| Item | Owner | Status | Next action |
|---|---|---|---|
| Title and description | Claude, Tanvi | Done: DEVPOST.md rewritten with Tanvi's 30-point review | Paste into the Devpost entry, rename it to Dent |
| Problem, AI details, limits, AI-assistance disclosure | Claude | Done in DEVPOST.md and README | - |
| Working demo | Claude | Live: https://dent-green.vercel.app (checked on phone size) | Push + redeploy the 5 local commits (needs Sumedh's yes) |
| Screenshots (5) and cover (3:2) | Claude | Done: docs/shots/*, docs/cover.png | Upload the ex-verdict, dents, place, claim and intro shots |
| Deck PDF | Claude | Done: docs/deck/deck.pdf (7 slides, QR checked) | Upload to Devpost |
| Video, 2-4 min | Claude | Done: video/renders/dent-v3.mp4 (2:00) | Sumedh uploads to YouTube (unlisted is fine), checks it plays logged out, pastes the link |
| Source repo | Sumedh | Private, up to date except 5 local commits | Make it public before submitting |
| Team info | Sumedh | All five on the entry (23 Dec) | Confirm after the rename |
| Phone testing | Evan | Not done | Real phone time on the live link |
| App fixes from reviews | Tanvi's Claude | In progress on tanvi/app-logic | Claude reviews, Sumedh approves merge |
| Final yes and submit | All five, Sumedh | Waiting | 5 yeses, submit before Sat 02:00 GST |

## TL;DR
- Submit Thu 24 Dec 23:00. The hard close is Sat 26 Dec 02:00 GST.
- Nothing counts until the repo is public, the live link works on a phone and the video plays logged out.
- The neural network must be in the app, or every mention of it must go.
- The two criteria lists disagree. Re-read the rules in a browser.
