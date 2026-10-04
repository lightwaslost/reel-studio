# Music library

Drop free-licence tracks here (YouTube Audio Library, Pixabay Music, Mixkit, or your own) and list
them in `index.json` so `pipeline/assets.mjs` can pick one by mood:

```json
[
  { "file": "calm-pads.mp3", "title": "Calm pads", "moods": ["calm", "ambient", "minimal"], "license": "Pixabay Content License", "source": "https://pixabay.com/music/..." }
]
```

Matching is by word overlap between the storyboard's `audio.music.intent` and `title` + `moods`.
If nothing here matches and the `heygen` CLI is signed in, the HeyGen catalog is searched instead.
