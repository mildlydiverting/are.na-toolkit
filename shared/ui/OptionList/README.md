A short list to pick one thing from, with every option showing, after are.na's View and Order filters.

```js
ArenaToolkit.OptionList({ label: 'Style', options: ['Bars', 'Dots'], value: 'Bars', onChange: v => {} })
```

- Options are strings or `{ value, label }`.
- Native radios underneath, so arrow keys and screen readers work as usual.
- Use it for up to about ten options; use Select for longer lists.
- The rail is `--border-input` and is decoration only. The choice is shown by the marker and by `--text-heading`.
