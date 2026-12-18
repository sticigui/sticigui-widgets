---
title: Statistics Calculator
description: A calculator with combinations, permutations and factorials
---

```{anywidget} ../../widgets/stats-calc/dist/widget.mjs
{}
```

## Explanation of Controls

To divide x by y, for instance, enter _x_, click _/_, enter _y_, then click _=_. While the calculator waits for y, the display shows _?_. Numbers can also be typed in the display; Enter works as _=_.

A few of the button labels might be unfamiliar.

- _nCk_ is the number of combinations of n things taken k at a time. To compute it, enter n, click _nCk_, enter k, then click _=_.
- _nPk_ is the number of permutations of k of n things.
- _U[0,1]_ returns a pseudorandom number between zero and one.
- _!_ is the factorial: 5! = 5 × 4 × 3 × 2 × 1.
- _CE_ clears the display; _C_ clears everything, including an operation in progress.

The textbook's calculator pages use the original's full keypad:

```{anywidget} ../../widgets/stats-calc/dist/widget.mjs
{
  "keys": [
    [["7","num"],["8","num"],["9","num"],["/","bin"],["nCk","bin"],["nPk","bin"]],
    [["4","num"],["5","num"],["6","num"],["*","bin"],["!","una"],["U[0,1]","una"]],
    [["1","num"],["2","num"],["3","num"],["-","bin"],["Sqrt","una"],["x^2","una"]],
    [["0","num"],[".","num"],["+/-","una"],["+","bin"],["1/x","una"],["x^y","bin"]],
    [["=","eq"],["CE","una"],["C","una"],["exp(x)","una"],["log(x)","una"],["log_y(x)","bin"]]
  ]
}
```

Here _x^y_ is x to the power y, _log(x)_ is the natural logarithm, and _log_y(x)_ is the logarithm of x to base y:
enter x, click _log_y(x)_, enter y, then click _=_.

## Settings

| Setting | Values | Default |
|---|---|---|
| `keys` | rows of keys, each `[label, kind]`, as in the original: kind `"num"` types its label, `"una"` acts on the number shown, `"bin"` is an operation on two numbers, `"eq"` is _=_; `null` leaves a gap | the original's 5 × 5 keypad: digits, _/ * - +_, _nCk_, _nPk_, _!_, _1/x_, _+/-_, _=_, _CE_, _C_, _Sqrt_, _x^2_ |
| `digits` | the display's width in characters | 16 |
| `title` | a heading above the widget | none |

Besides the keys above, `"ln(x)"`, `"log10(x)"` and `"N(0,1)"` (a standard normal random number) may be used. The
original's `buttonsPerRow` is accepted but, as in the original, the rows set the layout.

Where the original differs:

- The original's _x^y_ computed a bitwise exclusive or (2 x^y 10 gave 8), and its _log(x)_ and _log_y(x)_ keys did
  nothing. Here they work.
- After _=_, the original added digits typed next to the result. Here they start a new number.
- Results show to 15 significant digits, so 0.0532 × 1000 shows 53.2 rather than 53.199999999999996.
