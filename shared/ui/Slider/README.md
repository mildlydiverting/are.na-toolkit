A range slider for a number with a fixed floor and ceiling: a thin line filled up to a round dot, with both ends written underneath.

```js
ArenaToolkit.Slider({ label: 'Colours', min: 4, max: 12, step: 1, value: 8, format: String, onInput: n => {} })
```

- A native `input type="range"`, so arrow keys, Home, End and screen readers work as usual.
- `format(n)` writes the current value and both ends.
- The line is `--accent-primary` up to the dot and `--text-muted` after it.
