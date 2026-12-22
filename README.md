# markov-mill

A language model is a bigger version of a word-level Markov chain, and this page lets you see the trade-off between novelty and copying.

![markov-mill](docs/screenshot.jpg)

## Run it
```
open index.html   # or just double-click it; no build step, works offline
```

Order 1 reads as nonsense, order 3 or 4 mostly replays the source. The sample text is original. The verbatim-run figure compares the output to the source word for word, case and punctuation included. Checked in headless Chromium and with a small node script on the generator; there is no test suite.

Live: https://sammy1-com.github.io/markov-mill/
