# Studio preferences

This file belongs to whoever installed the studio. It is gitignored, and `scripts/setup.sh` copies it from
`preferences.example.md` the first time. Claude reads it at the start of every `/studio` run, and adds to it
whenever the user states a preference, corrects a choice or picks one option over others ("too Indian", "use
track 3", "don't use the API"). Each line says what to do and why. Change it by hand any time.

Facts about one reel belong in `projects/<slug>/`. Rules that hold for everyone belong in `SKILL.md`.

## How to talk to me
<!-- e.g. short plain answers; send the finished video, don't just say where it is -->

## Money
<!-- e.g. ask before any paid call above USD 1; which services are fine to spend on -->

## Voice
<!-- provider, voice id, model, settings, accent; the takes I rejected and why -->

## Presenter / avatar
<!-- avatar ids and looks; how much of my face to show; who renders it (UI or API) -->

## Music and sound
<!-- moods per kind of story; sources I like; tracks I rejected -->

## Look and edit
<!-- styles I like or dislike; captions; pacing -->

## Delivery
<!-- where finished files go; extra versions (e.g. a small one for WhatsApp) -->
