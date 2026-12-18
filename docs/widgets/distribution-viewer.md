---
title: Distribution Viewer
description: Areas under the normal, Student t and chi-square curves
---

```{anywidget} ../../widgets/distribution-viewer/dist/widget.mjs
{
  "lo": -1.96,
  "hi": 1.96
}
```

This tool finds areas under the normal curve, Student's t curve and the chi-square curve. The **Lower endpoint** and
**Upper endpoint** sliders and boxes select a range; the area under the curve over that range is shown above them.
For Student's t and chi-square, **Deg. of Freedom** sets the degrees of freedom.

```{anywidget} ../../widgets/distribution-viewer/dist/widget.mjs
{
  "distribution": "Student-t",
  "df": 3,
  "lo": -3.182,
  "hi": 3.182
}
```

```{anywidget} ../../widgets/distribution-viewer/dist/widget.mjs
{
  "distribution": "chi-square",
  "df": 4,
  "lo": 9.488,
  "hi": 24
}
```

## Settings

Each setting can be given under its own name or under the name the original SticiGui used, so a textbook page's
`new Stici_NormHiLite('id', {...})` call can pass its parameters unchanged. Numbers and booleans may be given as
strings.

| Setting | Original name | Values | Default |
|---|---|---|---|
| `distribution` | `distribution` | `"normal"`, `"t"` or `"chi_square"`; the original's `"Student-t"` and `"chi-square"` too | `"normal"` |
| `df` | `df` | degrees of freedom for t and chi-square, 1 to 350 | 2 |
| `lo`, `hi` | `hiLiteLo`, `hiLiteHi` | the range to highlight | 0 and 0 |
| `mean`, `sd` | `mean`, `SD` | the normal curve's mean and SD | 0 and 1 |
| `df_control` | | show the degrees of freedom control, for t and chi-square | `true` |
| `distribution_control` | | show a menu of distributions | `false` |
| `mean_sd_control` | | show boxes for the normal curve's mean and SD (`show_mean_sd_sliders` too) | `false` |
| `title` | | a heading above the widget | none |

The curve is drawn from −5 to 5 SDs about the mean for the normal, from −6 to 6 for t, and from 0 to 6 times the
degrees of freedom for chi-square, as in the original; the endpoints can be set anywhere, and the area counts the
whole range.

Where the original differs:

- Given `mean` and `SD`, the original drew the shifted normal curve but reported areas under the standard normal
  curve, over −5 to 5. Here the area and the range follow the mean and SD.
- With the endpoints reversed, the original reported a negative area. Here it is 0.
