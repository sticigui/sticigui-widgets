---
title: Correlation and Regression
description: Visualize correlation, regression, and bivariate relationships
---

```{anywidget} ../../widgets/correlation/dist/widget.mjs
{
  "r": 0.7,
  "n": 50,
  "show_sd_lines": true,
  "show_sd_line": false,
  "show_regression": true,
  "seed": 42
}
```

Play with the sliders, or type into the boxes, to change the correlation coefficient and the number of points: the points always have exactly that correlation. The checkboxes add lines at the point of averages ±1 SD, the SD line, the graph of averages and the regression line, and switch to a residual plot. You can add points by clicking in the scatterplot; **Use Added Points** decides whether they count in r and the lines, and **Clear Added Points** removes them. Drawing new points (by changing r or n) removes them too.

This is the [scatterplot widget](scatterplot.md) given `r` and `n`, which default here to 0.7 and 50, and it takes all of that widget's settings. It follows the original SticiGui's correlation tool, a `Stici_Scatterplot` with `r` and `n`.
