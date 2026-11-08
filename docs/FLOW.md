# Sayapatri: app flow

Every screen, every tap, and where it goes. The diagrams are Mermaid, so GitHub draws them; PNG copies sit next to this file. Dashed boxes are sheets or dialogs over the current screen; green boxes are done moments.

## Overview

```mermaid
flowchart LR
  classDef tab fill:#A51C24,color:#fff,stroke:#7E141B
  classDef done fill:#E3F0E9,color:#1E6B4F,stroke:#1E6B4F
  W[Welcome] --> ONB[8 onboarding steps] --> R[Your plan is ready]
  W -- I already have an account --> ONB
  R -- See my wedding team --> HOME
  R -- Open mala --> MALA
  subgraph TABS[Tab bar]
    HOME[Home]:::tab
    MALA[Mala AI]:::tab
    INBOX[Inbox]:::tab
    PROF[Profile]:::tab
  end
  HOME --> FIND[Search · Category · Shortlist · My lagan]
  FIND --> VENDOR[Vendor profile]
  MALA --> SENT[Sent]:::done
  VENDOR --> CHAT[Chat]
  INBOX --> CHAT
  CHAT --> BOOKED[शुभ बुकिङ!]:::done
  BOOKED --> PROF
  SENT --> INBOX
  PROF --> SET[Settings · Help]
  SET -- Sign out --> W
```

## Find and book a vendor

```mermaid
flowchart LR
  classDef sheet fill:#F7F2EA,stroke:#D47F16,stroke-dasharray:4 3
  classDef done fill:#E3F0E9,color:#1E6B4F,stroke:#1E6B4F
  HOME[Home] -- search box --> SEARCH[Search]
  HOME -- category tile / See all --> LIST[Category list]
  HOME -- heart --> SHORT[Shortlist]
  HOME -- lagan card --> LAGAN[My lagan]
  HOME -- city pill --> CITY[(City sheet)]:::sheet
  HOME -- vendor card --> V
  LAGAN -- Show who's free --> LIST
  LIST -- filter icon --> FILT[(Filters sheet)]:::sheet
  LIST -- row --> V[Vendor profile]
  SEARCH -- result --> V
  SHORT -- row --> V
  V -- photos --> GAL[Gallery]
  V -- Request date --> REQ[(Request sheet)]:::sheet
  REQ -- Send · toast Open --> CHAT[Chat]
  V -- message / open chat --> CHAT
  SHORT -- Send requests for best date --> SENT[Sent]:::done
  CHAT -- Hold date --> HELD[Held card]
  CHAT -- Book a visit --> VISIT[(Visit sheet)]:::sheet
  VISIT -- Ask --> HELD
  HELD -- Confirm booking --> BOOKED[शुभ बुकिङ!]:::done
  BOOKED -- See my wedding team --> PROF[Profile]
  SENT -- Open Inbox --> INBOX[Inbox] -- thread --> CHAT
```

## Mala, the AI planner

```mermaid
flowchart LR
  classDef sheet fill:#F7F2EA,stroke:#D47F16,stroke-dasharray:4 3
  classDef done fill:#E3F0E9,color:#1E6B4F,stroke:#1E6B4F
  START[Mala start] -- Try asking / type --> STR[Stringing beads] --> PKG[Mala package]
  START -- Mala already knows chips / Edit --> DET[(Details sheet)]:::sheet
  DET -- Wedding city --> CITY[(City sheet)]:::sheet
  DET -- Lagan dates --> LAGAN[My lagan]
  START -- mic --> LISTEN[(Talk to Mala · voice soon)]:::sheet
  LISTEN -- Type instead --> START
  PKG -- swap icon --> SWAP[(Swap sheet)]:::sheet --> PKG
  PKG -- follow-up pill --> STR
  PKG -- vendor row --> V[Vendor profile]
  PKG -- heart · toast Open --> SHORT[Shortlist]
  PKG -- Send requests --> SENT[Sent]:::done
  SENT -- Back to Mala --> PKG
  SENT -- Open Inbox --> INBOX[Inbox]
  START -- clock --> HIST[Your malas]
  HIST -- open a mala --> PKG
  HIST -- Start a new mala --> START
  SEARCH[Search, no results] -- Ask Mala --> START
  LIST[Empty list] -- Ask Mala --> START
```

## Profile, settings and help

```mermaid
flowchart LR
  classDef sheet fill:#F7F2EA,stroke:#D47F16,stroke-dasharray:4 3
  PROF[Profile] -- settings --> SET[Settings]
  PROF -- My lagan / Edit --> LAGAN[My lagan]
  PROF -- city row --> CITY[(City sheet)]:::sheet
  PROF -- guests / budget / still to book --> DET[(Details sheet)]:::sheet
  PROF -- team member --> CHAT[Chat]
  PROF -- Shortlist --> SHORT[Shortlist]
  PROF -- Mala row --> HIST[Your malas]
  SET -- Language --> LANG[English / नेपाली]
  SET -- Planning from --> CTRY[(Country sheet)]:::sheet
  SET -- Help and feedback --> HELP[Help]
  HELP -- Chat / Call --> TOAST[Toast: team will reach you]
  HELP -- Send us feedback --> FEED[(Feedback sheet)]:::sheet
  SET -- Sign out --> DLG[(Sign out dialog)]:::sheet
  DLG -- Sign out --> W[Welcome]
  DLG -- Stay signed in --> SET
```

## No open ends: every tap

| Screen | Tap | Goes to |
|---|---|---|
| Welcome | नेपाली / English | Same screen, other language |
| | Get started | Couple → City → Lagan dates → Size → Needs → Phone → Code → Ready |
| | I already have an account | Phone |
| | Terms, Privacy Policy | Legal sheet |
| Every onboarding step | Back arrow | Previous step |
| Phone | Continue with Google / Apple | Ready |
| Code | Change number / Resend code | Phone / new code timer |
| Ready | Open mala | Mala, with the first mala open |
| | See my wedding team | Home |
| Home | City pill | City sheet |
| | Heart (with count) | Shortlist |
| | Search box | Search |
| | Lagan card | My lagan |
| | Category tile | Category list |
| | See all (free on your dates) | Category list, everyone free |
| | Vendor card / heart | Vendor profile / save to shortlist |
| Mala start | Clock | Your malas |
| | Edit, guests, budget chips | Details sheet |
| | Dates chip / city chip | My lagan / City sheet |
| | Try asking row, send | Stringing → Mala package |
| | Mic | Talk to Mala sheet (voice coming; Type instead) |
| | Image | Note: inspiration photos coming |
| Mala package | Vendor row | Vendor profile |
| | Swap icon | Swap sheet → package updated |
| | Send requests to all | Sent (then "Sent · open Inbox") |
| | Heart | Saved to shortlist, toast Open → Shortlist |
| | Follow-up pills | A new mala |
| Your malas | A mala | Mala, with that mala open |
| | Start a new mala | Mala start |
| Sent | Open Inbox / Back to Mala | Inbox / Mala |
| Inbox | Filter chips | All / Replies / Waiting |
| | Thread | Chat |
| | Mala mark on a group | Mala |
| | Empty: Ask Mala | Mala |
| Chat | Header (vendor) | Vendor profile |
| | Call | Note: calls open once they accept |
| | Hold date | Held card |
| | Book a visit | Visit sheet → held card with visit |
| | Ask for a quote | Vendor replies with a quote |
| | Attach | Note: attachments coming |
| | Not yet / Confirm booking | Note: held until … / शुभ बुकिङ! |
| शुभ बुकिङ! | Book the next one with Mala / See my wedding team | Mala / Profile |
| Search | Free on numerals | Filter results by date |
| | Result | Vendor profile |
| | No results: Ask Mala / Search panche baja | Mala with the search typed in / new search |
| | Cancel | Back |
| Category list | Quick chips | Filter in place |
| | Filters icon | Filters sheet (Clear / Show N) |
| | Row / heart | Vendor profile / shortlist |
| | Empty: Clear filters / Ask Mala | Full list / Mala |
| Vendor profile | Photo | Gallery |
| | Share / heart | Share sheet / shortlist |
| | Request date | Request sheet → toast Open → Chat |
| | Message, Requested · open chat, Booked for … | Chat |
| | No date free: Ask Mala | Mala |
| Gallery | Thumbnail / swipe / share / close | Photo / photo / share sheet / back |
| Shortlist | Row / heart | Vendor profile / remove with Undo |
| | Send requests for best date | Sent |
| | Empty: Browse vendors | Category list, everyone free |
| My lagan | Calendar date | Add or remove a lagan |
| | Show who's free | Category list, everyone free |
| Profile | Settings | Settings |
| | My lagan card / Edit | My lagan |
| | Wedding city | City sheet |
| | Guests, Budget, Still to book | Details sheet |
| | Team member | Chat |
| | Shortlist / Mala row | Shortlist / Your malas |
| Settings | Language | Tabs and Welcome switch language |
| | Notification toggles | On / off |
| | Planning from | Country sheet |
| | Help and feedback | Help |
| | Sign out | Dialog → Welcome |
| Help | Chat / Call | Note: our team will reach you |
| | Question | Expands the answer |
| | Send us feedback | Feedback sheet → thank-you note |

Taps marked "Note" show a short toast because the feature behind them (calls, attachments, voice, photo upload, team chat) needs the backend; see `supabase/` for what's planned.
